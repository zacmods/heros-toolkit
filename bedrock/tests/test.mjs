// Hero's Toolkit (Bedrock) checks: node bedrock/tests/test.mjs
//  1. The numbers match the Java version (hookshot, boomerang, slingshot, anvil costs, grab and pull rules).
//  2. The built packs are consistent (items, books, textures, models, names, recipes).
//  3. The scripts, against a mock of the game: every tool, the anvil, the librarian shop and the guide.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const repo = join(here, "..", "..");
const scripts = join(repo, "bedrock", "scripts");
let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`ok - ${name}`);
}

// The scripts, with @minecraft/server and -ui swapped for the mocks.
const work = mkdtempSync(join(tmpdir(), "heros-toolkit-"));
const serverUrl = pathToFileURL(join(here, "mock-server.js")).href;
const uiUrl = pathToFileURL(join(here, "mock-ui.js")).href;
for (const f of readdirSync(scripts).filter((f) => f.endsWith(".js"))) {
  writeFileSync(join(work, f), readFileSync(join(scripts, f), "utf8").replaceAll('"@minecraft/server-ui"', JSON.stringify(uiUrl)).replaceAll('"@minecraft/server"', JSON.stringify(serverUrl)));
}
writeFileSync(join(work, "package.json"), '{"type":"module"}');
const mock = await import(serverUrl);
const ui = await import(uiUrl);
const load = (f) => import(pathToFileURL(join(work, f)).href);
const E = await load("enchants.js");
const C = await load("common.js");
const T = await load("tables.js");
const shop = await load("shop.js");
const hook = await load("hookshot.js");
await load("main.js");

// ------------------------------------------------------------------ 1. the Java numbers

await test("hookshot: range 24 (+6 per Reach), speed +25% per Quick Draw", () => {
  assert.deepEqual(C.hookSettings(0, 0), { range: 24, speed: 1 });
  assert.deepEqual(C.hookSettings(3, 3), { range: 42, speed: 1.75 });
});

await test("boomerang: 16 blocks out in 13 ticks; Long Throw, Sharpness and Stunning as in Java", () => {
  const b = C.boomerangSettings({});
  assert.equal(b.maxOutTicks, 13);
  assert.equal(b.damage, 1);
  assert.equal(b.stunTicks, 0);
  const lt = C.boomerangSettings({ longThrow: 3, sharpness: 5, stunning: 3 });
  assert.ok(Math.abs(lt.outSpeed - 2.175) < 1e-9);
  assert.equal(lt.maxOutDistance, 34);
  assert.equal(lt.maxOutTicks, 18);
  assert.equal(lt.damage, 4);
  assert.equal(lt.stunTicks, 90);
});

await test("slingshot: bow curve over 16 ticks (Quick Charge 12/8/4), damage 0.5-1.5 hearts + Snap + heavy seeds", () => {
  assert.equal(C.powerForTime(16, 16), 1);
  assert.equal(C.powerForTime(40, 16), 1);
  assert.ok(Math.abs(C.powerForTime(8, 16) - 0.41666666) < 1e-6);
  assert.deepEqual([0, 1, 2, 3].map(C.drawTicks), [16, 12, 8, 4]);
  assert.deepEqual(C.shotFor(1, 0, false), { damage: 3, speed: 2.2 });
  assert.equal(C.shotFor(1, 3, true).damage, 7);
});

await test("anvil: books combine like vanilla, and cost half the anvil cost per level plus prior work", () => {
  assert.equal(E.combinedLevel(0, 1, 3), 1);
  assert.equal(E.combinedLevel(1, 1, 3), 2);
  assert.equal(E.combinedLevel(3, 3, 3), 3);
  assert.equal(E.combinedLevel(2, 1, 3), 2);
  assert.equal(E.combinedLevel(1, 3, 3), 3);
  assert.equal(E.anvilCost("reach", 3, 0), 3);
  assert.equal(E.anvilCost("ricochet", 3, 0), 6);
  assert.equal(E.anvilCost("snap", 2, 2), 2 + 3);
  assert.equal(E.BOOKS.length, 22);
});

await test("grabbing: soft blocks freely, stone with Strong Grip I, iron blocks with II; glass needs Silk Touch; never chests", () => {
  assert.equal(T.GRAB.dirt, 0);
  assert.equal(T.GRAB.oak_log, 0);
  assert.equal(T.GRAB.stone, 1);
  assert.equal(T.GRAB.diamond_ore, 1);
  assert.equal(T.GRAB.iron_block, 2);
  assert.equal(T.GRAB.obsidian, undefined);
  assert.equal(T.GRAB.chest, undefined);
  assert.equal(T.GRAB.bedrock, undefined);
  assert.ok(T.SILK_ONLY.has("glass") && T.SILK_ONLY.has("ice"));
});

