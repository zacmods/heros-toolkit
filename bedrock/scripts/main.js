// Hero's Toolkit for Bedrock: connects the tools, books, shop and guide to the game's events.
import { world, system, Player, EntityDamageCause } from "@minecraft/server";
import { parseBook, toolOf } from "./enchants.js";
import { tick } from "./common.js";
import { useHookshot, isHookshot, pulled } from "./hookshot.js";
import { throwBoomerang, resumeBoomerang, BOOMERANG_ITEM } from "./boomerang.js";
import { startDraw, release, SLINGSHOT_ITEM } from "./slingshot.js";
import { untracked } from "./projectiles.js";
import { openShop, isLibrarian } from "./shop.js";
import { openAnvil, bookEnchants, ANVILS } from "./anvil.js";
import { openGuide, GUIDE_ITEM } from "./guide.js";

/** Last tick each player used a tool, so one click that the game reports twice (block + item) fires once. */
const lastUse = new Map();

function useTool(player, stack) {
  if (lastUse.get(player.id) === tick) return;
  lastUse.set(player.id, tick);
  if (isHookshot(stack.typeId)) useHookshot(player, stack);
  else if (stack.typeId === BOOMERANG_ITEM) throwBoomerang(player, stack);
  else if (stack.typeId === GUIDE_ITEM) openGuide(player);
}

const isClickTool = (typeId) => isHookshot(typeId) || typeId === BOOMERANG_ITEM || typeId === GUIDE_ITEM;

// Using a tool in the air...
world.beforeEvents.itemUse.subscribe((event) => {
  const { source: player, itemStack } = event;
  if (!(player instanceof Player) || !isClickTool(itemStack.typeId)) return;
  event.cancel = true;
  system.run(() => {
    const stack = player.getComponent("minecraft:inventory")?.container?.getItem(player.selectedSlotIndex);
    if (stack?.typeId === itemStack.typeId) useTool(player, stack);
  });
});

// ...or at a block within reach (the game reports that as using the block). Books on anvils open the anvil menu.
world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
  const { player, itemStack, block } = event;
  if (!itemStack) return;
  if (ANVILS.includes(block.typeId)) {
    const own = !!parseBook(itemStack.typeId);
    const vanillaBook = itemStack.typeId === "minecraft:enchanted_book" && player.isSneaking;
    if (own || vanillaBook) {
      event.cancel = true;
      if (!event.isFirstEvent) return;
      const slot = player.selectedSlotIndex;
      system.run(() => {
        if (own || bookEnchants(player.getComponent("minecraft:inventory")?.container?.getItem(slot)).length) openAnvil(player, block, slot);
        else player.onScreenDisplay.setActionBar("§7Only Knockback and Looting books go on with a crouch (for the slingshot)");
      });
      return;
    }
  }
  if (!isClickTool(itemStack.typeId)) return;
  event.cancel = true;
  if (!event.isFirstEvent) return;
  system.run(() => {
    const stack = player.getComponent("minecraft:inventory")?.container?.getItem(player.selectedSlotIndex);
    if (stack?.typeId === itemStack.typeId) useTool(player, stack);
  });
});

// The slingshot: hold to draw, let go to fire. (Whichever of "released" and "stopped" the game reports first fires.)
world.afterEvents.itemStartUse.subscribe(({ source, itemStack }) => {
  if (itemStack?.typeId === SLINGSHOT_ITEM) startDraw(source);
});
world.afterEvents.itemReleaseUse.subscribe(({ source, itemStack }) => {
  if (itemStack?.typeId === SLINGSHOT_ITEM) release(source, itemStack);
});
world.afterEvents.itemStopUse.subscribe(({ source, itemStack }) => {
  if (itemStack?.typeId !== SLINGSHOT_ITEM) return;
  const held = source.getComponent("minecraft:inventory")?.container?.getItem(source.selectedSlotIndex);
  if (held?.typeId === SLINGSHOT_ITEM) release(source, held);
});

// Librarians: crouch and use one to see their books.
world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
  const { player, target } = event;
  if (!player.isSneaking || !isLibrarian(target)) return;
  event.cancel = true;
  system.run(() => openShop(player, target));
});

// No fall damage while the hookshot pulls you (and just after).
world.beforeEvents.entityHurt.subscribe((event) => {
  if (event.damageSource.cause !== EntityDamageCause.fall) return;
  const until = pulled.get(event.hurtEntity.id);
  if (until !== undefined && tick <= until) event.cancel = true;
});

// Tips the first few times someone picks up a tool.
const HINTS = {
  hookshot: "Use: fire (use again to reel in)   Crouch + use: switch mode",
  boomerang: "Use: throw it (it comes back)",
  slingshot: "Hold use to pull back, let go to fire a seed",
};
const holding = new Map();
system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    let kind;
    try {
      kind = toolOf(player.getComponent("minecraft:inventory")?.container?.getItem(player.selectedSlotIndex)?.typeId);
    } catch {}
    if (holding.get(player.id) === kind) continue;
    holding.set(player.id, kind);
    if (!kind) continue;
    const key = `heros_toolkit:hint_${kind}`;
    const shown = player.getDynamicProperty(key);
    const n = typeof shown === "number" ? shown : 0;
    if (n >= 3) continue;
    player.setDynamicProperty(key, n + 1);
    player.onScreenDisplay.setActionBar(`§e${HINTS[kind]}`);
  }
}, 10);

// After a reload: boomerangs head home (or drop), leftover hooks and seeds go away.
system.runInterval(() => {
  const players = world.getAllPlayers();
  for (const e of untracked()) {
    try {
      if (e.typeId === "heros_toolkit:boomerang") resumeBoomerang(e, players);
      else e.remove();
    } catch {}
  }
  for (const [id, until] of pulled) if (until < tick) pulled.delete(id);
}, 40);

world.afterEvents.playerLeave.subscribe(({ playerId }) => {
  lastUse.delete(playerId);
  holding.delete(playerId);
});
