// ─── Site-wide config ────────────────────────────────────────────────────────
// Edit this file to update content across the whole site.

export const SITE = {
  name: 'ALSA',
  fullName: 'Auckland Lankan Students Association',
  description:
    "The student-run club for Sri Lankan students at the University of Auckland. Avurudu, the cricket match against AUIS, stein nights and a lot of kiribath. Everyone is welcome.",
  email: 'uoa.alsa2020@gmail.com',
  instagram: 'https://instagram.com/uoa.alsa',
  instagramHandle: '@uoa.alsa',
  facebook: 'https://facebook.com/alsanz',
  location: 'Auckland, New Zealand',
  committeeYear: '2026',   // the year of the committee in TEAM below; change it when they do
  // Replace with your Stripe publishable key from Stripe Dashboard → Developers → API Keys
  stripeKey: 'pk_test_51TQJK7KtECflMRWtFDN5ENA7AaCY6U4nqrNOeumNi0UVtcKCrv30FOkujDmfp4j33qbrq9at1dioXMN0abHrvLMy00lT3HUDlp',
  // Paste your Google Apps Script web app URL here after deploying (see README / setup instructions)
  sheetsUrl: 'https://script.google.com/macros/s/AKfycbxKThZaBCGeq5E6BxbIqo5DotExV4JqXub_TW2Nqgn52vGF6hZb4LpYXwWVGt_Ewp6s/exec',
};

// ─── Navigation ──────────────────────────────────────────────────────────────
export const NAV_LINKS = [
  { label: 'About', href: '#about' },
  { label: 'Events', href: '#events' },
  { label: 'Gallery', href: '#gallery' },
  { label: 'Team', href: '#team' },
  { label: 'Contact', href: '#contact' },
];

// Every section the page scrolls through, in page order. The nav highlights a link only when
// the section in view is one of NAV_LINKS; on the others (join, faq, ...) nothing is lit.
export const PAGE_SECTIONS = ['home', 'about', 'events', 'gallery', 'join', 'faq', 'team', 'sponsors', 'contact'];

// ─── Hero: the scroll story ───────────────────────────────────────────────────
// HERO_CHAPTERS: the big words as the hero scrolls. Every title is THREE short lines separated by "|"
// (phones stack them; the desktop card runs them together), and `accent` is the number of the line shown in
// gold (0 is the first). Keep each line short (about nine characters) so it fits a phone at poster size.
// `text` is the line under the title ('' means SITE.description); `short` is the version phones show.
export const HERO_CHAPTERS = [
  { title: 'A home|away from|home.',      accent: 1, text: '', short: 'The student-run club for Sri Lankan students at the University of Auckland.' },
  { title: 'Meet|your|people.',           accent: 1, text: 'Seniors who remember their first week look out for new arrivals.' },
  { title: 'Celebrate|with|us.',          accent: 1, text: 'Avurudu games, Raaga on stage and kiribath.' },
  { title: 'Cricket,|futsal,|karaoke.',   accent: 1, text: 'Plus the match against AUIS, and a stein or two.' },
  { title: 'Come|along|too.',             accent: 1, text: 'Full membership is NZD $10 a year. Social is free.' },
];

