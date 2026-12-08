// The boomerang (BoomerangItem.java + BoomerangEntity.java). Flies out in a straight line, then homes back to the
// thrower. The real item rides along inside the flying entity (a one-slot inventory), so it's handed back on catch,
// dropped where it is if the thrower is gone, and survives the world being saved mid-flight.
import { EntityDamageCause } from "@minecraft/server";
import { NS, enchantLevel, vanillaLevel } from "./enchants.js";
import {
  BOOMERANG as B, boomerangSettings, add, sub, scale, normalize, length, distance, centerOf, pathTouches, isItemOrOrb,
  isOurs, isLiving, isCreative, eyeStart, hitFor, shove, wear, give, sound, particle,
} from "./common.js";
import { track, untrack, steer } from "./projectiles.js";

export const BOOMERANG_ITEM = `${NS}:boomerang`;
const BOOMERANG_ENTITY = `${NS}:boomerang`;
const P_OWNER = `${NS}:owner`;
const P_SLOT = `${NS}:slot`;

/** Plants it slices through (the heros_toolkit:boomerang_cuttable tag in Java). */
export const CUTTABLE = new Set([
  "minecraft:short_grass", "minecraft:tall_grass", "minecraft:fern", "minecraft:large_fern", "minecraft:deadbush",
  "minecraft:bush", "minecraft:short_dry_grass", "minecraft:tall_dry_grass", "minecraft:seagrass",
]);

export function throwBoomerang(player, stack) {
  const creative = isCreative(player);
  const inv = player.getComponent("minecraft:inventory")?.container;
  const slot = player.selectedSlotIndex;
  sound(player.dimension, "game.player.attack.nodamage", player.location, 0.8, 1.4);

  const s = boomerangSettings({
    longThrow: enchantLevel(stack, "long_throw"),
    sharpness: vanillaLevel(stack, "sharpness"),
    stunning: enchantLevel(stack, "stunning"),
  });
  const { start, look } = eyeStart(player, 0.6, 0.2);
  const entity = player.dimension.spawnEntity(BOOMERANG_ENTITY, start);
  entity.setDynamicProperty(P_OWNER, player.id);
  entity.setDynamicProperty(P_SLOT, slot);
  // In creative you keep the one in your hand, so nothing rides along (it would come back as a duplicate).
  if (!creative) {
    const one = stack.clone();
    one.amount = 1;
    entity.getComponent("minecraft:inventory")?.container?.setItem(0, one);
    inv?.setItem(slot, undefined); // boomerangs don't stack
  }
  start_(entity, player, slot, {
    ...s,
    fireAspect: vanillaLevel(stack, "fire_aspect"),
    knockback: vanillaLevel(stack, "knockback"),
    looting: vanillaLevel(stack, "looting"),
    smite: vanillaLevel(stack, "smite"),
    bane: vanillaLevel(stack, "bane_of_arthropods"),
    ricochets: enchantLevel(stack, "ricochet"),
    pos: start,
    vel: scale(look, s.outSpeed),
    returning: false,
  });
}

function start_(entity, owner, slot, fields) {
  track({
    kind: "boomerang",
    entity,
    owner,
    slot,
    throwOrigin: fields.pos,
    outTicks: 0,
    returnTicks: 0,
    age: 0,
    alreadyHit: new Set(),
    cargo: [],
    ricochetTarget: undefined,
    tick: tickBoomerang,
    ...fields,
  });
}

/** A boomerang found in the world without its flight (the world was reloaded): it heads home, or drops. */
export function resumeBoomerang(entity, players) {
  const owner = players.find((p) => p.id === entity.getDynamicProperty(P_OWNER));
  if (!owner || owner.dimension.id !== entity.dimension.id) {
    dropAndRemove({ entity, pos: entity.location });
    return;
  }
  const slot = entity.getDynamicProperty(P_SLOT);
  start_(entity, owner, typeof slot === "number" ? slot : undefined, {
    ...boomerangSettings({}),
    fireAspect: 0, knockback: 0, looting: 0, smite: 0, bane: 0, ricochets: 0,
    pos: entity.location,
    vel: { x: 0, y: 0, z: 0 },
    returning: true,
  });
}

function carried(s) {
  return s.entity.getComponent("minecraft:inventory")?.container;
}

