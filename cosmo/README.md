# MM-8 — the showreel camcorder

A video-creator portfolio that *is* a 1990s camcorder. Power it on, the LCD flips open,
the camera dives into the screen, and the work plays back off tape through a real-time
VHS signal shader. Full design spec: `BRIEF.md`.

## Run locally

Needs a server with **HTTP Range** support (video seeking). `python3 -m http.server` won't do.

```
npx http-server -p 8080      # from this folder → http://localhost:8080/
```

## Edit content: `tapes.js` only

- `CREATOR`: name, brand printed on the camcorder, monogram, bio lines, contact links,
  `legalLinks` (paths to the host site's Impressum/Datenschutz; `null` = built-in OSD panel).
- `TAPES`: one object per film: `id, title, kind, client, year, role, src, poster, dur, note`.

Add a film: encode it small (VHS only resolves ~240 lines, so 640 px wide is plenty) with a short
keyframe interval so REW/scrub stay snappy:

```
ffmpeg -i in.mov -vf "scale=640:-2,format=yuv420p" -c:v libx264 -preset slow -crf 22 -g 24 \
  -c:a aac -b:a 96k -movflags +faststart assets/tapes/06-name.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 assets/tapes/06-name.mp4   # → dur
```

Videos must be **same-origin** (or served with CORS + `crossorigin`): WebGL and the WebAudio
tape chain can't read cross-origin video. YouTube/Vimeo embeds can't go through the shader.

## Controls

| Where | Input |
|---|---|
| Standby | click the camcorder / `PRESS POWER` / Enter / P |
| Intro | `SKIP INTRO`, Esc |
| Menu | ▲▼ or hover, Enter/click = OK. Touch: tap = preview, tap again = play |
| Play | Space/K play·still, → / L FF, ← / J REW, Esc/S stop, F tape FX (LIGHT / HEAVY / CLEAN), scrub bar |
| Anywhere | M mute |

Share one film: `…/#/tape/03` (also `#/menu`, `#/about`, `#/contact`).

## Files

| File | Role |
|---|---|
| `app.js` | state machine: loading → standby → intro → screen ⇄ eject, OSD, transport, routing |
| `camcorder.js` | Three.js camcorder (procedural), LCD canvas, power-on/dive/eject choreography |
| `vhs.js` | the tape: one WebGL pass (YIQ luma/chroma split, chroma smear+delay, ringing, TBC wobble, tracking, head-switch, dropouts, snow/V-roll, STILL/FF/REW) |
| `sfx.js` | every sound synthesized in WebAudio + the tape-audio chain (wow/flutter, band-limit, hiss) |
| `tapes.js` | all content |
| `vendor/` | Three.js 0.170.0 (MIT), vendored, so no CDN requests |

No build step, no cookies, no external requests (localStorage only: mute + FX level).
`prefers-reduced-motion` skips the 3D choreography and rolling noise.

## Credits / placeholders

- Font: VCR OSD Mono by Riciery Leal (free; public-domain/OFL category on dafont).
- Placeholder films: Prelinger Archives via archive.org, public domain. "Match Your Mood" (1968),
  "The Corvair in Action" (1960), New Orleans Carnival amateur film (1941), "American Look" (1958),
  "A Wonderful New World of Fords" (1960). Titles/clients/roles in `tapes.js` are **invented placeholders**.
- Identity "MAX MUSTERMANN" is a placeholder; swap in `tapes.js`.
