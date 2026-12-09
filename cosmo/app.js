// State machine:
// loading → vf (the intro film through the viewfinder) → deck (camcorder, menu on its LCD)
//   ⇄ moving ⇄ zoom (camera moved in: the film / pictures big; click the screen to move back out).
// The #screen DOM is always pinned onto the 3D LCD, so a film keeps playing through every move.
import { TAPES, SECTIONS, PICTURES, CREATOR } from './tapes.js';
import { sfx, initAudio, setMuted, isMuted, tapeAudio } from './sfx.js';
import { tween, ease, wait, clamp, fmtCounter } from './util.js';

const BLUE = '#0a44e4';
const PINK = '#d63a8f'; // the OSD field in night vision
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ICON = (n) => `<svg class="ic ic-${n}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const secOf = (t) => SECTIONS.find((s) => s.id === t.section) || {};

const app = $('#app');
const screenEl = $('#screen');
const video = $('#tape');
const vfVideo = $('#vf-video');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(hover: none)').matches;
if (touch) document.documentElement.classList.add('touch');

const store = {
  get(k, d) { try { const v = localStorage.getItem('mm8.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mm8.' + k, JSON.stringify(v)); } catch {} },
};

const FX = [
  { name: 'LIGHT', fx: 0.45, track: 0.08, audio: 1 },
  { name: 'HEAVY', fx: 1, track: 0.3, audio: 2 },
  { name: 'CLEAN', fx: 0, track: 0, audio: 0 },
];
let fxIdx = Number(store.get('fx', 0)) % FX.length || 0;

let cam = null;
let vhs = null;
let tapeAud = null;
let state = 'loading';
let page = null;
let gestured = false;

const setState = (s) => { state = s; app.dataset.state = s; };

// ---------------- small UI helpers ----------------
for (const bar of $$('.ldr-bar')) bar.innerHTML = '<i></i>'.repeat(12);
const setBar = (el, p) => $$('i', el).forEach((i, k) => i.classList.toggle('on', k < Math.round(p * 12)));
const osdMode = (icon, text) => { $('#o-mode').innerHTML = (icon ? ICON(icon) : '') + `<span>${esc(text)}</span>`; };
const fmtShort = (s) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const setHash = (h) => history.replaceState(null, '', h ? '#/' + h : location.pathname + location.search);

const contactLinks = () => [
  ...(CREATOR.email ? [{ label: 'MAIL', value: CREATOR.email.toUpperCase(), href: 'mailto:' + CREATOR.email }] : []),
  ...CREATOR.contact,
];
const extAttr = (href) => (href.startsWith('http') ? ' target="_blank" rel="noopener"' : '');

function fillCreator() {
  for (const el of $$('[data-legal-text]')) {
    el.replaceChildren(...CREATOR.legal[el.dataset.legalText].map((l) => Object.assign(document.createElement('p'), { textContent: l })));
  }
  // real legal pages of the host site replace the built-in placeholder panel
  if (CREATOR.legalLinks) {
    for (const b of $$('[data-legal]')) {
      b.replaceWith(Object.assign(document.createElement('a'), { className: b.className, href: CREATOR.legalLinks[b.dataset.legal], textContent: b.textContent }));
    }
  }
  $('.about-cta').innerHTML = contactLinks().map((c) => `<a href="${esc(c.href)}"${extAttr(c.href)}>${esc(c.value)}</a>`).join(' · ');
}

function clock() {
  const d = new Date();
  $('#o-date').textContent = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).replace(',', '').toUpperCase();
  $('#o-time').textContent = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' }).toUpperCase();
}

// first interaction anywhere unlocks audio (browsers require a gesture)
function gesture() {
  initAudio();
  if (gestured) return;
  gestured = true;
  tapeAud = tapeAudio(video);
  tapeAud?.setFx(FX[fxIdx].audio);
}

function syncMute() {
  const m = isMuted();
  const b = $('#mute');
  b.textContent = m ? 'SOUND OFF' : 'SOUND ON';
  b.setAttribute('aria-pressed', String(m));
  b.setAttribute('aria-label', m ? 'Sound is off. Turn sound on' : 'Sound is on. Turn sound off');
  if (!tapeAud) video.muted = m || mode !== 'play';
}
function toggleMute() { gesture(); setMuted(!isMuted()); syncMute(); sfx.tick(); }

function applyFx() {
  const f = FX[fxIdx];
  vhs?.setLevel({ fx: f.fx, track: reduced ? 0 : f.track });
  tapeAud?.setFx(f.audio);
  $('#fx-label').textContent = f.name;
}
// night vision: the UI only (yellow → green, text + the blue field → pink); the films keep their own colours
let nv = !!store.get('nv', false);
function applyNV() {
  app.classList.toggle('nv', nv);
  vhs?.setBlue(nv ? PINK : BLUE);
  const b = $('#nv');
  b.textContent = nv ? 'NIGHT VISION ON' : 'NIGHT VISION OFF';
  b.setAttribute('aria-pressed', String(nv));
}
function toggleNV() { gesture(); nv = !nv; store.set('nv', nv); applyNV(); sfx.tick(); vhs?.glitch(160, 0.6); }
function cycleFx() { fxIdx = (fxIdx + 1) % FX.length; store.set('fx', fxIdx); applyFx(); vhs?.glitch(140, 0.5); }

// ---------------- OSD lists ----------------
// ▲▼ + OK, hover selects, click confirms.
function listCtl(ul, { onSelect, onActivate } = {}) {
  const items = () => $$('.osd-item', ul);
  let sel = 0;
  function select(i, { focus = true, silent = false, force = false } = {}) {
    const list = items();
    if (!list.length) return;
    i = (i + list.length) % list.length;
    if (i === sel && list[i].classList.contains('selected') && !force) return;
    list.forEach((b, k) => { b.classList.toggle('selected', k === i); b.setAttribute('aria-current', String(k === i)); });
    sel = i;
    if (focus) list[i].focus({ preventScroll: true });
    if (!silent) sfx.tick();
    onSelect?.(list[i], i);
  }
  // mousemove, not mouseover: a resting cursor must not steal the selection when the list redraws
  ul.addEventListener('mousemove', (e) => {
    const b = e.target.closest('.osd-item');
    if (b && !touch) select(items().indexOf(b));
  });
  ul.addEventListener('click', (e) => {
    const b = e.target.closest('.osd-item');
    if (!b) return;
    select(items().indexOf(b), { silent: true });
    onActivate?.(b, items().indexOf(b), e);
  });
  return {
    select,
    move: (d) => select(sel + d),
    activate: () => items()[sel]?.click(),
    get sel() { return sel; },
  };
}

// ---------------- the LCD: the DOM screen pinned onto the 3D panel ----------------
// projective map of the w×h element onto the screen quad (Heckbert's square-to-quad), as CSS matrix3d
function quadMatrix(w, h, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3;
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${x0},${y0},0,1)`;
}
let lcdW = 0, lcdH = 0;
// every frame: follow the panel. relayout (at rest only): lay the element out at its on-screen size so text
// rasterises crisp; during a move it just scales, so nothing re-flows and the canvas isn't cleared mid-flight.
// The element takes the screen opening's own shape (16:9; zoomed in, the window's).
function pinLCD(relayout = false) {
  if (!cam) return;
  const q = cam.screenQuad();
  const side = (a, b) => Math.hypot(q[b][0] - q[a][0], q[b][1] - q[a][1]);
  const qw = (side(0, 1) + side(3, 2)) / 2, qh = (side(0, 3) + side(1, 2)) / 2;
  const w = relayout || !lcdW ? Math.max(160, Math.round(qw)) : lcdW;
  if (w !== lcdW) { // re-sizing the canvas clears it, so only when the size really changed
    lcdW = w;
    lcdH = Math.round(w * qh / qw);
    screenEl.style.width = lcdW + 'px';
    screenEl.style.height = lcdH + 'px';
    vhs?.resize();
  }
  screenEl.style.transform = quadMatrix(lcdW, lcdH, q);
}
function layoutDeck() {
  if (cam) cam.inset.bottom = Math.max(44, innerHeight * 0.07); // the legal line + sound chip live down there
}
window.addEventListener('resize', () => { layoutDeck(); cam?.resize(); if (state !== 'vf' && state !== 'loading') pinLCD(true); });