await test("pulling mobs: player-sized freely, iron golems with Strong Grip I, ravagers and wardens with II; never players or bosses", () => {
  const m = (id, o) => mock.spawnMob(id, { x: 0, y: 0, z: 0 }, o);
  assert.equal(hook.canBePulled(m("minecraft:zombie"), 0), true);
  assert.equal(hook.canBePulled(m("minecraft:iron_golem"), 0), false);
  assert.equal(hook.canBePulled(m("minecraft:iron_golem"), 1), true);
  assert.equal(hook.canBePulled(m("minecraft:ravager"), 1), false);
  assert.equal(hook.canBePulled(m("minecraft:ravager"), 2), true);
  assert.equal(hook.canBePulled(m("minecraft:warden"), 1), false);
  assert.equal(hook.canBePulled(m("minecraft:warden"), 2), true);
  assert.equal(hook.canBePulled(m("minecraft:wither"), 2), false);
  assert.equal(hook.canBePulled(m("minecraft:iron_golem", { baby: true }), 0), true, "babies are half size");
  mock.reset();
});

// ------------------------------------------------------------------ 2. the built packs

const out = mkdtempSync(join(tmpdir(), "heros-toolkit-packs-"));
execFileSync("python3", [join(repo, "bedrock/build_packs.py"), repo, out], { stdio: "ignore" });
const BP = join(out, "Heros Toolkit BP");
const RP = join(out, "Heros Toolkit RP");
const json = (p) => JSON.parse(readFileSync(p, "utf8"));

await test("the packs build: every item has its icon and name, every book is a real enchantment level", () => {
  const icons = json(join(RP, "textures/item_texture.json")).texture_data;
  const lang = readFileSync(join(RP, "texts/en_US.lang"), "utf8");
  const items = readdirSync(join(BP, "items"));
  assert.equal(items.filter((f) => f.startsWith("book_")).length, 22);
  for (const f of items) {
    const c = json(join(BP, "items", f))["minecraft:item"].components;
    const icon = icons[c["minecraft:icon"].textures.default];
    assert.ok(icon, f);
    if (icon.textures.startsWith("textures/items/heros_toolkit")) assert.ok(existsSync(join(RP, icon.textures + ".png")), f);
    const name = c["minecraft:display_name"].value;
    assert.ok(name.startsWith("Enchanted Book") || lang.includes(`${name}=`), f);
  }
  for (const b of E.BOOKS) assert.ok(items.includes(`${b.typeId.split(":")[1]}.json`));
  const png = (p) => readFileSync(p).toString("base64");
  assert.notEqual(png(join(RP, "textures/items/heros_toolkit_hookshot.png")), png(join(repo, "src/main/resources/assets/heros_toolkit/textures/item/hookshot.png")), "hookshot art mirrored for Bedrock's hold");
  const sling = json(join(BP, "items/slingshot.json"))["minecraft:item"].components;
  assert.equal(sling["minecraft:use_animation"], "bow");
  assert.ok(sling["minecraft:food"]?.can_always_eat, "something that makes it usable (use_modifiers alone doesn't)");
  assert.equal(sling["minecraft:enchantable"].slot, "crossbow");
});

await test("the flying entities: models, textures, animations and the properties they read all line up", () => {
  const anims = json(join(RP, "animations/heros_toolkit.animation.json")).animations;
  for (const name of ["hook", "boomerang", "seed"]) {
    const client = json(join(RP, `entity/${name}.entity.json`))["minecraft:client_entity"].description;
    const server = json(join(BP, `entities/${name}.json`))["minecraft:entity"];
    const geo = json(join(RP, `models/entity/${name}.geo.json`))["minecraft:geometry"][0];
    assert.equal(geo.description.identifier, client.geometry.default);
    for (const t of Object.values(client.textures)) if (t.includes("heros_toolkit")) assert.ok(existsSync(join(RP, `${t}.png`)));
    const anim = anims[client.animations.move];
    const bones = new Set(geo.bones.map((b) => b.name));
    for (const b of Object.keys(anim.bones)) assert.ok(bones.has(b), `${name}: ${b}`);
    const used = JSON.stringify(anim).match(/q\.property\('([^']+)'\)/g) ?? [];
    for (const u of used) assert.ok(server.description.properties[u.slice(12, -2)]?.client_sync, `${name}: ${u}`);
    assert.ok(server.components["minecraft:type_family"].family.includes("heros_toolkit_flying"));
    assert.equal(server.description.is_summonable, true, `${name}: the script spawns it, which needs it summonable`);
  }
  const boomerang = json(join(BP, "entities/boomerang.json"))["minecraft:entity"].components;
  assert.equal(boomerang["minecraft:inventory"].inventory_size, 1);
  assert.ok(boomerang["minecraft:persistent"]);
});

await test("recipes and the Rupees pack come from the Java project", () => {
  const r = json(join(BP, "recipes/hookshot.json"))["minecraft:recipe_shaped"];
  assert.deepEqual(r.pattern, [" XT", "CDX", "IC "]);
  assert.equal(json(join(BP, "recipes/boomerang.json"))["minecraft:recipe_shaped"].key.P.tag, "minecraft:planks");
  assert.ok(existsSync(join(BP, "recipes/guide.json")));
  const rupees = readFileSync(join(out, "Heros Toolkit Rupees/texts/en_US.lang"), "utf8");
  assert.match(rupees, /^item\.emerald\.name=Rupee$/m);
  assert.match(rupees, /^tile\.emerald_block\.name=Block of Rupees$/m);
  assert.ok(existsSync(join(out, "Heros Toolkit Rupees/textures/items/emerald.png")));
});

