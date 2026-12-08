# Hero's Toolkit (Fabric, Minecraft 26.3)

Adventure gear for Minecraft: a hookshot, a boomerang, a slingshot, eight new enchantments, and rupees.

A Zelda-style hookshot for Minecraft. Fire a chain, and depending on the mode it either
**drags things to you** or **zips you to wherever it bites**.

## How it plays

| Action | What happens |
|---|---|
| **Right-click** | Fire the hook (range 24 blocks). |
| **Right-click again** while it's out | Reel it back in early (also cancels a zip). |
| **Sneak + right-click** | Switch between **Fetch** mode (red ring) and **Travel** mode (teal ring). |
| **Sneak** while zipping | Let go mid-flight. |

**Fetch mode** (the default)
- Hits **dropped items / XP orbs**: drags them back to you. Hitting the ground near items also grabs them.
- Hits a **small mob** (about player-sized or smaller): deals 1 heart and drags it to your feet.
  Big mobs (iron golems, wardens, bosses) and other players aren't dragged.
- Hits a **loose block**: yanks it out and brings you its drop. A block counts as "movable" if
  a piston could push it, it's soft (hardness ≤ 2: dirt, sand, gravel, wood, leaves, wool…),
  it's not a container or other block entity, and it doesn't need a pickaxe-type tool to drop
  anything. Each block grab costs 1 durability.
- Hits anything else: *clink*, and the hook comes back.

**Travel mode**
- Hits a block or a mob: pulls **you** to it at speed. No fall damage while you're being pulled, plus a
  little hop when you arrive so you can latch onto the lip of a wall and climb over.

Recipe (shaped):
```
    .  X  T      T = Tripwire Hook
    C  D  X      X = Netherite Scrap (2)
    I  C  .      D = Diamond   C = Iron Chain (2)   I = Iron Ingot
```
It also appears in the Tools & Utilities creative tab. Durability: 1200. Each shot uses 1 (grabbing a
block uses 1 more), which is roughly 20 minutes of non-stop swinging, and much longer with Unbreaking.

## The Boomerang

**Right-click** to throw it. It leaves your hand, flies out about 16 blocks, then curves back to you.
On the way back it flies through walls, so it never gets stuck. If your hand is full when it returns,
it goes into your inventory.

- **Mobs** it passes through take half a heart. Hitting a mob sends it straight back, like in Zelda.
  Each hit costs 1 durability (300 total). With the **Stunning** enchantment, mobs it hits are frozen in place.
- **Grass, ferns and dead bushes** get sliced as it flies. The list is the block tag
  `data/heros_toolkit/tags/block/boomerang_cuttable.json`.
- **Dropped items and XP** it touches ride back with it to you.
- **Walls** make it bounce straight back. It rings bells and triggers target blocks.
- If you die or leave while it's in the air, it drops on the ground where it is. It's never lost.

Recipe (shaped): an L of planks with gold nuggets on its three corners and string in the middle.
```
    N  P  N      N = Gold Nugget (3)
    P  S  .      P = Planks, any wood (2)
    N  .  .      S = String
```

## The Slingshot

**Hold right-click** to pull back, **release** to fire a seed. It's quicker to draw than a bow (full power in
under a second) and uses one seed per shot from your off hand or inventory: wheat, beetroot, melon, pumpkin,
torchflower seeds or pitcher pods.

- **Damage:** half a heart for a quick flick, up to 1.5 hearts at full pull. Melon seeds, pumpkin seeds and
  pitcher pods hit half a heart harder. Torchflower seeds leave a glowing trail.
- **Planting:** a seed that lands on farmland plants itself, so you can sow a field from across a river.
- **Ammo back:** seeds that hit anything else have a 50% chance to drop back as an item.
- **Switches:** rings bells, triggers target blocks and presses wooden buttons.
- Durability 384, 1 per shot. Infinite seeds in creative.

Recipe (shaped): a Y of sticks with a leather pouch between the prongs and string for the band.
```
    S  L  S      S = Stick (4)
    T  S  T      L = Leather
    .  S  .      T = String (2)
```
The ammo list is the item tag `data/heros_toolkit/tags/item/slingshot_ammo.json` (it also picks up seeds from other
mods that use the common `c:seeds` tag).

## Enchantments

All three items work with the enchanting table, anvils and enchanted books, and accept **Unbreaking** and **Mending**.

The slingshot also takes the crossbow's vanilla enchantments, which work on it like this:
**Multishot** fires three seeds in a fan for the price of one (only the middle seed can plant or drop back),
**Piercing (I–IV)** lets a seed pass through 1–4 mobs, and **Quick Charge (I–III)** cuts the full draw from
0.8 s to 0.6 / 0.4 / 0.2 s. As on the crossbow, Multishot and Piercing can't go on the same slingshot.

