// The librarian's book shop: crouch and use a librarian to buy the mod's enchanted books for rupees (emeralds).
//
// Each librarian stocks 2-3 of the seven common books (picked the first time anyone opens the shop), and about
// 1 in 5 also has the rare Ricochet. Every stocked book can be bought once per Minecraft day. Trust is per player:
// the more books you buy from a librarian, the stronger the books they'll sell you (level II after 3, level III and
// Ricochet after 6).
import { world, system, ItemStack } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { NS, ENCHANTS, ROMAN, bookId } from "./enchants.js";
import { sound, particle } from "./common.js";

const P_SHOP = `${NS}:shop`;
export const COMMON = Object.keys(ENCHANTS).filter((id) => !ENCHANTS[id].rare && !ENCHANTS[id].vanilla);
export const RICOCHET_CHANCE = 0.2;
/** Books bought from this librarian needed for level I, II and III. */
export const TRUST_STEPS = [0, 0, 3, 6];
const BASE_PRICE = [0, 8, 16, 26];
const COST_FACTOR = { 1: 0.75, 2: 1, 4: 1.5 };
const RUPEE = "minecraft:emerald";

/** Highest book level this player may buy, from how many they've bought here. */
export function trustLevel(bought) {
  return bought >= TRUST_STEPS[3] ? 3 : bought >= TRUST_STEPS[2] ? 2 : 1;
}

/** Price in rupees: 8 / 16 / 26 by level, cheaper for Snap, dearer for Strong Grip and Ricochet. */
export function price(id, level) {
  return Math.round(BASE_PRICE[level] * (COST_FACTOR[ENCHANTS[id].anvilCost] ?? 1));
}

/** A new librarian's stock. */
export function rollShop(random = Math.random) {
  const pool = [...COMMON];
  const count = random() < 0.5 ? 2 : 3;
  const stock = [];
  for (let i = 0; i < count; i++) stock.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return { stock, ricochet: random() < RICOCHET_CHANCE, trust: {}, day: -1, sold: [] };
}

/** What this player sees: every level of every stocked book, with why it can't be bought yet, if so. */
export function offers(shop, playerId) {
  const trust = trustLevel(shop.trust[playerId] ?? 0);
  const list = [];
  const ids = shop.ricochet ? [...shop.stock, "ricochet"] : shop.stock;
  for (const id of ids) {
    const rare = !!ENCHANTS[id].rare;
    for (let level = 1; level <= ENCHANTS[id].max; level++) {
      let locked;
      if (shop.sold.includes(id)) locked = "Sold out today";
      else if (rare && trust < 3) locked = "Only for trusted customers";
      else if (level > trust) locked = "Buy more to unlock";
      list.push({ id, level, price: price(id, level), locked });
    }
  }
  return list;
}

/** Restocks a new day. Returns whether anything changed. */
export function restock(shop, day) {
  if (shop.day === day) return false;
  shop.day = day;
  shop.sold = [];
  return true;
}

export function isLibrarian(entity) {
  if (entity?.typeId !== "minecraft:villager_v2") return false;
  try {
    return entity.getComponent("minecraft:variant")?.value === 5 && !entity.getComponent("minecraft:is_baby");
  } catch {
    return false;
  }
}

function load(villager) {
  try {
    const raw = villager.getDynamicProperty(P_SHOP);
    if (typeof raw === "string") return JSON.parse(raw);
  } catch {}
  return rollShop();
}

function save(villager, shop) {
  villager.setDynamicProperty(P_SHOP, JSON.stringify(shop));
}

export function rupees(player) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  let n = 0;
  if (inv) for (let i = 0; i < inv.size; i++) if (inv.getItem(i)?.typeId === RUPEE) n += inv.getItem(i).amount;
  return n;
}

function pay(player, amount) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  for (let i = 0; i < inv.size && amount > 0; i++) {
    const stack = inv.getItem(i);
    if (stack?.typeId !== RUPEE) continue;
    const take = Math.min(stack.amount, amount);
    amount -= take;
    if (take === stack.amount) inv.setItem(i, undefined);
    else {
      stack.amount -= take;
      inv.setItem(i, stack);
    }
  }
}

function trustBar(bought) {
  const steps = [TRUST_STEPS[2], TRUST_STEPS[3]];
  const filled = 1 + steps.filter((n) => bought >= n).length;
  return "§a" + "■".repeat(filled) + "§8" + "■".repeat(3 - filled);
}

/** Opens the shop for a player. `note` is shown at the top (e.g. after a purchase). */
export async function openShop(player, villager, note = "") {
  if (!villager.isValid) return;
  const shop = load(villager);
  if (restock(shop, world.getDay())) save(villager, shop);
  const bought = shop.trust[player.id] ?? 0;
  const list = offers(shop, player.id);
  const have = rupees(player);

  const form = new ActionFormData().title("Librarian's Enchanted Books");
  form.body(
    `${note ? note + "\n\n" : ""}Trust: ${trustBar(bought)}§r   You have §a${have}§r rupee${have === 1 ? "" : "s"}.\n` +
      `§7Each book sells once a day. Buy more to be offered stronger ones.`,
  );
  for (const o of list) {
    const name = `${ENCHANTS[o.id].name} ${ROMAN[o.level]}`;
    form.button(o.locked ? `§8${name}\n§8${o.locked}` : `${name}\n§2${o.price} rupees`, "textures/items/book_enchanted");
  }
  form.button("Done");

  const res = await form.show(player);
  if (res.canceled || res.selection === undefined || res.selection >= list.length) return;
  const pick = list[res.selection];
  if (pick.locked) {
    sound(player.dimension, "mob.villager.no", villager.location, 1, 1);
    system.run(() => openShop(player, villager, `§c${pick.locked}.`));
    return;
  }
  system.run(() => buy(player, villager, pick));
}

function buy(player, villager, pick) {
  if (!villager.isValid) return;
  const shop = load(villager);
  restock(shop, world.getDay());
  const still = offers(shop, player.id).find((o) => o.id === pick.id && o.level === pick.level);
  if (!still || still.locked) {
    openShop(player, villager);
    return;
  }
  if (rupees(player) < still.price) {
    sound(player.dimension, "mob.villager.no", villager.location, 1, 1);
    openShop(player, villager, `§cYou need ${still.price} rupees for that one.`);
    return;
  }
  pay(player, still.price);
  const inv = player.getComponent("minecraft:inventory")?.container;
  const book = new ItemStack(bookId(pick.id, pick.level), 1);
  const left = inv?.addItem(book);
  if (left) player.dimension.spawnItem(left, player.location);
  shop.sold.push(pick.id);
  shop.trust[player.id] = (shop.trust[player.id] ?? 0) + 1;
  save(villager, shop);
  sound(player.dimension, "mob.villager.yes", villager.location, 1, 1);
  particle(villager.dimension, "minecraft:villager_happy", { ...villager.location, y: villager.location.y + 1.8 });
  const before = trustLevel(shop.trust[player.id] - 1);
  const after = trustLevel(shop.trust[player.id]);
  const note = after > before ? `§aThanks! This librarian now trusts you with level ${ROMAN[after]} books.` : "§aThanks for your business!";
  openShop(player, villager, note);
}