// HERO_WALL: four columns of photographs that drift past the card (phones show the first three). The
// photos can be from any year. Each of the 24 slots is a DIFFERENT photograph: a file in src/Photos that starts with "hero-".
// `ar` is the tile's shape: 4 / 5 (portrait), 1 / 1 (square) or 4 / 3 (landscape). Pick bright, busy shots,
// big groups in landscape. Keep six tiles per column, and keep each column's shapes adding up to at least
// 6.2 (portrait 1.25, square 1, landscape 0.75) so the columns always cover the screen.
const P = '4 / 5', S = '1 / 1', L = '4 / 3';
const TILE = {
  futsalCrowd:   { photo: 'hero-futsal-crowd.jpg',    ar: L, alt: 'The whole futsal turnout lined up on the rooftop court, about sixty people in red, white and black' },
  futsalCircle:  { photo: 'hero-futsal-circle.jpg',   ar: S, alt: 'A circle of ALSA members on the futsal court listening to a speaker with a microphone' },
  futsal:        { photo: 'hero-futsal.jpg',          ar: P, alt: 'Futsal players cheering with their arms raised' },
  futsalStands:  { photo: 'hero-futsal-stands.jpg',   ar: S, alt: 'A crowd of futsal players and ALSA members mingling beside the registration table' },
  futsalPlayers: { photo: 'hero-futsal-players.jpg',  ar: P, alt: 'Futsal players in red shirts gathered round a speaker on the court' },
  cricket:       { photo: 'hero-cricket.jpg',         ar: P, alt: 'Cricketers in blue raising their bats in celebration' },
  cricketThree:  { photo: 'hero-cricket-three.jpg',   ar: S, alt: 'Three ALSA members in hoodies smiling at the cricket day' },
  cricketWalk:   { photo: 'hero-cricket-walk.jpg',    ar: S, alt: 'Three ALSA cricketers in blue walking off the pitch in the sun' },
  basketball:    { photo: 'hero-basketball.jpg',       ar: L, alt: 'A ten-person ALSA basketball team in colourful jerseys posing with the ball (2023 tournament)' },
  meetCircle:    { photo: 'hero-meet-circle.jpg',     ar: L, alt: 'A big circle of students playing a game under the trees at the Meet and Greet' },
  meetReaders:   { photo: 'hero-meet-readers.jpg',    ar: P, alt: 'Students in a close group reading cards together at the Meet and Greet' },
  meetGirls:     { photo: 'hero-meet-girls.jpg',      ar: S, alt: 'Four friends posing together with the Meet and Greet crowd behind them' },
  flag:          { photo: 'hero-flag.jpg',            ar: P, alt: 'Two ALSA members holding up the Sri Lankan flag at the Meet and Greet' },
  flagTrio:      { photo: 'hero-flag-trio.jpg',       ar: L, alt: 'Three ALSA members holding the Sri Lankan flag in front of the Meet and Greet crowd' },
  threeGuys:     { photo: 'hero-three-guys.jpg',      ar: P, alt: 'Three ALSA members smiling together, one in a Sri Lanka cricket shirt' },
  waka:          { photo: 'hero-waka.jpg',            ar: P, alt: 'Two ALSA members in life jackets on the beach before the waka ama race' },
  wakaCrew:      { photo: 'hero-waka-crew.jpg',       ar: S, alt: 'ALSA members in bright life jackets holding paddles, laughing before the waka ama race' },
  wakaCrowd:     { photo: 'hero-waka-crowd.jpg',      ar: S, alt: 'A huddle of ALSA members in life jackets at the waka ama race' },
  wakaBoats:     { photo: 'hero-waka-boats.jpg',      ar: L, alt: 'A waka ama crew paddling across the harbour with the city behind' },
  wakaBeach:     { photo: 'hero-waka-beach.jpg',      ar: S, alt: 'Two ALSA members in life jackets smiling on the beach' },
  wakaPaddles:   { photo: 'hero-waka-paddles.jpg',    ar: P, alt: 'A crowd of paddlers in life jackets on the sunny waka ama race grounds' },
  bouquet:       { photo: 'hero-bouquet.jpg',         ar: P, alt: 'Three ALSA members holding the bouquets they made' },
  bouquetCrowd:  { photo: 'hero-bouquet-crowd.jpg',   ar: S, alt: 'ALSA members crowded round a table making flower bouquets' },
  cricket2022:   { photo: 'hero-cricket-2022.jpg',    ar: P, alt: 'Two ALSA cricketers in blue jerseys laughing together (2022 match against AUIS)' },
};
export const HERO_WALL = [
  [TILE.futsalCrowd, TILE.flag,      TILE.wakaCrew,  TILE.cricket,   TILE.basketball, TILE.cricket2022],
  [TILE.meetCircle,  TILE.futsal,    TILE.wakaCrowd, TILE.threeGuys, TILE.futsalStands, TILE.wakaPaddles],
  [TILE.bouquet,     TILE.futsalCircle, TILE.wakaBoats, TILE.cricketWalk, TILE.waka,    TILE.meetGirls],
  [TILE.wakaBeach,   TILE.flagTrio,  TILE.bouquetCrowd, TILE.futsalPlayers, TILE.meetReaders, TILE.cricketThree],
];

