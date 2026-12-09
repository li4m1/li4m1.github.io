// The camcorder: Liam's reference photo, cut out (green keyed away, straightened so its screen is a square-on
// rectangle, screen opened up) and drawn on a 2D canvas. The site's own #screen is pinned into that opening.
// One camera move: in to the screen and back out, a zoom about the screen.
// The asset was prepared offline (ffmpeg perspective + a keying pass); see BRIEF.md v2.6.
import { sfx } from './sfx.js';
import { CREATOR } from './tapes.js';
import { tween, ease, lerp } from './util.js';

const IMG = { src: 'assets/camcorder.png', w: 1110, h: 1158 };
// The monitor is rebuilt 16:9 at load (Liam): one screw-to-screw stretch of its bezel copied in (screws at x 105, 231,
// 354, 484, 613), a band of rows taken out where the bezel above and below matches best. SCR and PANEL are in
// that rebuilt monitor's space; STICKER, MONITOR and the body stay in the photo's.
const WIDEN = { x0: 293, x1: 419 }, P = WIDEN.x1 - WIDEN.x0;
const CUT = { y: 341, h: 32 };
// and the right bezel trimmed to the left one's width (~92 px, Liam: even on both sides), between screw and slot mark
const TRIM = { x0: 620, x1: 672 }, TW = TRIM.x1 - TRIM.x0;
const MW = IMG.w + P - TW, MR = 720 + P - TW; // the rebuilt monitor layer's width, the monitor's right edge in it
// the screen opening (measured, + 1-2 px over its edge so no background shows): 600 × 338, 16:9
const SCR = { x0: 103, y0: 267, x1: 577 + P, y1: 637 - CUT.h };
const SW = SCR.x1 - SCR.x0, SH = SCR.y1 - SCR.y0, SCX = (SCR.x0 + SCR.x1) / 2, SCY = (SCR.y0 + SCR.y1) / 2;
const PANEL = { x0: 13, y0: 206, y1: 699 - CUT.h }; // the monitor's left (its straight part reaches 13), top and bottom edges
const FADE = 12; // the copied strip fades in over this many px, so the bezel's shading doesn't step
// the label-maker sticker on the top housing (the photo owner's text): painted over, cosmo.sol on it instead
const STICKER = [[803, 126], [829, 74], [1110, 12], [1110, 84]];
// the monitor's outline in the photo (generous where only background is around it, exact along the housing above and
// the hinge on its right), and how far the body slides in under it: the hinge covered, the monitor's edge right by
// the buttons (Liam)
const MONITOR = [[-1, 140], [614, 140], [614, 203], [640, 204], [670, 205], [685, 210], [700, 216], [712, 226],
  [718, 236], [720, 250], [720, 760], [-1, 760]];
const GAP = 275;
const trace = (g, pts, dx = 0) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x + dx, y) : g.moveTo(x + dx, y)));
  g.closePath();
};
const layer = (paint, w = IMG.w) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = IMG.h;
  paint(c.getContext('2d'));
  return c;
};

