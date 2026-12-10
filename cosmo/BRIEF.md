# BRIEF — "HANDYCAM" video-creator portfolio

> The rewritten prompt. Everything below is the spec the build is judged against.

## 0 · One-line concept

**The website is a camcorder.** You don't visit a portfolio, you pick up a 1990s camcorder, power it on,
flip the LCD open, and the creator's work plays back *off tape*. Every screen after that is
the camcorder's own on-screen display, and every video is seen through a physically
plausible VHS signal chain.

## 1 · Research findings that drive the design

### 1.1 elstar-shop.com: what "the general style" actually is
Studied live (screens + its Vue bundle). Its DNA:
- **The whole site lives inside a physical object.** A glossy Y2K monitor bezel frames every
  route; the site is what runs on that object's screen. The frame never leaves.
- **A boot ritual before content.** Lock screen → `ENTER` → black loader (logo mask with
  blurred glowing dots, 2.5 s spin → 1.5 s settle/scale → 1.2 s fade) → desktop.
- **Sincere, functional skeuomorphism, not a parody.** Real Win7 window chrome, an explorer icon
  grid, a WMP-style plastic media skin with a pixel-font marquee and a live Berlin clock.
  Every retro widget is actually *used* as navigation.
- Small, confident brand typography; the retro device carries the personality.

**Translation for us:** the camcorder takes the place of the bezel, *power on + LCD flip* replaces
lock screen + boot, and the camcorder's OSD (menu, counter, battery, date stamp) replaces
the OS chrome. It's the same sincerity: every OSD element is real navigation.

### 1.2 The user's reference board, decoded
| Ref | What we take |
|---|---|
| "CHOOSE OPTION / TRY AGAIN" LCD | Menu grammar: centered `- TITLE -`, ▶ cursor, **cream inverse highlight bar**, footer `SELECT WITH (▲▼) / CONFIRM WITH [OK]`, visible **LCD pixel grid**, cream text with dark outline |
| VCR "MENU" (blue) | Flat VCR blue, white mono caps, dashes as rules, key legend at bottom |
| "VHS/VCR font & elements" sheet | Element vocabulary: `[OK]` boxed glyph, tape icon, volume bar, dashed progress, `TRACKING` bar with notch, `SP EP SLP`, `AUTO PAL SECAM NTSC`, counter `0:22:37`, `BEGIN ▼ END` scrub bar |
| "TAPE A PLAY 00:00:00 / COMING SOON" | Playback OSD: 4 corner readouts, big centered title, horizontal tape-noise streaks on blue |
| Blue "LOADING" bar | Blocky segmented loading bar, black on VCR blue, used as the tape-load state |
| MTV "COMING TO SUPERCABLE" | ABOUT screen = 80s cable *station ident*: neon extruded logo on black, mono caption with a contact line. Original logo, not MTV's |
| Leproiz TV render | **Intro composition**: one centered dark-graphite device on a deep-navy void, tiny label text above, caption + sub-caption below, a barcode at the bottom. Screen glows electric blue |
| WMP + Twin Towers | Y2K software chrome is allowed as seasoning (title readouts, "Ready" status), not as the main metaphor |

### 1.3 VHS signal physics (from `~/CRT_DUB_AE_GUIDE.md` + signal theory)
- Luma ≈ 3 MHz → ~240 TVL → soft over **~3 px** in a 640/720 frame.
- Chroma rides a 629 kHz colour-under carrier → ~40 TVL → smeared **15–20 px horizontally, 0 px
  vertically**, and **delayed** a few px to the right. *Horizontal-only chroma blur is the
  effect*; an isotropic blur kills it.
- VCR edge enhancement → bright/dark **ringing halos** on luma edges.
- **Per-channel clipping**: red clips first (≈200/220/235), so hot highlights go orange → yellow → white.
- **Head-switching noise**: torn, horizontally shifted band in the bottom ~8–14 of 480 lines.
- **Time-base error**: per-line horizontal wobble; "flagging" (top lines bend).
- **Tracking error**: a horizontal noise band that rolls vertically, displacing lines and sprinkling white streaks.
- **Dropouts**: rare short white horizontal streaks.
- Lifted blacks, softened whites, slight desaturation; chroma noise streaks horizontally.
- Transport states look different: **PLAY** (clean-ish), **STILL** (frame jitters ±1 line, noise
  bar parks on screen), **FF/REW** (2–3 static noise bars, picture races), **load** (blue → snow → V-roll → lock).
- The OSD is generated *after* the tape, so **OSD text is crisp** and never gets tape artifacts.