function tickBoomerang(s) {
  const owner = s.owner;
  let ok = false;
  try {
    ok = owner.isValid && owner.dimension.id === s.entity.dimension.id && (owner.getComponent("minecraft:health")?.currentValue ?? 1) > 0;
  } catch {}
  if (!ok) {
    dropAndRemove(s);
    return;
  }
  s.age++;
  if (s.age > B.maxLifeTicks) {
    catchBy(s); // took too long: just hand it back
    return;
  }
  const dim = s.entity.dimension;
  if (s.age % 5 === 0) sound(dim, "game.player.attack.nodamage", s.pos, 0.35, 1.7);

  const from = s.pos;
  let vel;
  if (!s.returning) {
    s.outTicks++;
    if (s.ricochetTarget) {
      if (s.ricochetTarget.isValid) {
        s.vel = scale(normalize(sub(centerOf(s.ricochetTarget), from)), s.outSpeed);
      } else {
        s.ricochetTarget = undefined;
        s.returning = true;
      }
    }
    vel = s.vel;
    const to = add(from, vel);
    let wall;
    try {
      wall = dim.getBlockFromRay(from, normalize(vel), { maxDistance: length(vel), includeLiquidBlocks: false, includePassableBlocks: false });
    } catch {}
    if (wall) {
      const at = add(wall.block.location, wall.faceLocation);
      hitEntitiesAlong(s, from, at);
      if (!s.entity.isValid) return;
      if (s.fireAspect > 0) lightBlock(s, wall.block);
      s.pos = at;
      if (wall.block.typeId === "minecraft:bell") sound(dim, "block.bell.hit", at, 1, 1);
      sound(dim, "hit.wood", at, 1, 1.4);
      s.returning = true;
      steer(s.entity, s.pos);
      return;
    }
    if (!s.ricochetTarget && (s.outTicks >= s.maxOutTicks || distance(to, s.throwOrigin) >= s.maxOutDistance)) s.returning = true;
  } else {
    const target = sub(owner.getHeadLocation(), { x: 0, y: 0.5, z: 0 });
    const toOwner = sub(target, from);
    const d = length(toOwner);
    if (d < B.catchDistance + B.returnSpeed * 0.5) {
      catchBy(s);
      return;
    }
    // Ease into the return: slow at the turnaround, full speed shortly after.
    s.returnTicks++;
    const speed = Math.min(s.returnSpeed, 0.3 + 0.25 * s.returnTicks);
    vel = scale(normalize(toOwner), Math.min(speed, d));
    s.vel = vel;
  }

  const to = add(from, vel);
  hitEntitiesAlong(s, from, to);
  if (!s.entity.isValid) return; // it broke
  cutPlantsAlong(s, from, to);
  if (s.fireAspect > 0) particle(dim, "minecraft:basic_flame_particle", add(s.pos, { x: 0, y: 0.1, z: 0 }));
  s.pos = to;
  collectLoot(s);
  steer(s.entity, s.pos);
}

function hitEntitiesAlong(s, from, to) {
  const owner = s.owner;
  const dim = s.entity.dimension;
  const mid = scale(add(from, to), 0.5);
  const hits = dim.getEntities({ location: mid, maxDistance: distance(from, to) / 2 + 3 }).filter(
    (e) => e !== owner && !isOurs(e) && isLiving(e) && !s.alreadyHit.has(e.id) && pathTouches(from, to, e, 0.55),
  );
  for (const e of hits) {
    s.alreadyHit.add(e.id);
    if (s.fireAspect > 0) {
      try {
        e.setOnFire(4 * s.fireAspect, true); // before the hit, so a kill drops cooked food
      } catch {}
    }
    hitFor(owner, e, s.damage + bonusDamage(s, e), EntityDamageCause.entityAttack, s.looting);
    if (s.knockback > 0) shove(e, 0.5 * s.knockback, s.vel);
    if (s.stunTicks > 0) {
      try {
        e.addEffect("slowness", s.stunTicks, { amplifier: B.stunAmplifier, showParticles: true });
      } catch {}
    }
    sound(dim, "hit.wood", e.location, 1, 1);

    const box = carried(s);
    const stack = box?.getItem(0);
    if (stack) {
      const after = wear(stack, 1, false);
      box.setItem(0, after);
      if (!after) {
        sound(dim, "random.break", s.pos, 1, 1); // snapped!
        untrack(s);
        return;
      }
    }
  }
  if (hits.length) {
    if (s.ricochetTarget && !s.ricochetTarget.isValid) s.ricochetTarget = undefined;
    // Ricochet: on to the nearest other monster in sight. Otherwise, like Zelda, straight back.
    const next = s.ricochets > 0 && !s.returning ? ricochetTarget(s) : undefined;
    if (next) {
      s.ricochets--;
      s.ricochetTarget = next;
      s.outTicks = 0;
      s.throwOrigin = s.pos;
      sound(dim, "hit.wood", s.pos, 0.8, 1.6);
    } else {
      s.ricochetTarget = undefined;
      s.returning = true;
    }
  }
}

