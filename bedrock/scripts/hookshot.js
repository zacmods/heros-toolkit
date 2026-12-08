// The hookshot (HookshotItem.java + HookshotEntity.java).
//
//   FLYING --hit--> REELING  (Fetch mode: drags items / small mobs / a loose block back to you)
//          --hit--> LATCHED  (Travel mode: pulls you to the hook)
//          --miss / max range / can't grab--> RETURNING
import { world, EntityDamageCause } from "@minecraft/server";
import { NS, enchantLevel, vanillaLevel, convertTool } from "./enchants.js";
import { GRAB, SILK_ONLY } from "./tables.js";
import {
  HOOK, hookSettings, add, sub, scale, normalize, length, distance, sizeOf, centerOf, firstTouch, isItemOrOrb, isOurs,
  isLiving, isCreative, eyeStart, handOf, hitFor, wearHeld, sound, tick,
} from "./common.js";
import { track, untrack, steer, flying } from "./projectiles.js";

export const HOOKSHOT = `${NS}:hookshot`;
export const HOOKSHOT_TRAVEL = `${NS}:hookshot_travel`;
const HOOK_ENTITY = `${NS}:hook`;
const BOSSES = new Set(["minecraft:wither", "minecraft:ender_dragon", "minecraft:elder_guardian"]);
// Bedrock sizes that differ from Java: its iron golem is 2.9 tall (Java 2.7), so Strong Grip I allows 2.9;
// the warden (Strong Grip II in Java) is kept there.
const PULL_LEVEL = { "minecraft:warden": 2 };

const FLYING = 0;
const RETURNING = 1;
const REELING = 2;
const LATCHED = 3;

/** Players being pulled by a hook, so their fall damage is cancelled: player id -> tick protection ends. */
export const pulled = new Map();

export function isHookshot(typeId) {
  return typeId === HOOKSHOT || typeId === HOOKSHOT_TRAVEL;
}

function heldHookshot(player) {
  const stack = player.getComponent("minecraft:inventory")?.container?.getItem(player.selectedSlotIndex);
  return stack && isHookshot(stack.typeId) ? stack : undefined;
}

export function activeHook(player) {
  for (const s of flying.values()) if (s.kind === "hook" && s.owner === player) return s;
  return undefined;
}

/** Using the hookshot: reel in a hook that's out, switch mode when sneaking, otherwise fire. */
export function useHookshot(player, stack) {
  const active = activeHook(player);
  if (active) {
    recall(active);
    return;
  }
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (player.isSneaking) {
    const travel = stack.typeId !== HOOKSHOT_TRAVEL;
    inv?.setItem(player.selectedSlotIndex, convertTool(stack, travel ? HOOKSHOT_TRAVEL : HOOKSHOT));
    sound(player.dimension, "place.chain", player.location, 0.8, travel ? 1.3 : 0.9);
    player.onScreenDisplay.setActionBar(travel ? "Hookshot: Travel mode (pulls you to the hook)" : "Hookshot: Fetch mode (pulls things to you)");
    return;
  }
  launch(player, stack);
  sound(player.dimension, "random.bow", player.location, 0.9, 0.6);
  wearHeld(player, 1);
}

function launch(player, stack) {
  const { range, speed } = hookSettings(enchantLevel(stack, "reach"), enchantLevel(stack, "quick_draw"));
  const { start, look } = eyeStart(player, 0.5, 0.15);
  const entity = player.dimension.spawnEntity(HOOK_ENTITY, start);
  const state = {
    kind: "hook",
    entity,
    owner: player,
    travel: stack.typeId === HOOKSHOT_TRAVEL,
    range,
    speed,
    strongGrip: enchantLevel(stack, "strong_grip"),
    silkTouch: vanillaLevel(stack, "silk_touch") > 0,
    tool: stack.clone(),
    pos: start,
    vel: scale(look, HOOK.flySpeed * speed),
    state: FLYING,
    stateTicks: 0,
    cargo: [],
    latchedEntity: undefined,
    latchedBlock: undefined,
    lastTravelDistance: Infinity,
    stuckTicks: 0,
    pullGain: 1,
    lastPlayerPos: undefined,
    lastPull: undefined,
    tick: tickHook,
  };
  track(state);
  showChain(state);
}

