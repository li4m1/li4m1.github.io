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