// ---------------- the menu (camcorder MENU page: icon column = sections, list = their films) ----------------
let secIdx = 0;
let items = [];
const panel = $('#page-menu .m-panel');
const setCol = (c) => { panel.dataset.col = c; };

function renderIcons() {
  $('#m-icons').innerHTML = SECTIONS.map((s) => `<li><button type="button" class="osd-item m-ic" aria-label="${esc(s.label)}">`
    + `${ICON(s.icon)}</button></li>`).join('');
}
function sectionItems(s) {
  if (s.id === 'pictures') return [{ kind: 'pics', label: 'MEMORY PLAY', val: `${PICTURES.length} PIC` }];
  if (s.id === 'etc') {
    const legal = ['impressum', 'datenschutz'].map((k) => (CREATOR.legalLinks
      ? { kind: 'link', label: k.toUpperCase(), href: CREATOR.legalLinks[k] }
      : { kind: 'legal', label: k.toUpperCase() }));
    return [{ kind: 'about', label: 'ABOUT' }, ...contactLinks().map((c) => ({ kind: 'link', label: c.label, val: c.value, href: c.href })), ...legal];
  }
  // like a file browser: one folder per client (in film order), its films beneath it when open, loose films after
  const tapes = TAPES.filter((t) => t.section === s.id);
  const tapeItem = (t, sub = false) => ({ kind: 'tape', tape: t, sub, label: t.title, val: `${t.year}  ${fmtShort(t.dur)}` });
  const clients = [...new Set(tapes.map((t) => t.client).filter(Boolean))];
  return [
    ...clients.flatMap((c) => {
      const films = tapes.filter((t) => t.client === c);
      return [{ kind: 'folder', client: c, label: c, val: `${films.length}x TAPE${films.length > 1 ? 'S' : ''}` },
        ...(c === openFolder ? films.map((t) => tapeItem(t, true)) : [])];
    }),
    ...tapes.filter((t) => !t.client).map((t) => tapeItem(t)),
  ];
}
let openFolder = null; // one client folder open at a time, so the list stays inside the panel
function renderItems() {
  const s = SECTIONS[secIdx];
  $('#m-title').textContent = s.label;
  items = [...sectionItems(s), { kind: 'ret', label: 'RETURN' }];
  $('#m-items').innerHTML = items.map((it) => {
    const now = it.tape && it.tape === current && live() ? ICON('play') : '';
    const open = it.kind === 'folder' && it.client === openFolder;
    const icon = it.kind === 'ret' ? ICON('ret') : it.kind === 'folder' ? ICON(open ? 'folder-open' : 'folder') : it.sub ? ICON('dot') : '';
    const inner = `<span class="lbl">${icon}${now}${esc(it.label)}</span>${it.val ? `<span class="val">${esc(it.val)}</span>` : ''}`;
    return it.href
      ? `<li><a class="osd-item" href="${esc(it.href)}"${extAttr(it.href)}>${inner}</a></li>`
      : `<li><button type="button" class="osd-item${it.sub ? ' sub' : ''}"${it.kind === 'folder' ? ` aria-expanded="${open}"` : ''}>${inner}</button></li>`;
  }).join('');
}
function toggleFolder(client) {
  openFolder = openFolder === client ? null : client;
  renderItems();
  itemsCtl.select(items.findIndex((it) => it.kind === 'folder' && it.client === client), { silent: true, force: true });
}

