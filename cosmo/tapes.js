// ALL site content lives here: cosmo.sol's films, sorted the way the Website folders on their Drive are.
// Video files: H.264 MP4 in assets/films/, longest side 640 px, ~1 Mbps — tape only resolves ~240 lines.
// `dur` = exact seconds (ffprobe -v error -show_entries format=duration -of csv=p=0 file.mp4).

export const CREATOR = {
  name: 'cosmo.sol',
  model: 'CS-210E',                // printed on the camcorder (homage plate, not a real model number)
  roles: 'VIDEOGRAF',
  // the title over the intro film (and the LCD's power-on card)
  boot: ['cosmo.sol', 'productions'],
  intro: 'assets/intro.mp4',       // loops muted behind the viewfinder; ~720 px square is plenty
  email: null,                     // set an address to add MAIL to ETC + ABOUT
  about: [
    'cosmo.sol',
    '"VIDEOGRAF"',
    '',
    'MUSIC VIDEOS · CLOTHING',
    'LIVE SHOWS · EDITS · REELS',
    '',
    'SHOT ON TAPE.',
    'CUT BY HAND.',
  ],
  contact: [
    { label: 'INSTAGRAM', value: '@COSMO.SOL', href: 'https://www.instagram.com/cosmo.sol/' },
  ],
  // Hosted under a site that already has legal pages? Link them (relative to the domain root).
  // Set to null to show the built-in OSD legal panel below instead.
  legalLinks: { impressum: '/impressum.html', datenschutz: '/datenschutz.html' },
  // Built-in Impressum/Datenschutz — placeholders, MUST be replaced with the real legal entity if used.
  legal: {
    impressum: [
      'ANGABEN GEMÄSS § 5 DDG',
      'NAME',
      'STRASSE',
      'PLZ ORT',
      'MAIL',
    ],
    datenschutz: [
      'DIESE SEITE SETZT KEINE COOKIES',
      'UND LÄDT KEINE EXTERNEN DIENSTE.',
      'LOKAL GESPEICHERT WERDEN NUR TON-',
      'UND NACHTSICHT-EINSTELLUNG (LOCALSTORAGE).',
    ],
  },
};

// The camcorder menu: one icon per section, like the old CAMERA SET / LCD SET / ETC pages.
// `icon` = a symbol id in index.html (#i-<icon>); short words (9:16, ETC) are pixel symbols too.
export const SECTIONS = [
  { id: 'music', label: 'MUSIC VIDEO', icon: 'note' },
  { id: 'clothing', label: 'FASHION', icon: 'shirt' },
  { id: 'live', label: 'SHOW', icon: 'mic' },
  { id: 'edits', label: 'EDITS', icon: 'cut' },
  { id: 'bestof', label: 'BEST OF', icon: 'star' },
  { id: 'reel', label: 'REEL', icon: '916' },
  { id: 'pictures', label: 'PICTURES', icon: 'photo' },
  { id: 'etc', label: 'ETC', icon: 'etc' },
];

