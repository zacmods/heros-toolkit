// Hero's Toolkit Guide: the Java mod's guide book, as pages in a menu (Bedrock recipes can't make written books).
import { system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { sound } from "./common.js";

export const GUIDE_ITEM = "heros_toolkit:guide";

export const PAGES = [
  ["Hero's Toolkit", "A field guide for adventurers.\n\n2  Hookshot\n5  Boomerang\n7  Slingshot\n9  Enchantments\n13 Rupees\n\nby ZacMods"],
  ["The Hookshot", "A chain launcher that grabs things, or pulls you to them.\n\nCraft it (rows):\n-  Scrap  Hook\nChain Diamond Scrap\nIron  Chain  -"],
  ["Fetch Mode", "Use it to fire. The hook grabs:\n- dropped items & XP\n- small mobs\n- soft blocks like dirt, sand and wood\n\nUse it again to reel it in early."],
  ["Travel Mode", "Crouch and use it to switch modes. In Travel mode the hook pulls YOU to whatever it hits.\n\nNo fall damage while you're pulled. Crouch to let go."],
  ["The Boomerang", "Use it to throw. It flies out and comes back to your hand.\n\nCraft it (rows):\nNugget Plank Nugget\nPlank String  -\nNugget  -  -"],
  ["Boomerang Tricks", "- Slices grass and ferns\n- Carries items and XP back to you\n- Bounces off walls and rings bells\n- If you fall, it drops where it was. Never lost!"],
  ["The Slingshot", "Hold use to pull back, let go to fire. Ammo: any seeds in your inventory.\n\nCraft it (rows):\nStick Leather Stick\nString Stick String\n-  Stick  -"],
  ["Slingshot Tricks", "- Seeds that land on farmland plant themselves\n- Missed seeds may drop back\n- Presses wooden buttons\n- Melon & pumpkin seeds hit harder\n- Torchflower seeds glow"],
  ["Hookshot Magic", "Reach: longer chain\nQuick Draw: faster\nStrong Grip: grabs stone, ores and bigger mobs\nSilk Touch / Fortune: work on grabbed blocks\n\nPlus Unbreaking and Mending."],
  ["Boomerang Magic", "Long Throw: farther\nSharpness: damage\nStunning: freezes mobs\nFire Aspect: burns mobs\nRicochet (rare): bounces to more monsters\nAlso: Knockback, Looting"],
  ["Slingshot Magic", "Snap: more damage\nSowing: plants a whole patch\nAlso: Multishot, Piercing, Quick Charge, Knockback, Looting\n\nAll three tools take Unbreaking and Mending."],
  ["Getting the Books", "Librarians sell them: crouch and use a librarian. Each one keeps 2 or 3 kinds, once a day each.\n\nThe more you buy from a librarian, the more they trust you: level II, then III. Some even sell Ricochet."],
  ["Using the Books", "Use a book on an anvil and pick the tool. It costs levels, like any anvil.\n\nKnockback or Looting for the slingshot: crouch and use that enchanted book on an anvil."],
  ["Rupees", "Emeralds are now rupees! Trade them as usual.\n\nDon't like it? Turn off the \"Hero's Toolkit: Rupees\" resource pack.\n\nHyah!"],
];

export async function openGuide(player, page = 0) {
  const [title, body] = PAGES[page];
  const form = new ActionFormData().title(title).body(`${body}\n\n§8Page ${page + 1} of ${PAGES.length}`);
  /** @type {{label: string, to: number}[]} */
  const buttons = [];
  if (page < PAGES.length - 1) buttons.push({ label: "Next page", to: page + 1 });
  if (page > 0) buttons.push({ label: "Previous page", to: page - 1 });
  if (page > 0) buttons.push({ label: "Contents", to: 0 });
  for (const b of buttons) form.button(b.label);
  form.button("Close");
  const res = await form.show(player);
  if (res.canceled || res.selection === undefined || res.selection >= buttons.length) return;
  const next = buttons[res.selection].to;
  sound(player.dimension, "item.book.page_turn", player.location, 1, 1);
  system.run(() => openGuide(player, next));
}
