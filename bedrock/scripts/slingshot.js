// The slingshot (SlingshotItem.java + SeedProjectile.java). Hold use to pull back, release to fire a seed.
import { system, EntityDamageCause, ItemStack } from "@minecraft/server";
import { NS, enchantLevel, vanillaLevel } from "./enchants.js";
import {
  SLINGSHOT as S, SEEDS, drawTicks, powerForTime, shotFor, add, sub, scale, normalize, length, yRot, firstTouch, isItemOrOrb,
  isOurs, isLiving, isCreative, eyeStart, hitFor, shove, wearHeld, sound, particle, tick,
} from "./common.js";
import { track, untrack, steer } from "./projectiles.js";

export const SLINGSHOT_ITEM = `${NS}:slingshot`;
const SEED_ENTITY = `${NS}:seed`;
const SEED_ITEMS = new Map(SEEDS.map((s, i) => [s.item, i]));
/** Wooden buttons a seed presses (Bedrock calls the oak one wooden_button). */
const WOODEN_BUTTON = /^minecraft:(wooden|spruce|birch|jungle|acacia|dark_oak|mangrove|cherry|pale_oak|bamboo|crimson|warped|poplar)_button$/;

/** Players drawing a slingshot: id -> tick they started. */
const drawing = new Map();

export function startDraw(player) {
  drawing.set(player.id, tick);
  if (!isCreative(player) && !findAmmo(player)) player.onScreenDisplay.setActionBar("§7The slingshot needs seeds to fire");
}

/** The first seeds in the inventory (hotbar first). Bedrock's off hand can't hold seeds. */
export function findAmmo(player) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (!inv) return undefined;
  for (let i = 0; i < inv.size; i++) {
    const stack = inv.getItem(i);
    if (stack && SEED_ITEMS.has(stack.typeId)) return { inv, slot: i, stack };
  }
  return undefined;
}

/** Takes one of this exact seed from the player (Sowing's extra crops). */
function consumeSeed(player, item) {
  if (isCreative(player)) return true;
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (!inv) return false;
  for (let i = 0; i < inv.size; i++) {
    const stack = inv.getItem(i);
    if (stack?.typeId === item) {
      takeOne(inv, i, stack);
      return true;
    }
  }
  return false;
}

function takeOne(inv, slot, stack) {
  if (stack.amount > 1) {
    stack.amount -= 1;
    inv.setItem(slot, stack);
  } else {
    inv.setItem(slot, undefined);
  }
}

/** Letting go: fires if drawn far enough and there's a seed to fire. */
export function release(player, slingshot) {
  const started = drawing.get(player.id);
  drawing.delete(player.id);
  if (started === undefined) return;
  const quickCharge = vanillaLevel(slingshot, "quick_charge");
  const power = powerForTime(tick - started, drawTicks(quickCharge));
  if (power < 0.1) return;

  const creative = isCreative(player);
  const ammo = findAmmo(player);
  if (!ammo && !creative) return;
  const seedIndex = (ammo && SEED_ITEMS.get(ammo.stack.typeId)) ?? 0;
  const seed = SEEDS[seedIndex];

  const { damage, speed } = shotFor(power, enchantLevel(slingshot, "snap"), !!seed.heavy);
  const shot = {
    damage,
    speed,
    seedIndex,
    sowing: enchantLevel(slingshot, "sowing"),
    piercing: vanillaLevel(slingshot, "piercing"),
    knockback: enchantLevel(slingshot, "knockback"),
    looting: enchantLevel(slingshot, "looting"),
  };
  if (vanillaLevel(slingshot, "multishot") > 0) {
    // Three seeds in a fan for the price of one. Only the middle one can plant or drop back.
    for (let i = -1; i <= 1; i++) shoot(player, shot, i * S.multishotAngle, i === 0);
  } else {
    shoot(player, shot, 0, true);
  }
  if (!creative && ammo) {
    takeOne(ammo.inv, ammo.slot, ammo.stack);
    wearHeld(player, 1);
  }
  sound(player.dimension, "random.bow", player.location, 0.7, 1.6 + power * 0.3);
}

function shoot(player, shot, yawOffset, canPlant) {
  const look = player.getViewDirection();
  const dir = yawOffset ? yRot(look, yawOffset) : look;
  const eye = player.getHeadLocation();
  const start = add(sub(eye, { x: 0, y: 0.1, z: 0 }), scale(dir, 0.4));
  const entity = player.dimension.spawnEntity(SEED_ENTITY, start);
  try {
    entity.setProperty(`${NS}:seed`, shot.seedIndex);
  } catch {}
  track({
    kind: "seed",
    entity,
    owner: player,
    ...shot,
    canPlant,
    piercesLeft: shot.piercing,
    pierced: new Set(),
    pos: start,
    vel: scale(dir, shot.speed),
    age: 0,
    tick: tickSeed,
  });
}