function setState(s, state) {
  s.state = state;
  s.stateTicks = 0;
}

function recall(s) {
  s.cargo = [];
  s.latchedEntity = undefined;
  s.latchedBlock = undefined;
  if (s.state !== RETURNING) setState(s, RETURNING);
}

function finish(s, pitch, volume = 0.8) {
  sound(s.entity.dimension, "random.pop", s.pos, volume, pitch);
  untrack(s);
}

function tickHook(s) {
  const owner = s.owner;
  let alive = false;
  try {
    alive = owner.isValid && owner.dimension.id === s.entity.dimension.id && (owner.getComponent("minecraft:health")?.currentValue ?? 1) > 0;
  } catch {}
  if (!alive || !heldHookshot(owner) || distance(owner.location, s.pos) > s.range + 16) {
    untrack(s);
    return;
  }
  s.stateTicks++;
  if (s.state === FLYING) tickFlying(s);
  else if (s.state === REELING) tickReeling(s);
  else if (s.state === LATCHED) tickLatched(s);
  else tickReturning(s);
  if (s.entity.isValid && flying.has(s.entity.id)) {
    steer(s.entity, s.pos);
    showChain(s);
  }
}

// ------------------------------------------------------------------ states

function tickFlying(s) {
  const owner = s.owner;
  const from = s.pos;
  const to = add(from, s.vel);
  const dim = s.entity.dimension;

  // What does the hook meet first on this step: a block, or an entity?
  const dir = normalize(s.vel);
  const step = length(s.vel);
  let blockHit;
  try {
    blockHit = dim.getBlockFromRay(from, dir, { maxDistance: step, includeLiquidBlocks: false, includePassableBlocks: false });
  } catch {}
  const blockAt = blockHit ? add(blockHit.block.location, blockHit.faceLocation) : undefined;
  const blockFraction = blockAt ? distance(from, blockAt) / step : Infinity;

  let entityHit;
  for (const e of dim.getEntities({ location: add(from, scale(s.vel, 0.5)), maxDistance: step / 2 + 3 })) {
    if (e === owner || isOurs(e) || !(isLiving(e) || isItemOrOrb(e))) continue;
    const touch = firstTouch(from, to, e, 0.125);
    if (touch && touch.fraction < blockFraction && (!entityHit || touch.fraction < entityHit.fraction)) entityHit = { entity: e, ...touch };
  }

  if (entityHit) {
    s.pos = entityHit.point;
    onHitEntity(s, entityHit.entity);
  } else if (blockHit) {
    s.pos = blockAt;
    onHitBlock(s, blockHit.block, blockAt);
  } else {
    s.pos = to;
  }
  if (s.state === FLYING && distance(owner.location, s.pos) >= s.range) setState(s, RETURNING);
}

function tickReturning(s) {
  const target = sub(s.owner.getHeadLocation(), { x: 0, y: 0.4, z: 0 });
  const toOwner = sub(target, s.pos);
  const d = length(toOwner);
  const speed = HOOK.returnSpeed * s.speed;
  if (d < speed + 0.5 || s.stateTicks > 100) {
    finish(s, 1.4);
    return;
  }
  s.vel = scale(normalize(toOwner), speed);
  s.pos = add(s.pos, s.vel);
}

