// ACT 1–3: the physical camcorder. Procedural late-90s Hi8 body, flip-out LCD, boot screen, dive.
// Axes: lens points +x, up +y, the operator's LEFT side (LCD side) is −z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { sfx } from './sfx.js';
import { CREATOR } from './tapes.js';
import { tween, ease, lerp, wait } from './util.js';

const OPEN = -Math.PI * 0.555; // ~100°: past square, like a real panel resting open
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- textures drawn on canvas (decals, ribbing, lens) ----------
function canvasTex(w, h, draw, { srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function decal(w, h, draw) {
  const tex = canvasTex(w, h, draw);
  return new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5, metalness: 0.2, depthWrite: false });
}

// ---------- the LCD panel's screen ----------
class LCD {
  constructor(blue) {
    this.blue = blue;
    this.c = document.createElement('canvas');
    this.c.width = 640; this.c.height = 480;
    this.g = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.off();
  }
  commit() { this.tex.needsUpdate = true; }
  grid() {
    const g = this.g;
    g.fillStyle = 'rgba(5,8,40,0.16)';
    for (let x = 0; x < 640; x += 3) g.fillRect(x, 0, 1, 480);
    for (let y = 0; y < 480; y += 3) g.fillRect(0, y, 640, 1);
  }
  off() { this.g.fillStyle = '#06070b'; this.g.fillRect(0, 0, 640, 480); this.commit(); }
  // power-on: a bright line opens into the blue field
  wake(p) {
    const g = this.g;
    g.fillStyle = '#06070b'; g.fillRect(0, 0, 640, 480);
    const lineW = Math.min(1, p * 2.2) * 640;
    const fieldH = Math.max(0, p - 0.45) / 0.55 * 480;
    g.fillStyle = this.blue;
    g.fillRect(0, 240 - fieldH / 2, 640, fieldH);
    g.fillStyle = `rgba(235,240,255,${1 - Math.max(0, p - 0.6) / 0.4})`;
    g.fillRect(320 - lineW / 2, 238, lineW, 4);
    this.grid(); this.commit();
  }
  text(str, x, y, size, align = 'left', color = '#f3ecd2') {
    const g = this.g;
    g.font = `${size}px VCR`;
    g.textAlign = align; g.textBaseline = 'top';
    g.fillStyle = '#0a0f3a';
    for (const [dx, dy] of [[3, 3], [3, 0], [0, 3], [-2, 0], [0, -2]]) g.fillText(str, x + dx, y + dy);
    g.fillStyle = color;
    g.fillText(str, x, y);
  }
  screen(lines = [], bar = -1) {
    const g = this.g;
    g.fillStyle = this.blue; g.fillRect(0, 0, 640, 480);
    this.text('PLAYER', 34, 26, 26);
    this.text('SP', 606, 420, 26, 'right');
    lines.forEach(([s, y, size = 30]) => this.text(s, 320, y, size, 'center'));
    if (bar >= 0) {
      g.fillStyle = '#0a0f3a'; g.fillRect(150, 300, 346, 46);
      g.fillStyle = '#f3ecd2'; g.fillRect(146, 296, 346, 46);
      g.fillStyle = this.blue; g.fillRect(152, 302, 334, 34);
      g.fillStyle = '#f3ecd2';
      for (let i = 0; i < Math.round(bar * 12); i++) g.fillRect(157 + i * 27.5, 306, 23, 26);
    }
    this.grid(); this.commit();
  }
  plain(label) {
    this.g.fillStyle = this.blue; this.g.fillRect(0, 0, 640, 480);
    if (label) this.text(label, 320, 214, 44, 'center');
    this.grid(); this.commit();
  }
}