// One object per film, newest first within a section. `section` = a SECTIONS id. Generated from the encode manifest.
// `client` (optional) = the client's folder in the menu; films without one are listed loose under the folders.
// `info` (optional) = the lines top right while the film plays, label → value in that order, e.g.
//   info: { ARTIST: 'LUCI GIDI', CLIENT: 'XYZ RECORDS', DATE: '03.2025', ROLE: 'DIRECTED + EDITED' },
// without it the player shows the client (if any) + year.
export const TAPES = [
  { id: '01', section: 'music', title: 'VITTEL', year: 2026, dur: 115.80,
    src: 'assets/films/mv-vittel-musikvideo-done.mp4', poster: 'assets/films/mv-vittel-musikvideo-done.jpg' }, // MV/Vittel musikvideo done.m4v
  { id: '02', section: 'music', title: 'FÜR DIE STADT', year: 2026, dur: 172.13,
    src: 'assets/films/mv-fur-die-stadt.mp4', poster: 'assets/films/mv-fur-die-stadt.jpg' }, // MV/Für die stadt FINAL VERSION.mp4
  { id: '03', section: 'music', title: 'BLOOCKSOUND', year: 2026, dur: 155.20,
    src: 'assets/films/mv-bloocksound-v3.mp4', poster: 'assets/films/mv-bloocksound-v3.jpg' }, // MV/BloockSound v3.mp4
  { id: '04', section: 'music', title: 'SIDO2008', year: 2026, dur: 129.00,
    src: 'assets/films/mv-sido2008-4k-v2.mp4', poster: 'assets/films/mv-sido2008-4k-v2.jpg' }, // MV/Sido2008 4k v2.mov
  { id: '05', section: 'music', title: 'BIG 50 FREESTYLE', year: 2025, dur: 121.53,
    src: 'assets/films/mv-big-50-freestyle-musikvideo.mp4', poster: 'assets/films/mv-big-50-freestyle-musikvideo.jpg' }, // MV/Big 50 Freestyle Musikvideo.mov
  { id: '06', section: 'music', title: 'LUCI GIDI · ASPHALT 2', year: 2025, dur: 145.77,
    src: 'assets/films/mv-luci-gidi-aspahlt-2-ohne-fehler.mp4', poster: 'assets/films/mv-luci-gidi-aspahlt-2-ohne-fehler.jpg' }, // MV/Luci Gidi Aspahlt 2 ohne fehler.mov
  { id: '07', section: 'clothing', client: 'ELSTAR', title: 'ELSTAR BERLIN', year: 2026, dur: 19.37,
    src: 'assets/films/clothing-elstar-berlin-vinal-logo-version.mp4', poster: 'assets/films/clothing-elstar-berlin-vinal-logo-version.jpg' }, // Clothing/Elstar Berlin Vinal logo version !.mp4
  { id: '08', section: 'clothing', client: 'ELSTAR', title: 'ELSTAR PARIS', year: 2026, dur: 18.40,
    src: 'assets/films/clothing-elstar-paris-v2.mp4', poster: 'assets/films/clothing-elstar-paris-v2.jpg' }, // Clothing/Elstar Paris V2.m4v
  { id: '09', section: 'live', title: 'AFTERMOVIE 21.11', year: 2026, dur: 66.86,
    src: 'assets/films/liveshow-aftermovie-show-21-11-4k.mp4', poster: 'assets/films/liveshow-aftermovie-show-21-11-4k.jpg' }, // LiveShow/Aftermovie show 21.11 4k.m4v
  { id: '10', section: 'live', title: 'HALLOWEEN 2K26', year: 2026, dur: 31.30,
    src: 'assets/films/liveshow-halooween-2k26.mp4', poster: 'assets/films/liveshow-halooween-2k26.jpg' }, // LiveShow/HALOOWEEN 2k26.m4v
  { id: '11', section: 'live', title: 'MASI · TFELD', year: 2026, dur: 30.20,
    src: 'assets/films/liveshow-masi-tfeld-edit.mp4', poster: 'assets/films/liveshow-masi-tfeld-edit.jpg' }, // LiveShow/masi tfeld edit.mov
  { id: '12', section: 'live', title: 'MGR26', year: 2026, dur: 90.52,
    src: 'assets/films/liveshow-mgr26-edit-v1.mp4', poster: 'assets/films/liveshow-mgr26-edit-v1.jpg' }, // LiveShow/MGR26 Edit V1.mov
  { id: '13', section: 'live', title: 'CHACY RELEASE PARTY', year: 2026, dur: 31.96,
    src: 'assets/films/liveshow-bp-chacy-release-party.mp4', poster: 'assets/films/liveshow-bp-chacy-release-party.jpg' }, // LiveShow/bp chacy release party .mov
  { id: '14', section: 'live', title: 'LUGATTI · RBF', year: 2025, dur: 36.93,
    src: 'assets/films/liveshow-lugatti-rbf-reel2.mp4', poster: 'assets/films/liveshow-lugatti-rbf-reel2.jpg' }, // LiveShow/Lugatti RBF reel2.mov
  { id: '15', section: 'live', title: 'ZEITFANG · RBF', year: 2025, dur: 79.27,
    src: 'assets/films/liveshow-zeitfang-rbf-2.mp4', poster: 'assets/films/liveshow-zeitfang-rbf-2.jpg' }, // LiveShow/zeitfang RBF 2.mov
  { id: '16', section: 'live', title: 'OGK', year: 2025, dur: 53.83,
    src: 'assets/films/liveshow-ogk-tiktok.mp4', poster: 'assets/films/liveshow-ogk-tiktok.jpg' }, // LiveShow/ogk tiktok.mov
  { id: '17', section: 'edits', title: 'EDIT 2026', year: 2026, dur: 110.27,
    src: 'assets/films/edits-saveclip-2026.mp4', poster: 'assets/films/edits-saveclip-2026.jpg' }, // Edits/SaveClip.App_AQMTwzzPJNInfsAjRduknh71kX0F-fHaOx5SMwJD8J9roNnjR0H8rIBYyp22SG1bueBeSCK5zsqPkTcrRG6MS7nYZGpQehQO6LwuiwQ.mp4
  { id: '18', section: 'edits', title: 'MEXI', year: 2026, dur: 30.50,
    src: 'assets/films/edits-mexi-edit.mp4', poster: 'assets/films/edits-mexi-edit.jpg' }, // Edits/mexi edit.M4V
  { id: '19', section: 'edits', title: 'PARIS RECAP 26', year: 2026, dur: 84.01,
    src: 'assets/films/edits-paris-recap-26.mp4', poster: 'assets/films/edits-paris-recap-26.jpg' }, // Edits/Paris recap 26.mp4
  { id: '20', section: 'edits', title: 'CHACY · PARIS 26', year: 2026, dur: 162.37,
    src: 'assets/films/edits-chacy-paris-26-v2.mp4', poster: 'assets/films/edits-chacy-paris-26-v2.jpg' }, // Edits/chacy paris 26 v2.mov
  { id: '21', section: 'edits', title: 'REISE RECAP', year: 2026, dur: 66.11,
    src: 'assets/films/edits-recap-reise-v1.mp4', poster: 'assets/films/edits-recap-reise-v1.jpg' }, // Edits/recap reise v1.mov
  { id: '22', section: 'edits', title: 'EDIT 2025', year: 2025, dur: 27.35,
    src: 'assets/films/edits-copy-2025.mp4', poster: 'assets/films/edits-copy-2025.jpg' }, // Edits/copy_5BDE9F0E-9FF4-487B-BBBA-CED3A6501D14.MOV
  { id: '23', section: 'edits', title: 'SPLASH', year: 2025, dur: 67.50,
    src: 'assets/films/edits-splash-edit-finish.mp4', poster: 'assets/films/edits-splash-edit-finish.jpg' }, // Edits/splash edit finish.MOV
  { id: '24', section: 'bestof', title: 'BEST OF 2025', year: 2026, dur: 134.40,
    src: 'assets/films/best-of-year-2025-neu.mp4', poster: 'assets/films/best-of-year-2025-neu.jpg' }, // Best Of Year/2025 neu.MOV
  { id: '25', section: 'bestof', title: 'BEST OF 2024', year: 2025, dur: 104.32,
    src: 'assets/films/best-of-year-best-of-24.mp4', poster: 'assets/films/best-of-year-best-of-24.jpg' }, // Best Of Year/best of 24.m4v
  { id: '26', section: 'reel', title: 'YGT HÖRPROBE', year: 2026, dur: 21.52,
    src: 'assets/films/reel-ygt-horprobe.mp4', poster: 'assets/films/reel-ygt-horprobe.jpg' }, // Reel/ygt hörprobe.mov
  { id: '27', section: 'reel', title: 'FREDDISSON X COSMIA', year: 2025, dur: 29.93,
    src: 'assets/films/reel-freddisson-x-cosmia.mp4', poster: 'assets/films/reel-freddisson-x-cosmia.jpg' }, // Reel/Freddisson x Cosmia.mov
  { id: '28', section: 'reel', title: 'OGC · GÖRLI DACH', year: 2025, dur: 16.83,
    src: 'assets/films/reel-ogc-gorli-dach.mp4', poster: 'assets/films/reel-ogc-gorli-dach.jpg' }, // Reel/ogc görli dach vertikal.mov
];

// PICTURES: stills, shown clean (camcorder "memory" mode, no tape artefacts).
// shortcut: frames from the music videos + clothing films stand in until cosmo.sol sends real photos.
export const PICTURES = TAPES.filter((t) => t.section === 'music' || t.section === 'clothing').map((t) => ({ src: t.poster, caption: t.title }));
