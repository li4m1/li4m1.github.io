// The tape. One full-screen WebGL pass over a <video> texture that models the VHS signal chain
// (see BRIEF.md §1.3). The OSD is DOM on top — on a real deck the OSD is generated after the tape,
// so it never gets tape artifacts.
import * as THREE from 'three';
import { tween, ease, lerp } from './util.js';

const vert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const frag = /* glsl */ `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform vec4 uRect;      // picture rect in screen uv: xy origin, zw size
uniform float uTime, uFx, uTrack, uSignal, uRoll, uMode, uDir, uTint, uHas, uPost, uDrop;
uniform vec3 uBlue;
varying vec2 vUv;

float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(float x) { float i = floor(x), f = fract(x); return mix(h12(vec2(i, 7.1)), h12(vec2(i + 1., 7.1)), f * f * (3. - 2. * f)); }

vec3 pic(vec2 s) {
  vec2 uv = (s - uRect.xy) / uRect.zw;
  if (uHas < .5 || uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return vec3(0.);
  return texture2D(uTex, uv).rgb;
}
float luma(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
vec2 chroma(vec3 c) { return vec2(dot(c, vec3(.596, -.274, -.322)), dot(c, vec3(.211, -.523, .312))); }
vec3 yiq(float y, vec2 c) { return vec3(y + .956 * c.x + .621 * c.y, y - .272 * c.x - .647 * c.y, y - 1.106 * c.x + 1.703 * c.y); }

void main() {
  float t = uTime, fx = uFx;
  const float LINES = 480.;
  float cell = max(uRes.y / LINES, 1.);          // screen px per tape line
  vec2 tp = floor(gl_FragCoord.xy / cell);       // tape-resolution grid for grain
  float frame = floor(t * 29.97);

  vec2 uv = vUv;
  uv.y = fract(uv.y + uRoll);                    // vertical hold slipping while the deck locks
  float seam = smoothstep(0., .02, uv.y) * smoothstep(0., .02, 1. - uv.y);
  if (uMode > .5 && uMode < 1.5)                 // STILL: frame hops a line
    uv.y += (step(.5, h12(vec2(floor(t * 9.), 1.))) - .5) * 3. / LINES * max(fx, .35);
  float line = floor(uv.y * LINES);

  // time-base error: slow wander + per-line jitter, flagging at the top
  float wob = (vn(line * .07 + t * 2.3) - .5) * .0022 * fx;
  wob += (h12(vec2(line, frame)) - .5) * .0008 * fx;
  float top = smoothstep(.045, 0., 1. - uv.y);
  wob += top * top * .02 * fx;

  // tracking band rolling down the frame
  float bandY = 1. - fract(t * .055 + .37);
  float band = smoothstep(.07, 0., abs(uv.y - bandY)) * uTrack;
  wob += band * (h12(vec2(line, frame + 3.)) - .5) * .05;

  // FF / REW: three noise bars crawl through the picture
  float scan = 0.;
  if (uMode > 1.5) {
    for (int i = 0; i < 3; i++) {
      float y = fract(float(i) * .333 + .12 + t * .07 * uDir);
      scan = max(scan, smoothstep(.04, 0., abs(uv.y - y)));
    }
    wob += scan * (h12(vec2(line, frame + 9.)) - .5) * .08;
  }

  // head-switching: torn band in the bottom ~11 lines
  float hs = step(uv.y, 11. / LINES) * step(.001, fx);
  wob += hs * (.012 + .03 * h12(vec2(line, floor(t * 15.))));
  wob += (1. - uSignal) * (h12(vec2(line, frame + 5.)) - .5) * .05;

  vec2 s = vec2(uv.x + wob, uv.y);
  vec3 col;
  if (fx < .001) {
    col = pic(s);
  } else {
    float px = cell / uRes.x;                    // one tape pixel, horizontally
    float y0 = luma(pic(s));
    float yl = luma(pic(s - vec2(px, 0.))) + luma(pic(s + vec2(px, 0.)));
    float yw = luma(pic(s - vec2(3. * px, 0.))) + luma(pic(s + vec2(3. * px, 0.)));
    float yN = mix(y0, (2. * y0 + yl) * .25, fx);           // luma ~3 MHz: soft over ~3 px
    float yWide = (2. * y0 + yl + yw) / 6.;
    float Y = yN + (yN - yWide) * .9 * fx;                    // VCR edge enhancement → ringing

    // chroma: colour-under, ~40 lines → smeared 15–20 px horizontally, delayed to the right
    vec2 iq = vec2(0.); float ws = 0.;
    for (int k = -4; k <= 4; k++) {
      float fk = float(k);
      float w = exp(-fk * fk / 8.);
      iq += chroma(pic(s + vec2((fk * 2.4 - 3.5) * px * fx, 0.))) * w;
      ws += w;
    }
    iq /= ws;
    iq += (vec2(vn(s.x * 60. + line * 17.3 + t * 40.), vn(s.x * 55. + line * 9.1 - t * 37.)) - .5) * .06 * fx;
    iq *= mix(1., .86, fx);
    Y += (h12(tp + frame * vec2(.37, .71)) - .5) * .07 * fx;  // luma grain at tape resolution

    // dropouts: rare white streaks (uDrop 0: none, e.g. under the menu)
    float dz = h12(vec2(line, floor(t * 20.)));
    if (uDrop > 0. && dz > .9975 - band * .05) {
      float sx = h12(vec2(line + 3., floor(t * 20.)));
      Y += smoothstep(.02 + .1 * h12(vec2(line, 4.)), 0., abs(s.x - sx)) * .7 * uDrop;
    }
    col = yiq(Y, iq);
    // per-channel clip: red blows first (orange → yellow → white), lifted blacks
    col = mix(col, min(col * vec3(1.18, 1.09, 1.03), 1.), smoothstep(.5, .95, col) * fx);
    col = clamp(col, 0., 1.) * (1. - .07 * fx) + vec3(.045, .035, .05) * fx;
  }

  float bn = h12(vec2(floor(gl_FragCoord.x / (cell * 3.)), line + frame));
  col = mix(col, vec3(bn), band * .55 * step(.55, bn));
  col = mix(col, vec3(bn * .9), scan * .8);
  col = mix(col, col * .55 + bn * .3, hs * .8);

  // no signal → snow, horizontally streaky
  float snow = mix(h12(tp + vec2(frame * 13.1, frame * 7.7)), h12(vec2(tp.y, frame)), .35);
  col = mix(col, vec3(snow * .85), 1. - uSignal);
  col *= mix(1., seam, step(.0001, uRoll));

  // menu: picture seen through the blue OSD field
  float l = luma(col);
  vec3 tinted = uBlue + (vec3(.86, .9, 1.) - uBlue) * smoothstep(.06, .95, l) * .55;
  col = mix(col, tinted, uTint);

  // display layer: scanlines (bloom wins in highlights), backlight vignette
  float post = uPost * max(fx, .35);
  float sl = .5 + .5 * cos(gl_FragCoord.y / cell * 6.2831853);
  col *= mix(1. - .16 * post * sl, 1., smoothstep(.6, 1., l));
  vec2 q = vUv - .5;
  col *= 1. - dot(q, q) * .5 * post;
  gl_FragColor = vec4(clamp(col, 0., 1.), 1.);
}`;