// ------------------------------------------------------------------ 3. the scripts

const zac = new mock.Player("Zac");
const settle = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise((r) => setImmediate(r));
    mock.flush();
  }
};
function hold(player, stack, slot = 0) {
  player.inventory.setItem(slot, stack);
  player.selectedSlotIndex = slot;
  return stack;
}
function use(player) {
  const ev = { source: player, itemStack: player.held(), cancel: false };
  mock.world.beforeEvents.itemUse.fire(ev);
  mock.flush();
  return ev;
}
function fresh() {
  mock.reset();
  zac.location = { x: 0.5, y: 64, z: 0.5 };
  zac.yaw = 0;
  zac.pitch = 0;
  zac.isSneaking = false;
  zac.mode = mock.GameMode.Survival;
  zac.level = 30;
  zac.inventory = new mock.Container(36);
  zac.selectedSlotIndex = 0;
  zac.actionBar = [];
  mock.step(3); // let anything left over clear
}
const hooks = () => mock.allEntities().filter((e) => e.typeId === "heros_toolkit:hook");
const itemsNear = (p, typeId, r = 2) => mock.allEntities().filter((e) => e.typeId === "minecraft:item" && e.itemStack.typeId === typeId && Math.hypot(e.location.x - p.x, e.location.z - p.z) < r);
const withEnchants = (stack, levels) => (E.setCustomEnchants(stack, levels), stack);

await test("hookshot, fetch: grabs a dropped item 10 blocks away and drags it to you; one shot costs 1 durability", () => {
  fresh();
  const tool = hold(zac, new mock.ItemStack("heros_toolkit:hookshot"));
  mock.dimension.spawnItem(new mock.ItemStack("minecraft:diamond"), { x: 0.5, y: 65.3, z: 10.5 });
  assert.equal(use(zac).cancel, true);
  assert.equal(hooks().length, 1);
  mock.step(30);
  assert.equal(itemsNear(zac.location, "minecraft:diamond").length, 1, "the diamond is at your feet");
  assert.equal(hooks().length, 0);
  assert.equal(zac.held().damage, 1);
  assert.ok(mock.sounds.some((s) => s.id === "hit.chain"));
  void tool;
});

await test("hookshot, fetch: yanks out a dirt block; stone just clinks, unless it has Strong Grip", () => {
  fresh();
  hold(zac, new mock.ItemStack("heros_toolkit:hookshot"));
  mock.setBlock(0, 65, 8, "minecraft:dirt");
  use(zac);
  mock.step(30);
  assert.equal(mock.blockAt(0, 65, 8), "minecraft:air");
  assert.equal(itemsNear(zac.location, "minecraft:dirt").length, 1);
  assert.equal(zac.held().damage, 2, "1 for the shot, 1 for the block");

  mock.setBlock(0, 65, 8, "minecraft:stone");
  use(zac);
  mock.step(30);
  assert.equal(mock.blockAt(0, 65, 8), "minecraft:stone");
  assert.ok(mock.sounds.some((s) => s.id === "random.anvil_land"), "clink");

  withEnchants(zac.held(), { strong_grip: 1 });
  use(zac);
  mock.step(30);
  assert.equal(mock.blockAt(0, 65, 8), "minecraft:air");
  assert.equal(itemsNear(zac.location, "minecraft:cobblestone").length, 1, "stone drops cobblestone, as from a pickaxe");
});

await test("hookshot, fetch: glass stays put, unless the hookshot has Silk Touch (then it comes whole)", () => {
  fresh();
  hold(zac, new mock.ItemStack("heros_toolkit:hookshot"));
  mock.setBlock(0, 65, 8, "minecraft:glass");
  use(zac);
  mock.step(30);
  assert.equal(mock.blockAt(0, 65, 8), "minecraft:glass");
  zac.held().enchants.set("silk_touch", 1);
  use(zac);
  mock.step(30);
  assert.equal(mock.blockAt(0, 65, 8), "minecraft:air");
  assert.equal(itemsNear(zac.location, "minecraft:glass").length, 1);
});

await test("hookshot, fetch: a zombie takes a heart and is dragged over; an iron golem only takes the heart", () => {
  fresh();
  hold(zac, new mock.ItemStack("heros_toolkit:hookshot"));
  const zombie = mock.spawnMob("minecraft:zombie", { x: 0.5, y: 64, z: 9.5 });
  use(zac);
  mock.step(30);
  assert.equal(zombie.health, 18);
  assert.equal(zombie.hurt[0].damagingEntity, zac);
  assert.ok(Math.hypot(zombie.location.x - 0.5, zombie.location.z - 0.5) < 2.5, `zombie at z=${zombie.location.z}`);

  fresh();
  hold(zac, new mock.ItemStack("heros_toolkit:hookshot"));
  const golem = mock.spawnMob("minecraft:iron_golem", { x: 0.5, y: 64, z: 9.5 }, { health: 100 });
  use(zac);
  mock.step(30);
  assert.equal(golem.health, 98);
  assert.equal(golem.location.z, 9.5, "too big to drag");
});

