// Putting books on the tools: use one of the mod's enchanted books on an anvil (or crouch and use a vanilla
// Knockback or Looting book, for the slingshot), then pick the tool. Costs experience levels like the vanilla
// anvil, and sometimes wears the anvil down.
import { system, BlockPermutation } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import {
  ENCHANTS, ROMAN, TOOL_NAMES, TOO_EXPENSIVE, parseBook, toolOf, customEnchants, setCustomEnchants, combinedLevel,
  anvilUses, setAnvilUses, anvilCost,
} from "./enchants.js";
import { isCreative, sound } from "./common.js";

export const ANVILS = ["minecraft:anvil", "minecraft:chipped_anvil", "minecraft:damaged_anvil"];

/** The enchantments a book in hand offers: the mod's books, or Knockback/Looting from a vanilla enchanted book. */
export function bookEnchants(stack) {
  const own = parseBook(stack?.typeId);
  if (own) return [own];
  if (stack?.typeId !== "minecraft:enchanted_book") return [];
  try {
    return (stack.getComponent("minecraft:enchantable")?.getEnchantments() ?? [])
      .map((e) => ({ id: e.type.id.replace("minecraft:", ""), level: e.level }))
      .filter((e) => ENCHANTS[e.id]?.vanilla);
  } catch {
    return [];
  }
}

/** What applying a book's enchantments to a tool would do: the new levels and the cost (undefined if nothing). */
export function planUpgrade(tool, enchants) {
  const kind = toolOf(tool.typeId);
  const have = customEnchants(tool);
  const next = { ...have };
  let cost = 0;
  const changes = [];
  for (const { id, level } of enchants) {
    const def = ENCHANTS[id];
    if (!def || def.tool !== kind) continue;
    const current = have[id] ?? 0;
    const result = combinedLevel(current, level, def.max);
    if (result === current) continue;
    next[id] = result;
    changes.push({ id, from: current, to: result });
    cost += anvilCost(id, result, 0);
  }
  if (!changes.length) return undefined;
  cost += 2 ** anvilUses(tool) - 1;
  return { next, changes, cost };
}

function describe(changes) {
  return changes.map((c) => `${ENCHANTS[c.id].name} ${c.from ? ROMAN[c.from] + " → " : ""}${ROMAN[c.to]}`).join(", ");
}

/** The anvil menu. `bookSlot` is where the book is (the selected slot when it was used). */
export async function openAnvil(player, anvilBlock, bookSlot) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  const book = inv?.getItem(bookSlot);
  const enchants = bookEnchants(book);
  if (!inv || !enchants.length) return;
  const wanted = new Set(enchants.map((e) => ENCHANTS[e.id].tool));

  const choices = [];
  for (let i = 0; i < inv.size; i++) {
    const tool = inv.getItem(i);
    if (!tool || !wanted.has(toolOf(tool.typeId) ?? "")) continue;
    choices.push({ slot: i, tool, plan: planUpgrade(tool, enchants) });
  }
  const what = enchants.map((e) => `${ENCHANTS[e.id].name} ${ROMAN[e.level]}`).join(", ");
  const toolName = [...wanted].map((t) => TOOL_NAMES[t]).join(" or ");
  const form = new ActionFormData().title("Anvil");
  if (!choices.length) {
    form.body(`This book (${what}) goes on a ${toolName}. Bring one in your inventory.`).button("OK");
    await form.show(player);
    return;
  }
  const creative = isCreative(player);
  form.body(`Book: §d${what}§r\nChoose what to put it on. You have §a${player.level}§r levels.`);
  for (const c of choices) {
    const name = c.tool.nameTag ?? TOOL_NAMES[toolOf(c.tool.typeId)];
    if (!c.plan) form.button(`§8${name}\n§8Already has it`);
    else if (c.plan.cost >= TOO_EXPENSIVE && !creative) form.button(`§8${name}: ${describe(c.plan.changes)}\n§cToo Expensive!`);
    else form.button(`${name}: ${describe(c.plan.changes)}\n§2${c.plan.cost} level${c.plan.cost === 1 ? "" : "s"}`);
  }
  form.button("Cancel");
  const res = await form.show(player);
  if (res.canceled || res.selection === undefined || res.selection >= choices.length) return;
  system.run(() => apply(player, anvilBlock, bookSlot, choices[res.selection]));
}

function apply(player, anvilBlock, bookSlot, choice) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  const book = inv?.getItem(bookSlot);
  const tool = inv?.getItem(choice.slot);
  if (!book || !tool || tool.typeId !== choice.tool.typeId) return;
  const plan = planUpgrade(tool, bookEnchants(book));
  const creative = isCreative(player);
  if (!plan) {
    player.onScreenDisplay.setActionBar("§7It already has that");
    return;
  }
  if (!creative && plan.cost >= TOO_EXPENSIVE) {
    player.onScreenDisplay.setActionBar("§cToo Expensive!");
    return;
  }
  if (!creative && player.level < plan.cost) {
    player.onScreenDisplay.setActionBar(`§cYou need ${plan.cost} levels (you have ${player.level})`);
    sound(player.dimension, "random.anvil_land", player.location, 0.3, 2);
    return;
  }
  setCustomEnchants(tool, plan.next);
  setAnvilUses(tool, anvilUses(tool) + 1);
  inv.setItem(choice.slot, tool);
  if (!creative) {
    player.addLevels(-plan.cost);
    inv.setItem(bookSlot, undefined);
  }
  player.onScreenDisplay.setActionBar(`§a${describe(plan.changes)}`);
  wearAnvil(player, anvilBlock, creative);
}

/** Like the vanilla anvil: a 12% chance each use to get chipped, then damaged, then break. */
function wearAnvil(player, block, creative) {
  const at = block.location;
  if (creative || Math.random() >= 0.12) {
    sound(player.dimension, "random.anvil_use", at, 1, 1);
    return;
  }
  try {
    const i = ANVILS.indexOf(block.typeId);
    if (i < 0) return;
    if (i === ANVILS.length - 1) {
      block.setType("minecraft:air");
      sound(player.dimension, "random.anvil_break", at, 1, 1);
      return;
    }
    block.setPermutation(BlockPermutation.resolve(ANVILS[i + 1], block.permutation.getAllStates()));
    sound(player.dimension, "random.anvil_use", at, 1, 1);
  } catch {}
}