// ─── About pillars ───────────────────────────────────────────────────────────
export const PILLARS = [
// icon: key into the PILLAR_ICONS map in About.jsx (custom SVG line icons)
  {
    icon: 'lamp',
    title: 'Culture',
    text: 'Avurudu games, Raaga on stage and kiribath. The things you would be doing at home this time of year, done here.',
  },
  {
    icon: 'people',
    title: 'Someone who has been there',
    text: 'Seniors who remember their own first week look out for the people just arriving, so nobody starts uni in a new country on their own.',
  },
  {
    icon: 'cap',
    title: 'Study',
    text: 'Study groups, course advice and career leads from students a year or two ahead of you.',
  },
  {
    icon: 'cricket',
    title: 'Sport and nights out',
    text: 'The cricket match against AUIS, futsal, karaoke you might regret and steins you won\'t.',
  },
];

// ─── Events ───────────────────────────────────────────────────────────────────
// id:            unique stable string (e.g. 'meet-greet-2026'). Used to dedupe email blasts —
//               never reuse an id, never change it after a blast has been sent.
// dateISO:       YYYY-MM-DD — drives the upcoming/past split automatically.
// poster:        filename of the event poster inside src/event posters/ (square Instagram-post style works best).
// eventbriteUrl: paste the Eventbrite event link if the event is ticketed — hovering the poster reveals a Buy Tickets overlay,
//               clicking opens Eventbrite in a new tab. Leave as '' for free/non-ticketed events.
// tickets:      optional array of ticket tiers shown directly on the event card, e.g.
//                 [{ name: 'ALSA Member', price: 15 }, { name: 'Non-member', price: 20 }]
//               Use `note` instead of `price` for non-numeric tiers (e.g. { name: 'Door sales', note: 'Cash only' }).
//               Leave undefined or [] to hide the price list. Buying still happens on Eventbrite.
// notifyMembers: set to true and run `npm run notify` to email all opted-in members about this event.
//               Apps Script dedupes by id, so re-running notify after a blast is sent is a no-op.
export const EVENTS = [
  {
    id: 'meet-greet-2026',
    dateISO: '2026-03-19',
    date: '19 MAR',
    time: '6:00 PM',
    title: 'Meet and Greet',
    location: 'Albert Park, Mt Eden',
    tag: 'Social',
    description: 'The first hangout of the year. Meet the 2026 committee and a few people from your course before lectures get busy.',
    color: 'blue',
    poster: 'Meet & Greet Event poster 2026.jpg',
    eventbriteUrl: '',
    notifyMembers: false,
  },
  {
    id: 'avurudu-2026',
    dateISO: '2026-04-24',
    date: '24 APR',
    time: '6:00 PM',
    title: 'Sinhala & Tamil New Year: Avurudu 2026',
    location: 'B201 Atrium (Arts Building), UoA',
    tag: 'Flagship',
    description: 'Kiribath, rabaan drumming and aluth avurudu games all evening. Our biggest night of the year.',
    color: 'gold',
    poster: 'New Years Poster 2026.jpg',
    eventbriteUrl: '',
    notifyMembers: false,
  },
  {
    id: 'sac-movie-night-2026',
    dateISO: '2026-05-16',
    date: '16 MAY',
    time: '7:00 PM',
    title: 'South Asian Club Movie Night',
    location: 'University of Auckland',
    tag: 'Collab',
    description: 'A film on the big screen with the South Asian Club, snacks included. Come on your own or bring a friend.',
    color: 'blue',
    poster: '',          // e.g. 'movienight.jpg' inside src/event posters/
    eventbriteUrl: '',    // paste Eventbrite event URL here when ticketed
    tickets: [
      { name: 'ALSA Member', price: 10 },
      { name: 'Non-member', price: 15 },
    ],
    notifyMembers: false,
    hidden: true,
  },
];

