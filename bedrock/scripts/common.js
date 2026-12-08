// Numbers from the Java version, vector helpers, mob sizes, and small game helpers the three tools share.
import { system, GameMode, EntityDamageCause, ItemStack, EnchantmentTypes } from "@minecraft/server";
import { SIZES } from "./tables.js";
import { vanillaLevel } from "./enchants.js";

// ------------------------------------------------------------------ tuning (HookshotEntity.java)
export const HOOK = {
  range: 24, // Reach adds 6 per level
  flySpeed: 2.2,
  returnSpeed: 2.4,
  reelSpeed: 1.4,
  travelSpeed: 1.25,
  hitDamage: 2,
  maxPullWidth: 1.0, // Strong Grip adds 0.6 per level
  maxPullHeight: 2.2,
  maxReelTicks: 80,
  maxTravelTicks: 60,
  arriveDistance: 1.6,
};

// BoomerangEntity.java
export const BOOMERANG = {
  outSpeed: 1.5,
  maxOutDistance: 16,
  returnSpeed: 1.6,
  hitDamage: 1,
  stunTicks: 50, // Stunning I; +20 per extra level
  stunAmplifier: 6, // Slowness VII: frozen in place
  catchDistance: 1.4,
  pickupRadius: 0.9,
  maxLifeTicks: 200,
};

// SlingshotItem.java / SeedProjectile.java
export const SLINGSHOT = {
  baseDamage: 1,
  drawDamage: 2,
  heavySeedBonus: 1,
  minSpeed: 0.8,
  drawSpeed: 1.4,
  fullDrawTicks: 16,
  multishotAngle: 10,
  gravity: 0.03,
  drag: 0.99,
  dropBackChance: 0.5,
  maxLifeTicks: 200,
};

/** Seeds the slingshot fires, the crop each one plants, and its flying-seed texture (an index into the seed's model). */
export const SEEDS = [
  { item: "minecraft:wheat_seeds", crop: "minecraft:wheat" },
  { item: "minecraft:beetroot_seeds", crop: "minecraft:beetroot" },
  { item: "minecraft:melon_seeds", crop: "minecraft:melon_stem", heavy: true },
  { item: "minecraft:pumpkin_seeds", crop: "minecraft:pumpkin_stem", heavy: true },
  { item: "minecraft:torchflower_seeds", crop: "minecraft:torchflower_crop", glow: true },
  { item: "minecraft:pitcher_pod", crop: "minecraft:pitcher_crop", heavy: true },
];

// ------------------------------------------------------------------ the tools' derived numbers

/** Hookshot settings from its enchantment levels (HookshotEntity.launch). */
export function hookSettings(reach, quickDraw) {
  const speed = 1 + 0.25 * quickDraw;
  return { range: HOOK.range + 6 * reach, speed };
}

/** Boomerang settings from its enchantment levels (BoomerangEntity.launch). */
export function boomerangSettings({ longThrow = 0, sharpness = 0, stunning = 0 }) {
  const outSpeed = BOOMERANG.outSpeed * (1 + 0.15 * longThrow);
  const maxOutDistance = BOOMERANG.maxOutDistance + 6 * longThrow;
  return {
    outSpeed,
    returnSpeed: BOOMERANG.returnSpeed * (1 + 0.15 * longThrow),
    maxOutDistance,
    maxOutTicks: Math.ceil(maxOutDistance / outSpeed) + 2,
    damage: BOOMERANG.hitDamage + (sharpness > 0 ? 0.5 * sharpness + 0.5 : 0),
    stunTicks: stunning > 0 ? BOOMERANG.stunTicks + 20 * (stunning - 1) : 0,
  };
}

/** Ticks to full draw: 16, or 12 / 8 / 4 with Quick Charge I / II / III. */
export function drawTicks(quickCharge) {
  return Math.max(4, SLINGSHOT.fullDrawTicks - 4 * quickCharge);
}

/** The bow's power curve, reaching 1 at full draw (SlingshotItem.powerForTime, float maths). */
export function powerForTime(ticksHeld, draw) {
  const f = Math.fround(ticksHeld / draw);
  return Math.min(Math.fround(Math.fround(f * f + f * 2) / 3), 1);
}

