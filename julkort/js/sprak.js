// Kortets språk. Svenska är standard. Engelska när sidan har lang="en" (christmascard/index.html,
// som laddar allt från julkort/), eller med ?lang=en eller ?en i adressen.
const q = new URLSearchParams(location.search);
const wanted = q.get('lang') || (q.has('en') ? 'en' : '') || document.documentElement.lang || 'sv';
export const LANG = wanted.toLowerCase().startsWith('en') ? 'en' : 'sv';

const touch = matchMedia('(pointer: coarse)').matches;

const TEXT = {
  sv: {
    titel: 'God Jul',
    oppnaKortet: 'Tryck för att öppna kortet',
    kniven: 'Dra brevkniven åt höger för att öppna kuvertet',
    oppnaBoken: 'Tryck på boken för att öppna den',
    bladdra: 'Dra i sidan eller tryck för att bläddra',
    till: n => `till ${n}`,
    kara: n => `Kära ${n}!`,
    rubrik: 'God Jul',
    rad2: '& Gott Nytt År',
    fel: 'Något gick fel när kortet skulle laddas: ',
    // sidans fasta texter (index.html)
    sida: {
      title: 'God Jul',
      bak: 'Föregående sida',
      fram: 'Nästa sida',
      igen: 'Läs igen ↺',
      vand: '↻ Vänd mobilen för större bild',
      laddar: 'Laddar julkortet …',
      tips: 'Tryck på boken för att öppna den',
    },
  },
  en: {
    titel: 'Merry Christmas',
    oppnaKortet: `${touch ? 'Tap' : 'Click'} to open the card`,
    kniven: 'Drag the letter opener to the right to open the envelope',
    oppnaBoken: `${touch ? 'Tap' : 'Click'} the book to open it`,
    bladdra: `Drag the page or ${touch ? 'tap' : 'click'} to turn it`,
    till: n => `to ${n}`,
    kara: n => `Dear ${n}!`,
    rubrik: 'Merry Christmas',
    rad2: '& a Happy New Year',
    fel: 'Something went wrong while loading the card: ',
    sida: {
      title: 'Merry Christmas',
      bak: 'Previous page',
      fram: 'Next page',
      igen: 'Read again ↺',
      vand: '↻ Turn your phone for a bigger picture',
      laddar: 'Loading the Christmas card …',
      tips: `${touch ? 'Tap' : 'Click'} the book to open it`,
    },
  },
};

export function t(key, ...args) {
  const v = TEXT[LANG][key] ?? TEXT.sv[key];
  return typeof v === 'function' ? v(...args) : v;
}

// Byter sidans fasta texter till det valda språket (behövs för ?lang=en; christmascard/ har dem redan på engelska).
export function translatePage() {
  if (LANG === 'sv') return;
  const s = TEXT[LANG].sida, $ = id => document.getElementById(id);
  document.documentElement.lang = LANG;
  document.title = s.title;
  $('bak')?.setAttribute('aria-label', s.bak);
  $('fram')?.setAttribute('aria-label', s.fram);
  for (const id of ['igen', 'vand', 'laddar', 'tips']) if ($(id)) $(id).textContent = s[id];
}

// bok.json kan ha en "en"-del med det som ska stå på engelska, t.ex. "titel", "undertitel" och "halsning".
// Ger en kopia av inställningarna med det valda språkets texter; originalet (som editorn sparar) rörs inte.
export function localizeConfig(config) {
  const over = LANG !== 'sv' && config[LANG];
  if (!over) return config;
  const out = { ...config, ...over };
  if (over.halsning && typeof config.halsning === 'object') out.halsning = { ...config.halsning, ...over.halsning };
  delete out[LANG];
  return out;
}

