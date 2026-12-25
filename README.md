# Hero's Toolkit (Forge, Minecraft 1.21.10)

Adventure gear for Minecraft: a hookshot, a boomerang, a slingshot, nine new enchantments, and rupees.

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
| Reach | Hookshot | I–III | +6 blocks of range per level (up to 42) | Enchanting table, chest books |
| Quick Draw | Hookshot | I–III | Hook flies, reels and pulls you 25% faster per level | Enchanting table, chest books |
| Strong Grip | Hookshot | I–II | I: grabs stone & ores and drags iron-golem-sized mobs. II: iron-block-tier blocks and ravager-sized mobs | Enchanting table, chest books |
| Silk Touch / Fortune (vanilla) | Hookshot | I / I–III | Work on grabbed blocks just like on a pickaxe; Silk Touch also lets glass and ice be grabbed | Enchanting table, books |
| Long Throw | Boomerang | I–III | +6 blocks of distance and 15% more speed per level | Enchanting table, chest books |
| Sharpness (vanilla) | Boomerang | I–V | Same damage bonus as on a sword, for throws and melee | Enchanting table |
| Fire Aspect (vanilla) | Boomerang | I–II | Sets mobs on fire (4 s per level, kills drop cooked food), leaves a flame trail, lights candles and campfires | Enchanting table |
| Knockback (vanilla) | Boomerang, Slingshot | I–II | Throws and seeds shove mobs along their path | Enchanting table |
| Looting (vanilla) | Boomerang, Slingshot | I–III | More mob drops from kills by throws and seeds | Enchanting table |
| Stunning | Boomerang | I–III | Mobs it hits are frozen in place: 2.5 s, 3.5 s, 4.5 s | Enchanting table, chest books |
| Snap | Slingshot | I–III | +1 damage (half a heart) per level | Enchanting table, chest books |
| Sowing | Slingshot | I–II | Plants a 3×3 (I) or 5×5 (II) patch of farmland, using one more seed from your inventory per extra crop | Enchanting table, chest books |
| Ricochet | Boomerang | I–III | After a hit, bounces to 1–3 more nearby monsters it can see before coming home | Treasure: loot chests and librarians |
| Pegasus | Boots | I–III | Sprint 15% faster per level (on foot only, not while swimming, flying or riding) | Enchanting table, chest books |

**Chest books:** dungeon, mineshaft, desert pyramid, jungle temple, stronghold (library, corridor and crossing),
woodland mansion, ancient city, pillager outpost, big underwater ruin and igloo chests each get a 25% chance of an
extra enchanted book carrying one of the Hero's Toolkit table enchantments (Ricochet stays a rare treasure). The odds are in
`data/heros_toolkit/loot_table/chests/toolkit_book.json` and the enchantment list is the tag
`data/heros_toolkit/tags/enchantment/chest_loot.json`. These enchantments can also show up in vanilla's own chest books
and librarian trades, like any other table enchantment.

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
- **Guide book:** craft a **book + tripwire hook** (shapeless) to get *Hero's Toolkit Guide*, a 13-page written
  book covering every item, recipe, enchantment and the rupees. Its unlock triggers when you have a book
  or any of the three tools.

All of this text lives in `src/main/resources/assets/heros_toolkit/lang/en_us.json`: the tooltip lines start with
`tooltip.heros_toolkit.` and the book pages are `book.heros_toolkit.guide.1.title`/`.body` through `13`. Edit the text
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
   *Artifacts* section. Inside the zip, `heros-toolkit-forge-1.1.0+1.21.10.jar` is the mod. (Ignore the `-sources.jar`.)

If the run fails (red X), open it, click the failed **build** step, copy the error lines, and send
them back to me to fix.

### Building on your own computer instead
Install a Java 21 JDK, then in this folder run `./gradlew build` (macOS/Linux) or `gradlew.bat build`
(Windows). The jar appears in `build/libs/`. `./gradlew runClient` launches a test game with the mod.

## Playing it
Install **Forge** (60.1.18 or newer) for Minecraft **1.21.10**, then put the jar in your `mods` folder.
No other mods are needed. Works in the CurseForge app, Prism, or the Forge installer.
It must be installed on both the server and the clients for multiplayer.

The Rupees pack is switched on the first time the mod runs. After that it remembers your choice: the file
`config/heros_toolkit-rupees-enabled-once.txt` records that it has been switched on once (delete it to switch it on again).

