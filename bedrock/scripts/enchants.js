// Hero's Toolkit enchantments on Bedrock.
//
// Vanilla enchantments go on the tools the normal way: the hookshot uses the pickaxe enchantment slot (Silk Touch,
// Fortune, Unbreaking, Mending), the boomerang the sword slot (Sharpness, Fire Aspect, Knockback, Looting...)
// and the slingshot the crossbow slot (Multishot, Piercing, Quick Charge...).
//
// The mod's own enchantments can't be registered on Bedrock, so they are kept on the item stack itself (a dynamic
// property) and shown as lore lines that look like enchantment lines. They come as enchanted books from librarians
// and go on with an anvil. Knockback and Looting on the slingshot are kept the same way, because Bedrock's crossbow
// slot can't hold them.
import { ItemStack } from "@minecraft/server";

export const NS = "heros_toolkit";
const P_ENCHANTS = `${NS}:enchants`;
const P_ANVIL_USES = `${NS}:anvil_uses`;

/**
 * name, max level, which tool takes it, anvil cost (as in the Java data files), and whether it's the rare one.
 * @type {Record<string, {name: string, max: number, tool: string, anvilCost: number, rare?: boolean, vanilla?: boolean}>}
 */
export const ENCHANTS = {
  reach: { name: "Reach", max: 3, tool: "hookshot", anvilCost: 2 },
  quick_draw: { name: "Quick Draw", max: 3, tool: "hookshot", anvilCost: 2 },
  strong_grip: { name: "Strong Grip", max: 2, tool: "hookshot", anvilCost: 4 },
  long_throw: { name: "Long Throw", max: 3, tool: "boomerang", anvilCost: 2 },
  stunning: { name: "Stunning", max: 3, tool: "boomerang", anvilCost: 2 },
  ricochet: { name: "Ricochet", max: 3, tool: "boomerang", anvilCost: 4, rare: true },
  snap: { name: "Snap", max: 3, tool: "slingshot", anvilCost: 1 },
  sowing: { name: "Sowing", max: 2, tool: "slingshot", anvilCost: 2 },
  // Vanilla enchantments the slingshot takes in Java, from a vanilla enchanted book on an anvil.
  knockback: { name: "Knockback", max: 2, tool: "slingshot", anvilCost: 2, vanilla: true },
  looting: { name: "Looting", max: 3, tool: "slingshot", anvilCost: 4, vanilla: true },
};

export const TOOL_NAMES = { hookshot: "Hookshot", boomerang: "Boomerang", slingshot: "Slingshot" };

/** The mod's enchanted books: one item per enchantment and level. */
export const BOOKS = Object.entries(ENCHANTS)
  .filter(([, e]) => !e.vanilla)
  .flatMap(([id, e]) => Array.from({ length: e.max }, (_, i) => ({ id, level: i + 1, typeId: bookId(id, i + 1) })));

export function bookId(id, level) {
  return `${NS}:book_${id}_${level}`;
}

/** @returns {{id: string, level: number} | undefined} */
export function parseBook(typeId) {
  const m = /^heros_toolkit:book_([a-z_]+)_(\d)$/.exec(typeId ?? "");
  return m && ENCHANTS[m[1]] ? { id: m[1], level: Number(m[2]) } : undefined;
}

/** "hookshot", "boomerang", "slingshot" or undefined. Both hookshot modes are the hookshot. */
export function toolOf(typeId) {
  if (typeId === `${NS}:hookshot` || typeId === `${NS}:hookshot_travel`) return "hookshot";
  if (typeId === `${NS}:boomerang`) return "boomerang";
  if (typeId === `${NS}:slingshot`) return "slingshot";
  return undefined;
}

export const ROMAN = ["", "I", "II", "III", "IV", "V"];

/** The mod's enchantments on a stack, e.g. { reach: 2 }. */
export function customEnchants(stack) {
  if (!stack) return {};
  try {
    const raw = stack.getDynamicProperty(P_ENCHANTS);
    return typeof raw === "string" ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/** Stores the mod's enchantments on a stack and rewrites its enchantment lore lines. */
export function setCustomEnchants(stack, levels) {
  const clean = Object.fromEntries(Object.entries(levels).filter(([id, l]) => ENCHANTS[id] && l > 0));
  stack.setDynamicProperty(P_ENCHANTS, Object.keys(clean).length ? JSON.stringify(clean) : undefined);
  stack.setLore(Object.keys(ENCHANTS).filter((id) => clean[id]).map((id) => `§r§7${ENCHANTS[id].name} ${ROMAN[clean[id]]}`));
}

/** Level of a vanilla enchantment (e.g. "sharpness") on a stack, or 0. */
export function vanillaLevel(stack, id) {
  try {
    return stack?.getComponent("minecraft:enchantable")?.getEnchantment(id)?.level ?? 0;
  } catch {
    return 0;
  }
}

/** Level of any enchantment the tools use: the mod's own (stored), else the vanilla one. */
export function enchantLevel(stack, id) {
  return customEnchants(stack)[id] ?? vanillaLevel(stack, id);
}

/**
 * Putting a book of `bookLevel` on a tool that has `current`: like the vanilla anvil, a higher book replaces the
 * level, an equal one goes up one (to the max), and a lower one does nothing.
 */
export function combinedLevel(current, bookLevel, max) {
  if (bookLevel > current) return Math.min(bookLevel, max);
  if (bookLevel === current && current < max) return current + 1;
  return current;
}

/** How many times an item has been worked on an anvil by this mod (drives the cost, like vanilla's repair cost). */
export function anvilUses(stack) {
  const n = stack?.getDynamicProperty(P_ANVIL_USES);
  return typeof n === "number" ? n : 0;
}

export function setAnvilUses(stack, n) {
  stack.setDynamicProperty(P_ANVIL_USES, n);
}

/**
 * Experience levels to apply a book, as the vanilla anvil prices a book: half the enchantment's anvil cost (at
 * least 1) per level of the result, plus the item's prior-work penalty (0, 1, 3, 7, 15...).
 */
export function anvilCost(id, resultLevel, uses) {
  return Math.max(1, Math.floor(ENCHANTS[id].anvilCost / 2)) * resultLevel + (2 ** uses - 1);
}

/** Vanilla's limit: anything costing 40 levels or more is "Too Expensive!" (except in creative). */
export const TOO_EXPENSIVE = 40;

/**
 * Copies a tool to another item type (used to switch the hookshot's mode, which is shown by a different icon):
 * name, durability, vanilla and custom enchantments, lore and any other stored data.
 */
export function convertTool(stack, typeId) {
  const out = new ItemStack(typeId, 1);
  out.nameTag = stack.nameTag;
  out.keepOnDeath = stack.keepOnDeath;
  out.lockMode = stack.lockMode;
  const fromDur = stack.getComponent("minecraft:durability");
  const toDur = out.getComponent("minecraft:durability");
  if (fromDur && toDur) toDur.damage = fromDur.damage;
  const ench = stack.getComponent("minecraft:enchantable")?.getEnchantments() ?? [];
  if (ench.length) out.getComponent("minecraft:enchantable")?.addEnchantments(ench);
  for (const key of stack.getDynamicPropertyIds()) out.setDynamicProperty(key, stack.getDynamicProperty(key));
  out.setLore(stack.getLore());
  return out;
}
