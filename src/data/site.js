// ─── Site-wide config ────────────────────────────────────────────────────────
// Edit this file to update content across the whole site.

export const SITE = {
  fullPrice: 10, // Full membership in NZD. README, "Changing the price", lists the other places it is set
  email: 'uoa.alsa2020@gmail.com',
  instagram: 'https://instagram.com/uoa.alsa',
  instagramHandle: '@uoa.alsa',
  facebook: 'https://facebook.com/alsanz',
  // Replace with your Stripe publishable key from Stripe Dashboard → Developers → API Keys
  stripeKey: 'pk_test_51TQJK7KtECflMRWtFDN5ENA7AaCY6U4nqrNOeumNi0UVtcKCrv30FOkujDmfp4j33qbrq9at1dioXMN0abHrvLMy00lT3HUDlp',
  // Paste your Google Apps Script web app URL here after deploying (see README / setup instructions)
  sheetsUrl: 'https://script.google.com/macros/s/AKfycbxKThZaBCGeq5E6BxbIqo5DotExV4JqXub_TW2Nqgn52vGF6hZb4LpYXwWVGt_Ewp6s/exec',
};

// "NZD $10", for every sentence that names the price.
export const FULL_PRICE = `NZD $${SITE.fullPrice}`;

// ─── Navigation ──────────────────────────────────────────────────────────────
// Each goes to a section by its id. A link to #contact works too: it opens the message form.
export const NAV_LINKS = [
  { label: 'Coming up', href: '#events' },
  { label: 'Photos', href: '#gallery' },
  { label: 'First time?', href: '#about' },
  { label: 'Who runs it', href: '#team' },
];

// ─── Hero ─────────────────────────────────────────────────────────────────────
// The first screen. The three greetings take turns, each for the same time, and the last word of the quote
// changes with them ("You had us at vanakkam."). Get any change to the Sinhala or Tamil checked by a reader.
// `photos` run on the strips of film: the first on the left strip, the second on the right one, and so on.
// `y` is the part of the photo to keep, from 0 (top) to 100 (bottom).
export const HERO = {
  greetings: [
    { word: 'Hello', lang: 'en', said: 'hello' },
    { word: 'ආයුබෝවන්', lang: 'si', said: 'ayubowan' },
    { word: 'வணக்கம்', lang: 'ta', said: 'vanakkam' },
  ],
  intro: 'We’re the Sri Lankan club at Auckland Uni.',
  photos: [
    { photo: 'circle22', y: 45 },
    { photo: 'row26a', y: 28 },
    { photo: 'sign25', y: 46 },
    { photo: 'team22', y: 50 },
    { photo: 'boats', y: 60 },
    { photo: 'nine25', y: 40 },
    { photo: 'limes26', y: 40 },
    { photo: 'bibs', y: 50 },
    { photo: 'team25', y: 75 },
    { photo: 'band72', y: 70 },
    { photo: 'race22', y: 60 },
    { photo: 'seven25', y: 40 },
  ],
};

// ─── The year ─────────────────────────────────────────────────────────────────
// What usually happens when, shown as tickets. As soon as an event in EVENTS (below) has a date, its own ticket
// takes the place of the matching stop here. The two are matched by a shared word, such as "futsal".
// `at` finishes the sentence "See you at ...". `photo` is a name in src/data/photos.js, and `crop` says which
// part to keep and how close to come ("x y zoom") on the big ticket, on a small one (laptop) and on a phone.
// `phone` is only for a photo that needs its own cut when it is the big ticket on a phone.
// `bigPhoto` is for a stop whose photo is too tall for the big ticket.
export const YEAR_LINE = [
  {
    month: 3, when: 'March', name: 'Meet and Greet', at: 'the Meet and Greet',
    text: 'The first hangout of the year, before lectures get busy.',
    photo: 'band25', crop: { big: '50% 10% 1.14', long: '45% 92% 1.35', tall: '58% 52% 1.3', phone: '50% 47% 1.12' },
  },
  {
    month: 4, when: 'April', name: 'Avurudu and Puthandu', at: 'Avurudu and Puthandu',
    text: 'Sinhala and Tamil New Year. Rabaan drumming and games all evening.',
    photo: 'limes24c', crop: { big: '100% 40% 1.3', long: '100% 33% 1.65', tall: '62% 32% 1.55' },
  },
  {
    month: 8, when: 'August', name: 'Futsal', at: 'the futsal',
    text: 'Some years it has been basketball and netball instead.',
    photo: 'nine', crop: { big: '50% 55%', long: '50% 52%', tall: '46% 60%' },
  },
  {
    month: 9, when: 'September', name: 'Cricket', at: 'the cricket',
    text: 'The match against the Indian Society. In 2026 it was a tri series.',
    photo: 'triall', crop: { big: '54% 56% 1.16', long: '50% 72% 1.14', tall: '58% 62% 1.14' },
  },
  {
    month: 10, when: 'October', name: 'One Last Stein', at: 'the last stein',
    text: 'A themed night out. Past themes: Coachella, the jungle, angels and devils.',
    photo: 'boothstrip', bigPhoto: 'boothwide', crop: { big: '50% 50%', long: '50% 77% 1.08', tall: '50% 50%' },
  },
];

