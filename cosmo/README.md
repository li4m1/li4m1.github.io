# cosmo.sol — the portfolio camcorder

A video portfolio that *is* a late-90s Handycam-style camcorder (homage: no real brand, logo or model
number). The intro film loops near full-screen, framed like a viewfinder, with the yellow pixel title
"cosmo.sol / productions". A click pulls back out of the picture with the camcorder already around it, into the operator's view:
the flip-out LCD square-on (left of centre on wide windows, the silver body with its buttons on the right), blue with
MENU in yellow for a moment, then a camcorder-style MENU (sections in the icon column, their films in the list). Pick a
film: its title card writes itself in on the blue LCD, then the camera moves in until the screen fills the window and
the film starts, with only a play bar that hides while you watch. Click the picture: the camera moves back out, the
film keeps playing under the menu. On a phone (portrait) the camcorder is turned on its side: the screen stands
upright and the body lies along the bottom.
Design spec + research: `BRIEF.md` (v2.x sections at the end).

## Run locally

Needs a server with **HTTP Range** support (video seeking). `python3 -m http.server` won't do.

```
npx http-server -p 8080      # from this folder → http://localhost:8080/
```

## Edit content: `tapes.js` only

- `CREATOR`: name, `boot` (title over the intro), `intro` (the looping intro film, muted), about lines,
  contact links, `email` (null = no MAIL entry), `legalLinks` (paths to the host site's Impressum/Datenschutz;
  `null` = built-in OSD panel).
- `SECTIONS`: the menu's icon column (MUSIC VIDEO / COMMERCIAL / PERSONAL / UPCYCLING / PICTURES / ETC).
  `icon` must exist in index.html (`#i-…`).
- `TAPES`: one per film: `id, section, title, client, year, role, src, poster, dur, note`.
- `info` on a tape (optional): the lines top right while it plays, label → value in order, e.g. `{ ARTIST: '…', CLIENT: '…', DATE: '…' }`.
- `PICTURES`: stills for PICTURES (shown clean, no tape artefacts). Currently the film posters as placeholders.

Add a film: encode it small (tape only resolves ~240 lines, so the longest side at 640 px is plenty) with a
short keyframe interval so REW/scrub stay snappy (vertical clips: swap to `scale=-2:640`):

```
ffmpeg -i in.mov -vf "scale=640:-2,format=yuv420p" -c:v libx264 -preset medium -crf 27 -maxrate 1000k \
  -bufsize 2000k -g 48 -fpsmax 30 -c:a aac -b:a 112k -ac 2 -movflags +faststart assets/films/name.mp4
ffmpeg -ss 30 -i assets/films/name.mp4 -frames:v 1 -q:v 4 assets/films/name.jpg     # poster
ffprobe -v error -show_entries format=duration -of csv=p=0 assets/films/name.mp4      # → dur
```

The 28 films of 2026-12-03 came from cosmo.sol's "Website" Drive folder (originals unpacked on the 2TB drive in
"cosmo.sol website (2026-12-03)"): ~4.6 GB of mostly 4K → 166 MB here.

Videos must be **own files, same-origin** (or served with CORS + `crossorigin`): WebGL and the WebAudio
tape chain can't read cross-origin video. YouTube/Vimeo links can't go through the VHS look.

## Controls

| Where | Input |
|---|---|
| Intro | click / tap anywhere, Enter / Space / S |
| Menu | ▲▼ in a column, ◀ ▶ switch icons ↔ list, Enter / click / tap = play, or open / close a client folder |
| Film (moved in) | plays clean (no tape effects). ⏮ ⏭ beside play/pause = previous / next film (tapes.js order, wraps). Speaker + volume slider at the right (↑ / ↓ = volume). EXIT at the left = stop the film, back to the menu. MENU (top left) / click the picture / Esc = back out (keeps playing); on a phone a tap shows / hides the controls. Play/pause button or Space/K, seek bar (click or drag), → / L and ← / J = 5 s. The film's `info` shows top right. Controls + info fade after ~3 s, come back on mouse move / tap. End of the film = back to the menu |
| Pictures | ◀ ▶, Enter opens, Esc = index → back out |
| Anywhere | M mute, N night vision (UI only: yellow → green, text + blue field → pink) |

Share links: `…/#/tape/03`, `#/pictures`, `#/about`, `#/menu/commercial`, `#/contact`.

## Files

| File | Role |
|---|---|
| `app.js` | state machine (vf → deck ⇄ moving ⇄ zoom), LCD pinning, menu, play, pictures, routing |
| `camcorder.js` | the camcorder = cut-out photo `assets/camcorder.png` on a 2D canvas (screen opening = where `#screen` is pinned), the one camera move (in/out) |
| `vhs.js` | the tape: one WebGL pass (YIQ luma/chroma split, chroma smear+delay, ringing, TBC wobble, snow; menu + previews only, films play clean) |
| `sfx.js` | every sound synthesized in WebAudio + the tape-audio chain (wow/flutter, band-limit, hiss) |
| `tapes.js` | all content |
| `vendor/` | Three.js 0.170.0 (MIT), vendored, so no CDN requests |

How the screen sits on the 3D LCD: the `#screen` DOM element is mapped onto the LCD's four projected corners
with a CSS `matrix3d` homography every frame (`quadMatrix` in app.js); at rest it is re-laid out at its
on-screen size so text stays crisp, during the camera move it only scales. The screen CSS uses container
units (`cqw/cqh`), so the pages scale with the LCD.

No build step, no cookies, no external requests (localStorage only: mute, night vision).
`prefers-reduced-motion` skips the camera move and the rolling noise.

## Credits / placeholders

- Font: VCR OSD Mono by Riciery Leal (free).
- Intro: cosmo.sol's "website intro test" (audio removed: it only ever plays muted).
- Films: cosmo.sol's own work. Titles are cleaned from their file names; two had none ("EDIT 2025/2026" =
  `copy_5BDE…MOV` and an Instagram `SaveClip.App_…` download). Year = the source file's date. No client/role credits yet.
- PICTURES: frames from the music videos + clothing films stand in until real photos arrive.
- Instagram handle `@cosmo.sol` is taken from the brief, unverified.