const icons = listCtl($('#m-icons'), {
  onSelect: (b, i) => {
    if (i === secIdx) return;
    secIdx = i;
    openFolder = null;
    renderItems();
    itemsCtl.select(0, { focus: false, silent: true, force: true });
  },
  onActivate: () => { setCol('items'); itemsCtl.select(itemsCtl.sel, { silent: true, force: true }); },
});
const itemsCtl = listCtl($('#m-items'), {
  onSelect: (b, i) => preview(items[i]),
  onActivate: (b, i) => {
    const it = items[i];
    if (!it) return;
    if (it.kind === 'tape') { sfx.confirm(); play(it.tape); }
    else if (it.kind === 'folder') { sfx.tick(); toggleFolder(it.client); }
    else if (it.kind === 'pics') { sfx.confirm(); openPictures(); }
    else if (it.kind === 'about') { sfx.confirm(); setPage('about'); }
    else if (it.kind === 'ret') { sfx.tick(); setCol('icons'); icons.select(secIdx, { silent: true, force: true }); }
    else if (it.kind === 'legal') openLegal();
    else sfx.confirm(); // links follow their href
  },
});
$('#m-icons').addEventListener('mousemove', () => setCol('icons'));
$('#m-items').addEventListener('mousemove', () => setCol('items'));

// the LCD's background on the menu pages: the film that's running or previewing, else blue
function lcdBackground(tint) {
  const on = live() || !video.paused;
  vhs?.setVideo(on);
  vhs?.set('uTint', on ? tint : 1);
}

// the highlighted film plays behind the menu (muted loop). The film already running just keeps running;
// highlighting another one replaces it.
let previewTok = 0;
let previewTimer = 0;
let holdPreview = false; // while the menu types itself in, the picture waits
function stopPreview() { previewTok++; clearTimeout(previewTimer); }
function preview(entry) {
  if (holdPreview || entry?.kind !== 'tape') return;
  const t = entry.tape;
  if ((t === current && live()) || (!live() && !video.paused && video.dataset.src === t.src)) return;
  stopPreview();
  const tok = previewTok;
  previewTimer = setTimeout(async () => { // a beat, so arrowing through the list doesn't thrash the decoder
    if (live()) { stopPlayback(); $('#m-items .ic-play')?.remove(); $('#page-menu .m-stby').textContent = 'STBY'; }
    current = null;
    const ok = await loadVideo(t.src);
    if (!ok || tok !== previewTok || page !== 'menu') return;
    video.muted = true;
    video.loop = true;
    video.playbackRate = 1;
    video.currentTime = t.dur * 0.3;
    await video.play().catch(() => {});
    if (tok !== previewTok || page !== 'menu') return;
    vhs?.setFit('contain');
    vhs?.setVideo(true);
    vhs?.set('uTint', 0);
    vhs?.glitch(220, 0.8);
  }, 160);
}

async function enterMenu(typeIn) {
  setHash('menu');
  lcdBackground(0);
  $('#page-menu .m-stby').textContent = live() ? 'PLAY' : 'STBY';
  renderItems();
  holdPreview = typeIn && !reduced;
  icons.select(secIdx, { focus: false, silent: true, force: true });
  const cur = items.findIndex((it) => it.tape && it.tape === current); // back out of a film: its row stays highlighted
  itemsCtl.select(cur >= 0 ? cur : Math.min(itemsCtl.sel, items.length - 1), { focus: !touch && !typeIn, silent: true, force: true });
  if (!holdPreview) return;
  // the menu writes itself in, line by line
  const els = [$('#m-title'), ...$$('#m-icons li'), ...$$('#m-items li'), $('#page-menu .m-end'), $('#page-menu .m-stby')];
  els.forEach((el) => { el.style.visibility = 'hidden'; });
  for (const el of els) { el.style.visibility = ''; sfx.tick(); await wait(40); }
  holdPreview = false;
  if (page !== 'menu') return;
  if (state === 'deck' && !touch) $('#m-items .osd-item')[itemsCtl.sel]?.focus({ preventScroll: true });
  preview(items[itemsCtl.sel]);
}