// ─── Team / Committee ─────────────────────────────────────────────────────────
// face: where the person's face is in their photo, so the site can cut a round portrait around it.
//   x = how far across the face's centre is (0 = left edge, 100 = right edge)
//   y = how far down the face's centre is (0 = top, 100 = bottom)
//   size = how wide the face is, as a % of the photo's width (a selfie is ~40, a full-length shot ~8)
//   The portrait is cut from the full-size photo when the site builds, so it stays sharp.
//   New member? Open their photo, estimate the three numbers, then check it in `npm run dev`.
// crop: only used when a member has no `face` yet. A CSS object-position value ("center top",
//   "30% 10%") that picks which part of the photo shows inside the circle.
export const TEAM = [
  { name: 'Binuk',     role: 'President',             group: 'Executive Committee', photo: 'Binuk.jpg',     accent: '#F5B800', crop: 'center 50%', face: { x: 51, y: 52, size: 21 } },
  { name: 'Kalishika', role: 'Vice President',        group: 'Executive Committee', photo: 'Kalshika.JPG',  accent: '#F5B800', crop: 'center top', face: { x: 37, y: 25, size: 50 } },
  { name: 'Thisas',    role: 'Secretary',             group: 'Executive Committee', photo: 'Thisas.jpg',    accent: '#F5B800', crop: 'center top', face: { x: 52, y: 36, size: 11 } },
  { name: 'Lakindu',   role: 'Marketing Manager',     group: 'Managers',   photo: 'Lakindu.jpg',   accent: '#F5B800', crop: '100% 50%', face: { x: 21, y: 43, size: 7 } },
  { name: 'Shazana',   role: 'Events Manager',        group: 'Managers',   photo: 'Shazana.jpeg',  accent: '#F5B800', crop: 'center top', face: { x: 49, y: 29, size: 9 } },
  { name: 'Dinith',    role: 'Finance Manager',       group: 'Managers',   photo: 'Dinith.jpeg',   accent: '#F5B800', crop: 'center top', face: { x: 49, y: 34, size: 15 } },
  { name: 'Mahimi',    role: 'Events Co-ordinator',   group: 'Committee', photo: 'Mahimi.JPG',    accent: '#2255cc', crop: 'center top', face: { x: 53, y: 27, size: 21 } },
  { name: 'Ravindu',   role: 'Events Co-ordinator',   group: 'Committee', photo: 'Ravindu.jpeg',  accent: '#2255cc', crop: 'center top', face: { x: 41, y: 57, size: 9 } },
  { name: 'Misha',     role: 'Graphic Designer',      group: 'Committee', photo: 'Misha.jpg',     accent: '#2255cc', crop: 'center', face: { x: 50, y: 48, size: 14 } },
  { name: 'Sharon',    role: 'Graphic Designer',      group: 'Committee', photo: 'Sharon.jpeg',   accent: '#2255cc', crop: 'center', face: { x: 47, y: 44, size: 30 } },
  { name: 'Riveen',    role: 'Treasurer',             group: 'Committee', photo: 'Riveen.JPG',    accent: '#2255cc', crop: 'center top', face: { x: 36, y: 36, size: 27 } },
  { name: 'Shakeel',   role: 'Treasurer',             group: 'Committee', photo: 'Shakeel.jpeg',  accent: '#2255cc', crop: '5% top', face: { x: 33, y: 45, size: 17 } },
  { name: 'Shenan',    role: 'Junior Representative', group: 'Junior Reps', photo: 'Shenan.jpg',   accent: '#2255cc', crop: 'center top', face: { x: 47, y: 43, size: 16 } },
  { name: 'Navik',     role: 'Junior Representative', group: 'Junior Reps', photo: 'Navik.jpg',    accent: '#2255cc', crop: 'center top', face: { x: 46, y: 26, size: 12 } },
  { name: 'Chethani',  role: 'Junior Representative', group: 'Junior Reps', photo: 'Chethani.jpg', accent: '#2255cc', crop: 'center top', face: { x: 52, y: 40, size: 13 } },
];

// ─── FAQ ──────────────────────────────────────────────────────────────────────
export const FAQ = [
  {
    q: 'Who can join ALSA?',
    a: 'Any student with a connection to Sri Lanka. No connection but you like the food and the music? You can join too. Undergrads, postgrads, PhD and exchange students and alumni are all welcome.',
  },
  {
    q: 'What\'s the difference between Full and Social membership?',
    a: 'Full is NZD $10 a year: every event, early registration, member discounts, an ALSA card and a vote at the AGM. Social is free: social events, the WhatsApp community and the monthly newsletter. Plenty of people start on Social and upgrade after their first event.',
  },
  {
    q: 'How many events do you run each year?',
    a: 'Usually 10 to 15. The big three are Avurudu, Raaga (our cultural night) and the food festival. Around them: cricket, welcome nights, study sessions and a stein or two.',
  },
  {
    q: 'Can businesses sponsor ALSA?',
    a: 'Yes. We work with Sri Lankan businesses, restaurants and brands around Auckland. Send a message through the contact form and we\'ll send you our sponsorship deck.',
  },
  {
    q: 'I haven\'t started at uni yet. Can I still join?',
    a: 'Yes. You don\'t need a student login: pick Social (it\'s free) and choose Not at uni yet. Questions before you arrive? Send us a message.',
  },
  {
    q: 'How do I pay, and do I get a receipt?',
    a: 'Full membership is paid by card on this page, through Stripe, and the receipt comes by email straight after. Social is free, so there is nothing to pay.',
  },
  {
    q: 'Can I get a refund?',
    a: 'Yes. Email uoa.alsa2020@gmail.com within 14 days of paying and, as long as you haven\'t been to a members-only event yet, we\'ll refund the full $10.',
  },
];