function tickReeling(s) {
  s.cargo = s.cargo.filter((e) => e.isValid);
  if (!s.cargo.length) {
    setState(s, RETURNING);
    return;
  }
  const owner = s.owner;
  const target = add(owner.location, { x: 0, y: 0.9, z: 0 });
  const lead = s.cargo[0];
  const arrived = distance(lead.location, target) < HOOK.arriveDistance;
  if (arrived || s.stateTicks > HOOK.maxReelTicks) {
    for (const e of s.cargo) {
      try {
        e.clearVelocity(); // or it keeps sliding at reeling speed, right past you
        if (isItemOrOrb(e)) e.teleport(add(owner.location, { x: 0, y: 0.2, z: 0 }));
      } catch {}
    }
    finish(s, 1.0, 1.0);
    return;
  }
  for (const e of s.cargo) {
    const toOwner = sub(target, e.location);
    const d = length(toOwner);
    if (d > 0.01) {
      try {
        e.clearVelocity();
        e.applyImpulse(scale(normalize(toOwner), Math.min(HOOK.reelSpeed * s.speed, d)));
      } catch {
        try {
          e.teleport(add(e.location, scale(normalize(toOwner), Math.min(HOOK.reelSpeed * s.speed, d))));
        } catch {}
      }
    }
  }
  s.pos = centerOf(lead);
}

function tickLatched(s) {
  const owner = s.owner;
  if (s.latchedEntity) {
    if (!s.latchedEntity.isValid) {
      recall(s);
      return;
    }
    s.pos = centerOf(s.latchedEntity);
  } else if (s.latchedBlock) {
    let gone = true;
    try {
      const b = s.entity.dimension.getBlock(s.latchedBlock);
      gone = !b || b.isAir || b.isLiquid;
    } catch {}
    if (gone) {
      recall(s);
      return;
    }
  }

  pulled.set(owner.id, tick + 10);
  const center = add(owner.location, { x: 0, y: 0.9, z: 0 });
  const toHook = sub(s.pos, center);
  const d = length(toHook);

  // Progress check so the player can't hang forever on a corner.
  if (s.lastTravelDistance - d < 0.05) s.stuckTicks++;
  else s.stuckTicks = 0;
  s.lastTravelDistance = d;

  if (d < HOOK.arriveDistance || s.stuckTicks > 8 || s.stateTicks > HOOK.maxTravelTicks || owner.isSneaking) {
    if (d < HOOK.arriveDistance) {
      // A little hop at the end, so latching onto the top of a wall lets you climb over the edge.
      const dir = normalize(toHook);
      const hop = toHook.y > -0.2 ? 0.45 : 0.1;
      try {
        owner.applyKnockback({ x: dir.x * 0.2, z: dir.z * 0.2 }, hop);
      } catch {}
    }
    finish(s, 1.2);
    return;
  }

  // Pull the player toward the hook. Players can only be moved by knockback, so the strength is tuned from how far
  // they actually moved last tick (pullGain), and gravity is made up for.
  if (s.lastPull && s.lastPlayerPos) {
    const moved = length(sub(owner.location, s.lastPlayerPos));
    const asked = length(s.lastPull);
    if (asked > 0.2 && moved > 0.05) s.pullGain = Math.min(2.5, Math.max(0.5, s.pullGain * (1 + 0.5 * (asked / moved - 1))));
  }
  const v = scale(normalize(toHook), Math.min(HOOK.travelSpeed * s.speed, d));
  try {
    owner.applyKnockback({ x: v.x * s.pullGain, z: v.z * s.pullGain }, (v.y + 0.08) * s.pullGain);
  } catch {}
  s.lastPull = v;
  s.lastPlayerPos = owner.location;
}

// ------------------------------------------------------------------ hits

function onHitEntity(s, target) {
  const owner = s.owner;
  if (isLiving(target)) hitFor(owner, target, HOOK.hitDamage, EntityDamageCause.entityAttack, 0);
  sound(s.entity.dimension, "hit.chain", s.pos, 1, 1.2);
  if (s.travel) {
    s.latchedEntity = target;
    setState(s, LATCHED);
  } else if (canBePulled(target, s.strongGrip)) {
    s.cargo.push(target);
    setState(s, REELING);
  } else {
    setState(s, RETURNING);
  }
}