function tickSeed(s) {
  s.age++;
  if (s.age > S.maxLifeTicks) {
    untrack(s);
    return;
  }
  const dim = s.entity.dimension;
  const from = s.pos;
  const to = add(from, s.vel);
  const step = length(s.vel);

  let blockHit;
  try {
    blockHit = dim.getBlockFromRay(from, normalize(s.vel), { maxDistance: step, includeLiquidBlocks: false, includePassableBlocks: false });
  } catch {}
  const blockAt = blockHit ? add(blockHit.block.location, blockHit.faceLocation) : undefined;
  const blockFraction = blockAt ? length(sub(blockAt, from)) / step : Infinity;

  let entityHit;
  for (const e of dim.getEntities({ location: add(from, scale(s.vel, 0.5)), maxDistance: step / 2 + 3 })) {
    if (e === s.owner || isOurs(e) || isItemOrOrb(e) || !isLiving(e) || s.pierced.has(e.id)) continue;
    const touch = firstTouch(from, to, e, 0.125);
    if (touch && touch.fraction < blockFraction && (!entityHit || touch.fraction < entityHit.fraction)) entityHit = { entity: e, ...touch };
  }

  if (entityHit) {
    s.pos = entityHit.point;
    onHitEntity(s, entityHit.entity);
    return;
  }
  // Buttons have no collision, so the block ray passes them by: look for a wooden button along the way.
  const button = buttonAlong(dim, from, to, Math.min(1, blockFraction));
  if (button) {
    s.pos = button.at;
    pressButton(button.block);
    sound(dim, "random.bowhit", s.pos, 0.4, 2);
    maybeDropBack(s, s.pos);
    untrack(s);
    return;
  }
  if (blockHit) {
    s.pos = blockAt;
    onHitBlock(s, blockHit);
    return;
  }
  s.pos = to;
  s.vel = add(scale(s.vel, S.drag), { x: 0, y: -S.gravity, z: 0 });
  if (SEEDS[s.seedIndex].glow) particle(dim, "minecraft:endrod", s.pos);
  steer(s.entity, s.pos);
}

function onHitEntity(s, target) {
  hitFor(s.owner, target, s.damage, EntityDamageCause.projectile, s.looting, s.entity);
  if (s.knockback > 0) shove(target, 0.5 * s.knockback, s.vel);
  sound(s.entity.dimension, "random.bowhit", s.pos, 0.6, 1.8);
  if (s.piercesLeft > 0) {
    // Piercing: keep flying through to the next one.
    s.piercesLeft--;
    s.pierced.add(target.id);
    steer(s.entity, s.pos);
    return;
  }
  maybeDropBack(s, s.pos);
  untrack(s);
}

const FACE = { Up: [0, 1, 0], Down: [0, -1, 0], North: [0, 0, -1], South: [0, 0, 1], West: [-1, 0, 0], East: [1, 0, 0] };

function onHitBlock(s, hit) {
  const block = hit.block;
  const dim = s.entity.dimension;
  if (block.typeId === "minecraft:bell") sound(dim, "block.bell.hit", s.pos, 1, 1);
  if (s.canPlant && tryPlant(s, block)) {
    untrack(s);
    return;
  }
  sound(dim, "random.bowhit", s.pos, 0.4, 2);
  const [fx, fy, fz] = FACE[hit.face] ?? [0, 0, 0];
  maybeDropBack(s, add(s.pos, { x: fx * 0.2, y: fy * 0.2, z: fz * 0.2 }));
  untrack(s);
}

function buttonAlong(dim, from, to, upTo) {
  const steps = Math.max(1, Math.ceil(length(sub(to, from)) / 0.25));
  for (let i = 0; i <= steps; i++) {
    if (i / steps > upTo) break;
    const at = add(from, scale(sub(to, from), i / steps));
    let block;
    try {
      block = dim.getBlock({ x: Math.floor(at.x), y: Math.floor(at.y), z: Math.floor(at.z) });
    } catch {}
    if (block && WOODEN_BUTTON.test(block.typeId)) return { block, at };
  }
  return undefined;
}

/** Presses a wooden button like an arrow would, and lets it go after 1.5 seconds. */
function pressButton(block) {
  try {
    if (block.permutation.getState("button_pressed_bit") !== false) return;
    const at = block.location;
    const dim = block.dimension;
    block.setPermutation(block.permutation.withState("button_pressed_bit", true));
    sound(dim, "random.click", at, 0.3, 0.6);
    system.runTimeout(() => {
      try {
        const b = dim.getBlock(at);
        if (b && WOODEN_BUTTON.test(b.typeId) && b.permutation.getState("button_pressed_bit") === true) {
          b.setPermutation(b.permutation.withState("button_pressed_bit", false));
          sound(dim, "random.click", at, 0.3, 0.5);
        }
      } catch {}
    }, 30);
  } catch {}
}

/** Plants the seed if it landed on farmland; with Sowing, the farmland around it too, one more seed per crop. */
export function tryPlant(s, hitBlock) {
  if (hitBlock.typeId !== "minecraft:farmland") return false;
  const dim = s.entity.dimension;
  const seed = SEEDS[s.seedIndex];
  const base = hitBlock.location;
  let plantedAny = false;
  for (let ring = 0; ring <= s.sowing; ring++) {
    for (let dx = -ring; dx <= ring; dx++) {
      for (let dz = -ring; dz <= ring; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
        let soil;
        let above;
        try {
          soil = dim.getBlock({ x: base.x + dx, y: base.y, z: base.z + dz });
          above = dim.getBlock({ x: base.x + dx, y: base.y + 1, z: base.z + dz });
        } catch {}
        if (soil?.typeId !== "minecraft:farmland" || !above?.isAir) continue;
        // The fired seed pays for the first crop; each extra one takes a seed from the inventory.
        if (plantedAny && !consumeSeed(s.owner, seed.item)) {
          sound(dim, "place.grass", base, 1, 1);
          return true;
        }
        try {
          above.setType(seed.crop);
          plantedAny = true;
        } catch {}
      }
    }
  }
  if (plantedAny) sound(dim, "place.grass", base, 1, 1);
  return plantedAny;
}

function maybeDropBack(s, at) {
  if (s.canPlant && Math.random() < S.dropBackChance) {
    try {
      s.entity.dimension.spawnItem(new ItemStack(SEEDS[s.seedIndex].item, 1), at);
    } catch {}
  }
}