// ---------------- video loading ----------------
function loadVideo(src) {
  if (video.dataset.src === src && video.readyState >= 2) return Promise.resolve(true);
  return new Promise((resolve) => {
    let to = 0;
    const done = (ok) => {
      video.removeEventListener('loadeddata', onOk);
      video.removeEventListener('error', onErr);
      clearTimeout(to);
      resolve(ok);
    };
    const onOk = () => done(true);
    const onErr = () => done(false);
    to = setTimeout(() => done(false), 10000);
    video.addEventListener('loadeddata', onOk);
    video.addEventListener('error', onErr);
    if (video.dataset.src !== src) { video.dataset.src = src; video.src = src; video.load(); }
  });
}

// ---------------- the camera move ----------------
let zoomTok = 0;
async function zoom(on) {
  const tok = ++zoomTok;
  setState('moving');
  if (cam && !reduced) {
    if (!(await cam.zoom(on ? 1 : 0)) || tok !== zoomTok) return;
  } else {
    cam?.jumpToDeck(on);
    screenEl.classList.toggle('zoom', on);
  }
  setState(on ? 'zoom' : 'deck');
  pinLCD(true);
  if (on) poke();
}
// pick a film: it starts on the LCD while the camera moves in. The one already running just moves back in.
function play(tape, { link = false } = {}) {
  if (tape.client) openFolder = tape.client; // so its folder is open when you come back out
  if (tape === current && live()) setPage('play', { resume: true });
  else setPage('play', { tape, link });
  zoom(true);
}
// click the screen: back out, the film keeps playing under the menu
function toMenu() {
  if (state !== 'zoom') return;
  sfx.tick();
  setPage('menu');
  zoom(false);
}

// ---------------- play ----------------
let playTok = 0;
let mode = 'stop';
let rewTimer = 0;
let superTimer = 0;
let idleTimer = 0;
let counterOverride = null;
let current = null;
const transport = $('#page-play .transport');
const transportModes = ['play', 'still', 'ff', 'rew'];
const live = () => transportModes.includes(mode);

async function playTape(tape, { link = false } = {}) {
  stopPlayback();
  const tok = playTok;
  const alive = () => tok === playTok;
  current = tape;
  setHash('tape/' + tape.id);
  mode = 'load';
  video.loop = false;
  video.muted = true;
  vhs?.settle();
  vhs?.setVideo(false);
  vhs?.set('uTint', 1);
  vhs?.set('uMode', 0);
  vhs?.setFit('contain');
  osdMode('tape', 'LOADING');
  $('#o-count').textContent = '0:00:00';
  const lb = $('#page-play .loadbox');
  lb.hidden = false;
  $('#page-play .supertitle').hidden = true;
  transport.hidden = true;
  const ready = loadVideo(tape.src);
  const bar = $('.ldr-bar', lb);
  setBar(bar, 0);
  sfx.whir(0.9, 70);
  if (!reduced) for (let k = 1; k <= 12; k++) { await wait(60); if (!alive()) return; setBar(bar, k / 12); }
  const ok = await ready;
  if (!alive()) return;
  if (!ok) { lb.hidden = true; mode = 'stop'; osdMode('stop', 'TAPE ERROR'); return; }
  video.currentTime = 0;
  if (link && !gestured) {
    // deep link: sound needs one tap, so the deck waits like a loaded VCR
    lb.hidden = true;
    osdMode('pause', 'READY');
    const pp = $('#press-play');
    pp.innerHTML = `${ICON('play')} PRESS PLAY<br><small>${esc(tape.title)}</small>`;
    pp.hidden = false;
    pp.focus();
    await new Promise((r) => pp.addEventListener('click', r, { once: true }));
    gesture();
    pp.hidden = true;
    if (!alive()) return;
  }
  lb.hidden = true;
  sfx.clunk();
  vhs?.set('uTint', 0);
  vhs?.setVideo(true);
  sfx.static(reduced ? 0.1 : 0.45, 0.1);
  video.muted = !tapeAud && isMuted();
  try { await video.play(); } catch { video.muted = true; await video.play().catch(() => {}); }
  if (!alive()) return;
  setMode('play');
  vhs?.lock(reduced);
  transport.hidden = false;
  if (page === 'play') showSuper(tape);
}
function resumePlay() {
  setHash('tape/' + current.id);
  lcdBackground(0);
  transport.hidden = false;
  setMode(mode);
}