## Publishing on CurseForge
The mod is published at https://www.curseforge.com/minecraft/mc-mods/heros-toolkit as **ZacMods**.
For each new version: **Files → Upload file**, choose the jar (not `-sources.jar`), Release type **Release**,
Game version **1.21.10**, Loader **Forge**, Java **21**, Environment **Client** and **Server**. It has no
required dependencies.

## Tweaking it
All the gameplay numbers are constants at the top of
`src/main/java/com/zacmods/herostoolkit/HookshotEntity.java`: range, speeds, max block hardness, damage,
max mob size. Change them and rebuild.

Blocks that should never be grabbable live in the block tag
`data/heros_toolkit/tags/block/ungrabbable.json` (glass and ice by default). Servers can extend it with a data pack.

Textures are 16×16 PNGs in `src/main/resources/assets/heros_toolkit/textures/item/`. Replace them freely.

## Project layout
```
src/main/java/com/zacmods/herostoolkit/
  HookshotMod.java       the @Mod entry point: registers the items, entities, mode component, creative tab entry
  HookshotItem.java      right-click / sneak-toggle behaviour
  HookshotEnchantments.java  names the mod's enchantments and reads their levels
  HookshotEntity.java    the flying hook: hit detection, fetching, block grabbing, zipping
  BoomerangItem.java     throwing
  BoomerangEntity.java   the boomerang's flight, stun, grass cutting, loot pickup, catch
  SlingshotItem.java     draw-and-release, ammo, Spread/Snap
  SeedProjectile.java    the flying seed: damage, planting/Sowing, drop-back, buttons
  HerosLoot.java         the loot modifier that adds the chance of a Hero's Toolkit enchanted book to structure chests
src/client/java/com/zacmods/herostoolkit/client/
  HookshotClient.java    client setup: renderers, tooltips, the built-in Rupees pack
  HookshotRenderer.java  draws the hook head + chain back to your hand
  BoomerangRenderer.java draws the spinning boomerang
  SeedRenderer.java      draws flying seeds
src/main/resources/META-INF/mods.toml   the mod's Forge metadata (filled in from gradle.properties)
src/main/resources/data/forge/loot_modifiers/global_loot_modifiers.json   switches on the chest-book loot modifier
src/main/resources/      textures, models, lang, recipe, block tag
src/main/resources/resourcepacks/rupees/   the built-in Rupees pack
```

## Minecraft versions and loaders

Each jar works with one Minecraft version and one mod loader. The jar name says which: NeoForge jars start with
`heros-toolkit-neoforge-`, Forge jars with `heros-toolkit-forge-`, and every jar ends in the Minecraft version it's for.

| Minecraft | Fabric branch | NeoForge branch | Forge branch | NeoForge version built against | Forge version built against |
|---|---|---|---|---|---|
| 26.4 | `main` | `neoforge-26.4` | `forge-26.4` | 26.4.1.3-beta | 68.0.1 (Minecraft 26.4.1) |
| 26.3 | `26.3` | `neoforge-26.3` | `forge-26.3` | 26.3.0.119 | 66.1.13 |
| 26.2 | `26.2` | `neoforge-26.2` | `forge-26.2` | 26.2.0.95 | 65.1.10 |
| 26.1 | `26.1` | `neoforge-26.1` | `forge-26.1` | 26.1.2.130 | 64.1.8 (Minecraft 26.1.2) |
| 1.21.11 | `1.21.11` | `neoforge-1.21.11` | `forge-1.21.11` | 21.11.48 | 61.2.6 |
| 1.21.9–1.21.10 | `1.21.10` | `neoforge-1.21.10` | `forge-1.21.10` | 21.10.64 | 60.1.18 |

The Fabric jar for `1.21.10` works on both 1.21.9 and 1.21.10. The NeoForge and Forge jars on that row are for 1.21.10 only:
neither loader ever had a stable 1.21.9 release, and 1.21.10 replaced 1.21.9 a week after it came out.

The 1.21.x jars need Java 21 (what Minecraft 1.21 ships with); the 26.x jars need Java 25.

To build one of them, run the build on its branch (Actions tab → pick the branch), or check it out and run `./gradlew build`.

The gameplay code (`HookshotEntity`, `BoomerangEntity`, `SeedProjectile`, the item classes) and all the data files are the
same on every loader. Only `HookshotMod`, `HerosLoot`, `HookshotClient` and the build files differ (Forge also adds two small
loot-modifier data files), so a gameplay fix made on a Fabric branch can usually be cherry-picked onto the matching NeoForge
and Forge branches. The 1.21.x branches differ from 26.1 in a handful of names (see each branch's first commit).