function onHitBlock(s, block, at) {
  const owner = s.owner;
  const dim = s.entity.dimension;
  if (s.travel) {
    s.latchedBlock = block.location;
    setState(s, LATCHED);
    sound(dim, "hit.chain", at, 1.2, 0.8);
    return;
  }
  // Fetch mode, step 1: loose items or XP right where it landed? Grab those.
  const loose = dim.getEntities({ location: at, maxDistance: 2.2 }).filter(
    (e) => isItemOrOrb(e) && Math.abs(e.location.x - at.x) <= 1.25 && Math.abs(e.location.y - at.y) <= 1.25 && Math.abs(e.location.z - at.z) <= 1.25,
  );
  if (loose.length) {
    s.cargo.push(...loose);
    setState(s, REELING);
    sound(dim, "hit.chain", at, 1, 1.3);
    return;
  }
  // Step 2: yank the block itself loose.
  if (tryGrabBlock(s, block, at)) {
    setState(s, REELING);
    sound(dim, "hit.chain", at, 1, 1);
    return;
  }
  // Can't grab it: clink, and come back.
  sound(dim, "random.anvil_land", at, 0.25, 2);
  setState(s, RETURNING);
}

export function canBePulled(target, strongGrip) {
  if (isItemOrOrb(target)) return true;
  if (!isLiving(target) || target.typeId === "minecraft:player" || BOSSES.has(target.typeId)) return false;
  try {
    if (target.getComponent("minecraft:riding")) return false;
  } catch {}
  if ((PULL_LEVEL[target.typeId] ?? 0) > strongGrip) return false;
  const [w, h] = sizeOf(target);
  const maxH = strongGrip === 0 ? HOOK.maxPullHeight : strongGrip === 1 ? 2.9 : 3.5;
  return w <= HOOK.maxPullWidth + 0.6 * strongGrip && h <= maxH;
}

/**
 * Yanks a block loose if the Java rules allow it: soft enough (Strong Grip raises the limit), not a container or
 * other block entity, movable by a piston, not glass or ice (unless Silk Touch), and it drops something. Drops are
 * worked out with the hookshot as the tool, so Silk Touch and Fortune work like on a pickaxe.
 */
export function tryGrabBlock(s, block, at) {
  const name = block.typeId.replace("minecraft:", "");
  const needs = GRAB[name];
  if (needs === undefined || needs > s.strongGrip || (SILK_ONLY.has(name) && !s.silkTouch)) return false;
  try {
    const mode = s.owner.getGameMode();
    if (mode === "Adventure" || mode === "adventure") return false;
  } catch {}
  let drops = undefined;
  try {
    drops = world.getLootTableManager().generateLootFromBlock(block, s.tool);
  } catch {}
  if (!drops?.length) return false;
  const dim = s.entity.dimension;
  try {
    block.setType("minecraft:air");
  } catch {
    return false;
  }
  for (const drop of drops) {
    try {
      s.cargo.push(dim.spawnItem(drop, at));
    } catch {}
  }
  if (!isCreative(s.owner)) wearHeld(s.owner, 1);
  return true;
}

// ------------------------------------------------------------------ the chain

/**
 * Points the hook model at the hand and tells it how long its chain is. The model's chain runs along its −Z and
 * the "hook" animation turns it [−p, −y] like the vanilla arrow (pitch up, then yaw), with p and y the
 * projectile-style angles of the direction from the hook to the hand.
 */
function showChain(s) {
  const hand = handOf(s.owner);
  const d = sub(hand, s.pos);
  const len = length(d);
  const n = normalize(d);
  try {
    s.entity.setProperty(`${NS}:len`, Math.min(len, 60));
    s.entity.setProperty(`${NS}:p`, (Math.asin(Math.max(-1, Math.min(1, n.y))) * 180) / Math.PI);
    s.entity.setProperty(`${NS}:y`, (Math.atan2(n.x, n.z) * 180) / Math.PI);
  } catch {}
}
