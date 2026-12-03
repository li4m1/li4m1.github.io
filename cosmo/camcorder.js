// The physical camcorder: a procedural silver Hi8 palmcorder (homage, no real brand) with its LCD flipped out,
// seen from the operator's side. One camera move: in to the LCD and back out.
// Axes: lens points +x, up +y, the operator's LEFT side (LCD side) is −z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { sfx } from './sfx.js';
import { CREATOR } from './tapes.js';
import { tween, ease, lerp } from './util.js';

const SW = 1.12, SH = 0.63;         // the LCD's screen, 16:9 (world units)
const PW = SW + 0.22, PX = -(PW / 2 + 0.02); // panel width, panel centre (it hangs off the hinge at x = 0)
const OPEN = -Math.PI / 2;      // panel square to the body: screen faces the operator, same way the viewfinder looks
const LINES = 420;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const deg = THREE.MathUtils.degToRad;

// ---------- textures drawn on canvas ----------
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
  return new THREE.MeshStandardMaterial({ map: canvasTex(w, h, draw), transparent: true, roughness: 0.5, metalness: 0.2, depthWrite: false });
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }

// ---------- a 640×480 screen (the LCD, and the tiny viewfinder CRT) ----------
class Screen {
  constructor(blue) {
    this.blue = blue;
    this.c = document.createElement('canvas');
    this.c.width = 640; this.c.height = 360;
    this.g = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.tex.center.set(0.5, 0.5);
    this.off();
  }
  commit() { this.tex.needsUpdate = true; }
  grid() {
    const g = this.g;
    g.fillStyle = 'rgba(5,8,40,0.14)';
    for (let x = 0; x < 640; x += 3) g.fillRect(x, 0, 1, 360);
    for (let y = 0; y < 360; y += 3) g.fillRect(0, y, 640, 1);
  }
  bg() { this.g.fillStyle = this.blue; this.g.fillRect(0, 0, 640, 360); }
  off() { this.g.fillStyle = '#06070b'; this.g.fillRect(0, 0, 640, 360); this.commit(); }
  text(str, x, y, size, align = 'left', color = '#e4ebef') {
    const g = this.g;
    g.font = `${size}px VCR`;
    g.textAlign = align; g.textBaseline = 'top';
    g.fillStyle = '#0b1020';
    for (const [dx, dy] of [[2, 2], [2, 0], [0, 2], [-1, 0], [0, -1]]) g.fillText(str, x + dx, y + dy);
    g.fillStyle = color;
    g.fillText(str, x, y);
  }
  plain(label) {
    this.bg();
    if (label) this.text(label, 320, 158, 44, 'center');
    this.grid(); this.commit();
  }
}

