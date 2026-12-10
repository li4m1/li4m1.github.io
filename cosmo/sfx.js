// Every sound is synthesized with WebAudio — no audio files, nothing to license.
let ctx = null;
let master = null;
let noiseBuf = null;
let muted = false;
try { muted = localStorage.getItem('mm8.muted') === '1'; } catch {}

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 1;
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('mm8.muted', m ? '1' : '0'); } catch {}
  if (master) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.015);
}

const now = () => ctx.currentTime;

function noise({ dur = 0.1, type = 'bandpass', freq = 2000, to = 0, q = 1, gain = 0.3, at = 0, attack = 0.002 }) {
  if (!ctx) return;
  const t0 = now() + at;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t0);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t0 + attack + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t0, Math.random() * 1.5);
  src.stop(t0 + attack + dur + 0.05);
}

function tone({ freq = 1000, dur = 0.05, type = 'square', gain = 0.04, at = 0, to = 0 }) {
  if (!ctx) return;
  const t0 = now() + at;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.003);
  g.gain.setValueAtTime(gain, t0 + Math.max(0.004, dur - 0.01));
  g.gain.linearRampToValueAtTime(0, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

// motor: two detuned saws through a low-pass, pitch spins up then settles
function motor(dur, f, gain = 0.05) {
  if (!ctx) return;
  const t0 = now();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 520;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.15);
  g.gain.setValueAtTime(gain, t0 + dur - 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  for (const mul of [1, 2.013]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * mul * 0.45, t0);
    o.frequency.exponentialRampToValueAtTime(f * mul, t0 + 0.35);
    o.frequency.exponentialRampToValueAtTime(f * mul * 0.82, t0 + dur);
    o.connect(lp);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }
  lp.connect(g).connect(master);
  noise({ dur: dur - 0.1, freq: 900, q: 3, gain: 0.015, attack: 0.1 });
}

let scanNodes = null;

export const sfx = {
  click() {
    noise({ dur: 0.025, freq: 3800, q: 1.5, gain: 0.35 });
    noise({ dur: 0.09, type: 'lowpass', freq: 220, gain: 0.6, at: 0.004 });
    noise({ dur: 0.02, freq: 2400, q: 2, gain: 0.18, at: 0.07 });
  },
  tick() { tone({ freq: 1650, dur: 0.022, gain: 0.03 }); },
  confirm() {
    tone({ freq: 1320, dur: 0.05, gain: 0.035 });
    tone({ freq: 1980, dur: 0.07, gain: 0.035, at: 0.06 });
  },
  // the camcorder "beep-beep"
  beep2() {
    tone({ freq: 2350, dur: 0.08, gain: 0.025 });
    tone({ freq: 2350, dur: 0.08, gain: 0.025, at: 0.15 });
  },
  hinge() {
    noise({ dur: 0.3, freq: 700, to: 2600, q: 7, gain: 0.04, attack: 0.05 });
    noise({ dur: 0.03, freq: 3000, q: 2, gain: 0.22, at: 0.36 });
    noise({ dur: 0.07, type: 'lowpass', freq: 300, gain: 0.3, at: 0.36 });
  },
  whir(dur = 1.2, f = 70) { motor(dur, f); },
  clunk() {
    noise({ dur: 0.16, type: 'lowpass', freq: 170, gain: 0.85 });
    noise({ dur: 0.03, freq: 1800, q: 1, gain: 0.25 });
    noise({ dur: 0.05, freq: 900, q: 3, gain: 0.12, at: 0.09 });
  },
  static(dur = 0.3, gain = 0.14) { noise({ dur, freq: 3500, q: 0.4, gain, attack: 0.005 }); },
  whoosh(dur = 1) { noise({ dur: dur * 0.25, freq: 250, to: 2600, q: 0.8, gain: 0.08, attack: dur * 0.75 }); },
  // continuous FF/REW transport whine
  scan(on) {
    if (!ctx) return;
    if (scanNodes) {
      const { g, o } = scanNodes;
      g.gain.setTargetAtTime(0, now(), 0.04);
      o.stop(now() + 0.2);
      scanNodes = null;
    }
    if (!on) return;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 190;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(0.035, now(), 0.05);
    o.connect(lp).connect(g).connect(master);
    o.start();
    scanNodes = { g, o };
  },
};

// The tape's own audio, routed through a VHS chain: wow + flutter (modulated delay),
// band-limit, hiss. Bypassed in CLEAN.
let tapeChain = null;
export function tapeAudio(video) {
  if (!ctx) return null;
  if (tapeChain) return tapeChain;
  let src;
  try { src = ctx.createMediaElementSource(video); } catch { return null; }
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const delay = ctx.createDelay(0.1);
  delay.delayTime.value = 0.012;
  const wow = ctx.createOscillator();
  wow.frequency.value = 0.6;
  const wowG = ctx.createGain();
  wowG.gain.value = 0.0011;
  const flut = ctx.createOscillator();
  flut.frequency.value = 7.3;
  const flutG = ctx.createGain();
  flutG.gain.value = 0.00009;
  wow.connect(wowG).connect(delay.delayTime);
  flut.connect(flutG).connect(delay.delayTime);
  wow.start();
  flut.start();
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 70;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 9000;
  const hissSrc = ctx.createBufferSource();
  hissSrc.buffer = noiseBuf;
  hissSrc.loop = true;
  const hissF = ctx.createBiquadFilter();
  hissF.type = 'highpass';
  hissF.frequency.value = 3500;
  const hiss = ctx.createGain();
  hiss.gain.value = 0;
  const vol = ctx.createGain(); // the film's volume (the player's slider); master stays the site-wide mute
  vol.connect(master);
  hissSrc.connect(hissF).connect(hiss).connect(vol);
  hissSrc.start();
  src.connect(dry).connect(vol);
  src.connect(delay).connect(hp).connect(lp).connect(wet).connect(vol);

  let hissAmt = 0;
  let running = false;
  tapeChain = {
    // level: 0 clean, 1 light, 2 heavy
    setFx(level) {
      const t = now();
      dry.gain.setTargetAtTime(level ? 0 : 1, t, 0.03);
      wet.gain.setTargetAtTime(level ? 1 : 0, t, 0.03);
      lp.frequency.setTargetAtTime(level === 2 ? 5200 : 9000, t, 0.03);
      wowG.gain.setTargetAtTime(level === 2 ? 0.0022 : 0.0011, t, 0.03);
      hissAmt = level === 2 ? 0.02 : level === 1 ? 0.007 : 0;
      hiss.gain.setTargetAtTime(running ? hissAmt : 0, t, 0.05);
    },
    setVolume(v) { vol.gain.setTargetAtTime(v, now(), 0.02); },
    setRunning(on) {
      running = on;
      hiss.gain.setTargetAtTime(on ? hissAmt : 0, now(), 0.05);
    },
  };
  return tapeChain;
}