await test("hookshot: flies 24 blocks then comes back (36 with Reach II); the chain is drawn back to your hand", () => {
  const furthest = (levels) => {
    fresh();
    hold(zac, withEnchants(new mock.ItemStack("heros_toolkit:hookshot"), levels));
    use(zac);
    let max = 0;
    let chain;
    for (let i = 0; i < 60; i++) {
      mock.step();
      const h = hooks()[0];
      if (!h) break;
      max = Math.max(max, h.location.z);
      if (i === 4) chain = { len: h.getProperty("heros_toolkit:len"), y: h.getProperty("heros_toolkit:y"), z: h.location.z };
    }
    return { max, chain };
  };
  const plain = furthest({});
  assert.ok(plain.max >= 24 && plain.max < 27, `max ${plain.max}`);
  assert.ok(Math.abs(Math.abs(plain.chain.y) - 180) < 5, "chain points back toward you (-Z)");
  assert.ok(Math.abs(plain.chain.len - (plain.chain.z - 0.5)) < 1.5, `len ${plain.chain.len}`);
  const reach = furthest({ reach: 2 });
  assert.ok(reach.max >= 36 && reach.max < 39, `max ${reach.max}`);
  assert.equal(hooks().length, 0, "back in");
});

await test("hookshot: using it again while the hook is out reels it straight back", () => {
  fresh();
  hold(zac, new mock.ItemStack("heros_toolkit:hookshot"));
  mock.spawnMob("minecraft:zombie", { x: 0.5, y: 64, z: 20.5 });
  use(zac);
  mock.step(3);
  use(zac);
  mock.step(10);
  assert.equal(hooks().length, 0);
  assert.equal(mock.allEntities().find((e) => e.typeId === "minecraft:zombie").health, 20, "never reached it");
  assert.equal(zac.held().damage, 1, "reeling in doesn't cost a shot");
});

await test("hookshot: crouch + use switches to Travel mode, keeping durability, enchantments and name", () => {
  fresh();
  const tool = withEnchants(new mock.ItemStack("heros_toolkit:hookshot"), { reach: 2 });
  tool.damage = 40;
  tool.nameTag = "Clawshot";
  tool.enchants.set("unbreaking", 3);
  hold(zac, tool);
  zac.isSneaking = true;
  use(zac);
  const travel = zac.held();
  assert.equal(travel.typeId, "heros_toolkit:hookshot_travel");
  assert.equal(travel.damage, 40);
  assert.equal(travel.nameTag, "Clawshot");
  assert.equal(travel.enchants.get("unbreaking"), 3);
  assert.deepEqual(E.customEnchants(travel), { reach: 2 });
  assert.deepEqual(travel.lore, ["§r§7Reach II"]);
  assert.match(zac.actionBar.at(-1), /Travel mode/);
  assert.equal(hooks().length, 0, "switching doesn't fire");
  mock.step();
  use(zac);
  assert.equal(zac.held().typeId, "heros_toolkit:hookshot", "and back");
});

await test("hookshot, travel: latches onto a wall and pulls you to it, with no fall damage on the way", () => {
  fresh();
  hold(zac, new mock.ItemStack("heros_toolkit:hookshot_travel"));
  mock.setBlock(0, 65, 12, "minecraft:stone");
  use(zac);
  let protectedOnce = false;
  for (let i = 0; i < 40; i++) {
    mock.step();
    const fall = { hurtEntity: zac, damageSource: { cause: "fall" }, cancel: false };
    mock.world.beforeEvents.entityHurt.fire(fall);
    if (fall.cancel) protectedOnce = true;
  }
  assert.ok(zac.location.z > 9, `pulled to z=${zac.location.z}`);
  assert.equal(mock.blockAt(0, 65, 12), "minecraft:stone", "travel mode doesn't take blocks");
  assert.ok(protectedOnce, "fall damage cancelled while pulled");
  assert.equal(hooks().length, 0);
  assert.ok(zac.knockbacks.at(-1).y >= 0.1, "a hop at the end");
});

await test("hookshot: switching away from it lets the hook go", () => {
  fresh();
  hold(zac, new mock.ItemStack("heros_toolkit:hookshot"));
  use(zac);
  mock.step(2);
  zac.selectedSlotIndex = 5;
  mock.step(2);
  assert.equal(hooks().length, 0);
});

const booms = () => mock.allEntities().filter((e) => e.typeId === "heros_toolkit:boomerang");

await test("boomerang: leaves your hand, flies 16 blocks, comes back into the same slot", () => {
  fresh();
  hold(zac, new mock.ItemStack("heros_toolkit:boomerang"), 3);
  use(zac);
  assert.equal(zac.inventory.getItem(3), undefined, "it's in the air");
  assert.equal(booms()[0].container.getItem(0).typeId, "heros_toolkit:boomerang", "riding inside the flying one");
  let max = 0;
  for (let i = 0; i < 60 && booms().length; i++) {
    mock.step();
    if (booms()[0]) max = Math.max(max, booms()[0].location.z);
  }
  assert.ok(max >= 15 && max < 18, `max ${max}`);
  assert.equal(zac.inventory.getItem(3)?.typeId, "heros_toolkit:boomerang");
  assert.equal(booms().length, 0);
});