// ─── Sponsors ─────────────────────────────────────────────────────────────────
// photo: filename inside src/sponsors/ — leave blank if no image yet
export const SPONSORS = [
  { name: 'Aaraksha',         photo: 'Aaraskha.jpeg' },
  { name: 'Eco Air & Cargo',  photo: 'Eco Air & cargo.jpg' },
  { name: 'Sithari Cars',     photo: 'Sithari Cars.jpg' },
  { name: 'Sri Lanka NZ',     photo: 'SriLankaNZ.png' },
];

// ─── Gallery events ───────────────────────────────────────────────────────────
// photo:    paste the Google Drive direct image URL for the cover photo.
//   How to get it: right-click file in Drive → Share → Anyone with link → copy link.
//   Then change the URL from:
//     https://drive.google.com/file/d/FILE_ID/view
//   to:
//     https://drive.google.com/uc?export=view&id=FILE_ID
// albumUrl: link to the full Google Drive/Photos folder for this event.
// year:     used for the year-filter browser below the main grid.
// The first entry is displayed larger as the featured/most recent event.
export const GALLERY_EVENTS = [
  // ── 2026 ──────────────────────────────────────────────────────────────────
  // Dates were confirmed by the committee. albumUrl is the event's folder in the shared
  // PHOTOS folder on Drive.
  {
    title: 'Quiz Night 2026',
    date: '16 September 2026',
    year: 2026,
    photo: 'src/Covers/Quiz Night 2026.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/16yyGLlpyVjRz7fOGOtOjFiVo-cmepOFs?usp=sharing',
  },
  {
    title: 'Cricket Tri Series 2026',
    date: '12 September 2026',
    year: 2026,
    photo: 'src/Covers/Cricket Tri Series 2026.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1Y4lDWtTqG9VlYUnPgym1R3DYKfs4cybV?usp=sharing',
  },
  {
    title: 'Futsal 2026',
    date: '1 August 2026',
    year: 2026,
    photo: 'src/Covers/Futsal 2026.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/14EwzewyXrr9-iUTVyLlEEf2zItPaCATg?usp=sharing',
  },
  {
    title: 'Bouquet Making 2026',
    date: '5 June 2026',
    year: 2026,
    photo: 'src/Covers/Bouquet Making 2026.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1cxOC1ducG2dq77jgDJyUBcnS77J5TBdr?usp=sharing',
  },
  {
    title: 'New Year\'s 2026',
    date: '24 April 2026',
    year: 2026,
    photo: 'src/Covers/New Years 2026.JPG',
    albumUrl: 'https://drive.google.com/drive/folders/1G5zkrxuQQCXWQ7CB1ELq3iF9ZhjVXq2d?usp=drive_link',
  },
  {
    title: 'Waka Ama 2026',
    date: '21 March 2026',
    year: 2026,
    photo: 'src/Covers/Waka ama 2026.JPG',
    albumUrl: 'https://drive.google.com/drive/folders/1-wjy8PCuMxG_vYRcMI-x0a7mxz5KMys5?usp=drive_link',
  },
  {
    title: 'Meet & Greet 2026',
    date: '19 March 2026',
    year: 2026,
    photo: 'src/Covers/Meet & Greet 2026.png',
    albumUrl: 'https://drive.google.com/drive/folders/1KvPq9WpwWGN3aouM9NQvXsYaLqZDhD2L?usp=drive_link',
  },
  // ── 2025 ──────────────────────────────────────────────────────────────────
  {
    title: 'One Last Stein 2025',
    date: '9 October 2025',
    year: 2025,
    photo: 'src/Covers/Stein 2025.jpg',
    albumUrl: 'https://www.facebook.com/media/set/?set=a.122105249805051554&type=3&rdid=wcPqqDur6EEsX2hZ&share_url=https%3A%2F%2Fwww.facebook.com%2Fshare%2F1CQovLWwGv%2F%3Futm_source%3Dig%26utm_medium%3Dsocial%26utm_content%3Dlink_in_bio#',
  },
  {
    title: 'ALSA vs AUIS Cricket 2025',
    date: '21 September 2025',
    year: 2025,
    photo: 'src/Covers/ALSA vs AUIS Cricket 2025.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1Y4jBAwib2SpikPqohL4-ERHxTh26FKvE?usp=sharing',
  },
  {
    title: 'Futsal Tournament 2025',
    date: '24 August 2025',
    year: 2025,
    photo: 'src/Covers/Futsal Tournament 2025.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1_XnPlPDwBIuF52OzLH0GfCis8ra3zuRf?usp=sharing',
  },
  {
    title: 'New Year\'s 2025',
    date: '10 April 2025',
    year: 2025,
    photo: 'src/Covers/New Year\'s 2025.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1XzYyu85doL_qFkdn-67p_AEu8cSMsTPs?usp=sharing',
  },
  {
    title: 'Meet & Greet 2025',
    date: '13 March 2025',
    year: 2025,
    photo: 'src/Covers/Meet & Greet 2025.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1guWuNBB0sAniAPN8iqs9X8eRLHMVQeId?usp=sharing',
  },
  // ── 2024 ──────────────────────────────────────────────────────────────────
  {
    title: 'Into the Jungle 2024',
    date: '10 October 2024',
    year: 2024,
    photo: 'src/Covers/Stein 2024.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1TSpH-SA_d90ogWobg9iYQtWAD9rPCmNE?usp=sharing',
  },
  {
    title: 'ALSA vs AUIS Cricket 2024',
    date: '22 September 2024',
    year: 2024,
    photo: 'src/Covers/ALSA vs AUIS 2024.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1Fi_yw1JHrNOMOi9uNFf1jUlhTNxnBfqz?usp=sharing',
  },
  {
    title: 'Karaoke Night 2024',
    date: '24 July 2024',
    year: 2024,
    photo: 'src/Covers/Karoke Night 2024.jpg',
    albumUrl: '',
  },
  {
    title: 'New Year\'s 2024',
    date: '7 May 2024',
    year: 2024,
    photo: 'src/Covers/New Years 2024.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1p-y4HxmBtm3cS-Mqv6zF4AGgEsh1opDW?usp=sharing',
  },
  {
    title: 'Meet & Greet 2024',
    date: '6 March 2024',
    year: 2024,
    photo: 'src/Covers/Meet & Greet 2024.jpg',
    albumUrl: '',
  },
  // ── 2023 ──────────────────────────────────────────────────────────────────
  {
    title: 'Angels & Devils 2023',
    date: '28 September 2023',
    year: 2023,
    photo: 'src/Covers/Stein 2023.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1F9_FhpONUmC9ZpludoKwCkSQ88XBLXW0?usp=sharing',
  },
  {
    title: 'Netball & Basketball Tournament 2023',
    date: '23 July 2023',
    year: 2023,
    photo: 'src/Covers/Basketball 2023.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1xkYXo1ccdu_1ki3tsGAlsx3A97i7FoTR?usp=sharing',
  },
  {
    title: 'Baila Party 2023',
    date: '20 May 2023',
    year: 2023,
    photo: 'src/Covers/Baila party 2023.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1MC6x6JKu5DSX0UcTDdD-WrXwLemo4hPP?usp=sharing',
  },
  {
    title: 'New Year\'s 2023',
    date: '26 April 2023',
    year: 2023,
    photo: 'src/Covers/New Years 2023.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1nsC_tpxee731HY82oq9I1AYE6K1ByrQI?usp=sharing',
  },
  {
    title: 'ALSA vs AUIS Cricket 2023',
    date: '26 April 2023',
    year: 2023,
    photo: 'src/Covers/ALSA vs AUIS 2023.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1BIlKUgbSNVzRW1A3nb1uG0xugKlyxcPo?usp=sharing',
  },

  // ── 2022 ──────────────────────────────────────────────────────────────────
  {
    title: 'Coachella 2022',
    date: '16 September 2022',
    year: 2022,
    photo: 'src/Covers/Stein 2022.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1mZ0iBsYftcEgvuyFN3yxpkZGcSyun4Hg?usp=sharing',
  },
  {
    title: 'Basketball & Netball Tournament 2022',
    date: '23 July 2022',
    year: 2022,
    photo: 'src/Covers/Basketball 2022.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1-5384JLvDJG3sMeyv77CoOPYJmuoFxGd?usp=sharing',
  },
  {
    title: 'New Year\'s 2022',
    date: '18 May 2022',
    year: 2022,
    photo: 'src/Covers/New Years 2022.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1PbTpopivIIF9avne-X8P-tskbLj65cFw?usp=sharing',
  },
  {
    title: 'ALSA vs AUIS Cricket 2022',
    date: '2 April 2022',
    year: 2022,
    photo: 'src/Covers/ALSA vs AUIS 2022.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1xr-JQO-FJHr1TPuUoyRhfWGclTj0LIQN?usp=sharing',
  },
  // ── 2021 ──────────────────────────────────────────────────────────────────
  {
    title: 'New Year\'s 2021',
    date: '31 March 2021',
    year: 2021,
    photo: 'src/Covers/New Years 2021.jpg',
    albumUrl: '',
  },
  // ── 2020 ──────────────────────────────────────────────────────────────────
  {
    title: 'Meet & Greet 2020',
    date: '5 August 2020',
    year: 2020,
    photo: 'src/Covers/Meet & Greet 2020.jpg',
    albumUrl: 'https://drive.google.com/drive/folders/1ZtDQ3m7RFdo-VDd_GQgtzdoOqmMxrCiv?usp=sharing',
  }
];

