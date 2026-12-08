"""Builds the Hero's Toolkit Bedrock add-on from this Java project.

Usage: python3 bedrock/build_packs.py <java_project_dir> <output_dir>      (needs Pillow)

Makes three packs, zipped together as Heros-Toolkit.mcaddon:
  Hero's Toolkit BP         items, books, recipes, the flying entities, scripts
  Hero's Toolkit RP         textures, models, names
  Hero's Toolkit: Rupees    emeralds look and read as rupees (separate, so it can be switched off, as in Java)

Item art, recipes and names come from the Java resources. The flying hook head and boomerang are drawn as one small
cube per pixel of their Java item textures, so they look right from every side.
"""
import json
import os
import shutil
import sys
import zipfile

from PIL import Image, ImageOps

JAVA = os.path.abspath(sys.argv[1])
OUT = sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
NS = "heros_toolkit"
RES = f"{JAVA}/src/main/resources"
ASSETS = f"{RES}/assets/{NS}"
ITEM_TEX = f"{ASSETS}/textures/item"

BP = f"{OUT}/Heros Toolkit BP"
RP = f"{OUT}/Heros Toolkit RP"
RUPEES = f"{OUT}/Heros Toolkit Rupees"

VERSION = [1, 0, 2]  # bump on every build sent out for testing, or Minecraft may keep the old copy
MIN_ENGINE = [1, 26, 60]
# Keep these the same in every release, or worlds lose the packs.
BP_UUID, BP_DATA_UUID, BP_SCRIPT_UUID = "e42fb6d8-217d-473e-9f75-094415b14d64", "41472e1a-d307-4afc-9a21-0e7bb7dfd5f6", "cfd78497-24de-49a3-8096-03810a89d83b"
RP_UUID, RP_DATA_UUID = "9e72afeb-1ca8-44b1-b3ed-b7c545bbf7ae", "61f268f1-17f9-4793-ad08-6b5f255bbef7"
RUPEES_UUID, RUPEES_DATA_UUID = "b6245163-281f-4b5c-a19b-535b8df0ef4d", "55fe5a21-2935-46e9-aad3-13b851a76bc5"
SERVER_API, UI_API = "2.11.0", "2.3.0"
FORMAT = "1.21.100"