await test("boomerang: hits a mob for half a heart (+Sharpness), stuns it with Stunning, wears 1 and turns back", () => {
  fresh();
  const b = withEnchants(new mock.ItemStack("heros_toolkit:boomerang"), { stunning: 2 });
  b.enchants.set("sharpness", 2);
  hold(zac, b);
  const zombie = mock.spawnMob("minecraft:zombie", { x: 0.5, y: 64.5, z: 6.5 });
  use(zac);
  mock.step(40);
  assert.equal(zombie.hurt.length, 1);
  assert.equal(zombie.hurt[0].amount, 2.5);
  assert.deepEqual(zombie.effects[0], { type: "slowness", duration: 70, amplifier: 6, showParticles: true });
  assert.equal(zac.held()?.damage, 1);
});

await test("boomerang: slices grass and carries the seeds (and any items it touches) back to you", () => {
  fresh();
  hold(zac, new mock.ItemStack("heros_toolkit:boomerang"));
  mock.setBlock(0, 65, 4, "minecraft:short_grass");
  mock.dimension.spawnItem(new mock.ItemStack("minecraft:apple"), { x: 0.5, y: 65.3, z: 9 });
  use(zac);
  mock.step(50);
  assert.equal(mock.blockAt(0, 65, 4), "minecraft:air");
  assert.ok(mock.commands.includes("setblock 0 65 4 air destroy"));
  assert.equal(itemsNear(zac.location, "minecraft:apple").length, 1, "apple brought back");
  assert.equal(itemsNear(zac.location, "minecraft:wheat_seeds").length, 1, "seeds brought back");
});

await test("boomerang: bounces straight back off a wall", () => {
  fresh();
  hold(zac, new mock.ItemStack("heros_toolkit:boomerang"));
  mock.setBlock(0, 65, 5, "minecraft:stone");
  use(zac);
  let max = 0;
  for (let i = 0; i < 40 && booms().length; i++) {
    mock.step();
    if (booms()[0]) max = Math.max(max, booms()[0].location.z);
  }
  assert.ok(max <= 5.01, `stopped at the wall (max ${max})`);
  assert.equal(zac.held()?.typeId, "heros_toolkit:boomerang");
});

await test("boomerang, Ricochet: after a hit it bounces on to the next monster it can see", () => {
  fresh();
  hold(zac, withEnchants(new mock.ItemStack("heros_toolkit:boomerang"), { ricochet: 1 }));
  const a = mock.spawnMob("minecraft:zombie", { x: 0.5, y: 64.5, z: 6.5 }, { families: ["monster", "undead"] });
  const b = mock.spawnMob("minecraft:skeleton", { x: 5.5, y: 64.5, z: 7.5 }, { families: ["monster", "undead"] });
  const cow = mock.spawnMob("minecraft:cow", { x: -3.5, y: 64.5, z: 6.5 }, { families: ["animal"] });
  use(zac);
  mock.step(60);
  assert.equal(a.hurt.length, 1);
  assert.equal(b.hurt.length, 1, "ricocheted");
  assert.equal(cow.hurt.length, 0, "only monsters");
  assert.equal(zac.held()?.typeId, "heros_toolkit:boomerang");
});

await test("boomerang in creative: you keep it, and nothing extra comes back", () => {
  fresh();
  zac.mode = mock.GameMode.Creative;
  hold(zac, new mock.ItemStack("heros_toolkit:boomerang"));
  use(zac);
  assert.equal(zac.held()?.typeId, "heros_toolkit:boomerang");
  assert.equal(booms()[0].container.getItem(0), undefined);
  mock.step(50);
  assert.equal(zac.inventory.slots.filter(Boolean).length, 1);
});

await test("boomerang: if the thrower leaves, it drops where it is; after a reload it finds its way home", () => {
  fresh();
  const ann = new mock.Player("Ann", { x: 10.5, y: 64, z: 0.5 });
  hold(ann, new mock.ItemStack("heros_toolkit:boomerang"));
  use(ann);
  mock.step(3);
  ann.isValid = false;
  mock.step(2);
  assert.equal(booms().length, 0);
  assert.equal(mock.allEntities().filter((e) => e.typeId === "minecraft:item" && e.itemStack.typeId === "heros_toolkit:boomerang").length, 1);

  fresh();
  const orphan = mock.dimension.spawnEntity("heros_toolkit:boomerang", { x: 0.5, y: 65, z: 10.5 });
  orphan.setDynamicProperty("heros_toolkit:owner", zac.id);
  orphan.container.setItem(0, new mock.ItemStack("heros_toolkit:boomerang"));
  mock.step(80);
  assert.equal(orphan.isValid, false);
  assert.equal(zac.inventory.count("heros_toolkit:boomerang"), 1);
});

const seeds = () => mock.allEntities().filter((e) => e.typeId === "heros_toolkit:seed");
function draw(player, ticks) {
  mock.world.afterEvents.itemStartUse.fire({ source: player, itemStack: player.held() });
  mock.step(ticks);
  mock.world.afterEvents.itemReleaseUse.fire({ source: player, itemStack: player.held(), useDuration: 0 });
  mock.world.afterEvents.itemStopUse.fire({ source: player, itemStack: player.held(), useDuration: 0 });
}

