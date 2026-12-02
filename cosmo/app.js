// State machine: loading → standby → intro (power on, LCD flip, dive) → screen ⇄ eject.
import { TAPES, CREATOR } from './tapes.js';
import { sfx, initAudio, setMuted, isMuted, tapeAudio } from './sfx.js';
import { tween, ease, wait, clamp, fmtCounter } from './util.js';

const BLUE = '#1834d8';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ICON = (n) => `<svg class="ic ic-${n}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

const app = $('#app');
const screenEl = $('#screen');
const video = $('#tape');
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

// ---------------- small UI helpers ----------------
for (const bar of $$('.ldr-bar')) bar.innerHTML = '<i></i>'.repeat(12);
const setBar = (el, p) => $$('i', el).forEach((i, k) => i.classList.toggle('on', k < Math.round(p * 12)));
const osdMode = (icon, text) => { $('#o-mode').innerHTML = (icon ? ICON(icon) : '') + `<span>${esc(text)}</span>`; };
const fmtShort = (s) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const setHash = (h) => history.replaceState(null, '', h ? '#/' + h : location.pathname + location.search);

function fillCreator() {
  const set = (k, v) => $$(`[data-creator="${k}"]`).forEach((el) => { el.textContent = v; });
  set('name-video', `${CREATOR.name} — Video`);
  set('caption', `${CREATOR.model} · Hi8 · ${CREATOR.roles} · ${CREATOR.city}`);
  set('code', `${CREATOR.model} · ${CREATOR.since}–${new Date().getFullYear()}`);
  set('monogram', CREATOR.monogram);
  $('[data-creator="monogram"]').dataset.txt = CREATOR.monogram;
  set('brand-video', `${CREATOR.brand} VIDEO`);
  const mail = $('[data-creator="mail"]');
  mail.href = 'mailto:' + CREATOR.email;
  mail.textContent = CREATOR.email.toUpperCase();
  for (const el of $$('[data-legal-text]')) {
    el.replaceChildren(...CREATOR.legal[el.dataset.legalText].map((l) => Object.assign(document.createElement('p'), { textContent: l })));
  }
  // real legal pages of the host site replace the built-in placeholder panel
  if (CREATOR.legalLinks) {
    for (const b of $$('[data-legal]')) {
      b.replaceWith(Object.assign(document.createElement('a'), { className: b.className, href: CREATOR.legalLinks[b.dataset.legal], textContent: b.textContent }));
    }
  }
  $('.ident-lines').setAttribute('aria-hidden', 'true');
  $('.ident-lines').after(Object.assign(document.createElement('p'), { className: 'sr-only', textContent: CREATOR.about.join(' ') }));
}

function clock() {
  const d = new Date();
  $('#berlin-clock').textContent = d.toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' });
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
  if (!tapeAud) video.muted = m || !(page === 'play' && mode === 'play');
}
function toggleMute() { gesture(); setMuted(!isMuted()); syncMute(); sfx.tick(); }

function applyFx() {
  const f = FX[fxIdx];
  vhs?.setLevel({ fx: f.fx, track: reduced ? 0 : f.track });
  tapeAud?.setFx(f.audio);
  $('#fx-label').textContent = f.name;
}
function cycleFx() { fxIdx = (fxIdx + 1) % FX.length; store.set('fx', fxIdx); applyFx(); vhs?.glitch(140, 0.5); }

// ---------------- OSD lists (menu / contact / about) ----------------
// ▲▼ + OK, hover selects, click confirms. On touch: first tap previews, second tap confirms.
function listCtl(ul, { onSelect, onActivate, twoTap = false }) {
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
    const i = items().indexOf(b);
    if (twoTap && touch && i !== sel) { e.preventDefault(); select(i); return; }
    select(i, { silent: true });
    onActivate?.(b, i, e);
  });
  return {
    select,
    move: (d) => select(sel + d),
    setSel: (i) => { sel = i; },
    activate: () => items()[sel]?.click(),
    get sel() { return sel; },
  };
}

// ---------------- menu ----------------
const menuEntries = [
  ...TAPES.map((tape) => ({ kind: 'tape', tape })),
  { kind: 'sep' },
  { kind: 'go', page: 'about', label: 'ABOUT' },
  { kind: 'go', page: 'contact', label: 'CONTACT' },
  { kind: 'eject', label: 'EJECT' },
];
const menuButtons = menuEntries.filter((e) => e.kind !== 'sep');

function renderMenu() {
  const ul = $('#menu-list');
  const cur = `<span class="cur" aria-hidden="true">${ICON('play')}</span>`;
  ul.innerHTML = menuEntries.map((e) => {
    if (e.kind === 'sep') return '<li class="sep" aria-hidden="true"></li>';
    if (e.kind === 'tape') {
      const t = e.tape;
      return `<li><button type="button" class="osd-item" aria-label="Tape ${esc(t.id)}: ${esc(t.title)}, ${esc(t.kind)}, ${t.year}">${cur}`
        + `<span class="row"><span class="n">${esc(t.id)}</span><span class="t">${esc(t.title)}</span>`
        + `<span class="k">${esc(t.kind)} ${t.year}</span><span class="d">SP ${fmtShort(t.dur)}</span></span></button></li>`;
    }
    return `<li><button type="button" class="osd-item">${cur}<span>${e.kind === 'eject' ? ICON('eject') + ' ' : ''}${e.label}</span></button></li>`;
  }).join('');
}

let previewTok = 0;
let previewTimer = 0;
let holdPreview = false; // while the OSD types itself in, the picture waits
function preview(entry) {
  clearTimeout(previewTimer);
  if (holdPreview) return;
  const tok = ++previewTok;
  if (!entry || entry.kind !== 'tape') {
    video.pause();
    vhs?.setVideo(false);
    vhs?.set('uTint', 1);
    return;
  }
  previewTimer = setTimeout(async () => {
    const t = entry.tape;
    const ok = await loadVideo(t.src);
    if (!ok || tok !== previewTok || page !== 'menu') return;
    video.muted = true;
    video.loop = true;
    video.playbackRate = 1;
    video.currentTime = t.dur * 0.3;
    await video.play().catch(() => {});
    if (tok !== previewTok || page !== 'menu') return;
    vhs?.setVideo(true);
    vhs?.set('uTint', 0.82);
    vhs?.glitch(220, 0.8);
  }, 160);
}

const menu = listCtl($('#menu-list'), {
  twoTap: true,
  onSelect: (b, i) => preview(menuButtons[i]),
  onActivate: (b, i) => {
    const e = menuButtons[i];
    sfx.confirm();
    if (e.kind === 'tape') setPage('play', { tape: e.tape });
    else if (e.kind === 'go') setPage(e.page);
    else eject();
  },
});

async function enterMenu(typeIn) {
  osdMode('tape', 'PLAYER');
  $('#o-count').textContent = '0:00:00';
  setHash('menu');
  vhs?.setFit('cover');
  vhs?.setVideo(false);
  vhs?.set('uTint', 1);
  holdPreview = typeIn && !reduced;
  menu.select(menu.sel, { silent: true, force: true });
  if (!holdPreview) return;
  // the OSD writes itself in, line by line, then the picture comes up behind it
  const els = [$('#page-menu .osd-title'), ...$$('#menu-list li'), $('#page-menu .osd-legend')];
  els.forEach((el) => { el.style.visibility = 'hidden'; });
  for (const el of els) { el.style.visibility = ''; sfx.tick(); await wait(55); }
  holdPreview = false;
  if (page !== 'menu') return;
  $$('#menu-list .osd-item')[menu.sel]?.focus({ preventScroll: true }); // it was hidden while typing in
  preview(menuButtons[menu.sel]);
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

// ---------------- play ----------------
let playTok = 0;
let mode = 'stop';
let rewTimer = 0;
let superTimer = 0;
let idleTimer = 0;
let counterOverride = null;
let current = null;
const transport = $('#page-play .transport');

async function playTape(tape, { link = false } = {}) {
  const tok = ++playTok;
  const alive = () => tok === playTok && page === 'play';
  current = tape;
  menu.setSel(TAPES.indexOf(tape)); // STOP lands back on the tape you were watching
  setHash('tape/' + tape.id);
  mode = 'load';
  previewTok++;
  clearTimeout(previewTimer);
  video.pause();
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
  $('#press-play').hidden = true;
  transport.hidden = true;
  const ready = loadVideo(tape.src);
  sfx.whir(1.1, 70);
  const bar = $('.ldr-bar', lb);
  setBar(bar, 0);
  if (!reduced) for (let k = 1; k <= 12; k++) { await wait(70); if (!alive()) return; setBar(bar, k / 12); }
  const ok = await ready;
  if (!alive()) return;
  if (!ok) { lb.hidden = true; osdMode('stop', 'TAPE ERROR'); return; }
  video.currentTime = 0;
  if (link && !gestured) {
    // deep link: sound needs one tap, so the deck waits like a loaded VCR
    lb.hidden = true;
    osdMode('pause', 'READY');
    const pp = $('#press-play');
    pp.innerHTML = `${ICON('play')} PRESS PLAY<br><small>TAPE ${esc(tape.id)} · ${esc(tape.title)}</small>`;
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
  showSuper(tape);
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

const transportModes = ['play', 'still', 'ff', 'rew'];
function act(a) {
  if (a === 'fx') { sfx.tick(); return cycleFx(); }
  if (a === 'stop') return stopToMenu();
  if (!transportModes.includes(mode)) return;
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

async function stopToMenu() {
  stopPlayback();
  const tok = playTok;
  osdMode('stop', 'STOP');
  sfx.clunk();
  vhs?.setVideo(false);
  vhs?.set('uTint', 1);
  await wait(380);
  if (tok === playTok && page === 'play') setPage('menu');
}

// end of tape: the deck rewinds itself, counter racing back to zero
async function rewindToMenu() {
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
  sfx.scan(false);
  if (tok !== playTok) return;
  counterOverride = null;
  sfx.clunk();
  osdMode('stop', 'STOP');
  vhs?.set('uMode', 0);
  vhs?.setVideo(false);
  vhs?.set('uTint', 1);
  await wait(420);
  if (tok === playTok && page === 'play') setPage('menu');
}
video.addEventListener('ended', () => { if (page === 'play' && (mode === 'play' || mode === 'ff')) rewindToMenu(); });

function showSuper(t) {
  const st = $('#page-play .supertitle');
  $('.st-title', st).textContent = t.title;
  $('.st-meta', st).textContent = `${t.client} · ${t.year}`;
  $('.st-role', st).textContent = `${t.kind} — ${t.role}`;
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
  if (state !== 'screen' || page !== 'play' || mode === 'load') return;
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
  if (!transportModes.includes(mode)) return;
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

// ---------------- about / contact / legal ----------------
let aboutTok = 0;
const aboutList = listCtl($('#page-about .osd-list'), { onActivate: () => setPage('menu') });
async function enterAbout() {
  const tok = ++aboutTok;
  osdMode(null, 'INFO');
  setHash('about');
  previewTok++;
  video.pause();
  vhs?.setVideo(false);
  vhs?.set('uTint', 0);
  aboutList.select(0, { silent: true, force: true });
  const mono = $('.monogram span');
  mono.classList.remove('flash');
  void mono.offsetWidth;
  mono.classList.add('flash');
  const box = $('.ident-lines');
  box.replaceChildren();
  for (const line of CREATOR.about) {
    const p = document.createElement('p');
    box.append(p);
    if (reduced) { p.textContent = line; continue; }
    for (let i = 1; i <= line.length; i++) {
      if (tok !== aboutTok || page !== 'about') return;
      p.textContent = line.slice(0, i);
      if (i % 3 === 0) sfx.tick();
      await wait(13);
    }
    await wait(70);
  }
}

function renderContact() {
  const cur = `<span class="cur" aria-hidden="true">${ICON('play')}</span>`;
  $('#contact-list').innerHTML = CREATOR.contact.map((c) => {
    const ext = c.href.startsWith('http') ? ' target="_blank" rel="noopener"' : '';
    return `<li><a class="osd-item" href="${esc(c.href)}"${ext}>${cur}<span>${esc(c.label)}<span class="val">${esc(c.value)}</span></span></a></li>`;
  }).join('')
    + (CREATOR.legalLinks
      ? `<li><a class="osd-item" href="${esc(CREATOR.legalLinks.impressum)}">${cur}<span>IMPRESSUM</span></a></li>`
      : `<li><button type="button" class="osd-item" data-kind="legal">${cur}<span>IMPRESSUM</span></button></li>`)
    + '<li class="sep" aria-hidden="true"></li>'
    + `<li><button type="button" class="osd-item" data-kind="back">${cur}<span>BACK</span></button></li>`;
}
const contactList = listCtl($('#contact-list'), {
  onActivate: (b) => {
    if (b.dataset.kind === 'legal') openLegal();
    else if (b.dataset.kind === 'back') setPage('menu');
    else sfx.confirm();
  },
});
function enterContact() {
  osdMode(null, 'INFO');
  setHash('contact');
  previewTok++;
  video.pause();
  vhs?.setVideo(false);
  vhs?.set('uTint', 1);
  contactList.select(0, { silent: true, force: true });
}

function openLegal() {
  const d = $('#legal');
  if (d.open) return;
  const back = document.activeElement;
  d.showModal();
  d.addEventListener('close', () => back?.focus?.({ preventScroll: true }), { once: true });
}

// ---------------- pages ----------------
function setPage(p, { tape, link = false, typeIn = false } = {}) {
  if (page === 'play') stopPlayback();
  page = p;
  for (const el of $$('.page')) el.hidden = el.id !== 'page-' + p;
  screenEl.classList.remove('idle');
  screenEl.classList.toggle('playing', p === 'play');
  if (!typeIn) vhs?.glitch(160);
  if (p === 'menu') return enterMenu(typeIn);
  if (p === 'play') return playTape(tape, { link });
  if (p === 'about') return enterAbout();
  if (p === 'contact') return enterContact();
}

function enterScreen(p, { tape, link = false, handoff = false } = {}) {
  state = 'screen';
  app.dataset.state = 'screen';
  $('#skip').hidden = true;
  screenEl.hidden = false;
  cam?.stop();
  if (vhs) {
    vhs.resize();
    vhs.start();
    if (handoff && !reduced) tween(700, (k) => vhs.set('uPost', k), ease.outCubic);
    else vhs.set('uPost', 1);
  }
  setPage(p, { tape, link, typeIn: handoff || !link });
}

// ---------------- the device ----------------
async function toStandby(first = false) {
  state = 'standby';
  app.dataset.state = 'standby';
  screenEl.hidden = true;
  page = null;
  vhs?.stop();
  setHash('');
  $('#skip').hidden = true;
  if (cam) { cam.start(); if (first) await cam.reveal(); }
}

async function powerOn() {
  if (state !== 'standby') return;
  gesture();
  state = 'intro';
  app.dataset.state = 'intro';
  sfx.click();
  if (!cam || reduced) { cam?.jumpToDived(); await wait(250); return enterScreen('menu', { handoff: true }); }
  $('#skip').hidden = false;
  if (vhs) { vhs.setVideo(false); vhs.set('uTint', 1); vhs.set('uPost', 0); }
  const ok = await cam.powerOn();
  if (!ok || state !== 'intro') return;
  vhs?.start(); // pre-render the blue so the handoff frame is already there
  const dove = await cam.dive();
  if (!dove || state !== 'intro') return;
  enterScreen('menu', { handoff: true });
}

function skipIntro() {
  if (state !== 'intro') return;
  cam?.jumpToDived();
  enterScreen('menu', { handoff: true });
}

async function eject() {
  if (state !== 'screen') return;
  stopPlayback();
  previewTok++;
  state = 'eject';
  sfx.click();
  osdMode('eject', 'EJECT');
  for (const el of $$('.page')) el.hidden = true;
  page = null;
  vhs?.settle();
  vhs?.setVideo(false);
  vhs?.set('uTint', 1);
  if (!cam || reduced) { await wait(300); return toStandby(); }
  await tween(220, (k) => vhs?.set('uPost', 1 - k), ease.linear);
  cam.jumpToDived();
  cam.start();
  app.dataset.state = 'eject';
  screenEl.hidden = true;
  vhs?.stop();
  if (await cam.eject()) toStandby();
}

// ---------------- routing (shareable links: #/tape/03, #/about …) ----------------
function parseHash() {
  const [a, b] = location.hash.replace(/^#\/?/, '').split('/');
  if (a === 'tape') { const tape = TAPES.find((t) => t.id === b); if (tape) return { page: 'play', tape }; }
  if (['menu', 'about', 'contact'].includes(a)) return { page: a };
  return null;
}
window.addEventListener('hashchange', () => {
  const r = parseHash();
  if (r && state === 'screen') setPage(r.page, { tape: r.tape });
  else if (r && state === 'standby') { cam?.jumpToDived(); enterScreen(r.page, { tape: r.tape, link: true }); }
});

// ---------------- input ----------------
window.addEventListener('pointerdown', gesture, { capture: true });
window.addEventListener('pointermove', (e) => {
  if (state === 'standby') cam?.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
});
$('#power').addEventListener('click', powerOn);
$('#cam3d').addEventListener('click', () => { if (state === 'standby') powerOn(); });
$('#skip').addEventListener('click', skipIntro);
$('#mute').addEventListener('click', toggleMute);
$('#page-about').addEventListener('click', (e) => { if (e.target.closest('[data-creator="mail"]')) sfx.confirm(); });
for (const b of $$('[data-legal]')) b.addEventListener('click', openLegal);
screenEl.addEventListener('pointermove', poke);
screenEl.addEventListener('pointerdown', poke);

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || $('#legal').open) return;
  const k = e.key;
  const onButton = document.activeElement?.matches?.('button, a');
  if (k === 'm' || k === 'M') { toggleMute(); return; }
  gesture();
  if (state === 'standby') {
    if (k === 'p' || k === 'P' || ((k === 'Enter' || k === ' ') && !onButton)) { e.preventDefault(); powerOn(); }
    return;
  }
  if (state === 'intro') {
    if (k === 'Escape' || ((k === 'Enter' || k === ' ') && !onButton)) { e.preventDefault(); skipIntro(); }
    return;
  }
  if (state !== 'screen') return;
  poke();
  const list = { menu, contact: contactList, about: aboutList }[page];
  if (list) {
    if (k === 'ArrowDown') { e.preventDefault(); list.move(1); }
    else if (k === 'ArrowUp') { e.preventDefault(); list.move(-1); }
    else if ((k === 'Enter' || k === ' ') && !onButton) { e.preventDefault(); list.activate(); }
    else if ((k === 'Escape' || k === 'Backspace') && page !== 'menu') { e.preventDefault(); setPage('menu'); }
    return;
  }
  if (page === 'play') {
    if ((k === 'Enter' || k === ' ') && onButton) return; // let the focused control act
    const map = { ' ': 'play', k: 'play', K: 'play', ArrowRight: 'ff', l: 'ff', L: 'ff', ArrowLeft: 'rew', j: 'rew', J: 'rew', Escape: 'stop', Backspace: 'stop', s: 'stop', S: 'stop', f: 'fx', F: 'fx' };
    if (map[k]) { e.preventDefault(); act(map[k]); }
  }
});

// ---------------- boot ----------------
async function boot() {
  fillCreator();
  renderMenu();
  renderContact();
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
  try { cam = new camMod.Camcorder($('#cam3d'), { reduced, blue: BLUE }); } catch (err) { cam = null; console.warn('3D camcorder unavailable', err); }
  applyFx();
  clearInterval(creep);
  const left = 1200 - (performance.now() - t0);
  if (left > 0) await wait(left);
  for (let k = Math.round(prog * 12); k <= 12; k++) { setBar(bar, k / 12); await wait(45); }
  await wait(260);
  requestAnimationFrame(uiLoop);
  const r = parseHash();
  if (r) {
    cam?.jumpToDived();
    enterScreen(r.page, { tape: r.tape, link: true });
  } else {
    toStandby(true);
  }
}

boot();