function setMode(m) {
  clearInterval(rewTimer);
  rewTimer = 0;
  sfx.scan(false);
  mode = m;
  const label = { play: ['play', 'PLAY'], still: ['pause', 'STILL'], ff: ['ff', 'FF'], rew: ['rew', 'REW'] }[m];
  osdMode(...label);
  if (m === 'play') {
    video.playbackRate = 1;
    video.muted = !tapeAud && isMuted();
    video.play().catch(() => {});
    vhs?.set('uMode', 0);
  } else if (m === 'still') {
    video.pause();
    vhs?.set('uMode', 1);
  } else if (m === 'ff') {
    video.playbackRate = 6;
    video.muted = true;
    video.play().catch(() => {});
    vhs?.set('uMode', 2);
    vhs?.set('uDir', 1);
    sfx.scan(true);
  } else if (m === 'rew') {
    video.pause();
    video.muted = true;
    vhs?.set('uMode', 2);
    vhs?.set('uDir', -1);
    sfx.scan(true);
    rewTimer = setInterval(() => {
      const t = video.currentTime - 0.4;
      if (t <= 0) { video.currentTime = 0; setMode('play'); } else video.currentTime = t;
    }, 66);
  }
  tapeAud?.setRunning(m === 'play');
  const playBtn = $('.tbtn[data-act="play"]');
  playBtn.innerHTML = m === 'play' ? `${ICON('pause')}<span>STILL</span>` : `${ICON('play')}<span>PLAY</span>`;
  for (const b of $$('.tbtn[data-act]', transport)) b.classList.toggle('on', b.dataset.act === m);
  poke();
}

function act(a) {
  if (a === 'fx') { sfx.tick(); return cycleFx(); }
  if (a === 'menu') return toMenu();
  if (a === 'stop') return stopAll();
  if (!live()) return;
  sfx.tick();
  if (a === 'play') setMode(mode === 'play' ? 'still' : 'play');
  if (a === 'ff') setMode(mode === 'ff' ? 'play' : 'ff');
  if (a === 'rew') setMode(mode === 'rew' ? 'play' : 'rew');
}

function stopPlayback() {
  playTok++;
  clearInterval(rewTimer);
  rewTimer = 0;
  sfx.scan(false);
  clearTimeout(superTimer);
  clearTimeout(idleTimer);
  video.pause();
  video.playbackRate = 1;
  tapeAud?.setRunning(false);
  vhs?.set('uMode', 0);
  counterOverride = null;
  screenEl.classList.remove('idle');
  $('#press-play').hidden = true;
  mode = 'stop';
}
// STOP: the film ends, back out to a blue menu
function stopAll() {
  stopPlayback();
  current = null;
  sfx.clunk();
  vhs?.setVideo(false);
  vhs?.set('uTint', 1);
  if (state === 'zoom') { setPage('menu'); zoom(false); } else if (page === 'menu') enterMenu(false);
}

// end of tape: the deck rewinds itself, counter racing back to zero, then stops
async function rewindToStop() {
  const tok = ++playTok;
  clearInterval(rewTimer);
  mode = 'rewind';
  osdMode('rew', 'REWIND');
  vhs?.set('uMode', 2);
  vhs?.set('uDir', -1);
  sfx.scan(true);
  tapeAud?.setRunning(false);
  const d = video.duration || current?.dur || 0;
  let last = 0;
  await tween(reduced ? 200 : 1500, (k) => {
    counterOverride = d * (1 - k);
    const now = performance.now();
    if (now - last > 90) { last = now; video.currentTime = counterOverride; }
  }, ease.inOutCubic, () => tok === playTok);
  if (tok !== playTok) return;
  await wait(250);
  if (tok === playTok) stopAll();
}
video.addEventListener('ended', () => { if (mode === 'play' || mode === 'ff') rewindToStop(); });

function showSuper(t) {
  const st = $('#page-play .supertitle');
  $('.st-title', st).textContent = t.title;
  $('.st-meta', st).textContent = `${secOf(t).label} · ${t.year}`;
  $('.st-role', st).textContent = t.role || '';
  $('.st-note', st).textContent = t.note || '';
  st.hidden = false;
  st.classList.remove('flash');
  void st.offsetWidth;
  st.classList.add('flash');
  clearTimeout(superTimer);
  superTimer = setTimeout(() => { st.hidden = true; }, 4200);
}

// the OSD hides while playing, comes back on any touch of the controls
function poke() {
  screenEl.classList.remove('idle');
  clearTimeout(idleTimer);
  if (page === 'play' && mode === 'play') idleTimer = setTimeout(() => screenEl.classList.add('idle'), 2800);
}

// counter + scrub bar
const track = $('#page-play .track');
const fill = $('.fill', track);
const marker = $('.marker', track);
let lastCount = '';
let lastPct = -1;
function uiLoop() {
  requestAnimationFrame(uiLoop);
  if (page !== 'play' || mode === 'load' || mode === 'stop') return;
  const t = counterOverride ?? video.currentTime;
  const s = fmtCounter(t);
  if (s !== lastCount) { $('#o-count').textContent = s; lastCount = s; }
  const pct = Math.round(clamp(t / (video.duration || current?.dur || 1)) * 1000) / 10;
  if (pct !== lastPct) {
    lastPct = pct;
    fill.style.width = pct + '%';
    marker.style.left = pct + '%';
    track.setAttribute('aria-valuenow', String(Math.round(pct)));
  }
}