await test("slingshot: a full pull fires a seed for 1.5 hearts, using one seed and 1 durability; a flick does nothing", () => {
  fresh();
  hold(zac, new mock.ItemStack("heros_toolkit:slingshot"));
  zac.inventory.setItem(5, new mock.ItemStack("minecraft:wheat_seeds", 10));
  const zombie = mock.spawnMob("minecraft:zombie", { x: 0.5, y: 64.5, z: 10.5 });
  draw(zac, 1);
  assert.equal(seeds().length, 0, "too short to fire");
  draw(zac, 20);
  assert.equal(seeds().length, 1, "exactly one shot");
  assert.equal(zac.inventory.getItem(5).amount, 9);
  assert.equal(zac.held().damage, 1);
  const seed = seeds()[0];
  mock.step(20);
  assert.equal(zombie.hurt[0]?.amount, 3);
  assert.equal(zombie.hurt[0].damagingProjectile, seed, "hit by the seed (projectile damage names the projectile)");
  assert.equal(zombie.hurt[0].damagingEntity, zac, "fired by Zac");
  assert.equal(seeds().length, 0);
});

await test("slingshot: seeds that land on farmland plant themselves; Sowing II plants the 5x5 around it", () => {
  fresh();
  hold(zac, new mock.ItemStack("heros_toolkit:slingshot"));
  zac.inventory.setItem(5, new mock.ItemStack("minecraft:pumpkin_seeds", 40));
  zac.pitch = 35; // looking down at the field
  for (let x = -4; x <= 4; x++) for (let z = -2; z <= 14; z++) mock.setBlock(x, 63, z, "minecraft:farmland");
  draw(zac, 20);
  mock.step(20);
  const planted = () => {
    let n = 0;
    for (let x = -4; x <= 4; x++) for (let z = -2; z <= 14; z++) if (mock.blockAt(x, 64, z) === "minecraft:pumpkin_stem") n++;
    return n;
  };
  assert.equal(planted(), 1);
  assert.equal(zac.inventory.getItem(5).amount, 39);

  withEnchants(zac.held(), { sowing: 2 });
  for (let x = -4; x <= 4; x++) for (let z = -2; z <= 14; z++) mock.setBlock(x, 64, z, "minecraft:air");
  draw(zac, 20);
  mock.step(20);
  assert.equal(planted(), 25);
  assert.equal(zac.inventory.getItem(5).amount, 39 - 25);
});

await test("slingshot: Multishot fires three seeds for one; it presses a wooden button it flies through", () => {
  fresh();
  const sling = hold(zac, new mock.ItemStack("heros_toolkit:slingshot"));
  sling.enchants.set("multishot", 1);
  zac.inventory.setItem(5, new mock.ItemStack("minecraft:wheat_seeds", 10));
  draw(zac, 20);
  assert.equal(seeds().length, 3);
  assert.equal(zac.inventory.getItem(5).amount, 9);
  for (const e of seeds()) e.remove(); // the three are still falling (there's no ground here)
  mock.step();

  sling.enchants.delete("multishot");
  mock.setBlock(0, 65, 6, "minecraft:wooden_button", { button_pressed_bit: false });
  draw(zac, 20);
  mock.step(5);
  const button = () => mock.dimension.getBlock({ x: 0, y: 65, z: 6 }).permutation.getState("button_pressed_bit");
  assert.equal(button(), true, "pressed");
  assert.equal(seeds().length, 0, "the seed stopped there");
  mock.step(30);
  assert.equal(button(), false, "released after 1.5 s");
  assert.ok(mock.sounds.some((s) => s.id === "random.click"));
});

const ANVIL = { x: 2, y: 64, z: 2 };
async function useOnAnvil(player, sneaking = false) {
  mock.setBlock(ANVIL.x, ANVIL.y, ANVIL.z, "minecraft:anvil", { direction: 1 });
  player.isSneaking = sneaking;
  const ev = { player, itemStack: player.held(), block: mock.dimension.getBlock(ANVIL), isFirstEvent: true, cancel: false };
  mock.world.beforeEvents.playerInteractWithBlock.fire(ev);
  mock.flush();
  await settle();
  return ev;
}

await test("anvil: a Reach book goes on the hookshot for 1 level; another Reach I makes it Reach II", async () => {
  fresh();
  zac.inventory.setItem(4, new mock.ItemStack("heros_toolkit:hookshot"));
  hold(zac, new mock.ItemStack("heros_toolkit:book_reach_1"));
  ui.answer(0);
  const ev = await useOnAnvil(zac);
  assert.equal(ev.cancel, true);
  const form = ui.lastForm();
  assert.equal(form.title, "Anvil");
  assert.match(form.buttons[0].text, /Hookshot: Reach I\n§21 level$/);
  const tool = zac.inventory.getItem(4);
  assert.deepEqual(E.customEnchants(tool), { reach: 1 });
  assert.deepEqual(tool.lore, ["§r§7Reach I"]);
  assert.equal(zac.level, 29);
  assert.equal(zac.inventory.getItem(0), undefined, "book used up");

  hold(zac, new mock.ItemStack("heros_toolkit:book_reach_1"));
  ui.answer(0);
  await useOnAnvil(zac);
  assert.match(ui.lastForm().buttons[0].text, /Reach I → II\n§23 levels/, "2 for level II + 1 for prior work");
  assert.deepEqual(E.customEnchants(zac.inventory.getItem(4)), { reach: 2 });
  assert.equal(zac.level, 26);
});