/** Seed damage and speed for a shot (SlingshotItem.releaseUsing). */
export function shotFor(power, snap, heavy) {
  return {
    damage: SLINGSHOT.baseDamage + SLINGSHOT.drawDamage * power + snap + (heavy ? SLINGSHOT.heavySeedBonus : 0),
    speed: SLINGSHOT.minSpeed + SLINGSHOT.drawSpeed * power,
  };
}

// ------------------------------------------------------------------ vectors
export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const length = (a) => Math.hypot(a.x, a.y, a.z);
export const distance = (a, b) => length(sub(a, b));
export function normalize(a) {
  const l = length(a);
  return l > 1e-9 ? scale(a, 1 / l) : { x: 0, y: 0, z: 0 };
}
/** Turns a direction around the vertical axis by `degrees` (Java's Vec3.yRot). */
export function yRot(v, degrees) {
  const r = (degrees * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: v.x * c + v.z * s, y: v.y, z: v.z * c - v.x * s };
}

// ------------------------------------------------------------------ entities

/** [width, height] of an entity, babies half size. Unknown ones count as player-sized. */
export function sizeOf(entity) {
  const [w, h] = SIZES[entity.typeId.replace("minecraft:", "")] ?? [0.6, 1.8];
  let baby = false;
  try {
    baby = !!entity.getComponent("minecraft:is_baby");
  } catch {}
  return baby ? [w / 2, h / 2] : [w, h];
}

export function centerOf(entity) {
  const [, h] = sizeOf(entity);
  return add(entity.location, { x: 0, y: h / 2, z: 0 });
}

/** Does the path from `a` to `b`, `pad` blocks thick, touch the entity's box? (Checked every 0.2 blocks.) */
export function pathTouches(a, b, entity, pad) {
  const [w, h] = sizeOf(entity);
  const l = entity.location;
  const hw = w / 2 + pad;
  const steps = Math.max(1, Math.ceil(distance(a, b) / 0.2));
  for (let i = 0; i <= steps; i++) {
    const p = add(a, scale(sub(b, a), i / steps));
    if (Math.abs(p.x - l.x) <= hw && Math.abs(p.z - l.z) <= hw && p.y >= l.y - pad && p.y <= l.y + h + pad) return true;
  }
  return false;
}

/** First point of the path where it touches the entity's box (for where a hook bites). */
export function firstTouch(a, b, entity, pad) {
  const steps = Math.max(1, Math.ceil(distance(a, b) / 0.2));
  for (let i = 0; i <= steps; i++) {
    const p = add(a, scale(sub(b, a), i / steps));
    if (pathTouches(p, p, entity, pad)) return { point: p, fraction: i / steps };
  }
  return undefined;
}

export const isItemOrOrb = (e) => e.typeId === "minecraft:item" || e.typeId === "minecraft:xp_orb";
export const isOurs = (e) => e.typeId.startsWith("heros_toolkit:");

/** Mobs and players: anything with health. */
export function isLiving(e) {
  try {
    return !!e.getComponent("minecraft:health");
  } catch {
    return false;
  }
}

export function isCreative(player) {
  try {
    return player.getGameMode() === GameMode.Creative;
  } catch {
    return false;
  }
}

/** Where the tools come from: in front of the eyes, a little low. */
export function eyeStart(player, ahead, drop) {
  const eye = player.getHeadLocation();
  const look = player.getViewDirection();
  return { start: add(sub(eye, { x: 0, y: drop, z: 0 }), scale(look, ahead)), look };
}

/** Roughly where the tool is held (HookshotRenderer.handPosition): ahead of, right of and below the eyes. */
export function handOf(player) {
  const eye = player.getHeadLocation();
  const f = player.getViewDirection();
  let right = { x: -f.z, y: 0, z: f.x }; // forward x up
  right = length(right) < 1e-2 ? { x: 1, y: 0, z: 0 } : normalize(right);
  const up = normalize({ x: right.y * f.z - right.z * f.y, y: right.z * f.x - right.x * f.z, z: right.x * f.y - right.y * f.x });
  return sub(add(add(eye, scale(f, 0.45)), scale(right, 0.32)), scale(up, 0.32));
}