let scrubbing = false;
function seekFrom(e) {
  const r = track.getBoundingClientRect();
  video.currentTime = clamp((e.clientX - r.left) / r.width) * (video.duration || 0);
  vhs?.glitch(120, 0.4);
  poke();
}
track.addEventListener('pointerdown', (e) => {
  if (!live()) return;
  track.setPointerCapture(e.pointerId);
  scrubbing = true;
  seekFrom(e);
});
track.addEventListener('pointermove', (e) => { if (scrubbing) seekFrom(e); });
track.addEventListener('pointerup', () => { scrubbing = false; });
track.addEventListener('pointercancel', () => { scrubbing = false; });
track.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  e.stopPropagation();
  video.currentTime = clamp(video.currentTime + (e.key === 'ArrowRight' ? 5 : -5), 0, video.duration || 0);
  vhs?.glitch(120, 0.4);
});
transport.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b) act(b.dataset.act);
});

// ---------------- pictures (memory play: clean stills, no tape artefacts) ----------------
let picIdx = -1; // -1 = index view
function renderPics() {
  $('#pic-grid').innerHTML = PICTURES.map((p, i) => `<li><button type="button" class="pic-th" aria-label="Picture ${i + 1}: ${esc(p.caption)}">`
    + `<img src="${esc(p.src)}" alt="" loading="lazy"><span>${String(i + 1).padStart(3, '0')}</span></button></li>`).join('');
}
function showPic(i) {
  picIdx = i;
  $('#page-pictures').classList.toggle('viewing', i >= 0);
  $('#page-pictures .pic-view').hidden = i < 0;
  $('#page-pictures .pic-index').hidden = i >= 0;
  if (i < 0) { $('#pic-n').textContent = `${PICTURES.length} PIC`; return; }
  const p = PICTURES[i];
  $('#pic-img').src = p.src;
  $('#pic-img').alt = p.caption;
  $('#pic-cap').textContent = p.caption;
  $('#pic-n').textContent = `${i + 1}/${PICTURES.length}`;
}
function stepPic(d) {
  sfx.tick();
  if (picIdx < 0) return showPic(d > 0 ? 0 : PICTURES.length - 1);
  showPic((picIdx + d + PICTURES.length) % PICTURES.length);
}
// stills replace the film on the LCD, so the film stops
function openPictures() {
  stopPlayback();
  current = null;
  setPage('pictures');
  zoom(true);
}
function enterPictures() {
  setHash('pictures');
  vhs?.setVideo(false);
  vhs?.set('uTint', 1);
  showPic(-1);
  $('#pic-grid .pic-th')?.focus({ preventScroll: true });
}
$('#pic-grid').addEventListener('click', (e) => {
  const b = e.target.closest('.pic-th');
  if (!b) return;
  sfx.confirm();
  showPic($$('#pic-grid .pic-th').indexOf(b));
});
$('#page-pictures .pic-bar').addEventListener('click', (e) => {
  const a = e.target.closest('[data-pic]')?.dataset.pic;
  if (a === 'prev') stepPic(-1);
  else if (a === 'next') stepPic(1);
  else if (a === 'index') { sfx.tick(); showPic(-1); }
  else if (a === 'return') toMenu();
});

// ---------------- about / legal ----------------
let aboutTok = 0;
const aboutList = listCtl($('#page-about .osd-list'), { onActivate: () => setPage('menu') });
async function enterAbout() {
  const tok = ++aboutTok;
  setHash('about');
  lcdBackground(0.8);
  aboutList.select(0, { silent: true, force: true, focus: !touch });
  const box = $('.about-lines');
  box.replaceChildren();
  for (const line of CREATOR.about) {
    const p = document.createElement('p');
    box.append(p);
    if (reduced) { p.textContent = line; continue; }
    for (let i = 1; i <= line.length; i++) {
      if (tok !== aboutTok || page !== 'about') return;
      p.textContent = line.slice(0, i);
      if (i % 3 === 0) sfx.tick();
      await wait(14);
    }
    await wait(60);
  }
}

function openLegal() {
  const d = $('#legal');
  if (d.open) return;
  const back = document.activeElement;
  d.showModal();
  d.addEventListener('close', () => back?.focus?.({ preventScroll: true }), { once: true });
}

// ---------------- pages ----------------
function setPage(p, { tape, link = false, typeIn = false, resume = false } = {}) {
  if (p !== 'menu') stopPreview();
  page = p;
  screenEl.dataset.page = p;
  for (const el of $$('.page')) el.hidden = el.id !== 'page-' + p;
  screenEl.classList.remove('idle');
  screenEl.classList.toggle('playing', p === 'play');
  if (!typeIn && !resume) vhs?.glitch(160);
  if (p === 'menu') return enterMenu(typeIn);
  if (p === 'play') return resume ? resumePlay() : playTape(tape, { link });
  if (p === 'about') return enterAbout();
  if (p === 'pictures') return enterPictures();
}