/** Smite and Bane of Arthropods count on throws too (2.5 per level against their mobs). */
function bonusDamage(s, e) {
  let bonus = 0;
  try {
    if (s.smite && e.matches({ families: ["undead"] })) bonus += 2.5 * s.smite;
    if (s.bane && e.matches({ families: ["arthropod"] })) bonus += 2.5 * s.bane;
  } catch {}
  return bonus;
}

function ricochetTarget(s) {
  const dim = s.entity.dimension;
  let best;
  let bestDistance = Infinity;
  for (const e of dim.getEntities({ location: s.pos, maxDistance: 11, families: ["monster"] })) {
    if (e === s.owner || s.alreadyHit.has(e.id) || !isLiving(e)) continue;
    const aim = centerOf(e);
    const d = distance(aim, s.pos);
    if (d >= bestDistance || d > 10.5) continue;
    let blocked;
    try {
      blocked = dim.getBlockFromRay(s.pos, normalize(sub(aim, s.pos)), { maxDistance: d, includeLiquidBlocks: false, includePassableBlocks: false });
    } catch {}
    if (!blocked) {
      best = e;
      bestDistance = d;
    }
  }
  return best;
}

/** Fire Aspect: lights candles, candle cakes and campfires it touches. */
function lightBlock(s, block) {
  try {
    const id = block.typeId;
    let perm;
    if (/candle(_cake)?$/.test(id) && block.permutation.getState("lit") === false) perm = block.permutation.withState("lit", true);
    else if (/campfire$/.test(id) && block.permutation.getState("extinguished") === true) perm = block.permutation.withState("extinguished", false);
    if (perm) {
      block.setPermutation(perm);
      sound(s.entity.dimension, "item.firecharge.use", block.location, 0.5, 1.4);
    }
  } catch {}
}

function cutPlantsAlong(s, from, to) {
  const dim = s.entity.dimension;
  const steps = Math.max(1, Math.ceil(distance(from, to) / 0.5));
  const seen = new Set();
  for (let i = 0; i <= steps; i++) {
    const p = add(from, scale(sub(to, from), i / steps));
    const at = { x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) };
    const key = `${at.x},${at.y},${at.z}`;
    if (seen.has(key)) continue;
    seen.add(key);
    let block;
    try {
      block = dim.getBlock(at);
    } catch {}
    if (!block) continue;
    if (CUTTABLE.has(block.typeId)) {
      try {
        if (block.typeId === "minecraft:seagrass") block.setType("minecraft:water");
        else dim.runCommand(`setblock ${at.x} ${at.y} ${at.z} air destroy`); // drops seeds etc., which get scooped up
      } catch {}
    }
    if (s.fireAspect > 0) lightBlock(s, block);
  }
}

function collectLoot(s) {
  s.cargo = s.cargo.filter((e) => e.isValid);
  const dim = s.entity.dimension;
  const r = 0.25 + B.pickupRadius;
  for (const e of dim.getEntities({ location: s.pos, maxDistance: r + 0.5 })) {
    if (!isItemOrOrb(e) || s.cargo.includes(e)) continue;
    const l = e.location;
    if (Math.abs(l.x - s.pos.x) <= r && Math.abs(l.y - s.pos.y) <= r + 0.125 && Math.abs(l.z - s.pos.z) <= r) s.cargo.push(e);
  }
  for (const e of s.cargo) {
    try {
      e.teleport(sub(s.pos, { x: 0, y: 0.1, z: 0 }));
      e.clearVelocity();
    } catch {}
  }
}

function catchBy(s) {
  const owner = s.owner;
  for (const e of s.cargo) {
    try {
      if (e.isValid) e.teleport(add(owner.location, { x: 0, y: 0.2, z: 0 })); // picked up next tick
    } catch {}
  }
  s.cargo = [];
  const box = carried(s);
  const stack = box?.getItem(0);
  if (stack) {
    box.setItem(0, undefined);
    give(owner, stack, s.slot);
  }
  sound(s.entity.dimension, "random.pop", owner.location, 0.6, 1.3);
  untrack(s);
}

function dropAndRemove(s) {
  const box = carried(s);
  const stack = box?.getItem(0);
  if (stack) {
    box.setItem(0, undefined);
    try {
      s.entity.dimension.spawnItem(stack, s.pos);
    } catch {}
  }
  untrack(s);
  try {
    if (s.entity.isValid) s.entity.remove();
  } catch {}
}