/**
 * Hits an entity for a player. When the weapon has Looting, a stand-in sword with that Looting level is put in the
 * player's selected slot for the hit and the slot is put back right after (vanilla reads Looting off the killer's
 * held item when a mob dies; Java does the same swap).
 */
/**
 * The ways to ask the game for this hit, best first; the first one it accepts is used. Projectile damage
 * has to name the projectile: asked for as { cause: projectile } with only the player, it did nothing in game.
 */
function damageForms(player, cause, projectile) {
  const forms = [];
  if (projectile?.isValid) forms.push({ damagingEntity: player, damagingProjectile: projectile });
  if (cause && cause !== EntityDamageCause.projectile) forms.push({ cause, damagingEntity: player });
  forms.push({ cause: EntityDamageCause.entityAttack, damagingEntity: player });
  return forms;
}

export function hitFor(player, target, amount, cause, looting, projectile) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  const slot = player.selectedSlotIndex;
  let held;
  let swapped = false;
  if (looting > 0 && inv) {
    held = inv.getItem(slot);
    const proxy = new ItemStack("minecraft:wooden_sword", 1);
    const type = EnchantmentTypes.get("looting");
    try {
      if (type) {
        proxy.getComponent("minecraft:enchantable")?.addEnchantment({ type, level: Math.min(looting, 3) });
        inv.setItem(slot, proxy);
        swapped = true;
      }
    } catch {}
  }
  try {
    for (const form of damageForms(player, cause, projectile)) {
      let done = false;
      try {
        done = target.applyDamage(amount, form);
      } catch {}
      if (done) break;
    }
  } finally {
    if (swapped) inv.setItem(slot, held);
  }
}

/** Java's shove: pushes a mob along a flight direction, respecting knockback resistance (applyKnockback does). */
export function shove(target, strength, direction) {
  const flat = normalize({ x: direction.x, y: 0, z: direction.z });
  if (strength <= 0 || length(flat) < 1e-6) return;
  try {
    target.applyKnockback({ x: flat.x * strength, z: flat.z * strength }, 0.2);
  } catch {}
}

/**
 * Wears a tool by `amount`, honoring Unbreaking (1 in level+1 chance per point). Returns the damaged stack, or
 * undefined if it broke. Nothing happens in creative.
 */
export function wear(stack, amount, creative) {
  if (creative || !stack) return stack;
  const dur = stack.getComponent("minecraft:durability");
  if (!dur) return stack;
  const unbreaking = vanillaLevel(stack, "unbreaking");
  for (let i = 0; i < amount; i++) {
    if (unbreaking > 0 && Math.random() >= 1 / (unbreaking + 1)) continue;
    if (dur.damage + 1 >= dur.maxDurability) return undefined;
    dur.damage += 1;
  }
  return stack;
}

/** Wears the tool in the player's selected slot; plays the break sound if it breaks. */
export function wearHeld(player, amount) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  const slot = player.selectedSlotIndex;
  const stack = inv?.getItem(slot);
  if (!stack) return;
  const after = wear(stack, amount, isCreative(player));
  inv.setItem(slot, after);
  if (!after) player.dimension.playSound("random.break", player.location, { volume: 1 });
}

/** Gives an item to a player: into `slot` if it's free, else anywhere in the inventory, else at their feet. */
export function give(player, stack, slot) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (inv) {
    if (slot !== undefined && !inv.getItem(slot)) {
      inv.setItem(slot, stack);
      return;
    }
    const left = inv.addItem(stack);
    if (!left) return;
    stack = left;
  }
  player.dimension.spawnItem(stack, player.location);
}

export function sound(dimension, id, location, volume = 1, pitch = 1) {
  try {
    dimension.playSound(id, location, { volume, pitch });
  } catch {}
}

export function particle(dimension, id, location) {
  try {
    dimension.spawnParticle(id, location);
  } catch {}
}

export let tick = 0;
system.runInterval(() => {
  tick++;
});