// ---------------- the device ----------------
// ACT 1: through the viewfinder. Blue card with the camcorder OSD, the title types itself, then the intro film
// cuts in and loops under it, PRESS START/STOP
let vfTok = 0;
async function runViewfinder() {
  const tok = ++vfTok;
  const alive = () => tok === vfTok && state === 'vf';
  setState('vf');
  const scr = $('#vf .vf-scr');
  const boot = $('#vf .vf-boot');
  scr.className = 'vf-scr';
  vfVideo.src = CREATOR.intro; // loads while the blue card is up
  const goLive = () => { scr.classList.add('live'); vfVideo.play().catch(() => {}); };
  boot.replaceChildren(...CREATOR.boot.map(() => document.createElement('p')));
  const ps = [...boot.children];
  if (reduced) { CREATOR.boot.forEach((l, i) => { ps[i].textContent = l; }); scr.classList.add('on', 'stby', 'ready'); goLive(); return; }
  await wait(250);
  if (!alive()) return;
  scr.classList.add('on', 'stby');
  await wait(700);
  for (const [i, line] of CREATOR.boot.entries()) {
    for (let n = 1; n <= line.length; n++) {
      if (!alive()) return;
      ps[i].textContent = line.slice(0, n);
      await wait(55);
    }
  }
  await wait(1400);
  if (!alive()) return;
  goLive();
  await wait(600);
  if (alive()) scr.classList.add('ready');
}

// click: the camera starts moved in on the camcorder's LCD, right where the picture is, and pulls back; the picture
// rides the LCD the whole way, so the camcorder comes along with it. Then it dissolves into the LCD and the menu types in
let ride = null; // while leaving: keeps the picture on the moving LCD, run from cam.onFrame (same frame as the render)
async function exitViewfinder() {
  if (state !== 'vf') return;
  gesture();
  vfTok++;
  sfx.click();
  if (!cam || reduced) { vfVideo.pause(); return enterDeck({ typeIn: !reduced }); }
  setState('out');
  layoutDeck();
  cam.jumpToDeck(true);
  cam.start();
  screenEl.classList.add('lcd');
  screenEl.hidden = false;
  pinLCD(true);
  if (vhs) { vhs.resize(); vhs.start(); vhs.set('uPost', 1); vhs.setVideo(false); vhs.set('uTint', 1); }
  const scr = $('#vf .vf-scr');
  const from = scr.getBoundingClientRect(), r0 = parseFloat(getComputedStyle(scr).borderRadius) || 0;
  const t0 = performance.now();
  // the first 400 ms ease the viewfinder box onto the LCD's rectangle (square-on: corners 0 and 2), then it's locked
  ride = () => {
    const [[x0, y0], , [x2, y2]] = cam.screenQuad();
    const s = ease.inOutCubic(clamp((performance.now() - t0) / 400));
    const mix = (a, b) => a + (b - a) * s;
    Object.assign(scr.style, {
      left: mix(from.left, x0) + 'px', top: mix(from.top, y0) + 'px',
      width: mix(from.width, x2 - x0) + 'px', height: mix(from.height, y2 - y0) + 'px', borderRadius: mix(r0, 2) + 'px',
    });
    scr.style.setProperty('--feather', mix(0, 3) + '%');
  };
  ride();
  // the black lifts as the move starts, so the camcorder is there around the picture from the first frame
  const reveal = $('#vf').animate([{ backgroundColor: '#030202' }, { backgroundColor: 'rgba(3, 2, 2, 0)' }], { duration: 400, easing: 'ease-out', fill: 'forwards' });
  if (!(await cam.zoom(0)) || state !== 'out') return;
  const dissolve = scr.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, easing: 'ease-out', fill: 'forwards' });
  await dissolve.finished;
  if (state !== 'out') return;
  vfVideo.pause();
  enterDeck({ typeIn: true });
  ride = null;
  for (const a of [reveal, dissolve]) a.cancel(); // #vf is display:none now, so this is invisible
  scr.removeAttribute('style');
}

// ACT 2: home. The menu on the camcorder's LCD.
function enterDeck({ typeIn = false } = {}) {
  setState('deck');
  vfVideo.removeAttribute('src');
  layoutDeck();
  cam?.jumpToDeck();
  screenEl.classList.add('lcd');
  screenEl.classList.toggle('flat', !cam);
  screenEl.hidden = false;
  cam?.start();
  pinLCD(true);
  if (vhs) { vhs.resize(); vhs.start(); vhs.set('uPost', 1); }
  setPage('menu', { typeIn });
}