export class Camcorder {
  constructor(canvas, { reduced = false, blue = '#0a44e4' } = {}) {
    this.reduced = reduced;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true }));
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
    this.lcd = new Screen(blue);
    this.panelAngle = 0;
    this.idle = 0;               // 1 = slow float, 0 = locked (the DOM is pinned to the LCD, so it stays put)
    this.inset = { top: 0, bottom: 0 }; // px of the viewport the home view keeps clear (bottom chrome)
    this.gen = 0;
    this.mode = 'off';
    this.onFrame = null;
    this.build();
    this.addLights();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  // ---------------- model ----------------
  build() {
    const M = {
      body: new THREE.MeshPhysicalMaterial({ color: '#b4b8bf', metalness: 0.55, roughness: 0.36, clearcoat: 0.4, clearcoatRoughness: 0.35 }),
      dark: new THREE.MeshPhysicalMaterial({ color: '#2b2d33', roughness: 0.5, clearcoat: 0.25 }),
      trim: new THREE.MeshPhysicalMaterial({ color: '#17181c', roughness: 0.55, clearcoat: 0.2 }),
      bezel: new THREE.MeshStandardMaterial({ color: '#3b3d42', roughness: 0.85 }),
      rubber: new THREE.MeshStandardMaterial({ color: '#0d0e10', roughness: 0.95, side: THREE.DoubleSide }),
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

    // body, dark lower half, front bezel seam
    add(rb(2.0, 1.05, 0.95, 0.14), M.body, [0, 0, 0]);
    add(rb(1.9, 0.3, 0.96, 0.1), M.dark, [0, -0.39, 0]);
    add(rb(0.06, 0.96, 0.86, 0.025), M.trim, [1.0, 0, 0]);

    // stereo mic block on the top front
    const grille = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#111215'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#3a3d44';
      for (let y = 6; y < h; y += 10) for (let x = (y / 10) % 2 ? 5 : 0; x < w; x += 10) g.fillRect(x, y, 4, 4);
    });
    add(rb(0.34, 0.1, 0.56, 0.04), new THREE.MeshStandardMaterial({ map: grille, roughness: 0.7, metalness: 0.4 }), [0.66, 0.57, 0.02]);

    // top controls: zoom rocker + photo button
    add(rb(0.22, 0.05, 0.12, 0.02), M.satin, [0.32, 0.55, 0.3]);
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 32), M.satin, [0.36, 0.545, 0.12]);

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
    const ringTex = canvasTex(1024, 1024, (g, w) => {
      g.fillStyle = '#121317'; g.fillRect(0, 0, w, w);
      g.translate(w / 2, w / 2);
      g.font = '600 34px "Helvetica Neue", Arial, sans-serif';
      g.fillStyle = '#d9dbe0'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const txt = `OPTICAL 20× ZOOM  ·  1:1.6  f=2.5–50 mm  ·  ${CREATOR.model} VIDEO LENS  ·  Ø37  ·  `;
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

    // pull-out viewfinder tube + rubber eyecup, with its tiny screen inside
    const vfY = 0.62, vfZ = -0.22;
    add(rb(0.76, 0.27, 0.32, 0.1), M.body, [-0.92, vfY, vfZ]);
    const cup = [[0.13, 0], [0.16, 0.05], [0.2, 0.16], [0.19, 0.19], [0.15, 0.15], [0.12, 0.05], [0.12, 0]].map(([r, a]) => new THREE.Vector2(r, a));
    add(new THREE.LatheGeometry(cup, 48).rotateZ(Math.PI / 2), M.rubber, [-1.3, vfY, vfZ]);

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
      g.fillStyle = '#2b2d33';
      g.font = '700 54px "Helvetica Neue", Arial, sans-serif';
      g.fillText('Hi8', 20, 90);
      g.font = '500 22px "Helvetica Neue", Arial, sans-serif';
      g.fillText('VIDEO CAMERA RECORDER', 20, 140);
      g.fillText(`${CREATOR.model}  ·  STEREO`, 20, 172);
    });
    const sp = add(new THREE.PlaneGeometry(0.5, 0.25), sidePrint, [-0.66, -0.05, -0.4772]);
    sp.rotation.y = Math.PI;

    // ---- the LCD panel: hinged at its front edge (y), and turns on its long axis (x) ----
    const pivot = (this.pivot = new THREE.Group());
    pivot.position.set(0.8, 0.08, -0.478);
    this.rig.add(pivot);
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 24), M.trim, [0.0, 0, -0.03], pivot);
    const turn = (this.turnG = new THREE.Group());
    turn.position.set(0, 0, -0.0345);
    pivot.add(turn);
    add(rb(PW, SH + 0.16, 0.065, 0.03), M.body, [PX, 0, 0], turn);
    add(rb(SW + 0.1, SH + 0.08, 0.02, 0.012), M.bezel, [PX, 0, 0.034], turn);
    add(rb(0.05, 0.22, 0.05, 0.015), M.trim, [PX - PW / 2 - 0.01, 0, 0], turn);
    const brand = decal(1024, 576, (g, w, h) => {
      g.fillStyle = '#2b2d33';
      g.font = '700 110px "Helvetica Neue", Arial, sans-serif';
      g.textAlign = 'center';
      g.fillText(CREATOR.name, w / 2, h / 2 + 10);
      g.font = '500 30px "Helvetica Neue", Arial, sans-serif';
      g.fillStyle = '#4a4d55';
      g.fillText(`${CREATOR.model}  ·  2.5" COLOUR LCD  ·  Hi8`, w / 2, h / 2 + 70);
      g.fillRect(w / 2 - 150, h / 2 - 98, 300, 3);
    });
    const brandM = add(new THREE.PlaneGeometry(SW + 0.12, (SW + 0.12) * 9 / 16), brand, [PX, 0, -0.034], turn);
    brandM.rotation.y = Math.PI;
    this.screenMesh = add(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: this.lcd.tex, toneMapped: false }), [PX, 0, 0.0455], turn);
    this.glow = new THREE.PointLight('#3a5bff', 0, 3, 1.6);
    this.glow.position.set(PX, 0, 0.4);
    turn.add(this.glow);
  }

  addLights() {
    this.key = new THREE.DirectionalLight('#ffffff', 0);
    this.key.position.set(-3, 5, -3);
    this.rim = new THREE.DirectionalLight('#6f86ff', 0);
    this.rim.position.set(-4, 2.5, 3.5);
    this.kick = new THREE.DirectionalLight('#dfe6ff', 0);
    this.kick.position.set(1, 0.5, -5);
    this.scene.add(this.key, this.rim, this.kick);
  }
  setLights(k) {
    this.key.intensity = 2.3 * k;
    this.rim.intensity = 2.2 * k;
    this.kick.intensity = 0.9 * k;
    this.scene.environmentIntensity = 0.6 * k;
  }

  // ---------------- views ----------------
  get aspect() { return this.camera.aspect; }
  get W() { return this.renderer.domElement.clientWidth || window.innerWidth; }
  get H() { return this.renderer.domElement.clientHeight || window.innerHeight; }
  // measured with the idle float removed, so screen-space maths is exact
  frameOf(mesh) {
    const { position: p, rotation: r } = this.rig;
    const saved = [p.clone(), r.clone()];
    p.set(0, 0, 0);
    r.set(0, 0, 0);
    this.rig.updateMatrixWorld(true);
    const c = new THREE.Vector3(), n = new THREE.Vector3();
    mesh.getWorldPosition(c);
    mesh.getWorldDirection(n);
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
  // the operator's view, out of the viewfinder and looking the same way: the LCD square-on (a straight
  // rectangle, no skew). zoom 0 = home (camcorder around the screen), 1 = moved in, the screen fills the window.
  deckView(zoom = 0) {
    return this.withPanel(OPEN, () => {
      const { c, n } = this.frameOf(this.screenMesh);
      const tan = Math.tan(deg(15));
      const top = zoom ? 0 : this.inset.top / this.H, bot = zoom ? 0 : this.inset.bottom / this.H, useH = 1 - top - bot;
      // screen share of height / width, whichever binds (phones: nearly full width already at home)
      const fh = lerp(0.72, 0.98, zoom), fw = zoom ? 1 : this.aspect < 1 ? 0.94 : 0.8;
      const d = Math.max(SH / (fh * useH * 2 * tan), SW / (fw * 2 * tan * this.aspect));
      const look = c.clone();
      look.y += (top - bot) * d * tan; // shift (not tilt) into the band above the chrome
      return { pos: look.clone().addScaledVector(n, d), look, fov: 30 };
    });
  }
  setView(v) { this.view = { pos: v.pos.clone(), look: v.look.clone(), fov: v.fov }; }

  // between two views (lift bends the path into an arc; the zoom uses a straight line)
  fly(to, ms, e, alive, lift = V(0, 0, 0)) {
    const from = { pos: this.view.pos.clone(), look: this.view.look.clone(), fov: this.view.fov };
    const ctrl = from.pos.clone().lerp(to.pos, 0.5).add(lift);
    return tween(ms, (k) => {
      const a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, c = k * k;
      this.view.pos.set(0, 0, 0).addScaledVector(from.pos, a).addScaledVector(ctrl, b).addScaledVector(to.pos, c);
      this.view.look.lerpVectors(from.look, to.look, k);
      this.view.fov = lerp(from.fov, to.fov, k);
    }, e, alive);
  }

  // the LCD's four corners on screen (CSS px), clockwise from the visual top-left
  screenQuad() {
    this.sync();
    const pts = [[-SW / 2, SH / 2], [SW / 2, SH / 2], [SW / 2, -SH / 2], [-SW / 2, -SH / 2]];
    const v = new THREE.Vector3(), W = this.W, H = this.H;
    return pts.map(([x, y]) => {
      v.set(x, y, 0);
      this.screenMesh.localToWorld(v);
      v.project(this.camera);
      return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H];
    });
  }

  // ---------------- loop ----------------
  resize() {
    this.renderer.setPixelRatio(Math.min(1, LINES / this.H)); // ~PS2 line count, upscaled with hard pixels (CSS)
    this.renderer.setSize(this.W, this.H, false);
    this.camera.aspect = this.W / this.H;
    this.camera.updateProjectionMatrix();
    if (this.mode === 'deck' || this.mode === 'zoom') this.setView(this.deckView(this.mode === 'zoom' ? 1 : 0));
  }
  start() {
    if (this.running) return;
    this.running = true;
    const loop = (now) => {
      if (!this.running) return;
      requestAnimationFrame(loop);
      const t = now / 1000, k = this.reduced ? 0 : this.idle;
      this.rig.position.y = Math.sin(t * 0.9) * 0.05 * k;
      this.rig.rotation.set(0, Math.sin(t * 0.35) * 0.05 * k, Math.sin(t * 0.5) * 0.015 * k);
      this.sync();
      this.renderer.render(this.scene, this.camera);
      this.onFrame?.();
    };
    requestAnimationFrame(loop);
  }
  stop() { this.running = false; }
  // apply the current view + panel angle to the scene graph now (the loop does it per frame; a jump then an
  // immediate screenQuad() would otherwise project with last frame's camera)
  sync() {
    this.pivot.rotation.y = this.panelAngle;
    this.camera.position.copy(this.view.pos);
    this.camera.lookAt(this.view.look);
    if (this.camera.fov !== this.view.fov) { this.camera.fov = this.view.fov; this.camera.updateProjectionMatrix(); }
    this.scene.updateMatrixWorld();
    this.camera.updateMatrixWorld(); // the camera is not in the scene graph; this also refreshes its inverse
  }

  setLED(on) {
    this.led.material.color.set(on ? '#3dff7a' : '#0d2014');
    this.tally.material.color.set(on ? '#ff2a2a' : '#3a0a0c');
  }
  abort() { this.gen++; }

  // ---------------- jumps (deep links / reduced motion) ----------------
  powered() {
    this.idle = 0;
    this.panelAngle = OPEN;
    this.setLED(true);
    this.setLights(1);
    this.glow.intensity = 2.2;
  }
  jumpToDeck(zoomed = false) {
    this.gen++;
    this.powered();
    this.lcd.plain();
    this.mode = zoomed ? 'zoom' : 'deck';
    this.setView(this.deckView(zoomed ? 1 : 0));
  }

  // ---------------- choreography ----------------
  // straight dolly along the screen's axis, so the screen stays a rectangle the whole way
  async zoom(z) {
    const g = ++this.gen, alive = () => g === this.gen;
    this.mode = 'moving';
    sfx.whoosh(0.6);
    const ok = await this.fly(this.deckView(z), 900, ease.inOutCubic, alive);
    if (ok) this.mode = z ? 'zoom' : 'deck';
    return ok;
  }

}
