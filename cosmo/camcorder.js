// The camcorder: Liam's reference photo, cut out (green keyed away, straightened so its screen is a square-on
// rectangle, screen opened up) and drawn on a 2D canvas. The site's own #screen is pinned into that opening.
// One camera move: in to the screen and back out, a zoom about the screen.
// The asset was prepared offline (ffmpeg perspective + a keying pass); see BRIEF.md v2.6.
import { sfx } from './sfx.js';
import { CREATOR } from './tapes.js';
import { tween, ease, lerp, clamp } from './util.js';

const IMG = { src: 'assets/camcorder.png', w: 1110, h: 1158 };
// The monitor is rebuilt 16:9 at load (Liam): one screw-to-screw stretch of its bezel copied in (screws at x 105, 231,
// 354, 484, 613), a band of rows taken out where the bezel above and below matches best. SCR and PANEL are in
// that rebuilt monitor's space; STICKER, MONITOR and the body stay in the photo's.
const WIDEN = { x0: 293, x1: 419 }, P = WIDEN.x1 - WIDEN.x0;
const CUT = { y: 341, h: 32 };
// and the right bezel trimmed to the left one's width (~92 px, Liam: even on both sides), between screw and slot mark
const TRIM = { x0: 620, x1: 672 }, TW = TRIM.x1 - TRIM.x0;
// Then the bezel is cut down to ~32 px on every side, its top edge just below the screws (Liam: bigger screen, even
// sides): a band taken out of each side between its outer rim (RIM px, kept, so the photo's own edge and corners stay)
// and the screen's lip. Per row for left/right, then per column for top/bottom, following the edges (the panel's
// top and bottom slant a little, the top-right corner is a wide curve). The opening stays where it is.
const RIM = 8, BAND = { l: 59, r: 60, t: 25, b: 32 };
const MW = IMG.w + P - TW, MR = 720 + P - TW - BAND.r; // the rebuilt monitor layer's width, the monitor's right edge in it
// the screen opening (measured, + 1-2 px over its edge so no background shows): 600 × 338, 16:9
const SCR = { x0: 103, y0: 267, x1: 577 + P, y1: 637 - CUT.h };
const SW = SCR.x1 - SCR.x0, SH = SCR.y1 - SCR.y0, SCX = (SCR.x0 + SCR.x1) / 2, SCY = (SCR.y0 + SCR.y1) / 2;
// the monitor's left (its straight part), top and bottom edges
const PANEL = { x0: 13 + BAND.l, y0: 206 + BAND.t, y1: 699 - CUT.h - BAND.b };
const FADE = 12; // the copied strip fades in over this many px, so the bezel's shading doesn't step
// the label-maker sticker on the top housing (the photo owner's text): painted over, cosmo.sol on it instead
const STICKER = [[803, 126], [829, 74], [1110, 12], [1110, 84]];
// the monitor's outline in the photo (generous where only background is around it, exact along the housing above and
// the hinge on its right), and how far the body slides in under it: the hinge covered, the monitor's edge right by
// the buttons (Liam)
const MONITOR = [[-1, 140], [614, 140], [614, 203], [640, 204], [670, 205], [685, 210], [700, 216], [712, 226],
  [718, 236], [720, 250], [720, 760], [-1, 760]];
