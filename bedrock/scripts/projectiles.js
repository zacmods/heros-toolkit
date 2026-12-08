// What the three tools' flying things share: a registry ticked every game tick, and moving the visible entity.
//
// Each flying thing has a logical position kept by the script, like the Java entities (which move themselves with
// noPhysics). The entity players see is steered toward that position each tick with an impulse, so the game
// smooths its movement; if it ever falls far behind it is teleported.
import { system, world } from "@minecraft/server";
import { sub, scale, length } from "./common.js";

/** Tracked flying things by entity id: { kind, entity, owner, tick(state), ... }. @type {Map<string, any>} */
export const flying = new Map();

export function track(state) {
  flying.set(state.entity.id, state);
}

export function untrack(state, remove = true) {
  flying.delete(state.entity.id);
  if (remove) {
    try {
      if (state.entity.isValid) state.entity.remove();
    } catch {}
  }
}

/** Moves the visible entity to `to` this tick. */
export function steer(entity, to) {
  try {
    const off = sub(to, entity.location);
    if (length(off) > 4) {
      entity.teleport(to);
      return;
    }
    entity.clearVelocity();
    entity.applyImpulse(scale(off, 1));
  } catch {}
}

system.runInterval(() => {
  for (const state of [...flying.values()]) {
    if (!state.entity.isValid) {
      flying.delete(state.entity.id);
      state.gone?.(state);
      continue;
    }
    try {
      state.tick(state);
    } catch (e) {
      console.warn(`[Hero's Toolkit] ${state.entity.typeId}: ${e}`);
      untrack(state);
    }
  }
});

/** Every flying entity of this add-on that the script isn't tracking (e.g. after the world was reloaded). */
export function untracked() {
  const out = [];
  for (const id of ["overworld", "nether", "the_end"]) {
    let list = [];
    try {
      list = world.getDimension(id).getEntities({ families: ["heros_toolkit_flying"] });
    } catch {}
    for (const e of list) if (!flying.has(e.id)) out.push(e);
  }
  return out;
}