| Enchantment | Item | Levels | Effect | Where to get it |
|---|---|---|---|---|
| Reach | Hookshot | I–III | +6 blocks of range per level (up to 42) | Enchanting table |
| Quick Draw | Hookshot | I–III | Hook flies, reels and pulls you 25% faster per level | Enchanting table |
| Strong Grip | Hookshot | I–II | I: grabs stone & ores and drags iron-golem-sized mobs. II: iron-block-tier blocks and ravager-sized mobs | Enchanting table |
| Silk Touch / Fortune (vanilla) | Hookshot | I / I–III | Work on grabbed blocks just like on a pickaxe; Silk Touch also lets glass and ice be grabbed | Enchanting table, books |
| Long Throw | Boomerang | I–III | +6 blocks of distance and 15% more speed per level | Enchanting table |
| Sharpness (vanilla) | Boomerang | I–V | Same damage bonus as on a sword, for throws and melee | Enchanting table |
| Fire Aspect (vanilla) | Boomerang | I–II | Sets mobs on fire (4 s per level, kills drop cooked food), leaves a flame trail, lights candles and campfires | Enchanting table |
| Knockback (vanilla) | Boomerang, Slingshot | I–II | Throws and seeds shove mobs along their path | Enchanting table |
| Looting (vanilla) | Boomerang, Slingshot | I–III | More mob drops from kills by throws and seeds | Enchanting table |
| Stunning | Boomerang | I–III | Mobs it hits are frozen in place: 2.5 s, 3.5 s, 4.5 s | Enchanting table |
| Snap | Slingshot | I–III | +1 damage (half a heart) per level | Enchanting table |
| Sowing | Slingshot | I–II | Plants a 3×3 (I) or 5×5 (II) patch of farmland, using one more seed from your inventory per extra crop | Enchanting table |
| Ricochet | Boomerang | I–III | After a hit, bounces to 1–3 more nearby monsters it can see before coming home | Treasure: loot chests and librarians |

Enchantment definitions are data files in `data/heros_toolkit/enchantment/`, so rarity, costs and max levels
can be tweaked there (or by a data pack) without touching the code.

## Bonus: Rupees
The mod includes a built-in resource pack, **Hero's Toolkit: Rupees**, that's on by default. It redraws
emeralds as rupees and renames them everywhere the game shows the word:

| Was | Now |
|---|---|
| Emerald | Rupee |
| Emerald Ore / Deepslate Emerald Ore | Rupee Ore / Deepslate Rupee Ore |
| Block of Emerald | Block of Rupees |
| Emerald Material (armor trims) | Rupee Material |

Villager trades use the item name, so they show "Rupee" too. Only the look and the name change.
Rupees are still emeralds underneath, so recipes, trading and other mods keep working. To turn it off,
go to **Options → Resource Packs** and move "Hero's Toolkit: Rupees" to the left. The renaming covers the
English languages (US, UK, Canada, Australia, New Zealand).

## Learning to use the items

- **Recipe book:** each recipe unlocks in the green recipe book when you pick up a key ingredient
  (hookshot: netherite scrap or a tripwire hook; boomerang: gold nuggets; slingshot: string or leather).
- **Tooltips:** hovering over an item shows its controls, and the hookshot shows its current mode.
- **Guide book:** craft a **book + tripwire hook** (shapeless) to get *Hero's Toolkit Guide*, a 12-page written
  book covering every item, recipe, enchantment and the rupees. Its unlock triggers when you have a book
  or any of the three tools.

All of this text lives in `src/main/resources/assets/heros_toolkit/lang/en_us.json`: the tooltip lines start with
`tooltip.heros_toolkit.` and the book pages are `book.heros_toolkit.guide.1.title`/`.body` through `12`. Edit the text
there; `\n` starts a new line. A book page holds about 14 lines of ~19 characters.

## Getting the .jar (no tools to install)

The project includes a GitHub Actions workflow that compiles the mod for you.

1. Create a new, empty repository on GitHub (it can be private).
2. Upload **everything in this folder**, including the hidden `.github` folder and the `gradle`
   folder. (Easiest: on the repo page choose **uploading an existing file** and drag the folder contents
   in. If your file browser hides `.github`, turn on "show hidden files" first.)
3. Open the repo's **Actions** tab. A **build** run starts automatically on every upload
   (or click **build → Run workflow**). It takes about 3–5 minutes.
4. When it shows a green check, open the run and download **heros-toolkit-jar** from the
   *Artifacts* section. Inside the zip, `heros-toolkit-1.0.0+26.3.jar` is the mod. (Ignore the `-sources.jar`.)

If the run fails (red X), open it, click the failed **build** step, copy the error lines, and send
them back to me to fix.