// ---------------- routing (shareable links: #/tape/03, #/pictures, #/about, #/menu/commercial) ----------------
function parseHash() {
  const [a, b] = location.hash.replace(/^#\/?/, '').split('/');
  if (a === 'tape') { const tape = TAPES.find((t) => t.id === b); if (tape) return { page: 'play', tape }; }
  if (a === 'pictures') return { page: 'pictures' };
  if (a === 'menu' || a === 'about') return { page: a, section: b };
  if (a === 'contact') return { page: 'menu', section: 'etc' };
  return null;
}
function route(r, link = false) {
  if (r.section) secIdx = Math.max(0, SECTIONS.findIndex((s) => s.id === r.section));
  if (state !== 'deck' && state !== 'zoom') { vfTok++; enterDeck(); }
  if (r.page === 'play') play(r.tape, { link });
  else if (r.page === 'pictures') openPictures();
  else { if (state === 'zoom') zoom(false); setPage(r.page); }
}
window.addEventListener('hashchange', () => { const r = parseHash(); if (r && state !== 'moving') route(r); });

// ---------------- input ----------------
window.addEventListener('pointerdown', gesture, { capture: true });
$('#vf').addEventListener('click', exitViewfinder);
$('#mute').addEventListener('click', toggleMute);
$('#nv').addEventListener('click', toggleNV);
for (const b of $$('[data-legal]')) b.addEventListener('click', openLegal);
screenEl.addEventListener('pointermove', poke);
screenEl.addEventListener('pointerdown', poke);
// moved in on a film: a click on the picture (not on a control) moves back out, the film keeps running
screenEl.addEventListener('click', (e) => { if (page === 'play' && !e.target.closest('button, a, .track')) toMenu(); });
$('#cam3d').addEventListener('click', toMenu);

function menuKeys(e, k, onButton) {
  const col = panel.dataset.col;
  const list = col === 'icons' ? icons : itemsCtl;
  if (k === 'ArrowDown') { e.preventDefault(); list.move(1); }
  else if (k === 'ArrowUp') { e.preventDefault(); list.move(-1); }
  else if (k === 'ArrowRight' && col === 'icons') { e.preventDefault(); icons.activate(); }
  else if ((k === 'ArrowLeft' || k === 'Escape' || k === 'Backspace') && col === 'items') { e.preventDefault(); setCol('icons'); icons.select(secIdx, { silent: true, force: true }); }
  else if ((k === 'Enter' || k === ' ') && !onButton) { e.preventDefault(); list.activate(); }
}

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || $('#legal').open) return;
  const k = e.key;
  const onButton = document.activeElement?.matches?.('button, a');
  if (k === 'm' || k === 'M') { toggleMute(); return; }
  if (k === 'n' || k === 'N') { toggleNV(); return; }
  gesture();
  if (state === 'vf') {
    if (k === 's' || k === 'S' || ((k === 'Enter' || k === ' ') && !onButton)) { e.preventDefault(); exitViewfinder(); }
    return;
  }
  if (state === 'deck') {
    if (page === 'menu') menuKeys(e, k, onButton);
    else if (page === 'about' && (k === 'Escape' || k === 'Backspace' || ((k === 'Enter' || k === ' ') && !onButton))) { e.preventDefault(); setPage('menu'); }
    return;
  }
  if (state !== 'zoom') return;
  poke();
  if (page === 'play') {
    if ((k === 'Enter' || k === ' ') && onButton) return; // let the focused control act
    const map = { ' ': 'play', k: 'play', K: 'play', ArrowRight: 'ff', l: 'ff', L: 'ff', ArrowLeft: 'rew', j: 'rew', J: 'rew', Escape: 'menu', Backspace: 'menu', s: 'stop', S: 'stop', f: 'fx', F: 'fx' };
    if (map[k]) { e.preventDefault(); act(map[k]); }
  } else if (page === 'pictures') {
    if (k === 'ArrowRight') { e.preventDefault(); stepPic(1); }
    else if (k === 'ArrowLeft') { e.preventDefault(); stepPic(-1); }
    else if (k === 'Escape' || k === 'Backspace') { e.preventDefault(); if (picIdx >= 0) showPic(-1); else toMenu(); }
  }
});

// ---------------- boot ----------------
async function boot() {
  fillCreator();
  renderIcons();
  renderPics();
  syncMute();
  clock();
  setInterval(clock, 1000);
  const bar = $('#loader .ldr-bar');
  let prog = 0;
  const bump = (p) => { prog = Math.max(prog, p); setBar(bar, prog); };
  const t0 = performance.now();
  const creep = setInterval(() => bump(Math.min(0.75, prog + 1 / 12)), 150);
  const fontP = document.fonts.load('20px VCR').catch(() => {});
  let camMod = null;
  let vhsMod = null;
  try { [camMod, vhsMod] = await Promise.all([import('./camcorder.js'), import('./vhs.js')]); } catch (err) { console.error(err); }
  await fontP;
  try { vhs = new vhsMod.VHS($('#vhs'), video, BLUE); } catch (err) { vhs = null; screenEl.classList.add('nogl'); console.warn('VHS shader unavailable', err); }
  try { cam = new camMod.Camcorder($('#cam3d'), { reduced }); await cam.ready; } catch (err) { cam = null; app.classList.add('no3d'); console.warn('camcorder unavailable', err); }
  if (cam) cam.onFrame = () => {
    if (state === 'deck' || state === 'zoom' || state === 'moving' || state === 'out') pinLCD();
    if (state === 'out') ride?.();
  };
  // warm up under the loader: compile shaders + upload textures now, not on the click that starts the zoom-out
  // (the screen is laid out and pinned here too; it sits under the opaque viewfinder until the zoom-out)
  if (cam) { layoutDeck(); cam.jumpToDeck(); screenEl.classList.add('lcd'); screenEl.hidden = false; pinLCD(true); cam.draw(); }
  if (vhs) { vhs.set('uTint', 1); vhs.renderer.render(vhs.scene, vhs.cam); }
  initAudio(); // the AudioContext costs ~100 ms to create: do it here (it starts suspended), the first click only resumes it
  applyFx();
  applyNV();
  clearInterval(creep);
  const left = 1200 - (performance.now() - t0);
  if (left > 0) await wait(left);
  for (let k = Math.round(prog * 12); k <= 12; k++) { setBar(bar, k / 12); await wait(45); }
  await wait(260);
  requestAnimationFrame(uiLoop);
  const r = parseHash();
  if (r) route(r, true);
  else runViewfinder();
}

boot();