// ─── Membership tiers ────────────────────────────────────────────────────────
export const MEMBERSHIP_TIERS = [
  {
    id: 'full',
    badge: 'Full',
    badgeClass: 'badge-full',
    price: '$10',
    pricePrefix: 'NZD ',
    period: '/year',
    perks: [
      'Every ALSA event',
      'Early registration for events',
      'Member discounts',
      'A vote at the AGM (annual general meeting)',
      'An ALSA member card',
    ],
    isDefault: true,
  },
  {
    id: 'social',
    badge: 'Social',
    badgeClass: 'badge-social',
    price: '$0',
    pricePrefix: '',
    period: '/year',
    perks: [
      'Social events',
      'The ALSA WhatsApp community',
      'The monthly newsletter',
      'No vote at the AGM',
    ],
    isDefault: false,
  },
];

// ─── Join form options ────────────────────────────────────────────────────────
// ALSA is based at the University of Auckland. Students elsewhere are welcome, but the site does
// not name other universities: "Another university" asks them to type which one, and that text is
// saved to the sheet's universityOther column. Keep the first entry exactly as it is (the form
// checks for it to show the UPI field).
export const UNIVERSITIES = [
  'University of Auckland',
  'Another university',
  'Not at uni yet',
];

export const STUDY_YEARS = [
  '1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year',
  'Postgraduate', 'PhD', 'Alumni',
];