### Building on your own computer instead
Install a Java 25 JDK, then in this folder run `./gradlew build` (macOS/Linux) or `gradlew.bat build`
(Windows). The jar appears in `build/libs/`. `./gradlew runClient` launches a test game with the mod.

## Playing it
Install **Fabric Loader** (0.20.1+) for Minecraft **26.3**, then put the hookshot jar and
**Fabric API** in your `mods` folder. Works in the Modrinth App, Prism, or the vanilla launcher.
It must be installed on both the server and the clients for multiplayer.

## Publishing on Modrinth
1. Sign in at modrinth.com → **Create a project** → type **Mod**.
2. Upload `src/main/resources/assets/heros_toolkit/icon.png` as the icon. Write a description (the
   "How it plays" section above works), and add some screenshots of it in action.
3. **Versions → Create version**: upload the jar, set **Loader: Fabric**, **Game version: 26.3**,
   and add **Fabric API** as a **required** dependency.
4. Pick a license (this project ships with MIT; change `LICENSE` if you prefer another), then submit for review.

Before publishing, put your name in `"authors"` in `src/main/resources/fabric.mod.json`,
and optionally add `"homepage"`/`"sources"` links under `"contact"`.

## Tweaking it
All the gameplay numbers are constants at the top of
`src/main/java/com/hookshot/HookshotEntity.java`: range, speeds, max block hardness, damage,
max mob size. Change them and rebuild.

Blocks that should never be grabbable live in the block tag
`data/heros_toolkit/tags/block/ungrabbable.json` (glass and ice by default). Servers can extend it with a data pack.

Textures are 16×16 PNGs in `src/main/resources/assets/heros_toolkit/textures/item/`. Replace them freely.

## Bedrock Edition

The `bedrock/` folder makes the Bedrock add-on, `Heros-Toolkit.mcaddon`. It needs Bedrock 26.60 or newer and no experiments. GitHub tests and builds it on every push: download **heros-toolkit-mcaddon** from the run's *Artifacts*. To build it yourself, run `python3 bedrock/build_packs.py . build/bedrock` (needs Pillow). The store page text is in `bedrock/CURSEFORGE.md`.

The add-on has three packs:
- the behavior pack;
- its resource pack;
- **Hero's Toolkit: Rupees**, a separate resource pack so it can be switched off, as in Java.

On Bedrock the mod's own enchantments are sold as enchanted books by librarians (crouch and use one) and put on with an anvil. Trust per librarian unlocks levels II and III, and Ricochet is rare.

| Path | What it is |
|---|---|
| `bedrock/scripts/hookshot.js`, `boomerang.js`, `slingshot.js` | The three tools, ported from the Java entities and items tick for tick |
| `bedrock/scripts/common.js` | The Java tuning numbers, vector maths, mob sizes, damage and durability helpers |
| `bedrock/scripts/enchants.js`, `anvil.js`, `shop.js` | The mod's enchantments (stored on the item, shown as lore), the anvil menu, the librarian shop |
| `bedrock/scripts/guide.js` | The guide book, as menu pages |
| `bedrock/scripts/tables.js` | Generated block-hardness and mob-size data (`bedrock/tools/gen_tables.mjs`), for the grab and pull rules |
| `bedrock/build_packs.py` | Builds the packs: item art, recipes and names from `src/main/resources`, flying models drawn from the item textures |
| `bedrock/tests/` | 38 checks against the Java numbers and a mock of the game (set `BEDROCK_SAMPLES` to a bedrock-samples checkout for one more: sound names) |

If you change a number in the Java code, change it in `bedrock/scripts/common.js` too.

## Project layout
```
src/main/java/com/hookshot/
  HookshotMod.java       registers the item, hook entity, mode component, creative tab entry
  HookshotItem.java      right-click / sneak-toggle behaviour
  HookshotEnchantments.java  names the mod's enchantments and reads their levels
  HookshotEntity.java    the flying hook: hit detection, fetching, block grabbing, zipping
  BoomerangItem.java     throwing
  BoomerangEntity.java   the boomerang's flight, stun, grass cutting, loot pickup, catch
  SlingshotItem.java     draw-and-release, ammo, Spread/Snap
  SeedProjectile.java    the flying seed: damage, planting/Sowing, drop-back, buttons
src/client/java/com/hookshot/client/
  HookshotClient.java    client setup
  HookshotRenderer.java  draws the hook head + chain back to your hand
  BoomerangRenderer.java draws the spinning boomerang
  SeedRenderer.java      draws flying seeds
src/main/resources/      fabric.mod.json, textures, models, lang, recipe, block tag
src/main/resources/resourcepacks/rupees/   the built-in Rupees pack
```
