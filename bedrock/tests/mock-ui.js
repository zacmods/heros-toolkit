// @minecraft/server-ui imitation: forms record what they showed, and answer from a queue the test fills.
export const shown = [];
const answers = [];
/** Queue the next form's answer: a button index, or "cancel". */
export function answer(a) { answers.push(a); }

export class ActionFormData {
  constructor() { this.data = { title: "", body: "", buttons: [] }; }
  title(t) { this.data.title = t; return this; }
  body(t) { this.data.body = t; return this; }
  button(t, icon) { this.data.buttons.push({ text: t, icon }); return this; }
  async show(player) {
    shown.push({ player: player.name, ...this.data });
    const a = answers.shift();
    if (a === undefined || a === "cancel") return { canceled: true, selection: undefined };
    return { canceled: false, selection: a };
  }
}
export const lastForm = () => shown.at(-1);