// ─── First time? ──────────────────────────────────────────────────────────────
// Five worries and what the club writes back, a sentence to a line. Keep it at five short ones: on a phone the picked one
// is in the chat and the other four lie in a block of two by two. The first sentence of an answer is set big there.
// `x` and `y` (in %) say which part of the photo to keep.
export const WORRIES = [
  { worry: 'I don’t know anyone.', reply: ['Neither did we.', 'Stay an hour and you’ll have a group chat.'], photo: 'table20', x: 30, y: 0 },
  { worry: 'I’m not Sri\u00a0Lankan.', reply: ['Come anyway.', 'Any student can join.'], photo: 'crewcircle', y: 50 },
  { worry: 'I’m terrible at cricket.', reply: ['Someone has to keep score.'], photo: 'trisit', y: 66 },
  { worry: 'What does it cost?', reply: ['Social is free.', `Full is $${SITE.fullPrice} until 31\u00a0December, about two coffees.`], photo: 'bench25', x: 30, y: 0 },
  { worry: 'What if I’m late?', reply: ['You’ll be early.', 'We run on Sri Lankan time.'], photo: 'crewsand', y: 54 },
];

// ─── Events ───────────────────────────────────────────────────────────────────
// Events with a date. The next one becomes the big ticket and the button in the hero, and goes away by itself
// the day after. Without one, the site shows the next stop of YEAR_LINE.
// id:            unique, never changed and never reused (e.g. 'meet-greet-2027'): it stops an email going out twice.
// dateISO:       YYYY-MM-DD. Drives everything the page shows.
// date, time:    as written in the email ("19 MAR", "6:00 PM").
// photo:         optional name from src/data/photos.js for the ticket. Left out, it borrows the year line's photo.
// poster:        optional file in src/event posters/. Adds a "See the poster" link.
// eventbriteUrl: the Eventbrite link if there are tickets. Adds a "Get tickets" button.
// tickets:       optional prices, e.g. [{ name: 'ALSA member', price: 10 }, { name: 'Door sales', note: 'cash only' }].
// hidden:        true keeps it off the site.
// notifyMembers: set to true and run `npm run notify` to email everyone who opted in. Apps Script remembers the
//               id, so running it twice sends nothing twice.
export const EVENTS = [
  {
    id: 'meet-greet-2026',
    dateISO: '2026-03-19',
    date: '19 MAR',
    time: '6:00 PM',
    title: 'Meet and Greet',
    location: 'Albert Park, Mt Eden',
    description: 'The first hangout of the year. Meet the 2026 committee and a few people from your course before lectures get busy.',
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
    description: 'Rabaan drumming and New Year games all evening. Our biggest night of the year.',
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
    description: 'A film on the big screen with the South Asian Club, snacks included. Come on your own or bring a friend.',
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

// ─── The committee ────────────────────────────────────────────────────────────
// Shown team by team, everybody's photo the same size. Leave `role` out when the name of the team already says it.
// The photo comes from src/Photos/team/ and is added with `npm run portrait` (see README.md). Somebody without a photo
// gets the first letter of their name.
export const TEAM = [
  {
    team: 'Leadership',
    people: [
      { name: 'Binuk', role: 'President' },
      { name: 'Kalishika', role: 'Vice President' },
      { name: 'Thisas', role: 'Secretary' },
    ],
  },
  {
    team: 'Events',
    people: [
      { name: 'Shazana', role: 'Events Manager' },
      { name: 'Mahimi', role: 'Events Co-ordinator' },
      { name: 'Ravindu', role: 'Events Co-ordinator' },
    ],
  },
  {
    team: 'Marketing',
    people: [
      { name: 'Lakindu', role: 'Marketing Manager' },
      { name: 'Misha', role: 'Graphic Designer' },
      { name: 'Sharon', role: 'Graphic Designer' },
    ],
  },
  {
    team: 'Finance',
    people: [
      { name: 'Dinith', role: 'Finance Manager' },
      { name: 'Riveen', role: 'Treasurer' },
      { name: 'Shakeel', role: 'Treasurer' },
    ],
  },
  {
    team: 'Junior Representatives',
    people: [
      { name: 'Shenan' },
      { name: 'Navik' },
      { name: 'Chethani' },
    ],
  },
];

// Past committees, newest first. When a new committee takes over, add last year's here.
export const PAST_COMMITTEES = [
  {
    year: 2025,
    people: [
      { name: 'Shenaya', role: 'Co-President' },
      { name: 'Keerthi', role: 'Co-President' },
      { name: 'Kalishika', role: 'Vice President' },
      { name: 'Dimithri', role: 'Secretary' },
      { name: 'Hariene', role: 'Events Manager' },
      { name: 'Hakeem', role: 'Events Co-ordinator' },
      { name: 'Thisas', role: 'Events Co-ordinator' },
      { name: 'Dinith', role: 'Finance Manager' },
      { name: 'Riveen', role: 'Treasurer' },
      { name: 'Binu', role: 'Marketing Manager' },
      { name: 'Lavindu', role: 'Graphic Designer' },
      { name: 'Lakindu', role: 'Graphic Designer' },
    ],
  },
  {
    year: 2024,
    people: [
      { name: 'Herschelle', role: 'Co-President' },
      { name: 'Dimithri', role: 'Co-President' },
      { name: 'Vibhava', role: 'Vice President' },
      { name: 'Keerthi', role: 'Vice President' },
      { name: 'Joanne', role: 'Events Manager' },
      { name: 'Ranudi', role: 'Events Co-ordinator' },
      { name: 'Kalishika', role: 'Events Co-ordinator' },
      { name: 'Jude', role: 'Finance Manager' },
      { name: 'Revanka', role: 'Treasurer' },
      { name: 'Nimna', role: 'Marketing Manager' },
      { name: 'Mihini', role: 'Graphic Designer' },
      { name: 'Vidu', role: 'Graphic Designer' },
      { name: 'Dulmi', role: 'Junior Representative' },
      { name: 'Dinith', role: 'Junior Representative' },
      { name: 'Shenaya', role: 'Junior Representative' },
    ],
  },
  {
    year: 2023,
    people: [
      { name: 'Sammani', role: 'President' },
      { name: 'Herschelle', role: 'Vice President' },
      { name: 'Dimithri', role: 'Vice President' },
      { name: 'Thisara', role: 'Secretary' },
      { name: 'Jude', role: 'Treasurer' },
      { name: 'Akitha', role: 'Events Manager' },
      { name: 'Vibhava', role: 'Events Director' },
      { name: 'Joanne', role: 'Events Co-ordinator' },
      { name: 'Aaditha', role: 'Finance Director' },
      { name: 'Keerthi', role: 'Sponsorship' },
      { name: 'Araliya', role: 'Marketing Director' },
      { name: 'Kaveya', role: 'Social Media' },
      { name: 'Nimna', role: 'Graphic Designer' },
    ],
  },
  {
    year: 2022,
    people: [
      { name: 'Dineth', role: 'Co-President' },
      { name: 'Nikhila', role: 'Co-President' },
      { name: 'Annjala', role: 'Vice President' },
      { name: 'Januek', role: 'Vice President' },
      { name: 'Thisara', role: 'Treasurer' },
      { name: 'Sammani', role: 'Events Manager' },
      { name: 'Joanne', role: 'Social Media Manager' },
    ],
  },
  {
    year: 2021,
    people: [
      { name: 'Kusalei', role: 'President' },
      { name: 'Chapa', role: 'Vice President' },
      { name: 'Januek', role: 'Treasurer' },
      { name: 'Dineth', role: 'Events Manager' },
      { name: 'Nikhila', role: 'Social Media Manager' },
    ],
  },
  {
    year: 2020,
    people: [
      { name: 'Yasas', role: 'President' },
      { name: 'Dinuki', role: 'Vice President' },
      { name: 'Amanda', role: 'Secretary' },
      { name: 'Githmi', role: 'Treasurer' },
      { name: 'Wisura', role: 'Events Manager' },
      { name: 'Savani', role: 'Social Media Manager' },
    ],
  },
];

// ─── FAQ ──────────────────────────────────────────────────────────────────────
// "The boring bits". An answer stays hidden until somebody opens the question. `bold` are the words that matter in it:
// they must appear in the answer exactly.
// The club's email address and the words "Send us a message" turn into links by themselves.
export const FAQ = [
  {
    q: 'What’s the difference between Full and Social membership?',
    a: `Full is ${FULL_PRICE}: every event, early registration, member discounts, a membership sticker and a vote at the AGM, our yearly meeting. Social is free: social events, the WhatsApp community and the monthly newsletter. Plenty of people start on Social and upgrade after their first event.`,
    bold: [FULL_PRICE, 'Social is free'],
  },
  {
    q: 'How long does Full membership last?',
    a: 'From the day you pay until 31 December of that same year, whichever month you join. The earlier you join, the more you get out of it. To stay a Full member, join again in the new year.',
    bold: ['until 31 December'],
  },
  {
    q: 'How do I pay, and do I get a receipt?',
    a: 'Full membership is paid by card on this page, through Stripe, and the receipt comes by email straight after. Social is free, so there is nothing to pay.',
    bold: ['paid by card', 'receipt comes by email'],
  },
  {
    q: 'Can I get a refund?',
    a: `Yes. Email ${SITE.email} within 14 days of paying and, as long as you haven’t been to a members-only event yet, we’ll refund the full $${SITE.fullPrice}.`,
    bold: ['within 14 days', `refund the full $${SITE.fullPrice}`],
  },
  {
    q: 'I haven’t started at uni yet. Can I still join?',
    a: 'Yes. You don’t need a student login: pick Social (it’s free) and choose Not at uni yet. Questions before you arrive? Send us a message.',
    bold: ['pick Social', 'Not at uni yet'],
  },
  {
    q: 'Can businesses sponsor ALSA?',
    a: 'Yes. We work with Sri Lankan businesses, restaurants and brands around Auckland. Send a message through the contact form and we’ll send you our sponsorship deck.',
    bold: ['Yes', 'sponsorship deck'],
  },
];

// ─── Sponsors ─────────────────────────────────────────────────────────────────
// Their banners and logos, shown whole. To add one, put the picture in src/sponsors/ (a jpg, png or webp, at least
// 1000 pixels wide if they have it) and give it a line here. Empty margins round a picture are cut off by themselves.
// name:    as they write it.      picture: the file in src/sponsors/.
// offers:  optional, what the banner says, for people who cannot see it.
// logo:    true for a bare logo. It needs less room than a banner with words on it.
// url:     optional, their website. The picture then links to it.
export const SPONSORS = [
  { name: 'Aarakshaa', picture: 'Aaraskha.jpeg', offers: 'insurance, loans, KiwiSaver, accountancy and tax. Phone 0800 0800 55' },
  { name: 'Eco Air & Sea Cargo', picture: 'Eco Air & cargo.jpg', offers: 'parcels between Sri Lanka and New Zealand' },
  { name: 'Sithari Cars', picture: 'Sithari Cars.jpg', logo: true },
  { name: 'Sri Lanka NZ', picture: 'SriLankaNZ.png', logo: true },
];

// ─── Albums ───────────────────────────────────────────────────────────────────
// Every past event, newest first. The photos section shows them by year, all events of a year at once.
// photo:    its thumbnail, a name in src/data/photos.js. x and y (in %) say which part to keep, if the middle is wrong.
// lead:     true shows this one big when the year has an odd number of events. Without it the newest is.
// albumUrl: the event's folder in the shared PHOTOS folder on Drive. Leave it as '' if there is none.
export const GALLERY_EVENTS = [
  // ── 2026 ──────────────────────────────────────────────────────────────────
  {
    title: 'Quiz Night 2026',
    date: '16 September 2026',
    photo: 'quiz26',
    y: 55,
    albumUrl: 'https://drive.google.com/drive/folders/16yyGLlpyVjRz7fOGOtOjFiVo-cmepOFs?usp=sharing',
  },
  {
    title: 'Cricket Tri Series 2026',
    date: '12 September 2026',
    photo: 'huddle2',
    y: 60,
    lead: true,
    albumUrl: 'https://drive.google.com/drive/folders/1Y4lDWtTqG9VlYUnPgym1R3DYKfs4cybV?usp=sharing',
  },
  {
    title: 'Futsal 2026',
    date: '1 August 2026',
    photo: 'goalarms',
    y: 80,
    albumUrl: 'https://drive.google.com/drive/folders/14EwzewyXrr9-iUTVyLlEEf2zItPaCATg?usp=sharing',
  },
  {
    title: 'Bouquet Making 2026',
    date: '5 June 2026',
    photo: 'bouquet26',
    y: 60,
    albumUrl: 'https://drive.google.com/drive/folders/1cxOC1ducG2dq77jgDJyUBcnS77J5TBdr?usp=sharing',
  },
  {
    title: 'Avurudu and Puthandu 2026',
    date: '24 April 2026',
    photo: 'batikcrew',
    albumUrl: 'https://drive.google.com/drive/folders/1G5zkrxuQQCXWQ7CB1ELq3iF9ZhjVXq2d?usp=drive_link',
  },
  {
    title: 'Waka Ama 2026',
    date: '21 March 2026',
    photo: 'crewtalk',
    albumUrl: 'https://drive.google.com/drive/folders/1-wjy8PCuMxG_vYRcMI-x0a7mxz5KMys5?usp=drive_link',
  },
  {
    title: 'Meet & Greet 2026',
    date: '19 March 2026',
    photo: 'backs26',
    y: 70,
    albumUrl: 'https://drive.google.com/drive/folders/1KvPq9WpwWGN3aouM9NQvXsYaLqZDhD2L?usp=drive_link',
  },
  // ── 2025 ──────────────────────────────────────────────────────────────────
  {
    title: 'One Last Stein 2025',
    date: '9 October 2025',
    photo: 'stein25',
    albumUrl: 'https://www.facebook.com/media/set/?set=a.122105249805051554&type=3',
  },
  {
    title: 'ALSA vs AUIS Cricket 2025',
    date: '21 September 2025',
    photo: 'stand',
    y: 80,
    lead: true,
    albumUrl: 'https://drive.google.com/drive/folders/1Y4jBAwib2SpikPqohL4-ERHxTh26FKvE?usp=sharing',
  },
  {
    title: 'Futsal Tournament 2025',
    date: '24 August 2025',
    photo: 'white25',
    y: 76,
    albumUrl: 'https://drive.google.com/drive/folders/1_XnPlPDwBIuF52OzLH0GfCis8ra3zuRf?usp=sharing',
  },
  {
    title: 'Avurudu and Puthandu 2025',
    date: '10 April 2025',
    photo: 'crowd25',
    albumUrl: 'https://drive.google.com/drive/folders/1XzYyu85doL_qFkdn-67p_AEu8cSMsTPs?usp=sharing',
  },
  {
    title: 'Meet & Greet 2025',
    date: '13 March 2025',
    photo: 'rotunda25',
    albumUrl: 'https://drive.google.com/drive/folders/1guWuNBB0sAniAPN8iqs9X8eRLHMVQeId?usp=sharing',
  },
  // ── 2024 ──────────────────────────────────────────────────────────────────
  {
    title: 'Into the Jungle 2024',
    date: '10 October 2024',
    photo: 'party15',
    y: 60,
    albumUrl: 'https://drive.google.com/drive/folders/1TSpH-SA_d90ogWobg9iYQtWAD9rPCmNE?usp=sharing',
  },
  {
    title: 'ALSA vs AUIS Cricket 2024',
    date: '22 September 2024',
    photo: 'line24',
    lead: true,
    albumUrl: 'https://drive.google.com/drive/folders/1Fi_yw1JHrNOMOi9uNFf1jUlhTNxnBfqz?usp=sharing',
  },
  {
    title: 'Karaoke Night 2024',
    date: '24 July 2024',
    photo: 'karaoke24',
    albumUrl: '',
  },
  {
    title: 'Avurudu and Puthandu 2024',
    date: '7 May 2024',
    photo: 'ball24',
    albumUrl: 'https://drive.google.com/drive/folders/1p-y4HxmBtm3cS-Mqv6zF4AGgEsh1opDW?usp=sharing',
  },
  {
    title: 'Meet & Greet 2024',
    date: '6 March 2024',
    photo: 'sign24',
    albumUrl: '',
  },
  // ── 2023 ──────────────────────────────────────────────────────────────────
  {
    title: 'Angels & Devils 2023',
    date: '28 September 2023',
    photo: 'lights168',
    albumUrl: 'https://drive.google.com/drive/folders/1F9_FhpONUmC9ZpludoKwCkSQ88XBLXW0?usp=sharing',
  },
  {
    title: 'Netball & Basketball Tournament 2023',
    date: '23 July 2023',
    photo: 'netball23',
    albumUrl: 'https://drive.google.com/drive/folders/1xkYXo1ccdu_1ki3tsGAlsx3A97i7FoTR?usp=sharing',
  },
  {
    title: 'Baila Party 2023',
    date: '20 May 2023',
    photo: 'baila23',
    albumUrl: 'https://drive.google.com/drive/folders/1MC6x6JKu5DSX0UcTDdD-WrXwLemo4hPP?usp=sharing',
  },
  {
    title: 'Avurudu and Puthandu 2023',
    date: '26 April 2023',
    photo: 'ny23',
    albumUrl: 'https://drive.google.com/drive/folders/1nsC_tpxee731HY82oq9I1AYE6K1ByrQI?usp=sharing',
  },
  {
    title: 'ALSA vs AUIS Cricket 2023',
    date: '26 April 2023',
    photo: 'cricket23',
    albumUrl: 'https://drive.google.com/drive/folders/1BIlKUgbSNVzRW1A3nb1uG0xugKlyxcPo?usp=sharing',
  },

  // ── 2022 ──────────────────────────────────────────────────────────────────
  {
    title: 'Coachella 2022',
    date: '16 September 2022',
    photo: 'booth153',
    albumUrl: 'https://drive.google.com/drive/folders/1mZ0iBsYftcEgvuyFN3yxpkZGcSyun4Hg?usp=sharing',
  },
  {
    title: 'Basketball & Netball Tournament 2022',
    date: '23 July 2022',
    photo: 'hoops22',
    albumUrl: 'https://drive.google.com/drive/folders/1-5384JLvDJG3sMeyv77CoOPYJmuoFxGd?usp=sharing',
  },
  {
    title: 'Avurudu and Puthandu 2022',
    date: '18 May 2022',
    photo: 'all22',
    y: 100,
    albumUrl: 'https://drive.google.com/drive/folders/1PbTpopivIIF9avne-X8P-tskbLj65cFw?usp=sharing',
  },
  {
    title: 'ALSA vs AUIS Cricket 2022',
    date: '2 April 2022',
    photo: 'both22',
    y: 45,
    albumUrl: 'https://drive.google.com/drive/folders/1xr-JQO-FJHr1TPuUoyRhfWGclTj0LIQN?usp=sharing',
  },
  // ── 2021 ──────────────────────────────────────────────────────────────────
  {
    title: 'Avurudu and Puthandu 2021',
    date: '31 March 2021',
    photo: 'ny21',
    y: 30,
    albumUrl: '',
  },
  // ── 2020 ──────────────────────────────────────────────────────────────────
  {
    title: 'Meet & Greet 2020',
    date: '5 August 2020',
    photo: 'knot20',
    albumUrl: 'https://drive.google.com/drive/folders/1ZtDQ3m7RFdo-VDd_GQgtzdoOqmMxrCiv?usp=sharing',
  }
];

// ─── Membership ───────────────────────────────────────────────────────────────
// The two ways in, in the order the form shows them. The price is `fullPrice` at the top of this file.
export const MEMBERSHIP_TIERS = [
  {
    id: 'social',
    name: 'Social',
    price: 'Free',
    summary: 'Social events, the WhatsApp community and the monthly newsletter',
    button: 'Join for free',
  },
  {
    id: 'full',
    name: 'Full',
    price: `$${SITE.fullPrice}`,
    period: 'until 31 December',
    summary: 'Every event, early registration, member discounts, a membership sticker and a vote at the AGM',
    button: 'Full member',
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