await test("anvil: says when it already has it, when you're short of levels, and is free in creative", async () => {
  fresh();
  zac.inventory.setItem(4, withEnchants(new mock.ItemStack("heros_toolkit:hookshot"), { reach: 3 }));
  hold(zac, new mock.ItemStack("heros_toolkit:book_reach_2"));
  ui.answer(0);
  await useOnAnvil(zac);
  assert.match(ui.lastForm().buttons[0].text, /Already has it/);
  assert.ok(zac.inventory.getItem(0), "book kept");

  zac.inventory.setItem(4, new mock.ItemStack("heros_toolkit:boomerang"));
  hold(zac, new mock.ItemStack("heros_toolkit:book_ricochet_3"));
  zac.level = 2;
  ui.answer(0);
  await useOnAnvil(zac);
  assert.match(zac.actionBar.at(-1), /You need 6 levels/);
  assert.deepEqual(E.customEnchants(zac.inventory.getItem(4)), {});

  zac.mode = mock.GameMode.Creative;
  ui.answer(0);
  await useOnAnvil(zac);
  assert.deepEqual(E.customEnchants(zac.inventory.getItem(4)), { ricochet: 3 });
  assert.ok(zac.inventory.getItem(0), "creative keeps the book");
  assert.equal(zac.level, 2);
});

await test("anvil: a book for a tool you don't have says what it's for; vanilla Knockback books go on a slingshot with a crouch", async () => {
  fresh();
  hold(zac, new mock.ItemStack("heros_toolkit:book_snap_1"));
  ui.answer(0);
  await useOnAnvil(zac);
  assert.match(ui.lastForm().body, /goes on a Slingshot/);

  zac.inventory.setItem(4, new mock.ItemStack("heros_toolkit:slingshot"));
  const book = hold(zac, new mock.ItemStack("minecraft:enchanted_book"));
  book.enchants.set("knockback", 2);
  book.enchants.set("sharpness", 4);
  const plain = await useOnAnvil(zac, false);
  assert.equal(plain.cancel, false, "without crouching, the normal anvil opens");
  ui.answer(0);
  await useOnAnvil(zac, true);
  assert.deepEqual(E.customEnchants(zac.inventory.getItem(4)), { knockback: 2 });
  assert.deepEqual(zac.inventory.getItem(4).lore, ["§r§7Knockback II"]);
});

await test("slingshot with Knockback and Looting (from books): shoves the target, and hits with a Looting sword in hand", () => {
  fresh();
  hold(zac, withEnchants(new mock.ItemStack("heros_toolkit:slingshot"), { knockback: 1, looting: 3 }));
  zac.inventory.setItem(5, new mock.ItemStack("minecraft:wheat_seeds", 10));
  const zombie = mock.spawnMob("minecraft:zombie", { x: 0.5, y: 64.5, z: 8.5 });
  draw(zac, 20);
  mock.step(10);
  assert.equal(zombie.hurt[0].held, "minecraft:wooden_sword", "Looting stand-in held for the hit");
  assert.equal(zac.held().typeId, "heros_toolkit:slingshot", "and put back");
  assert.ok(zombie.knockbacks.length === 1 && zombie.knockbacks[0].z > 0);
});

const SHOP = "heros_toolkit:shop";
function librarian(stock = { stock: ["reach", "snap"], ricochet: true, trust: {}, day: -1, sold: [] }) {
  const v = mock.spawnMob("minecraft:villager_v2", { x: 3.5, y: 64, z: 3.5 }, { variant: 5 });
  v.setDynamicProperty(SHOP, JSON.stringify(stock));
  return v;
}
async function visit(player, villager, ...answers) {
  answers.forEach((a) => ui.answer(a));
  player.isSneaking = true;
  const ev = { player, target: villager, cancel: false };
  mock.world.beforeEvents.playerInteractWithEntity.fire(ev);
  mock.flush();
  await settle();
  return ev;
}

await test("shop: crouch + use a librarian lists their books; level I is buyable, stronger ones need trust", async () => {
  fresh();
  const v = librarian();
  const ev = await visit(zac, v, "cancel");
  assert.equal(ev.cancel, true);
  const f = ui.lastForm();
  assert.equal(f.title, "Librarian's Enchanted Books");
  const texts = f.buttons.map((b) => b.text);
  assert.equal(texts.length, 3 + 3 + 3 + 1);
  assert.equal(texts[0], "Reach I\n§28 rupees");
  assert.match(texts[1], /Reach II\n§8Buy more to unlock/);
  assert.equal(texts[3], "Snap I\n§26 rupees");
  assert.match(texts[6], /Ricochet I\n§8Only for trusted customers/);
  zac.isSneaking = false;
  const normal = { player: zac, target: v, cancel: false };
  mock.world.beforeEvents.playerInteractWithEntity.fire(normal);
  assert.equal(normal.cancel, false, "without crouching, normal trading");
});