### 1.4 Camcorder OSD vocabulary (viewfinder/LCD)
`STBY` / `● REC` (red, blinking), battery icon with bars, tape counter `0:00:00`, remaining `45min`,
`SP`, date stamp `DEC 2 2026` + `4:56 PM` bottom-left, zoom bar `W ▮▮▮▯▯ T`, `AF`, safe-area
corner brackets, mode `CAMERA / PLAYER`, transport `▶ PLAY` `▮▮ STILL` `▶▶ FF` `◀◀ REW` `■ STOP`,
built-in **title superimpose** (camcorders shipped with blocky "title" text overlays: we use it
to title each project on playback start), confirmation **beep-beep**.

## 2 · Experience: the storyboard

**ACT 0 · LOADING (0–~1.5 s).** Black. Segmented white loading bar + `LOADING` in VCR font
(ref 7). Fonts, Three.js, and the first tape poster preload behind it.

**ACT 1 · STANDBY.** Deep-navy void. A 3D graphite camcorder (late-90s Hi8/VHS-C form: boxy body,
big lens barrel with hood and iridescent coating, top handle + zoom rocker, rear viewfinder
eyecup, hand strap, LCD panel folded shut on the left side) fades up as a soft light sweeps across
it. It floats; mouse/tilt parallax rotates it a few degrees. Leproiz composition: tiny label
above (`MAX MUSTERMANN — VIDEO`), caption below (`Showreel Camcorder`, `MM-8 · Hi8 · 1997–2026`),
barcode at the bottom, a blinking `PRESS ⏻ TO POWER ON` prompt in VCR font. Red tally lamp off.

**ACT 2 · POWER ON (click / Enter / Space).** Mechanical click → green power LED → motor whir.
**The LCD panel swings open on its hinge** (~100°, spring overshoot), the screen inside wakes
(a white line expands to a blue field), and the camera eases around to face the screen.
On the LCD: boot text types in (`MM-8 HANDYCAM`, `CHECKING TAPE…`, segmented loading bar),
then **beep-beep**.

**ACT 3 · DIVE.** The camera dollies straight into the LCD until its flat blue fills the viewport.
At full fill, an invisible cut hands over to the full-screen DOM OSD (same exact blue, `toneMapped:false`).

**ACT 4 · MENU ("CHOOSE TAPE").** Full-screen LCD: VCR blue, LCD pixel grid, backlight vignette.
`- CHOOSE TAPE -`, a numbered tape list with category, year and `SP 0:45`, ▶ blinking cursor, cream
inverse highlight, then `ABOUT`, `CONTACT`, `EJECT`. Corner OSD: battery, `PLAYER`, live date
stamp, counter. **The highlighted tape's footage plays behind the blue, monochrome-blue tinted,
through the VHS shader** (like the Leproiz screen), so you preview by choosing.
▲▼ / hover / swipe moves; OK / Enter / click confirms; every move ticks.

**ACT 5 · PLAY.** Confirm → `LOADING` segmented bar on blue (ref 7) → tape clunk → snow →
vertical roll → tracking band slides off → picture locks. OSD: `▶ PLAY` top-left, counter
top-right, `SP` bottom-right, date stamp bottom-left, project title superimposed in camcorder-title
style for ~3 s, then the OSD fades (it returns on mouse move/tap, like a real deck).
Transport bar (clickable OSD text + keys): `◀◀ REW` `▶ PLAY` `▮▮ STILL` `▶▶ FF` `■ STOP`, a `BEGIN ▼ END`
scrub bar, and **`TAPE FX: LIGHT / HEAVY / CLEAN`**, because a client has to be able to see the
work clean. End of tape → `◀◀ REWIND` with the counter racing back → menu.
Audio runs through a VHS chain (low-pass, wow/flutter, hiss), and is bypassed in `CLEAN`.

**ACT 6 · ABOUT.** 80s cable station ident: original extruded neon `MM` monogram over tape
noise, bio typed in VCR font, services, clients, and a `COMING TO YOUR SCREEN — BOOK: …` line.

**ACT 7 · CONTACT.** OSD list: `MAIL`, `INSTAGRAM`, `VIMEO`, `IMPRESSUM`, `DATENSCHUTZ`, `BACK`.

**EJECT.** Reverse: OSD collapses to blue, the camera pulls out of the LCD, the panel folds shut,
the LED goes off → standby.

## 3 · Design tokens
- Void `#05081a` → `#0b1236` radial; graphite body `#2b2e35`; rubber `#141518`; chrome rings.
- **VCR blue `#1834d8`** (screen), cream OSD `#f3ecd2` with a dark outline `#0a0f3a`, REC red `#ff2a2a`,
  power green `#3dff7a`, title-superimpose yellow `#ffe14a`.