const GAP = 275 + BAND.r; // the trimmed monitor edge stays by the buttons
const BODY_FADE = { x0: 745, x1: 805 }; // photo x: the body is gone left of x0, fully there from x1
// slid out (wide windows) the body stops with its hinge at the trimmed monitor's edge, and its cut left side only fades
// once it's slid in far enough that the fade sits behind the monitor (before that the hinge shows beside it)
const GAP_MIN = BAND.r, FADE_ON = BODY_FADE.x1 + P - TW - MR;
// the monitor's shadow on the body (Liam: the step from monitor to body was too harsh): offset, blur, strength
const SHADE = { dx: 12, dy: 6, blur: 30, a: 0.85 };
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
// takes the bands out of one axis: in every row (across) or column (down), what lies outside the band near the start
// moves in by `a`, what lies outside the band near the end moves in by `b`. A run too short for both bands (the tip
// of a slanted edge) just goes with the nearer end.
const squeeze = (src, across, a, b) => {
  const W = src.width, H = src.height, A = src.getContext('2d').getImageData(0, 0, W, H).data;
  const n = across ? H : W, len = across ? W : H, al = (i, k) => A[((across ? i * W + k : k * W + i)) * 4 + 3];
  return layer((g) => {
    const copy = (i, from, to, l) => {
      if (l <= 0) return;
      if (across) g.drawImage(src, from, i, l, 1, to, i, l, 1);
      else g.drawImage(src, i, from, 1, l, i, to, 1, l);
    };
    for (let i = 0; i < n; i++) {
      let s = 0, e = len - 1;
      while (s < len && al(i, s) < 128) s++;
      if (s === len) continue;
      while (al(i, e) < 128) e--;
      const S = s + RIM, E = e + 1 - RIM;
      if (E - b < S + a) {
        const d = s + e > len ? -b : a;
        copy(i, 0, d, len);
        continue;
      }
      copy(i, 0, a, S);
      copy(i, S + a, S + a, E - b - S - a);
      copy(i, E, E - b, len - E);
    }
  }, W);
};

