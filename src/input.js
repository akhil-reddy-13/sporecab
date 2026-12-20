// Keyboard + gamepad input.
export const KEYSETS = [
  { u: ['ArrowUp'], l: ['ArrowLeft'], r: ['ArrowRight'] },
  { u: ['KeyW'], l: ['KeyA'], r: ['KeyD'] },
  { u: ['KeyI'], l: ['KeyJ'], r: ['KeyL'] },
];
const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (GAME_KEYS.has(e.code)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
  }
  pad(i) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && pads[i];
    if (!p) return { u: false, l: false, r: false };
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    const b = (n) => p.buttons[n] && p.buttons[n].pressed;
    return { u: b(0) || b(7) || b(12) || ay < -0.5, l: b(14) || ax < -0.4, r: b(15) || ax > 0.4 };
  }
  set(i) {
    const k = KEYSETS[i];
    const has = (arr) => arr.some((c) => this.down.has(c));
    const g = this.pad(i);
    return { u: has(k.u) || g.u, l: has(k.l) || g.l, r: has(k.r) || g.r };
  }
  // one player using any keyset / any pad
  any() {
    const out = { u: false, l: false, r: false };
    for (let i = 0; i < KEYSETS.length; i++) {
      const s = this.set(i);
      out.u ||= s.u; out.l ||= s.l; out.r ||= s.r;
    }
    return out;
  }
  wasPressed(code) { return this.pressed.has(code); }
  endFrame() { this.pressed.clear(); }
}