export class Camcorder {
  constructor(canvas, { reduced = false, blue = '#1834d8' } = {}) {
    this.reduced = reduced;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0;
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.02, 100);
    this.view = { pos: V(0, 0, 10), look: V(), fov: 30 };
    this.rig = new THREE.Group();
    this.scene.add(this.rig);
    this.lcd = new LCD(blue);
    this.panelAngle = 0;
    this.idle = 1;               // 1 = floating/parallax hero, 0 = locked for precise camera work
    this.pointer = { x: 0, y: 0, sx: 0, sy: 0 };
    this.gen = 0;
    this.mode = 'hero';
    this.build();
    this.addLights();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  // ---------------- model ----------------
  build() {
    const M = {
      body: new THREE.MeshPhysicalMaterial({ color: '#2b2e35', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 }),
      trim: new THREE.MeshPhysicalMaterial({ color: '#17181c', roughness: 0.55, clearcoat: 0.2 }),
      rubber: new THREE.MeshStandardMaterial({ color: '#0d0e10', roughness: 0.95 }),
      chrome: new THREE.MeshStandardMaterial({ color: '#c9ccd3', metalness: 1, roughness: 0.22 }),
      satin: new THREE.MeshStandardMaterial({ color: '#8d929b', metalness: 0.85, roughness: 0.38 }),
      red: new THREE.MeshPhysicalMaterial({ color: '#b3121a', roughness: 0.3, clearcoat: 1 }),
    };
    this.M = M;
    const add = (geo, mat, [x, y, z], parent = this.rig) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    const rb = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 5, r);
    const cylX = (r1, r2, len, seg = 64) => new THREE.CylinderGeometry(r1, r2, len, seg).rotateZ(-Math.PI / 2);

    // body + front bezel seam
    add(rb(2.0, 1.05, 0.95, 0.14), M.body, [0, 0, 0]);
    add(rb(0.06, 0.96, 0.86, 0.025), M.trim, [1.0, 0, 0]);
    // underside grip swell
    add(rb(1.5, 0.22, 0.86, 0.1), M.trim, [0.1, -0.5, 0]);

    // top handle with front mic
    add(rb(0.18, 0.26, 0.3, 0.06), M.body, [0.62, 0.6, 0.05]);
    add(rb(0.18, 0.26, 0.3, 0.06), M.body, [-0.45, 0.6, 0.05]);
    add(rb(1.36, 0.13, 0.32, 0.06), M.body, [0.08, 0.76, 0.05]);
    const grille = canvasTex(256, 128, (g, w, h) => {
      g.fillStyle = '#111215'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#3a3d44';
      for (let y = 6; y < h; y += 10) for (let x = (y / 10) % 2 ? 5 : 0; x < w; x += 10) g.fillRect(x, y, 4, 4);
    });
    add(cylX(0.085, 0.085, 0.24, 32), new THREE.MeshStandardMaterial({ map: grille, roughness: 0.7, metalness: 0.4 }), [0.84, 0.76, 0.05]);