export class Camcorder {
  constructor(canvas, { reduced = false } = {}) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.reduced = reduced;
    this.inset = { top: 0, bottom: 0 }; // px of the viewport the home view keeps clear (bottom chrome)
    // image scale, where the screen's centre sits (CSS px), body slide, turned a quarter (phones)
    this.view = { s: 1, cx: 0, cy: 0, gap: GAP, rot: false };
    this.gen = 0;
    this.mode = 'off';
    this.onFrame = null;
    this.monitor = this.body = this.bodyRaw = null;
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
    const tall = layer((lg) => {
      lg.drawImage(wide, 0, 0, MW, CUT.y, 0, 0, MW, CUT.y);
      lg.drawImage(wide, 0, CUT.y + CUT.h, MW, below, 0, CUT.y, MW, below);
    }, MW);
    this.monitor = squeeze(squeeze(tall, true, BAND.l, BAND.r), false, BAND.t, BAND.b);
    // its shadow, drawn only over the body (source-atop in draw); shadowBlur rather than a filter: Safari has no
    // canvas filter. The monitor is drawn off the canvas, only its shadow lands on it.
    this.shade = layer((lg) => {
      lg.shadowColor = `rgba(0,0,0,${SHADE.a})`;
      lg.shadowBlur = SHADE.blur;
      lg.shadowOffsetX = MW + SHADE.dx;
      lg.shadowOffsetY = SHADE.dy;
      lg.drawImage(this.monitor, -MW, 0);
    }, MW);
    this.bodyRaw = layer((lg) => {
      lg.drawImage(c, 0, 0);
      lg.globalCompositeOperation = 'destination-out';
      trace(lg, MONITOR);
      lg.fill();
    });
    this.body = layer((lg) => {
      lg.drawImage(this.bodyRaw, 0, 0);
      lg.globalCompositeOperation = 'destination-out';
      // its left side, cut along the photo's monitor, shows above and below the trimmed monitor (a hook on the
      // housing, a sliver of hinge): it fades in from behind the monitor instead (Liam: "weirdly cut off")
      const f = lg.createLinearGradient(BODY_FADE.x0, 0, BODY_FADE.x1, 0);
      f.addColorStop(0, '#000');
      f.addColorStop(1, 'rgba(0,0,0,0)');
      lg.fillStyle = f;
      lg.fillRect(0, 0, BODY_FADE.x1, IMG.h);
    });
    this.dirty = true;
  }

  get W() { return this.canvas.clientWidth || window.innerWidth; }
  get H() { return this.canvas.clientHeight || window.innerHeight; }

  // zoom 0 = home: the screen big (it's the stage), low in the window so there's room above it. zoom 1: the screen
  // covers the window, just the film (Liam). The photo ends at its right and bottom edges (the body is cut there):
  // those stay off-screen.
  viewFor(zoom) {
    const W = this.W, H = this.H, rot = W < H;
    const top = zoom ? 0 : this.inset.top, bot = zoom ? 0 : this.inset.bottom, useH = H - top - bot;
    if (zoom) return { s: rot ? Math.max(H / SW, W / SH) : Math.max(H / SH, W / SW), cx: W / 2, cy: H / 2, gap: GAP, rot };
    if (rot) {
      // phones: the camcorder turned a quarter clockwise, the screen stands upright (9:16) and the body lies on the
      // floor below it, running off the bottom edge (Liam). Image x runs down the window, image y right to left.
      // The monitor spans 94% of the width, 14% of the height free above it (Liam: room for a logo); the body slides
      // out to reach the bottom.
      const pw = PANEL.y1 - PANEL.y0, ph = MR - PANEL.x0; // the panel's width and height on screen (image px)
      const s = Math.min((0.94 * W) / pw, (0.78 * useH) / ph);
      const cx = W / 2 + ((PANEL.y0 + PANEL.y1) / 2 - SCY) * s;
      const cy = top + 0.14 * H + (SCX - PANEL.x0) * s;
      const gap = Math.max(GAP_MIN, Math.min(GAP, MW - SCX - (H + 2 - cy) / s));
      return { s, cx, cy, gap, rot };
    }
    // landscape: the monitor runs from the window's left edge (2 px over it, so no gap: Liam) to 94% of the width,
    // only a strip of body beside it (Liam: less body). Its bottom sits on the floor just above the legal line +
    // chips (Liam: not right at the bottom edge), with at least 12% of the height free above it (Liam: room at the
    // top for a logo). Where that wins (wide windows) more body shows, and if the body then falls short of the right
    // edge it slides out from under the monitor.
    // shortcut: beyond ~2:1 the photo's cut right edge shows; needs a wider photo (outpaint) to fix.
    const bleed = 2, floor = top + useH - 0.01 * H, room = top + 0.12 * H, ph = PANEL.y1 - PANEL.y0;
    const reach = MW - PANEL.x0; // the monitor's left edge to the body's right edge, body not slid in
    const s = Math.min((0.94 * W + bleed) / (MR - PANEL.x0), (floor - room) / ph);
    const gap = Math.max(GAP_MIN, Math.min(GAP, reach - (W + bleed) / s));
    const cx = (SCX - PANEL.x0) * s - bleed;
    const cy = Math.max(floor - (PANEL.y1 - SCY) * s, H - (IMG.h - SCY) * s);
    return { s, cx, cy, gap, rot };
  }

  // the screen opening's four corners on screen (CSS px), clockwise from the top-left, clipped to the window (zoomed
  // in, the screen covers it, so the element becomes the window and the film fills it)
  screenQuad() {
    const { s, cx, cy, rot } = this.view, hw = ((rot ? SH : SW) / 2) * s, hh = ((rot ? SW : SH) / 2) * s;
    const x0 = Math.max(0, cx - hw), x1 = Math.min(this.W, cx + hw);
    const y0 = Math.max(0, cy - hh), y1 = Math.min(this.H, cy + hh);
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
    const g = this.g, { s, cx, cy, gap, rot } = this.view, d = this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.monitor) return;
    g.imageSmoothingQuality = 'high';
    // image px about the screen's centre; on phones turned a quarter clockwise
    g.setTransform(s * d, 0, 0, s * d, cx * d, cy * d);
    if (rot) g.rotate(Math.PI / 2);
    // the body with its cut left side faded (k 1) or, slid out beside the monitor, with its hinge (k 0)
    const bx = P - TW - gap - SCX, k = clamp((gap - GAP_MIN) / (FADE_ON - GAP_MIN));
    g.drawImage(k > 0 ? this.body : this.bodyRaw, bx, -SCY);
    if (k > 0 && k < 1) { g.globalAlpha = 1 - k; g.drawImage(this.bodyRaw, bx, -SCY); g.globalAlpha = 1; }
    g.globalCompositeOperation = 'source-atop';
    g.drawImage(this.shade, -SCX, -SCY);
    g.globalCompositeOperation = 'source-over';
    g.drawImage(this.monitor, -SCX, -SCY);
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
      this.view = { s: from.s * (to.s / from.s) ** k, cx: lerp(from.cx, to.cx, k), cy: lerp(from.cy, to.cy, k), gap: lerp(from.gap, to.gap, k), rot: to.rot };
      this.dirty = true;
    }, ease.inOutCubic, alive);
    if (ok) this.mode = z ? 'zoom' : 'deck';
    return ok;
  }
}