export class Camcorder {
  constructor(canvas, { reduced = false } = {}) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.reduced = reduced;
    this.inset = { top: 0, bottom: 0 }; // px of the viewport the home view keeps clear (bottom chrome)
    this.view = { s: 1, cx: 0, cy: 0, gap: GAP }; // image scale, where the screen's centre sits (CSS px), body slide
    this.gen = 0;
    this.mode = 'off';
    this.onFrame = null;
    this.monitor = this.body = null;
    this.dirty = true;
    this.ready = this.load();
    this.resize();
  }

  async load() {
    const img = new Image();
    img.src = IMG.src;
    await img.decode();
    // the sticker swap is drawn once into an offscreen copy
    const c = document.createElement('canvas');
    c.width = IMG.w; c.height = IMG.h;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.save();
    trace(g, STICKER);
    g.clip();
    g.fillStyle = '#151618';
    g.fillRect(780, 0, 330, 140);
    // the label runs up the housing at ~10°; letters a little soft like the photo
    g.translate(850, 108);
    g.rotate(-0.175);
    g.filter = 'blur(0.7px)';
    g.fillStyle = '#c9ccd1';
    g.font = '400 31px "Helvetica Neue", Arial, sans-serif';
    g.textBaseline = 'alphabetic';
    g.fillText(CREATOR.name, 0, 0);
    g.restore();
    // the photo's grain over the patch, so it doesn't read as flat
    g.save();
    trace(g, STICKER);
    g.clip();
    for (let k = 0; k < 2600; k++) {
      const v = Math.random() * 90 | 0;
      g.fillStyle = `rgba(${v},${v},${v},.18)`;
      g.fillRect(780 + Math.random() * 330, Math.random() * 140, 2, 2);
    }
    g.restore();
    // two layers: the monitor (cut out, then rebuilt 16:9), and the body with the monitor cut away
    const cut = layer((lg) => { trace(lg, MONITOR); lg.clip(); lg.drawImage(c, 0, 0); });
    // the copied strip, column by column, each stretched to the panel's edges at the seam (the photo's panel is a
    // touch taller to its right), its first FADE columns faded in over the original
    const A = cut.getContext('2d').getImageData(0, 0, IMG.w, IMG.h).data;
    const edges = (x) => { // the panel's top and bottom at column x (averaged over 5 columns)
      let t = 0, b = 0;
      for (let k = x - 2; k <= x + 2; k++) {
        let y = 150;
        while (A[(y * IMG.w + k) * 4 + 3] < 128) y++;
        t += y / 5;
        y = 760;
        while (A[(y * IMG.w + k) * 4 + 3] < 128) y--;
        b += (y + 1) / 5;
      }
      return [t, b];
    };
    const n = P + FADE, x0 = WIDEN.x0 - FADE, [t0, b0] = edges(x0), [t, b] = edges(WIDEN.x1 - 1);
    const strip = layer((lg) => {
      for (let i = 0; i < n; i++) {
        const st = lerp(t0, t, i / (n - 1)) - 3, sb = lerp(b0, b, i / (n - 1)) + 3;
        lg.drawImage(cut, x0 + i, st, 1, sb - st, i, t - 3, 1, b - t + 6);
      }
      const fade = lg.createLinearGradient(0, 0, FADE, 0);
      fade.addColorStop(0, 'rgba(0,0,0,1)');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      lg.globalCompositeOperation = 'destination-out';
      lg.fillStyle = fade;
      lg.fillRect(0, 0, FADE, IMG.h);
    }, n);
    const wide = layer((lg) => {
      lg.drawImage(cut, 0, 0, WIDEN.x1, IMG.h, 0, 0, WIDEN.x1, IMG.h);
      lg.drawImage(cut, WIDEN.x1, 0, TRIM.x0 - WIDEN.x1, IMG.h, WIDEN.x1 + P, 0, TRIM.x0 - WIDEN.x1, IMG.h);
      lg.drawImage(cut, TRIM.x1, 0, IMG.w - TRIM.x1, IMG.h, TRIM.x0 + P, 0, IMG.w - TRIM.x1, IMG.h);
      lg.drawImage(strip, WIDEN.x1 - FADE, 0);
    }, MW);
    const below = IMG.h - CUT.y - CUT.h;
    this.monitor = layer((lg) => {
      lg.drawImage(wide, 0, 0, MW, CUT.y, 0, 0, MW, CUT.y);
      lg.drawImage(wide, 0, CUT.y + CUT.h, MW, below, 0, CUT.y, MW, below);
    }, MW);
    this.body = layer((lg) => {
      lg.drawImage(c, 0, 0);
      lg.globalCompositeOperation = 'destination-out';
      trace(lg, MONITOR);
      lg.fill();
    });
    this.dirty = true;
  }

  get W() { return this.canvas.clientWidth || window.innerWidth; }
  get H() { return this.canvas.clientHeight || window.innerHeight; }

  // zoom 0 = home: the screen big (it's the stage), low in the window so there's room above it. zoom 1: the screen
  // covers the window, just the film (Liam). The photo ends at its right and bottom edges (the body is cut there):
  // those stay off-screen.
  viewFor(zoom) {
    const W = this.W, H = this.H;
    const top = zoom ? 0 : this.inset.top, bot = zoom ? 0 : this.inset.bottom, useH = H - top - bot;
    if (zoom) return { s: Math.max(H / SH, W / SW), cx: W / 2, cy: H / 2, gap: GAP };
    if (W < H) {
      const s = Math.min((0.72 * useH) / SH, (0.94 * W) / SW);
      return { s, cx: W / 2, cy: Math.max(top + useH * 0.63, H - (IMG.h - SCY) * s), gap: GAP };
    }
    // landscape: the monitor runs from the window's left edge (2 px over it, so no gap: Liam) to 94% of the width,
    // only a strip of body beside it (Liam: less body), its bottom on the floor (the legal line + chips stay on the
    // dark), but at least 7% of the height stays free above it (Liam: room at the top). Where that wins (wide windows)
    // more body shows, and if the body then falls short of the right edge it slides out from under the monitor.
    // shortcut: beyond ~2:1 the photo's cut right edge shows; needs a wider photo (outpaint) to fix.
    const bleed = 2, floor = top + useH - 0.015 * H, ph = PANEL.y1 - PANEL.y0;
    const reach = MW - PANEL.x0; // the monitor's left edge to the body's right edge, body not slid in
    const s = Math.min((0.94 * W + bleed) / (MR - PANEL.x0), (floor - top - 0.07 * H) / ph);
    const gap = Math.max(0, Math.min(GAP, reach - (W + bleed) / s));
    const cx = (SCX - PANEL.x0) * s - bleed;
    const cy = Math.max(floor - (PANEL.y1 - SCY) * s, H - (IMG.h - SCY) * s);
    return { s, cx, cy, gap };
  }

  // the screen opening's four corners on screen (CSS px), clockwise from the top-left, clipped to the window (zoomed
  // in, the screen covers it, so the element becomes the window and the film fills it)
  screenQuad() {
    const { s, cx, cy } = this.view;
    const x0 = Math.max(0, cx - (SW / 2) * s), x1 = Math.min(this.W, cx + (SW / 2) * s);
    const y0 = Math.max(0, cy - (SH / 2) * s), y1 = Math.min(this.H, cy + (SH / 2) * s);
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.dpr = dpr;
    if (this.mode === 'deck' || this.mode === 'zoom') this.view = this.viewFor(this.mode === 'zoom' ? 1 : 0);
    this.dirty = true;
  }

  draw() {
    const g = this.g, { s, cx, cy, gap } = this.view, d = this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.monitor) return;
    g.imageSmoothingQuality = 'high';
    const x = cx - SCX * s, y = cy - SCY * s, h = IMG.h * s * d;
    g.drawImage(this.body, (x + (P - TW - gap) * s) * d, y * d, IMG.w * s * d, h);
    g.drawImage(this.monitor, x * d, y * d, MW * s * d, h);
    this.dirty = false;
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      requestAnimationFrame(loop);
      if (this.dirty) this.draw();
      this.onFrame?.();
    };
    requestAnimationFrame(loop);
  }
  stop() { this.running = false; }

  jumpToDeck(zoomed = false) {
    this.gen++;
    this.mode = zoomed ? 'zoom' : 'deck';
    this.view = this.viewFor(zoomed ? 1 : 0);
    this.dirty = true;
  }

  // the one move: the screen's centre slides, the scale changes geometrically (reads as a steady dolly)
  async zoom(z) {
    const g = ++this.gen, alive = () => g === this.gen;
    this.mode = 'moving';
    sfx.whoosh(0.6);
    const from = { ...this.view }, to = this.viewFor(z);
    const ok = await tween(900, (k) => {
      this.view = { s: from.s * (to.s / from.s) ** k, cx: lerp(from.cx, to.cx, k), cy: lerp(from.cy, to.cy, k), gap: lerp(from.gap, to.gap, k) };
      this.dirty = true;
    }, ease.inOutCubic, alive);
    if (ok) this.mode = z ? 'zoom' : 'deck';
    return ok;
  }
}
