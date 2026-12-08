// A small imitation of @minecraft/server: enough of the world for the hookshot, boomerang, slingshot, anvil and
// shop to run in Node. Blocks are a sparse map (air elsewhere); entities move by the velocity they're given.
export const GameMode = { Survival: "Survival", Creative: "Creative", Adventure: "Adventure" };
export const EntityDamageCause = { entityAttack: "entityAttack", projectile: "projectile", fall: "fall" };
export const EnchantmentTypes = { get: (id) => ({ id }) };
export const sounds = [];
export const particles = [];
export const commands = [];

// ------------------------------------------------------------------ items
const MAX_DURABILITY = { "heros_toolkit:hookshot": 1200, "heros_toolkit:hookshot_travel": 1200, "heros_toolkit:boomerang": 300, "heros_toolkit:slingshot": 384, "minecraft:wooden_sword": 59 };

export class ItemStack {
  constructor(typeId, amount = 1) {
    this.typeId = typeId;
    this.amount = amount;
    this.nameTag = undefined;
    this.keepOnDeath = false;
    this.lockMode = "none";
    this.lore = [];
    this.props = new Map();
    this.enchants = new Map();
    this.damage = 0;
  }
  getComponent(id) {
    if (id === "minecraft:durability" && MAX_DURABILITY[this.typeId]) {
      const self = this;
      return { maxDurability: MAX_DURABILITY[this.typeId], get damage() { return self.damage; }, set damage(v) { self.damage = v; } };
    }
    if (id === "minecraft:enchantable" && (MAX_DURABILITY[this.typeId] || this.typeId === "minecraft:enchanted_book")) {
      const e = this.enchants;
      return {
        getEnchantment: (t) => (e.has(t) ? { type: { id: t }, level: e.get(t) } : undefined),
        getEnchantments: () => [...e].map(([id, level]) => ({ type: { id }, level })),
        addEnchantment: ({ type, level }) => e.set(type.id, level),
        addEnchantments: (list) => list.forEach(({ type, level }) => e.set(type.id, level)),
      };
    }
    return undefined;
  }
  getDynamicProperty(k) { return this.props.get(k); }
  setDynamicProperty(k, v) { if (v === undefined) this.props.delete(k); else this.props.set(k, v); }
  getDynamicPropertyIds() { return [...this.props.keys()]; }
  setLore(l) { this.lore = [...(l ?? [])]; }
  getLore() { return [...this.lore]; }
  getTags() { return []; }
  clone() {
    const c = new ItemStack(this.typeId, this.amount);
    Object.assign(c, { nameTag: this.nameTag, lore: [...this.lore], props: new Map(this.props), enchants: new Map(this.enchants), damage: this.damage });
    return c;
  }
}

export class Container {
  constructor(size) { this.size = size; this.slots = new Array(size).fill(undefined); }
  getItem(i) { return this.slots[i]; }
  setItem(i, s) { this.slots[i] = s; }
  addItem(s) {
    const i = this.slots.findIndex((x) => !x);
    if (i < 0) return s;
    this.slots[i] = s;
    return undefined;
  }
  count(typeId) { return this.slots.filter((s) => s?.typeId === typeId).reduce((n, s) => n + s.amount, 0); }
}

