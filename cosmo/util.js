// Tiny animation helpers shared by every module (no GSAP: the whole site is ~5 tweens).
export const ease = {
  linear: (t) => t,
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - (1 - t) ** 3,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2,
};

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Resolves true when finished, false when `alive()` turned false mid-flight (skip/abort).
export function tween(ms, fn, e = ease.inOutCubic, alive = () => true) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const step = (now) => {
      if (!alive()) return resolve(false);
      const p = Math.min(1, (now - t0) / ms);
      fn(e(p), p);
      if (p < 1) requestAnimationFrame(step);
      else resolve(true);
    };
    requestAnimationFrame(step);
  });
}

export const fmtCounter = (s) => {
  s = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