- Type: **VCR OSD Mono** (self-hosted, free) for everything on-screen; system grotesk at 10–11 px
  tracking `.12em` for the off-screen labels around the device (the Leproiz layer).
- Motion: mechanical = fast-in/spring-settle; electronic = hard cuts and stepped typing
  (OSD never eases; real OSDs don't tween).

## 4 · Technical spec
- Static, **no build step**, the same pattern as JANSSON TV / FX LAB: `index.html`, `styles.css`,
  `app.js` (state machine + OSD), `camcorder.js` (Three.js scene), `vhs.js` (WebGL tape shader),
  `sfx.js` (WebAudio-synthesized sounds, no audio files), `tapes.js` (**all content**).
- Three.js 0.170 **vendored locally** (`vendor/`), font self-hosted, zero external requests, no
  cookies (DSGVO-clean). localStorage only for mute + FX level.
- One WebGL VHS pass on a `<video>` texture: aspect-fit, luma/chroma split in YIQ, horizontal
  chroma smear + delay, ringing, per-channel clip, TBC wobble, tracking band, head-switch band,
  dropouts, snow/V-roll for lock-in, STILL/FF/REW modes, menu blue-tint mode, intensity uniform.
- Hash deep links: `#/tape/<id>` skips the intro straight into playback (send a client one project).
- `prefers-reduced-motion`: no 3D tweening/dive (fade straight to the menu), no rolling noise.
- Full keyboard path, visible focus, aria labels, `SKIP INTRO`, mute toggle.
- Mobile: camera framing adapts to aspect; tap to show OSD; on-screen transport buttons.
- Videos: self-hosted H.264 MP4 (WebGL can't sample YouTube/Vimeo iframes). VHS resolution
  is ~240 lines, so 640×480 @ ~1.5 Mbps is plenty: small files, a fast site.

## 5 · Acceptance
1. A first-time visitor understands "this is a camcorder, I press power" without instructions.
2. Power-on → menu feels like one continuous physical shot (no visible cut at the handoff).
3. Chroma visibly lags and smears horizontally only; the OSD stays crisp.
4. `TAPE FX: CLEAN` shows the footage with no degradation.
5. Works by mouse, keyboard, and touch; no console errors; 60 fps on a laptop.

## 6 · Out of scope (named, not built)
CMS, a contact form backend, analytics, a real REC/webcam mode, a hosted deploy target.
Placeholder identity = **MAX MUSTERMANN**; placeholder tapes = public-domain Prelinger films.

---

## v2 — cosmo.sol brief (2026-12-03)

Source: "cosmo.sol – Website-Idee (Camcorder)" PDF + two reference videos filmed off the real camcorder
(WhatsApp 2026-12-03 20.23.17 / 20.23.19). Nothing in the brief is final.

**Brief → build**

| Brief | Build |
|---|---|
| 1 · Intro im Viewfinder, blaues Intro mit gelber Schrift + cosmo.sol, per Knopfdruck raus | `#vf`: eyecup view (dark rubber, warm ring reflections), CRT power-on line → boot card `cosmo.sol / "PORTFOLIO" / SYSTEM` (layout of the battery-system boot message in the ref) → STBY picture with OSD → PRESS START/STOP. Button → `cam.exitViewfinder()`: pull out of the eyecup, orbit, LCD swings out and turns to face you |
| 2 · Camcorder-Bildschirm mit Menü, Überblick über Videos | Camcorder MENU page pinned onto the 3D LCD (matrix3d homography): icon column = sections, list = that section's tapes, selected row yellow bar + value in a dark bar, `↩RETURN`, `[OK]:PLAY`, green STBY; live preview of the selected tape behind the panel |
| 3 · Bereiche: Musikvideo, Commercial, Personal, Upcycling/Design, Pictures, weitere | `SECTIONS` in tapes.js (+ ETC = about, contact, legal). PICTURES = memory index + clean stills |
| 4 · Tapes über dem Camcorder, blättern + verschieben, einlegen = Video | Shelf of CSS Hi8-style tapes (handwritten labels). Scroll/swipe, drag along = re-order, drag down = insert (lid opens on hover), click = insert. 3D tape takes over at the exact screen rect, drops into the top slot, counter runs, dive into LCD, VHS playback. EJECT/end of tape → tape flies back to its gap |
| Look: Sony-Camcorder-Look, blauer Screen, gelbe Schrift | Palette measured off the ref (phone-filmed LCD, nudged back): blue `#0a44e4`, OSD yellow `#e2e24e`, menu highlight `#d4d63c`, menu white `#e4ebef`, STBY green `#46d86c`, menu panel `rgba(12,20,24,.74)`. Silver body, dark LCD bezel |

**Reference decode** — boot card: 3 centred yellow lines on blue, quotes around the middle word. STBY screen:
tape icon · green STBY · white counter, tape-remaining bar. MENU: dark translucent panel on the left half,
live image on the right; icon column with the active icon filled yellow; title (CAMERA SET); items in cool
white; selected item = greenish-yellow bar, dark text; value (ON) in a dark bar to the right; `↩RETURN`;
`[MENU]:END` at the bottom. Viewfinder: small bright, slightly cyan 4:3 image inside a dark round eyepiece
with warm out-of-focus ring reflections.

**Decisions**
- Homage, not replica: no SONY / Handycam / InfoLITHIUM wording, logos or the real model number
  (trade dress). Model plate `CS-210E`.
- Videos must be own files (same-origin) for the VHS shader + tape audio; links/embeds can't be processed.
- The earlier "walkable 3D room" idea is not in this brief → not built.
- Font: VCR OSD Mono stays (the real OSD face is proprietary); thinner outline to sit closer to the ref.

**Open (from the brief)**: final sections, real films + pictures, real copy/credits, email, hosting.

### v2.1 — intro film + room (2026-12-03, Liam)

- Intro = `assets/intro.mp4` (from "website intro test.mp4": 720² night-vision fisheye footage, audio dropped since
  it can only autoplay muted), looping near full-screen inside a viewfinder frame (rounded dark edge, rim falloff,
  scanlines, corner frame marks, OSD). Title `cosmo.sol` / `productions` typed in yellow pixel font. Click exits.
- After the click the LCD is the stage: centred, ~72% of the band under the tape shelf. Camera eases back to a wider
  shot only while a tape goes in / comes out, so the slot on top is in frame.
- "Overall graphic" per the PS1/PS2 room refs: 3D renders at ~420 lines and is upscaled with `image-rendering:
  pixelated`, no MSAA; nearest-filtered 64 px textures (wood desk, mustard wall), an original dithered sunset poster,
  warm lamp + blob shadow. The refs' branded props (game posters, consoles, soda cans, toys) are not reproduced.
- The LCD content keeps the VHS shader (DOM pinned on the 3D panel, crisp, not pixelated).
- Next: clutter pass (shelf, books/tapes, lamp object, cables), maybe move the tape shelf into the room.

### v2.2 — Liam's corrections (2026-12-03)

- No room, no orbit after the intro: the click cuts instantly to the deck view.
- The view continues the viewfinder's direction: we are the operator, behind the camcorder. LCD at 90°, NOT turned
  to face forward; camera square-on to the screen (a straight rectangle, no skew), screen ≈86% of the band height.
- Kept: ~420-line pixelated render, insert/eject ease-back (so the top slot is in shot) — both easy to drop.

### v2.3 — no tapes, one camera move (2026-12-03, Liam)

- Tape shelf, drag & drop, 3D tape, lid/slot, insert/eject and the full-screen switch removed.
- Choosing a film in the menu starts it on the LCD and the camera dollies straight in (screen ~98% of the
  window height). Clicking the picture dollies back out; the film keeps playing under the menu (▶ / PLAY marked).
  STOP ends it (blue menu). PICTURES stops the film and moves in the same way.
- The #screen DOM stays pinned on the 3D LCD in every state (no layout switch), so the film never cuts.
- Intro sequence: blue card with the camcorder OSD + "cosmo.sol / productions" typed in yellow, then a hard cut to the looping intro film (title stays over it), then PRESS START/STOP.
- Exit (12-03): click → overlays fade, the picture shrinks (1 s, ease-in-out) from the viewfinder rect onto the LCD rect with the surround kept black; once it is in place the black lifts (0.55 s) to reveal the camcorder, then the picture dissolves (0.4 s) into the blue LCD and the menu types in. Shaders, textures, screen layout and the AudioContext are prepared under the loader, so the click does no heavy work (measured: steady 60 fps, no long tasks).
- Feathered edges during the exit: a mask whose falloff (registered --feather, 0% → 10%) tweens with the shrink, so there is no hard rectangle and no jump at the click.
- Menu preview (12-03): the highlighted film plays muted + looped behind the menu (debounced 160 ms). The film already running stays running when you come back out; highlighting another one replaces it.
- Real films (12-03): 28 films from cosmo.sol's Drive "Website" folder, sections = their folders (MUSIC VIDEO, CLOTHING, LIVE SHOW, EDITS, BEST OF, REEL; Commercials was empty). Encoded to assets/films (166 MB). Placeholder Prelinger films removed.

### v2.4 — camcorder attached on the exit + new body after Liam's ref photo (2026-12-09)

- Exit: the screen no longer flies alone in the dark. Click → the 3D camera jumps to the moved-in view (LCD fills the
  window, where the picture is) and dollies back out (`cam.zoom(0)`); the picture is pinned to the LCD every frame
  (`ride` in `cam.onFrame`, same frame as the render), easing from its viewfinder box onto the LCD in the first 400 ms.
  The black lifts in 400 ms as the move starts, so the camcorder is around the picture from the start. Then the
  picture dissolves (0.4 s) into the blue LCD. Feather now 0 → 3% (10% read as a blue glow on the device).
- Model after Liam's ref (handheld greenscreen photo: silver body, flip-out panel seen from behind-left): chunky matte
  grey panel with a dark frame round the glass + dots along the top, mid-grey hinge block, the left side = pale recess,
  dark button field with 6×5 square silver buttons, vent slots, a long round top housing with a black label-maker
  sticker reading `CREATOR.name` (the ref's own sticker text is not copied). "Hi8 / VIDEO CAMERA RECORDER" side print gone.
- Home framing (wide windows): FOV 30 → 40, screen 46% of the height, shifted (not panned, still square-on) to 40% of
  the width so the body shows on the right; screen a little low like the ref. Phones unchanged (screen ~full width,
  body off to the right). Light neutralised: rim #6f86ff → #dfe5f5, screen glow 2.2 → 0.7, kick 0.9 → 0.5.
- Not built: the hand holding it (procedural hand would look wrong), 4:3 screen (kept 16:9 for the films + menu).
- Menu (12-09, Liam): CLOTHING → FASHION (T-shirt icon), LIVE SHOW → SHOW (angled hand mic), EDITS = scissors,
  REEL = text icon "9:16" (SECTIONS `text`, like ETC), MUSIC VIDEO = double note. Section ids unchanged (old links work).

### v2.5 — "copy it almost 1:1" + "monitor way bigger" (2026-12-09, Liam)

- Panel proportions measured off the ref photo (`FR/BL/BR/BT/BB` in camcorder.js): dark frame round the glass, thick
  side bezels (hinge side thickest), thin top/bottom, glass off-centre; 5 dots on the top bezel, groove on the hinge
  side; matte grey-blue plastic. Body side front → back: stacked hinge (blue-grey caps round a dark block), slatted
  vent, darker silver plate with 2 small keys + a pill and 5×4 keys sunk in dark wells (one "+"). Big round top housing
  with a silver ring at its front, sticker on its upper left. Graphite grip under the back. Screen stays 16:9.
- Geometry trick for the ref's angle: panel swung open past 90° (`OPEN` = −90° − 0.9 rad) and tilted up (`TILT`);
  the camera stays square-on to the glass, so the screen is still a straight rectangle while the body's side faces
  the operator at an angle, like the photo.
- Screen size wins over the full 1:1 framing (Liam: "the main thing where the action plays"): wide home view =
  screen 58% of the band height / 60% of the width, its left edge near the window's left (panel bezel runs off), the
  hinge, vent and first key columns show on the right. The whole body as in the photo would need the screen at
  ~40% of the height. Vent + key plate sit 0.1 nearer the hinge than in the ref so the keys make it into frame.
- Light: key 2.3 → 1.6, environment 0.6 → 0.45, screen glow reach 3 → 1.2 (it tinted the body lavender), body a
  shade darker. FOV 34.
- Menu: REEL icon is now a pixel symbol `#i-916` (12×5 px, same pixel size as the other icons), not text.
- Client folders (12-09, Liam): in each section the list works like a file browser: one folder per `client` (pixel
  folder icon, closed/open, "2x TAPES" in the readout), its films indented beneath it when open (one open at a time, so the list fits),
  films without a client loose below. Playing a film opens its folder, so it is still there when you back out.
  Only ELSTAR (07, 08) is filled in: the Drive had no client folders and the rest would be guesses. Needs the real
  client per film from cosmo.sol (set `client:` in tapes.js).

### v2.6 — the camcorder IS the ref photo + night vision (2026-12-09, Liam)

- "Just copy it, drop the current look": the procedural Three.js model is gone (and vendor/RoundedBoxGeometry +
  RoomEnvironment with it; Three stays for the VHS shader). `camcorder.js` now draws `assets/camcorder.png` on the
  #cam3d canvas (no pixelation) with the same API as before (screenQuad / jumpToDeck / zoom / start / inset / onFrame),
  so menu, films and the intro exit are unchanged. The move = a zoom about the screen (scale geometric, centre linear).
- Asset prep (offline, free): ref 750² → 2× lanczos → ffmpeg `perspective` (sense=destination) so the measured screen
  quad TL 246,315 TR 479,308 BR 479,467 BL 255,486 becomes an exact 4:3 rect → keyed (green minus max(r,b), soft 25–75,
  despill g ≤ max(r,b)) → screen opened (alpha 0) → cropped to 1110×1158; screen opening at 108,276–572,624. The photo
  owner's sticker text is painted over at load and `CREATOR.name` written on it (+ grain).
- The LCD is now 4:3 (the photo's); #screen takes the opening's shape (pinLCD), 16:9 films letterbox inside it.
- Home view: screen 52% of the band height, centred at 63% of it (low, room above: Liam), panel's left edge at 4% of
  the width, the photo's cut right/bottom edges kept off-screen. The body is taller than the window at this size (it's
  close to the lens in the photo), so its top runs off top-right; phones: screen 94% of the width.
- Open: the photo is 750 px, upscaled ~2.7× at home → soft; and it's someone else's photo (rights) — for going live,
  replace it with an own high-res shot or a generated one (credits: ask Liam first). The hand in the photo's corner is
  off-screen in practice.
- Night vision (chip left of SOUND, key N, remembered): `#app.nv` swaps the theme variables (yellow → green, text →
  pink, blue → pink) and `vhs.setBlue()` turns the OSD field pink; films untouched. Text colour is restated on #app
  because body computed it from the old value. Phones: the chip sits above SOUND.

### v2.7 — bigger screen, left edge filled, cleaned asset, monitor + body as layers (2026-12-09, Liam)

- Asset cleaned (offline, free): same geometry as v2.6, but the source is denoised first (ffmpeg `nlmeans=s=6:p=9:r=19`
  at 750², before the upscale), `unsharp=7:7:0.8` after the crop, and the alpha edge pulled in ~1.5 px (erosion + blur
  + re-threshold) so the green fringe on the silhouette is gone. Rebuild = the v2.6 pipeline with those three filters;
  the RGB is rebuilt from ref.jpg, the alpha taken from the previous cutout (identical geometry, mean diff 0.5/255).
- Screen opening re-measured: the keyed hole is 104–576 × 270–634, larger than the old 108,276–572,624 rect (most at
  the bottom), which let the page background show around the screen. `SCR` is now the measured hole + 1 px
  (103,269–577,635, ~1.30:1); #screen takes that shape, films fit by aspect inside (vhs.js `cover`).
- Landscape home view: the monitor fills 88% of the band height with its bottom on the floor (screen ~58% of the
  window height at 16:10, was ~50%), and bleeds 1.2% off the window's LEFT edge (no gap there). Portrait unchanged.
- Monitor and body are two layers built at load (`MONITOR` outline in camcorder.js: exact along the housing above it
  and the hinge on its right, generous elsewhere). The body is drawn `GAP` = 130 image px further left, sliding in
  under the monitor, which closes the photo's hinge gap; the body layer has the monitor cut out. GAP is the one
  number to tune.
- The photo ends just past the hinge, so on wide windows the camcorder scales up until the body reaches the right
  edge (the monitor's top runs off the window; its bottom stays above the legal line + chips). Past that the body
  slides back out from under the monitor a little (`view.gap`, tweened with the zoom). Beyond ~2.2:1 the photo's cut
  edge still shows: only a wider photo fixes that. (A fade-out of the photo's right end was tried: Liam, "weirdly
  faded" — removed.)
- Menu: folder count reads "2x TAPES" in the usual readout. ETC is now a pixel symbol `#i-etc` (3×5 letters like
  `#i-916`); the text-icon path (`text:` in SECTIONS) is gone.

### v2.8 — 16:9 monitor rebuilt from the photo, body at the buttons, films full-window (2026-12-09, Liam)

- The 4:3 opening letterboxed every film ("not 16:9 anymore, black bars"). The monitor layer is now rebuilt 16:9 at
  load, from the photo's own pixels: one screw-to-screw strip of the bezel (x 293–419, centred on a screw, screws stay
  evenly spaced) is copied in, column by column stretched to the panel's measured edges at the seam and faded in over
  12 px; then 32 rows (y 341–372, the best-matching seam, clear of the slot mark) are taken out. Opening 600 × 338.
  `SCR`/`PANEL` are in the rebuilt monitor's space, `STICKER`/`MONITOR`/body in the photo's (see camcorder.js).
- Body slid in 275 px (`GAP`): the hinge is covered and the monitor's edge sits by the buttons (Liam).
- Home view: monitor = 84% of the band height, bottom on the floor, room above (Liam: "leave space at the top"), left
  edge bleeding off. Wider windows scale up to reach the right edge but keep ≥ 10% of the height free above the
  monitor; past that the body slides back out a bit (`view.gap`). Beyond ~2:1 the photo's cut edge shows (shortcut —
  a wider photo would fix it).
- Playing = the film fills the window: the zoom covers the window with the screen (`max` instead of `min`) and
  `screenQuad()` clips to the window, so #screen becomes the window and the film fills it (vhs `cover`); the
  corner readouts sit in the window's corners. `pinLCD(true)` at the end of the move lays it out at that size.
- Same day, round 2 (Liam: "even on the left and right", "too much of the body visible"): the right bezel is trimmed
  to the left one's width (52 px out at x 620–672, between the last screw and the slot mark; `TRIM`), the monitor's
  left edge counts from x 13 (where its straight part ends) and overlaps the window edge by 2 px, so both bezels show
  ~92 px. Landscape layout is now width-led: the monitor reaches 94% of the window width (a strip of body beside it),
  unless that would leave less than 7% of the height free above it; on wider windows that wins, more body shows,
  and the body slides back out from under the monitor as needed to reach the right edge.
- Menu, from Liam's photo of the real CAMERA SET screen: the headline sits on a light grey bar at the panel's top
  edge, and the panel has no background above the icon column (that corner is cut out, the picture shows through):
  `.m-panel`'s background is two rects instead of one. Films inside a client folder are marked with a 2×2-pixel dot
  (`#i-dot`) instead of the └ branch.

### v2.9 — bigger screen, home screen, title card, clean playback (2026-12-10, Liam)

- Bezel cut down to ~32 px on every side, the top edge just below the screws (Liam: "screen bigger … every side
  even"): `squeeze()` in camcorder.js takes a band out of each side between the rim (8 px, kept, so the photo's own
  edge and corners stay) and the screen's lip, per row for left/right, then per column for top/bottom, following the
  measured edges (the top/bottom slant a little and the top-right corner is a wide curve, so a straight crop would
  have notched it). `BAND` = px taken out per side (l 59, r 60, t 25, b 32, tuned so all four read the same on
  screen); the opening doesn't move, `PANEL`/`MR`/`GAP` follow. The monitor casts a soft shadow onto the body only
  (`SHADE`, baked once with shadowBlur, drawn source-atop over the body) — the monitor-to-body step was too harsh.
- Intro → camcorder: no blue edges. The black around the picture now lifts only once the picture sits on the LCD
  (400 ms): before, the zoomed-in screen showed in the gap between the inset picture and the window edge. The
  picture's own box is dark on the way out. It lands on a new **home** page: blue, MENU in yellow, nothing else
  (first grey with a grey button + icon, then Liam: blue, just the yellow text). The home page stays dark under the
  picture (`.dark`) until the dissolve, so its soft edges never show blue; it holds ~1.4 s (`HOME_HOLD`), then the menu types itself in (a click or Enter goes on at once).
  Deep links still go straight to their page.
- Picking a film: the menu goes, the screen holds still and its **title card** writes itself in on the blue field —
  a white block cursor runs left to right one character at a time, each letter drops in behind it with a tape-wobble
  chroma split, the cursor blinks, then the meta line types (section · year · length). Then the camera moves in and
  the film starts (static + lock as before). Night vision: pink field, all text and the cursor green.
- Playing: no corner readouts (mode / battery / counter / date / SP), no big title over the film, no LCD grid — just
  the film and a play bar docked at the bottom on a soft scrim (counter · scrub · length, then the transport). It and
  the NIGHT VISION / SOUND chips hide 2.8 s into playback; a mouse move brings them back, on a phone a tap shows / hides
  them (MENU in the bar backs out).
- Menu preview: no white dropout streaks behind the menu (`uDrop` 0 off the play page) and no glitch burst when the
  highlighted film changes. The film itself keeps its dropouts (TAPE FX).
- Body above/below the trimmed monitor (Liam: "weirdly cut off"): the photo's body was cut along the old monitor's
  outline, which now showed as a hook on the housing and a sliver of hinge. Its left side fades in from behind the
  monitor instead (`BODY_FADE`, photo x 745→805, baked into `body`; `bodyRaw` keeps the hinge). On wide windows the
  body slides out only until its hinge meets the trimmed monitor (`GAP_MIN` = `BAND.r`); between that and `FADE_ON`
  draw() crossfades the two, so the hinge shows beside the monitor there and nothing gaps.
- **Phones (portrait windows):** the camcorder is turned a quarter clockwise (`view.rot`, one canvas rotate in draw):
  the screen stands upright, 9:16, the body lies on the floor below it and runs off the bottom (it slides out as
  needed to get there). `screenQuad()` returns the upright opening, so #screen is laid out tall and its content stays
  upright. Inside a tall LCD (`@container (orientation: portrait)`): the menu panel spans the screen, type a bit
  larger, no year/length box beside the highlighted film, stills two to a row; previews and the film under the menu
  fill it (`cover`), playback shows the film whole (`contain`) as before.
- The play bar sits above the NIGHT VISION / SOUND chips (on phones the NV chip had covered its MENU button).
- Viewfinder OSD is live: top right is the visitor's date and time (`DEC 10 2026 21:51:16`, ticks on the second),
  top left their battery as `NN%` with the icon's three bars following the level (`navigator.getBattery`). Safari and
  Firefox don't share the battery, so there it stays the camcorder's `60min`.
- Viewfinder corner brackets bigger + thicker (`--bl` / `--bw` on #vf); the OSD row sits tucked inside the top
  brackets (`--at`), type ~40% bigger, always one line. Phones drop the tape icon for room; on phones and short
  screens the bottom brackets lift 40 px so they clear the NV / SOUND chips.
- No black loader any more: the blue card with `cosmo.sol / productions` is in the page itself, so it is the first
  thing on screen; the scripts load under it, then the OSD joins and the film goes live ~3 s after the page opened.
  Clicking out while the blue card is still up rides it out blue (no black, Liam); clicking while the film plays
  keeps the film, then dissolves to the blue MENU screen as before. Night vision is applied before loading.
- Head-switch band removed from vhs.js (Liam: "weird line with noise" at the bottom of the playing film).
- Camcorder moved down for room at the top (Liam: space for a spinning logo etc.): landscape keeps ≥17% of the height
  free and stands the monitor on the window's bottom edge (lower bezel runs 2 px past it); phones keep 14% free (was
  5%). The legal line now sits on the bezel, so it is white with an outline like the chips (yellow on hover).
- Intro prompt now reads PRESS TO START (was PRESS START/STOP), about 1.7x bigger (`clamp(16px, 4.4vmin, 50px)`).
- Then lifted again (Liam: "not exactly at the bottom"): landscape monitor sits on the floor just above the legal line + chips (`floor` = above `inset.bottom`), ≥12% of the height free above it. Phones unchanged (14% free).
- Title card centred and now a plain typewriter like the intro's cosmo.sol (55 ms/char, the thin .vcr outline only;
  the chroma-split letters, block cursor and heavy stroke are gone). Opening a film has no glitch any more, and the
  film starts clean (`vhs.lock(true)`: no snow / V-roll / tracking burst, no static sound).
- No white lines anywhere: dropouts removed from vhs.js (uDrop gone), tracking band off (`track: 0` in every FX
  level). Brief glitches remain only on explicit actions (night vision toggle, page changes, scrubbing, FF/REW bars).
- Title card trimmed (Liam: "stays too long"): just the title, yellow, typing at 55 ms/char while the camera moves in; the film starts as soon as it is typed out (~1 s from the click, was ~2.7 s). Meta line (section · year · length) removed.
- Top-edge flagging removed from vhs.js (Liam: the top rows of 9:16 films looked dislocated; 16:9 films hid it in their letterbox).
- Player rebuilt (Liam): a film plays clean (`tapeLook(false)`: fx 0, no scanlines/vignette, no tape-sound wobble; the
  menu + previews keep the tape look). TAPE FX switch + REW/FF/STILL/STOP buttons gone; the play bar is one
  play/pause button centred over a wide seek bar (tall hit area, click or drag; ←/→ = 5 s). MENU top left, the
  film's `info` (tapes.js, label → value) top right in the white OSD font; all of it shows at the start, fades after
  ~2.8 s while playing, comes back on mouse move / tap (stays while paused). End of the film = back to the menu.
- Background: flat soft black `--void: #0e0e11` behind the camcorder and around the intro (no blue glow, not #000).
- Play bar shorter (seek bar max 34em) with ⏮ ⏭ either side of play/pause: the film before / after in tapes.js order, across sections, wrapping round; the title card types (~0.7 s), then it plays (no camera move, already in).
- Volume in the play bar (right of ⏭): speaker = the site-wide mute (same as the SOUND chip), slider = the film's volume (a gain node in the tape-audio chain, so iPhones work too; `video.volume` only without WebAudio), saved as `mm8.vol`. ↑/↓ = ±10%. Dragging it up unmutes.
- MENU (top left) bigger (1.6em). EXIT with a pixel exit icon at the left end of the button row: stops the film and backs out to the menu (MENU keeps the film playing under the menu).