export class VHS {
  constructor(canvas, video, blue) {
    this.video = video;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const tex = new THREE.VideoTexture(video);
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    this.u = {
      uTex: { value: tex }, uRes: { value: new THREE.Vector2(1, 1) }, uRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      uTime: { value: 0 }, uFx: { value: 0.45 }, uTrack: { value: 0.08 }, uSignal: { value: 1 }, uRoll: { value: 0 },
      uMode: { value: 0 }, uDir: { value: 1 }, uTint: { value: 1 }, uHas: { value: 0 }, uPost: { value: 1 }, uDrop: { value: 1 },
      uBlue: { value: new THREE.Vector3() },
    };
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vert, fragmentShader: frag, depthTest: false })));
    this.setBlue(blue);
    this.fit = 'cover';
    this.hasVideo = false;
    this.running = false;
    this.base = { fx: 0.45, track: 0.08 };
    this.gen = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = this.renderer.domElement.clientWidth || window.innerWidth;
    const h = this.renderer.domElement.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.renderer.getDrawingBufferSize(this.u.uRes.value);
    this.updateRect();
  }

  updateRect() {
    const v = this.video;
    const pa = v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : 4 / 3;
    const sa = this.u.uRes.value.x / this.u.uRes.value.y;
    let w = 1, h = 1;
    const wider = sa > pa;
    if ((this.fit === 'contain') === wider) w = pa / sa; else h = sa / pa;
    this.u.uRect.value.set((1 - w) / 2, (1 - h) / 2, w, h);
  }

  setFit(fit) { this.fit = fit; this.updateRect(); }
  setVideo(on) { this.hasVideo = on; }
  // level: {fx, track} from the FX switch
  setLevel({ fx, track }) { this.base = { fx, track }; this.u.uFx.value = fx; this.u.uTrack.value = track; }
  set(k, v) { this.u[k].value = v; }
  // the OSD field colour (blue; pink in night vision)
  setBlue(css) {
    const c = new THREE.Color(css);
    c.convertLinearToSRGB(); // keep raw sRGB numbers: this shader writes display values directly
    this.u.uBlue.value.set(c.r, c.g, c.b);
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = (now) => {
      if (!this.running) return;
      requestAnimationFrame(loop);
      this.u.uTime.value = now / 1000;
      const ready = this.hasVideo && this.video.readyState >= 2;
      this.u.uHas.value = ready ? 1 : 0;
      if (ready && this._vw !== this.video.videoWidth) { this._vw = this.video.videoWidth; this.updateRect(); }
      this.renderer.render(this.scene, this.cam);
    };
    requestAnimationFrame(loop);
  }
  stop() { this.running = false; }

  // channel-change blip: brief loss of signal + tracking burst
  glitch(ms = 180, depth = 0.65) {
    const g = ++this.gen;
    const { uSignal, uTrack } = this.u;
    return tween(ms, (p) => {
      const k = Math.sin(p * Math.PI);
      uSignal.value = 1 - depth * k;
      uTrack.value = lerp(this.base.track, 1, k);
    }, ease.linear, () => g === this.gen);
  }

  // tape load: snow → V-roll → tracking band slides off → lock
  async lock(reduced) {
    const g = ++this.gen;
    const alive = () => g === this.gen;
    const { uSignal, uRoll, uTrack } = this.u;
    if (reduced) { uSignal.value = 1; uRoll.value = 0; uTrack.value = this.base.track; return true; }
    uSignal.value = 0;
    await tween(300, () => {}, ease.linear, alive);
    const ok = await tween(1500, (e, p) => {
      uSignal.value = Math.min(1, p * 3);
      uRoll.value = p < 0.75 ? (1 - p / 0.75) ** 2 * 1.6 % 1 : 0;   // rolls ~1.5 frames, settles
      uTrack.value = lerp(1, this.base.track, ease.outCubic(p));
    }, ease.linear, alive);
    if (ok) { uSignal.value = 1; uRoll.value = 0; uTrack.value = this.base.track; }
    return ok;
  }

  // reset transient state (used before cuts so nothing is mid-glitch)
  settle() {
    this.gen++;
    this.u.uSignal.value = 1;
    this.u.uRoll.value = 0;
    this.u.uTrack.value = this.base.track;
  }
}