export const FIELDS_OF_STUDY = [
  'Engineering', 'Science', 'Commerce', 'Medical and Health Sciences',
  'Law', 'Arts', 'Architecture', 'Education', 'Other',
];

// ─── Contact info ─────────────────────────────────────────────────────────────
// icon: SVG key — 'email' | 'instagram' | 'facebook'
export const CONTACT_INFO = [
  { icon: 'email',     label: 'Email',     value: 'uoa.alsa2020@gmail.com',                        href: 'mailto:uoa.alsa2020@gmail.com',      external: false },
  { icon: 'instagram', label: 'Instagram', value: '@uoa.alsa',                                     href: 'https://instagram.com/uoa.alsa',     external: true  },
  { icon: 'facebook',  label: 'Facebook',  value: 'Auckland Lankan Students Association',          href: SITE.facebook,        external: true  },
];

// ─── Footer navigation ────────────────────────────────────────────────────────
export const FOOTER_NAV = [
  {
    heading: 'Explore',
    links: [
      { label: 'Home', href: '#home' },
      { label: 'About', href: '#about' },
      { label: 'Events', href: '#events' },
      { label: 'Gallery', href: '#gallery' },
      { label: 'Team', href: '#team' },
      { label: 'Sponsors', href: '#sponsors' },
    ],
  },
  {
    heading: 'Get involved',
    links: [
      { label: 'Join ALSA', href: '#join' },
      { label: 'Sponsor ALSA', href: '#contact' },
      { label: 'FAQ', href: '#faq' },
    ],
  },
];