def w(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        json.dump(obj, f, indent=2)
        f.write("\n")


for d in (BP, RP, RUPEES):
    shutil.rmtree(d, ignore_errors=True)

java_lang = json.load(open(f"{ASSETS}/lang/en_us.json"))

# The enchantments, read from scripts/enchants.js so the books always match the script.
src = open(f"{HERE}/scripts/enchants.js").read()
ENCHANTS = []
for line in src[src.index("export const ENCHANTS"):src.index("};", src.index("export const ENCHANTS"))].splitlines():
    line = line.strip()
    if not line or line.startswith("//") or ":" not in line or "{" not in line:
        continue
    key = line.split(":")[0].strip()
    name = line.split('name: "')[1].split('"')[0]
    max_level = int(line.split("max: ")[1].split(",")[0])
    tool = line.split('tool: "')[1].split('"')[0]
    ENCHANTS.append({"id": key, "name": name, "max": max_level, "tool": tool, "rare": "rare: true" in line, "vanilla": "vanilla: true" in line})
ROMAN = ["", "I", "II", "III"]
TOOL_NAMES = {"hookshot": "Hookshot", "boomerang": "Boomerang", "slingshot": "Slingshot"}

# ================================================================== behavior pack: items
lang = ["## Hero's Toolkit"]


def item(identifier, components, category="equipment", group=None, hidden=False):
    description = {"identifier": f"{NS}:{identifier}"}
    description["menu_category"] = {"category": "none" if hidden else category, **({"group": group} if group and not hidden else {})}
    w(f"{BP}/items/{identifier}.json", {"format_version": FORMAT, "minecraft:item": {"description": description, "components": components}})


def tool(identifier, icon, durability, slot, value, extra=None, hidden=False):
    components = {
        "minecraft:icon": {"textures": {"default": f"{NS}_{icon}"}},
        "minecraft:display_name": {"value": f"item.{NS}.{identifier.replace('_travel', '')}.name"},
        "minecraft:max_stack_size": 1,
        "minecraft:hand_equipped": True,
        "minecraft:durability": {"max_durability": durability},
        "minecraft:enchantable": {"slot": slot, "value": value},
        "minecraft:repairable": {"repair_items": [{
            "items": [f"{NS}:{identifier}"] + ([f"{NS}:hookshot", f"{NS}:hookshot_travel"] if "hookshot" in identifier else []),
            "repair_amount": "context.other->query.remaining_durability + 0.12 * context.other->query.max_durability"}]},
        "minecraft:tags": {"tags": [f"{NS}:tool"]},
    }
    components.update(extra or {})
    item(identifier, components, group="minecraft:itemGroup.name.tools", hidden=hidden)


# Durability and enchantability as in HookshotMod.java. Enchantment slots: pickaxe (Silk Touch, Fortune),
# sword (Sharpness, Fire Aspect, Knockback, Looting), crossbow (Multishot, Piercing, Quick Charge).
tool("hookshot", "hookshot", 1200, "pickaxe", 14)
tool("hookshot_travel", "hookshot_travel", 1200, "pickaxe", 14, hidden=True)
tool("boomerang", "boomerang", 300, "sword", 15)
tool("slingshot", "slingshot", 384, "crossbow", 1, {
    # Holding use draws it like a bow, and letting go fires (the script). use_modifiers alone doesn't make an item
    # usable; Bedrock only starts a held use for food or a shooter, so it's a "food" that can always be "eaten",
    # gives nothing, and would take an hour to finish.
    "minecraft:food": {"nutrition": 0, "saturation_modifier": 0, "can_always_eat": True},
    "minecraft:use_modifiers": {"use_duration": 3600, "movement_modifier": 0.35},
    "minecraft:use_animation": "bow",
})
for t in ("hookshot", "boomerang", "slingshot"):
    lang.append(f"item.{NS}.{t}.name={java_lang[f'item.{NS}.{t}']}")

# The enchanted books: one item per enchantment and level, shown like vanilla books.
for e in ENCHANTS:
    if e["vanilla"]:
        continue
    for level in range(1, e["max"] + 1):
        item(f"book_{e['id']}_{level}", {
            "minecraft:icon": {"textures": {"default": f"{NS}_book"}},
            "minecraft:display_name": {"value": f"Enchanted Book\n§7{e['name']} {ROMAN[level]}\n§8For the {TOOL_NAMES[e['tool']]}. Use it on an anvil."},
            "minecraft:max_stack_size": 1,
            "minecraft:glint": True,
            "minecraft:rarity": "rare" if e["rare"] else "uncommon",
            "minecraft:tags": {"tags": [f"{NS}:book"]},
        }, category="items", group="minecraft:itemGroup.name.enchantedBook")

item("guide", {
    "minecraft:icon": {"textures": {"default": f"{NS}_guide"}},
    "minecraft:display_name": {"value": f"item.{NS}.guide.name"},
    "minecraft:max_stack_size": 1,
    "minecraft:glint": True,
}, category="items")
lang.append(f"item.{NS}.guide.name=Hero's Toolkit Guide")

# ================================================================== recipes, converted from Java
UNLOCK = {  # as the Java recipe-book advancements
    "hookshot": ["minecraft:netherite_scrap", "minecraft:tripwire_hook"],
    "boomerang": ["minecraft:gold_nugget"],
    "slingshot": ["minecraft:string", "minecraft:leather"],
}
for name in ("hookshot", "boomerang", "slingshot"):
    java = json.load(open(f"{RES}/data/{NS}/recipe/{name}.json"))
    key = {k: ({"tag": v[1:]} if v.startswith("#") else {"item": v}) for k, v in java["key"].items()}
    w(f"{BP}/recipes/{name}.json", {"format_version": "1.20.10", "minecraft:recipe_shaped": {
        "description": {"identifier": f"{NS}:{name}"}, "tags": ["crafting_table"], "pattern": java["pattern"], "key": key,
        "unlock": [{"item": i} for i in UNLOCK[name]], "result": {"item": f"{NS}:{name}"}}})
w(f"{BP}/recipes/guide.json", {"format_version": "1.20.10", "minecraft:recipe_shapeless": {
    "description": {"identifier": f"{NS}:guide"}, "tags": ["crafting_table"],
    "ingredients": [{"item": "minecraft:book"}, {"item": "minecraft:tripwire_hook"}],
    "unlock": [{"item": "minecraft:book"}] + [{"item": f"{NS}:{t}"} for t in ("hookshot", "boomerang", "slingshot")],
    "result": {"item": f"{NS}:guide"}}})

# ================================================================== behavior pack: the flying entities


def flying(identifier, width, height, extra=None, properties=None, persistent=False):
    components = {
        "minecraft:type_family": {"family": [f"{NS}_flying", "inanimate"]},
        "minecraft:collision_box": {"width": width, "height": height},
        "minecraft:physics": {"has_gravity": False, "has_collision": False},
        "minecraft:damage_sensor": {"triggers": [{"cause": "all", "deals_damage": "no"}]},
        "minecraft:fire_immune": {},
        "minecraft:conditional_bandwidth_optimization": {"default_values": {
            "max_optimized_distance": 0.0, "max_dropped_ticks": 0, "use_motion_prediction_hints": True}},
    }
    if persistent:
        components["minecraft:persistent"] = {}
    components.update(extra or {})
    # Summonable, because the script's spawnEntity is a summon: without it the hook, boomerang and seeds never appear.
    description = {"identifier": f"{NS}:{identifier}", "is_spawnable": False, "is_summonable": True}
    if properties:
        description["properties"] = properties
    w(f"{BP}/entities/{identifier}.json", {"format_version": FORMAT, "minecraft:entity": {"description": description, "components": components}})
    lang.append(f"entity.{NS}:{identifier}.name={java_lang.get(f'entity.{NS}.{identifier}', identifier.title())}")


CHAIN_SEGMENTS = 60  # blocks of chain the hook model can show (the longest reach is 42)
flying("hook", 0.25, 0.25, properties={
    f"{NS}:len": {"type": "float", "range": [0, CHAIN_SEGMENTS], "default": 0, "client_sync": True},
    f"{NS}:p": {"type": "float", "range": [-90, 90], "default": 0, "client_sync": True},
    f"{NS}:y": {"type": "float", "range": [-180, 180], "default": 0, "client_sync": True},
})
# The boomerang carries the thrown item in a private one-slot inventory, and is kept if the world is saved mid-flight.
flying("boomerang", 0.5, 0.25, persistent=True, extra={
    "minecraft:inventory": {"inventory_size": 1, "container_type": "inventory", "private": True}})
flying("seed", 0.25, 0.25, properties={f"{NS}:seed": {"type": "int", "range": [0, 5], "default": 0, "client_sync": True}})

os.makedirs(f"{BP}/scripts", exist_ok=True)
for name in sorted(os.listdir(f"{HERE}/scripts")):
    if name.endswith(".js"):
        shutil.copy(f"{HERE}/scripts/{name}", f"{BP}/scripts/{name}")
shutil.copy(f"{ASSETS}/icon.png", f"{BP}/pack_icon.png")
w(f"{BP}/manifest.json", {
    "format_version": 2,
    "header": {"name": "Hero's Toolkit", "description": "A hookshot, a boomerang, a slingshot and their enchantments. By ZacMods.",
               "uuid": BP_UUID, "version": VERSION, "min_engine_version": MIN_ENGINE},
    "modules": [{"type": "data", "uuid": BP_DATA_UUID, "version": VERSION},
                {"type": "script", "language": "javascript", "uuid": BP_SCRIPT_UUID, "version": VERSION, "entry": "scripts/main.js"}],
    "dependencies": [{"uuid": RP_UUID, "version": VERSION}, {"module_name": "@minecraft/server", "version": SERVER_API},
                     {"module_name": "@minecraft/server-ui", "version": UI_API}],
    "metadata": {"authors": ["ZacMods"], "license": "MIT"}})

# ================================================================== resource pack: item textures
os.makedirs(f"{RP}/textures/items", exist_ok=True)
textures = {}
# The Java models turn the hookshot and boomerang round in the hand (their "display" settings). Bedrock holds every
# tool like a sword, so with the Java art they came out mirrored; they get mirrored art here instead.
MIRRORED = {"hookshot", "hookshot_travel", "boomerang"}
for name in ("hookshot", "hookshot_travel", "boomerang", "slingshot"):
    if name in MIRRORED:
        ImageOps.mirror(Image.open(f"{ITEM_TEX}/{name}.png").convert("RGBA")).save(f"{RP}/textures/items/{NS}_{name}.png")
    else:
        shutil.copy(f"{ITEM_TEX}/{name}.png", f"{RP}/textures/items/{NS}_{name}.png")
    textures[f"{NS}_{name}"] = {"textures": f"textures/items/{NS}_{name}"}
textures[f"{NS}_book"] = {"textures": "textures/items/book_enchanted"}  # the vanilla enchanted book
textures[f"{NS}_guide"] = {"textures": "textures/items/book_written"}
w(f"{RP}/textures/item_texture.json", {"resource_pack_name": NS, "texture_name": "atlas.items", "texture_data": textures})

# ================================================================== resource pack: entity models


def voxels(png, u, place):
    """One cube per opaque pixel. place(px, py) -> origin of that pixel's cube; every face shows that pixel."""
    img = Image.open(png).convert("RGBA")
    cubes = []
    for py in range(img.height):
        for px in range(img.width):
            if img.getpixel((px, py))[3] == 0:
                continue
            face = {"uv": [px, py], "uv_size": [1, 1]}
            cubes.append({"origin": [round(v, 4) for v in place(px, py)], "size": [u, u, u],
                          "uv": {f: dict(face) for f in ("north", "south", "east", "west", "up", "down")}})
    return cubes


def geometry(identifier, tw, th, bones, bounds=4):
    return {"format_version": "1.16.0", "minecraft:geometry": [{
        "description": {"identifier": identifier, "texture_width": tw, "texture_height": th,
                        "visible_bounds_width": bounds, "visible_bounds_height": bounds, "visible_bounds_offset": [0, 0, 0]},
        "bones": bones}]}


os.makedirs(f"{RP}/textures/entity/{NS}", exist_ok=True)

# Hook: the head points out along +Z (two crossed copies, like Java's two crossed sprites); the chain runs back
# along -Z in 1-block segments, each shown or hidden by the chain length (see the hook animation). Sizes as Java
# draws them: head 0.275 blocks, links 0.14 blocks about 6 to a block, alternating 90 degrees round the chain.
atlas = Image.new("RGBA", (32, 16))
atlas.paste(Image.open(f"{ITEM_TEX}/hook_head.png").convert("RGBA"), (0, 0))
atlas.paste(Image.open(f"{ITEM_TEX}/chain_link.png").convert("RGBA"), (16, 0))
atlas.save(f"{RP}/textures/entity/{NS}/hook.png")
U_HEAD = 0.275
head = voxels(f"{ITEM_TEX}/hook_head.png", U_HEAD, lambda px, py: ((px - 8) * U_HEAD, -U_HEAD / 2, (15 - py) * U_HEAD - 1))
bones = [{"name": "aim", "pivot": [0, 0, 0]},
         {"name": "head", "parent": "aim", "pivot": [0, 0, 0], "cubes": head},
         {"name": "head2", "parent": "aim", "pivot": [0, 0, 0], "rotation": [0, 0, 90], "cubes": head}]
LINK, PER_BLOCK = 2.4, 6
link_face = {"uv": [16, 0], "uv_size": [16, 16]}
for i in range(CHAIN_SEGMENTS):
    cubes = []
    for j in range(PER_BLOCK):
        z0 = -16 * i - (j + 1) * 16 / PER_BLOCK
        if j % 2 == 0:
            cubes.append({"origin": [0, -LINK / 2, round(z0, 3)], "size": [0, LINK, LINK], "uv": {"east": link_face, "west": link_face}})
        else:
            cubes.append({"origin": [-LINK / 2, 0, round(z0, 3)], "size": [LINK, 0, LINK], "uv": {"up": link_face, "down": link_face}})
    bones.append({"name": f"seg_{i}", "parent": "aim", "pivot": [0, 0, -16 * i], "cubes": cubes})
w(f"{RP}/models/entity/hook.geo.json", geometry(f"geometry.{NS}.hook", 32, 16, bones, bounds=2 * CHAIN_SEGMENTS + 4))

# Boomerang: lying flat, 0.75 blocks across, spinning (Java: 45 degrees a tick).
shutil.copy(f"{ITEM_TEX}/boomerang.png", f"{RP}/textures/entity/{NS}/boomerang.png")
U_BOOM = 0.75
w(f"{RP}/models/entity/boomerang.geo.json", geometry(f"geometry.{NS}.boomerang", 16, 16, [
    {"name": "spin", "pivot": [0, 1.6, 0],
     "cubes": voxels(f"{ITEM_TEX}/boomerang.png", U_BOOM, lambda px, py: ((px - 8) * U_BOOM, 1.6, (py - 8) * U_BOOM))}]))

# Seed: two crossed pictures of the seed item, 0.225 blocks, tumbling. Textures are the vanilla seed items.
S = 3.6
full = {"uv": [0, 0], "uv_size": [16, 16]}
w(f"{RP}/models/entity/seed.geo.json", geometry(f"geometry.{NS}.seed", 16, 16, [
    {"name": "tumble", "pivot": [0, 0, 0], "cubes": [
        {"origin": [-S / 2, -S / 2, 0], "size": [S, S, 0], "uv": {"north": full, "south": full}},
        {"origin": [0, -S / 2, -S / 2], "size": [0, S, S], "uv": {"east": full, "west": full}}]}]))

segments = {f"seg_{i}": {"scale": [1, 1, f"math.clamp(q.property('{NS}:len') - {i}, 0, 1)"]} for i in range(CHAIN_SEGMENTS)}
w(f"{RP}/animations/{NS}.animation.json", {"format_version": "1.8.0", "animations": {
    # Turned like the vanilla arrow: pitch, then yaw (projectile-style angles of the hook-to-hand direction).
    f"animation.{NS}.hook": {"loop": True, "bones": {
        "aim": {"rotation": [f"-q.property('{NS}:p')", f"-q.property('{NS}:y')", 0]}, **segments}},
    f"animation.{NS}.boomerang": {"loop": True, "bones": {"spin": {"rotation": [0, "q.life_time * 900", 0]}}},
    f"animation.{NS}.seed": {"loop": True, "bones": {"tumble": {"rotation": [0, "q.life_time * 600", 0]}}},
}})

SEED_TEXTURES = ["seeds_wheat", "seeds_beetroot", "seeds_melon", "seeds_pumpkin", "torchflower_seeds", "pitcher_pod"]
for name, textures_, controller in (
    ("hook", {"default": f"textures/entity/{NS}/hook"}, "plain"),
    ("boomerang", {"default": f"textures/entity/{NS}/boomerang"}, "plain"),
    ("seed", {t: f"textures/items/{t}" for t in SEED_TEXTURES}, "seed"),
):
    w(f"{RP}/entity/{name}.entity.json", {"format_version": "1.10.0", "minecraft:client_entity": {"description": {
        "identifier": f"{NS}:{name}",
        "materials": {"default": "entity_alphatest"},
        "textures": textures_,
        "geometry": {"default": f"geometry.{NS}.{name}"},
        "animations": {"move": f"animation.{NS}.{name}"},
        "scripts": {"animate": ["move"]},
        "render_controllers": [f"controller.render.{NS}.{controller}"]}}})
w(f"{RP}/render_controllers/{NS}.render_controllers.json", {"format_version": "1.8.0", "render_controllers": {
    f"controller.render.{NS}.plain": {"geometry": "Geometry.default", "materials": [{"*": "Material.default"}], "textures": ["Texture.default"]},
    f"controller.render.{NS}.seed": {
        "arrays": {"textures": {"Array.seeds": [f"Texture.{t}" for t in SEED_TEXTURES]}},
        "geometry": "Geometry.default", "materials": [{"*": "Material.default"}],
        "textures": [f"Array.seeds[q.property('{NS}:seed')]"]}}})

os.makedirs(f"{RP}/texts", exist_ok=True)
with open(f"{RP}/texts/en_US.lang", "w") as f:
    f.write("\n".join(lang) + "\n")
w(f"{RP}/texts/languages.json", ["en_US"])
shutil.copy(f"{ASSETS}/icon.png", f"{RP}/pack_icon.png")
w(f"{RP}/manifest.json", {
    "format_version": 2,
    "header": {"name": "Hero's Toolkit (Resources)", "description": "Textures, models and names for Hero's Toolkit. By ZacMods.",
               "uuid": RP_UUID, "version": VERSION, "min_engine_version": MIN_ENGINE},
    "modules": [{"type": "resources", "uuid": RP_DATA_UUID, "version": VERSION}],
    "dependencies": [{"uuid": BP_UUID, "version": VERSION}],
    "metadata": {"authors": ["ZacMods"], "license": "MIT"}})

# ================================================================== the Rupees pack
RUPEE_SRC = f"{RES}/resourcepacks/rupees"
os.makedirs(f"{RUPEES}/textures/items", exist_ok=True)
shutil.copy(f"{RUPEE_SRC}/assets/minecraft/textures/item/emerald.png", f"{RUPEES}/textures/items/emerald.png")
JAVA_TO_BEDROCK = {  # Java lang key -> Bedrock lang key
    "item.minecraft.emerald": "item.emerald.name",
    "block.minecraft.emerald_ore": "tile.emerald_ore.name",
    "block.minecraft.deepslate_emerald_ore": "tile.deepslate_emerald_ore.name",
    "block.minecraft.emerald_block": "tile.emerald_block.name",
    "trim_material.minecraft.emerald": "trim_material.emerald.name",
}
os.makedirs(f"{RUPEES}/texts", exist_ok=True)
languages = []
for java_code, bedrock_code in (("en_us", "en_US"), ("en_gb", "en_GB")):
    names = json.load(open(f"{RUPEE_SRC}/assets/minecraft/lang/{java_code}.json"))
    with open(f"{RUPEES}/texts/{bedrock_code}.lang", "w") as f:
        f.write("".join(f"{JAVA_TO_BEDROCK[k]}={v}\n" for k, v in names.items() if k in JAVA_TO_BEDROCK))
    languages.append(bedrock_code)
w(f"{RUPEES}/texts/languages.json", languages)
shutil.copy(f"{RUPEE_SRC}/pack.png", f"{RUPEES}/pack_icon.png")
w(f"{RUPEES}/manifest.json", {
    "format_version": 2,
    "header": {"name": "Hero's Toolkit: Rupees", "description": "Emeralds become rupees (from Hero's Toolkit). By ZacMods.",
               "uuid": RUPEES_UUID, "version": VERSION, "min_engine_version": MIN_ENGINE},
    "modules": [{"type": "resources", "uuid": RUPEES_DATA_UUID, "version": VERSION}],
    "metadata": {"authors": ["ZacMods"], "license": "MIT"}})

# ================================================================== .mcaddon
addon = f"{OUT}/Heros-Toolkit.mcaddon"
with zipfile.ZipFile(addon, "w", zipfile.ZIP_DEFLATED) as z:
    for pack in (BP, RP, RUPEES):
        for root, _, names in os.walk(pack):
            for n in sorted(names):
                full_path = os.path.join(root, n)
                z.write(full_path, os.path.relpath(full_path, OUT))
print(f"built {addon}")
