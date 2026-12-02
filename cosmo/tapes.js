// ALL site content lives here. Swap the placeholders for the real creator + real films.
// Video files: H.264 MP4 in assets/tapes/. 640×480 @ ~1.5 Mbps is plenty — VHS only resolves ~240 lines.
// `dur` = exact seconds (ffprobe -v error -show_entries format=duration -of csv=p=0 file.mp4).

export const CREATOR = {
  name: 'MAX MUSTERMANN',          // placeholder identity
  brand: 'MUSTERMANN',             // printed on the camcorder body like a manufacturer name
  monogram: 'MM',
  model: 'MM-8',
  roles: 'VIDEOGRAF · DIRECTOR · EDITOR',
  city: 'BERLIN',
  since: '1997',
  email: 'hello@maxmustermann.de',
  about: [
    'VIDEOGRAF · DIRECTOR · EDITOR',
    'BASED IN BERLIN — SHOOTING EVERYWHERE',
    '',
    'MUSIC VIDEOS / FASHION FILMS',
    'COMMERCIALS / EVENTS / BRAND FILMS',
    '',
    'CONCEPT → CAMERA → CUT → COLOR',
    'ONE PERSON, THE WHOLE TAPE.',
  ],
  contact: [
    { label: 'MAIL', value: 'HELLO@MAXMUSTERMANN.DE', href: 'mailto:hello@maxmustermann.de' },
    { label: 'INSTAGRAM', value: '@MAXMUSTERMANN', href: 'https://www.instagram.com/' },
    { label: 'VIMEO', value: 'VIMEO.COM/MAXMUSTERMANN', href: 'https://vimeo.com/' },
  ],
  // Hosted under a site that already has legal pages? Link them (relative to the domain root).
  // Set to null to show the built-in OSD legal panel below instead.
  legalLinks: { impressum: '/impressum.html', datenschutz: '/datenschutz.html' },
  // Built-in Impressum/Datenschutz — placeholders, MUST be replaced with the real legal entity if used.
  legal: {
    impressum: [
      'ANGABEN GEMÄSS § 5 DDG',
      'MAX MUSTERMANN',
      'MUSTERSTRASSE 1',
      '10115 BERLIN',
      'HELLO@MAXMUSTERMANN.DE',
    ],
    datenschutz: [
      'DIESE SEITE SETZT KEINE COOKIES',
      'UND LÄDT KEINE EXTERNEN DIENSTE.',
      'LOKAL GESPEICHERT WERDEN NUR TON-',
      'UND EFFEKT-EINSTELLUNGEN (LOCALSTORAGE).',
    ],
  },
};

const PD = 'PLACEHOLDER FOOTAGE · PRELINGER ARCHIVES · PUBLIC DOMAIN';

export const TAPES = [
  { id: '01', title: 'RED COAT', kind: 'FASHION FILM', client: 'ATELIER ROUGE', year: 2026,
    role: 'DIRECTOR / DOP', src: 'assets/tapes/01-fashion.mp4', poster: 'assets/tapes/01-fashion.jpg',
    dur: 36.00, note: PD + ' — "MATCH YOUR MOOD" (1968)' },
  { id: '02', title: 'WHITEWALLS', kind: 'AUTOMOTIVE', client: 'MOTORWERK', year: 2025,
    role: 'DOP / EDIT', src: 'assets/tapes/02-automotive.mp4', poster: 'assets/tapes/02-automotive.jpg',
    dur: 36.04, note: PD + ' — "THE CORVAIR IN ACTION" (1960)' },
  { id: '03', title: 'KREWE', kind: 'EVENT FILM', client: 'VENUS PARADE', year: 2025,
    role: 'CAMERA / EDIT', src: 'assets/tapes/03-carnival.mp4', poster: 'assets/tapes/03-carnival.jpg',
    dur: 38.04, note: PD + ' — NEW ORLEANS CARNIVAL (1941)' },
  { id: '04', title: 'FORM FOLLOWS', kind: 'BRAND FILM', client: 'HAUS MODERN', year: 2024,
    role: 'DIRECTOR / EDIT', src: 'assets/tapes/04-design.mp4', poster: 'assets/tapes/04-design.jpg',
    dur: 40.04, note: PD + ' — "AMERICAN LOOK" (1958)' },
  { id: '05', title: 'PREMIERE NIGHT', kind: 'LAUNCH FILM', client: 'NEW WORLD MOTORS', year: 2024,
    role: 'EDIT / COLOR', src: 'assets/tapes/05-premiere.mp4', poster: 'assets/tapes/05-premiere.jpg',
    dur: 36.00, note: PD + ' — "A WONDERFUL NEW WORLD OF FORDS" (1960)' },
];