    // top controls: zoom rocker + photo button
    add(rb(0.26, 0.05, 0.12, 0.02), M.satin, [-0.2, 0.55, 0.32]);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 32), M.satin, [-0.55, 0.545, 0.3]);

    // lens assembly
    const lens = new THREE.Group();
    lens.position.set(1.0, 0.02, 0.06);
    this.rig.add(lens);
    const prof = [[0, 0.03], [0.4, 0.03], [0.4, 0.07], [0.385, 0.09], [0.385, 0.52], [0.43, 0.6], [0.455, 0.68], [0.455, 0.7], [0.44, 0.7], [0.44, 0.64], [0, 0.64]]
      .map(([r, a]) => new THREE.Vector2(r, a));
    add(new THREE.LatheGeometry(prof, 96).rotateZ(-Math.PI / 2), M.trim, [0, 0, 0], lens);
    add(cylX(0.43, 0.43, 0.035), M.chrome, [0.035, 0, 0], lens);
    add(cylX(0.392, 0.392, 0.012), M.chrome, [0.24, 0, 0], lens);
    const ribs = canvasTex(512, 32, (g, w, h) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#000';
      for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 4, h);
    }, { srgb: false });
    ribs.wrapS = THREE.RepeatWrapping;
    add(cylX(0.398, 0.398, 0.14, 128), new THREE.MeshStandardMaterial({ color: '#111214', roughness: 0.9, bumpMap: ribs, bumpScale: 3 }), [0.38, 0, 0], lens);
    // front ring with engraved spec text
    const ringTex = canvasTex(1024, 1024, (g, w) => {
      g.fillStyle = '#121317'; g.fillRect(0, 0, w, w);
      g.translate(w / 2, w / 2);
      g.font = '600 34px "Helvetica Neue", Arial, sans-serif';
      g.fillStyle = '#d9dbe0'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const txt = `OPTICAL 16× ZOOM  ·  1:1.6  f=4.1–65.6 mm  ·  ${CREATOR.model} VIDEO LENS  ·  Ø37  ·  `;
      const R = w * 0.455;
      let a = -Math.PI / 2;
      for (const ch of txt) {
        const step = g.measureText(ch).width / R;
        g.save(); g.rotate(a + step / 2); g.translate(0, -R); g.fillText(ch, 0, 0); g.restore();
        a += step;
      }
    });
    const ring = add(new THREE.RingGeometry(0.29, 0.44, 96), new THREE.MeshStandardMaterial({ map: ringTex, roughness: 0.6 }), [0.642, 0, 0], lens);
    ring.rotation.y = Math.PI / 2;
    // the glass: iridescent multicoated dome over dark inner elements
    const inner = canvasTex(512, 512, (g, w) => {
      const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      gr.addColorStop(0, '#000'); gr.addColorStop(0.35, '#07060f'); gr.addColorStop(0.6, '#140c2c');
      gr.addColorStop(0.75, '#050812'); gr.addColorStop(0.9, '#0c1a26'); gr.addColorStop(1, '#020203');
      g.fillStyle = gr; g.fillRect(0, 0, w, w);
    });
    const capR = 0.55, theta = Math.asin(0.29 / capR);
    const glass = new THREE.SphereGeometry(capR, 64, 16, 0, Math.PI * 2, 0, theta).rotateZ(-Math.PI / 2);
    add(glass, new THREE.MeshPhysicalMaterial({
      map: inner, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02,
      iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 520],
    }), [0.643 - capR * Math.cos(theta), 0, 0], lens);

    // tally lamp (front) + power LED (left side, rear)
    this.tally = add(new THREE.SphereGeometry(0.028, 16, 12), new THREE.MeshBasicMaterial({ color: '#3a0a0c' }), [1.03, 0.4, -0.33]);
    this.led = add(rb(0.07, 0.03, 0.012, 0.005), new THREE.MeshBasicMaterial({ color: '#0d2014' }), [-0.78, 0.36, -0.478]);

    // viewfinder + rubber eyecup
    add(rb(0.64, 0.3, 0.32, 0.1), M.body, [-0.85, 0.6, -0.14]);
    const cup = [[0.0, 0], [0.12, 0], [0.13, 0.05], [0.16, 0.13], [0.15, 0.15], [0.11, 0.1], [0.0, 0.1]].map(([r, a]) => new THREE.Vector2(r, a));
    add(new THREE.LatheGeometry(cup, 48).rotateZ(Math.PI / 2), M.rubber, [-1.15, 0.6, -0.14]);

    // battery, REC button, mode dial
    add(rb(0.22, 0.6, 0.78, 0.05), M.trim, [-1.08, -0.12, 0]);
    add(cylX(0.08, 0.08, 0.05, 32), M.red, [-1.01, 0.3, 0.28]);
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 32).rotateX(Math.PI / 2), M.satin, [-0.7, 0.25, 0.49]);

    // hand strap on the right
    add(rb(1.28, 0.44, 0.07, 0.03), M.rubber, [0, -0.02, 0.535]);
    add(rb(0.12, 0.2, 0.12, 0.03), M.trim, [0.68, -0.02, 0.5]);
    add(rb(0.12, 0.2, 0.12, 0.03), M.trim, [-0.68, -0.02, 0.5]);

    // left-side print behind the panel
    const sidePrint = decal(512, 256, (g) => {
      g.fillStyle = '#c9ccd3';
      g.font = '700 54px "Helvetica Neue", Arial, sans-serif';
      g.fillText('Hi8', 20, 90);
      g.font = '500 22px "Helvetica Neue", Arial, sans-serif';
      g.fillText('VIDEO CAMERA RECORDER', 20, 140);
      g.fillText(`${CREATOR.model}  ·  STEREO`, 20, 172);
    });
    const sp = add(new THREE.PlaneGeometry(0.5, 0.25), sidePrint, [-0.66, -0.2, -0.4772]);
    sp.rotation.y = Math.PI;

    // ---- the flip-out LCD panel, hinged at its front edge ----
    const pivot = (this.pivot = new THREE.Group());
    pivot.position.set(0.8, 0.08, -0.478);
    this.rig.add(pivot);
    add(rb(1.1, 0.82, 0.065, 0.03), M.body, [-0.57, 0, -0.0345], pivot);
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 24), M.trim, [0.0, 0, -0.03], pivot);
    add(rb(0.05, 0.22, 0.05, 0.015), M.trim, [-1.12, 0, -0.035], pivot);
    const brand = decal(1024, 768, (g, w, h) => {
      g.fillStyle = '#d6d8de';
      g.font = '800 96px "Helvetica Neue", Arial, sans-serif';
      g.textAlign = 'center';
      g.letterSpacing = '6px';
      g.fillText(CREATOR.brand, w / 2, h / 2 + 10);
      g.letterSpacing = '0px';
      g.font = '500 30px "Helvetica Neue", Arial, sans-serif';
      g.fillStyle = '#9aa0ab';
      g.fillText(`${CREATOR.model}  ·  2.5" COLOR LCD  ·  Hi8`, w / 2, h / 2 + 70);
      g.fillRect(w / 2 - 150, h / 2 - 88, 300, 3);
    });
    const brandM = add(new THREE.PlaneGeometry(1.0, 0.75), brand, [-0.57, 0, -0.0685], pivot);
    brandM.rotation.y = Math.PI;
    this.screenMesh = add(new THREE.PlaneGeometry(0.88, 0.66), new THREE.MeshBasicMaterial({ map: this.lcd.tex, toneMapped: false }), [-0.57, 0, -0.0005], pivot);
    this.glow = new THREE.PointLight('#3a5bff', 0, 3, 1.6);
    this.glow.position.set(-0.57, 0, 0.4);
    pivot.add(this.glow);
  }

  addLights() {
    this.key = new THREE.DirectionalLight('#ffffff', 0);
    this.key.position.set(-4, 5, -2.5);
    this.rim = new THREE.DirectionalLight('#6f86ff', 0);
    this.rim.position.set(-4, 2.5, 3.5);
    this.kick = new THREE.DirectionalLight('#dfe6ff', 0);
    this.kick.position.set(1, 0.5, -5);
    this.scene.add(this.key, this.rim, this.kick);
  }
  setLights(k) {
    this.key.intensity = 2.3 * k;
    this.rim.intensity = 2.6 * k;
    this.kick.intensity = 0.7 * k;
    this.scene.environmentIntensity = 0.55 * k;
  }

  // ---------------- views ----------------
  get aspect() { return this.camera.aspect; }
  heroView() {
    const dir = V(1.0, 0.42, -1.3).normalize();
    const a = this.aspect;
    let d = 7.6;
    if (a < 1.3) d *= Math.min(2.1, 1.3 / a);
    const look = V(0.4, -0.32, 0.06); // optical centre of the body+lens, not the box origin
    return { pos: look.clone().addScaledVector(dir, d), look, fov: 30 };
  }
  // measured with the idle float removed, so the dive lands exactly on the glass
  screenFrame() {
    const { position: p, rotation: r } = this.rig;
    const saved = [p.clone(), r.clone()];
    p.set(0, 0, 0);
    r.set(0, 0, 0);
    this.rig.updateMatrixWorld(true);
    const c = new THREE.Vector3(), n = new THREE.Vector3();
    this.screenMesh.getWorldPosition(c);
    this.screenMesh.getWorldDirection(n);
    p.copy(saved[0]);
    r.copy(saved[1]);
    this.rig.updateMatrixWorld(true);
    return { c, n };
  }
  withPanel(angle, fn) {
    const prev = this.pivot.rotation.y;
    this.pivot.rotation.y = angle;
    const out = fn();
    this.pivot.rotation.y = prev;
    return out;
  }
  screenView() {
    return this.withPanel(OPEN, () => {
      const { c, n } = this.screenFrame();
      // landscape: screen left, body right. portrait: screen centred, wide enough to read
      const side = Math.min(1, this.aspect);
      const d = Math.max(2.7, 1.2 / (2 * Math.tan(THREE.MathUtils.degToRad(15)) * this.aspect));
      return { pos: c.clone().addScaledVector(n, d).add(V(0, 0.35, -0.5 * side)), look: c.clone().add(V(0, -0.02, 0.32 * side)), fov: 30 };
    });
  }
  divedView() {
    return this.withPanel(OPEN, () => {
      const { c, n } = this.screenFrame();
      const fov = 24;
      const fillH = Math.min(0.66, 0.88 / this.aspect) * 0.96; // overfill a hair so no bezel shows
      const d = fillH / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
      return { pos: c.clone().addScaledVector(n, d), look: c.clone(), fov };
    });
  }
  setView(v) { this.view = { pos: v.pos.clone(), look: v.look.clone(), fov: v.fov }; }

  // quadratic arc between two views (so the orbit swings wide of the opening panel)
  fly(to, ms, e, alive, lift = V(0, 0.7, -2.4)) {
    const from = { pos: this.view.pos.clone(), look: this.view.look.clone(), fov: this.view.fov };
    const ctrl = from.pos.clone().lerp(to.pos, 0.5).add(lift);
    return tween(ms, (k) => {
      const a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, c = k * k;
      this.view.pos.set(0, 0, 0).addScaledVector(from.pos, a).addScaledVector(ctrl, b).addScaledVector(to.pos, c);
      this.view.look.lerpVectors(from.look, to.look, k);
      this.view.fov = lerp(from.fov, to.fov, k);
    }, e, alive);
  }

  // ---------------- loop ----------------
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.mode === 'hero') this.setView(this.heroView());
    if (this.mode === 'dived') this.setView(this.divedView());
  }
  setPointer(x, y) { this.pointer.x = x; this.pointer.y = y; }
  start() {
    if (this.running) return;
    this.running = true;
    const loop = (now) => {
      if (!this.running) return;
      requestAnimationFrame(loop);
      const t = now / 1000, p = this.pointer, k = this.reduced ? 0 : this.idle;
      p.sx += (p.x - p.sx) * 0.06;
      p.sy += (p.y - p.sy) * 0.06;
      this.rig.position.y = Math.sin(t * 0.9) * 0.05 * k;
      this.rig.rotation.set(p.sy * 0.1 * k, (p.sx * 0.3 + Math.sin(t * 0.35) * 0.05) * k, Math.sin(t * 0.5) * 0.015 * k);
      this.pivot.rotation.y = this.panelAngle;
      this.camera.position.copy(this.view.pos);
      this.camera.lookAt(this.view.look);
      if (this.camera.fov !== this.view.fov) { this.camera.fov = this.view.fov; this.camera.updateProjectionMatrix(); }
      this.renderer.render(this.scene, this.camera);
    };
    requestAnimationFrame(loop);
  }
  stop() { this.running = false; }

  setLED(on) {
    this.led.material.color.set(on ? '#3dff7a' : '#0d2014');
    this.tally.material.color.set(on ? '#ff2a2a' : '#3a0a0c');
  }
  abort() { this.gen++; }
  // settle the idle float to zero so screen-space math is exact
  async lockIdle(ms, alive) { const s = this.idle; return tween(ms, (k) => { this.idle = lerp(s, 0, k); }, ease.outCubic, alive); }

  // ---------------- choreography ----------------
  async reveal() {
    const g = ++this.gen, alive = () => g === this.gen;
    this.mode = 'hero';
    const hero = this.heroView();
    if (this.reduced) { this.setView(hero); this.setLights(1); return true; }
    this.setView({ pos: hero.look.clone().lerp(hero.pos, 1.14), look: hero.look, fov: 30 });
    this.fly(hero, 2400, ease.outCubic, alive, V(0, 0, 0));
    return tween(2000, (k) => {
      this.setLights(k);
      this.key.position.set(lerp(-6, 3, k), 5, -2.5); // the light sweep across the body
    }, ease.inOutCubic, alive);
  }

  async powerOn() {
    const g = ++this.gen, alive = () => g === this.gen;
    this.mode = 'intro';
    this.setLED(true);
    this.lockIdle(600, alive);
    await wait(220);
    if (!alive()) return false;
    sfx.whir(1.4, 75);
    sfx.hinge();
    const opened = tween(1000, (k) => { this.panelAngle = OPEN * k; }, ease.outBack, alive);
    const flown = wait(260).then(() => alive() && this.fly(this.screenView(), 1800, ease.inOutCubic, alive));
    await wait(520);
    if (!alive()) return false;
    await tween(320, (k) => { this.lcd.wake(k); this.glow.intensity = 2.2 * k; }, ease.linear, alive);
    const boot = [];
    const type = async (s, y, size) => {
      for (let i = 1; i <= s.length; i++) {
        if (!alive()) return;
        this.lcd.screen([...boot, [s.slice(0, i), y, size]]);
        if (i % 2) sfx.tick();
        await wait(30);
      }
      boot.push([s, y, size]);
    };
    await type(CREATOR.brand, 110, 52);
    await type(`${CREATOR.model}  Hi8  VIDEO`, 182, 28);
    await wait(180);
    await type('CHECKING TAPE...', 246, 26);
    if (!alive()) return false;
    await tween(900, (k) => this.lcd.screen(boot, Math.floor(k * 12) / 12), ease.linear, alive);
    if (!alive()) return false;
    this.lcd.screen([...boot.slice(0, 2), ['TAPE OK  >  PLAYER', 246, 26]], 1);
    sfx.beep2();
    await Promise.all([opened, flown]);
    await wait(380);
    return alive();
  }

  async dive() {
    const g = this.gen, alive = () => g === this.gen;
    this.lcd.plain();           // OSD clears with a hard cut, like a real deck
    sfx.whoosh(1.1);
    const ok = await this.fly(this.divedView(), 1100, ease.inCubic, alive, V(0, 0, 0));
    if (ok) this.mode = 'dived';
    return ok;
  }

  // jump straight to "inside the LCD" (skip intro / deep links), so EJECT can play backwards
  jumpToDived() {
    this.gen++;
    this.idle = 0;
    this.panelAngle = OPEN;
    this.setLED(true);
    this.setLights(1);
    this.glow.intensity = 2.2;
    this.lcd.plain();
    this.mode = 'dived';
    this.setView(this.divedView());
  }

  async eject() {
    const g = ++this.gen, alive = () => g === this.gen;
    this.mode = 'intro';
    this.lcd.plain('EJECT');
    if (!(await this.fly(this.screenView(), 900, ease.outCubic, alive, V(0, 0, 0)))) return false;
    sfx.whir(1.0, 60);
    this.lcd.off();
    this.glow.intensity = 0;
    const back = this.fly(this.heroView(), 1500, ease.inOutCubic, alive);
    await wait(300);
    sfx.hinge();
    await tween(800, (k) => { this.panelAngle = OPEN * (1 - k); }, ease.inOutCubic, alive);
    sfx.clunk();
    this.setLED(false);
    await back;
    if (!alive()) return false;
    this.mode = 'hero';
    tween(900, (k) => { this.idle = k; }, ease.inOutCubic, alive);
    return true;
  }
}