// ------------------------------------------------------------------ blocks
const blocks = new Map();
const states = new Map();
const key = (x, y, z) => `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;
const PASSABLE = /air|grass$|fern|deadbush|bush|seagrass|wheat|beetroot|stem|crop|button|torch/;
export function setBlock(x, y, z, typeId, blockStates) {
  if (typeId === "minecraft:air") blocks.delete(key(x, y, z));
  else blocks.set(key(x, y, z), typeId);
  if (blockStates) states.set(key(x, y, z), { ...blockStates });
  else states.delete(key(x, y, z));
}
export function blockAt(x, y, z) { return blocks.get(key(x, y, z)) ?? "minecraft:air"; }
export function clearBlocks() { blocks.clear(); states.clear(); }

class Permutation {
  constructor(typeId, st) { this.type = { id: typeId }; this.st = { ...st }; }
  getState(n) { return this.st[n]; }
  withState(n, v) { return new Permutation(this.type.id, { ...this.st, [n]: v }); }
  getAllStates() { return { ...this.st }; }
}
export const BlockPermutation = { resolve: (id, st) => new Permutation(id, st) };

class Block {
  constructor(x, y, z) { this.x = x; this.y = y; this.z = z; this.location = { x, y, z }; this.dimension = dimension; }
  get typeId() { return blockAt(this.x, this.y, this.z); }
  get isAir() { return this.typeId === "minecraft:air"; }
  get isLiquid() { return this.typeId === "minecraft:water"; }
  get permutation() { return new Permutation(this.typeId, states.get(key(this.x, this.y, this.z)) ?? {}); }
  setType(t) { setBlock(this.x, this.y, this.z, t); }
  setPermutation(p) { setBlock(this.x, this.y, this.z, p.type.id, p.st); }
}

// ------------------------------------------------------------------ entities
let nextId = 1;
const entities = [];
export const SIZES_FOR_TEST = {};

export class Entity {
  constructor(typeId, location, opts = {}) {
    this.typeId = typeId;
    this.id = String(nextId++);
    this.location = { ...location };
    this.velocity = { x: 0, y: 0, z: 0 };
    this.dimension = dimension;
    this.isValid = true;
    this.props = new Map();
    this.properties = new Map();
    this.health = opts.health;
    this.families = opts.families ?? [];
    this.baby = !!opts.baby;
    this.variant = opts.variant;
    this.itemStack = opts.itemStack;
    this.container = opts.inventory ? new Container(opts.inventory) : undefined;
    this.hurt = [];
    this.knockbacks = [];
    this.effects = [];
    this.fire = 0;
    this.riding = undefined;
    entities.push(this);
  }
  getComponent(id) {
    if (id === "minecraft:health" && this.health !== undefined) {
      const self = this;
      return { get currentValue() { return self.health; } };
    }
    if (id === "minecraft:is_baby") return this.baby ? {} : undefined;
    if (id === "minecraft:variant") return this.variant !== undefined ? { value: this.variant } : undefined;
    if (id === "minecraft:item") return this.itemStack ? { itemStack: this.itemStack } : undefined;
    if (id === "minecraft:inventory") return this.container ? { container: this.container } : undefined;
    if (id === "minecraft:riding") return this.riding ? { entityRidingOn: this.riding } : undefined;
    return undefined;
  }
  getDynamicProperty(k) { return this.props.get(k); }
  setDynamicProperty(k, v) { if (v === undefined) this.props.delete(k); else this.props.set(k, v); }
  setProperty(k, v) { this.properties.set(k, v); }
  getProperty(k) { return this.properties.get(k); }
  clearVelocity() { this.velocity = { x: 0, y: 0, z: 0 }; }
  applyImpulse(v) { this.velocity = { x: this.velocity.x + v.x, y: this.velocity.y + v.y, z: this.velocity.z + v.z }; }
  applyKnockback(h, y) { this.knockbacks.push({ ...h, y }); this.velocity = { x: h.x, y, z: h.z }; }
  teleport(l) { this.location = { ...l }; }
  remove() { this.isValid = false; }
  applyDamage(amount, opts) {
    // As seen in game: projectile damage without the projectile itself does nothing.
    if (opts?.cause === "projectile" && !opts.damagingProjectile) return false;
    this.hurt.push({ amount, ...opts, held: opts?.damagingEntity?.inventory?.getItem(opts.damagingEntity.selectedSlotIndex)?.typeId });
    if (this.health !== undefined) {
      this.health -= amount;
      if (this.health <= 0) this.isValid = false;
    }
    return true;
  }
  addEffect(type, duration, opts) { this.effects.push({ type, duration, ...opts }); }
  setOnFire(seconds) { this.fire = seconds; return true; }
  matches({ families = [] }) { return families.every((f) => this.families.includes(f)); }
  /** One tick of the game moving it. */
  move() {
    this.location = { x: this.location.x + this.velocity.x, y: this.location.y + this.velocity.y, z: this.location.z + this.velocity.z };
  }
}

export class Player extends Entity {
  constructor(name, location = { x: 0.5, y: 64, z: 0.5 }) {
    super("minecraft:player", location, { health: 20 });
    this.name = name;
    this.yaw = 0; // facing +Z
    this.pitch = 0;
    this.isSneaking = false;
    this.mode = GameMode.Survival;
    this.level = 30;
    this.inventory = new Container(36);
    this.selectedSlotIndex = 0;
    this.actionBar = [];
    this.onScreenDisplay = { setActionBar: (t) => this.actionBar.push(t) };
    players.push(this);
  }
  getComponent(id) {
    if (id === "minecraft:inventory") return { container: this.inventory };
    return super.getComponent(id);
  }
  getGameMode() { return this.mode; }
  getHeadLocation() { return { x: this.location.x, y: this.location.y + 1.62, z: this.location.z }; }
  getViewDirection() {
    const y = (this.yaw * Math.PI) / 180;
    const p = (this.pitch * Math.PI) / 180;
    return { x: -Math.sin(y) * Math.cos(p), y: -Math.sin(p), z: Math.cos(y) * Math.cos(p) };
  }
  addLevels(n) { this.level += n; return this.level; }
  held() { return this.inventory.getItem(this.selectedSlotIndex); }
  /** Players' movement is up to their client: in the mock, knockback moves them exactly, and they stop after. */
  move() {
    super.move();
    this.velocity = { x: 0, y: 0, z: 0 };
  }
}
export const players = [];

export function spawnMob(typeId, location, opts = {}) {
  return new Entity(typeId, location, { health: 20, ...opts });
}
export function allEntities() { return entities.filter((e) => e.isValid); }
export function reset() {
  for (const e of entities) if (!(e instanceof Player)) e.isValid = false;
  sounds.length = 0;
  particles.length = 0;
  clearBlocks();
}

// ------------------------------------------------------------------ the dimension
export const dimension = {
  id: "minecraft:overworld",
  getBlock({ x, y, z }) { return new Block(Math.floor(x), Math.floor(y), Math.floor(z)); },
  getBlockFromRay(from, dir, { maxDistance }) {
    for (let t = 0; t <= maxDistance; t += 0.02) {
      const p = { x: from.x + dir.x * t, y: from.y + dir.y * t, z: from.z + dir.z * t };
      const id = blockAt(p.x, p.y, p.z);
      if (!PASSABLE.test(id) && id !== "minecraft:water") {
        const b = new Block(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
        const faceLocation = { x: p.x - b.x, y: p.y - b.y, z: p.z - b.z };
        const ax = Math.abs(dir.x), ay = Math.abs(dir.y), az = Math.abs(dir.z);
        const face = ax >= ay && ax >= az ? (dir.x > 0 ? "West" : "East") : ay >= az ? (dir.y > 0 ? "Down" : "Up") : dir.z > 0 ? "North" : "South";
        return { block: b, faceLocation, face };
      }
    }
    return undefined;
  },
  getEntities({ location, maxDistance, families, type } = {}) {
    return allEntities().filter((e) =>
      (!location || Math.hypot(e.location.x - location.x, e.location.y - location.y, e.location.z - location.z) <= maxDistance) &&
      (!families || families.every((f) => e.families.includes(f))) && (!type || e.typeId === type));
  },
  spawnEntity(typeId, location) {
    const fam = typeId.startsWith("heros_toolkit:") ? ["heros_toolkit_flying", "inanimate"] : [];
    return new Entity(typeId, location, { families: fam, inventory: typeId === "heros_toolkit:boomerang" ? 1 : undefined });
  },
  spawnItem(stack, location) { return new Entity("minecraft:item", location, { itemStack: stack }); },
  playSound(id, location, opts) { sounds.push({ id, location, ...opts }); },
  spawnParticle(id, location) { particles.push(id); },
  runCommand(cmd) {
    commands.push(cmd);
    const m = /^setblock (-?\d+) (-?\d+) (-?\d+) air destroy$/.exec(cmd);
    if (m) {
      const [x, y, z] = m.slice(1).map(Number);
      const was = blockAt(x, y, z);
      setBlock(x, y, z, "minecraft:air");
      if (was.endsWith("grass")) this.spawnItem(new ItemStack("minecraft:wheat_seeds"), { x: x + 0.5, y: y + 0.2, z: z + 0.5 });
    }
    return { successCount: 1 };
  },
};

// ------------------------------------------------------------------ world, events, system
function signal() {
  const handlers = [];
  return { subscribe: (h) => { handlers.push(h); return h; }, fire: (e) => handlers.forEach((h) => h(e)) };
}
let day = 0;
export function setDay(d) { day = d; }
/** Loot: a block drops itself, except glass (nothing without Silk Touch) and stone (cobblestone). */
export const lootCalls = [];
export const world = {
  beforeEvents: {
    itemUse: signal(), playerInteractWithBlock: signal(), playerInteractWithEntity: signal(), entityHurt: signal(),
  },
  afterEvents: { itemStartUse: signal(), itemReleaseUse: signal(), itemStopUse: signal(), playerLeave: signal() },
  getAllPlayers: () => players.filter((p) => p.isValid),
  getDimension: (id) => (id === "overworld" ? dimension : { getEntities: () => [] }),
  getDay: () => day,
  getLootTableManager: () => ({
    generateLootFromBlock(block, tool) {
      lootCalls.push({ block: block.typeId, silk: tool?.enchants?.get("silk_touch") ?? 0 });
      const silk = (tool?.enchants?.get("silk_touch") ?? 0) > 0;
      if (block.typeId === "minecraft:glass") return silk ? [new ItemStack("minecraft:glass")] : [];
      if (block.typeId === "minecraft:stone" && !silk) return [new ItemStack("minecraft:cobblestone")];
      return [new ItemStack(block.typeId)];
    },
  }),
};

const queue = [];
const intervals = [];
const timeouts = [];
let now = 0;
export const system = {
  run: (fn) => queue.push(fn),
  runInterval: (fn, every = 1) => intervals.push({ fn, every }),
  runTimeout: (fn, delay = 1) => timeouts.push({ fn, at: now + delay }),
};
export function flush() { while (queue.length) queue.shift()(); }

/** One game tick: queued jobs, timeouts, the script's intervals, then the game moves every entity. */
export function step(n = 1) {
  for (let i = 0; i < n; i++) {
    now++;
    flush();
    for (const t of timeouts.filter((t) => t.at <= now)) { timeouts.splice(timeouts.indexOf(t), 1); t.fn(); }
    for (const { fn, every } of intervals) if (now % every === 0) fn();
    flush();
    for (const e of allEntities()) e.move();
  }
}