await test("shop: buying pays rupees, gives the book, sells out for the day, and builds trust up to level III and Ricochet", async () => {
  fresh();
  const v = librarian();
  zac.inventory.setItem(9, new mock.ItemStack("minecraft:emerald", 64));
  zac.inventory.setItem(10, new mock.ItemStack("minecraft:emerald", 64));
  await visit(zac, v, 0, "cancel");
  assert.equal(zac.inventory.count("heros_toolkit:book_reach_1"), 1);
  assert.equal(zac.inventory.count("minecraft:emerald"), 120);
  assert.match(ui.lastForm().body, /Thanks/);
  assert.match(ui.lastForm().buttons[0].text, /Sold out today/);
  assert.match(ui.lastForm().buttons[3].text, /Snap I\n§26 rupees/, "the other book is still for sale");

  // Days go by...
  for (let day = 1; day <= 6; day++) {
    mock.setDay(day);
    await visit(zac, v, day % 2 ? 0 : 3, "cancel");
  }
  const shop = JSON.parse(v.getDynamicProperty(SHOP));
  assert.equal(shop.trust[zac.id], 7);
  const texts = ui.lastForm().buttons.map((b) => b.text);
  assert.match(texts[2], /Reach III\n§226 rupees/, "full trust: level III");
  assert.match(texts[8], /Ricochet III\n§239 rupees/, "and Ricochet");
  mock.setDay(7);
  await visit(zac, v, 8, "cancel");
  assert.equal(zac.inventory.count("heros_toolkit:book_ricochet_3"), 1);
});

await test("shop: not enough rupees gets a no; other villagers and baby librarians trade as normal", async () => {
  fresh();
  const v = librarian();
  zac.inventory.setItem(9, new mock.ItemStack("minecraft:emerald", 3));
  await visit(zac, v, 0, "cancel");
  assert.match(ui.lastForm().body, /You need 8 rupees/);
  assert.equal(zac.inventory.count("minecraft:emerald"), 3);
  assert.ok(mock.sounds.some((s) => s.id === "mob.villager.no"));
  const farmer = mock.spawnMob("minecraft:villager_v2", { x: 3.5, y: 64, z: 3.5 }, { variant: 1 });
  const baby = mock.spawnMob("minecraft:villager_v2", { x: 3.5, y: 64, z: 3.5 }, { variant: 5, baby: true });
  assert.equal((await visit(zac, farmer)).cancel, false);
  assert.equal((await visit(zac, baby)).cancel, false);
});

await test("shop: a new librarian rolls 2-3 common books, and about 1 in 5 has Ricochet", () => {
  let ricochet = 0;
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2000; i++) {
    const s = shop.rollShop(random);
    assert.ok(s.stock.length === 2 || s.stock.length === 3);
    assert.equal(new Set(s.stock).size, s.stock.length);
    assert.ok(!s.stock.includes("ricochet"));
    if (s.ricochet) ricochet++;
  }
  assert.ok(ricochet > 300 && ricochet < 500, `${ricochet} of 2000`);
});

await test("guide: using it opens the pages, and Next turns them", async () => {
  fresh();
  hold(zac, new mock.ItemStack("heros_toolkit:guide"));
  ui.answer(0);
  ui.answer("cancel");
  use(zac);
  await settle();
  const pages = ui.shown.slice(-2);
  assert.equal(pages[0].title, "Hero's Toolkit");
  assert.equal(pages[1].title, "The Hookshot");
});

await test("tips: picking up a tool shows how to use it (the first three times)", () => {
  fresh();
  zac.setDynamicProperty("heros_toolkit:hint_slingshot", undefined); // earlier tests used some up
  zac.selectedSlotIndex = 8;
  mock.step(10);
  for (let i = 0; i < 4; i++) {
    hold(zac, new mock.ItemStack("heros_toolkit:slingshot"));
    mock.step(10);
    zac.selectedSlotIndex = 8;
    mock.step(10);
  }
  assert.equal(zac.actionBar.filter((t) => t.includes("Hold use to pull back")).length, 3);
});

const sampleSounds = process.env.BEDROCK_SAMPLES && join(process.env.BEDROCK_SAMPLES, "resource_pack/sounds/sound_definitions.json");
if (sampleSounds && existsSync(sampleSounds)) {
  await test("every sound the scripts play exists in vanilla Bedrock", () => {
    const defs = JSON.parse(readFileSync(sampleSounds, "utf8")).sound_definitions;
    const used = new Set(mock.sounds.map((s) => s.id));
    for (const f of readdirSync(scripts)) for (const m of readFileSync(join(scripts, f), "utf8").matchAll(/sound\([^,]+, "([a-z_.0-9]+)"/g)) used.add(m[1]);
    for (const id of used) assert.ok(defs[id], id);
  });
}

rmSync(work, { recursive: true, force: true });
rmSync(out, { recursive: true, force: true });
console.log(`\n${passed} checks passed`);
