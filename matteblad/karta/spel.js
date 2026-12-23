// Djuren i Glimmerdal (kartan i karta/, hette först Stjärnkartan): spelkoden. Data kommer från data/karta.json och data/berattelse.json, världen byggs av varld.js.
(async () => {
'use strict';
// The game reads two data files: geometry (karta.json) and names, texts and rules (berattelse.json).
const [karta, berattelse, PORTRAITS, PETDATA, BANOR] = await Promise.all(['data/karta.json', 'data/berattelse.json', 'data/portratt.json', 'data/djur.json', 'data/banor.json'].map(u =>
  fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); })));
const TS = karta.ruta, MW = karta.bredd, MH = karta.hojd;
const $ = s => document.querySelector(s);

/* ---------- liten deterministisk slump ---------- */
function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---------- sprites ritade som text ---------- */
function sprite(rows, pal){
  const h = rows.length, w = rows[0].length;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++){
    const ch = rows[y][i];
    if (ch !== '.' && pal[ch]){ x.fillStyle = pal[ch]; x.fillRect(i, y, 1, 1); }
  }
  return c;
}
function mirror(src){ const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0); return c; }

const BOYPAL = { o:'#3f2631', c:'#e43b44', C:'#a22633', w:'#f6757a', s:'#fcbc8f', S:'#eaa56c', h:'#733e39', e:'#262b44', b:'#0099db', B:'#124e89', g:'#63c74d', G:'#3e8948', d:'#265c42', p:'#3a4466', k:'#262b44', y:'#feae34' , ...(karta.figur && karta.figur.palett) };
const head = ["................", ".....oooooo.....", "....occcccco....", "...occwccccco..."];
const FRONT = [...head,
  "...oCCCCCCCCo...", "...ohssssssho...", "...osesssseso...", "...osssSSssso...", "....osssssso....",
  "...obgbbbbgbo...", "..osbgbbbbgbso..", "..osBbbbbbbBso..", "...oppppppppo..."];
const BACK = [...head,
  "...oCccccccCo...", "...ohhhhhhhho...", "...ohhhhhhhho...", "....ohssssho....", "...odggggggdo...",
  "..osdgGGGGgdso..", "..osdggggggdso..", "..osdgggyggdso..", "...oddddddddo..."];
const LEGS_A = ["...opppoopppo...", "...okkkookkko...", "....ooo..ooo...."];
const LEGS_B = ["...opppoopppo...", "...okkkoopppo...", "....ooo.okkko..."];
const LEGS_C = ["...opppoopppo...", "...opppookkko...", "...okkko.ooo...."];
const SIDE = ["................", ".....ooooo......", "....occwcco.....", "...occccccco....",
  "...oCCCCCCCCCo..", "...ohhhssssoo...", "...ohhsssesso...", "...ohsssssssso..", "....oosssSso....",
  "..oddgbbbbo.....", "..odggbbsbo.....", "..odggbBsBo.....", "...oddppppo....."];
const SIDE_A = ["....oppppo......", "....okkkkko.....", ".....oooooo....."];
const SIDE_B = ["...oppoppo......", "..okkko.okkko...", "...ooo...ooo...."];

// Clothes he can put on from the bag (Peter 2026-10-20). A hat replaces the five top rows (the cap), the same in every
// direction. Boots change the colour of the shoes. Own pixel drawings.
const HATS = {
  fiskehatt: { rows: ["................", "....oooooooo....", "...oxxxxxxxxo...", "..oxxxxxxxrxxo..", "..oXXXXXXXXXXo.."], pal: { x: '#c9b27d', X: '#8b7a4a', r: '#e43b44' } },
  strahatt: { rows: ["................", ".....oooooo.....", "....oaaaaaao....", "...oaRRRRRRao...", ".ooaaaaaaaaaaoo."], pal: { a: '#f4d27a', R: '#a22633' } },
  trollkarlshatt: { rows: ["......oo........", ".....oTTo.......", "....oTTYTo......", "...oTTTTTTo.....", "..oQQQQQQQQQQo.."], pal: { T: '#3b5dc9', Q: '#29366f', Y: '#fee761' } },
  blomsterkrans: { rows: ["................", ".....oooooo.....", "....ohhhhhho....", "...orhYhrhYho...", "...ohhhhhhhho..."], pal: { r: '#e43b44', Y: '#fee761' } },
  seglarmossa: { rows: ["................", ".....oooooo.....", "....onnnnnno....", "...ovvvvvvvvo...", "...oNNNNNNNNNo.."], pal: { n: '#2a4a8a', N: '#1b2f5a', v: '#ffffff' } },
  nattmossa: { rows: ["...........uu...", "......ooooJJo...", ".....ojjjjjjjo..", "....oJJJJJJJJo..", "...oUUUUUUUUUo.."], pal: { J: '#3b5dc9', j: '#c0cbdc', u: '#ffffff', U: '#f4f4f4' } },
  kristallkrona: { rows: [".......cc.......", "....c.oCCo.c....", "...oCcoCCocCo...", "...oqqqzzqqqo...", "...ohhhhhhhho..."], pal: { c: '#dcf7f9', C: '#208ef8', q: '#c0cbdc', z: '#6fb1ff' } },
  // the gold crown from the gold room under Ihåliga eken (2026-12-13): three points and a red stone in front
  guldkrona: { rows: ["....u..uu..u....", "...oaooaaooao...", "...oaaarraaao...", "...oDDDDDDDDo...", "...ohhhhhhhho..."], pal: { a: '#ffd75e', u: '#fff2b0', D: '#c98a1e', r: '#e43b44' } },
  // the pearl crown from the pearl room (2026-12-15): a silver band with white pearls and a big pink-white one in front
  parlkrona: { rows: [".......uu.......", "....u.oUUo.u....", "...oUuoUUouUo...", "...oqqqnnqqqo...", "...ohhhhhhhho..."], pal: { u: '#ffffff', U: '#f0dcea', q: '#b8b0c8', n: '#ffc8e6' } },
  mjolnarmossa: { rows: ["................", "....ooooooo.....", "...ommmmmmmo....", "...ommmmmmmmo...", "...oMMMMMMMMo..."], pal: { m: '#f4f4f4', M: '#c0cbdc' } },
  // the brown felt hat from the skeleton in the mine (Peter 2026-11-18): a dent in the crown, a dark band and a wide brim
  aventyrshatt: { rows: ["................", ".....oo.oo......", "....oxxXxxxo....", "....ozzzzzzo....", ".ooxxxxxxxxxxoo."], pal: { x: '#9a6534', X: '#6e4524', z: '#2e1f16' } },
  // Nisse's yellow sou'wester (2026-12-03): a round crown and a wide brim
  // Märta's acorn-cap hat from beside Slummer's nest in Guldgrottan (2026-12-15): a scaly brown cup with a little stalk on top
  ekollonhatt: { rows: ['.......tt.......', '.....oottoo.....', '....oaAaAaAo....', '...oAaAaAaAao...', '...oRRRRRRRRo...'], pal: { t: '#3a2614', a: '#b08850', A: '#5e4026', R: '#4a3020' } },
  sydvast: { rows: ["................", ".....oooooo.....", "....ouuuuuuo....", "...ouuuuuuuuo...", "..oUUUUUUUUUUo.."], pal: { u: '#f2c14e', U: '#c99a2e' } },
};
// A hat's own colours must not use the letters of the boy's palette (BOYPAL), or the shirt and the straps change colour with it.
// A sweater (kropp) and trousers (ben) only change colours (Peter 2026-11-18): the shirt (b, B) with a stripe of its own colour (F)
// across the middle row if it has one, and the trousers (p) with a patch (L) on one knee if they have one. Own colours.
const TROJOR = {
  badtroja: { b: '#f4f4f4', B: '#c0cbdc', rand: '#0099db' },
  fiskartroja: { b: '#e8dcc0', B: '#b5a684' },   // Nisse's knitted sweater in undyed wool (2026-12-03)
  kristallrustning: { b: '#9fdcff', B: '#208ef8', rand: '#dcf7f9' },   // from Stjärnbrunnen (2026-12-03), in the crown's colours
  ringbrynja: { b: '#ffd75e', B: '#c98a1e', rand: '#fff2b0' },   // from the gold room (2026-12-13), in the gold crown's colours
  parlrustning: { b: '#f3eef6', B: '#c9b8d8', rand: '#ffc8e6' },   // from the pearl room (2026-12-15), mother-of-pearl with a pink stripe
};
const BYXOR = { lappbyxor: { p: '#7a5236', lapp: '#c9a06a' }, regnbyxor: { p: '#f2c14e' } };
const BOOTS = { stovel: { k: '#6b3a20' }, kristallskor: { k: '#6fb1ff' }, guldstovlar: { k: '#f2c14e' }, parlskor: { k: '#ece4f2' } };
// A cape on the back: seen behind the arms from the front, over the whole back from behind, flowing out behind from the side
const CAPES = {
  rodcape: { V: '#e43b44', W: '#a22633' },
  blacape: { V: '#29366f', W: '#c0cbdc' },   // W is the edge: the blue one has a silver edge (2026-11-18)
  kristallmantel: { V: '#6fb1ff', W: '#dcf7f9' },   // from Stjärnbrunnen (2026-12-03)
  fjadermantel: { V: '#f2c14e', W: '#fff2b0' },   // from the gold room (2026-12-13)
  parlmantel: { V: '#ece4f2', W: '#ffc8e6' },   // from the pearl room (2026-12-15), a pink edge
};
function addCape(rows, view){
  const set = (r, x, c) => r.slice(0, x) + c + r.slice(x + 1);
  return rows.map((r, y) => {
    // the cape reaches down over the trousers to the shoes (longer, Peter 2026-11-18)
    if (view === 'up' && y >= 8 && y <= 12) return r.replace(/[dgGy]/g, (c, x) => (x === 4 || x === 11) ? 'W' : 'V');
    if (view === 'up' && y === 13){ for (let x = 4; x <= 11; x++) r = set(r, x, x === 4 || x === 11 ? 'W' : 'V'); return r; }
    if (view === 'down' && y === 9){ r = set(r, 5, 'V'); return set(r, 10, 'V'); }          // the ties over the shoulders
    if (view === 'down' && y >= 12 && y <= 14){ r = set(r, 2, 'V'); r = set(r, 13, 'V'); r = set(r, 1, 'o'); return set(r, 14, 'o'); }   // the hem below the arms
    if (view === 'down' && y === 15){ r = set(r, 2, 'o'); return set(r, 13, 'o'); }
    // from the side it is fastened at the neck with a collar (Peter 2026-11-18), covers the backpack and hangs down to the shoes
    // (one row lower at the neck, narrow, and a bottom of two dark pixels, Peter 2026-11-18)
    if (view === 'side' && y === 8){ r = set(r, 3, 'V'); return set(r, 2, 'o'); }
    if (view === 'side' && y >= 9 && y <= 14){ r = r.replace(/d/g, 'V'); r = set(r, 2, 'V'); return set(r, 1, 'o'); }
    if (view === 'side' && y === 15){ r = set(r, 1, 'o'); return set(r, 2, 'o'); }
    return r;
  });
}
let BOY = null;
function buildBoy(pa = {}){
  const hat = HATS[pa.huvud], cape = CAPES[pa.rygg], shirt = TROJOR[pa.kropp], pants = BYXOR[pa.ben];
  const pal = { ...BOYPAL, ...(hat ? hat.pal : {}), ...(BOOTS[pa.fotter] || {}), ...(cape || {}),
    ...(shirt ? { b: shirt.b, B: shirt.B, F: shirt.rand || shirt.b } : {}), ...(pants ? { p: pants.p, L: pants.lapp || pants.p } : {}) };
  const dress = (rows, view) => rows.map((r, y) => {
    if (shirt && shirt.rand && y === 10 && view !== 'up') r = r.replace(/b/g, 'F');   // the stripe
    if (pants && pants.lapp && y === 13 && view === 'down' && r[5] === 'p') r = r.slice(0, 5) + 'L' + r.slice(6);   // the patch
    return r;
  });
  const top = (rows, view) => { const r = dress(hat ? [...hat.rows, ...rows.slice(5)] : rows, view); return cape ? addCape(r, view) : r; };
  BOY = {
    down: [FRONT.concat(LEGS_A), FRONT.concat(LEGS_B), FRONT.concat(LEGS_A), FRONT.concat(LEGS_C)].map(r => sprite(top(r, 'down'), pal)),
    up:   [BACK.concat(LEGS_A), BACK.concat(LEGS_B), BACK.concat(LEGS_A), BACK.concat(LEGS_C)].map(r => sprite(top(r, 'up'), pal)),
    right:[SIDE.concat(SIDE_A), SIDE.concat(SIDE_B)].map(r => sprite(top(r, 'side'), pal)),
  };
  BOY.left = BOY.right.map(mirror);
}
buildBoy();

// The animals: two frames each, drawn facing right and mirrored for walking left (data/djur.json, made by verktyg/gor-djur.mjs).
// Names and texts are in berattelse.json (djur). Up to three animals follow the boy, the rest are in the animal book.
const PETS = Object.fromEntries(Object.entries(PETDATA).map(([id, d]) => {
  const frames = d.bilder.map(rows => sprite(rows, d.farger));
  return [id, { namn: berattelse.djur[id].namn, lyft: d.lyft, right: frames, left: frames.map(mirror), sover: d.sover ? sprite(d.sover, d.farger) : null }];
}));

const STAR = sprite([
  "......o......", ".....oyo.....", ".....oyo.....", "....oyyyo....", "ooooywyyyoooo", "oyyyywyyyyyyo",
  ".oyyyyyyyyyo.", "..oyyyyyyyo..", "...oyyyyyo...", "...oyyoyyo...", "..oyyo.oyyo..", "..oyo...oyo..", "..oo.....oo.."],
  { o:'#3f2631', y:'#feae34', w:'#fee761' });
// Stardust: a four-pointed sparkle. It is what the matteblad give, and what building and some choices on the map cost.
const DUST = sprite([
  ".....o.....", "....owo....", "....owo....", "...owCwo...", ".oowwCwwoo.", "owwCCbCCwwo", ".oowwCwwoo.", "...owCwo...", "....owo....", "....owo....", ".....o....."],
  { o:'#3f2631', w:'#ffffff', C:'#2ce8f5', b:'#0099db' });
// Icons for the boxes under the map: a rune stone, a parchment scroll, a bag and a book
const RUNE = sprite([
  "...oooooo...", "..osssssso..", ".ossCsssSso.", ".osCsCssSso.", ".ossCsssSso.", "ossCCsssSsso", "osssCsssSsso",
  "ossCsCssSsso", "osssssSSSsso", ".oSSSSSSSSo.", "..oooooooo.."], { o:'#3f2631', s:'#8b9bb4', S:'#5a6988', C:'#2ce8f5' });
// A rune shard: a broken piece of a rune with one glowing sign, for a quiz or marked homework (Peter 2026-10-25)
const SHARD = sprite(["...oo...", "..osso..", ".ossCso.", "ossCsSo.", "osCCsSso", "ossCsSso", ".osssSo.", "..oSSo..", "...oo..."], { o:'#3f2631', s:'#8b9bb4', S:'#5a6988', C:'#2ce8f5' });
const SCROLL = sprite([
  ".oooooooooo.", "oPPppppppPPo", "oPpkkkkkkpPo", ".oppppppppo.", ".opkkkkkkpo.", ".oppppppppo.", ".opkkkkkppo.",
  ".oppppppppo.", "oPppppppppPo", "oPPrrppppPPo", ".oooooooooo."], { o:'#3f2631', p:'#ead4aa', P:'#c9a46c', k:'#8b6a4a', r:'#e43b44' });
const BAG = sprite([
  "....oooo....", "...o....o...", "..o......o..", ".oooooooooo.", "oBbbbbbbbbBo", "oBbbbyybbbBo", "oBbbbyybbbBo",
  "oBbbbbbbbbBo", "oBbbbbbbbbBo", "oBBBBBBBBBBo", ".oooooooooo."], { o:'#3f2631', b:'#b86f50', B:'#733e39', y:'#feae34' });
const BOOK = sprite([
  ".ooooooooooo", "ogggggggggwo", "ogGGGGGGGgwo", "ogGyyyyyGgwo", "ogGGGGGGGgwo", "ogggggggggwo", "ogggyyyyggwo",
  "ogggggggggwo", "ogggggggggwo", "oddddddddddo", ".ooooooooooo"], { o:'#3f2631', g:'#3e8948', G:'#63c74d', y:'#fee761', w:'#ead4aa', d:'#265c42' });
// The golden chest at the school and the golden ticket that is in it
const CHESTPAL = { o:'#3f2631', y:'#feae34', Y:'#fee761', b:'#b86f50', B:'#733e39', w:'#ffffff' };
const CHEST = sprite([
  "................", "................", "..oooooooooooo..", ".oYYYYYYYYYYYYo.", ".oyyyyyyyyyyyyo.", ".oyyyyyyyyyyyyo.",
  ".oooooooooooooo.", ".obbbbbooobbbbo.", ".obbbbboYobbbbo.", ".obbbbbooobbbbo.", ".obbbbbbbbbbbbo.", ".oBBBBBBBBBBBBo.",
  ".oooooooooooooo.", "................", "................", "................"], CHESTPAL);
const CHEST_OPEN = sprite([
  "..oooooooooooo..", ".oYYYYYYYYYYYYo.", ".oyyyyyyyyyyyyo.", ".oooooooooooooo.", ".oYwYYwYYYwYYYo.", ".oYYYwYYwYYYwYo.",
  ".oooooooooooooo.", ".obbbbbooobbbbo.", ".obbbbboYobbbbo.", ".obbbbbooobbbbo.", ".obbbbbbbbbbbbo.", ".oBBBBBBBBBBBBo.",
  ".oooooooooooooo.", "................", "................", "................"], CHESTPAL);
const TICKET = sprite([
  "oooooooooooooo", "oYYYYYYYYYYYYo", "oYyyyyyyyyyyYo", "oYyyyyYYyyyyYo", ".oyyyYYYYyyyo.", ".oyyyyYYyyyyo.", "oYyyyYyyYyyyYo",
  "oYyyyyyyyyyyYo", "oYYYYYYYYYYYYo", "oooooooooooooo"], CHESTPAL);
const FISH = sprite([
  "............", "..oooo....o.", ".obbbbo..obo", "obwbbbbooBbo", "obkbbbbbbBo.", "obbbbbbbbBo.", "obbbbbbooBbo",
  ".oBBBBo..oBo", "..oooo....o."], { o:'#3f2631', b:'#8b9bb4', B:'#5a6988', w:'#ffffff', k:'#262b44' });
// The float on the line, and the splash when it is pulled under
const FLOAT = sprite(["...oo...", "...oo...", "..orro..", ".orrrro.", ".orrrro.", ".owwwwo.", ".owwwwo.", "..owwo..", "...oo..."], { o:'#3f2631', r:'#e43b44', w:'#ffffff' });
const BUBBLES = sprite(["...oo.......", "..o..o...o..", "...oo...o.o.", ".........o..", "....o.......", "...o.o......", "....o......."], { o:'#ffffff' });
const SPLASH = sprite(["..w....w....", "w..w..w..w.w", ".w.wwwww.w..", "..wwbbbbww..", ".wwbbbbbbww."], { w:'#ffffff', b:'#c0eaff' });
// A picture for each kind of catch: the plain fish with other colours and markings, and own shapes for the pike, the grayling,
// the frog and the crayfish (own drawings)
const FISH_ROWS = ["............", "..oooo....o.", ".obbbbo..obo", "obwbbbbooBbo", "obkbbbbbbBo.", "obbbbbbbbBo.", "obbbbbbooBbo", ".oBBBBo..oBo", "..oooo....o."];
const markFish = (pal, mark) => sprite(FISH_ROWS.map((r, y) => [...r].map((c, x) => c === 'b' && mark(x, y) || c).join('')), { o:'#3f2631', w:'#ffffff', k:'#262b44', ...pal });
const CATCH = {
  abborre: markFish({ b:'#a8b84a', B:'#e07a2c', s:'#3e4a1c' }, (x, y) => (x === 4 || x === 7) && y > 1 && y < 7 ? 's' : ''),
  oring: markFish({ b:'#b08a5a', B:'#7a5a36', d:'#e43b44', e:'#262b44' }, (x, y) => ({ '4,4': 'd', '6,2': 'e', '7,5': 'd', '5,6': 'e', '8,4': 'e' })[x + ',' + y] || ''),
  regnbage: markFish({ b:'#c0cbdc', B:'#8b9bb4', p:'#f6757a' }, (x, y) => y === 4 && x > 1 && x < 9 ? 'p' : ''),
  gadda: sprite(["..oooooooooo..o.", ".owkggdgggdggoBo", "ooygggggggggggBo", ".oGGGGGGGGGGGoBo", "..oooooooooo..o."], { o:'#3f2631', k:'#262b44', g:'#6e8f3a', G:'#46602a', d:'#d8e08a', y:'#c9b27d', B:'#46602a' }),
  mankungen: sprite(["...o.o.o........", "..oYoYoYo.......", "..oyyyyyo.......", "..oooooooooo..o.", ".owkmmmmmmmmmoBo", "oommmmmmmmmmmmBo", ".oMMMMMMMMMMMoBo", "..oooooooooo..o."], { o:'#3f2631', w:'#ffffff', k:'#262b44', m:'#e6ecf5', M:'#9fb0c8', B:'#9fb0c8', y:'#feae34', Y:'#fee761' }),   // a fin like a golden crown (2026-10-25)
  gammelgadda: sprite(["..oooooooooo..o.", ".owkggdgggdggoBo", "oosgggggggggggBo", ".oGGGGGGGGGGGoBo", "..oooooooooo..o."], { o:'#3f2631', k:'#262b44', g:'#5d6b3a', G:'#3a4422', d:'#c9c38a', s:'#e43b44', w:'#fee761', B:'#3a4422' }),
  harr: sprite(["...oooo.....", "..oPPPPo....", "..oooo....o.", ".obbbbo..obo", "obwbbbbooBbo", "obkbbbbbbBo.", "obbbbbbbbBo.", "obbbbbbooBbo", ".oBBBBo..oBo", "..oooo....o."], { o:'#3f2631', w:'#ffffff', k:'#262b44', b:'#9a8fb5', B:'#68386c', P:'#b55088' }),
  mansik: markFish({ b:'#e6ecf5', B:'#9fb0c8', m:'#ffffff' }, (x, y) => y === 3 && x > 2 && x < 8 ? 'm' : ''),
  lysal: sprite(["................", ".ooooooooooo..o.", "owkgggGggggGooGo", "oggggggggggggggo", ".oooooooooooooo."], { o:'#3f2631', w:'#ffffff', k:'#262b44', g:'#7ad97a', G:'#c6f0a0' }),
  groda: sprite(["..oo....oo..", ".owko..owko.", ".oggooooggo.", "oggggggggggo", "oggllllllggo", "oggllllllggo", ".oggggggggo.", "ogo.oggo.ogo", "oo..oooo..oo"], { o:'#3f2631', w:'#ffffff', k:'#262b44', g:'#63c74d', l:'#c6e07a' }),
  // the nine new kinds (2026-10-21)
  ruda: markFish({ b:'#d9a441', B:'#a0702c', s:'#b8862f' }, (x, y) => (x + y) % 3 === 0 && y > 2 && y < 7 ? 's' : ''),
  stjarnruda: markFish({ b:'#f0d878', B:'#c09a40', y:'#ffffff' }, (x, y) => ({ '5,3': 'y', '4,4': 'y', '5,4': 'y', '6,4': 'y', '5,5': 'y' })[x + ',' + y] || ''),
  sutare: markFish({ b:'#5d7a32', B:'#3e5222', k:'#e43b44', g:'#c9b27d' }, (x, y) => y === 6 && x > 1 && x < 7 ? 'g' : ''),
  mort: markFish({ b:'#c0cbdc', B:'#d04848', k:'#e43b44', s:'#8b9bb4' }, (x, y) => y === 2 ? 's' : ''),
  sik: markFish({ b:'#dfe6ef', B:'#7f93ad', s:'#9fb4cc' }, (x, y) => y <= 3 ? 's' : ''),
  braxen: sprite(["....ooo.....", "...obbbo....", "..obbbbboo.o", ".owbbbbbbobo", "obkbbbbbbBo.", "obbbbbbbbBo.", "obbbbbbbbobo", ".oBBBBBBo.Bo", "..oBBBBo...o", "...oooo....."], { o:'#3f2631', w:'#ffffff', k:'#262b44', b:'#a89a6a', B:'#6a6040' }),
  lake: sprite(["................", ".ooooooooooo..o.", "owkbbBbbbBbbooBo", "obbbbbbBbbbBbbbo", ".ooooooooooooooo", "..oo............"], { o:'#3f2631', w:'#ffffff', k:'#262b44', b:'#8a7a4a', B:'#5a4a2a' }),
  gos: sprite(["....o.o.o.......", "..oooooooooo..o.", ".owkgsggsggsgoBo", "ooggggggggggggBo", ".oGGGGGGGGGGGoBo", "..oooooooooo..o."], { o:'#3f2631', w:'#fee761', k:'#262b44', g:'#9aa58a', s:'#4a5a3a', G:'#6a755a', B:'#4a5a3a' }),
  simpa: sprite(["..ooo.......", ".obbbooo.o..", "owkbbsbbooBo", "obbbbbbbbbBo", "obsbbbsbooBo", ".oFFoooo..o.", "..oo........"], { o:'#3f2631', w:'#ffffff', k:'#262b44', b:'#8b7a5a', s:'#4a3a2a', B:'#5a4a3a', F:'#a08a5a' }),
  roding: markFish({ b:'#6e7a52', B:'#e4703a', s:'#e8dcb0', r:'#e4703a' }, (x, y) => y >= 5 && y <= 6 ? 'r' : (x + y) % 3 === 0 && y <= 4 ? 's' : ''),   // red belly, pale spots (2026-10-24)
  sarv: markFish({ b:'#d9c27a', B:'#e43b44', s:'#a89a6a' }, (x, y) => y <= 2 ? 's' : ''),   // golden with red fins (2026-10-26)
  asp: markFish({ b:'#dfe6ef', B:'#5a6988', s:'#8b9bb4' }, (x, y) => y <= 3 ? 's' : ''),   // silver, a dark back (2026-10-26)
  grottfisk: markFish({ b:'#efe0dc', B:'#c9a3a8', w:'#efe0dc', k:'#d8b4b8', r:'#f6757a' }, (x, y) => x === 4 && y > 2 && y < 7 ? 'r' : ''),   // no eyes (2026-10-24)
  krafta: sprite([".oo......oo.", "orro....orro", "orrro..orrro", ".oorroorroo.", "..orkrrkro..", "..oRrrrrRo..", ".ooRrrrrRoo.", "..oRrrrrRo..", ".ooRrrrrRoo.", "...oRrrRo...", "..oRRRRRRo..", "..oooooooo.."], { o:'#3f2631', k:'#262b44', r:'#e43b44', R:'#a22633' }),
};
const catchIcon = id => iconURL(CATCH[id] || FISH, 8);
// A pixel arrow for the link back to the worksheets (the font has no clear arrow)
const ARROW = sprite(["...o.....", "..oyo....", ".oyyooooo", "oyyyyyyyo", ".oyyooooo", "..oyo....", "...o....."], { o:'#3f2631', y:'#fee761' });
document.querySelectorAll('img.back-arrow').forEach(im => { im.src = iconURL(ARROW, 2); });
const LOCK = sprite(["..sss..", ".s...s.", ".s...s.", "ooooooo", "oyyyyyo", "oyyoyyo", "oyyyyyo", "ooooooo"], { o:'#3f2631', y:'#feae34', s:'#c0cbdc' });
const GATEPAL = { o:'#3f2631', S:'#c0cbdc', s:'#8b9bb4', w:'#b86f50', W:'#733e39', y:'#feae34', Y:'#fee761' };
const GATE_TOP = ["................", "oooooooooooooooo", "oSSSSSSSSSSSSSSo", "osssssssssssssso", "oooooooooooooooo"];
const GATE_CLOSED = sprite([...GATE_TOP,
  ".oSsowWwwWwoSso.", ".oSsowWwwWwoSso.", ".oSsowwyywwoSso.", ".oSsowyYYywoSso.", ".oSsowwyywwoSso.",
  ".oSsowWwwWwoSso.", ".oSsowWwwWwoSso.", ".oSsowWwwWwoSso.", ".oSsowWwwWwoSso.", ".ossowwwwwwosso.", ".oooooooooooooo."], GATEPAL);
const GATE_OPEN = sprite([...GATE_TOP,
  ".oSso......oSso.", ".oSso......oSso.", ".oSso......oSso.", ".oSso......oSso.", ".oSso......oSso.",
  ".oSso......oSso.", ".oSso......oSso.", ".oSso......oSso.", ".oSso......oSso.", ".osso......osso.", ".oooo......oooo."], GATEPAL);

/* ---------- världen: byggs av varld.js ur data/karta.json och data/berattelse.json ---------- */
// The pond on Ängen is not there at the start. It comes the first night after something is built in Hemmet, when stars fall over
// Ängen and the ground shakes (Peter 2026-10-25, berattelse.json dammen). The map is built without the pond, and setPond copies
// the ground of the world with the pond into it.
const WORLD = Varld.byggVarld({ ...karta, vatten: { ...karta.vatten, dammar: [] } }, berattelse), WET = Varld.byggVarld(karta, berattelse);
const { M, inb, at, key, occ, OBJ, put, NODES, EDGES, GATES, PLOTS, ITEMS, EMPTY_PLOT, CASTLE, CASTLE_X, CASTLE_Y, FLAGS } = WORLD;
let waterD = WORLD.waterD;
const DRY_M = M.map(r => r.slice());
function setPond(on){
  M.forEach((row, y) => row.splice(0, row.length, ...(on ? WET.M[y] : DRY_M[y])));
  waterD = on ? WET.waterD : WORLD.waterD; WFIELD = null; WATER_STARS = null;
}

/* ---------- tileset ---------- */
const tiles = new Image();
tiles.src = karta.bild;
const tileXY = i => [(i % 12) * TS, Math.floor(i / 12) * TS];
// More tilesets can be added in karta.json (tilesets). A cell is a number (the main tileset), a text "o:14,10"
// (column and row in the tileset o) or a list of those that are drawn on top of each other.
const SETS = {};
for (const [id, t] of Object.entries(karta.tilesets || {})){ const img = new Image(); img.src = t.bild; SETS[id] = img; }
const refCache = new Map();
function parseRef(s){
  let r = refCache.get(s);
  if (!r){
    const m = /^(\w+):(\d+),(\d+)$/.exec(s);
    if (!m || !SETS[m[1]]) throw new Error('Okänd ruta ' + s);
    r = { img: SETS[m[1]], sx: +m[2] * TS, sy: +m[3] * TS };
    refCache.set(s, r);
  }
  return r;
}
const filled = Varld.filled;
function tile(ctx, i, x, y){
  if (Array.isArray(i)){ for (const j of i) tile(ctx, j, x, y); return; }
  if (typeof i === 'string'){ const r = parseRef(i); ctx.drawImage(r.img, r.sx, r.sy, TS, TS, x, y, TS, TS); return; }
  const [sx, sy] = tileXY(i); ctx.drawImage(tiles, sx, sy, TS, TS, x, y, TS, TS);
}
function quad(ctx, i, qx, qy, x, y){ const [sx, sy] = tileXY(i); ctx.drawImage(tiles, sx + qx*8, sy + qy*8, 8, 8, x + qx*8, y + qy*8, 8, 8); }
function auto(ctx, set, same, x, y){
  const up = same(x, y - 1), dn = same(x, y + 1), lf = same(x - 1, y), rt = same(x + 1, y);
  for (let qy = 0; qy < 2; qy++) for (let qx = 0; qx < 2; qx++){
    const v = qy ? dn : up, h = qx ? rt : lf;
    const col = h ? 1 : (qx ? 2 : 0), row = v ? 1 : (qy ? 2 : 0);
    quad(ctx, set[row*3 + col], qx, qy, x*TS, y*TS);
  }
}
const DIRT = [12,13,14,24,25,26,36,37,38];
const FOREST = { F: [6,7,8,18,19,20,30,31,32], A: [9,10,11,21,22,23,33,34,35] };
const isWater = (x, y) => { const v = at(x, y); return v === null || v === 'w' || v === 'b'; };
// Sand: the beach behind the mountain (karta.json strand, rectangles, Peter 2026-10-24)
const SAND = new Set((karta.strand || []).flatMap(([x0, y0, x1, y1]) => { const l = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) l.push(key(x, y)); return l; }));
const isPath = (x, y) => { const v = at(x, y); return v === 'p' || v === 'b'; };

let WFIELD = null;
function hex(c){ return [parseInt(c.slice(1,3),16), parseInt(c.slice(3,5),16), parseInt(c.slice(5,7),16)]; }
const WC = { wetSand: hex('#c9a46c'), lip: hex('#3e8948'), foam: hex('#2ce8f5'), mid: hex('#0099db'), deep: hex('#0e86c8'), glint: hex('#ffffff'), skum: hex('#ffffff'), skum2: hex('#bff6ff') };
// The rapids between Forsstranden and Väktarlägret (karta.json vatten.fors, Peter 2026-12-13): white foam that runs down the river
// and a small stone with foam around it and a wake below. In tiles; y0 and y1 are where the foam fades out.
const FORS = (karta.vatten || {}).fors || null;
const hh = n => { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return (n ^ (n >>> 16)) >>> 0; };
function forsFoam(X, Y, d, frame){
  const y0 = FORS.y0*TS, y1 = FORS.y1*TS;
  if (Y < y0 || Y > y1 || d < 2.5) return null;
  const sx = FORS.sten[0]*TS, sy = FORS.sten[1]*TS, dx = X + .5 - sx, dy = Y + .5 - sy;
  // a thin wreath of foam round the stone, thicker on the side the water comes from
  const e = Math.hypot(dx / 7, dy / 4.2);
  if (e < 1.05) return (X + Y + frame) % 3 ? WC.skum : WC.skum2;
  if (e < 1.45 && dy < 1 && (X + Y + frame) % 2 === 0) return WC.skum2;
  // the wake: a V of broken foam below the stone
  const below = dy - 3;
  if (below > 0 && below < 24){
    const arm = Math.abs(Math.abs(dx) - (2.5 + below * .45));
    if (arm < .8 && ((Y - frame*4 + 120) % 4) < 2) return below < 12 ? WC.skum : WC.skum2;
  }
  // small white ripples that drift downstream, fewer towards the ends of the rapids (cells of 7 x 12 px that move 4 px a frame)
  const fade = Math.max(0, Math.min(Y - y0, y1 - Y) / ((y1 - y0) / 2)), YY = Y - frame*4 + 1200;
  const cx = Math.floor(X / 7), cy = Math.floor(YY / 12), h = hh(cx * 977 + cy * 131);
  if (h % 100 > 70 * fade) return null;
  const lx = X - cx*7, ly = YY - cy*12, ox = (h >>> 8) % 3, oy = (h >>> 12) % 10, len = 3 + (h >>> 16) % 2;
  if (ly === oy && lx >= ox && lx < ox + len) return WC.skum;
  if (ly === oy + 1 && lx >= ox + 1 && lx < ox + len - 1) return WC.skum2;
  return null;
}
// the stone itself, drawn on top of the water (o outline, h light, g grey, d shadow)
const STEN = ['...ooooo...', '..ohhhggoo.', '.ohhgggggdo', 'ohggggggddo', '.oggggdddo.', '..ooooooo..'];
const STEN_C = { o: '#262b44', h: '#c0cbdc', g: '#8b9bb4', d: '#5a6988' };
function waterLayer(frame){
  const w = MW*TS, h = MH*TS;
  if (!WFIELD){ WFIELD = new Float32Array(w*h); for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) WFIELD[Y*w + X] = waterD(X + .5, Y + .5); }
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), im = x.createImageData(w, h), D = im.data;
  for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++){
    const d = WFIELD[Y*w + X]; if (d < -1.2) continue;
    if (M[Y >> 4][X >> 4] === 'p') continue;
    let col;
    if (d < 0) col = SAND.has(key(X >> 4, Y >> 4)) ? WC.wetSand : WC.lip;   // wet sand on a beach, a dark green lip elsewhere
    else if (d < 1.3) col = WC.foam;
    else {
      col = d > 9 ? WC.deep : WC.mid;
      const band = Math.floor(Y / 6);
      if (d > 3 && Y % 6 === 2 && ((X + frame*2 + band*7) % 15) < 3) col = WC.foam;
      if (d > 4 && ((X*7 + Y*13 + frame*29) % 211) === 0) col = WC.glint;
      if (FORS){ const f = forsFoam(X, Y, d, frame); if (f) col = f; }
    }
    const o = (Y*w + X) * 4; D[o] = col[0]; D[o+1] = col[1]; D[o+2] = col[2]; D[o+3] = 255;
  }
  x.putImageData(im, 0, 0);
  if (FORS){
    const ox = Math.round(FORS.sten[0]*TS) - 5, oy = Math.round(FORS.sten[1]*TS) - 3;
    STEN.forEach((r, dy) => [...r].forEach((ch, dx) => { if (STEN_C[ch]){ x.fillStyle = STEN_C[ch]; x.fillRect(ox + dx, oy + dy, 1, 1); } }));
  }
  return c;
}
function drawBridgeTile(ctx, x, y){
  const ox = x*TS, oy = y*TS;
  const left = at(x-1, y) !== 'b', right = at(x+1, y) !== 'b';
  ctx.fillStyle = '#3f2631'; ctx.fillRect(ox, oy + 13, TS, 2);
  ctx.fillStyle = '#b86f50'; ctx.fillRect(ox, oy + 2, TS, 11);
  ctx.fillStyle = '#c28569'; ctx.fillRect(ox, oy + 3, TS, 2);
  ctx.fillStyle = '#733e39';
  for (let i = 3; i < TS; i += 4) ctx.fillRect(ox + i, oy + 2, 1, 11);
  ctx.fillStyle = '#3f2631'; ctx.fillRect(ox, oy + 1, TS, 1); ctx.fillRect(ox, oy + 12, TS, 1);
  for (const [cond, px] of [[left, 0], [right, TS - 3]]){
    if (!cond) continue;
    ctx.fillStyle = '#3f2631'; ctx.fillRect(ox + px, oy - 1, 3, 16);
    ctx.fillStyle = '#b86f50'; ctx.fillRect(ox + px + 1, oy, 1, 14);
  }
}

let TERRAIN = [];
// The small decoration in the grass is placed once. The terrain image is redrawn when a forest plot is built, or in debug mode.
let decorDone = false;
function placeDecor(){
  if (decorDone) return; decorDone = true;
  const r = rng(42);
  // dekor i gräset
  const near = (x, y) => [[1,0],[-1,0],[0,1],[0,-1]].some(([dx, dy]) => { const v = at(x+dx, y+dy); return v === 'p' || v === 's' || v === 'b' || v === 'w'; });
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++){
    if (M[y][x] !== 'g' || occ.has(key(x, y)) || near(x, y)) continue;
    const v = r();
    if (v < 0.03) put(28, x, y);
    else if (v < 0.045 && at(x, y-1) === 'g' && !occ.has(key(x, y-1)) && !near(x, y-1)){ put(4, x, y-1); put(16, x, y); }
    else if (v < 0.065) put(5, x, y);
    else if (v < 0.072) put(29, x, y);
  }
}
const LEDGE = [[0, 8], [5, 4], [11, 11], [16, 8]];   // the ledge's middle (row, column) in a tile: down left, down right, back
function drawLedge(o, x, y){
  const X = x*TS, Y = y*TS, at = r => { const i = LEDGE.findIndex(p => p[0] >= r) || 1, [r0, c0] = LEDGE[i - 1], [r1, c1] = LEDGE[i]; return Math.round(c0 + (c1 - c0) * (r - r0) / (r1 - r0)); };
  o.save(); o.globalCompositeOperation = 'source-atop';
  for (let r = 0; r < TS; r++){ const c = at(r); o.fillStyle = '#2a3150'; o.fillRect(X + c - 2, Y + r + 1, 5, 1); }
  for (let r = 0; r < TS; r++){ const c = at(r); o.fillStyle = '#c9d1e0'; o.fillRect(X + c - 1, Y + r, 3, 1); o.fillStyle = '#8d98b4'; if (r % 5 === 2) o.fillRect(X + c, Y + r, 1, 1); }
  o.restore();
}
function buildTerrain(){
  placeDecor();
  const base = document.createElement('canvas'); base.width = MW*TS; base.height = MH*TS;
  const b = base.getContext('2d');
  const gr = rng(7);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++){
    const v = gr(); tile(b, v < 0.13 ? 1 : v < 0.17 ? 2 : 0, x*TS, y*TS);
  }
  // Sand: light grains, and a ragged edge where it meets the grass so it is not a straight line
  const sr = rng(13);
  for (const k of SAND){
    const [x, y] = k.split(',').map(Number), X = x*TS, Y = y*TS;
    b.fillStyle = '#e8cf9a'; b.fillRect(X, Y, TS, TS);
    for (let i = 0; i < 7; i++){ b.fillStyle = sr() < .5 ? '#d4b47c' : '#f6e6bf'; b.fillRect(X + Math.floor(sr() * TS), Y + Math.floor(sr() * TS), 1, 1); }
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]){
      if (SAND.has(key(x + dx, y + dy)) || isWater(x + dx, y + dy)) continue;
      b.fillStyle = '#84c669';
      for (let i = 0; i < TS; i++){
        const deep = Math.floor(sr() * 3);
        if (dy) b.fillRect(X + i, dy < 0 ? Y : Y + TS - deep, 1, deep); else b.fillRect(dx < 0 ? X : X + TS - deep, Y + i, deep, 1);
      }
    }
  }
  // The road to a hidden stop is drawn as grass until the stop has been found
  const shownRoad = new Set(EDGES.filter(edgeShown).flatMap(e => e.tiles.map(([x, y]) => key(x, y))));
  const hiddenRoad = new Set(EDGES.filter(e => !edgeShown(e)).flatMap(e => e.tiles.map(([x, y]) => key(x, y))).filter(k => !shownRoad.has(k)));
  const isShownPath = (x, y) => isPath(x, y) && !hiddenRoad.has(key(x, y));
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (M[y][x] === 'p' && !hiddenRoad.has(key(x, y))) auto(b, DIRT, isShownPath, x, y);
  // A road across a beach (Forsstranden, Peter 2026-11-03): the grass edge of the road tile becomes sand
  for (const k of SAND){
    const [x, y] = k.split(',').map(Number);
    if (M[y][x] !== 'p' || hiddenRoad.has(k)) continue;
    const im = b.getImageData(x*TS, y*TS, TS, TS), d = im.data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 1] > d[i]) { d[i] = 232; d[i + 1] = 207; d[i + 2] = 154; }
    b.putImageData(im, x*TS, y*TS);
  }
  // A path (stig) is drawn by hand: a narrow, faint band of trodden earth with a few pebbles. It only joins the tiles before and
  // after it on its own path, so it does not reach out to a road that runs beside it.
  const links = new Map();
  for (const e of EDGES) if (e.stig && edgeShown(e)) e.tiles.forEach(([x, y], i) => {
    const l = links.get(key(x, y)) || new Set(); links.set(key(x, y), l);
    for (const n of [e.tiles[i - 1], e.tiles[i + 1]]) if (n) l.add(`${n[0] - x},${n[1] - y}`);
  });
  const pr = rng(5);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++){
    if (M[y][x] !== 's' || !links.has(key(x, y))) continue;
    const X = x*TS, Y = y*TS, l = links.get(key(x, y));
    b.fillStyle = 'rgba(191,121,88,.55)';
    b.fillRect(X + 5, Y + 5, 6, 6);
    if (l.has('0,-1')) b.fillRect(X + 5, Y, 6, 5);
    if (l.has('0,1')) b.fillRect(X + 5, Y + 11, 6, 5);
    if (l.has('-1,0')) b.fillRect(X, Y + 5, 5, 6);
    if (l.has('1,0')) b.fillRect(X + 11, Y + 5, 5, 6);
    b.fillStyle = 'rgba(115,62,57,.45)';
    for (let i = 0; i < 2; i++) b.fillRect(X + 5 + Math.floor(pr()*6), Y + 5 + Math.floor(pr()*6), 1, 1);
  }
  const over = document.createElement('canvas'); over.width = base.width; over.height = base.height;
  const o = over.getContext('2d');
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (M[y][x] === 'b') drawBridgeTile(o, x, y);
  const tr = rng(99), stamps = [];
  const pick = t => tr() < .7 ? { i: t === 'F' ? 28 : 27 } : { i: t === 'F' ? 16 : 15, top: t === 'F' ? 4 : 3 };
  // A hidden path through the forest (to Väktarlägret, Peter 2026-12-13) keeps its trees until it has been found
  const hiddenTrees = new Map();
  for (const e of EDGES) if (!edgeShown(e)) e.tiles.forEach(([x, y], i) => { const u = e.under[i]; if ((u === 'F' || u === 'A') && hiddenRoad.has(key(x, y))) hiddenTrees.set(key(x, y), u); });
  const treeAt = (x, y) => hiddenTrees.get(key(x, y)) || at(x, y);
  const same = (x, y, t) => { const v = treeAt(x, y); return v === null || v === t; };
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++){
    const t = treeAt(x, y); if (t !== 'F' && t !== 'A') continue;
    stamps.push({ x: x*TS, y: y*TS - (same(x, y-1, t) ? 3 : 0), ...(same(x, y-1, t) ? pick(t) : { i: t === 'F' ? 28 : 27 }) });
    if (same(x+1, y, t) && same(x, y+1, t) && same(x+1, y+1, t)) stamps.push({ x: x*TS + 8, y: y*TS + 5, ...pick(t) });
  }
  // A plot that is forest until something is built there (the hidden glade) gets the same kind of trees, with its own random numbers
  for (const p of PLOTS){
    if (!p.skog || builtShown(p)) continue;
    const pr = rng(500 + p.x * 31 + p.y);
    const inPlot = (x, y) => x >= p.x && x < p.x + 3 && y >= p.y && y < p.y + 3;
    const pk = () => pr() < .7 ? { i: 28 } : { i: 16, top: 4 };
    for (let y = p.y; y < p.y + 3; y++) for (let x = p.x; x < p.x + 3; x++){
      const up = inPlot(x, y - 1) || same(x, y - 1, 'F');
      stamps.push({ x: x*TS, y: y*TS - (up ? 3 : 0), ...(up ? pk() : { i: 28 }) });
      if (inPlot(x + 1, y) && inPlot(x, y + 1)) stamps.push({ x: x*TS + 8, y: y*TS + 5, ...pk() });
    }
  }
  // The fires are out in the terrain (by day). At night drawNight puts the burning ones on top.
  // Ihåliga eken is a whole tree until the melody has opened it, then the trunk has its hollow (karta.json ekHal, Peter 2026-11-03)
  // The stone pipe and its twin by Pärltornet are green once the pipe is painted (karta.json ror, Peter 2026-12-23)
  for (const ob of OBJ) if ((!ob.dold || DEBUG.mode || S.hittat.includes(ob.dold)) && !(RORSCEN && isPipe(ob.x, ob.y, ROR.till))) stamps.push({ x: ob.x*TS, y: ob.y*TS, i: (S.ekenOppen && karta.ekHal[ob.x + ',' + ob.y]) || (S.ror && (isPipe(ob.x, ob.y, ROR.fran) || isPipe(ob.x, ob.y, ROR.till)) && ROR.malat) || FIRE_OUT[ob.i] || ob.i, obj: true });
  stamps.sort((a, b) => a.y - b.y || (a.obj ? 1 : 0) - (b.obj ? 1 : 0));
  for (const st of stamps){ if (st.top !== undefined) tile(o, st.top, st.x, st.y - TS); tile(o, st.i, st.x, st.y); }
  o.fillStyle = '#262b44'; o.fillRect(CASTLE_X + 3*TS + 6, CASTLE_Y + 2*TS + 6, 20, 26);
  CASTLE.forEach((row, dy) => row.forEach((i, dx) => { if (filled(i)) tile(o, i, CASTLE_X + dx*TS, CASTLE_Y + dy*TS); }));
  // A path over the mountain (overBerg, Getstigen 2026-11-17) is a narrow ledge of light stone that zigzags down the rock. It is
  // drawn on the mountain itself (source-atop), so where the peak is open grass the trodden path below shows instead.
  for (const e of EDGES) if (e.overBerg && edgeShown(e)) for (const [x, y] of e.tiles) if (OBJ.some(ob => ob.x === x && ob.y === y)) drawLedge(o, x, y);
  const frames = [];
  for (let f = 0; f < 3; f++){
    const c = document.createElement('canvas'); c.width = base.width; c.height = base.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(base, 0, 0); ctx.drawImage(waterLayer(f), 0, 0); ctx.drawImage(over, 0, 0);
    frames.push(c);
  }
  TERRAIN = frames;
}

/* ---------- tillstånd ---------- */
const startData = berattelse.exempel.start;
let REAL = null; // { stars, stoft, handelser } once the locked events have been opened
const START = () => ({
  stars: REAL ? REAL.stars : startData.stjarnor, coins: REAL ? REAL.stoft : startData.stjarnstoft, node: startData.plats,
  built: Object.fromEntries(startData.byggt.map(id => [id, true])),
  valda: {}, saker: [], steg: {}, handlat: {}, djur: [], fram: [], stopp: {}, hittat: [], spent: 0, intjant: 0, kistor: [], agnAnvant: [], agnLager: {}, fiskbok: {}, rekord: {}, namn: {}, bytt: {}, salt: {}, pa: {}, rykten: [],
  sett: new Uint8Array(MW*MH), damm: false, medaljer: 0, brevTagna: [], brunnen: null, guldbrunnen: null, parlbrunnen: null, hackat: [], ror: false, alva: false, alvaGuld: false, alvaParla: false,
  log: REAL ? REAL.handelser.slice() : startData.logg.map(r => ({ typ: 'runa', amne: r.amne, procent: Math.round(r.poang / r.max * 100), stjarnor: r.stjarnor, bonus: r.bonus })),
  testIdx: 0,
});
let S = START();
const SAMPLE_TESTS = berattelse.exempel.prov.map(t => ({ subj: t.amne, p: t.poang, max: t.max }));

const boy = { x: 0, y: 0, dir: 'down', route: null, step: 0, t: 0, target: null };
// The pets follow the path the boy has walked. trail holds the points he has passed, pet number k stands a few pixels
// further back along it. At the start the trail runs straight to the left of him, so the pets stand beside him.
const trail = [], petState = new Map();
function resetTrail(){ trail.length = 0; for (let i = 100; i >= 0; i--) trail.push({ x: boy.x - i, y: boy.y }); petState.clear(); }
function placeBoy(id){ const n = NODES[id]; boy.x = n.x*TS; boy.y = n.y*TS; resetTrail(); }
function petPos(k){
  let need = 13 + k * 11, cx = boy.x, cy = boy.y;
  for (let i = trail.length - 1; i > 0 && need > 0; i--){
    const a = trail[i - 1], d = Math.hypot(cx - a.x, cy - a.y);
    if (d >= need){ const t = need / d; return { x: cx + (a.x - cx) * t, y: cy + (a.y - cy) * t }; }
    need -= d; cx = a.x; cy = a.y;
  }
  return { x: cx, y: cy };
}
// Up to three animals follow him: the ones he has put forward in the animal book. In debug mode, if none is put forward,
// the first three follow so that it is possible to see them.
const MAX_FRAM = 3;
const activePets = () => DEBUG.mode && !S.fram.length ? Object.keys(PETS).slice(0, MAX_FRAM) : S.fram;


/* ---------- canvas ---------- */
const stage = $('#stage'), cv = $('#map'), ctx = cv.getContext('2d');
let dpr = 1, scaleCss = 2, scaleDev = 2, viewW = 0, viewH = 0;
const cam = { x: 0, y: 0, follow: true, focus: null };
function resize(){
  const r = stage.getBoundingClientRect();
  dpr = window.devicePixelRatio || 1;
  scaleCss = Math.max(2, Math.min(4, Math.floor(r.width / (18*TS))));
  scaleDev = Math.max(1, Math.round(scaleCss * dpr));
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  viewW = cv.width / scaleDev; viewH = cv.height / scaleDev;
  ctx.imageSmoothingEnabled = false;
}
new ResizeObserver(resize).observe(stage);

function clampCam(x, y){
  // in a level the camera keeps him in the middle, also at the edge (outside is only dark rock), so the arrows never cover him
  if (LEVEL){
    const Z = LEVEL.zon, y0 = Z ? Z.rader[0]*TS : 0, y1 = Z ? (Z.rader[1] + 1)*TS : LEVEL.h*TS;
    return [Math.max(TS - viewW/2, Math.min(LEVEL.w*TS - TS - viewW/2, x)), Math.max(y0 + TS - viewH/2, Math.min(y1 - TS - viewH/2, y))];
  }
  const mw = MW*TS, mh = MH*TS;
  x = viewW >= mw ? (mw - viewW) / 2 : Math.max(0, Math.min(mw - viewW, x));
  y = viewH >= mh ? (mh - viewH) / 2 : Math.max(0, Math.min(mh - viewH, y));
  return [x, y];
}
function centerOn(wx, wy, snap){
  const [x, y] = clampCam(wx - viewW/2, wy - viewH/2);
  if (snap){ cam.x = x; cam.y = y; }
  return [x, y];
}

/* ---------- logik ---------- */
// In test mode (?debug, not the looking mode) every gate is open, so Peter can go everywhere (2026-10-25)
const gateOpen = g => S.stars >= g.req || (TEST && !VIEW);
const edgeOpen = e => !e.gate || gateOpen(e.gate);
const otherEnd = (e, id) => e.a === id ? e.b : e.a;
// A hidden stop (a secret fishing place) cannot be seen or walked to until an adventure has found it. In debug mode it shows.
const hiddenNode = id => !!NODES[id].hidden && !DEBUG.mode && !S.hittat.includes(id);
// A hidden road (dold in karta.json, Getstigen 2026-11-17) shows once an adventure has found it (its name in S.hittat)
const edgeShown = e => !hiddenNode(e.a) && !hiddenNode(e.b) && (!e.dold || DEBUG.mode > 0 || S.hittat.includes(e.dold));
function edgesOf(id){ return EDGES.filter(e => (e.a === id || e.b === id) && edgeShown(e)); }
// In the dark, only what can be reached from where he stands is shown: the dots of the neighbouring places and the gates
// on those roads (Peter 2026-10-18). Everything he has seen stays visible.
const nodeShown = id => !hiddenNode(id) && (DEBUG.mode > 0 || id === S.node || seenReal(NODES[id].x, NODES[id].y) || edgesOf(S.node).some(e => otherEnd(e, S.node) === id));
const gateShown = g => DEBUG.mode > 0 || seenReal(g.x, g.y) || edgesOf(S.node).some(e => e.gate === g);
function findRoute(from, to, ignoreLocks){
  const prev = { [from]: null }, q = [from];
  while (q.length){
    const n = q.shift(); if (n === to) break;
    for (const e of edgesOf(n)){
      if (!ignoreLocks && !edgeOpen(e)) continue;
      const m = otherEnd(e, n); if (m in prev) continue;
      prev[m] = { n, e }; q.push(m);
    }
  }
  if (!(to in prev)) return null;
  const hops = []; let c = to;
  while (prev[c]){ hops.unshift({ e: prev[c].e, from: prev[c].n, to: c }); c = prev[c].n; }
  return hops;
}
function walkTo(id){
  if (boy.route || id === S.node) { if (id === S.node) showNode(); return; }
  const hops = findRoute(S.node, id, false);
  if (!hops){
    const any = findRoute(S.node, id, true);
    const g = any && any.map(h => h.e).find(e => !edgeOpen(e));
    if (g){ showGate(g.gate); focusGate(g.gate); toast(`Porten mot ${NODES[g.b === S.node ? g.a : g.b].name} kräver ${g.gate.req} stjärnor.`); }
    else if (!edgesOf(S.node).length && levelAt(S.node)) toast(levelAt(S.node)[1].texter.bara);
    else if (!edgesOf(id).length && levelAt(id)) toast(levelAt(id)[1].texter.dit);
    return;
  }
  const pts = [];
  for (const h of hops){
    const t = h.e.a === h.from ? h.e.tiles : [...h.e.tiles].reverse();
    // a tile he would come back to: the detour in between is cut (from Fiskeläget to Stenröret he never goes all the way to Södra bron
    // and back, 2026-12-23)
    for (let i = 1; i < t.length; i++){
      const at = [[NODES[S.node].x, NODES[S.node].y], ...pts].findIndex(p => p[0] === t[i][0] && p[1] === t[i][1]);
      if (at < 0) pts.push(t[i]); else pts.length = at;
    }
  }
  stopFishing();
  boy.route = pts; boy.step = 0; boy.target = id; cam.follow = true; cam.focus = null;
  hideHint();
  renderPanel({ type: 'walk', id });
}
function onArrive(){
  S.node = boy.target; boy.route = null; boy.dir = 'down'; saveSoon();
  if (pendingPlot && PLOTS.find(p => p.id === pendingPlot).node === S.node){ showPlot(PLOTS.find(p => p.id === pendingPlot)); pendingPlot = null; }
  else showNode();
}
let pendingPlot = null;

/* ---------- fog of war ---------- */
// Where the boy has been (and a bit around the road) the map is shown in colour, the rest is black. Only the dots he can
// land on (without names) and the gates show through the dark.
// S.sett holds one flag per tile. The colour layer is cut out with a mask whose edge is a pixel pattern.
// How far he sees: less while he walks on a road, more when he stands on a place (Peter 2026-10-18)
const FOG_WALK = 3, FOG_STOP = 5;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const FOG_COLOR = '#000000';
// Debug (button on the page): 0 = off. 1 and 2 = every plot built with the first or the second alternative, 3 = every plot empty.
// In all three there is no fog and every name is shown.
const DEBUG = { mode: 0 };
const seenReal = (x, y) => inb(x, y) && S.sett[y*MW + x] === 1;
const seenAt = (x, y) => DEBUG.mode > 0 || seenReal(x, y);
let maskDirty = true, MASK = null, MASKCTX = null, TMP = null, lastRevealKey = '';
function revealAround(wx, wy, r = FOG_STOP){
  const cx = Math.floor(wx / TS), cy = Math.floor(wy / TS), k = cx + ',' + cy + ',' + r;
  if (k === lastRevealKey) return;
  lastRevealKey = k;
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++){
    if (!inb(x, y) || S.sett[y*MW + x]) continue;
    if (Math.hypot(x - cx, y - cy) <= r + .3){ S.sett[y*MW + x] = 1; maskDirty = true; }
  }
}
function buildMask(){
  const w = MW*TS, h = MH*TS;
  if (!MASK){
    MASK = document.createElement('canvas'); MASK.width = w; MASK.height = h; MASKCTX = MASK.getContext('2d');
    TMP = document.createElement('canvas'); TMP.width = w; TMP.height = h;
  }
  const im = MASKCTX.createImageData(w, h), D = im.data;
  const on = (x, y) => { D[(y*w + x)*4 + 3] = 255; };
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++){
    if (seenReal(tx, ty)){ for (let ly = 0; ly < TS; ly++) for (let lx = 0; lx < TS; lx++) on(tx*TS + lx, ty*TS + ly); continue; }
    const L = seenReal(tx-1, ty), R = seenReal(tx+1, ty), U = seenReal(tx, ty-1), B = seenReal(tx, ty+1);
    const UL = seenReal(tx-1, ty-1), UR = seenReal(tx+1, ty-1), BL = seenReal(tx-1, ty+1), BR = seenReal(tx+1, ty+1);
    if (!(L || R || U || B || UL || UR || BL || BR)) continue;
    for (let ly = 0; ly < TS; ly++) for (let lx = 0; lx < TS; lx++){
      let d = 99;
      if (L) d = Math.min(d, lx + .5); if (R) d = Math.min(d, TS - .5 - lx);
      if (U) d = Math.min(d, ly + .5); if (B) d = Math.min(d, TS - .5 - ly);
      if (UL) d = Math.min(d, Math.hypot(lx + .5, ly + .5)); if (UR) d = Math.min(d, Math.hypot(TS - .5 - lx, ly + .5));
      if (BL) d = Math.min(d, Math.hypot(lx + .5, TS - .5 - ly)); if (BR) d = Math.min(d, Math.hypot(TS - .5 - lx, TS - .5 - ly));
      if (d < 8 && BAYER[(ly & 3)*4 + (lx & 3)] < (1 - d / 8) * 16) on(tx*TS + lx, ty*TS + ly);
    }
  }
  MASKCTX.putImageData(im, 0, 0);
  maskDirty = false;
}

/* ---------- effekter ---------- */
const FX = [];
function sparkle(wx, wy, n, col){
  for (let i = 0; i < n; i++){ const a = Math.random() * Math.PI * 2, s = 18 + Math.random() * 30; FX.push({ k: 'spark', x: wx, y: wy, vx: Math.cos(a)*s, vy: Math.sin(a)*s - 20, t: 0, life: .7 + Math.random()*.5, col: col || (Math.random() < .5 ? '#fee761' : '#ffffff') }); }
}
function dust(wx, wy){
  for (let i = 0; i < 14; i++){ const a = Math.random() * Math.PI * 2, s = 10 + Math.random() * 22; FX.push({ k: 'dust', x: wx + Math.cos(a)*10, y: wy + Math.sin(a)*8, vx: Math.cos(a)*s, vy: Math.sin(a)*s*.6 - 6, t: 0, life: .55 + Math.random()*.35, r: 2 + Math.random()*3 }); }
}
// partiklar: sparks, dust, and drops of water that fall from the roof of a cave and splash
// the pixels of the note that rises from Ihåliga eken (Peter 2026-10-26)
const NOTE_PX = ['..##.', '..#.#', '..#..', '..#..', '.##..', '###..', '.#...'].flatMap((r, y) => [...r].map((c, x) => c === '#' ? [x, y] : null).filter(Boolean));
function drawFX(dt){
  for (let i = FX.length - 1; i >= 0; i--){
    const p = FX[i]; p.t += dt;
    if (p.t > p.life){
      FX.splice(i, 1);
      if (p.k === 'drop') for (let j = 0; j < 4; j++) FX.push({ k: 'spark', x: p.x, y: p.y, vx: (Math.random() - .5) * 30, vy: -12 - Math.random() * 14, t: 0, life: .3, col: '#c0eaff' });
      continue;
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.k === 'spark'){ p.vy += 60 * dt; ctx.fillStyle = p.col; const s = p.t < p.life * .6 ? 2 : 1; ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s); }
    else if (p.k === 'drop'){ ctx.fillStyle = '#c0eaff'; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 2); }
    else if (p.k === 'ring'){   // a ring that spreads on the water where a fish went in or out, flat like the surface
      const q = p.t / p.life, r = 1.5 + q * 5;
      ctx.globalAlpha = .85 * (1 - q); ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 16; i++){ const a = i / 16 * Math.PI * 2; ctx.fillRect(Math.round(p.x + Math.cos(a) * r), Math.round(p.y + Math.sin(a) * r * .45), 1, 1); }
      ctx.globalAlpha = 1;
    }
    else if (p.k === 'not'){   // a white note that sways up from the tree and fades
      const a = Math.min(1, p.t * 3, (p.life - p.t) * 1.5), x = Math.round(p.x + Math.sin(p.t * 3) * 3), y = Math.round(p.y);
      ctx.globalAlpha = Math.max(0, a);
      for (const [c, d] of [['#262b44', 1], ['#ffffff', 0]]){ ctx.fillStyle = c; NOTE_PX.forEach(([nx, ny]) => { for (const [ox, oy] of d ? [[-1, 0], [1, 0], [0, -1], [0, 1]] : [[0, 0]]) ctx.fillRect(x + nx + ox, y + ny + oy, 1, 1); }); }
      ctx.globalAlpha = 1;
    }
    else { p.vx *= .92; p.vy *= .92; const r = Math.max(1, Math.round(p.r * (1 - p.t / p.life))); ctx.fillStyle = p.t < p.life*.5 ? '#ffffff' : '#c0cbdc'; ctx.fillRect(Math.round(p.x) - r, Math.round(p.y) - r, r*2, r*2); }
  }
}
const gateAnim = new Map(), plotAnim = new Map();
function showMap(){ const r = stage.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) stage.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
function focusGate(g){ cam.follow = false; cam.focus = { x: g.x*TS + 8, y: g.y*TS + 8, until: performance.now() + 2200 }; }

/* ---------- ritning ---------- */
function ellipse(cx, cy, rx, ry, col){
  ctx.fillStyle = col;
  const kx = Math.ceil(rx), ky = Math.ceil(ry);
  for (let py = -ky; py < ky; py++) for (let px = -kx; px < kx; px++){
    const dx = (px + .5) / rx, dy = (py + .5) / ry;
    if (dx*dx + dy*dy <= 1) ctx.fillRect(cx + px, cy + py, 1, 1);
  }
}
function drawNode(n, now, reachable){
  const cx = n.x*TS + 8, cy = n.y*TS + 10;
  ellipse(cx, cy + 1, 7, 4.5, 'rgba(63,38,49,.35)');
  ellipse(cx, cy, 7, 4.5, '#3f2631');
  ellipse(cx, cy, 6, 3.5, reachable ? '#ead4aa' : '#8b9bb4');
  // the centre is yellow while something is left to do at the place, grey when all is done (Peter 2026-10-20)
  ellipse(cx, cy, 3.5, 2, !reachable ? '#5a6988' : n.id === 'slott' ? '#e43b44' : nodeActive(n.id) ? '#feae34' : '#8b9bb4');
  ctx.fillStyle = reachable ? '#ffffff' : '#c0cbdc'; ctx.fillRect(cx - 4, cy - 2, 2, 1);
}
// A letter waiting at a place (a part with brev: true in PLACE_PARTS) floats as an envelope over the plate, above the boy's head
// when he stands there (Peter 2026-11-15). Only where he can walk now (reach): where he cannot fetch a letter, or once it is
// taken, there is no envelope at all. It bobs slowly.
const letterAt = id => PLACE_PARTS.some(part => part.brev && part.on(id));
function drawLetterMarks(now, reach){
  const bob = Math.round(Math.sin(now / 380) * 1.5);
  for (const id in NODES){
    if (!nodeShown(id) || !reach.has(id) || !letterAt(id)) continue;
    const n = NODES[id], x = n.x*TS + 8 - ENVELOPE.width / 2, y = n.y*TS - 13 + bob;
    ctx.fillStyle = 'rgba(24,20,37,.3)'; ctx.fillRect(x + 2, n.y*TS + 6, ENVELOPE.width - 4, 1);   // its shadow on the plate
    ctx.drawImage(ENVELOPE, x, y);
  }
}
const FLAG_PLOT = FLAGS.map(f => PLOTS.find(p => f.x >= p.x*TS && f.x < (p.x + 3)*TS && f.y >= p.y*TS && f.y < (p.y + 3)*TS));
// Gamla kvarnen (Peter 2026-10-28): a small wooden tower on the roof with four sails that turn slowly. The sails reach up over
// the trees, so they are drawn here and not as tiles. karta.json kvarn gives the hub in tiles. The frames are turned pixel by
// pixel (nearest), so the sails stay sharp like the rest of the map.
const MILL = karta.kvarn, MILL_STEPS = 16;
let MILL_FRAMES = null;
function millFrames(){
  const N = 64, c = N / 2, base = new Uint8ClampedArray(N * N * 4);
  const set = (x, y, [r, g, b]) => { const i = (y * N + x) * 4; base[i] = r; base[i + 1] = g; base[i + 2] = b; base[i + 3] = 255; };
  const OUT = [63, 38, 49], WOOD = [115, 62, 57], SAIL = [232, 214, 176], LINE = [184, 150, 110];
  for (let arm = 0; arm < 4; arm++){
    const px = [];
    for (let y = 3; y < c - 2; y++){ px.push([0, y, WOOD]); px.push([-1, y, OUT]); px.push([1, y, OUT]); }   // the spar
    for (let y = 4; y < c - 9; y++) for (let x = 2; x <= 8; x++){   // the lattice sail on one side of the spar
      const edge = x === 8 || y === 4 || y === c - 10;
      px.push([x, y, edge ? OUT : (y % 4 === 0 || x === 5) ? LINE : SAIL]);
    }
    for (const [x, y, col] of px){
      let X = c + x, Y = y;   // the arm pointing up, then turned a quarter at a time
      for (let r = 0; r < arm; r++) [X, Y] = [N - 1 - Y, X];
      set(X, Y, col);
    }
  }
  const frames = [];
  for (let k = 0; k < MILL_STEPS; k++){
    const a = k / MILL_STEPS * Math.PI / 2, cs = Math.cos(a), sn = Math.sin(a);
    const cv2 = document.createElement('canvas'); cv2.width = cv2.height = N;
    const g = cv2.getContext('2d'), img = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++){
      const dx = x + .5 - c, dy = y + .5 - c, sx = Math.floor(c + dx * cs + dy * sn), sy = Math.floor(c - dx * sn + dy * cs);
      if (sx < 0 || sy < 0 || sx >= N || sy >= N) continue;
      const i = (sy * N + sx) * 4, j = (y * N + x) * 4;
      for (let q = 0; q < 4; q++) img.data[j + q] = base[i + q];
    }
    g.putImageData(img, 0, 0); frames.push(cv2);
  }
  return frames;
}
function drawMill(now){
  if (!MILL) return;
  if (!MILL_FRAMES) MILL_FRAMES = millFrames();
  const hx = Math.round(MILL.x * TS), hy = Math.round(MILL.y * TS), roof = Math.round(MILL.tak * TS);
  // the tower: wooden boards from the roof up to the hub, with a small pointed cap
  ctx.fillStyle = '#3f2631'; ctx.fillRect(hx - 6, hy - 3, 12, roof - hy + 3);
  ctx.fillStyle = '#733e39'; ctx.fillRect(hx - 5, hy - 2, 10, roof - hy + 1);
  ctx.fillStyle = '#9e5b4a'; for (let y = hy; y < roof; y += 3) ctx.fillRect(hx - 5, y, 10, 1);
  ctx.fillStyle = '#3f2631'; for (let i = 0; i < 6; i++) ctx.fillRect(hx - 6 + i, hy - 4 - i, 12 - 2 * i, 1);
  const k = Math.floor(now / 200) % MILL_STEPS;
  ctx.drawImage(MILL_FRAMES[k], hx - 32, hy - 32);
  ctx.fillStyle = '#3f2631'; ctx.fillRect(hx - 2, hy - 2, 4, 4);
  ctx.fillStyle = '#c0cbdc'; ctx.fillRect(hx - 1, hy - 1, 2, 2);
}
function drawFlag(f, now, i){
  const x = f.x, y = f.y;
  ctx.fillStyle = '#3f2631'; ctx.fillRect(x, y - 10, 1, 11);
  const w = Math.floor(now / 260 + i) % 2;
  ctx.fillStyle = '#3f2631'; ctx.fillRect(x + 1, y - 11, 7, 6);
  ctx.fillStyle = i === 2 ? '#0099db' : '#e43b44'; ctx.fillRect(x + 1, y - 10, 6, 4);
  ctx.fillStyle = i === 2 ? '#2ce8f5' : '#f6757a'; ctx.fillRect(x + 1, y - 10, 6, 1);
  if (w){ ctx.fillStyle = '#3f2631'; ctx.fillRect(x + 4, y - 11, 1, 1); ctx.fillRect(x + 7, y - 7, 1, 2); }
  else { ctx.fillStyle = '#3f2631'; ctx.fillRect(x + 6, y - 6, 2, 1); }
}
function drawPlot(p, now){
  const ox = p.x*TS, oy = p.y*TS;
  const built = builtShown(p);
  const a = plotAnim.get(p.id);
  if (built){
    let lift = 0;
    if (a){ const t = (now - a) / 1000; if (t < .35) return; if (t < .7) lift = Math.round(Math.sin((t - .35) / .35 * Math.PI) * 4); }
    plotTiles(p).forEach((row, dy) => row.forEach((i, dx) => { if (filled(i)) tile(ctx, i, ox + dx*TS, oy + dy*TS - lift); }));
  } else {
    if (p.skog) return;
    emptyTiles(p).forEach((row, dy) => row.forEach((i, dx) => { if (filled(i)) tile(ctx, i, ox + dx*TS, oy + dy*TS); }));
  }
}
function drawBoy(now){
  let frames = BOY[boy.dir];
  let f = 0, bob = 0;
  if (boy.route || boy.walking){ f = Math.floor(now / 130) % frames.length; }
  else { bob = (Math.floor(now / 480) % 2) ? 1 : 0; }
  const x = Math.round(boy.x), y = Math.round(boy.y) - 6 + bob;
  ctx.fillStyle = 'rgba(63,38,49,.35)'; ctx.fillRect(x + 4, Math.round(boy.y) + 9, 8, 2); ctx.fillRect(x + 3, Math.round(boy.y) + 10, 10, 1);
  ctx.drawImage(frames[f], x, y);
}
function drawPet(id, st, now, k){
  const P = PETS[id], f = (st.moved ? Math.floor(now / 140 + k) : Math.floor(now / 650 + k)) % 2;
  const bob = P.lyft ? Math.round(Math.sin(now / 210 + k * 2)) : 0;
  const x = Math.round(st.x), y = Math.round(st.y) - 6 - P.lyft + bob;
  ctx.fillStyle = 'rgba(63,38,49,.35)'; ctx.fillRect(x + 5, Math.round(st.y) + 9, 6, 2); ctx.fillRect(x + 4, Math.round(st.y) + 10, 8, 1);
  ctx.drawImage((st.left ? P.left : P.right)[f], x, y);
}
// The boy and the pets are drawn from the back to the front
function drawActors(now){
  const list = [{ y: boy.y, draw: () => drawBoy(now) }];
  activePets().forEach((id, k) => {
    const p = petPos(k), st = petState.get(id) || { x: p.x, y: p.y, left: false, moved: false };
    const dx = p.x - st.x;
    st.moved = Math.hypot(dx, p.y - st.y) > .05;
    if (dx < -.15) st.left = true; else if (dx > .15) st.left = false;
    st.x = p.x; st.y = p.y; petState.set(id, st);
    list.push({ y: p.y, draw: () => drawPet(id, st, now, k) });
  });
  list.sort((a, b) => a.y - b.y).forEach(a => a.draw());
}
function pill(x, y, parts, opts){
  opts = opts || {};
  const fs = Math.round(8 * dpr), gap = Math.round(4*dpr);
  ctx.font = `${fs}px "Press Start 2P", ui-monospace, monospace`;
  const items = parts.map(p => {
    if (typeof p === 'string') return { t: p, w: Math.ceil(ctx.measureText(p).width) };
    const s = Math.max(1, Math.round(dpr * 13 / p.height));
    return { c: p, s, w: p.width * s, h: p.height * s };
  });
  const padX = Math.round(6*dpr), h = Math.round(19*dpr);
  const w = padX*2 + items.reduce((a, it) => a + it.w, 0) + gap * (items.length - 1);
  const left = Math.round(x - w/2), top = Math.round(y - h);
  ctx.fillStyle = '#3f2631'; ctx.fillRect(left - Math.round(dpr), top - Math.round(dpr), w + 2*Math.round(dpr), h + 2*Math.round(dpr));
  ctx.fillStyle = opts.bg || '#262b44'; ctx.fillRect(left, top, w, h);
  ctx.fillStyle = opts.edge || '#3a4466'; ctx.fillRect(left, top + h - Math.round(2*dpr), w, Math.round(2*dpr));
  let cx = left + padX;
  ctx.textBaseline = 'middle';
  for (const it of items){
    if (it.c) ctx.drawImage(it.c, cx, Math.round(top + (h - it.h) / 2 - dpr), it.w, it.h);
    else { ctx.fillStyle = opts.color || '#ffffff'; ctx.fillText(it.t, cx, top + h/2); }
    cx += it.w + gap;
  }
}
let terrainFrame = 0, lastWater = 0, lastT = performance.now();

function frame(now){
  const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  if (!TERRAIN.length || !viewW){ requestAnimationFrame(frame); return; }
  if (LEVEL){ levelFrame(now, dt); requestAnimationFrame(frame); return; }
  // gång
  if (boy.route){
    const speed = 72 * dt;
    let left = speed;
    while (left > 0 && boy.route){
      const [tx, ty] = boy.route[boy.step];
      const gx = tx*TS, gy = ty*TS, dx = gx - boy.x, dy = gy - boy.y, d = Math.hypot(dx, dy);
      if (Math.abs(dx) > Math.abs(dy)) boy.dir = dx > 0 ? 'right' : 'left'; else if (d > 0) boy.dir = dy > 0 ? 'down' : 'up';
      if (d <= left){ boy.x = gx; boy.y = gy; left -= d; boy.step++; if (boy.step >= boy.route.length){ onArrive(); } }
      else { boy.x += dx / d * left; boy.y += dy / d * left; left = 0; }
    }
  }
  { const lp = trail[trail.length - 1]; if (Math.hypot(boy.x - lp.x, boy.y - lp.y) >= 1){ trail.push({ x: boy.x, y: boy.y }); if (trail.length > 700) trail.splice(0, 100); } }
  if (RESA) stepTravel(now); else revealAround(boy.x + 8, boy.y + 8, boy.route ? FOG_WALK : FOG_STOP);
  // kamera
  let tx, ty;
  if (cam.focus && now < cam.focus.until){ [tx, ty] = centerOn(cam.focus.x, cam.focus.y); }
  else if (cam.focus){ cam.focus = null; cam.follow = true; [tx, ty] = centerOn(boy.x + 8, boy.y + 8); }
  else if (cam.follow){ [tx, ty] = centerOn(boy.x + 8, boy.y + 8); }
  else { [tx, ty] = clampCam(cam.x, cam.y); }
  const k = 1 - Math.exp(-dt * 7);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  if (Math.abs(tx - cam.x) < .05) cam.x = tx; if (Math.abs(ty - cam.y) < .05) cam.y = ty;

  if (now - lastWater > 380){ terrainFrame = (terrainFrame + 1) % 3; lastWater = now; }
  const sh = shake(now), ox = Math.round((cam.x + sh) * scaleDev), oy = Math.round((cam.y + sh * .6) * scaleDev);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = FOG_COLOR; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(scaleDev, 0, 0, scaleDev, -ox, -oy);
  ctx.imageSmoothingEnabled = false;
  if (DEBUG.mode){ ctx.drawImage(TERRAIN[terrainFrame], 0, 0); }
  else {
    if (maskDirty) buildMask();
    ctx.fillStyle = FOG_COLOR; ctx.fillRect(0, 0, MW*TS, MH*TS);
    const tc = TMP.getContext('2d');
    tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, TMP.width, TMP.height);
    tc.drawImage(TERRAIN[terrainFrame], 0, 0);
    tc.globalCompositeOperation = 'destination-in'; tc.drawImage(MASK, 0, 0);
    ctx.drawImage(TMP, 0, 0);
  }

  const reach = new Set([S.node]); { const q = [S.node]; while (q.length){ const n = q.shift(); for (const e of edgesOf(n)) if (edgeOpen(e)){ const m = otherEnd(e, n); if (!reach.has(m)){ reach.add(m); q.push(m); } } } }
  for (const p of PLOTS) if (seenAt(p.x + 1, p.y + 1)) drawPlot(p, now);
  FLAGS.forEach((f, i) => {
    // A flag that stands on a plot moves up onto the roof when something is built there, so it does not cover the door
    const p = FLAG_PLOT[i], at = p && builtShown(p) ? { x: p.x*TS + 24, y: p.y*TS + 2 } : f;
    if (seenAt(Math.floor(at.x / TS), Math.floor(at.y / TS))) drawFlag(at, now, i);
  });
  if (MILL && seenAt(Math.floor(MILL.x), Math.floor(MILL.tak))) drawMill(now);
  for (const id in NODES) if (nodeShown(id)) drawNode(NODES[id], now, reach.has(id));
  for (const g of GATES){
    if (!gateShown(g)) continue;
    const open = gateOpen(g);
    const a = gateAnim.get(g);
    let img = open ? GATE_OPEN : GATE_CLOSED, shake = 0;
    if (a){ const t = (now - a) / 1000; if (t < .6){ img = GATE_CLOSED; shake = (Math.floor(t * 30) % 2) ? 1 : -1; } else if (t > 2) gateAnim.delete(g); }
    ctx.drawImage(img, g.x*TS + shake, g.y*TS - 4);
  }
  if (SCENE && !S.natt) SCENE = null;
  if (pendingTickets().length || chestOpening){
    const t = chestOpening ? (now - chestOpening) / 1000 : 0, shake = chestOpening && t < .6 ? (Math.floor(t * 30) % 2 ? 1 : -1) : 0;
    const glow = Math.floor(now / 400) % 2;
    // Gold glitter that rises from the closed chest now and then, so that it is easy to see and tempting to tap
    if (!chestOpening && now - chestGlitter > 80){
      chestGlitter = now;
      const gx = CHEST_AT.x*TS + 2 + Math.random() * 12, gy = CHEST_AT.y*TS + 3 + Math.random() * 8;
      FX.push({ k: 'spark', x: gx, y: gy, vx: (Math.random() - .5) * 8, vy: -14 - Math.random() * 14, t: 0, life: .7 + Math.random() * .5, col: Math.random() < .6 ? '#fee761' : '#ffffff' });
    }
    if (!chestOpening && glow){ ctx.fillStyle = 'rgba(254,231,97,.35)'; ctx.fillRect(CHEST_AT.x*TS - 1, CHEST_AT.y*TS + 1, 18, 13); }
    ctx.drawImage(chestOpening && t >= .6 ? CHEST_OPEN : CHEST, CHEST_AT.x*TS + shake, CHEST_AT.y*TS);
  }
  drawJumps(now, null);
  drawTwin(now);
  if (!FLIGHT && !RESA) drawActors(now);
  drawTravel(now);
  drawScene(now);
  drawFX(dt);

  drawMist(now);
  // natt: fades in and out when he sleeps in Hemmet
  nightLevel += ((S.natt ? 1 : 0) - nightLevel) * Math.min(1, dt * 1.6);
  if (Math.abs(nightLevel - (S.natt ? 1 : 0)) < .005) nightLevel = S.natt ? 1 : 0;
  if (nightLevel > 0) drawNight(now, nightLevel);
  drawPondGlow(now); drawPipeGlow(now);
  drawStarfall(now, dt);
  drawFlight(now); drawRuinStar(now);
  drawLetterMarks(now, reach);
  // etiketter i skärmskala
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const sx = wx => wx * scaleDev - ox, sy = wy => wy * scaleDev - oy;
  for (const g of GATES){
    if (gateOpen(g) || !gateShown(g)) continue;
    pill(sx(g.x*TS + 8), sy(g.y*TS - 6), [LOCK, String(g.req), STAR], { color: '#fee761' });
  }
  // What things cost is not shown on the map (Peter 2026-10-18), only in the panel. The stars a gate needs are shown above.
  for (const id in NODES){
    const n = NODES[id], here = id === S.node && !boy.route;
    if (!seenAt(n.x, n.y) || hiddenNode(id)) continue;
    pill(sx(n.x*TS + 8), sy(n.y*TS + (n.labelAbove ? -1 : 31)), [n.name], { color: here ? '#fee761' : '#ffffff', edge: here ? '#feae34' : '#3a4466' });
  }
  requestAnimationFrame(frame);
}

/* ---------- dimman ---------- */
// A thin veil of mist drifts over Dimmossen (Peter 2026-10-23): a few soft white bands that move slowly back and forth. It is
// only drawn once the place has been seen, so it never lies on top of the black of the unexplored map.
function drawMist(now){
  const n = NODES.dimmossen; if (!n || (!DEBUG.mode && !seenAt(n.x, n.y))) return;
  const t = now / 1000, mx = (n.x + .5) * TS, my = (n.y + .3) * TS;
  const blob = (cx, cy, rx, ry, a) => {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(232,238,246,${a})`); g.addColorStop(1, 'rgba(232,238,246,0)');
    ctx.fillStyle = g; ctx.fillRect(-rx, -rx, rx * 2, rx * 2); ctx.restore();
  };
  // a soft haze over the whole bog (Peter 2026-10-23: denser, about four tiles to each side of Dimmossen), and bands that drift in it
  blob(mx + 8, my - 4, 80, 30, .35);
  for (let i = 0; i < 14; i++){
    const cx = mx + (i % 7 - 3) * 18 + 8 + Math.sin(t * .13 + i * 1.7) * 12, cy = my + (Math.floor(i / 7) * 2 - 1) * 9 + Math.sin(t * .21 + i) * 3;
    blob(cx, cy, 28 + (i % 3) * 8, 7 + (i % 2) * 3, .45);
  }
}

/* ---------- banor: små kartor där han går fritt ---------- */
// A level (bana, data/banor.json) is its own small map that he enters from a place on the big map (Peter 2026-10-24: the cave
// under the mountains between Sjöviken and Södra bron). In a level he walks freely, one tile at a time: with the arrow keys,
// the arrows on the map, or by tapping where he wants to go. It is dark there. Only what his light reaches shows, and what he
// has seen stays dimly visible. He can always go in, but without a lit light he only gets as far as the daylight reaches
// (utanLjus steps from an opening) or where he has already been with a light (Peter 2026-10-24). The letters in rutor: # rock, . floor, ~ water, E the way in
// and X the way out (he leaves when he steps on them), and the letters in bild (decoration, the ones in hinder are in the
// way), ljus (something that shines by itself), saker (a thing he picks up) and aventyr (an adventure next to that letter).
// Along the water he can fish (fiske, a place in berattelse.json fiske.platser). He is still at his place on the big map
// (S.node) while he is in a level, so a reload puts him back outside.
const LIGHTS = { lykta: '255,210,120', flaskat: '90,170,255', eldflugor: '150,230,90' };
const LIGHT_TEXT = { lykta: ['Du tände lyktan.', 'Du släckte lyktan.'], eldflugor: ['Du öppnar locket lite, och eldflugorna börjar blinka.', 'Du skruvar på locket, och eldflugorna somnar.'],
  flaskat: ['Irrblosset vaknar och lyser blått.', 'Irrblosset somnar i burken.'] };
const litLight = () => Object.keys(LIGHTS).find(id => S.tant && S.tant[id] && S.saker.includes(id)) || null;
// the level at a place: its way in (ingang) or the way out at the other end (utgang). A level may have only one opening (Pärltornet)
const levelAt = id => Object.entries(BANOR).find(([, d]) => d.ingang === id || d.utgang === id) || null;
// a level that opens with something he has done (oppnas, one of GJORT): Guldgrottan with the oak (ekenOppen, Peter 2026-12-13)
const levelOpen = d => !d.oppnas || !!S[d.oppnas];
// an adventure in a level is over when it is played, or when he already has the animal he sees there (syns) from somewhere else:
// Knaster in Guldgrottan, whom he can also get at the oak (2026-12-13)
const lvAdvDone = (lid, ch) => { const a = BANOR[lid].aventyr[ch]; return !!S.stopp[`bana:${lid}:${ch}`] || (!!a.syns && S.djur.includes(a.syns)); };
// something is left in a level while a thing lies there, an adventure is not played or a fish there is not in the book
const levelLeft = lid => { const d = BANOR[lid]; return Object.values(d.saker || {}).some(id => !S.saker.includes(id)) || Object.keys(d.aventyr || {}).some(ch => !lvAdvDone(lid, ch)) || (!!d.fiske && newFishAt(d.fiske))
  || (!!d.hacka && S.saker.includes(d.hacka.verktyg) && d.hacka.kristaller.some(c => !S.hackat.includes(`${lid}:${c.x},${c.y}`) && crystalHolds(c)))
  || (!!d.brunn && !brunnStat(d) && Object.keys(d.portar || {}).every(ch => portOpen(d, ch)) && d.brunn.stjarnfynd.some(id => S.saker.includes(id)))
  || brunnPrisWaits(d); };
// Each star room keeps its own state (brunn.stat, a field in S): Stjärnbrunnen S.brunnen and the gold room S.guldbrunnen
// (2026-12-13), { fynd } once the star has risen
const brunnStat = d => (d.brunn && S[d.brunn.stat || 'brunnen']) || null;
// what the crystal pool gives for the find he dropped in it (brunn.pris, Peter 2026-12-03), and whether it still lies there
const brunnPris = d => (d.brunn && brunnStat(d) && d.brunn.pris && d.brunn.pris[brunnStat(d).fynd]) || null;
const brunnPrisWaits = d => { const id = brunnPris(d); return !!id && !!SAKER[id] && !S.saker.includes(id); };
let LEVEL = null;   // { id, def, w, h, door, seen, held, path, move, spot, img, lamps, glints, pos }
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
// A port in a level (portar in banor.json, Kristallporten 2026-11-17) is a crystal cluster in the way until the flute opens it.
// Its id is then kept in S.hittat, and its letter is floor.
const portOpen = (d, ch) => !!(d.portar && d.portar[ch] && S.hittat.includes(d.portar[ch].id));
// A big picture over several tiles (stora in banor.json, Peter 2026-11-30: the giant crystal and the gate of three crystals): its
// letter fills a block of w x h cells, bild has the top left tile, and each cell takes the tile at the same place in the tileset.
// blockAt gives the block's top left cell, its size and its middle in pixels.
function blockAt(L, ch){
  const [x0, y0] = L.pos[ch], [w, h] = (L.def.stora && L.def.stora[ch]) || [1, 1];
  return { x0, y0, w, h, cx: (x0 + w / 2) * TS, cy: (y0 + h / 2) * TS };
}
function blockRef(L, ch, x, y){
  // a thing can look different once its adventure is played (bildKlar: the chest in Pärltornet stands open)
  const ref = L.def.bildKlar && L.def.bildKlar[ch] && lvAdvDone(L.id, ch) ? L.def.bildKlar[ch] : L.def.bild[ch];
  if (!L.def.stora || !L.def.stora[ch]) return ref;
  const m = /^(\w+):(\d+),(\d+)$/.exec(ref), [x0, y0] = L.pos[ch];
  return `${m[1]}:${+m[2] + x - x0},${+m[3] + y - y0}`;
}
// A blue crystal he has hacked apart is a heap of shards that shines a little, and he can walk over it (hacka in banor.json,
// Peter 2026-11-30). S.hackat holds "level:x,y".
const lvHacked = (x, y) => !!(LEVEL.def.hacka && S.hackat.includes(`${LEVEL.id}:${x},${y}`));
// Something in the way until an adventure is played (sparr, letter: the adventure's letter): Silke's web over the stairs in Pärltornet
const lvSparr = ch => { const s = LEVEL.def.sparr; return !!(s && s[ch] && lvAdvDone(LEVEL.id, s[ch])); };
// the adventure that frees a stair with something in the way in front of it, or null when the stair is free
function webOver(ch){
  const L = LEVEL, s = L.def.sparr || {}, cells = [];
  if (s[ch]) return lvSparr(ch) ? null : s[ch];
  L.def.rutor.forEach((r, y) => [...r].forEach((c, x) => { if (c === ch) cells.push([x, y]); }));
  for (const [x, y] of cells) for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]){ const c = lvCell(x + dx, y + dy); if (s[c]) return s[c]; }
  return null;
}
// Stairs (trappor, Pärltornet 2026-12-23): a letter and the letter of the other end. Stepping on one puts him beside the other, on
// the floor above or below. Like the openings E and X they are an end of a walk, never a way through.
const isEnd = c => c === 'E' || c === 'X' || !!(LEVEL.def.trappor && LEVEL.def.trappor[c]);
// Floors (zoner): the rows of the level that are one floor, with its own name, text, floor and wall. Only the floor he is on is
// drawn. himmel is the roof: open air, no dark, and the map below.
const zoneAt = (d, y) => (d.zoner || []).find(z => y >= z.rader[0] && y <= z.rader[1]) || null;
const inZone = (L, y) => !L.zon || (y >= L.zon.rader[0] && y <= L.zon.rader[1]);
const onRoof = () => !!(LEVEL && LEVEL.zon && LEVEL.zon.himmel);
const lvCell = (x, y) => { if (!LEVEL || y < 0 || y >= LEVEL.h || x < 0 || x >= LEVEL.w) return '#'; const ch = LEVEL.def.rutor[y][x]; return portOpen(LEVEL.def, ch) || lvSparr(ch) ? '.' : lvHacked(x, y) ? LEVEL.def.hacka.skarvor : ch; };
// the pool in Stjärnbrunnen is crystal he can walk on once the star is lit (S.brunnen, Peter 2026-12-03), in the gold room gold
const poolSolid = c => !!LEVEL.def.brunn && !!brunnStat(LEVEL.def) && c === LEVEL.def.brunn.bokstav;
const lvFree = (x, y) => { const c = lvCell(x, y); return c !== '#' && c !== '~' && (!(LEVEL.def.hinder || '').includes(c) || poolSolid(c)); };
const lvTile = () => [Math.round(boy.x / TS), Math.round(boy.y / TS)];
// without a lit light: only near an opening (L.near) or where he has seen with his light
const lvCanGo = (x, y) => !!litLight() || onRoof() || !!LEVEL.near[y * LEVEL.w + x] || !!LEVEL.seen[y * LEVEL.w + x];
const levelBusy = () => !$('#modal').hidden || !current || current.type !== 'bana';
// A guard stands at the way in by day and lets nobody in; at night he sleeps and he can sneak past. When he has seen
// Gråskuggan row away (the adventure `borta` has begun) the guard is gone (berattelse.json vakt, Peter 2026-10-24).
const VAKT = berattelse.vakt;
const guardGone = () => !VAKT || !!S.stopp[VAKT.borta] || !!S.steg['stopp:' + VAKT.borta];
const guardHere = id => !!VAKT && VAKT.plats === id && !guardGone();
// An answer can give a rumour (rykte), heard only when he asks that question (Holger and the grey figure, 2026-11-15)
function talkGuard(line, rykte){
  startDialog([{ p: VAKT.person, t: line || VAKT.hej }], () => {
    if (rykte) hearRumor(rykte);
    return [
      ...VAKT.fragor.map(f => ({ label: esc(f.label), run: () => talkGuard(f.svar, f.rykte) })),
      { label: 'Tillbaka', alt: true, run: toNode },
    ];
  });
}
// At night he goes closer and sees the sleeping guard (his portrait), and chooses to sneak in or turn back
function sneakGuard(lid, side){
  startDialog([{ p: VAKT.person, t: VAKT.sover }], () => [
    { label: esc(VAKT.smyg), run: () => { dlg = null; enterLevel(lid, side); showMap(); } },
    { label: esc(VAKT.vand), alt: true, run: toNode },
  ]);
}
function levelEntryBlock(id){
  const [lid, d] = levelAt(id), T = d.texter, side = d.ingang === id ? 'in' : 'ut', here = S.node === id && !boy.route;
  if (guardHere(id) && !S.natt) return `<div class="plot"><div><b>${esc(VAKT.rubrik)}</b></div>${here ? `<button class="btn" type="button" data-vakt="1">${esc(VAKT.knapp)}</button>` : ''}</div>`;
  if (guardHere(id)) return `<div class="plot"><div><b>${esc(VAKT.rubrikNatt)}</b></div>${here ? `<button class="btn" type="button" data-vaktnatt="${lid}:${side}">${esc(VAKT.knappNatt)}</button>` : ''}</div>`;
  return `<div class="plot"><div><b>${esc(T.rubrik)}</b></div>${here ? `<button class="btn" type="button" data-bana="${lid}:${side}">${esc(T.gaIn)}</button>` : ''}</div>`;
}
function enterLevel(lid, side){
  const d = BANOR[lid], door = side === 'ut' ? 'X' : 'E';
  stopFishing(); hideHint();
  const w = d.rutor[0].length, h = d.rutor.length, pos = {};
  d.rutor.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '#' && ch !== '.' && ch !== '~' && !pos[ch]) pos[ch] = [x, y]; }));
  LEVEL = { id: lid, def: d, w, h, door, pos, seen: new Uint8Array(w * h), seenDirty: true, held: null, path: null, move: null, spot: null, drip: 0, darkToast: 0 };
  // how far the daylight reaches: utanLjus steps from each opening
  LEVEL.near = new Uint8Array(w * h);
  // (from the stairs too, so that he never gets stuck on a floor without his light)
  for (const ch of ['E', 'X', ...Object.keys(d.trappor || {})].filter(c => pos[c])){
    const q = [];
    d.rutor.forEach((r, y) => [...r].forEach((c, x) => { if (c === ch) q.push([x, y]); }));
    const dist = new Map(q.map(c => [c.join(','), 0]));
    while (q.length){
      const [x, y] = q.shift(), n = dist.get(x + ',' + y);
      LEVEL.near[y * w + x] = 1;
      if (n >= (d.utanLjus || 0)) continue;
      for (const [dx, dy] of Object.values(DIRS)){ const k = (x + dx) + ',' + (y + dy); if (!dist.has(k) && lvFree(x + dx, y + dy)){ dist.set(k, n + 1); q.push([x + dx, y + dy]); } }
    }
  }
  // he starts one step inside the opening, facing into the cave, and the animals come in after him
  const [ox, oy] = pos[door];
  const [sx, sy] = Object.values(DIRS).map(([dx, dy]) => [ox + dx, oy + dy]).find(([x, y]) => lvFree(x, y) && !isEnd(lvCell(x, y)));
  boy.route = null; boy.walking = false; boy.x = sx * TS; boy.y = sy * TS;
  boy.dir = sy < oy ? 'up' : sy > oy ? 'down' : sx < ox ? 'left' : 'right';
  trail.length = 0; trail.push({ x: ox * TS, y: oy * TS }, { x: boy.x, y: boy.y }); petState.clear();
  LEVEL.zon = zoneAt(d, sy);
  LEVEL.img = levelPicture();
  levelLights();
  markLevelSeen();
  cam.follow = true; cam.focus = null; centerOn(boy.x + 8, boy.y + 8, true);
  // the panel first, so he can walk at once even if something after it fails
  $('#dpad').hidden = false; showNode();
  toast(litLight() ? d.in : d.texter.inMorkt); musicSync();
}
// What shines by itself in the level (ljus), and the glints on the water. Built again when a crystal is hacked apart.
function levelLights(){
  const L = LEVEL, d = L.def, r = rng(31);
  L.lamps = []; L.glints = [];
  d.rutor.forEach((row, y) => inZone(L, y) && [...row].forEach((_, x) => {
    // a big picture (stora) shines once, from its middle; an open port is floor and a hacked crystal its shards (lvCell)
    const ch = lvCell(x, y), l = d.ljus && d.ljus[ch], big = d.stora && d.stora[ch] ? blockAt(L, ch) : null;
    if (l && (!big || (x === big.x0 && y === big.y0))) L.lamps.push({ x: big ? big.cx : x * TS + 8, y: big ? big.cy : y * TS + 8, r: l[0] * TS, a: l[1], c: l[2], k: l[3], ch });
    if ((ch === '~' || (d.brunn && ch === d.brunn.bokstav)) && r() < .5) L.glints.push({ x: x * TS + 2 + Math.floor(r() * 12), y: y * TS + 4 + Math.floor(r() * 10), ph: r() * 6.3, sp: 400 + r() * 700 });
  }));
}
// Up or down the stairs: he comes out beside the other end, and the floor he left is gone from the
// picture. A held arrow stops, or he would walk straight back.
function climb(ch){
  const L = LEVEL, to = L.def.trappor[ch], cells = [];
  L.def.rutor.forEach((r, y) => [...r].forEach((c, x) => { if (c === to) cells.push([x, y]); }));
  const out = [[0, 1], [-1, 0], [1, 0], [0, -1]].flatMap(([dx, dy]) => cells.map(([x, y]) => [x, y, dx, dy])).filter(([x, y, dx, dy]) => lvFree(x + dx, y + dy) && !isEnd(lvCell(x + dx, y + dy)));
  // best a side where one more step the same way does not take him straight back
  const [hx, hy] = DIRS[boy.dir] || [0, 0], [sx, sy, dx, dy] = out.find(([x, y, dx, dy]) => !isEnd(lvCell(x + dx + hx, y + dy + hy))) || out[0];
  L.held = null; L.path = null; L.move = null;
  boy.x = (sx + dx) * TS; boy.y = (sy + dy) * TS; boy.dir = dy > 0 ? 'down' : dx < 0 ? 'left' : dx > 0 ? 'right' : 'up';
  trail.length = 0; trail.push({ x: sx * TS, y: sy * TS }, { x: boy.x, y: boy.y }); petState.clear();
  L.zon = zoneAt(L.def, sy + dy); L.fade = performance.now(); L.sky = null;
  if (onRoof()) for (let y = L.zon.rader[0]; y <= L.zon.rader[1]; y++) for (let x = 0; x < L.w; x++) L.seen[y * L.w + x] = 1;
  L.img = levelPicture(); levelLights(); markLevelSeen(); L.seenDirty = true;
  cam.follow = true; cam.focus = null; centerOn(boy.x + 8, boy.y + 8, true);
  L.spot = levelSpot(); showNode(); musicSync();
}
function leaveLevel(door){
  const d = LEVEL.def, node = door === 'X' ? d.utgang : d.ingang;
  LEVEL = null; $('#dpad').hidden = true; boy.walking = false;
  const found = NODES[node].hidden && !S.hittat.includes(node);
  if (found){ S.hittat.push(node); buildTerrain(); renderRumors(); }
  S.node = node; saveSoon();
  placeBoy(node); boy.dir = 'down';
  lastRevealKey = ''; revealAround(boy.x + 8, boy.y + 8);
  cam.follow = true; cam.focus = null; centerOn(boy.x + 8, boy.y + 8, true);
  musicSync(); showNode();
  if (found){ sparkle(boy.x + 8, boy.y + 2, 26); toast(d.texter.hittade); } else toast(d.ut);
}
// The picture of the level is drawn once: rock, floor, water and decoration. Rock far from the floor is plain dark, rock along
// the floor shows its face where the floor lies below it, and the water gets a dark lip where it meets the shore.
function levelPicture(){
  const L = LEVEL, B = L.def.bild, Z = L.zon, golv = Z ? Z.golv : B.golv, vagg = Z ? Z.vagg : B.vagg, c = document.createElement('canvas'); c.width = L.w * TS; c.height = L.h * TS;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  // the pool in Stjärnbrunnen (brunn) is drawn like the lake, as water of its own: he cannot fish or walk there
  const POOL = L.def.brunn && L.def.brunn.bokstav;
  let wet = '~';
  const wall = (cx, cy) => lvCell(cx, cy) === '#', water = (cx, cy) => lvCell(cx, cy) === wet;
  const near = (cx, cy) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!wall(cx + dx, cy + dy)) return true; return false; };
  for (let cy = 0; cy < L.h; cy++) for (let cx = 0; cx < L.w; cx++){
    if (!inZone(L, cy)) continue;
    const ch = lvCell(cx, cy), px = cx * TS, py = cy * TS;
    if (ch === '#'){
      if (near(cx, cy)) tile(x, vagg, px, py);   // the same rock all round (Peter 2026-10-25: no bands along the upper walls)
      else if (!Z || !Z.himmel){ x.fillStyle = '#140e12'; x.fillRect(px, py, TS, TS); }   // round the roof there is only air
      continue;
    }
    if (ch === '~' || ch === POOL){
      wet = ch;
      const col = !water(cx - 1, cy) ? 0 : !water(cx + 1, cy) ? 2 : 1, row = !water(cx, cy - 1) ? 0 : !water(cx, cy + 1) ? 2 : 1;
      tile(x, B.vatten[row * 3 + col], px, py);
      x.fillStyle = 'rgba(20,12,16,.55)';
      if (!water(cx, cy - 1)) x.fillRect(px, py, TS, 3);
      if (!water(cx - 1, cy)) x.fillRect(px, py, 2, TS);
      if (!water(cx + 1, cy)) x.fillRect(px + TS - 2, py, 2, TS);
      if (!water(cx, cy + 1)) x.fillRect(px, py + TS - 1, TS, 1);
      continue;
    }
    tile(x, (L.def.paVagg || '').includes(ch) ? vagg : golv, px, py);   // paVagg: things that hang on the wall (a window, the top of a shelf)
    if (ch === L.def.rals) drawRail(x, cx, cy, px, py);
    else if (B[ch]) tile(x, blockRef(L, ch, cx, cy), px, py);
  }
  return c;
}
// Mine rails (rals in banor.json, Peter 2026-10-25). A rail tile joins the rail tiles and openings next to it. Straight pieces
// are the pack's own (bild ralsLodrat and ralsVagrat); the pack has no curves that can lie on the floor and no buffer, so those
// are drawn here in the same colours: two joins at an angle make a curve, three a switch (straight on, and a curve towards the
// way in), and where the rails end a wooden buffer with a red board stops them.
const RAIL = { plank: '#a67557', plankM: '#905e43', plankD: '#4b3c39', railD: '#354951', rail: '#758276', railK: '#1d2c33', red: '#e43b44' };
function drawRail(c, cx, cy, px, py){
  const R = LEVEL.def.rals, B = LEVEL.def.bild, at = (dx, dy) => [R, 'E', 'X'].includes(lvCell(cx + dx, cy + dy));
  const has = { up: at(0, -1), down: at(0, 1), left: at(-1, 0), right: at(1, 0) };
  const ends = Object.keys(has).filter(k => has[k]);
  c.save(); c.translate(px, py);
  const straight = vertical => tile(c, vertical ? B.ralsLodrat : B.ralsVagrat, 0, 0);
  const curve = (v, h, onTop) => {   // between up or down (v) and left or right (h): arcs round the shared corner of the tile
    const ox = h === 'right' ? 16 : 0, oy = v === 'down' ? 16 : 0;
    c.save(); c.beginPath(); c.rect(0, 0, 16, 16); c.clip();
    c.lineCap = 'butt';
    if (!onTop) for (let a = 0; a < Math.PI * 2; a += Math.PI / 10){
      for (const [w, col] of [[3, RAIL.plankD], [2, RAIL.plank]]){ c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(ox + Math.cos(a) * 1, oy + Math.sin(a) * 1); c.lineTo(ox + Math.cos(a) * 16, oy + Math.sin(a) * 16); c.stroke(); }
    }
    for (const r of [4, 13]) for (const [w, col] of [[3, RAIL.railK], [2, RAIL.railD], [1, RAIL.rail]]){ c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(ox, oy, r, 0, Math.PI * 2); c.stroke(); }
    c.restore();
  };
  const buffer = side => {   // a wooden buffer across the rails at the open side, with a red board
    const box = { up: [1, 0, 14, 5], down: [1, 11, 14, 5], left: [0, 1, 5, 14], right: [11, 1, 5, 14] }[side];
    c.fillStyle = RAIL.plankD; c.fillRect(...box);
    c.fillStyle = RAIL.plank; c.fillRect(box[0] + 1, box[1] + 1, box[2] - 2, box[3] - 2);
    c.fillStyle = RAIL.red; side === 'up' || side === 'down' ? c.fillRect(box[0] + 1, box[1] + 2, box[2] - 2, 2) : c.fillRect(box[0] + 2, box[1] + 1, 2, box[3] - 2);
  };
  const opp = { up: 'down', down: 'up', left: 'right', right: 'left' };
  // a switch: the straight piece, and the rails of the curve on top of it
  if (has.up && has.down){ straight(true); for (const h of ['left', 'right']) if (has[h]) curve('down', h, true); }
  else if (has.left && has.right){ straight(false); for (const v of ['up', 'down']) if (has[v]) curve(v, 'left', true); }
  else if (ends.length === 2) curve(has.up ? 'up' : 'down', has.left ? 'left' : 'right');
  else if (ends.length === 1){ straight(ends[0] === 'up' || ends[0] === 'down'); buffer(opp[ends[0]]); }
  c.restore();
}
function markLevelSeen(){
  if (!litLight()) return;
  const L = LEVEL, [x0, y0] = lvTile(), r = 3;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++){
    const x = x0 + dx, y = y0 + dy;
    if (x < 0 || y < 0 || x >= L.w || y >= L.h || dx * dx + dy * dy > (r + .5) ** 2 || L.seen[y * L.w + x]) continue;
    L.seen[y * L.w + x] = 1; L.seenDirty = true;
  }
}
// What is around him decides what the panel shows: an adventure next to its letter, fishing by the water, the openings
const lvNear = (ch, r) => { const [x, y] = lvTile(); for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (lvCell(x + dx, y + dy) === ch) return true; return false; };
// a letter in a level (brev in banor.json, a letter in berattelse.brev without a place) waits at its letter until he has read it,
// like the miner's letter with the skeleton in Gruvgången (Peter 2026-11-30)
const levelLetters = () => Object.entries(LEVEL.def.brev || {}).filter(([ch, k]) => BREV[k] && !S.brevTagna.includes(k) && lvNear(ch, 1)).map(([, k]) => k);
// The pickaxe (Peter 2026-11-30): next to a blue crystal in Gruvgången (hacka.kristaller in banor.json) he can hack it apart.
// Two of them hold a find, and the panel tells that something dark shows inside even before he has the pickaxe. The pink
// crystals in the gate are too hard (hackPink).
const hasPick = () => !!LEVEL.def.hacka && S.saker.includes(LEVEL.def.hacka.verktyg);
const crystalHolds = c => !!c.fynd && !fyndUppe(c.fynd);
const hackNear = () => {
  const H = LEVEL.def.hacka, [x, y] = lvTile();
  return H ? H.kristaller.filter(c => Math.abs(c.x - x) <= 1 && Math.abs(c.y - y) <= 1 && !lvHacked(c.x, c.y) && (hasPick() || crystalHolds(c))) : [];
};
function hackBlocks(T){
  const [x, y] = lvTile();
  return hackNear().map(c => {
    const dx = c.x - x, dy = c.y - y, v = T.var[Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'v' : 'h') : (dy < 0 ? 'u' : 'n')];
    return `<div class="plot"><div><b>${esc(T.kristall.replace('{var}', v))}</b>${crystalHolds(c) ? `<span>${esc(T.kristallGomt)}</span>` : ''}</div>${hasPick() ? `<button class="btn" type="button" data-hacka="${c.x},${c.y}">${esc(T.hackaKnapp)}</button>` : ''}</div>`;
  }).join('');
}
function hackCrystal(at){
  const L = LEVEL, T = L.def.texter, [x, y] = at.split(',').map(Number), c = L.def.hacka && L.def.hacka.kristaller.find(k => k.x === x && k.y === y);
  if (!c || lvHacked(x, y) || !hasPick() || levelBusy()) return;
  const fynd = crystalHolds(c) ? c.fynd : null;
  S.hackat.push(`${L.id}:${x},${y}`);
  L.img = levelPicture(); levelLights(); L.spot = null;
  sparkle(x * TS + 8, y * TS + 6, 34, '#9fd8ff'); sparkle(x * TS + 8, y * TS + 12, 14, '#ffffff');
  buzz([40, 30, 80, 30, 160]);
  if (fynd){ S.saker.push(fynd); renderPack(); }
  saveSoon(); showNode();
  toast(fynd ? T.hackatFynd : T.hackatTom);
  if (fynd) setTimeout(() => itemModal(fynd), 700);
}
function hackPink(){
  const L = LEVEL, ch = Object.keys(L.def.portar || {}).find(c => L.pos[c] && !portOpen(L.def, c));
  if (!ch || !hasPick()) return;
  const B = blockAt(L, ch);
  sparkle(B.cx, B.cy, 16, '#f4d4ff'); buzz([30, 20, 30, 20, 30]);
  toast(L.def.texter.rosa);
}
function levelSpot(){
  const [x, y] = lvTile(), near = lvNear;
  let sp = Object.keys(LEVEL.def.aventyr || {}).filter(ch => near(ch, 1)).join('');
  if (Object.values(DIRS).some(([dx, dy]) => lvCell(x + dx, y + dy) === '~')) sp += '~';
  if (LEVEL.def.brunn && [...LEVEL.def.brunn.bokstav + LEVEL.def.brunn.kristall].some(ch => near(ch, 1))) sp += '*';
  // close to a port that is still shut (Peter 2026-11-30: the three crystals across the passage)
  if (Object.keys(LEVEL.def.portar || {}).some(ch => !portOpen(LEVEL.def, ch) && near(ch, 2))) sp += '^';
  if (levelLetters().length) sp += '@';
  if (hackNear().length) sp += 'H';
  if (near('E', 2)) sp += 'E';
  if (near('X', 2)) sp += 'X';
  for (const ch of Object.keys(LEVEL.def.trappor || {})) if (near(ch, 2) && !webOver(ch)) sp += ch;
  return sp + (litLight() || onRoof() ? '' : '!');
}
// Walking: one tile at a time. A held arrow goes on as long as it is held, a tap gives a path to walk.
function nextLevelStep(){
  const L = LEVEL;
  if (levelBusy()){ L.path = null; return false; }
  const [tx, ty] = lvTile();
  let n = null;
  if (L.held){ const [dx, dy] = DIRS[L.held]; boy.dir = L.held; n = { x: tx + dx, y: ty + dy }; if (!lvFree(n.x, n.y)) return false; }
  else if (L.path && L.path.length) n = L.path.shift();
  if (!n) return false;
  boy.dir = n.x > tx ? 'right' : n.x < tx ? 'left' : n.y > ty ? 'down' : 'up';
  if (!lvCanGo(n.x, n.y)){
    L.held = null; L.path = null;
    if (performance.now() - L.darkToast > 2500){ L.darkToast = performance.now(); toast(L.def.texter.morkt); }
    return false;
  }
  L.move = n; cam.follow = true;
  return true;
}
function stepLevel(dt){
  let left = 70 * dt;
  while (left > 0 && LEVEL){
    const L = LEVEL;
    if (!L.move && !nextLevelStep()) break;
    const gx = L.move.x * TS, gy = L.move.y * TS, dx = gx - boy.x, dy = gy - boy.y, d = Math.hypot(dx, dy);
    if (d <= left){ boy.x = gx; boy.y = gy; left -= d; L.move = null; arriveTile(); }
    else { boy.x += dx / d * left; boy.y += dy / d * left; left = 0; }
  }
}
function arriveTile(){
  const L = LEVEL, [x, y] = lvTile(), ch = lvCell(x, y);
  if (ch === 'E' || ch === 'X') return leaveLevel(ch);
  if (isEnd(ch)) return climb(ch);
  markLevelSeen(); musicSync();   // into or out of the star room
  const id = (L.def.saker || {})[ch];
  if (id && !S.saker.includes(id)){
    L.held = null; L.path = null;
    S.saker.push(id); renderPack(); saveSoon(); sparkle(boy.x + 8, boy.y + 2, 18);
    itemModal(id);
  }
  // the prize from Stjärnbrunnen lies in the middle of the crystal pool until he walks there (Peter 2026-12-03)
  if (L.def.brunn && !BRUNN_SCENE && brunnPrisWaits(L.def)){
    const [mx, my] = poolOf(L).mid, pid = brunnPris(L.def);
    if (x === mx && y === my){
      L.held = null; L.path = null;
      S.saker.push(pid); renderPack(); saveSoon(); sparkle(boy.x + 8, boy.y + 2, 26, glansOf(L.def).gnista); buzz([40, 30, 90]);
      showNode(); itemModal(pid);
    }
  }
}
// To a tile: the shortest way there, or to the nearest tile next to it (tapping the water walks him to the shore)
function levelWalkTo(gx, gy){
  const L = LEVEL;
  if (levelBusy()) return;
  const start = L.move ? [L.move.x, L.move.y] : lvTile(), sk = start.join(',');
  const prev = new Map([[sk, null]]), q = [start];
  while (q.length){
    const [x, y] = q.shift();
    for (const [dx, dy] of Object.values(DIRS)){
      const n = [x + dx, y + dy], k = n.join(',');
      if (prev.has(k) || !lvFree(n[0], n[1])) continue;
      prev.set(k, [x, y]);
      if (!isEnd(lvCell(n[0], n[1]))) q.push(n);   // an opening or a stair is an end, not a way through
    }
  }
  let goal = prev.has(`${gx},${gy}`) ? [gx, gy] : null, best = Infinity;
  // a tap anywhere on a big stair goes to the step he can reach, and a tap on the web, or on the stair behind it, to the web's adventure
  const web = lvCell(gx, gy) in { ...L.def.sparr, ...L.def.trappor } && webOver(lvCell(gx, gy));
  if (web && !prev.has(`${gx},${gy}`)) goal = L.pos[web];
  if (!goal && isEnd(lvCell(gx, gy))) goal = [...prev.keys()].map(k => k.split(',').map(Number)).find(([x, y]) => lvCell(x, y) === lvCell(gx, gy)) || null;
  if (!goal) for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]){
    const c = [gx + dx, gy + dy];
    if (prev.has(c.join(',')) && !isEnd(lvCell(c[0], c[1]))){ const dd = Math.hypot(c[0] - start[0], c[1] - start[1]); if (dd < best){ best = dd; goal = c; } }
  }
  if (!goal) return;
  const path = [];
  for (let c = goal; c && c.join(',') !== sk; c = prev.get(c.join(','))) path.unshift({ x: c[0], y: c[1] });
  L.path = path; L.held = null; cam.follow = true;
}
function levelFrame(now, dt){
  stepLevel(dt);
  if (!LEVEL) return;   // he walked out
  const L = LEVEL;
  boy.walking = !!L.move;
  { const lp = trail[trail.length - 1]; if (Math.hypot(boy.x - lp.x, boy.y - lp.y) >= 1){ trail.push({ x: boy.x, y: boy.y }); if (trail.length > 700) trail.splice(0, 100); } }
  const sp = levelSpot();
  if (sp !== L.spot){ L.spot = sp; if (current && current.type === 'bana') showNode(); }
  // the camera follows him as on the big map
  // ...or looks at something for a while (cam.focus: the crystal and its star while the star lights, 2026-12-14)
  const [tx, ty] = cam.focus ? centerOn(cam.focus.x, cam.focus.y) : cam.follow ? centerOn(boy.x + 8, boy.y + 8) : clampCam(cam.x, cam.y);
  const k = 1 - Math.exp(-dt * 7);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  if (Math.abs(tx - cam.x) < .05) cam.x = tx; if (Math.abs(ty - cam.y) < .05) cam.y = ty;
  const ox = Math.round(cam.x * scaleDev), oy = Math.round(cam.y * scaleDev);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#08060e'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(scaleDev, 0, 0, scaleDev, -ox, -oy);
  ctx.imageSmoothingEnabled = false;
  if (onRoof()) drawSky(L);
  ctx.drawImage(L.img, 0, 0);
  for (const g of L.glints){ const a = Math.sin(now / g.sp + g.ph); if (a > .6){ ctx.fillStyle = `rgba(200,235,255,${a})`; ctx.fillRect(g.x, g.y, a > .93 ? 2 : 1, 1); } }
  // a thing lies where its letter is until he picks it up: the picture of its kind, bobbing, with a glint now and then
  for (const [ch, id] of Object.entries(L.def.saker || {})){
    if (S.saker.includes(id) || !L.pos[ch] || !inZone(L, L.pos[ch][1])) continue;
    const ico = KAT[katOf(id)].ico, [ix, iy] = L.pos[ch], bob = Math.round(Math.sin(now / 300));
    ctx.drawImage(ico, ix * TS + (TS - ico.width) / 2, iy * TS + (TS - ico.height) / 2 - 1 + bob);
    if (Math.random() < dt * 1.5 && Math.hypot(ix * TS - boy.x, iy * TS - boy.y) < 6 * TS) FX.push({ k: 'spark', x: ix * TS + 4 + Math.random() * 8, y: iy * TS + 4, vx: 0, vy: -10, t: 0, life: .5, col: '#ffffff' });
  }
  // a letter waiting in the level floats as an envelope over its letter, as on the big map, until he has read it
  for (const [ch, k] of Object.entries(L.def.brev || {})){
    if (!BREV[k] || S.brevTagna.includes(k) || !L.pos[ch] || !inZone(L, L.pos[ch][1])) continue;
    const [ix, iy] = L.pos[ch], bob = Math.round(Math.sin(now / 380) * 1.5);
    ctx.drawImage(ENVELOPE, ix * TS + 8 - ENVELOPE.width / 2, iy * TS - 12 + bob);
  }
  // the animal of an adventure (syns) swims in the water next to its letter until the adventure is played, or sleeps in its bed
  // (bo, a letter next to it: Slummer the gold dormouse curled up in his nest in Guldgrottan, 2026-12-15), breathing slowly
  for (const [ch, a] of Object.entries(L.def.aventyr || {})){
    if (!a.syns || !PETS[a.syns] || lvAdvDone(L.id, ch) || !L.pos[ch] || !inZone(L, L.pos[ch][1])) continue;
    const [ax, ay] = L.pos[ch];
    if (a.bo && L.pos[a.bo]){
      const [bx, by] = L.pos[a.bo], P = PETS[a.syns], breath = Math.sin(now / 900);
      // Silke is awake (vaken): she sits in the middle of her web and it sways a little under her
      if (a.vaken){ const N = blockAt(L, a.bo); ctx.drawImage(P.right[Math.floor(now / 700) % 2], N.cx - 8, N.y0 * TS - 1 + (breath > .3 ? 0 : 1)); continue; }
      ctx.drawImage(P.sover || P.left[0], bx * TS, by * TS - 5 + (breath > .3 ? 0 : 1));
      continue;
    }
    const wet = Object.values(DIRS).map(([dx, dy]) => [ax + dx, ay + dy]).find(([x, y]) => lvCell(x, y) === '~');
    if (!wet) continue;
    const t = now / 1400, P = PETS[a.syns], f = Math.floor(now / 300) % 2;
    ctx.save(); ctx.globalAlpha = .75;
    ctx.drawImage((Math.cos(t) > 0 ? P.right : P.left)[f], wet[0] * TS + Math.round(Math.sin(t) * 5), wet[1] * TS - 3);
    ctx.restore();
  }
  drawJumps(now, L);
  drawBrunn(now, L, false);
  drawActors(now);
  if (onRoof()) drawRoofNight(now, L); else drawLevelDark(now);
  drawBrunn(now, L, true);
  if (onRoof()) drawRoofStars(now, L);
  drawGlowWorms(now, L);
  // drops fall from the roof now and then, close to him
  if (!L.def.torr && now > L.drip){   // not in a tower
    L.drip = now + 700 + Math.random() * 1400;
    const x = boy.x + 8 + (Math.random() - .5) * 5 * TS, y = boy.y + 8 + (Math.random() - .5) * 4 * TS;
    if (lvCell(Math.floor(x / TS), Math.floor(y / TS)) !== '#') FX.push({ k: 'drop', x, y: y - 26, vx: 0, vy: 80, t: 0, life: .32 });
  }
  drawFX(dt);
  // a short blink of dark when he has climbed a stair
  if (L.fade){ const a = 1 - (now - L.fade) / 380; if (a > 0){ ctx.fillStyle = `rgba(8,6,14,${a})`; ctx.fillRect(cam.x - TS, cam.y - TS, viewW + 2 * TS, viewH + 2 * TS); } else L.fade = 0; }
}
// Glow-worms in the mud by the small pool in Gruvgången (ljus with the kind mask, Peter 2026-12-03): six tiny green specks
// that crawl slowly and glow brighter and weaker, drawn over the dark so they are seen from afar. When he has taken them (the
// adventure there is played) they are gone, light and all. They are an effect, not figures.
const wormsGone = (L, l) => l.k === 'mask' && !!S.stopp[`bana:${L.id}:${l.ch}`];
function drawGlowWorms(now, L){
  for (const l of L.lamps){
    if (l.k !== 'mask' || wormsGone(L, l)) continue;
    for (let i = 0; i < 6; i++){
      const t = now / 1000 * (.12 + i * .025) + i * 1.9;
      const x = Math.round(l.x - 5 + ((i * 5) % 11) + Math.sin(t) * 2), y = Math.round(l.y - 5 + ((i * 7) % 11) + Math.cos(t * .8) * 1.5);
      const a = .5 + .5 * Math.max(0, Math.sin(now / 520 + i * 2.3));
      ctx.fillStyle = `rgba(160,255,150,${(.35 + .65 * a).toFixed(2)})`;
      ctx.fillRect(x, y, 1, 1);
      if (i % 2 === 0) ctx.fillRect(x + (Math.sin(t * 3) > 0 ? 1 : -1), y, 1, 1);   // some are two pixels long and wriggle
    }
  }
}
// The dark: black where he has not been, a little lighter where he has seen, and holes for his light and for what shines
// by itself (crystals, a torch, the daylight at the openings). The colours of the lights are added on top.
function drawLevelDark(now){
  const L = LEVEL, W = L.w * TS, H = L.h * TS;
  if (!L.dark){ for (const k of ['dark', 'memory']){ L[k] = document.createElement('canvas'); L[k].width = W; L[k].height = H; } }
  if (L.seenDirty){
    L.seenDirty = false;
    const m = L.memory.getContext('2d'); m.clearRect(0, 0, W, H);
    // pitch black where his light has not been, also in debug (Peter 2026-10-25)
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++){ m.fillStyle = L.seen[y * L.w + x] ? 'rgba(8,6,14,.8)' : '#08060e'; m.fillRect(x * TS, y * TS, TS, TS); }
  }
  const d = L.dark.getContext('2d');
  d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, W, H); d.drawImage(L.memory, 0, 0);
  d.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a) => { const g = d.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(.5, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g; d.fillRect(x - r, y - r, r * 2, r * 2); };
  const lit = litLight(), bx = boy.x + 8, by = boy.y + 6, flick = 1 + .03 * Math.sin(now / 170) * Math.sin(now / 97);
  // a crystal ringing along with the flute flickers brighter (ring), a cluster answering grows brighter with each note (glow)
  // glow-worms (mask) breathe slowly, and are gone once he has taken them (wormsGone, Peter 2026-12-03)
  const lampA = l => (l.k === 'eld' ? .88 + .12 * Math.sin(now / 90 + l.x) * Math.sin(now / 53 + l.y) : l.k === 'kristall' ? .8 + .2 * Math.sin(now / 900 + l.x * .1)
    : l.k === 'mask' ? .85 + .15 * Math.sin(now / 700 + l.x) : 1)
    * (l.ring > now ? 1.2 + .35 * Math.max(0, Math.sin(now / 80 + l.x * .37)) : 1) * (1 + (l.glow || 0) * .2);
  hole(bx, by, (lit ? 3.6 : 1.2) * TS * flick, 1);
  // something that shines lights its surroundings only where he has been; before that only itself shows, as a small light
  const seenAt = l => !!L.seen[Math.floor(l.y / TS) * L.w + Math.floor(l.x / TS)];
  const lamps = L.lamps.filter(l => !wormsGone(L, l));
  for (const l of lamps) hole(l.x, l.y, (seenAt(l) ? l.r * (l.k === 'kristall' ? .55 : 1) : TS * .55) * lampA(l), l.a);
  ctx.drawImage(L.dark, 0, 0);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, c, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  if (lit) glow(bx, by, 3.2 * TS * flick, LIGHTS[lit], .16);
  for (const l of lamps) glow(l.x, l.y, (seenAt(l) ? l.r * (l.k === 'kristall' ? 1.3 : 1) : TS) * lampA(l), l.c, Math.min(1, (l.k === 'kristall' ? .5 : .22) * l.a * (1 + (l.glow || 0) * .15)));   // the crystals glow faintly blue
  ctx.restore();
}
// The arrows on the map (shown only in a level) and the arrow keys or WASD
const KEYDIR = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
const dpad = $('#dpad');
dpad.addEventListener('pointerdown', e => {
  const b = e.target.closest('button'); if (!b || !LEVEL) return;
  e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on');
  LEVEL.held = b.dataset.dir; LEVEL.path = null;
});
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) dpad.addEventListener(t, e => {
  const b = e.target.closest('button'); if (!b) return;
  b.classList.remove('on'); if (LEVEL && LEVEL.held === b.dataset.dir) LEVEL.held = null;
});
// with the keyboard on a button (no pointer): one step
dpad.addEventListener('click', e => { const b = e.target.closest('button'); if (b && LEVEL && e.detail === 0){ const [x, y] = lvTile(), [dx, dy] = DIRS[b.dataset.dir]; levelWalkTo(x + dx, y + dy); } });
addEventListener('keydown', e => {
  if (!LEVEL || !KEYDIR[e.key] || (e.target.closest && e.target.closest('input, textarea, select')) || !$('#modal').hidden) return;
  e.preventDefault(); if (e.repeat) return;   // the key is held until it is let go, and a stair stops it
  LEVEL.held = KEYDIR[e.key]; LEVEL.path = null;
});
addEventListener('keyup', e => { if (LEVEL && LEVEL.held === KEYDIR[e.key]) LEVEL.held = null; });
addEventListener('blur', () => { if (LEVEL) LEVEL.held = null; });

/* ---------- Gråskuggans roddbåt ---------- */
// On the beach behind the mountain a rowboat lies at night until the night adventure there is played. In the adventure he sees
// Gråskuggan row out to the glowing ship and climb aboard (Peter 2026-10-24): the first choice starts the scene (scen: "roddbat"),
// the boat goes from the beach to where the ship is and is gone when it gets there. Only the boat is drawn, no figure (no
// characters on the world map); the text tells what he sees.
const ROWBOAT = sprite(["oooooooooooooooo", "obbbbbbbbbbbbbbo", ".obbbbbbbbbbbbo.", "..oBBBBBBBBBBo..", "...oooooooooo..."], { o:'#3f2631', b:'#b86f50', B:'#733e39' });
const ROW_FROM = NODES.bakom ? { x: NODES.bakom.x*TS - 10, y: (NODES.bakom.y - 1)*TS - 1 } : null;
let SCENE = null;
function playScene(id){
  if (id === 'klocka'){ if (window.Musik && Musik.trad) Musik.trad('storklocka'); buzz([240, 60, 160, 60, 80]); return; }   // the big bell in Pärltornet
  if (id !== 'roddbat' || !ROW_FROM) return;
  const t0 = performance.now(), dur = 9000, bt = boatAt(t0 + dur);
  SCENE = { t0, dur };
  // the ship must be seen, and the camera looks between the beach and the ship while the boat rows
  lastRevealKey = ''; revealAround(bt.x + 16, bt.y + 16, 3); lastRevealKey = '';
  cam.follow = false; cam.focus = { x: (ROW_FROM.x + bt.x + 24) / 2, y: (ROW_FROM.y + bt.y + 20) / 2, until: t0 + dur + 600 };
}
function drawRowboat(x, y, f, rowing){
  x = Math.round(x); y = Math.round(y);
  ctx.drawImage(ROWBOAT, x, y);
  if (rowing){
    ctx.fillStyle = 'rgba(255,255,255,.7)';   // ripples behind it
    ctx.fillRect(x + 17 + f * 2, y + 4, 2, 1); ctx.fillRect(x + 22 - f, y + 3, 1, 1);
  }
}
function drawScene(now){
  if (!S.natt || !ROW_FROM) return;
  const f = Math.floor(now / 320) % 2;
  if (SCENE){
    const p = Math.min(1, (now - SCENE.t0) / SCENE.dur), bt = boatAt(now);
    if (p >= 1){ SCENE = null; return; }
    ctx.save(); ctx.globalAlpha = p > .85 ? (1 - p) / .15 : 1;
    drawRowboat(ROW_FROM.x + (bt.x + 18 - ROW_FROM.x) * p, ROW_FROM.y + (bt.y + 20 - ROW_FROM.y) * p, f, true);
    ctx.restore();
    return;
  }
  // the boat lies on the beach until he has seen it row away (the adventure has begun) or played it
  if (!S.stopp['natt:bakom'] && !S.steg['stopp:natt:bakom'] && seenAt(NODES.bakom.x, NODES.bakom.y)) drawRowboat(ROW_FROM.x, ROW_FROM.y, 0, false);
}

/* ---------- Stjärnbrunnen ---------- */
// The room behind Kristallporten (banor.json brunn, Peter 2026-11-17, rebuilt 2026-12-03): a small pool by a giant crystal with a
// star of crystal on its top. He drops one of the star finds (stjarnfynd) in the pool, and in one scene: the water turns white as
// milk and sets to crystal he can walk on, the light fills the giant crystal from the bottom up like a meter, and the five points
// of the star light one at a time, each with a short streak of light like the lighthouse's that fades. Then the star comes loose,
// rises up through the mountain and the map shows the light flying to the narrow stone tower by Sjöviken, Ruintornet, where it
// stays (S.brunnen). Each find gives its own piece of the crystal outfit (pris): it appears on the crystal pool as the star rises
// and lies there until he walks to it. Nothing here gives stardust.
let BRUNN_SCENE = null, FLIGHT = null;
const RUIN = karta.ruintornet;
// The colours of a level's crystals and its star (glans in banor.json): blue crystal in Gruvgången, gold in Guldgrottan (2026-12-13).
// pool: the three blues from the top left, the glare's edge, the glare, the specks, the lip and the dark sides.
const GLANS = {
  kristall: { kant: '#9fdcff', kantAv: '#1d2c33', ljus: '#f2fbff', mittAv: '#6fb1ff', av: '#3f78b0', gnista: '#9fdcff', gnista2: '#c0eaff', sken: '190,230,255', flyg: '200,235,255', strak: '235,250,255', mjolk: '#f4fbff', pris: '#dcf7f9', landa: '#e8f8ff', port: '#f0c8ff', portUpp: '#f4d4ff',
    pool: ['#6fb1ff', '#4f9ae8', '#3a7fd0', '#9fdcff', '#e8fbff', '#dcf7f9', '#1d2c33', '#2a4f78'] },
  // Pärlrummet (2026-12-15): mother-of-pearl, white with pink
  parla: { kant: '#fff0fa', kantAv: '#2e2636', ljus: '#ffffff', mittAv: '#f3e6f2', av: '#a898b8', gnista: '#ffe4f6', gnista2: '#f6f0ff', sken: '255,236,250', flyg: '255,240,250', strak: '255,250,255', mjolk: '#fff8fc', pris: '#ffffff', landa: '#fff4fb', port: '#ffd6f0', portUpp: '#fff0fa',
    pool: ['#e8dcf0', '#d4c4e4', '#b8a8d0', '#f4ecf8', '#ffffff', '#fff0fa', '#2e2636', '#6a5a80'] },
  guld: { kant: '#ffe08a', kantAv: '#3a2412', ljus: '#fffbe6', mittAv: '#f2c14e', av: '#b07a22', gnista: '#ffd75e', gnista2: '#ffe9a8', sken: '255,220,140', flyg: '255,226,150', strak: '255,246,214', mjolk: '#fff1c4', pris: '#fff2b0', landa: '#fff4d6', port: '#ffe08a', portUpp: '#fff0b8',
    pool: ['#ffd75e', '#f2c14e', '#d9a23a', '#ffe9a8', '#fffbe6', '#fff2b0', '#3a2412', '#8a5a1c'] },
};
const glansOf = d => GLANS[(d && d.glans) || 'kristall'] || GLANS.kristall;
// the star rooms in the order their stars stand over Ruintornet, left to right
const BRUNNAR = Object.entries(BANOR).filter(([, d]) => d.brunn).map(([lid, d]) => ({ lid, d, key: d.brunn.stat || 'brunnen' }));
// Is he in the star room? The room is every cell that can be reached from the pool without going through a port (worked out once
// per visit, the same whether the port is open or not). Droppsten plays there (Peter 2026-11-18).
function inBrunn(){
  const L = LEVEL, Bn = L && L.def.brunn;
  if (!Bn || !L.pos[Bn.bokstav]) return false;
  if (!L.rum){
    const ports = Object.keys(L.def.portar || {}), [sx, sy] = L.pos[Bn.bokstav], q = [[sx, sy]];
    L.rum = new Uint8Array(L.w * L.h); L.rum[sy * L.w + sx] = 1;
    while (q.length){
      const [x, y] = q.shift();
      for (const [dx, dy] of Object.values(DIRS)){
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= L.w || ny >= L.h || L.rum[ny * L.w + nx]) continue;
        const ch = L.def.rutor[ny][nx];
        if (ch === '#' || ports.includes(ch)) continue;
        L.rum[ny * L.w + nx] = 1; q.push([nx, ny]);
      }
    }
  }
  const [x, y] = lvTile();
  return !!L.rum[y * L.w + x];
}
// A star of pixels: each pixel knows if it is on the edge and which point it belongs to (0 the middle, 1 to 5 the points from the
// top round), so the points can light up one at a time
function makeStar(R, r){
  const n = 2 * Math.ceil(R) + 1, c = n / 2, pts = [];
  for (let i = 0; i < 10; i++){ const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; pts.push([c + rr * Math.cos(a), c + rr * Math.sin(a)]); }
  const inside = (x, y) => { let k = false; for (let i = 0, j = 9; i < 10; j = i++){ const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) k = !k; } return k; };
  const px = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++){
    if (!inside(x + .5, y + .5)) continue;
    const dx = x + .5 - c, dy = y + .5 - c, part = Math.hypot(dx, dy) < r * .95 ? 0 : 1 + ((Math.round((Math.atan2(dy, dx) + Math.PI / 2) / (Math.PI * 2 / 5)) % 5) + 5) % 5;
    px.push({ x, y, part, edge: !(inside(x - .5, y + .5) && inside(x + 1.5, y + .5) && inside(x + .5, y - .5) && inside(x + .5, y + 1.5)) });
  }
  return { n, px };
}
const STAR_BIG = makeStar(7, 3.1), STAR_SMALL = makeStar(4, 1.9);
// lit: how many points shine (0 to 5), only: draw only what shines (over the dark)
function drawStarPix(st, cx, cy, lit, only, G = GLANS.kristall){
  const x0 = Math.round(cx - st.n / 2), y0 = Math.round(cy - st.n / 2);
  for (const p of st.px){
    const on = p.part === 0 ? lit >= 5 : p.part <= lit;
    if (only && !on) continue;
    ctx.fillStyle = p.edge ? (on ? G.kant : G.kantAv) : on ? G.ljus : p.part === 0 ? G.mittAv : G.av;
    ctx.fillRect(x0 + p.x, y0 + p.y, 1, 1);
  }
}
// The pool (brunn.bokstav): its cells, its box and the cell nearest the middle, where the prize lies. Worked out once per visit.
function poolOf(L){
  if (L.pool) return L.pool;
  const ch = L.def.brunn.bokstav, cells = [];
  L.def.rutor.forEach((row, y) => [...row].forEach((c, x) => { if (c === ch) cells.push([x, y]); }));
  const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1;
  const mx = x0 + (w - 1) / 2, my = y0 + (h - 1) / 2;
  let mid = cells[0], best = Infinity;
  for (const c of cells){ const dd = Math.hypot(c[0] - mx, c[1] - my); if (dd < best - 1e-6){ best = dd; mid = c; } }
  return L.pool = { cells, x0, y0, w, h, mid, cx: (x0 + w / 2) * TS, cy: (y0 + h / 2) * TS, img: null };
}
// The pool turned to crystal (Peter 2026-12-03): a smooth surface in the blues of the giant crystal, lighter at the top left and
// darker towards the bottom right, a dark lip along the top and the sides like the water had, a light edge under the lip, two
// streaks of glare and a few bright specks. Own pixels, drawn once.
function crystalPool(L){
  const P = poolOf(L);
  if (P.img) return P.img;
  const W = P.w * TS, H = P.h * TS, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), set = new Set(P.cells.map(([x, y]) => x + ',' + y)), C = glansOf(L.def).pool;
  const inP = (px, py) => px >= 0 && py >= 0 && px < W && py < H && set.has((P.x0 + Math.floor(px / TS)) + ',' + (P.y0 + Math.floor(py / TS)));
  const s1 = Math.round((W + H) * .3), s2 = s1 + 7;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++){
    if (!inP(px, py)) continue;
    const t = (px / W + py / H) / 2, d = px + py;
    let col = t < .28 ? C[0] : t < .6 ? C[1] : C[2];
    if ((d === s1 - 1 || d === s2 + 1) && t < .75) col = C[3];   // the soft edges of the glare
    if ((d === s1 || d === s1 + 1 || d === s2) && t < .75) col = C[4];   // glare
    if ((px * 7 + py * 13) % 97 === 0) col = C[5];   // bright specks
    if (!inP(px, py - 3)) col = !inP(px, py - 2) ? C[6] : C[5];   // the lip and the light edge under it
    else if (!inP(px - 2, py) || !inP(px + 2, py)) col = C[7];
    else if (!inP(px, py + 1)) col = C[7];
    g.fillStyle = col; g.fillRect(px, py, 1, 1);
  }
  return P.img = c;
}
const FILL_MS = 3200;
const easeInOut = t => t * t * (3 - 2 * t);
function drawBrunn(now, L, over){
  const Bn = L.def.brunn; if (!Bn || !L.pos[Bn.kristall] || !inZone(L, L.pos[Bn.kristall][1])) return;
  const Sc = BRUNN_SCENE && BRUNN_SCENE.L === L ? BRUNN_SCENE : null, lit0 = !!brunnStat(L.def), done = lit0 && !Sc, G = glansOf(L.def);
  const P = L.pos[Bn.bokstav] ? poolOf(L) : null, tPool = Sc ? now - Sc.t0 : Infinity;
  // the drop: the water turns white as milk (half a second), and under the white it has set to crystal, which shows as it fades
  const white = !lit0 ? 0 : tPool < 500 ? tPool / 500 : tPool < 900 ? 1 : tPool < 2400 ? 1 - (tPool - 900) / 1500 : 0;
  if (!over && P && lit0){
    if (tPool > 700){
      ctx.drawImage(crystalPool(L), P.x0 * TS, P.y0 * TS);
      for (const g of L.glints){ if (lvCell(Math.floor(g.x / TS), Math.floor(g.y / TS)) !== Bn.bokstav) continue; const a = Math.sin(now / g.sp + g.ph); if (a > .6){ ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(g.x, g.y, a > .93 ? 2 : 1, 1); } }
    }
    if (white > 0){ ctx.save(); ctx.globalAlpha = white; ctx.fillStyle = G.mjolk; for (const [x, y] of P.cells) ctx.fillRect(x * TS, y * TS, TS, TS); ctx.restore(); }
    // the prize lies in the middle of the crystal pool from when the star rises until he picks it up, bobbing like a thing in a level
    const pid = brunnPrisWaits(L.def) && (!Sc || Sc.stiger) ? brunnPris(L.def) : null;
    if (pid){
      const ico = KAT[katOf(pid)].ico, [ix, iy] = P.mid, bob = Math.round(Math.sin(now / 300));
      ctx.drawImage(ico, ix * TS + (TS - ico.width) / 2, iy * TS + (TS - ico.height) / 2 - 1 + bob);
      if (Math.random() < .03) FX.push({ k: 'spark', x: ix * TS + 4 + Math.random() * 8, y: iy * TS + 4, vx: 0, vy: -10, t: 0, life: .5, col: Math.random() < .5 ? '#ffffff' : G.gnista });
    }
  }
  const K = blockAt(L, Bn.kristall);
  let seen = false;   // not before he has seen it
  for (let y = K.y0; y < K.y0 + K.h && !seen; y++) for (let x = K.x0; x < K.x0 + K.w; x++) if (L.seen[y * L.w + x]){ seen = true; break; }
  if (!seen) return;
  // how far the light has filled the crystal, from the bottom (0 to 1)
  const fill = Sc ? (Sc.fyll ? easeInOut(Math.min(1, (now - Sc.fyll) / FILL_MS)) : 0) : done ? 1 : 0;
  const lit = Sc ? Sc.spetsar : 0;
  const sx = K.cx, sy = K.y0 * TS - 6;   // the star sits on the tip of the crystal
  let rise = 0, fade = 1;
  if (Sc && Sc.stiger){ const t = Math.min(1, (now - Sc.stiger) / 2600); rise = 150 * t * t; fade = 1 - t; }
  const star = !lit0 || (Sc && fade > 0);
  if (!over){
    const lamp = L.lamps.find(l => l.ch === Bn.ljus); if (lamp) lamp.glow = done ? 1 : fill * 4.2;
    if (star) drawStarPix(STAR_BIG, sx, sy - rise, lit, false, G);
    return;
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // the white pool shines over the dark too while it is white, and the crystal pool glimmers faintly afterwards
  if (P && lit0){
    if (white > 0){ ctx.globalAlpha = white * .7; ctx.fillStyle = '#ffffff'; for (const [x, y] of P.cells) ctx.fillRect(x * TS, y * TS, TS, TS); }
    if (tPool > 700){ ctx.globalAlpha = .1 + .05 * Math.sin(now / 700); ctx.drawImage(crystalPool(L), P.x0 * TS, P.y0 * TS); }
  }
  // the crystal fills with light from the bottom up like a meter, with a bright edge where the light is (Peter 2026-12-03)
  const crystal = () => { for (let r = 0; r < K.h; r++) for (let c = 0; c < K.w; c++) tile(ctx, blockRef(L, Bn.kristall, K.x0 + c, K.y0 + r), (K.x0 + c) * TS, (K.y0 + r) * TS); };
  if (fill > 0){
    const top = K.y0 * TS - 2, bot = (K.y0 + K.h) * TS, lvl = Math.round(bot - (bot - top) * fill);
    ctx.save(); ctx.beginPath(); ctx.rect(K.x0 * TS, lvl, K.w * TS, bot - lvl); ctx.clip();
    ctx.globalAlpha = (done ? .14 : .4) + .08 * Math.sin(now / 300); crystal();
    ctx.restore();
    if (Sc && fill < 1){
      ctx.save(); ctx.beginPath(); ctx.rect(K.x0 * TS, lvl - 1, K.w * TS, 3); ctx.clip();
      ctx.globalAlpha = 1; crystal(); crystal();
      ctx.restore();
      if (Math.random() < .25) FX.push({ k: 'spark', x: sx + (Math.random() - .5) * K.w * TS * .5, y: lvl, vx: (Math.random() - .5) * 8, vy: -14 - Math.random() * 10, t: 0, life: .5, col: Math.random() < .5 ? '#ffffff' : G.gnista2 });
    }
  }
  // a point that lights sends out a short streak of light, like the lighthouse's but small, that fades (Peter 2026-12-03)
  if (Sc) for (const st of Sc.strak){
    const a = (now - st.t) / 1200; if (a >= 1 || a < 0) continue;
    const ang = -Math.PI / 2 + (st.k - 1) * Math.PI * 2 / 5, tx = sx + Math.cos(ang) * 5, ty = sy - rise + Math.sin(ang) * 5;
    const len = 14 + 14 * Math.sqrt(a), w = .2 - .08 * a, al = (1 - a) * (1 - a);
    ctx.globalAlpha = fade;
    const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, len); g.addColorStop(0, `rgba(${G.strak},${.8 * al})`); g.addColorStop(1, `rgba(${G.strak},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.arc(tx, ty, len, ang - w, ang + w); ctx.closePath(); ctx.fill();
  }
  // the star glimmers faintly over the dark even before it is lit, since it sits above the crystal's own light (2026-11-30)
  if (star){
    ctx.globalAlpha = fade;
    const g = ctx.createRadialGradient(sx, sy - rise, 0, sx, sy - rise, 10 + lit * 3); g.addColorStop(0, `rgba(${G.sken},${lit ? .55 : .22 + .06 * Math.sin(now / 500)})`); g.addColorStop(1, `rgba(${G.sken},0)`);
    ctx.fillStyle = g; ctx.fillRect(sx - 30, sy - rise - 30, 60, 60);
    ctx.globalCompositeOperation = 'source-over'; drawStarPix(STAR_BIG, sx, sy - rise, lit, false, G);
  }
  ctx.restore();
}
// The finds he carries, to drop in the pool
function brunnChoose(){
  // only the finds with star power are offered, since nothing else does anything (Peter 2026-11-30)
  const Bn = LEVEL.def.brunn, finds = S.saker.filter(id => Bn.stjarnfynd.includes(id));
  if (!finds.length) return startDialog([{ p: null, t: Bn.inget }], () => [{ label: 'Tillbaka', alt: true, run: toNode }]);
  startDialog([{ p: null, t: Bn.fraga }], () => [
    ...finds.map(id => ({ label: `${esc(SAKER[id].namn)}<small>${esc(SAKER[id].text)}</small>`, run: () => dropIn(id) })),
    { label: 'Tillbaka', alt: true, run: toNode },
  ]);
}
function dropIn(id){
  const L = LEVEL, Bn = L.def.brunn, name = SAKER[id].bestamd || SAKER[id].namn, P = poolOf(L);
  if (brunnStat(L.def) || !Bn.stjarnfynd.includes(id)) return toNode();
  sparkle(P.cx, P.cy, 10, glansOf(L.def).gnista);
  // the find is gone for good and the star is lit. What it gives (pris) appears on the pool when the star rises (arriveTile).
  S.saker = S.saker.filter(x => x !== id);
  S[Bn.stat || 'brunnen'] = { fynd: id };
  saveSoon(); renderPack(); renderRumors();
  const Sc = BRUNN_SCENE = { L, t0: performance.now(), fyll: 0, spetsar: 0, strak: [], stiger: 0 };
  const K = blockAt(L, Bn.kristall);   // the camera shows the crystal and its star, also on a big screen (granskning 2026-12-14)
  cam.follow = false; cam.focus = { x: K.cx, y: K.y0 * TS + 2 * TS, until: performance.now() + 600000 };
  setTimeout(() => { if (BRUNN_SCENE === Sc){ sparkle(P.cx, P.cy, 22, '#ffffff'); buzz([40, 30, 120]); } }, 480);
  brunnStep(0, name);
}
function brunnStep(i, name){
  const Sc = BRUNN_SCENE; if (!Sc || LEVEL !== Sc.L) return;
  const L = Sc.L, Bn = L.def.brunn, K = blockAt(L, Bn.kristall), sx = K.cx, sy = K.y0 * TS - 6, G = glansOf(L.def);
  if (i === 1){ Sc.fyll = performance.now(); sparkle(sx, (K.y0 + K.h) * TS - 8, 14, G.gnista); buzz([60]); }
  // the points light when the crystal is full, one with each note of the star's tune
  if (i === 2) setTimeout(() => {
    if (BRUNN_SCENE !== Sc) return;
    Musik.trad('stjarna');
    Musik.tradToner('stjarna').forEach((t, k) => setTimeout(() => { if (BRUNN_SCENE !== Sc) return; Sc.spetsar = k + 1; Sc.strak.push({ k: k + 1, t: performance.now() }); sparkle(sx, sy, 6, '#ffffff'); }, t * 1000 + 60));
  }, Math.max(500, Sc.fyll + FILL_MS + 250 - performance.now()));
  if (i === 3){
    Sc.stiger = performance.now(); setTimeout(() => starFlight(Sc), 2800);
    if (brunnPrisWaits(L.def)){ const [mx, my] = poolOf(L).mid; sparkle(mx * TS + 8, my * TS + 8, 24, G.pris); }
  }
  startDialog([{ p: null, t: Bn.steg[i].replace('{namn}', name) }], () => i === 3 ? [] : [{ label: 'Fortsätt', run: () => brunnStep(i + 1, name) }]);
}
// The star's flight: the map shows the light rising from the mountain and gliding to Ruintornet, where it takes the fog away round
// itself. He is not drawn (he is still in the mine), and afterwards he stands in the room again.
function starFlight(Sc){
  if (BRUNN_SCENE !== Sc || LEVEL !== Sc.L) return;
  const L = LEVEL, d = L.def, n = NODES[d.ingang], home = NODES[S.node];
  const from = { x: n.x * TS + 8, y: (n.y - 3) * TS }, to = ruinSpot(d.brunn.stat || 'brunnen');
  const keep = { L, x: boy.x, y: boy.y, dir: boy.dir, trail: trail.slice() };
  LEVEL = null; $('#dpad').hidden = true; boy.x = home.x * TS; boy.y = home.y * TS;
  const t0 = performance.now(), dur = d.brunn.flyg || 7000;   // from the roof of Pärltornet it is only a short way
  FLIGHT = { t0, dur, from, to, keep, landed: false, next: 0, key: d.brunn.stat || 'brunnen', G: glansOf(d) };
  lastRevealKey = ''; revealAround(from.x, from.y, 2); lastRevealKey = '';
  // the camera follows the light (drawFlight), so the tower is seen when it lands also after a long flight (granskning 2026-12-14)
  cam.follow = false; cam.focus = { x: from.x, y: from.y - 20, until: t0 + 600000 };
  centerOn(cam.focus.x, cam.focus.y, true);
  setTimeout(() => {
    if (!FLIGHT) return;
    FLIGHT.landed = true; if (allStars()) ORBIT = performance.now();   // the third star: from now on they circle
    lastRevealKey = ''; revealAround(to.x, to.y + 8, 3); lastRevealKey = '';
    sparkle(to.x, to.y, 30, FLIGHT.G.landa); buzz([80, 60, 200]); saveSoon();
    setTimeout(() => startDialog([{ p: null, t: d.brunn.landat }], () => [{ label: esc(d.brunn.tillbaka), run: backToRoom }]), 900);
  }, dur);
}
function backToRoom(){
  const F = FLIGHT; BRUNN_SCENE = null;
  if (!F) return toNode();
  const k = F.keep; FLIGHT = null;
  LEVEL = k.L; boy.x = k.x; boy.y = k.y; boy.dir = k.dir; trail.length = 0; trail.push(...k.trail); petState.clear();
  $('#dpad').hidden = false; cam.follow = true; cam.focus = null; centerOn(boy.x + 8, boy.y + 8, true);
  musicSync(); toNode();
}
// the light on its way: straight up out of the mountain first, then gliding to the tower and slowing down
function drawFlight(now){
  const F = FLIGHT; if (!F || F.landed) return;
  const p = Math.min(1, (now - F.t0) / F.dur), rise = Math.min(1, p / .3), g = Math.max(0, (p - .3) / .7), e = g * g * (3 - 2 * g);
  const x = F.from.x + (F.to.x - F.from.x) * e, y = F.from.y - 40 * rise + (F.to.y - F.from.y + 40) * e;
  if (cam.focus){ cam.focus.x = x; cam.focus.y = y; }
  if (now > F.next){ F.next = now + 70; FX.push({ k: 'spark', x: x + (Math.random() - .5) * 4, y: y + (Math.random() - .5) * 4, vx: (Math.random() - .5) * 6, vy: 4 + Math.random() * 6, t: 0, life: .6, col: Math.random() < .5 ? '#ffffff' : F.G.gnista2 }); }
  ctx.save(); ctx.globalAlpha = Math.min(1, p * 8);
  ctx.globalCompositeOperation = 'lighter';
  const gr = ctx.createRadialGradient(x, y, 0, x, y, 16); gr.addColorStop(0, `rgba(${F.G.flyg},.8)`); gr.addColorStop(1, `rgba(${F.G.flyg},0)`);
  ctx.fillStyle = gr; ctx.fillRect(x - 16, y - 16, 32, 32);
  ctx.globalCompositeOperation = 'source-over'; drawStarPix(STAR_SMALL, x, y, 5, false, F.G);
  ctx.restore();
}
// Where a star stands over Ruintornet: alone in the middle, or side by side when both have risen (the blue one to the left, the gold
// one to the right, 2026-12-13)
function ruinSpot(key){
  const lit = BRUNNAR.filter(b => S[b.key]), i = Math.max(0, lit.findIndex(b => b.key === key)), n = lit.length;
  return { x: RUIN.x * TS + 8 + (n > 1 ? Math.round((i - (n - 1) / 2) * 12) : 0), y: RUIN.y * TS - 8 };
}
// the stars over Ruintornet: they bob a little and shine brighter at night. Under the fog they are hidden like everything else.
// When all three have risen they circle round the top of the tower (Peter 2026-12-23), the two that waited gliding in from their
// places as the pearl star lands. A star behind the tower is hidden by it.
const allStars = () => BRUNNAR.length === 3 && BRUNNAR.every(b => !!S[b.key]);
let ORBIT = 0, ORBIT_CV = null;
const starTo = (c, st, cx, cy, G) => { const x0 = Math.round(cx - st.n / 2), y0 = Math.round(cy - st.n / 2); for (const p of st.px){ c.fillStyle = p.edge ? G.kant : G.ljus; c.fillRect(x0 + p.x, y0 + p.y, 1, 1); } };
const starGlow = (c, x, y, r, G, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${G.flyg},${a})`); g.addColorStop(1, `rgba(${G.flyg},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
function drawRuinStar(now){
  if (!RUIN || (!DEBUG.mode && !seenAt(RUIN.x, RUIN.y))) return;
  const circle = allStars() && !(FLIGHT && !FLIGHT.landed), m = !circle ? 0 : ORBIT ? easeInOut(Math.min(1, (now - ORBIT) / 2600)) : 1;
  const stars = BRUNNAR.map((b, k) => {
    if (!S[b.key] || (FLIGHT && !FLIGHT.landed && FLIGHT.key === b.key)) return null;
    const p = ruinSpot(b.key), a = now / 9000 * Math.PI * 2 + k * Math.PI * 2 / 3, bob = Math.round(Math.sin(now / 600 + k * 2.1) * 1.5);
    const ox = RUIN.x * TS + 8 + Math.cos(a) * 18, oy = RUIN.y * TS + 2 + Math.sin(a) * 7;
    return { G: glansOf(b.d), x: p.x + (ox - p.x) * m, y: p.y + (oy - p.y) * m + bob * (1 - m), back: m > .5 && Math.sin(a) < 0 };
  }).filter(Boolean).sort((a, b) => a.y - b.y);
  const r = 9 + 7 * nightLevel, glow = .35 + .4 * nightLevel;
  for (const s of stars){
    if (s.back){   // drawn on its own first, and the tower is cut out of it
      if (!ORBIT_CV){ ORBIT_CV = document.createElement('canvas'); ORBIT_CV.width = 80; ORBIT_CV.height = 64; }
      const c = ORBIT_CV.getContext('2d'), x0 = RUIN.x * TS + 8 - 40, y0 = RUIN.y * TS - 30;
      c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, 80, 64); c.imageSmoothingEnabled = false;
      starGlow(c, s.x - x0, s.y - y0, r, s.G, glow * .8); starTo(c, STAR_SMALL, s.x - x0, s.y - y0, s.G);
      c.globalCompositeOperation = 'destination-out';
      for (const ob of OBJ) if (ob.x === RUIN.x && (ob.y === RUIN.y || ob.y === RUIN.y + 1)) tile(c, ob.i, ob.x * TS - x0, ob.y * TS - y0);
      ctx.drawImage(ORBIT_CV, x0, y0);
      continue;
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; starGlow(ctx, s.x, s.y, r, s.G, glow); ctx.restore();
    drawStarPix(STAR_SMALL, s.x, s.y, 5, false, s.G);
  }
}

/* ---------- taket på Pärltornet ---------- */
// The top floor of Pärltornet is open air (zoner himmel, Peter 2026-12-23): round the battlement he sees the map far below, what he
// has seen of it, softer the farther away it is. The stars that have risen hang by the roof, and when the pearl star is up all
// three fly round it.
const HAZE = [150, 188, 206];
function skyPicture(L){
  const W = 64 * TS, H = 46 * TS, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), haze = a => `rgba(${HAZE.join(',')},${a})`;
  g.fillStyle = haze(1); g.fillRect(0, 0, W, H);
  const m = document.createElement('canvas'); m.width = MW * TS; m.height = MH * TS;
  const x = m.getContext('2d'); x.imageSmoothingEnabled = false;
  x.drawImage(TERRAIN[0], 0, 0);
  for (const p of PLOTS) if (builtShown(p)) plotTiles(p).forEach((row, dy) => row.forEach((i, dx) => { if (filled(i)) tile(x, i, (p.x + dx) * TS, (p.y + dy) * TS); }));
  if (!DEBUG.mode){ if (maskDirty) buildMask(); x.globalCompositeOperation = 'destination-in'; x.drawImage(MASK, 0, 0); }
  // the edges of the map fade into the haze
  x.globalCompositeOperation = 'destination-out';
  for (const [x0, y0, x1, y1] of [[0, 0, 5, 0], [MW, 0, MW - 5, 0], [0, 0, 0, 5], [0, MH, 0, MH - 5]]){
    const e = x.createLinearGradient(x0 * TS, y0 * TS, x1 * TS, y1 * TS); e.addColorStop(0, 'rgba(0,0,0,1)'); e.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = e; x.fillRect(0, 0, m.width, m.height);
  }
  const k = .75;
  g.imageSmoothingEnabled = true;
  g.drawImage(m, W / 2 - (RUIN.x * TS + 8) * k, H / 2 - (RUIN.y * TS + 8) * k, MW * TS * k, MH * TS * k);
  const s = g.createRadialGradient(W / 2, H / 2, 5 * TS, W / 2, H / 2, 21 * TS); s.addColorStop(0, haze(.12)); s.addColorStop(.5, haze(.45)); s.addColorStop(1, haze(1));
  g.fillStyle = s; g.fillRect(0, 0, W, H);
  return c;
}
const roofMid = L => ({ x: L.w * TS / 2, y: (L.zon.rader[0] + L.zon.rader[1] + 1) / 2 * TS });
function drawSky(L){
  if (!L.sky) L.sky = skyPicture(L);
  const M = roofMid(L);
  ctx.fillStyle = `rgb(${HAZE.join(',')})`; ctx.fillRect(cam.x - TS, cam.y - TS, viewW + 2 * TS, viewH + 2 * TS);
  ctx.drawImage(L.sky, Math.round(M.x - L.sky.width / 2), Math.round(M.y - L.sky.height / 2));
}
function drawRoofNight(now, L){
  if (!S.natt) return;
  ctx.fillStyle = 'rgba(12,14,48,.6)'; ctx.fillRect(cam.x - TS, cam.y - TS, viewW + 2 * TS, viewH + 2 * TS);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, c, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  const lit = litLight();
  if (lit) glow(boy.x + 8, boy.y + 6, 3.2 * TS, LIGHTS[lit], .34);
  for (const l of L.lamps) glow(l.x, l.y, l.r * 1.2, l.c, Math.min(1, .5 * l.a * (1 + (l.glow || 0) * .15) * (.85 + .15 * Math.sin(now / 900 + l.x))));
  ctx.restore();
}
function drawRoofStars(now, L){
  const M = roofMid(L), circle = allStars() && !BRUNN_SCENE, here = L.def.brunn && (L.def.brunn.stat || 'brunnen');
  BRUNNAR.forEach((b, k) => {
    if (!S[b.key] || (!circle && b.key === here)) return;
    const a = now / 14000 * Math.PI * 2 + k * Math.PI * 2 / 3, G = glansOf(b.d);
    const x = circle ? M.x + Math.cos(a) * 7.2 * TS : M.x + (k ? 5.4 : -5.4) * TS, y = circle ? M.y + Math.sin(a) * 5.2 * TS : L.zon.rader[0] * TS + 10 + Math.sin(now / 700 + k * 2) * 2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; starGlow(ctx, x, y, 26, G, S.natt ? .8 : .55); ctx.restore();
    drawStarPix(STAR_BIG, x, y, 5, false, G);
    if (circle && Math.random() < .12) FX.push({ k: 'spark', x: x + (Math.random() - .5) * 6, y: y + (Math.random() - .5) * 6, vx: (Math.random() - .5) * 6, vy: 2, t: 0, life: .7, col: Math.random() < .5 ? '#ffffff' : G.gnista });
  });
}

/* ---------- stenröret ---------- */
// The old stone pipe by Södra bron (Peter 2026-12-23) has a twin that sleeps under the grass by Pärltornet. When both the blue and
// the gold star have risen Murkel writes (or Fia, if the ring was never lit) about a paint that wakes it (berattelse.json ror and
// brev). The paint also shows the path there. He paints the pipe, the ground shakes and the twin comes up beside the tower, and
// from then on he can travel through both ways (S.ror). The pipes glow green. karta.json ror has the two tiles and the painted one.
const PIPE = berattelse.ror, ROR = karta.ror, TWIN_MS = 3000;
let RORSCEN = null, RESA = null;   // the twin on its way up, and he himself on his way through the pipe
const isPipe = (x, y, at) => !!ROR && at[0] === x && at[1] === y;
// a thing that shows a hidden path when he gets it (saker stig: the paint)
function gotThing(id){
  const stig = SAKER[id] && SAKER[id].stig; if (!stig || !revealPath(stig)) return;
  const road = EDGES.find(e => e.dold === stig), [x, y] = road.tiles[road.tiles.length - 1];
  lastRevealKey = ''; revealAround(x * TS + 8, y * TS + 8, 3); lastRevealKey = '';
  cam.follow = false; cam.focus = { x: x * TS + 8, y: y * TS + 8, until: performance.now() + 3200 };
  if (STIGAR[stig]) toast(STIGAR[stig].hittade);
}
const paintGiver = id => { const G = PIPE && PIPE.givare, p = G && PLOTS.find(q => q.id === G.tomt), v = p && valOf(p); return !!v && p.node === id && v.person === G.person && letterTaken(G.brev) && !S.ror && !S.saker.includes(G.ger); };
function giverBlock(id){
  const G = PIPE.givare, here = S.node === id && !boy.route;
  return `<div class="plot"><div><b>${esc(G.rubrik)}</b></div>${here ? `<button class="btn" type="button" data-farg="1">${esc(G.knapp)}</button>` : ''}</div>`;
}
function takePaint(){
  const G = PIPE.givare; if (!paintGiver(S.node)) return;
  startDialog(G.rader.map(t => ({ p: G.person, t })), () => {
    if (!S.saker.includes(G.ger)){ S.saker.push(G.ger); renderPack(); renderRumors(); saveSoon(); sparkle(boy.x + 8, boy.y + 2, 18, '#9be07a'); itemModal(G.ger, () => gotThing(G.ger)); }
    return [{ label: 'Tillbaka till kartan', alt: true, run: toNode }];
  });
}
const myPaint = () => Object.keys(PIPE.farg).find(id => S.saker.includes(id)) || null;
function pipeBlock(id){
  const here = S.node === id && !boy.route && !RORSCEN && !RESA, open = S.ror;
  const btn = !here ? '' : open ? `<button class="btn" type="button" data-rorin="1">${esc(PIPE.knappIn)}</button>` : myPaint() ? `<button class="btn" type="button" data-rormala="1">${esc(PIPE.knappMala)}</button>` : '';
  return `<div class="plot"><div><b>${esc(open ? PIPE.rubrikOppet : PIPE.rubrikMala)}</b></div>${btn}</div>`;
}
function openPaint(){
  const id = myPaint(); if (!id || S.ror) return;
  const F = PIPE.farg[id];
  startDialog([{ p: null, t: F.text }], () => [
    { label: `${esc(F.knapp)}${F.stoft ? ` ${price(F.stoft)}${missing(F.stoft) ? `<small>${missing(F.stoft)}</small>` : ''}` : ''}`, poor: F.stoft > 0 && S.coins < F.stoft, run: () => paintPipe(id) },
    { label: 'Vänta lite', alt: true, run: toNode },
  ]);
}
function paintPipe(id){
  const F = PIPE.farg[id]; if (S.ror || !S.saker.includes(id)) return toNode();
  if (F.stoft && S.coins < F.stoft){ toast(berattelse.dialog.ingaStoft.replace('{n}', F.stoft - S.coins)); return; }
  if (F.stoft){ spend(F.stoft); updateHud('coins'); }
  // painted and found at once and saved, so a reload in the middle never loses the paint without the twin
  S.saker = S.saker.filter(x => !(x in PIPE.farg)); S.ror = true;
  if (!S.hittat.includes(PIPE.till)) S.hittat.push(PIPE.till);
  RORSCEN = { upp: 0 };
  buildTerrain(); renderPack(); renderRumors(); saveSoon();
  const [x, y] = ROR.fran; for (let i = 0; i < 3; i++) setTimeout(() => sparkle(x * TS + 8, y * TS + 6, 16, i % 2 ? '#e4ffc8' : '#9be07a'), i * 260);
  buzz([30, 60, 30, 60, 60]);
  startDialog([{ p: null, t: PIPE.malat }], () => [{ label: 'Fortsätt', run: pipeWakes }]);
}
function pipeWakes(){
  const Sc = RORSCEN; if (!Sc || Sc.upp) return;
  const [x, y] = ROR.till, mx = x * TS + 8, my = y * TS + 8;
  Sc.upp = performance.now() + 1500;
  lastRevealKey = ''; revealAround(mx, my, 4); lastRevealKey = '';
  cam.follow = false; cam.focus = { x: mx + 8, y: my, until: performance.now() + 600000 };
  setTimeout(() => buzz([120, 40, 120, 40, 120, 40, 260]), 1500);
  startDialog([{ p: null, t: PIPE.mullrar }], () => []);
  setTimeout(() => {
    if (RORSCEN !== Sc) return;
    RORSCEN = null; buildTerrain(); sparkle(mx, my - 4, 30, '#c8ffb4');
    startDialog([{ p: null, t: PIPE.uppe }], () => {
      cam.focus = null; cam.follow = true;
      return [{ label: esc(PIPE.knappIn), run: () => pipeTravel() }, { label: 'Tillbaka till kartan', alt: true, run: toNode }];
    });
  }, 1500 + TWIN_MS + 500);
}
// The twin pushes up out of the grass: the painted pipe rises behind the edge of the ground, with earth flying round it
function drawTwin(now){
  const Sc = RORSCEN; if (!Sc || !Sc.upp || now < Sc.upp) return;
  const [x, y] = ROR.till, p = Math.min(1, (now - Sc.upp) / TWIN_MS), e = easeInOut(p);
  ctx.save(); ctx.beginPath(); ctx.rect(x * TS - 2, y * TS - 4, TS + 4, TS + 4); ctx.clip();
  tile(ctx, ROR.malat, x * TS, Math.round(y * TS + TS * (1 - e)));
  ctx.restore();
  if (p < 1 && Math.random() < .5) FX.push({ k: 'spark', x: x * TS + 1 + Math.random() * 14, y: y * TS + 14, vx: (Math.random() - .5) * 34, vy: -18 - Math.random() * 20, t: 0, life: .5, col: ['#733e39', '#b86f50', '#63c74d'][Math.floor(Math.random() * 3)] });
}
// The magic glimmer in the painted pipes: a green light that breathes over the opening and small specks that rise from it
function drawPipeGlow(now){
  if (!S.ror || !ROR) return;
  [ROR.fran, ROR.till].forEach(([x, y], n) => {
    if (n && (RORSCEN || !S.hittat.includes(PIPE.till)) || !seenAt(x, y)) return;
    const cx = x * TS + 8, cy = y * TS + 5, r = 11 + 6 * nightLevel, a = (.3 + .25 * nightLevel) * (.75 + .25 * Math.sin(now / 800 + n * 2));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(150,255,130,${a})`); g.addColorStop(1, 'rgba(150,255,130,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
    for (let i = 0; i < 6; i++){
      const p = (now / 2400 + i / 6 + n * .1) % 1;
      ctx.fillStyle = `rgba(214,255,190,${(Math.sin(Math.PI * p) * .95).toFixed(2)})`;
      ctx.fillRect(Math.round(cx - 5 + (i * 7) % 11 + Math.sin(p * 6 + i) * 1.5), Math.round(cy - p * 15), 1, 1);
    }
  });
}
// Through the pipe: he hops up on the edge and sinks into it, a green light glides under the lake to the other pipe, and he comes
// up there and hops down on the plate. The animals come out after him.
const TRAVEL = { hopp: 450, ner: 320, fard: 1700 };
function pipeTravel(){
  if (!S.ror || RESA || RORSCEN || boy.route || !ROR) return;
  const out = S.node !== PIPE.till, to = out ? PIPE.till : PIPE.plats, a = out ? ROR.fran : ROR.till, b = out ? ROR.till : ROR.fran;
  if (S.node !== (out ? PIPE.plats : PIPE.till)) return;
  stopFishing(); hideHint();
  RESA = { t0: performance.now(), to, from: { x: boy.x, y: boy.y }, a: { x: a[0] * TS, y: a[1] * TS }, b: { x: b[0] * TS, y: b[1] * TS }, end: { x: NODES[to].x * TS, y: NODES[to].y * TS }, clip: null, light: null };
  cam.follow = false; cam.focus = { x: RESA.a.x + 8, y: RESA.a.y + 8, until: performance.now() + 600000 };
  buzz([20, 60, 40]);
  startDialog([{ p: null, t: PIPE.resa }], () => []);
}
function stepTravel(now){
  const R = RESA, T = TRAVEL, mid = T.hopp + T.ner, up = mid + T.fard, t = now - R.t0;
  const hop = (p, q, k) => { boy.x = p.x + (q.x - p.x) * k; boy.y = p.y + (q.y - p.y) * k - Math.sin(Math.PI * k) * 9; };
  const over = P => ({ x: P.x, y: P.y - 5 });
  R.clip = null; R.light = null;
  if (t < T.hopp) hop(R.from, over(R.a), t / T.hopp);
  else if (t < mid){ boy.x = R.a.x; boy.y = R.a.y - 5 + 20 * (t - T.hopp) / T.ner; R.clip = R.a.y + 6; }
  else if (t < up){
    const e = easeInOut((t - mid) / T.fard); R.clip = -1e4;
    R.light = { x: R.a.x + 8 + (R.b.x - R.a.x) * e, y: R.a.y + 8 + (R.b.y - R.a.y) * e };
    cam.focus.x = R.light.x; cam.focus.y = R.light.y;
  }
  else if (t < up + T.ner){ boy.x = R.b.x; boy.y = R.b.y + 15 - 20 * (t - up) / T.ner; R.clip = R.b.y + 6; boy.dir = 'down'; }
  else if (t < up + T.ner + T.hopp) hop(over(R.b), R.end, (t - up - T.ner) / T.hopp);
  else {
    S.node = R.to; RESA = null; placeBoy(R.to); boy.dir = 'down'; petState.clear();
    lastRevealKey = ''; cam.focus = null; cam.follow = true;
    saveSoon(); toNode(); toast(PIPE.framme[R.to]);
  }
}
function drawTravel(now){
  const R = RESA; if (!R) return;
  ctx.save();
  if (R.clip !== null){ ctx.beginPath(); ctx.rect(boy.x - TS, R.clip - 4 * TS, 3 * TS, 4 * TS); ctx.clip(); }   // behind the front edge of the pipe
  if (!R.light) drawBoy(now);
  ctx.restore();
  if (!R.light) return;
  const { x, y } = R.light;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, 13); g.addColorStop(0, 'rgba(190,255,160,.85)'); g.addColorStop(1, 'rgba(120,255,110,0)');
  ctx.fillStyle = g; ctx.fillRect(x - 13, y - 13, 26, 26); ctx.restore();
  if (Math.random() < .6) FX.push({ k: 'spark', x: x + (Math.random() - .5) * 6, y: y + (Math.random() - .5) * 5, vx: 0, vy: -6, t: 0, life: .55, col: Math.random() < .5 ? '#e4ffc8' : '#9be07a' });
}

/* ---------- natten då stjärnorna föll ---------- */
const DAMM = berattelse.dammen;
const pondHidden = id => !!DAMM && id === DAMM.plats && !S.damm;
let STARFALL = null;
function maybeStarfall(){
  if (!DAMM || S.damm || !S.natt || !S.built[DAMM.tomt] || STARFALL || !$('#modal').hidden) return;
  const d = karta.vatten.dammar[0], t0 = performance.now() + 900;
  STARFALL = { t0, x: d.cx * TS, y: d.cy * TS, stars: [], next: t0, pond: false };
  lastRevealKey = ''; revealAround(STARFALL.x, STARFALL.y, 4); lastRevealKey = '';
  cam.follow = false; cam.focus = { x: STARFALL.x, y: STARFALL.y, until: t0 + 6500 };
}
// Something glimmers on the bottom of the pond as long as the star shard is still there (dammen fynd and glans, Peter 2026-11-20):
// a soft light under the water that breathes slowly, about as strong by day as at night, and every second or two a small
// four-pointed twinkle. It is
// an effect in the water, not a figure.
let pondTwinkle = null;
function drawPondGlow(now){
  if (!DAMM || !DAMM.glans || !S.damm || (STARFALL && !STARFALL.pond) || fyndUppe(DAMM.fynd)) return;
  const gx = DAMM.glans.x, gy = DAMM.glans.y;
  if (!DEBUG.mode && !seenAt(Math.floor(gx), Math.floor(gy))) return;
  const x = Math.round(gx * TS), y = Math.round(gy * TS), breath = .55 + .45 * Math.sin(now / 750), r = 8 + 2 * nightLevel;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y); ctx.scale(1, .55);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, `rgba(255,240,170,${(.6 + .05 * nightLevel) * breath})`); g.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
  // the shard itself: a few pale pixels that shimmer
  ctx.fillStyle = breath > .75 ? '#ffffff' : '#fee761';
  ctx.fillRect(x - 1, y, 2, 1);
  if (breath > .5) ctx.fillRect(x, y - 1, 1, 1);
  if (!pondTwinkle || now > pondTwinkle.t0 + 600){
    if (!pondTwinkle || now > pondTwinkle.next) pondTwinkle = { t0: now, next: now + 900 + Math.random() * 1300, dx: Math.round((Math.random() - .5) * 6), dy: Math.round((Math.random() - .5) * 2) };
    else return;
  }
  const p = (now - pondTwinkle.t0) / 600, arm = Math.round(3 * Math.sin(Math.PI * Math.min(1, p)));
  const tx = x + pondTwinkle.dx, ty = y + pondTwinkle.dy - 1;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(tx, ty, 1, 1);
  ctx.fillStyle = 'rgba(255,246,200,.9)';
  for (let i = 1; i <= arm; i++){ ctx.fillRect(tx + i, ty, 1, 1); ctx.fillRect(tx - i, ty, 1, 1); if (i < arm) { ctx.fillRect(tx, ty + i, 1, 1); ctx.fillRect(tx, ty - i, 1, 1); } }
}
const shake = now => STARFALL && now > STARFALL.t0 + 2600 && now < STARFALL.t0 + 3900 ? Math.sin(now / 22) * 2.5 : RORSCEN && RORSCEN.upp && now > RORSCEN.upp && now < RORSCEN.upp + TWIN_MS ? Math.sin(now / 24) * 1.5 : 0;
function drawStarfall(now, dt){
  const F = STARFALL; if (!F || now < F.t0) return;
  const t = now - F.t0;
  // stars fall from the sky for a while, most of them towards the pond
  while (t < 2800 && now >= F.next){
    F.next += 70;
    const tx = F.x + (Math.random() - .5) * (Math.random() < .7 ? 50 : 260), ty = F.y + (Math.random() - .5) * (Math.random() < .7 ? 24 : 160);
    F.stars.push({ x: tx - 90 - Math.random() * 60, y: ty - 170 - Math.random() * 60, tx, ty, t: 0, life: .55 + Math.random() * .35 });
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = F.stars.length - 1; i >= 0; i--){
    const s = F.stars[i]; s.t += dt;
    const k = Math.min(1, s.t / s.life), x = s.x + (s.tx - s.x) * k, y = s.y + (s.ty - s.y) * k, dx = (s.tx - s.x) / 40, dy = (s.ty - s.y) / 40;
    if (k >= 1){ F.stars.splice(i, 1); for (let j = 0; j < 4; j++) FX.push({ k: 'spark', x, y, vx: (Math.random() - .5) * 40, vy: -10 - Math.random() * 25, t: 0, life: .5, col: '#fee761' }); continue; }
    for (let j = 12; j >= 0; j--){ ctx.fillStyle = `rgba(255,${240 - j * 8},${170 - j * 8},${1 - j * .07})`; const s = j ? (j < 5 ? 2 : 1) : 4; ctx.fillRect(Math.round(x - dx * j * .8 - s / 2), Math.round(y - dy * j * .8 - s / 2), s, s); }
    const g = ctx.createRadialGradient(x, y, 0, x, y, 10); g.addColorStop(0, 'rgba(255,240,180,.55)'); g.addColorStop(1, 'rgba(255,240,180,0)'); ctx.fillStyle = g; ctx.fillRect(x - 10, y - 10, 20, 20);
  }
  ctx.restore();
  // the ground shakes, and the water comes up
  if (!F.pond && t > 3100){
    F.pond = true; S.damm = true; saveSoon(); setPond(true); buildTerrain(); maskDirty = true;
    sparkle(F.x, F.y, 40, '#2ce8f5'); sparkle(F.x, F.y, 30); dust(F.x, F.y);
  }
  if (t > 4800 && !F.told){
    F.told = true;
    openModal([{ icon: iconURL(STAR, 8), title: DAMM.rubrik, text: DAMM.text, button: 'Fortsätt' }], () => { STARFALL = null; showNode(); });
  }
}

/* ---------- natten ---------- */
// At night the map turns blue (multiply), windows glow yellow, the torches flicker and stars twinkle in the water.
// The lights are the tiles in LIGHT_TILES: where on the tile the light sits, and what kind of light it is.
let nightLevel = 0, STATIC_LIGHTS = null, WATER_STARS = null;
// The burning torch and campfire, and the same put out (own tiles in openrpg.png, verktyg/gor-egna-rutor.py)
const FIRE_OUT = { 'o:18,10': 'o:8,16', 'o:21,12': 'o:9,16' };
// The burning ones flicker between three pictures (own drawings in row 16, Peter 2026-10-23), each fire in its own time
const FIRE_FRAMES = { 'o:18,10': ['o:18,10', 'o:19,16', 'o:20,16'], 'o:21,12': ['o:21,12', 'o:21,16', 'o:22,16'] };
const fireFrame = (i, now, px) => { const f = FIRE_FRAMES[i]; return !f ? i : f[Math.floor(now / 160 + px * .013) % f.length]; };
const LIGHT_TILES = { 84: [8, 8, 'win'], 88: [8, 8, 'win'], 'o:27,2': [8, 8, 'win'], 125: [8, 8, 'slit'], 'o:0,18': [16, 8, 'slit'], 51: [8, 10, 'small'], 55: [8, 10, 'small'], 'o:18,10': [8, 4, 'fire'], 'o:21,12': [8, 9, 'fire'], 'o:28,15': [8, 8, 'tent'], 'o:9,17': [8, 6, 'fyr'], 'o:24,2': [8, 8, 'rosa'] };   // the last two: the lamp of Siri's small lighthouse by the water, the church window (faint pink)
const lightIn = i => { for (const j of Array.isArray(i) ? i : [i]) if (LIGHT_TILES[j]) return LIGHT_TILES[j]; return null; };
// The glass of a window lights up at night, not a square over it (Peter 2026-12-15: the yellow squares looked odd on windows that
// are not square). GLASS: the colours of the glass in the tile and the box they are looked for in [x0, y0, x1, y1], so the bars,
// the frame and the arch stay as they are. A window without an entry here gets the old small rectangle.
const GLASS = { 84: [['#c0cbdc', '#8b9bb4'], 4, 4, 11, 11], 88: [['#c0cbdc', '#8b9bb4'], 4, 4, 11, 11], 'o:27,2': [['#000000', '#363540'], 4, 3, 11, 10],
  51: [['#8b9bb4', '#5a6988'], 5, 6, 10, 8], 55: [['#8b9bb4', '#5a6988'], 5, 6, 10, 8] };
const glassKey = i => (Array.isArray(i) ? i : [i]).find(j => GLASS[j]);
const GLASS_IMG = {};
function glassOf(j){
  if (j === undefined || !GLASS[j]) return null;
  if (GLASS_IMG[j]) return GLASS_IMG[j];
  const img = typeof j === 'string' ? parseRef(j).img : tiles;
  if (!img.complete || !img.naturalWidth) return null;   // try again when the picture has come
  const [cols, x0, y0, x1, y1] = GLASS[j], want = cols.map(h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16)));
  const c = document.createElement('canvas'); c.width = c.height = TS;
  const g = c.getContext('2d'); tile(g, j, 0, 0);
  let d; try { d = g.getImageData(0, 0, TS, TS); } catch (e) { return null; }
  const out = g.createImageData(TS, TS);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){
    const o = (y * TS + x) * 4;
    if (d.data[o + 3] && want.some(([r, gg, b]) => d.data[o] === r && d.data[o + 1] === gg && d.data[o + 2] === b)) out.data.set([254, 231, 97, 255], o);
  }
  g.clearRect(0, 0, TS, TS); g.putImageData(out, 0, 0);
  return GLASS_IMG[j] = c;
}
function nightLights(){
  if (!STATIC_LIGHTS){
    STATIC_LIGHTS = [];
    const add = (i, px, py) => { const L = lightIn(i); if (L) STATIC_LIGHTS.push({ x: px + L[0], y: py + L[1], k: L[2], i, px, py, g: glassKey(i) }); };
    for (const o of OBJ) add(o.i, o.x*TS, o.y*TS);
    CASTLE.forEach((row, dy) => row.forEach((i, dx) => add(i, CASTLE_X + dx*TS, CASTLE_Y + dy*TS)));
  }
  const list = STATIC_LIGHTS.slice();
  for (const p of PLOTS) if (builtShown(p)) plotTiles(p).forEach((row, dy) => row.forEach((i, dx) => { const L = lightIn(i); if (L) list.push({ x: (p.x + dx)*TS + L[0], y: (p.y + dy)*TS + L[1], k: L[2], px: (p.x + dx)*TS, py: (p.y + dy)*TS, g: glassKey(i) }); }));
  return list;
}
// A small sailing ship drifts on the lake by Vassen, only at night (Peter 2026-10-20). bild/skepp.png is CyanShip from Mini World
// Sprites (Shade, CC0, opengameart.org/content/miniworld-sprites): three frames of 32 x 32, the bow to the left.
const SHIP = new Image(); SHIP.src = 'bild/skepp.png';
const boatAt = now => ({ x: 23*TS - 12 + Math.round(Math.sin(now / 5200) * 22), y: 17*TS + 4 + Math.round(Math.sin(now / 700)), right: Math.cos(now / 5200) > 0 });
function drawNight(now, lv){
  if (!WATER_STARS){
    const r = rng(11); WATER_STARS = [];
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (M[y][x] === 'w' && r() < .3) WATER_STARS.push({ x: x*TS + 2 + Math.floor(r()*12), y: y*TS + 2 + Math.floor(r()*12), ph: r() * 6.3, sp: 500 + r() * 900 });
  }
  const seen = (x, y) => DEBUG.mode || seenAt(Math.floor(x / TS), Math.floor(y / TS));
  const lights = nightLights().filter(L => seen(L.x, L.y));
  const bt = boatAt(now), boatSeen = SHIP.complete && seen(bt.x + 16, bt.y + 16);
  if (boatSeen){
    const f = Math.floor(now / 350) % 3;
    ctx.save(); ctx.globalAlpha = lv;
    if (bt.right){ ctx.translate(bt.x + 32, bt.y); ctx.scale(-1, 1); ctx.drawImage(SHIP, f*32, 0, 32, 32, 0, 0, 32, 32); }   // sailing to the right: the bow turns
    else ctx.drawImage(SHIP, f*32, 0, 32, 32, bt.x, bt.y, 32, 32);
    ctx.restore();
    lights.push({ x: bt.x + 16, y: bt.y + 14, k: 'lamp' });
  }
  ctx.save();
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = lv;
  ctx.fillStyle = '#3d4f99'; ctx.fillRect(0, 0, MW*TS, MH*TS);
  // the burning fires on top of the put-out ones, fading in with the night. They are drawn before the light, so the glow
  // lies over the flames and not under them.
  ctx.globalCompositeOperation = 'source-over';
  for (const L of lights) if (L.k === 'fire' && L.i) tile(ctx, fireFrame(L.i, now, L.px), L.px, L.py);

  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter';
  // Siri's lighthouse sweeps two beams slowly round over Sjöviken (2026-10-24)
  for (const L of lights) if (L.k === 'fyr'){
    const a0 = now / 1600, len = 150, w = .14;
    for (const side of [0, Math.PI]){
      const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, len);
      g.addColorStop(0, `rgba(255,240,190,${.34 * lv})`); g.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.arc(L.x, L.y, len, a0 + side - w, a0 + side + w); ctx.closePath(); ctx.fill();
    }
  }
  for (const L of lights){
    const fire = L.k === 'fire', flick = fire ? .85 + .15 * Math.sin(now / 90 + L.x) * Math.sin(now / 53 + L.y) : 1;
    // the ship on the lake glows a mysterious blue, everything else warm
    const rad = (fire ? 30 : L.k === 'lamp' ? 26 : L.k === 'fyr' ? 24 : L.k === 'win' || L.k === 'tent' ? 20 : L.k === 'plate' ? 13 : L.k === 'rosa' ? 16 : 12) * flick, c = fire ? '255,140,50' : L.k === 'rosa' ? '255,100,200' : L.k === 'lamp' ? '90,170,255' : L.k === 'fyr' ? '255,240,190' : L.k === 'plate' ? '255,235,180' : '255,200,100';
    const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, rad);
    g.addColorStop(0, `rgba(${c},${(L.k === 'rosa' ? .42 : .5) * lv})`); g.addColorStop(1, `rgba(${c},0)`);   // the church window only faintly
    ctx.fillStyle = g; ctx.fillRect(L.x - rad, L.y - rad, rad * 2, rad * 2);
  }
  for (const [id, col] of Object.entries(LIGHTS)){
    if (!S.tant || !S.tant[id] || !S.saker.includes(id)) continue;
    const bx = boy.x + 8, by = boy.y + 4, rad = 22 + Math.sin(now / 300 + (id === 'flaskat' ? 2 : 0)) * 1.5;
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, rad);
    g.addColorStop(0, `rgba(${col},${.32 * lv})`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; ctx.fillRect(bx - rad, by - rad, rad * 2, rad * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  for (const L of lights){
    if (L.k === 'fire' || L.k === 'tent' || L.k === 'lamp' || L.k === 'plate' || L.k === 'fyr' || L.k === 'rosa') continue;
    const glass = glassOf(L.g);
    if (glass){ ctx.globalAlpha = .85 * lv; ctx.drawImage(glass, L.px, L.py); ctx.globalAlpha = 1; continue; }
    const [w, h] = L.k === 'win' ? [6, 6] : [2, 4];
    ctx.fillStyle = `rgba(254,231,97,${.85 * lv})`; ctx.fillRect(Math.round(L.x - w / 2), Math.round(L.y - h / 2), w, h);
  }
  // fireflies over Ängen: small green lights that blink on and off
  if (NODES.angen){
    const ax = NODES.angen.x*TS, ay = NODES.angen.y*TS, r = rng(17);
    for (let i = 0; i < 22; i++){
      const fx = ax - 40 + r()*96 + Math.sin(now / (900 + i*37) + i) * 6, fy = ay - 30 + r()*70 + Math.cos(now / (1100 + i*29) + i) * 4;
      const a = Math.sin(now / (380 + i*23) + i*2);
      if (a < .3 || !seen(fx, fy)) continue;
      ctx.fillStyle = `rgba(190,255,120,${Math.min(1, a) * lv})`; ctx.fillRect(Math.round(fx), Math.round(fy), 1, 1);
      if (a > .85){ ctx.fillStyle = `rgba(190,255,120,${.35 * lv})`; ctx.fillRect(Math.round(fx) - 1, Math.round(fy), 3, 1); ctx.fillRect(Math.round(fx), Math.round(fy) - 1, 1, 3); }
    }
  }
  for (const st of WATER_STARS){
    if (!seen(st.x, st.y)) continue;
    const a = Math.sin(now / st.sp + st.ph);
    if (a < .35) continue;
    ctx.fillStyle = `rgba(255,255,255,${Math.min(1, a) * lv})`; ctx.fillRect(st.x, st.y, 1, 1);
    if (a > .9){ ctx.fillStyle = `rgba(255,255,255,${.5 * lv})`; ctx.fillRect(st.x - 1, st.y, 3, 1); ctx.fillRect(st.x, st.y - 1, 1, 3); }
  }
  ctx.restore();
}
// Sleeping in Hemmet turns day into night and night into day. The choice is saved.
function sleepBlock(){
  const here = S.node === 'hem' && !boy.route;
  return `<div class="plot"><div><b>${S.natt ? 'Det är natt i Glimmerdal' : 'Stugan'}</b><span>${S.natt ? 'Sov tills det blir morgon.' : 'Sov tills det blir natt.'}</span></div>${here ? '<button class="btn" type="button" data-sov="1">Sov</button>' : ''}</div>`;
}
function sleep(){
  S.natt = !S.natt; saveSoon(); musicSync(); nattLabel();
  toast(S.natt ? 'Du somnade i stugan och vaknade när månen var uppe.' : 'Du sov gott, och nu är det morgon igen.');
  showNode(); maybeStarfall();
}

// Reading a rune or a scroll again: tap it in the list
const readEvent = el => { const e = el && S.log[+el.dataset.las]; if (e && e.text) openModal(eventSteps(e, true).slice(1), null); };
$('#log').addEventListener('click', ev => readEvent(ev.target.closest('li[data-las]')));
$('#log').addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' '){ const li = ev.target.closest('li[data-las]'); if (li){ ev.preventDefault(); readEvent(li); } } });

// Putting clothes on and off from the bag: one hat and one pair of boots at a time
// The flute plays the beginning of the tree's melody, all he knows of it (Peter 2026-10-26, before: five short tunes). Notes
// rise from the boy while it plays. The tree's melody (Peter 2026-10-26): at Forsstranden at night Näcken answers the flute under the water and plays the whole
// melody on his fiddle; he knows it is the one the wind whistles in Ihåliga eken. From then on (S.melodi) the flute plays it at the oak.
const MELODI = berattelse.melodi;
let flojtTill = 0;
const fluteNotes = (dur, n) => { for (let i = 0; i < n; i++) setTimeout(() => FX.push({ k: 'spark', x: boy.x + 10 + Math.random() * 4, y: boy.y - 4, vx: (Math.random() - .3) * 10, vy: -22 - Math.random() * 10, t: 0, life: 1.1, col: i % 2 ? '#fee761' : '#ffffff' }), i * dur * 1000 / n); };
// Näckens visa (Peter 2026-12-15): at Forsstranden at night, once he knows the tree's melody, Näcken's fiddle sounds false because a
// string is missing. He gives Näcken the fiddle string (a find, gone for good like one sold), Näcken plays a new song, and the flute
// learns it (S.visa). From then on the flute asks which melody to play. Näckens visa opens Pärlporten (melodi in portar).
const VISA = MELODI && MELODI.visa;
const visaWaits = () => !!VISA && !!S.natt && !!S.melodi && !S.visa && S.saker.includes(VISA.fynd);
function visaBlock(){
  const here = S.node === MELODI.plats && !boy.route;
  return `<div class="plot"><div><b>${esc(VISA.rubrik)}</b><span>${esc(VISA.text)}</span></div>${here ? `<button class="btn" type="button" data-visa="1">${esc(VISA.knapp)}</button>` : ''}</div>`;
}
function giveString(){
  if (!visaWaits() || S.node !== MELODI.plats || performance.now() < flojtTill) return;
  // learnt at once and saved, so a reload in the middle of the song never loses the string without the song
  S.saker = S.saker.filter(x => x !== VISA.fynd); S.salt['fynd:' + VISA.fynd] = true; S.visa = true;
  saveSoon(); renderPack(); renderRumors(); showNode();
  toast(VISA.ger);
  flojtTill = performance.now() + 60000;   // no flute while Näcken plays
  setTimeout(() => {
    const d2 = window.Musik && Musik.trad ? Musik.trad('fiol', 'visa') : 17;
    flojtTill = performance.now() + d2 * 1000;
    for (let i = 0; i < 14; i++) setTimeout(() => sparkle(boy.x + 8 + (Math.random() - .5) * 30, boy.y + 14, 6, i % 2 ? '#2ce8f5' : '#ffd6f0'), i * d2 * 1000 / 14);
    setTimeout(() => openModal([{ icon: itemPicture('flojt'), title: VISA.namn, text: VISA.svar, reward: VISA.lart, button: 'Fortsätt' }], () => showNode()), d2 * 1000);
  }, 1800);
}
function playFlute(mel){
  if (!window.Musik || performance.now() < flojtTill) return;
  // Näckens visa: the whole song on the big map, the beginning in a level, where a port may answer it
  if (mel === 'visa' && S.visa){
    const dur = Musik.trad(LEVEL ? 'borjan' : 'flojt', 'visa'); flojtTill = performance.now() + dur * 1000; fluteNotes(dur, LEVEL ? 5 : 14);
    if (LEVEL) levelFlute(dur, 'visa');
    return;
  }
  // once he knows it, the whole melody is played only at Ihåliga eken; everywhere else just the beginning (Peter 2026-10-26)
  if (S.melodi && S.node === MELODI.vind && !LEVEL){
    const dur = Musik.trad('flojt'); flojtTill = performance.now() + dur * 1000; fluteNotes(dur, 14);
    // the whole melody played at the oak: the oak opens, and a hole leads down to Guldgrottan (Peter 2026-10-30 and 2026-12-13)
    if (!S.ekenOppen) setTimeout(() => { S.ekenOppen = true; saveSoon(); buildTerrain(); sparkle(NODES[MELODI.vind].x*TS + 16, NODES[MELODI.vind].y*TS - 10, 26); showNode(); if (MELODI.oppnad) toast(MELODI.oppnad); }, dur * 1000);
    return;
  }
  const dur = Musik.trad('borjan');
  flojtTill = performance.now() + dur * 1000;
  fluteNotes(dur, 5);
  // at the oak before he knows the whole melody: the right place, but only the beginning (Peter 2026-10-28)
  if (!S.melodi && S.node === MELODI.vind && !LEVEL){ setTimeout(() => toast(MELODI.nastan), dur * 1000 + 400); return; }
  if (LEVEL){ levelFlute(dur); return; }
  if (S.melodi || S.node !== MELODI.plats || !S.natt) return;
  flojtTill += 60000;   // no flute while Näcken answers
  setTimeout(() => {
    toast(MELODI.hor);
    const d2 = Musik.trad('fiol'); flojtTill = performance.now() + d2 * 1000;
    for (let i = 0; i < 10; i++) setTimeout(() => sparkle(boy.x + 8 + (Math.random() - .5) * 30, boy.y + 14, 6, '#2ce8f5'), i * d2 * 100);
    setTimeout(() => {
      S.melodi = true; saveSoon(); renderPack();
      openModal([{ icon: itemPicture('flojt'), title: MELODI.rubrik, text: MELODI.svar, reward: MELODI.lart, button: 'Fortsätt' }], () => showNode());
    }, d2 * 1000);
  }, dur * 1000 + 700);
}
// The flute in a level (Kristallporten, Peter 2026-11-17): the crystals close to him ring faintly along and flicker, and at a
// port that is still closed (portar in banor.json) the cluster answers with the beginning of the melody, one note at a time in
// the ringing of bells, glows brighter with each and shatters to glittering dust on the last. Nothing tells him beforehand.
function levelFlute(dur, mel = 'trad'){
  const L = LEVEL, now = performance.now(), bx = boy.x + 8, by = boy.y + 8;
  const near = L.lamps.filter(l => l.k === 'kristall' && Math.hypot(l.x - bx, l.y - by) < 4.5 * TS);
  const G = glansOf(L.def);
  if (near.length){
    Musik.trad('eko', mel);
    for (const l of near) l.ring = now + dur * 1000;
    Musik.tradToner('eko', mel).forEach((t, i) => setTimeout(() => { if (LEVEL !== L) return; const l = near[i % near.length]; sparkle(l.x, l.y - 3, 2, G.gnista); }, t * 1000 + 90));
  }
  // close to any cell of the port (a big port covers several), as far away as the panel tells about it (levelSpot, two tiles)
  const closeTo = ch => { const B = blockAt(L, ch); for (let y = B.y0; y < B.y0 + B.h; y++) for (let x = B.x0; x < B.x0 + B.w; x++) if (Math.max(Math.abs(x * TS + 8 - bx), Math.abs(y * TS + 8 - by)) < 2.2 * TS) return true; return false; };
  // a port answers only its own melody (melodi in portar, the tree's melody when none): Pärlporten Näckens visa (2026-12-15)
  const port = Object.entries(L.def.portar || {}).find(([ch, p]) => !S.hittat.includes(p.id) && L.pos[ch] && closeTo(ch) && (p.melodi || 'trad') === mel);
  if (!port) return;
  const [ch, p] = port, lamp = L.lamps.find(l => l.ch === ch), B = blockAt(L, ch);
  flojtTill += 60000;   // no flute while the crystals answer
  setTimeout(() => {
    if (LEVEL !== L){ flojtTill = 0; return; }
    const d2 = Musik.trad('kristall', mel), times = Musik.tradToner('kristall', mel);
    flojtTill = performance.now() + d2 * 1000;
    times.forEach((t, i) => setTimeout(() => {
      if (LEVEL !== L) return;
      if (lamp){ lamp.glow = i + 1; lamp.ring = performance.now() + 300; }
      sparkle(B.cx, B.cy - 2, 4 + i * 2, G.port);   // the gate's crystals are a touch pink (Peter 2026-11-30), in gold gold
      if (i === times.length - 1) setTimeout(() => openPort(L, ch, p), 500);
    }, t * 1000 + 50));
  }, dur * 1000 + 600);
}
function openPort(L, ch, p){
  if (LEVEL !== L || S.hittat.includes(p.id)) return;
  S.hittat.push(p.id); saveSoon(); renderRumors();
  const B = blockAt(L, ch);
  sparkle(B.cx, B.cy, 40 * B.w, glansOf(L.def).portUpp); setTimeout(() => sparkle(B.cx, B.cy + 4, 24 * B.w, '#ffffff'), 200);
  buzz([60, 40, 60, 40, 220]);
  L.lamps = L.lamps.filter(l => l.ch !== ch);
  L.img = levelPicture();
  toast(p.oppnad); showNode();
}
// The wind in Ihåliga eken whistles the beginning of the tree's melody about every 20 seconds. It is heard only when he stands
// there (with the sound effects on), but a white note rises from the oak with each of its notes wherever he is, so he sees from afar
// that something can be heard there (Peter 2026-10-26). Under the fog the notes are hidden like everything else.
let windNode = '', windNext = 0;
const windNotes = () => {
  const n = NODES[MELODI.vind]; if (!n) return;
  for (const t of Musik.tradToner('vind')) setTimeout(() => FX.push({ k: 'not', x: n.x * TS + 2 + Math.random() * 8, y: n.y * TS - 10, vx: 0, vy: -9, t: 0, life: 3.2 }), t * 1000);
};
setInterval(() => {
  // once the melody has opened the oak the wind is silent and no more notes rise (Peter 2026-11-03)
  if (S.ekenOppen || LEVEL || document.hidden || !window.Musik || !Musik.trad) return;
  const now = performance.now(), here = S.node === MELODI.vind && !boy.route;
  if (here && windNode !== S.node && windNext - now > 2500) windNext = now + 2500;   // soon after he arrives
  windNode = here ? S.node : '';
  if (now < windNext || (here && now < flojtTill)) return;
  if (here) Musik.trad('vind');
  windNotes();
  windNext = now + Musik.tradToner('vind').slice(-1)[0] * 1000 + 20000;
}, 500);
// A port that is still shut hums the beginning of the oak's melody now and then (Peter 2026-11-30: without it nobody guesses that the
// flute opens it). When he is within six tiles the crystals ring it softly, flicker, and a white note rises from one of the three
// crystals with each of its notes. The notes are seen even with the sound off.
const GATE_NOTES = [[.26, .48], [.49, .48], [.76, .36]];   // the tips of the three crystals, as parts of the block
let gateNear = false, gateNext = 0;
setInterval(() => {
  const L = LEVEL;
  if (!L || document.hidden || !window.Musik || !Musik.trad || BRUNN_SCENE){ gateNear = false; return; }
  const ch = Object.keys(L.def.portar || {}).find(c => L.pos[c] && !portOpen(L.def, c));
  if (!ch){ gateNear = false; return; }
  const B = blockAt(L, ch), now = performance.now(), near = Math.hypot(B.cx - boy.x - 8, B.cy - boy.y - 8) < 6 * TS;
  if (near && !gateNear) gateNext = Math.max(gateNext, now + 2500);   // soon after he comes close
  gateNear = near;
  if (!near || now < gateNext || now < flojtTill) return;
  const mel = L.def.portar[ch].melodi || 'trad';
  Musik.trad('sang', mel);
  const times = Musik.tradToner('sang', mel), lamp = L.lamps.find(l => l.ch === ch);
  if (lamp) lamp.ring = now + times.slice(-1)[0] * 1000 + 500;
  times.forEach((t, i) => setTimeout(() => {
    if (LEVEL !== L || portOpen(L.def, ch)) return;
    const [fx, fy] = GATE_NOTES[i % GATE_NOTES.length];
    FX.push({ k: 'not', x: (B.x0 + fx * B.w) * TS - 3 + Math.random() * 4, y: (B.y0 + fy * B.h) * TS, vx: 0, vy: -9, t: 0, life: 2.6 });
  }, t * 1000));
  gateNext = now + times.slice(-1)[0] * 1000 + 14000;
}, 500);
// Bjällra's bell (Peter 2026-11-30): by day, until he has met Bjällra in the day adventure on the beach behind the mountain,
// a small bell clinks up on the mountain about every 25 seconds and a white note rises from there (berattelse.json bjallra).
// It is heard only when he stands on the beach, like the wind in the oak, and the note is seen wherever he has seen the mountain.
const BELL = berattelse.bjallra;
let bellNode = '', bellNext = performance.now() + 8000;
setInterval(() => {
  if (!BELL || S.natt || S.stopp[BELL.stopp] || LEVEL || document.hidden || !window.Musik || !Musik.trad) return;
  const now = performance.now(), here = S.node === BELL.plats && !boy.route;
  if (here && bellNode !== S.node && bellNext - now > 2500) bellNext = now + 2500;   // soon after he arrives
  bellNode = here ? S.node : '';
  if (now < bellNext) return;
  if (here) Musik.trad('bjallra');
  FX.push({ k: 'not', x: BELL.x * TS + Math.random() * 8, y: BELL.y * TS, vx: 0, vy: -9, t: 0, life: 3.2 });
  bellNext = now + 25000;
}, 500);
function useItem(id){
  const it = SAKER[id]; if (!it) return;
  if (id === 'flojt') return playFlute();
  if (id in LIGHTS){
    S.tant = S.tant || {}; S.tant[id] = !S.tant[id];
    toast(LIGHT_TEXT[id][S.tant[id] ? 0 : 1]);
    renderPack(); saveSoon(); if (LEVEL) markLevelSeen(); return;
  }
  if (it.typ !== 'klader') return;
  if (S.pa[it.plats] === id) delete S.pa[it.plats]; else S.pa[it.plats] = id;
  buildBoy(S.pa); renderPack(); saveSoon();
}
$('#pack').addEventListener('click', ev => { const f = ev.target.closest('[data-fall]'); if (f) return toggleFold(f.dataset.fall); const m = ev.target.closest('[data-mel]'); if (m) return playFlute(m.dataset.mel); const li = ev.target.closest('li[data-use]'); if (li) useItem(li.dataset.use); });
$('#pack').addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' '){ const li = ev.target.closest('li[data-use]'); if (li){ ev.preventDefault(); useItem(li.dataset.use); } } });

/* ---------- musik ---------- */
// Two own chip songs (karta/musik.js). If the music is on it starts at the first tap (browsers allow no sound before that).
// The choice is remembered in the browser. At night only "Stjärnnatt" plays. The music pauses while the page is hidden.
const MUSIC_KEY = 'glimmerdal:musik';
const musicWanted = () => { try { return localStorage.getItem(MUSIC_KEY) !== 'av'; } catch (e) { return true; } };
// Three buttons in the header (Peter 2026-10-28): the music (a note), the sound effects (the speaker) and the vibrations (a
// phone). Each choice is remembered in this browser.
const FX_KEY = 'glimmerdal:ljud', VIB_KEY = 'glimmerdal:vibration';
const wanted = key => { try { return localStorage.getItem(key) !== 'av'; } catch (e) { return true; } };
const remember = (key, on) => { try { localStorage.setItem(key, on ? 'pa' : 'av'); } catch (e) { /* only this time */ } };
const NOTE_ICON = ["....yyyyyy..", "....y....y..", "....y....y..", "....y....y..", "..yyy..yyy..", ".yyyy.yyyy..", "..yy...yy...", "............"];
const PHONE_ICON = ["..y.wwww.y..", ".y..wkkw..y.", "y...wkkw...y", ".y..wkkw..y.", "..y.wkkw.y..", "....wkkw....", "....wwww....", "............"];
// the off picture: grey, without the waves, and a red line across
const offIcon = (rows, keep) => rows.map((r, y) => [...r].map((c, x) => x === 9 - y || x === 10 - y ? 'r' : c === 'y' ? (keep ? 'g' : '.') : c).join(''));
const SPEAKER = ["....ww......", "...www...y..", "wwwgww.y..y.", "wwgggw..y..y", "wwgggw..y..y", "wwwgww.y..y.", "...www...y..", "....ww......"];
const SPEAKER_OFF = ["....ww......", "...www......", "wwwgww.r..r.", "wwgggw..rr..", "wwgggw..rr..", "wwwgww.r..r.", "...www......", "....ww......"];
const SPEAKER_PAL = { w: '#ffffff', g: '#c0cbdc', y: '#fee761', r: '#e43b44', k: '#262b44' };
let ICON_URLS = null;
function musicButton(){
  if (!ICON_URLS){ const u = rows => iconURL(sprite(rows, SPEAKER_PAL), 3);
    ICON_URLS = { musik: [u(NOTE_ICON), u(offIcon(NOTE_ICON, true))], ljud: [u(SPEAKER), u(SPEAKER_OFF)], vibra: [u(PHONE_ICON), u(offIcon(PHONE_ICON, false))] }; }
  const set = (id, key, on, pa, av) => { const b = $('#btn' + id); $('#ico' + id).src = ICON_URLS[key][on ? 0 : 1]; b.title = on ? av : pa; b.setAttribute('aria-pressed', String(on)); };
  set('Musik', 'musik', !!(window.Musik && Musik.spelar), 'Sätt på musiken', 'Stäng av musiken');
  set('Ljud', 'ljud', wanted(FX_KEY), 'Sätt på ljudeffekterna', 'Stäng av ljudeffekterna');
  set('Vibra', 'vibra', wanted(VIB_KEY), 'Sätt på vibrationerna', 'Stäng av vibrationerna');
}
if (window.Musik && Musik.effekter) Musik.effekter(wanted(FX_KEY));
// In a level the cave song (Djupt nere), and Droppsten in the star room and during the star's whole sequence, also while it flies
// over the map and lands by Ruintornet, until he is back in the mine (Peter 2026-11-18). An older musik.js has no grotta.
function musicSync(){ if (window.Musik){ Musik.natt(!!S.natt); if (Musik.grotta) Musik.grotta(FLIGHT || BRUNN_SCENE || inBrunn() ? 'brunn' : !!LEVEL); } }
function firstGesture(ev){
  for (const t of ['pointerdown', 'touchend', 'click', 'keydown']) removeEventListener(t, firstGesture);
  if ((ev.target.closest && ev.target.closest('#btnMusik, #btnLjud, #btnVibra')) || !window.Musik || !musicWanted()) return;
  musicSync(); Musik.start(); musicButton();
}
// on phones Safari only counts touchend and click as a tap that may start sound
for (const t of ['touchend', 'click', 'keydown']) addEventListener(t, firstGesture);
$('#btnMusik').addEventListener('click', () => {
  if (!window.Musik) return;
  if (Musik.spelar){ Musik.stop(); try { localStorage.setItem(MUSIC_KEY, 'av'); } catch (e) { /* only this time */ } }
  else { musicSync(); Musik.start(); try { localStorage.setItem(MUSIC_KEY, 'pa'); } catch (e) { /* only this time */ } }
  musicButton();
});
$('#btnLjud').addEventListener('click', () => {
  const on = !wanted(FX_KEY); remember(FX_KEY, on);
  if (window.Musik && Musik.effekter){ Musik.effekter(on); if (on) Musik.jingel(); }   // a little jingle to hear that it is on
  musicButton();
});
$('#btnVibra').addEventListener('click', () => {
  const on = !wanted(VIB_KEY); remember(VIB_KEY, on);
  if (on) buzz([60, 40, 60]);
  musicButton();
});
document.addEventListener('visibilitychange', () => { if (window.Musik) Musik.paus(document.hidden); });

// What a place offers, in the order it is shown in the panel. Each part says when it is there (on), what it shows (block) and
// whether it makes the centre of the plate yellow (active): something left to do, someone to talk to or a shop where he can
// buy something (Peter 2026-10-23). Everything new at a place goes in here, so the panel and the plate can never disagree.
const isDay = () => !S.natt;
const plotsAt = id => PLOTS.filter(p => p.node === id);
const plotLeft = p => { if (p.prebuilt) return false; if (!S.built[p.id]) return true; const v = valOf(p); return !!(v && (!S.handlat[p.id] || (v.byte && !S.bytt[p.id]))); };
// A kind he has not caught that he can take here with what he has (Peter 2026-11-14): a tool he has takes it (fiske.fangar, no
// fly rod where there are no flies), a night fish only at night, and a fish that bites on one bait only (bara) only when he has
// that bait. The plate by day, the level and the jumping fish all ask this.
const newFishAt = id => { const tools = toolsAt(id); return placeFish(id).some(f => S.fiskbok[f] === undefined && (!FISKE.fiskar[f].bara || hasBait(FISKE.fiskar[f].bara)) && tools.some(t => (FISKE.fangar[t] || []).includes(f))); };
const PLACE_PARTS = [
  { on: id => isDay() && plotsAt(id).length > 0, block: id => plotsAt(id).map(plotBlock).join(''), active: id => plotsAt(id).some(plotLeft) },
  // a stop with alltid is there by night too (the arm in the grave at Kyrkogården, Peter 2026-12-03)
  { on: id => !!STOPP[id] && (isDay() || !!STOPP[id].alltid), block: id => stopBlock(id), active: id => !S.stopp[id] },
  { on: id => !isDay() && !!NATTSTOPP[id] && villkorOk(NATTSTOPP[id]), block: id => stopBlock('natt:' + id), active: id => !S.stopp['natt:' + id] },
  // the way into a level: yellow while something is left there and he has a light he can take in
  { on: id => !!levelAt(id) && levelOpen(levelAt(id)[1]), block: id => levelEntryBlock(id), active: id => (guardHere(id) && !S.natt) || (Object.keys(LIGHTS).some(x => S.saker.includes(x)) && levelLeft(levelAt(id)[0])) },
  { on: id => !!PIPE && (id === PIPE.plats || id === PIPE.till), block: id => pipeBlock(id), active: id => id === PIPE.plats && (!S.ror || levelLeft(levelAt(PIPE.till)[0])) },   // the stone pipe and its twin
  { on: id => paintGiver(id), block: id => giverBlock(id), active: () => true },   // Murkel with the paint, day and night
  { on: id => !!viraHere() && id === VIRA.plats, block: () => viraBlock(), active: () => true },                       // a shop
  { on: id => !!neighbour() && id === GRANNE.plats, block: () => neighbourBlock(), active: () => !S.saker.includes(GRANNE.ger) },
  { on: id => !!shaftMaker() && id === shaftMaker().plats, block: () => shaftBlock(), active: () => true },   // a shaft for the pickaxe head
  { on: id => id === 'hem', block: () => sleepBlock(), active: () => true },   // he can always sleep at home (Peter 2026-10-23)
  // a letter waiting to be picked up (brev: true) also floats over the plate as an envelope (Peter 2026-11-15)
  { brev: true, on: id => id === 'hem' && letterWaiting(), block: () => letterBlock(), active: () => true },
  { brev: true, on: id => !!FS && id === FS.plats && !S.brevFiske, block: () => fishLetterBlock(), active: () => true },
  { brev: true, on: id => id === 'hem' && !!medalWaiting(), block: () => medalLetterBlock(), active: () => true },
  { brev: true, on: id => mapLettersAt(id).length > 0, block: id => mapLettersAt(id).map(mapLetterBlock).join(''), active: () => true },
  { on: id => !!berattelse.handel && id === berattelse.handel.plats, block: () => tentBlock(), active: () => !!S.natt },   // a shop at night
  // fishing: at night a fishing place is light as long as he has something to fish with; by day while a water animal or a kind
  // he has not caught is left there
  { on: id => !!FISKE.platser[id] && !pondHidden(id), block: id => fishBlock(id), active: id => S.natt ? myTools().length > 0 : FISKE.djur.some(r => r.plats === id && !S.djur.includes(r.djur)) || newFishAt(id) },
  { on: id => isDay() && !!LAN(id), block: id => lanBlock(id), active: id => !S.saker.includes(LAN(id).ger) || !!LAN(id).agn || lanMer(LAN(id)).some(([x]) => !S.saker.includes(x)) },   // a shop
  { on: id => !isDay() && !!BUTIKER[id], block: id => `<div class="plot"><div><b>${esc(BUTIKER[id].rubrikNatt)}</b><span>${esc(BUTIKER[id].stangt)}</span></div></div>`, active: () => false },
  { on: id => !!NISSE && id === NISSE.plats, block: () => nisseBlock(), active: () => isDay() && nisseVaror().length > 0 },   // Nisse on the jetty
  { on: id => !!ALVA && id === ALVA.plats, block: () => alvaBlock(), active: () => alvaVaror().length > 0 },   // Alva in Väktarlägret, day and night
  { on: id => !!VISA && id === MELODI.plats && visaWaits(), block: () => visaBlock(), active: () => true },   // Näcken's fiddle lacks a string
  { on: id => LOCKA.some(r => r.plats === id && lureOn(r)), block: id => LOCKA.filter(r => r.plats === id).map(lureBlock).join(''), active: id => LOCKA.some(r => r.plats === id && lureOn(r) && !S.djur.includes(r.djur)) },
  { on: id => isDay() && id === CHEST_AT.node && pendingTickets().length > 0, block: () => `<div class="plot"><div><b>En guldkista står vid skolan</b></div><button class="btn" type="button" data-kista="1">Öppna kistan</button></div>`, active: () => true },
  // Ihåliga eken is yellow until the whole melody has been played there and the oak has opened, whether or not he has the flute
  // or knows the melody yet; the panel shows no button, he plays the flute from his things (Peter 2026-10-30)
  { on: id => !!MELODI && id === MELODI.vind, block: () => '', active: () => !S.ekenOppen },
  { on: id => isDay() && id === 'slott', block: () => `<div><button class="btn" type="button" data-slott="1">${esc(berattelse.dialog.slottKnapp)}</button></div>`, active: () => false },
];
// Is there still something to do at a place? Colours the centre of the plate (yellow, or grey when all is done).
const nodeActive = id => PLACE_PARTS.some(part => part.on(id) && part.active(id));

/* ---------- Stjärnväktarnas brev ---------- */
// A secret society, Stjärnväktarna, leaves a letter on the step of Hemmet at night, once he has opened his first rune or scroll.
// It can be read again with its own button. Their sign is a silver star with an eye (SIGIL, own drawing).
const SIGIL = sprite([".....o.....", "....owo....", "....owo....", "...owwwo...", "oowwwkwwwoo", ".owwekewwo.", "oowwwkwwwoo", "...owwwo...", "....owo....", "....owo....", ".....o....."],
  { o: '#3a4466', w: '#c0cbdc', e: '#ffffff', k: '#262b44' });
const V = berattelse.stjarnvaktarna;
// The letter is spoken by the sign itself: the silver star with an eye is its portrait, like the queen's in her letter
// Gråskuggan writes on the notes under the oak (2026-12-15) but has no picture: no one has seen its face (utanBild, no portrait)
const OTHER_WHO = { stjarnvaktarna: { namn: 'Stjärnväktarna', yrke: 'Hemligt sällskap' }, fiskesallskapet: { namn: 'Fiskesällskapet', yrke: 'Sällskapet vid älven' }, graskuggan: { namn: 'Gråskuggan', yrke: 'Ingen underskrift', utanBild: true } };
// The fishing society's emblem: a fish over the waves (own drawing)
const FISH_EMBLEM = sprite(["............", "....oooo..o.", "...obbbbooBo", "..obwkbbbbBo", "..obbbbbbbBo", "...obbbbooBo", "....oooo..o.", "............", "ww..ww..ww..", ".ww..ww..ww.", "..ww..ww..ww"],
  { o:'#3a4466', b:'#c0cbdc', B:'#8b9bb4', w:'#2ce8f5', k:'#262b44' });
function emblemPortrait(id, spr){
  if (PORTRAIT_IMG[id]) return;
  const c = document.createElement('canvas'); c.width = 32; c.height = 32; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  x.fillStyle = '#181425'; x.fillRect(0, 0, 32, 32); x.drawImage(spr, 0, 0, spr.width, spr.height, 4, 5, spr.width * 2, spr.height * 2);
  PORTRAIT_IMG[id] = c;
}
function sigilPortrait(){
  if (PORTRAIT_IMG.stjarnvaktarna) return;
  const c = document.createElement('canvas'); c.width = 32; c.height = 32; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  x.fillStyle = '#181425'; x.fillRect(0, 0, 32, 32); x.drawImage(SIGIL, 0, 0, 11, 11, 5, 5, 22, 22);
  PORTRAIT_IMG.stjarnvaktarna = c;
}
const letterWaiting = () => V && !S.brev2 && S.natt && S.log.some(e => e.text);
function letterBlock(){
  const here = S.node === 'hem' && !boy.route;
  return `<div class="plot"><div><b>${esc(V.rubrik)}</b><span>${esc(V.text)}</span></div>${here ? `<button class="btn" type="button" data-brev="1">${esc(V.knapp)}</button>` : ''}</div>`;
}
function readLetter2(){
  if (!S.brev2){ S.brev2 = true; saveSoon(); renderLetters(); }
  // shown like the queen's letter: line by line in the dialog box under the map
  sigilPortrait();
  startDialog(V.stycken.map(t => ({ p: 'stjarnvaktarna', t })), () => [{ label: 'Tillbaka till kartan', alt: true, run: toNode }]);
}

/* ---------- brev och lappar på kartan ---------- */
// Letters and notes in berattelse.brev (2026-11-15), like the queen's wanted poster on the sign at Sjöviken, Stjärnväktarnas
// second letter and Gråskuggan's note from the beach (given by an adventure ending with brev). One with a plats
// waits there while its villkor hold (natt, stjarnor:N or a rumour condition) until he takes it up, and floats over the plate as
// an envelope meanwhile. Once taken (S.brevTagna) it can be read again among the letters. Its rumour (rykte) is heard when he has
// read it to the end. fran is who speaks it: a person, or a society with its own sign.
const BREV = berattelse.brev || {};
// villkor on a letter or a night adventure: natt, stjarnor:N, brev:<id> (a letter he has taken up; stjarnvaktarna is their
// first one) or a rumour condition
const letterTaken = k => k === 'stjarnvaktarna' ? !!S.brev2 : S.brevTagna.includes(k);
// inte:<villkor> holds as long as the condition does not (Fia writes only if Murkel cannot, 2026-12-23)
function villkorOk(b){ return (b.villkor || []).every(c => c.startsWith('inte:') ? !villkorOk({ villkor: [c.slice(5)] }) : c === 'natt' ? S.natt : c.startsWith('stjarnor:') ? gateOpen({ req: +c.slice(9) }) : c.startsWith('brev:') ? letterTaken(c.slice(5)) : condOk(c)); }
const mapLettersAt = id => Object.keys(BREV).filter(k => BREV[k].plats === id && !S.brevTagna.includes(k) && villkorOk(BREV[k]));
function mapLetterBlock(k){
  const b = BREV[k], here = S.node === b.plats && !boy.route;
  return `<div class="plot"><div><b>${esc(b.rubrik)}</b>${b.text ? `<span>${esc(b.text)}</span>` : ''}</div>${here ? `<button class="btn" type="button" data-mbrev="${k}">${esc(b.knapp)}</button>` : ''}</div>`;
}
function readMapLetter(k){
  const b = BREV[k]; if (!b) return;
  if (!S.brevTagna.includes(k)){ S.brevTagna.push(k); saveSoon(); renderLetters(); }
  // a paragraph is a string spoken by fran, or { p, t } with its own speaker: the notes between Gråskuggan and Stjärnväktarna
  // under the oak, where they write to each other (Peter 2026-12-15)
  const lines = b.stycken.map(s => typeof s === 'string' ? { p: b.fran, t: s } : { p: s.p ?? null, t: s.t });
  if (lines.some(l => l.p === 'stjarnvaktarna')) sigilPortrait();
  if (lines.some(l => l.p === 'fiskesallskapet')) emblemPortrait('fiskesallskapet', FISH_EMBLEM);
  startDialog(lines, () => { if (b.stig && revealPath(b.stig) && STIGAR[b.stig]) toast(STIGAR[b.stig].hittade); if (b.rykte) hearRumor(b.rykte); return [{ label: LEVEL ? 'Tillbaka' : 'Tillbaka till kartan', alt: true, run: toNode }]; });
}

/* ---------- tältet och nattfiskaren ---------- */
// The tent behind the campfire in Skogsgläntan is closed by day. At night the night fisherman buys fish from the fish book and
// finds from the pack, one of each kind (S.salt), so it is a collection to sell and no way to make endless stardust.
const FS = berattelse.fiskesallskapet;
function fishLetterBlock(){
  const here = S.node === FS.plats && !boy.route;
  return `<div class="plot"><div><b>${esc(FS.rubrik)}</b></div>${here ? `<button class="btn" type="button" data-fbrev="1">${esc(FS.knapp)}</button>` : ''}</div>`;
}
function readFishLetter(){
  if (!S.brevFiske){ S.brevFiske = true; saveSoon(); renderLetters(); renderFishBook(); }
  emblemPortrait('fiskesallskapet', FISH_EMBLEM);
  startDialog(FS.stycken.map(t => ({ p: 'fiskesallskapet', t })), () => [{ label: 'Tillbaka till kartan', alt: true, run: toNode }]);
}
// Fiskesällskapets medaljer (Peter 2026-11-15): when he has three of five kinds (as many of each as the fish book asks) a letter
// from the society lies on the step in Hemmet, day and night, with a bronze medal, at ten kinds one with a silver medal and at
// twenty the master fisher's medal in gold (fiskesallskapet.medaljer). They come one after the other, so with every fish he
// gets all three. The medal goes in the bag. It gives no stars and no stardust. S.medaljer is how many medal letters
// he has taken up, and they can be read again among the letters.
function medals(){ return (FS && FS.medaljer) || []; }
function kindsDone(){ return Object.keys(FISKE.fiskar).filter(id => (S.fiskbok[id] || 0) >= maxOf(id)).length; }
function medalWaiting(){ const m = medals()[S.medaljer || 0]; return m && kindsDone() >= m.sorter ? m : null; }
function medalLetterBlock(){
  const m = medalWaiting(), here = S.node === 'hem' && !boy.route;
  return `<div class="plot"><div><b>${esc(m.rubrik)}</b></div>${here ? `<button class="btn" type="button" data-medalj="1">${esc(m.knapp)}</button>` : ''}</div>`;
}
// fresh: taken up from the step, so the letter ends with the medal; read again among the letters it just ends
function readMedalLetter(i, fresh){
  const m = medals()[i]; if (!m) return;
  emblemPortrait('fiskesallskapet', FISH_EMBLEM);
  startDialog(m.stycken.map(t => ({ p: 'fiskesallskapet', t })), () => fresh
    ? [{ label: 'Ta medaljen', run: () => takeMedal(i) }]
    : [{ label: 'Tillbaka till kartan', alt: true, run: toNode }]);
}
function takeMedal(i){
  const m = medals()[i];
  if ((S.medaljer || 0) <= i){ S.medaljer = i + 1; if (!S.saker.includes(m.sak)) S.saker.push(m.sak); saveSoon(); renderPack(); renderLetters(); renderFishBook(); }
  if (window.Musik && Musik.jingel) Musik.jingel('fisk');
  itemModal(m.sak, toNode);
}
function tentBlock(){
  const H = berattelse.handel, here = S.node === H.plats && !boy.route;
  if (!S.natt) return `<div class="plot"><div><b>${esc(H.rubrikDag)}</b><span>${esc(H.stangt)}</span></div></div>`;
  return `<div class="plot"><div><b>${esc(H.rubrikNatt)}</b></div>${here ? `<button class="btn" type="button" data-handel="1">${esc(H.knapp)}</button>` : ''}</div>`;
}
function startTrade(seen){
  const H = berattelse.handel;
  const wares = Object.entries(H.saljer || {}).filter(([id]) => !S.saker.includes(id)), packs = Object.entries(H.agn || {});
  // he only sells, he buys nothing (Peter 2026-10-20; no stardust is ever given in the game, 2026-10-24). When he first greets he says one of several things (prat), one of them
  // about the strange fish since the ship came (Peter 2026-10-22)
  const talk = [H.hej, ...(H.prat || [])], V = H.visar, hidden = V && !S.hittat.includes(V.plats);
  const hello = !wares.length && !packs.length ? H.inget : seen ? H.hej : talk[Math.floor(Math.random() * talk.length)];
  // while his own place (Udden) is hidden he tells about it: three kinds of fish, or his lost hat. The first time it goes to the
  // rumours, after that he only reminds (Peter 2026-10-22)
  const told = hidden && V.rykten.every(k => S.rykten.includes(k));
  // something he tells once, the first time he talks after a thing is bought (efterKop): where the reed for the flute is from
  const after = !seen && (hidden ? told : true) ? (H.efterKop || []).find(e => S.saker.includes(e.sak) && !S.rykten.includes(e.rykte)) : null;
  const lines = seen ? [{ p: H.person, t: hello }] : hidden && !told ? V.stalle.map(t => ({ p: H.person, t })) : after ? [{ p: H.person, t: after.t }] : hidden ? [{ p: H.person, t: V.paminn }] : [{ p: H.person, t: hello }];
  startDialog(lines, () => (hearMany([...(hidden ? V.rykten : (H.rykten || [])), ...(after ? [after.rykte] : [])]), [
    ...(hidden ? [{ label: esc(V.knappFisk), run: showFishBook }] : []),
    ...(hidden && S.saker.includes(V.hatt) ? [{ label: esc(V.knappHatt), run: () => showPlace(V.hattTack) }] : []),
    ...(wares.length || packs.length ? [{ rubrik: 'Köp' }] : []),
    ...wares.map(([id, n]) => buyChoice(id, n, 0, () => buyFrom(id, n))),
    ...packs.map(([id, o]) => buyChoice(id, o.pris, o.antal, () => buyPack(id, o, H.person, H.kopt[id], () => startTrade(true)))),
    { label: 'Tillbaka till kartan', alt: true, run: toNode },
  ]), seen);
}
function buyFrom(id, n){
  if (S.saker.includes(id)) return;
  if (S.coins < n){ toast(berattelse.dialog.ingaStoft.replace('{n}', n - S.coins)); return; }
  spend(n); updateHud('coins'); S.saker.push(id); renderPack(); saveSoon();
  sparkle(boy.x + 8, boy.y + 2, 18);
  toast(`Du köpte ${nameIn(id)}!`);
  const K = berattelse.handel.kopt;
  startDialog([{ p: berattelse.handel.person, t: typeof K === 'string' ? K : K[id] }], () => [
    { label: 'Något mer', run: () => startTrade(true) },
    { label: 'Tillbaka till kartan', alt: true, run: toNode },
  ]);
}

/* ---------- Nisse på bryggan ---------- */
// Nisse in Fiskeläget mends nets on the jetty by day. He sells a spade and clothes, and he buys what lies under Skatter and Skrot
// in the bag for the stardust he catches in his nets at night (Peter 2026-12-01 and 2026-12-03), never a find that still leads to
// something. A sold thing is gone but counts as found (S.salt), so it never comes back and cannot be sold twice. What he has paid
// is kept in S.intjant, since the stardust is otherwise counted from the scrolls.
const NISSE = berattelse.nisse;
const nisseKop = () => S.saker.filter(id => SAKER[id] && SAKER[id].typ === 'fynd' && ['skatt', 'skrot'].includes(katOf(id)));
const nisseVaror = () => Object.entries(NISSE.saljer).filter(([id]) => !S.saker.includes(id));
function nisseBlock(){
  const here = S.node === NISSE.plats && !boy.route;
  if (S.natt) return `<div class="plot"><div><b>${esc(NISSE.rubrikNatt)}</b><span>${esc(NISSE.stangt)}</span></div></div>`;
  return `<div class="plot"><div><b>${esc(NISSE.rubrik)}</b></div>${here ? `<button class="btn" type="button" data-nisse="1">${esc(NISSE.knapp)}</button>` : ''}</div>`;
}
function startNisse(seen, line){
  const wares = nisseVaror(), sell = nisseKop();
  const finds = S.saker.some(id => SAKER[id] && SAKER[id].typ === 'fynd' && katOf(id) === 'fynd');
  const met = (S.intjant || 0) > 0 || Object.keys(NISSE.saljer).some(id => S.saker.includes(id));
  const hello = line || (!wares.length && !sell.length ? NISSE.inget : met ? NISSE.hejIgen : NISSE.hej);
  startDialog([{ p: NISSE.person, t: hello }], () => [
    ...(wares.length ? [{ rubrik: 'Köp' }] : []),
    ...wares.map(([id, n]) => buyChoice(id, n, 0, () => nisseBuy(id, n))),
    ...(sell.length || finds ? [{ rubrik: 'Sälj' }] : []),
    ...sell.map(id => ({ label: wareLabel(id, price(SAKER[id].varde), 0, `Nisse ger ${SAKER[id].varde} stjärnstoft.`), cls: 'vara-btn', run: () => nisseOffer(id) })),
    ...(finds ? [{ label: esc(NISSE.visaFynd), run: () => startNisse(true, NISSE.behall) }] : []),
    { label: 'Tillbaka till kartan', alt: true, run: toNode },
  ], seen);
}
function nisseOffer(id){
  const n = SAKER[id].varde;
  startDialog([{ p: NISSE.person, t: NISSE.bud.replace('{namn}', SAKER[id].bestamd || SAKER[id].namn).replace('{n}', n) }], () => [
    { label: `Sälj ${price(n)}`, run: () => nisseSell(id) },
    { label: esc(NISSE.behallKnapp), alt: true, run: () => startNisse(true) },
  ]);
}
function nisseSell(id){
  if (!nisseKop().includes(id)) return startNisse(true);
  const n = SAKER[id].varde;
  S.saker = S.saker.filter(x => x !== id); S.salt['fynd:' + id] = n;
  S.intjant = (S.intjant || 0) + n; S.coins += n;
  updateHud('coins'); renderPack(); renderRumors(); saveSoon();
  sparkle(boy.x + 8, boy.y + 2, 18, '#2ce8f5');
  toast(`Du sålde ${nameIn(id)} för ${n} stjärnstoft.`);
  startNisse(true, NISSE.tack);
}
function nisseBuy(id, n){
  if (S.saker.includes(id)) return;
  if (S.coins < n){ toast(berattelse.dialog.ingaStoft.replace('{n}', n - S.coins)); return; }
  spend(n); updateHud('coins'); S.saker.push(id); renderPack(); saveSoon();
  sparkle(boy.x + 8, boy.y + 2, 18);
  toast(`Du köpte ${nameIn(id)}!`);
  startNisse(true, NISSE.kopt[id]);
}
/* ---------- Alva i Väktarlägret ---------- */
// One of Stjärnväktarna camps by the rapids once their third letter has shown the path (Peter 2026-12-12). She has the parts of
// the crystal suit he does not have yet (the prizes of Stjärnbrunnen, brunn.pris in banor.json) and sells each for stardust, or
// swaps it for the find with star power that belongs to it. A find she has taken is gone for good (S.salt), like one sold to Nisse,
// so fishing does not give it back. She is there day and night. S.alva: he has talked to her.
const ALVA = berattelse.alva;
// The gold suit (the gold room in Guldgrottan, 2026-12-13) she has once its star has risen, and the first time after that she says
// so (alva.hejGuld, S.alvaGuld).
const DRAKT = () => Object.values(BANOR).filter(d => d.brunn && d.brunn.pris && brunnStat(d)).flatMap(d => Object.entries(d.brunn.pris));   // [find, part]
const alvaVaror = () => DRAKT().filter(([, del]) => SAKER[del] && !S.saker.includes(del));
const alvaGnista = del => glansOf(Object.values(BANOR).find(d => d.brunn && d.brunn.pris && Object.values(d.brunn.pris).includes(del))).gnista;
// each later suit: its star room, the field that remembers she has told him, and her lines (the pearl suit 2026-12-15)
const ALVA_NYA = [{ stat: 'guldbrunnen', flagga: 'alvaGuld', hej: 'hejGuld' }, { stat: 'parlbrunnen', flagga: 'alvaParla', hej: 'hejParla' }];
const alvaNya = () => ALVA_NYA.filter(n => !!S[n.stat] && !S[n.flagga] && !!ALVA[n.hej]);
// when she has nothing left: one suit, crystal and gold, crystal and pearl, or all three
const alvaInget = () => (S.guldbrunnen && S.parlbrunnen && ALVA.ingetTre) || (S.parlbrunnen && ALVA.ingetParla) || (S.guldbrunnen && ALVA.ingetAlla) || ALVA.inget;
function alvaBlock(){
  const here = S.node === ALVA.plats && !boy.route;
  return `<div class="plot"><div><b>${esc(ALVA.rubrik)}</b></div>${here ? `<button class="btn" type="button" data-alva="1">${esc(ALVA.knapp)}</button>` : ''}</div>`;
}
function startAlva(seen, line){
  // a part whose find he has is only swapped, so he never pays stardust for it by mistake
  const first = !S.alva, wares = alvaVaror(), swaps = wares.filter(([f]) => S.saker.includes(f)), buys = wares.filter(([f]) => !S.saker.includes(f));
  if (first){ S.alva = true; saveSoon(); }
  // a new suit the first time after its star (also on the very first visit, if he lit that star before he met her)
  const nya = line ? [] : alvaNya();
  if (nya.length){ for (const n of nya) S[n.flagga] = true; saveSoon(); }
  const lines = line ? [line] : [...(first ? ALVA.hej : []), ...nya.flatMap(n => ALVA[n.hej]), ...(first || nya.length ? [] : [wares.length ? ALVA.hejIgen : alvaInget()])];
  startDialog(lines.map(t => ({ p: ALVA.person, t })), () => { renderRumors(); return [
    ...(buys.length ? [{ rubrik: 'Köp' }] : []),
    ...buys.map(([, del]) => buyChoice(del, ALVA.pris, 0, () => alvaBuy(del))),
    ...(swaps.length ? [{ rubrik: 'Byt' }] : []),
    ...swaps.map(([f, del]) => swapChoice(del, f, 0, () => alvaSwap(del, f))),
    { label: 'Tillbaka till kartan', alt: true, run: toNode },
  ]; }, seen);
}
function alvaBuy(del){
  if (S.saker.includes(del)) return startAlva(true);
  if (S.coins < ALVA.pris){ toast(berattelse.dialog.ingaStoft.replace('{n}', ALVA.pris - S.coins)); return; }
  spend(ALVA.pris); updateHud('coins'); S.saker.push(del); renderPack(); saveSoon();
  sparkle(boy.x + 8, boy.y + 2, 18, alvaGnista(del));
  startAlva(true, ALVA.tack); itemModal(del);
}
function alvaSwap(del, f){
  if (S.saker.includes(del) || !S.saker.includes(f)) return startAlva(true);
  S.saker = S.saker.filter(x => x !== f); S.salt['fynd:' + f] = true; S.saker.push(del); renderPack(); saveSoon();
  sparkle(boy.x + 8, boy.y + 2, 18, alvaGnista(del));
  startAlva(true, ALVA.tackByt); itemModal(del);
}
// The kinds he has caught that are fish (a frog or a crayfish is no fish, fiske.fiskar ingenFisk)
const fishKinds = () => Object.keys(S.fiskbok).filter(id => FISKE.fiskar[id] && !FISKE.fiskar[id].ingenFisk);
function showFishBook(){
  const H = berattelse.handel, V = H.visar, n = fishKinds().length;
  if (n >= V.antal) return showPlace(V.nog);
  startDialog([{ p: H.person, t: V.farre[n] }], () => [{ label: 'Något mer', run: () => startTrade(true) }, { label: 'Tillbaka till kartan', alt: true, run: toNode }]);
}
// The night fisherman shows his own place: the path from the tent to Udden comes out on the map. He keeps no hat.
function showPlace(text){
  const H = berattelse.handel, id = H.visar.plats;
  if (!S.hittat.includes(id)){ S.hittat.push(id); buildTerrain(); sparkle(NODES[id].x*TS + 8, NODES[id].y*TS + 8, 26); saveSoon(); renderRumors(); }
  toast(`En ny plats syns på kartan: ${NODES[id].name}.`);
  startDialog([{ p: H.person, t: text }], () => [{ label: 'Något mer', run: () => startTrade(true) }, { label: 'Tillbaka till kartan', alt: true, run: toNode }]);
}
// A pack of bait can be bought again and again (handel agn, vira agn)
const addBait = (id, n) => { S.agnLager[id] = (S.agnLager[id] || 0) + n; renderPack(); saveSoon(); };
function buyPack(id, o, who, line, back){
  if (S.coins < o.pris){ toast(berattelse.dialog.ingaStoft.replace('{n}', o.pris - S.coins)); return; }
  spend(o.pris); updateHud('coins'); addBait(id, o.antal);
  sparkle(boy.x + 8, boy.y + 2, 18);
  toast(`${SAKER[id].namn}, ${o.antal} st, lades i väskan.`);
  startDialog([{ p: who, t: line }], () => [{ label: 'Något mer', run: back }, { label: 'Tillbaka till kartan', alt: true, run: toNode }]);
}
// After her adventure Vira sits by her fire in Höstskogen every night and rolls moon bait (berattelse vira): for stardust, or
// for the dried moonwort she once gave him
const VIRA = berattelse.vira;
const viraHere = () => VIRA && S.natt && S.stopp[VIRA.efter];
function viraBlock(){
  const here = S.node === VIRA.plats && !boy.route;
  return `<div class="plot"><div><b>${esc(VIRA.rubrik)}</b></div>${here ? `<button class="btn" type="button" data-vira="1">${esc(VIRA.knapp)}</button>` : ''}</div>`;
}
function startVira(seen){
  const back = () => startVira(true);
  startDialog([{ p: VIRA.person, t: VIRA.hej }], () => [
    { rubrik: 'Köp' },
    ...Object.entries(VIRA.agn).map(([id, o]) => buyChoice(id, o.pris, o.antal, () => buyPack(id, o, VIRA.person, VIRA.tack, back))),
    ...Object.entries(VIRA.agn).flatMap(([id, o]) => [
      ...(o.byt && S.saker.includes(o.byt) ? [{ rubrik: 'Byt' }, swapChoice(id, o.byt, o.antal, () => {
        S.saker = S.saker.filter(x => x !== o.byt); addBait(id, o.antal);
        startDialog([{ p: VIRA.person, t: VIRA.tackByt }], () => [{ label: 'Något mer', run: back }, { label: 'Tillbaka till kartan', alt: true, run: toNode }]);
        itemModal(id, null, `${o.antal} st lades i väskan.`);
      })] : []),
    ]),
    { label: 'Tillbaka till kartan', alt: true, run: toNode },
  ], seen);
}
// The neighbour in Hemmet (Bosse or Mira, whoever built there) cannot sleep since the night the stars fell, when the ground
// shook and the pond came up on Ängen. At night he or she stands by the pond and gives him a nightcap (berattelse granne,
// Peter 2026-10-22). Later the neighbour only looks at the pond, where something glows now and then (the star crucian). Once the
// star crucian is caught, the neighbour says that something still glimmers on the bottom, and he hears a rumour about it (the
// star shard, rykte:botten, Peter 2026-11-20). When the shard is up it has stopped glimmering.
const GRANNE = berattelse.granne;
const neighbour = () => { if (!GRANNE || !S.natt || !S.built[GRANNE.tomt] || pondHidden(GRANNE.plats)) return null; const p = PLOTS.find(q => q.id === GRANNE.tomt), v = p && valOf(p); return v && GRANNE.val[v.id] ? { ...GRANNE.val[v.id], person: v.person, namn: PERS[v.person].namn } : null; };
function neighbourBlock(){
  const n = neighbour(), here = S.node === GRANNE.plats && !boy.route;
  return `<div class="plot"><div><b>${esc(GRANNE.rubrik.replace('{namn}', n.namn))}</b></div>${here ? `<button class="btn" type="button" data-granne="1">${esc(GRANNE.knapp.replace('{namn}', n.namn))}</button>` : ''}</div>`;
}
function talkNeighbour(){
  const n = neighbour(); if (!n) return;
  if (S.saker.includes(GRANNE.ger)){
    const rudan = S.fiskbok[GRANNE.fisk] !== undefined, kvar = DAMM && DAMM.fynd && !fyndUppe(DAMM.fynd);
    const t = !rudan ? n.igen : kvar ? n.glimmar : n.borta;
    return startDialog([{ p: n.person, t }], () => { if (rudan && kvar) hearRumor(GRANNE.rykte); return [{ label: 'Tillbaka till kartan', alt: true, run: toNode }]; });
  }
  startDialog([{ p: n.person, t: n.hej }, { p: n.person, t: n.ger }], () => {
    if (!S.saker.includes(GRANNE.ger)){ S.saker.push(GRANNE.ger); renderPack(); saveSoon(); itemModal(GRANNE.ger); }
    return [{ label: 'Tillbaka till kartan', alt: true, run: toNode }];
  });
}

// Kalle at the sawmill in Höstskogen fits a new shaft on the rusty pickaxe head from the mine's lake, and it becomes a pickaxe
// that breaks the blue crystals in Gruvgången (berattelse skaft, Peter 2026-11-30). Only Kalle: the pickaxe is a bonus, so with
// the orchard there instead there is none (skaft.val has one text per build choice that makes it). Only by day, and only while
// he carries the head. The head is then gone and counts as found (S.salt), so it never bites again.
const SKAFT = berattelse.skaft;
const shaftMaker = () => {
  if (!SKAFT || S.natt || !S.built[SKAFT.tomt] || !S.saker.includes(SKAFT.har) || S.saker.includes(SKAFT.ger)) return null;
  const p = PLOTS.find(q => q.id === SKAFT.tomt), v = p && valOf(p);
  return v && SKAFT.val[v.id] ? { ...SKAFT.val[v.id], person: v.person, namn: PERS[v.person].namn, plats: p.node } : null;
};
function shaftBlock(){
  const n = shaftMaker(), here = S.node === n.plats && !boy.route;
  return `<div class="plot"><div><b>${esc(n.rubrik)}</b></div>${here ? `<button class="btn" type="button" data-skaft="1">${esc(SKAFT.knapp.replace('{namn}', n.namn))}</button>` : ''}</div>`;
}
function fitShaft(){
  const n = shaftMaker(); if (!n) return;
  startDialog(n.rader.map(r => ({ p: r.p, t: r.t })), () => {
    if (S.saker.includes(SKAFT.har) && !S.saker.includes(SKAFT.ger)){
      S.saker = S.saker.filter(x => x !== SKAFT.har); S.salt['fynd:' + SKAFT.har] = true;
      S.saker.push(SKAFT.ger); renderPack(); saveSoon(); itemModal(SKAFT.ger);
    }
    return [{ label: 'Tillbaka till kartan', alt: true, run: toNode }];
  });
}

/* ---------- panel ---------- */
const panel = $('#panel');
function esc(s){ return String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c])); }
function iconURL(c, s){ const k = document.createElement('canvas'); k.width = c.width*s; k.height = c.height*s; const x = k.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, k.width, k.height); return k.toDataURL(); }
let SHARD_URL = '', SHARD_BIG = '', FISH_BIG = '', STAR_URL = '', DUST_URL = '', LOCK_URL = '', RUNE_URL = '', SCROLL_URL = '', TICKET_URL = '', RUNE_BIG = '', SCROLL_BIG = '', TICKET_BIG = '';
function plotPreview(p){
  const c = document.createElement('canvas'); c.width = 48; c.height = 48; c.className = 'pix';
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) tile(x, 0, dx*16, dy*16);
  // a plot on a roof (tak, the tower at Tornet): the empty rows at the top are skipped and the building under it fills the picture
  const rows = plotTiles(p); let skip = 0;
  if (p.tak) while (skip < 2 && rows[skip].every(i => !filled(i))) skip++;
  for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++){
    const r = dy + skip, i = r < 3 ? rows[r][dx] : OBJ.find(o => o.x === p.x + dx && o.y === p.y + r)?.i;
    if (i !== undefined && filled(i)) tile(x, i, dx*16, dy*16);
  }
  return c;
}
function renderPanel(view){
  current = view;
  clearInterval(typeTimer); clearInterval(blinkTimer); skipTyping = null;
  let h = '';
  if (view.type === 'walk'){
    h = `<span class="tag">På väg</span><h2>Till ${esc(NODES[view.id].name)}</h2><p>Pojken går längs stigen.</p>`;
  } else if (view.type === 'node'){
    const n = NODES[view.id];
    // No road buttons (Peter 2026-10-18): he walks by tapping the dots on the map, or with the arrow keys
    // a place can have its own text for the night (berattelse.json platser natt)
    // and another text once something has happened there (nar, the last one whose villkor hold: the painted pipe, the circling stars)
    const later = [...((berattelse.platser[n.id] || {}).nar || [])].reverse().find(villkorOk);
    const ptext = later ? (S.natt && later.natt || later.text) : pondHidden(n.id) ? (S.natt ? DAMM.torrNatt : DAMM.torrText) : S.natt && berattelse.platser[n.id] && berattelse.platser[n.id].natt || (S.ekenOppen && n.id === MELODI.vind && berattelse.platser[n.id].textOppen) || n.text;
    if (!boy.route) setTimeout(() => hearRumor(`plats:${n.id}:${S.natt ? 'natt' : 'dag'}`), 600);
    h = `<span class="tag">Du är här</span><h2>${esc(n.name)}</h2><p>${esc(ptext)}</p><div class="panel-body">`;
    // Everything the place offers comes from PLACE_PARTS (the same list that colours the plate). At night everything is closed
    // except what is open at night (Peter 2026-10-20).
    const before = h.length;
    for (const part of PLACE_PARTS) if (part.on(n.id)) h += part.block(n.id);
    if (S.natt && h.length === before) h += `<p class="sub" style="text-transform:none;letter-spacing:0">Det är natt. Här sover alla.</p>`;
    h += `</div>`;
  } else if (view.type === 'bana'){
    // In a level: what is around him (levelSpot), a way back out, and how to walk
    const L = LEVEL, d = L.def, T = d.texter, Z = L.zon, sp = L.spot || levelSpot();
    const advs = Object.keys(d.aventyr || {}).filter(ch => sp.includes(ch)), done = ch => lvAdvDone(L.id, ch), lit = brunnStat(d);
    const text = sp.includes('!') ? T.ljusAv : advs.length ? T[advs[0] + (done(advs[0]) ? 'Klar' : '')] : sp.includes('*') ? (lit ? (brunnPrisWaits(d) && !BRUNN_SCENE ? d.brunn.textPris : d.brunn.textEfter) : d.brunn.text) : sp.includes('^') ? T.port : sp.includes('~') ? T.vatten : sp.includes('E') ? T.E : sp.includes('X') ? T.X : Z ? (lit && Z.textKlar) || Z.text : d.text;
    h = `<span class="tag">${Z ? esc(d.namn) : 'Du är här'}</span><h2>${esc(Z ? Z.namn : d.namn)}</h2><p>${esc(text)}</p><div class="panel-body">`;
    for (const ch of advs) if (S.stopp[`bana:${L.id}:${ch}`] || !done(ch)) h += stopBlock(`bana:${L.id}:${ch}`);
    if (sp.includes('*') && !sp.includes('!')) h += `<div class="plot"><div><b>${esc(d.brunn.rubrik)}</b></div>${BRUNN_SCENE || lit ? '' : `<button class="btn" type="button" data-brunn="1">${esc(d.brunn.knapp)}</button>`}</div>`;
    if (sp.includes('~') && d.fiske) h += fishBlock(d.fiske);
    if (sp.includes('@') && !sp.includes('!')) h += levelLetters().map(k => `<div class="plot"><div><b>${esc(BREV[k].rubrik)}</b></div><button class="btn" type="button" data-mbrev="${k}">${esc(BREV[k].knapp)}</button></div>`).join('');
    if (sp.includes('H') && !sp.includes('!')) h += hackBlocks(T);
    if (sp.includes('^') && !sp.includes('!') && hasPick()) h += `<div><button class="btn" type="button" data-hackarosa="1">${esc(T.rosaKnapp)}</button></div>`;
    // the stairs beside him that lead on, and on the upper floors the way down instead of the way out
    const onward = Object.keys(d.trappor || {}).filter(ch => sp.includes(ch) && ch !== (Z && Z.ner));
    if (!sp.includes('!')) h += onward.map(ch => `<div><button class="btn" type="button" data-trappa="${ch}">${esc(T.upp)}</button></div>`).join('');
    h += `<div class="roads"><button class="btn alt" type="button" data-banaut="1">${esc(Z && Z.ner ? T.ner : T.tillbaka)}</button></div><p class="sub" style="text-transform:none;letter-spacing:0">${esc(T.styr)}</p></div>`;
  } else if (view.type === 'gate'){
    const g = view.gate, e = g.edge, open = gateOpen(g);
    const names = `${NODES[e.a].name} och ${NODES[e.b].name}`;
    const pct = Math.min(100, Math.round(S.stars / g.req * 100));
    const left = g.req - S.stars;
    h = `<span class="tag">${open ? 'Öppen port' : 'Stängd port'}</span><h2>Stjärnporten</h2><p>Porten mellan ${esc(names)} öppnas vid ${g.req} stjärnor.</p>
      <div class="panel-body"><div class="meter"><div class="bar"><i style="width:calc(${pct}% - 4px)"></i></div><span>${Math.min(S.stars, g.req)} av ${g.req} stjärnor${open ? '. Porten är öppen.' : `. ${left === 1 ? 'En stjärna' : left + ' stjärnor'} kvar.`}</span></div>
      <div class="roads"><button class="btn alt" type="button" data-back="1">Tillbaka till ${esc(NODES[S.node].name)}</button></div></div>`;
  } else if (view.type === 'plot'){
    const p = view.plot, n = NODES[p.node];
    h = `<span class="tag">Tomt i ${esc(n.name)}</span><h2>${esc(p.name)}</h2><p>${S.built[p.id] ? 'Det här har du byggt. Det står kvar på kartan för alltid.' : `Kostar ${p.cost} stjärnstoft. Stjärnstoft får du för rätta svar på matteblad.`}</p><div class="panel-body">${plotBlock(p)}<div class="roads"><button class="btn alt" type="button" data-back="1">Tillbaka</button></div></div>`;
  } else if (view.type === 'dialog'){
    const L = dlg.lines[dlg.i], who = L.p ? (PERS[L.p] || OTHER_WHO[L.p]) : null;
    h = `<div class="dlg">${who && !who.utanBild ? '<canvas class="portrait pix" width="32" height="32" aria-hidden="true"></canvas>' : ''}<div class="dlg-body"><div class="who">${who ? `<b>${esc(who.namn)}</b> <span>${esc(who.yrke)}</span>` : '<span class="tag">Berättare</span>'}</div><p class="say" aria-live="polite"></p><div class="dlg-btns" hidden></div></div></div>`;
  }
  panel.innerHTML = h;
  if (view.type === 'dialog') startTyping();
  panel.querySelectorAll('.plot[data-plot]:not([data-noicon])').forEach(el => { const p = PLOTS.find(q => q.id === el.dataset.plot); el.prepend(plotPreview(p)); });
}
function plotBlock(p){
  if (p.prebuilt) return `<div class="plot" data-plot="${p.id}"><div><b>${esc(p.name)}</b><span>Byggd.</span></div></div>`;
  const b = BYGG[p.bygg], v = valOf(p), here = S.node === p.node && !boy.route;
  if (v){
    const label = !S.handlat[p.id] ? `Ta emot gåva från ${esc(PERS[v.person].namn)}` : v.byte ? `Prata med ${esc(PERS[v.person].namn)}` : '';
    const shop = here && label ? `<button class="btn" type="button" data-shop="${p.id}">${label}</button>` : '';
    return `<div class="plot" data-plot="${p.id}"><div><b>${esc(v.namn)}</b><span>Byggd av ${esc(PERS[v.person].namn)}.</span></div>${shop}</div>`;
  }
  const names = b.val.map(x => esc(PERS[x.person].namn)).join(' och ');
  const label = b.aventyr && S.steg[p.id] ? 'Gå vidare' : (b.knapp || 'Prata med dem');
  const btn = here ? `<button class="btn" type="button" data-talk="${p.id}">${esc(label)}</button>` : `<button class="btn alt" type="button" data-goplot="${p.id}">Gå dit</button>`;
  // An adventure only says what is going on, no picture and no price (Peter 2026-10-18). A dispute shows both.
  if (b.aventyr) return `<div class="plot" data-plot="${p.id}" data-noicon><div><b>${esc(b.rubrik)}</b></div>${btn}</div>`;
  return `<div class="plot" data-plot="${p.id}"><div><b>${names} vill bygga här</b><span>${b.val.every(x => x.kostnad === b.val[0].kostnad) ? b.val[0].kostnad + ' stjärnstoft att bygga' : 'från ' + p.cost + ' stjärnstoft att bygga'}</span></div>${btn}</div>`;
}
let current = null;
const showNode = () => renderPanel(LEVEL ? { type: 'bana' } : { type: 'node', id: S.node });
const showGate = g => renderPanel({ type: 'gate', gate: g });
const showPlot = p => renderPanel({ type: 'plot', plot: p });
panel.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.go || b.dataset.gate || b.dataset.goplot) showMap();
  if (b.dataset.go) walkTo(b.dataset.go);
  else if (b.dataset.gate){ const g = GATES[+b.dataset.gate]; showGate(g); focusGate(g); }
  else if (b.dataset.back){ stopFishing(); cam.focus = null; cam.follow = true; showNode(); }
  else if (b.dataset.goplot){ const p = PLOTS.find(q => q.id === b.dataset.goplot); goPlot(p); }
  else if (b.dataset.talk) startBuild(PLOTS.find(q => q.id === b.dataset.talk));
  else if (b.dataset.shop) startShop(PLOTS.find(q => q.id === b.dataset.shop));
  else if (b.dataset.slott) startCount();
  else if (b.dataset.kista) openChest();
  else if (b.dataset.fiska) startFishing(b.dataset.fiska);
  else if (b.dataset.sov) sleep();
  else if (b.dataset.vakt) talkGuard();
  else if (b.dataset.vaktnatt){ const [lid, side] = b.dataset.vaktnatt.split(':'); sneakGuard(lid, side); }
  else if (b.dataset.bana){ const [lid, side] = b.dataset.bana.split(':'); enterLevel(lid, side); showMap(); }   // on a phone the map is above the panel
  else if (b.dataset.banaut && LEVEL) levelWalkTo(...LEVEL.pos[LEVEL.zon && LEVEL.zon.ner ? LEVEL.zon.ner : LEVEL.door]);
  else if (b.dataset.trappa && LEVEL) levelWalkTo(...LEVEL.pos[b.dataset.trappa]);
  else if (b.dataset.farg) takePaint();
  else if (b.dataset.rormala) openPaint();
  else if (b.dataset.rorin) pipeTravel();
  else if (b.dataset.brunn && LEVEL && !BRUNN_SCENE) brunnChoose();
  else if (b.dataset.brev) readLetter2();
  else if (b.dataset.fbrev) readFishLetter();
  else if (b.dataset.medalj) readMedalLetter(S.medaljer || 0, true);
  else if (b.dataset.mbrev) readMapLetter(b.dataset.mbrev);
  else if (b.dataset.handel) startTrade();
  else if (b.dataset.nisse) startNisse();
  else if (b.dataset.alva) startAlva();
  else if (b.dataset.visa) giveString();
  else if (b.dataset.vira) startVira();
  else if (b.dataset.granne) talkNeighbour();
  else if (b.dataset.skaft) fitShaft();
  else if (b.dataset.hacka && LEVEL) hackCrystal(b.dataset.hacka);
  else if (b.dataset.hackarosa && LEVEL) hackPink();
  else if (b.dataset.lan) talkFisher(b.dataset.lan);
  else if (b.dataset.locka) lure(b.dataset.locka);
  else if (b.dataset.ejhar) toast(FISKE.texter.ingenFlugfiske);   // the fly rod, greyed out in the pond and the cave
  else if (b.dataset.redskap !== undefined){ fishing.redskap = b.dataset.redskap; renderFishing(); }
  else if (b.dataset.agn !== undefined){ const id = b.dataset.agn; fishing.agn = fishing.agn === id && SAKER[id].typ === 'lock' ? '' : id; renderFishing(); }
  else if (b.dataset.kasta) cast();
  else if (b.dataset.dra) pull();
  else if (b.dataset.veva) veva();
  else if (b.dataset.igen){ fishing.phase = 'val'; renderFishing(); }
  else if (b.dataset.stopp) startStop(b.dataset.stopp);
  else if (b.dataset.dlgnext !== undefined){ dlg.i++; renderPanel({ type: 'dialog' }); }
  else if (b.dataset.dlgchoice !== undefined){ dlg.choices[+b.dataset.dlgchoice].run(); }
});
function goPlot(p){
  if (S.node === p.node && !boy.route){ showPlot(p); return; }
  const hops = findRoute(S.node, p.node, false);
  if (!hops){ walkTo(p.node); return; }
  pendingPlot = p.id; walkTo(p.node);
}
/* ---------- samtal, byggval och butiker ---------- */
const PERS = berattelse.personer, BYGG = berattelse.bygg, SAKER = berattelse.saker;
const valOf = p => { const id = S.valda[p.id]; return id ? BYGG[p.bygg].val.find(v => v.id === id) : null; };
// What is drawn on the map. In debug mode every plot is built with the first or the second alternative.
const shownVal = p => DEBUG.mode === 3 ? null : DEBUG.mode ? BYGG[p.bygg].val[DEBUG.mode - 1] : valOf(p);
const builtShown = p => !!p.prebuilt || (DEBUG.mode ? DEBUG.mode < 3 : !!S.built[p.id]);
const emptyTiles = p => (p.tom ? ITEMS[p.tom] : EMPTY_PLOT);
function plotTiles(p){ if (p.prebuilt) return ITEMS[p.item]; const v = shownVal(p); return v ? ITEMS[v.byggnad] : emptyTiles(p); }
let dlg = null, typeTimer = 0, blinkTimer = 0, skipTyping = null;

// Ready-made portraits and the real events arrive encrypted in the page (#lasData) and open with the password. Until then, and for anyone
// without a picture, the drawn pixel portraits from portratt.json are used. The ready-made ones do not blink.
const PORTRAIT_IMG = {};
function loadPortraitImages(){
  const el = document.getElementById('lasData');
  if (!el || !el.classList.contains('unlocked') || el.dataset.read) return;
  let locked = {};
  try { locked = JSON.parse(el.textContent); } catch (e) { return; }
  el.dataset.read = '1';
  if (locked.handelser) applyReal(locked.handelser);
  // the news (runes and scrolls he has not read) wait for the saved game, which knows what he has read (S.lasta). Before, they
  // were told before it had loaded, so a new device, or looking mode that remembers nothing, showed them again (Peter 2026-10-23)
  loadSave().finally(tellNews);
  for (const [id, url] of Object.entries(locked.portratt ?? {})){
    if (PORTRAIT_IMG[id]) continue;
    const im = new Image();
    im.onload = () => { PORTRAIT_IMG[id] = im; const cv = panel.querySelector('.portrait'); if (cv && dlg && dlg.lines[dlg.i].p === id){ clearInterval(blinkTimer); drawPortrait(cv, id, false); } };
    im.src = url;
  }
}
document.addEventListener('las:unlocked', loadPortraitImages);
function drawPortrait(cv, id, blink){
  const img = PORTRAIT_IMG[id];
  if (img){
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;   // an image, or a canvas (the sign)
    if (cv.width !== w){ cv.width = w; cv.height = h; }
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, cv.width, cv.height); x.drawImage(img, 0, 0);
    return;
  }
  if (cv.width !== 32){ cv.width = 32; cv.height = 32; }
  const d = PORTRAITS[id], x = cv.getContext('2d');
  const rows = blink ? d.rader.map(r => [...r].map(c => d.ogon.includes(c) ? 's' : c).join('')) : d.rader;
  x.clearRect(0, 0, 32, 32); x.drawImage(sprite(rows, d.farger), 0, 0);
}
// A dialog is a list of lines, one per person (p = null is the narrator). When the last line has been read,
// end() gives the choices to show. seen = true shows the lines at once (used when the screen is redrawn).
function startDialog(lines, end, seen){
  dlg = { lines, end, i: 0, choices: [], seen: new Set(seen ? lines.map((_, k) => k) : []) };
  renderPanel({ type: 'dialog' });
}
function dialogButtons(){
  if (dlg.i < dlg.lines.length - 1) return '<button class="btn" type="button" data-dlgnext="1">Fortsätt</button>';
  dlg.choices = dlg.end();
  hearMany(dlg.lines.flatMap(l => (berattelse.personRykten || {})[l.p] || []));   // what this person tells goes to the rumours
  // a choice can also be a small heading over the buttons that follow (rubrik), like "Köp" in a shop
  return dlg.choices.map((c, i) => c.rubrik ? `<p class="sub dlg-rubrik">${esc(c.rubrik)}</p>` : `<button class="btn${c.alt ? ' alt' : ''}${c.poor ? ' locked' : ''}${c.cls ? ' ' + c.cls : ''}" type="button" data-dlgchoice="${i}"${c.disabled ? ' disabled' : ''}>${c.label}</button>`).join('');
}
// A tap anywhere in the box while a line is being typed shows all of it at once (Peter 2026-12-15); before, only the line itself
// could be tapped. The buttons work as before.
panel.addEventListener('click', ev => { if (skipTyping && !ev.target.closest('button, input, a')) skipTyping(); });
function startTyping(){
  const L = dlg.lines[dlg.i];
  const box = panel.querySelector('.dlg'), say = panel.querySelector('.say'), btns = panel.querySelector('.dlg-btns'), cv = panel.querySelector('.portrait');
  const finish = () => { clearInterval(typeTimer); skipTyping = null; box.classList.remove('skriver'); say.textContent = L.t; if (btns.hidden){ btns.innerHTML = dialogButtons(); btns.hidden = false; } };
  if (cv){
    drawPortrait(cv, L.p, false);
    if (!PORTRAIT_IMG[L.p]) blinkTimer = setInterval(() => { if (Math.random() < .4){ drawPortrait(cv, L.p, true); setTimeout(() => drawPortrait(cv, L.p, false), 140); } }, 1500);
  }
  const instant = dlg.seen.has(dlg.i); dlg.seen.add(dlg.i);
  if (instant){ finish(); return; }
  let n = 0;
  box.classList.add('skriver'); skipTyping = () => { if (box.isConnected) finish(); else skipTyping = null; };   // only while the line is still in the panel
  typeTimer = setInterval(() => { n++; say.textContent = L.t.slice(0, n); if (n >= L.t.length) finish(); }, 24);
}
const toNode = () => { dlg = null; showNode(); if (newsQueue.length) showNews(); };
// A short clue on a choice he cannot pay for yet: how much is missing and where more comes from
const missing = cost => S.coins < cost ? ` ${berattelse.dialog.saknarHint.replace('{n}', cost - S.coins)}` : '';
// A price in a button: the stardust icon and the number in bold
const price = n => `<span class="price"><img class="pix" src="${DUST_URL}" alt="">${n}<span class="sr"> stjärnstoft</span></span>`;
function startBuild(p){
  const b = BYGG[p.bygg];
  if (b.aventyr) return startAdventure(p);
  startDialog(b.val.map(v => ({ p: v.talar === null ? null : v.person, t: v.onskan })), () => [
    ...b.val.map(v => ({ label: `Låt ${esc(PERS[v.person].namn)} bygga ${price(v.kostnad)}<small>${esc(v.namn)}${missing(v.kostnad)}</small>`, poor: S.coins < v.kostnad, run: () => confirmBuild(p, v) })),
    { label: berattelse.dialog.tankLiteTill, alt: true, run: toNode },
  ]);
}
// An adventure is a few steps with two choices each. Some choices cost stardust (he throws it on the spot and a bridge, a ladder
// or a light appears), some are free (he just decides what to do). The last choice leads to one of the two buildings and the
// other one is never found. Where he has got to is kept in S.steg, so nothing is paid twice. 'bygg:<id>' means that the choice
// is made and only the building is left.
// An adventure is one of: { def: the aventyr data, key: where the progress is kept in S.steg, end(till, lines): what an ending does }
function plotAdventure(p){
  const b = BYGG[p.bygg];
  return { def: b.aventyr, key: p.id, end: (till, out) => { S.steg[p.id] = 'bygg:' + till.bygg; confirmBuild(p, b.val.find(v => v.id === till.bygg), out); } };
}
function startAdventure(p){
  const b = BYGG[p.bygg], at = S.steg[p.id] || b.aventyr.start;
  if (at.startsWith('bygg:')) confirmBuild(p, b.val.find(v => v.id === at.slice(5)), []);
  else runStep(plotAdventure(p), at, []);
}
function runStep(ad, id, pre){
  const st = ad.def.steg[id];
  startDialog([...pre, { p: st.p ?? null, t: st.t }], () => [
    ...st.val.map(o => {
      // a choice can need one of some things (kraver): without them it is greyed out and says what is missing
      const lacks = o.kraver && !o.kraver.some(x => S.saker.includes(x));
      const needText = lacks && berattelse.dialog.kraverLjus && o.kraver.includes('lykta') ? berattelse.dialog.kraverLjus : 'Du har inget som passar än.';
      const need = lacks ? `<small>${esc(needText)}</small>` : '';
      const label = o.kostnad ? `${esc(o.label)} ${price(o.kostnad)}${missing(o.kostnad) ? `<small>${missing(o.kostnad)}</small>` : ''}` : `${esc(o.label)}${need}`;
      return { label, poor: S.coins < o.kostnad || lacks, run: () => lacks ? toast(needText) : takeStep(ad, o) };
    }),
    // a step can have a third choice that only shows when he carries a certain find (fyndVal)
    ...(st.fyndVal && S.saker.includes(st.fyndVal.fynd) ? [{ label: `${esc(st.fyndVal.label)}<small>${esc(SAKER[st.fyndVal.fynd].namn)}</small>`, run: () => takeStep(ad, { kostnad: 0, ...st.fyndVal }) }] : []),
    { label: berattelse.dialog.tankLiteTill, alt: true, run: toNode },
  ]);
}
function takeStep(ad, o){
  if (S.coins < o.kostnad){ toast(berattelse.dialog.ingaStoft.replace('{n}', o.kostnad - S.coins)); return; }
  if (o.kostnad){
    spend(o.kostnad); updateHud('coins');
    sparkle(boy.x + 8, boy.y + 2, 18, '#2ce8f5'); sparkle(boy.x + 8, boy.y + 2, 12, '#ffffff');
  }
  const out = [{ p: o.p ?? null, t: o.text }];
  if (o.scen) playScene(o.scen);   // something happens on the map (Gråskuggan's rowboat)
  // a choice can give a thing on the way (ge) and go on with the adventure
  const gotOnWay = o.ge && !S.saker.includes(o.ge);
  if (gotOnWay){ S.saker.push(o.ge); renderPack(); }
  // or take the find that opened the choice (fyndVal with tar)
  if (o.tar && S.saker.includes(o.fynd)){ S.saker.splice(S.saker.indexOf(o.fynd), 1); renderPack(); }
  saveSoon();
  if (typeof o.till === 'string'){ S.steg[ad.key] = o.till; runStep(ad, o.till, out); }
  else ad.end(o.till, out);
  if (gotOnWay) itemModal(o.ge);
}

/* ---------- stoppen med äventyr ---------- */
// The new stops are only adventures, no people and no building. Each can be played once: the ending he reaches is what he
// gets (an animal, a bait, stardust or a secret fishing place), the other endings are lost.
const STOPP = berattelse.stopp, NATTSTOPP = berattelse.nattstopp || {}, STIGAR = berattelse.stigar || {};
// A place can have a second adventure that only happens at night (berattelse.json nattstopp), saved as 'natt:<place>'
// and a level has adventures next to its letters, saved as 'bana:<level>:<letter>'
const stopDef = key => key.startsWith('natt:') ? NATTSTOPP[key.slice(5)] : key.startsWith('bana:') ? BANOR[key.split(':')[1]].aventyr[key.split(':')[2]] : STOPP[key];
function stopBlock(id){
  const s = stopDef(id), done = S.stopp[id], going = S.steg['stopp:' + id], here = (id.startsWith('bana:') ? !!LEVEL : S.node === id.replace('natt:', '')) && !boy.route;
  const btn = done || !here ? '' : `<button class="btn" type="button" data-stopp="${id}">${esc(going ? berattelse.dialog.stoppFortsatt : s.knapp)}</button>`;
  return `<div class="plot"><div><b>${esc((done && s.rubrikKlar) || s.rubrik)}</b>${done ? `<span>${esc(berattelse.dialog.stoppKlar)} ${esc(rewardText(done))}</span>` : ''}</div>${btn}</div>`;
}
function startStop(id){
  if (S.stopp[id]) return;
  const s = stopDef(id), key = 'stopp:' + id;
  runStep({ def: s.aventyr, key, end: (till, out) => finishStop(id, till, out) }, S.steg[key] || s.aventyr.start, []);
}
// shoes and trousers are always plural words in Swedish (kristallskor, stövlar, byxor), so they are "dem" (2026-12-03)
const denDem = id => ['fotter', 'ben'].includes(SAKER[id].plats) ? 'dem' : 'den';
const wearText = id => `Lades i väskan. Du kan ta på ${denDem(id)} där.`;
const itemFound = id => `Du hittade ${SAKER[id].namn.toLowerCase()}.${SAKER[id].typ === 'klader' ? ` Du kan ta på ${denDem(id)} i väskan.` : ''}`;
function rewardText(till){
  const main = rewardMain(till);
  const letter = till.brev && BREV[till.brev] ? ` ${BREV[till.brev].titel} ligger nu under Brev.` : '';
  const path = till.stig && STIGAR[till.stig] ? ` ${STIGAR[till.stig].hittade}` : '';
  // an ending can give a thing and a secret place at once (Bärsnåret: Vassen is found on every ending, Peter 2026-11-29)
  const place = till.fiskeplats && (till.djur || till.agn || till.fynd) ? ` En hemlig fiskeplats syns nu på kartan: ${NODES[till.fiskeplats].name}.` : '';
  return ((till.extra ? `${main} ${itemFound(till.extra)}` : main) + place + letter + path).trim();
}
function rewardMain(till){
  if (till.djur) return `${berattelse.djur[till.djur].art} skrevs in i djurboken.`;
  if (till.agn) return `Du fick ${SAKER[till.agn].namn.toLowerCase()}.`;
  if (till.fynd) return itemFound(till.fynd);
  if (!till.fiskeplats) return '';   // an ending that only finds a path (the hand at Sjöviken, 2026-12-03)
  return `En hemlig fiskeplats syns nu på kartan: ${NODES[till.fiskeplats].name}.`;
}
// A hidden path is found (by an adventure, or a letter): it shows on the map and glitters along its length
function revealPath(id){
  if (S.hittat.includes(id)) return false;
  S.hittat.push(id); buildTerrain(); saveSoon(); renderRumors();
  const road = EDGES.find(e => e.dold === id);
  if (road) road.tiles.forEach(([x, y], i) => setTimeout(() => sparkle(x*TS + 8, y*TS + 8, 10), 250 + i * 160));
  return true;
}
function finishStop(id, till, out){
  // the first find of several that he has not found yet (fyndFran: the chest in Pärltornet holds a pearl he lacks, the last is always new)
  if (till.fyndFran){ const { fyndFran, ...rest } = till; till = { ...rest, fynd: fyndFran.find(x => !fyndUppe(x)) || fyndFran[fyndFran.length - 1] }; }
  S.stopp[id] = till; renderRumors(); delete S.steg['stopp:' + id];
  if (till.brev && BREV[till.brev] && !S.brevTagna.includes(till.brev)){ S.brevTagna.push(till.brev); renderLetters(); }
  saveSoon();
  const things = [till.agn, till.fynd, till.extra].filter(x => x && (SAKER[x].antal || !S.saker.includes(x)));
  for (const x of things) if (SAKER[x].antal) S.agnLager[x] = (S.agnLager[x] || 0) + SAKER[x].antal; else S.saker.push(x);
  if (things.length){ renderPack(); sparkle(boy.x + 8, boy.y + 2, 18); }
  if (till.djur) giveAnimal(till.djur, out[out.length - 1].t, () => itemModal(things));
  if (till.fiskeplats){ S.hittat.push(till.fiskeplats); buildTerrain(); sparkle(NODES[till.fiskeplats].x*TS + 8, NODES[till.fiskeplats].y*TS + 8, 26); toast(rewardText(till)); }
  if (till.stig) revealPath(till.stig);
  if (LEVEL){ LEVEL.img = levelPicture(); levelLights(); LEVEL.spot = null; }   // the web is gone, the chest is open
  startDialog([...out, { p: null, t: rewardText(till) }], () => [{ label: LEVEL ? 'Tillbaka' : 'Tillbaka till kartan', alt: true, run: toNode }]);
  if (!till.djur) itemModal(things);
}
function confirmBuild(p, v, pre){
  const adventure = !!BYGG[p.bygg].aventyr, short = () => toast(berattelse.dialog.ingaStoft.replace('{n}', v.kostnad - S.coins));
  if (!adventure && S.coins < v.kostnad){ short(); return; }
  const text = v.bekrafta ? v.bekrafta.replace('{n}', v.kostnad) : `${PERS[v.person].namn} bygger ${v.namn.toLowerCase()} för ${v.kostnad} stjärnstoft.`;
  startDialog([...(pre || []), { p: null, t: `${text} ${berattelse.dialog.val}` }], () => [
    { label: `Ja, bygg ${price(v.kostnad)}`, poor: S.coins < v.kostnad, run: () => S.coins < v.kostnad ? short() : doBuild(p, v) },
    { label: adventure ? 'Vänta lite' : 'Nej, vänta', alt: true, run: adventure ? toNode : () => startBuild(p) },
  ]);
}
function doBuild(p, v){
  spend(v.kostnad); saveSoon(); S.built[p.id] = true; S.valda[p.id] = v.id; delete S.steg[p.id];
  if (p.skog) buildTerrain();
  plotAnim.set(p.id, performance.now());
  dust(p.x*TS + 24, p.y*TS + 30);
  setTimeout(() => sparkle(p.x*TS + 24, p.y*TS + 18, 18), 420);
  updateHud('coins'); toast(`Du byggde ${v.namn.toLowerCase()} för ${v.kostnad} stjärnstoft!`);
  const lines = v.forlorare ? [{ p: v.forlorarePerson ?? null, t: v.forlorare }] : [];
  startDialog([...lines, { p: v.person, t: v.tack }, { p: v.person, t: v.gavaHej }], () => [
    ...giftButtons(p, v),
    { label: berattelse.dialog.gavaSenare, alt: true, run: toNode },
  ]);
}
// Each person thanks him for the building with a gift (one of one, or one of two), once. Torvald and Hulda also trade for a fish.
// With gavaAlla he gets both things with one button (Siri's lighthouse: the sailor's cap and the compass, Peter 2026-11-18).
// Only a choice between two things explains them on the button. Otherwise the button is short, since the card shows what he got (Peter 2026-11-29).
function giftButtons(p, v){
  if (v.gavaAlla) return [{ label: esc(v.gavaKnapp), run: () => takeGift(p, v.gava[0]) }];
  return v.gava.map(id => {
    const it = SAKER[id];
    return { label: v.gava.length === 1 ? esc(berattelse.dialog.gavaTa.replace('{namn}', it.namn.toLowerCase())) : `${esc(it.namn)}<small>${esc(it.text)}</small>`, run: () => takeGift(p, id) };
  });
}
function startShop(p, seen){
  const v = valOf(p), had = S.handlat[p.id];
  startDialog([{ p: v.person, t: had ? berattelse.dialog.gavaTagen : v.gavaHej }], () => [
    ...(had ? [] : giftButtons(p, v)),
    ...(v.byte ? [{ label: `${esc(v.byte.knapp)}${S.bytt[p.id] ? '<small>Redan bytt.</small>' : ''}`, disabled: !!S.bytt[p.id], run: () => tradeFish(p, v) }] : []),
    { label: 'Tillbaka till kartan', alt: true, run: toNode },
  ], seen);
}
// Torvald and Hulda take one catch from his fish book and give a bait for it, once
function tradeFish(p, v){
  const T = v.byte, back = [{ label: 'Tillbaka', alt: true, run: () => startShop(p, true) }];
  if (S.bytt[p.id]) return startShop(p, true);
  // Hulda sells her potion or swaps it for a find; Torvald still wants a crayfish
  if (T.pris) return sellOrSwap({ who: v.person, hej: T.hej, tack: T.tack, ger: T.ger, pris: T.pris, fynd: T.fynd, back: () => startShop(p, true), done: () => { S.bytt[p.id] = true; } });
  if (!(S.fiskbok[T.vill] > 0)) return startDialog([{ p: v.person, t: T.saknas }], () => back);
  S.fiskbok[T.vill]--; S.bytt[p.id] = true;
  if (!S.saker.includes(T.ger)) S.saker.push(T.ger);
  renderFishBook(); renderPack(); saveSoon();
  startDialog([{ p: v.person, t: T.tack }], () => back);
  itemModal(T.ger);
}
function takeGift(p, id){
  const v = valOf(p), it = SAKER[id];
  if (S.handlat[p.id] || !v.gava.includes(id)) return;
  const ids = v.gavaAlla ? v.gava : [id];
  S.handlat[p.id] = id;
  for (const g of ids){ const gi = SAKER[g]; if (gi.antal) S.agnLager[g] = (S.agnLager[g] || 0) + gi.antal; else if (!S.saker.includes(g)) S.saker.push(g); }
  const extra = v.extra && !S.saker.includes(v.extra) ? v.extra : null;
  if (extra) S.saker.push(extra);
  saveSoon(); renderPack();
  const after = () => v.byte ? startShop(p, true) : toNode();
  if (it.djur){ if (S.djur.includes(it.djur)) return itemModal(extra, after); giveAnimal(it.djur, it.text, () => itemModal(extra, after)); return; }
  itemModal([...ids, extra], after);
}

/* ---------- djurboken ---------- */
// An animal that has been found goes into the book. Up to three are put forward and follow him on the map.
// The name he has given an animal, or its own name until then (berattelse.json djur)
const djurNamn = id => (S.namn && S.namn[id]) || berattelse.djur[id].namn;
function giveAnimal(id, story, done){
  if (S.djur.includes(id)) return done && done();
  S.djur.push(id);
  const D = berattelse.djur[id], fram = S.fram.length < MAX_FRAM;
  if (fram){ S.fram.push(id); petState.delete(id); }
  sparkle(boy.x + 8, boy.y + 2, 22);
  renderBook(); saveSoon();
  nameModal(id, story || D.hur, done, `${D.art} skrevs in i djurboken${fram ? ' och följer nu med dig' : ''}.`);
}
// The box where he names a new animal: its picture, the story of how he found it and a field for the name
function nameModal(id, story, done, reward){
  const D = berattelse.djur[id];
  openModal([{ icon: iconURL(PETS[id].right[0], 8), title: D.art, text: `${story}\n\n${D.text}`, reward, input: djurNamn(id), button: 'Klar',
    onInput: value => { S.namn[id] = value; if (value === D.namn) delete S.namn[id]; renderBook(); saveSoon(); } }], done);
}
// The books show at most 8 animals or fish at a time and the rest on more pages (Peter 2026-12-15). Each book remembers its page
// while he plays. The animal book jumps to the last page when a new animal has come, since the newest is last there (the fish
// book keeps the order of the sorts).
const PER_SIDA = 8, SIDA = { book: { p: 0, n: -1 }, fish: { p: 0, n: -1 } };
function pageOf(key, list){
  const P = SIDA[key], pages = Math.max(1, Math.ceil(list.length / PER_SIDA));
  if (key === 'book' && P.n > 0 && list.length > P.n) P.p = pages - 1;   // not when the saved game comes in at the start
  P.n = list.length; P.p = Math.max(0, Math.min(pages - 1, P.p));
  const nav = $(key === 'book' ? '#bookSidor' : '#fishSidor');
  nav.hidden = pages < 2;
  nav.innerHTML = pages < 2 ? '' : `<button class="btn alt" type="button" data-sida="-1"${P.p === 0 ? ' disabled' : ''}>Förra</button><span>Sida ${P.p + 1} av ${pages}</span><button class="btn alt" type="button" data-sida="1"${P.p === pages - 1 ? ' disabled' : ''}>Nästa</button>`;
  return list.slice(P.p * PER_SIDA, (P.p + 1) * PER_SIDA);
}
for (const [key, sel, render] of [['book', '#bookSidor', () => renderBook()], ['fish', '#fishSidor', () => renderFishBook()]])
  $(sel).addEventListener('click', ev => { const b = ev.target.closest('button[data-sida]'); if (!b || b.disabled) return; SIDA[key].p += +b.dataset.sida; render(); });
const bookIcons = {};
const bookIcon = id => bookIcons[id] || (bookIcons[id] = iconURL(PETS[id].right[0], 3));
function renderBook(){
  gainJingle();
  renderRumors();
  const D = berattelse.dialog.djurbok;
  $('#bookCount').textContent = S.djur.length ? `Du har hittat ${S.djur.length} djur. ${S.fram.length} av ${MAX_FRAM} är framme.` : D.tom;
  $('#book').innerHTML = pageOf('book', S.djur).map(id => {
    const d = berattelse.djur[id], out = S.fram.includes(id);
    const btn = `<button class="btn${out ? '' : ' alt'}" type="button" data-fram="${id}">${out ? esc(D.laggUndan) : esc(D.haFramme)}</button>`;
    return `<li class="${out ? 'fram' : ''}"><img class="pix" src="${bookIcon(id)}" alt=""><div><b>${esc(djurNamn(id))}</b> <span class="st">${esc(d.art)}</span><small>${esc(d.text)} ${esc(d.hur)}</small>${btn} <button class="btn alt" type="button" data-doep="${id}">Döp om</button></div></li>`;
  }).join('');
}
$('#book').addEventListener('click', ev => {
  const dop = ev.target.closest('button[data-doep]');
  if (dop){ nameModal(dop.dataset.doep, berattelse.djur[dop.dataset.doep].hur, null, ''); return; }
  const b = ev.target.closest('button[data-fram]'); if (!b) return;
  const id = b.dataset.fram, i = S.fram.indexOf(id);
  if (i >= 0) S.fram.splice(i, 1);
  else if (S.fram.length >= MAX_FRAM){ toast(berattelse.dialog.djurbok.max); return; }
  else { S.fram.push(id); petState.delete(id); sparkle(boy.x + 8, boy.y + 2, 12); }
  renderBook(); saveSoon();
});

/* ---------- drottningens brev och räkningen i slottet ---------- */
const INTRO_KEY = 'stjarnkartan:intro';
// The letter is shown once: remembered in the browser and in the saved game, so it is not shown again on a new device
let introOpen = false;
const introSeen = () => { if (S.intro) return true; try { return localStorage.getItem(INTRO_KEY) === '1'; } catch (e) { return false; } };
const markIntro = () => { S.intro = true; saveSoon(); try { if (!TEST) localStorage.setItem(INTRO_KEY, '1'); } catch (e) { /* the saved game remembers it */ } };
function showIntro(){
  const D = berattelse.dialog;
  introOpen = true;
  startDialog(D.intro.map(l => ({ p: l.p, t: l.t })), () => [{ label: D.introKnapp, run: () => { introOpen = false; markIntro(); toNode(); } }]);
}
// At the castle the queen counts the animals in the book and says something that fits
function startCount(){
  const D = berattelse.dialog, n = S.djur.length;
  const row = [...D.slott].reverse().find(r => n >= r.antal);
  startDialog([{ p: 'drottningen', t: D.slottHej }, { p: 'drottningen', t: row.t.replace('{n}', n) }], () => [
    { label: 'Tillbaka till kartan', alt: true, run: toNode },
  ]);
}

// Categories of things in the bag, each with its own small pixel icon (Peter 2026-10-20). Special things have a secret or a task.
// The things that call forth an animal (typ lock) are Lockbeten, the baits for a rod are Agn (Peter 2026-10-22).
const SPECIAL = ['lykta', 'flaskat', 'eldflugor', 'flojt', 'magiskfarg', 'batfarg'];
const KAT = {
  sarskilt: { namn: 'Särskilt', ico: sprite(["........", ".yy.....", "y..y....", "y..yyyyy", ".yy..y.y", "........", "........", "........"], { y:'#fee761' }) },
  redskap: { namn: 'Redskap', ico: sprite(["....ss..", "....ss..", "....ss..", "....ss..", "s...ss..", "ss..ss..", ".ssss...", "..ss...."], { s:'#c0cbdc' }) },
  agn: { namn: 'Agn', ico: sprite(["........", "pp......", "ppp...pp", ".ppp.ppp", "..ppppp.", "...ppp..", "........", "........"], { p:'#f6757a' }) },
  lockbete: { namn: 'Lockbeten', ico: sprite(["........", "..oooo..", ".owwwwo.", ".oyyyyo.", ".oyYyyo.", ".oyyyyo.", "..oooo..", "........"], { o:'#8b5a3c', w:'#ead4aa', y:'#feae34', Y:'#fee761' }) },
  klader: { namn: 'Kläder', ico: sprite(["........", "...yy...", "..yyyy..", "..yyyy..", "..RRRR..", "yyyyyyyy", ".yyyyyy.", "........"], { y:'#f4d27a', R:'#e43b44' }) },
  // Finds come in three sorts (Peter 2026-12-01): a magnifying glass while a find can still be used for something, and when
  // it only can be sold the sort it has in the data (sort): Skatter, the blue stone all finds had before, or Skrot, a rusty can
  fynd: { namn: 'Fynd', ico: sprite([".gggg...", "gwlllg..", "glllLg..", "gllLLg..", ".gggg...", "....hh..", ".....hh.", "......hh"], { g:'#feae34', w:'#ffffff', l:'#c0cbdc', L:'#8b9bb4', h:'#8b5a3c' }) },
  skatt: { namn: 'Skatter', ico: sprite(["........", ".cccccc.", "cwCccCcc", "cCccccCc", ".cCccCc.", "..cCCc..", "...cc...", "........"], { c:'#2ce8f5', C:'#0e5cae', w:'#ffffff' }) },
  skrot: { namn: 'Skrot', ico: sprite(["tt......", ".tt.....", ".mtmmmm.", ".rRrrrd.", "..Rrkrd.", ".rRrrkd.", ".rRkrrd.", ".mmmmmm."], { t:'#c0cbdc', m:'#5a6988', r:'#d77643', R:'#e4a672', d:'#733e39', k:'#be4a2f' }) },
};
KAT.medalj = { namn: 'Medaljer', ico: sprite(["bb....bb", ".bb..bb.", "..bbbb..", "..oooo..", ".oYYyyo.", ".oYyyko.", ".oyykko.", "..oooo.."], { b:'#0e5cae', o:'#733e39', y:'#feae34', Y:'#fee761', k:'#f77622' }) };
const KAT_ORDER = ['sarskilt', 'fynd', 'medalj', 'redskap', 'agn', 'lockbete', 'klader', 'skatt', 'skrot'];   // Fynd right under Särskilt (Peter 2026-12-15)
// The adventure steps where a find opens a choice (fyndVal), as the stop each one belongs to: a find there is still useful
// until that adventure has been played
let FYND_VAL = null;
const fyndValStops = () => FYND_VAL || (FYND_VAL = [
  ...Object.entries(STOPP).map(([id, s]) => [id, s.aventyr]), ...Object.entries(NATTSTOPP).map(([id, s]) => ['natt:' + id, s.aventyr]),
  ...Object.entries(BANOR).flatMap(([lid, d]) => Object.entries(d.aventyr || {}).map(([ch, a]) => [`bana:${lid}:${ch}`, a.aventyr])),
].flatMap(([key, ad]) => Object.values((ad && ad.steg) || {}).filter(st => st.fyndVal).map(st => [key, st.fyndVal.fynd])));
// A find leads to something while the plan saves it for later (leder), its rumour is open, a fisherman or a shop still swaps
// it, Vira swaps it for bait, someone who has built or can still build swaps it, an adventure not yet played has a choice for
// it, the star well has no star yet, or the shaft can still be fitted
function fyndLeder(id){
  const s = SAKER[id];
  if (s.leder || (s.rykte && !rumorSolved('sak:' + id))) return true;
  if ([...Object.keys(FISKE.platser), ...Object.keys(BUTIKER)].map(LAN).some(L => L && L.fynd === id && !S.saker.includes(L.ger))) return true;
  if (VIRA && Object.values(VIRA.agn).some(o => o.byt === id)) return true;
  if (PLOTS.some(p => BYGG[p.bygg] && (BYGG[p.bygg].val || []).some(v => v.byte && v.byte.fynd === id && !S.bytt[p.id] && (!S.built[p.id] || S.valda[p.id] === v.id)))) return true;
  if (fyndValStops().some(([key, f]) => f === id && !S.stopp[key])) return true;
  if (Object.values(BANOR).some(d => d.brunn && !brunnStat(d) && d.brunn.stjarnfynd.includes(id))) return true;
  return !!SKAFT && SKAFT.har === id && !S.saker.includes(SKAFT.ger) && (!S.built[SKAFT.tomt] || !!SKAFT.val[S.valda[SKAFT.tomt]]);
}
const katOf = id => SPECIAL.includes(id) ? 'sarskilt' : SAKER[id].typ === 'lock' ? 'lockbete' : SAKER[id].typ === 'verktyg' ? 'redskap'
  : SAKER[id].typ === 'fynd' ? (fyndLeder(id) ? 'fynd' : SAKER[id].sort) : SAKER[id].typ;
let KAT_URL = null;
const katIcon = k => { if (!KAT_URL) KAT_URL = Object.fromEntries(Object.entries(KAT).map(([key, v]) => [key, iconURL(v.ico, 3)])); return KAT_URL[k]; };
// Rumours: the hints that used to be in the texts of things. A thing's rumour (saker rykte) is heard when he gets it, a place's
// (platser rykte, rykteNatt) when he comes there. S.rykten keeps them in the order he heard them.
const RUMOR_ICO = sprite([".oooooo.", "owwwwwwo", "owkwkwko", "owwwwwwo", ".oooooo.", "..oo....", ".o......", "........"], { o:'#c0cbdc', w:'#ffffff', k:'#3a4466' });
function rumorText(key){
  const [kind, id, when] = key.split(':');
  if (kind === 'sak') return SAKER[id] && SAKER[id].rykte;
  if (kind === 'rykte') return berattelse.rykten && berattelse.rykten[id];   // something a person tells (berattelse rykten)
  const p = berattelse.platser[id]; return p && (when === 'natt' ? p.rykteNatt : p.rykte);
}
// Several rumours at once give one message, not one that hides the other
function hearMany(keys){
  const fresh = [...new Set(keys)].filter(k => rumorText(k) && !S.rykten.includes(k));
  fresh.forEach(k => hearRumor(k, true));
  if (fresh.length) toast(fresh.length === 1 ? `Nytt rykte: ${rumorText(fresh[0])}` : `${['', '', 'Två', 'Tre', 'Fyra'][fresh.length] || fresh.length} nya rykten finns i listan Rykten.`);
}
function hearRumor(key, quiet){
  if (!rumorText(key) || S.rykten.includes(key)) return;
  S.rykten.push(key); saveSoon(); if (!quiet) toast(`Nytt rykte: ${rumorText(key)}`); renderRumors();
}
// The list of rumours is a list of things left to do (Peter 2026-10-22). Each rumour shows the place it points to, and a moon
// when it is about the night (berattelse ryktesInfo). A rumour is solved by itself when what it tells about is done (klar:
// an animal found, a fish caught, a thing got, a place found, a night adventure played). He cannot tick them off himself any
// more, they solve themselves (Peter 2026-10-22). The ones left are on top, the done ones are folded away at the bottom.
const MOON = sprite(["...yyy..", "..yy....", ".yy.....", ".yy.....", ".yy.....", "..yy....", "...yyy.."], { y:'#fee761' });
let MOON_URL = '', showDoneRumors = false;
// A find is up (fynd:) when it is no longer in the water: in the pack, sold, or dropped in Stjärnbrunnen. Then fishing does not
// give it again, and the rumour about it stays solved. gjort: is something done in the game that has its own flag: the whole
// melody learnt at Forsstranden (melodi) or the oak opened with it (ekenOppen), 2026-11-20.
const GJORT = ['melodi', 'ekenOppen', 'brunnen', 'guldbrunnen', 'alva', 'visa', 'parlbrunnen', 'ror'];   // brunnen, guldbrunnen, parlbrunnen: the star has risen there; alva: he has talked to Alva; visa: Näcken taught him his song; ror: the stone pipe is painted
const fyndUppe = id => S.saker.includes(id) || !!S.salt['fynd:' + id] || Object.values(BANOR).some(d => d.brunn && brunnStat(d) && brunnStat(d).fynd === id);
function condOk(c){
  return c.split('|').some(x => {
    const i = x.indexOf(':'), k = x.slice(0, i), v = x.slice(i + 1);
    return k === 'djur' ? S.djur.includes(v) : k === 'fisk' ? S.fiskbok[v] !== undefined : k === 'sak' ? S.saker.includes(v) : k === 'fynd' ? fyndUppe(v) : k === 'gjort' ? GJORT.includes(v) && !!S[v] : k === 'hittat' ? S.hittat.includes(v) : k === 'stopp' ? !!S.stopp[v]
      : k === 'bygg' ? PLOTS.some(p => S.built[p.id] && S.valda[p.id] === v) : false;   // bygg: a build choice that stands somewhere
  });
}
const rumorInfo = k => (berattelse.ryktesInfo || {})[k] || {};
const rumorSolved = k => { const c = rumorInfo(k).klar; return !!(c && c.length && c.every(condOk)); };
function rumorItem(k){
  const info = rumorInfo(k), done = rumorSolved(k);
  if (!MOON_URL) MOON_URL = iconURL(MOON, 2);
  // a hidden place he has not found yet goes by what he knows of it (okand, "Forsen" for Väktarlägret, Peter 2026-12-13)
  const where = info.pekar && NODES[info.pekar] && (hiddenNode(info.pekar) && (berattelse.platser[info.pekar] || {}).okand || NODES[info.pekar].name);
  const tag = where ? `<span class="rtag">${info.natt ? `<img class="pix" src="${MOON_URL}" alt="På natten" title="På natten">` : ''}${esc(where)}</span>` : '';
  return `<li class="rumor${done ? ' klar' : ''}"><span>${esc(rumorText(k))}</span>${tag}</li>`;
}
// The open rumours lie in two groups, Dag and Natt, that fold away like the categories in the bag (Peter 2026-12-15). Every
// start begins with Dag open and Natt folded; nothing is remembered.
const rumorNight = k => !!rumorInfo(k).natt || k.split(':')[2] === 'natt';
const RYKTE_OPPNA = new Set(['dag']);
function rumorGroup(g, list){
  if (!list.length) return '';
  const open = RYKTE_OPPNA.has(g);
  return `<li class="kat-rubrik"><button type="button" class="kat-knapp" data-ryktfall="${g}" aria-expanded="${open}">${g === 'dag' ? 'Dag' : 'Natt'}${open ? '' : ` (${list.length})`}</button></li>` + (open ? list.map(rumorItem).join('') : '');
}
function renderRumors(){
  const keys = S.rykten.filter(rumorText).reverse(), D = berattelse.dialog.rykten;
  if (!keys.length){ $('#rykten').innerHTML = `<li><span>${esc(D.tom)}</span></li>`; return; }
  const open = keys.filter(k => !rumorSolved(k)), done = keys.filter(rumorSolved);
  $('#rykten').innerHTML = (open.length ? rumorGroup('dag', open.filter(k => !rumorNight(k))) + rumorGroup('natt', open.filter(rumorNight)) : `<li><span>${esc(D.allaKlara)}</span></li>`)
    + (done.length ? `<li class="kat-rubrik"><button type="button" class="klara-knapp" data-visaklara="1" aria-expanded="${showDoneRumors}">${showDoneRumors ? 'Dölj' : 'Visa'} klara (${done.length})</button></li>${showDoneRumors ? done.map(rumorItem).join('') : ''}` : '');
}
$('#rykten').addEventListener('click', ev => {
  if (ev.target.closest('[data-visaklara]')){ showDoneRumors = !showDoneRumors; renderRumors(); return; }
  const g = ev.target.closest('[data-ryktfall]'); if (!g) return;
  const k = g.dataset.ryktfall; if (RYKTE_OPPNA.has(k)) RYKTE_OPPNA.delete(k); else RYKTE_OPPNA.add(k);
  renderRumors(); const b = $(`#rykten [data-ryktfall="${k}"]`); if (b) b.focus();
});
// A little jingle when he gets something: a thing or a pack of bait, and a longer one for a new animal (Peter 2026-10-26).
// The counts are compared with the last time; after loading or starting again they only take the new counts, without a sound.
let haveCount = -1, animalCount = -1;
function gainJingle(){
  const n = S.saker.length + S.djur.length + Object.values(S.agnLager || {}).reduce((a, x) => a + x, 0), d = S.djur.length;
  if (haveCount >= 0 && n > haveCount && window.Musik && Musik.jingel) Musik.jingel(animalCount >= 0 && d > animalCount ? 'djur' : '');
  haveCount = n; animalCount = d;
}
const FLOJT_TEXT = SAKER.flojt && SAKER.flojt.text;
// The categories in the bag fold away (Peter 2026-12-01). Every start of the game begins with Särskilt and Fynd open and the
// rest folded, and at most two are open at a time: opening a third folds the one that has been open longest (Peter 2026-12-15).
// Nothing is remembered.
const KAT_OPPNA = ['sarskilt', 'fynd'];   // the open categories, the one opened first at the start
const foldedKats = () => KAT_ORDER.filter(k => !KAT_OPPNA.includes(k));
try { localStorage.removeItem('glimmerdal:hopfallda'); } catch (e) { /* nothing to clean */ }
function toggleFold(k){
  const i = KAT_OPPNA.indexOf(k);
  if (i >= 0) KAT_OPPNA.splice(i, 1); else { KAT_OPPNA.push(k); while (KAT_OPPNA.length > 2) KAT_OPPNA.shift(); }
  renderPack();
  const b = $(`#pack [data-fall="${k}"]`); if (b) b.focus();
}
function renderPack(){
  gainJingle();
  if (SAKER.flojt) SAKER.flojt.text = S.visa && VISA ? VISA.flojtText : S.melodi ? MELODI.flojtText : FLOJT_TEXT;   // the flute knows the tree's melody (and Näckens visa)
  if (S.rykten) for (const id of S.saker) if (SAKER[id] && SAKER[id].rykte && !S.rykten.includes('sak:' + id)) hearRumor('sak:' + id);
  // used things that call forth an animal are gone; mask is there as soon as he has a rod, a pack while some is left
  const packs = Object.keys(SAKER).filter(id => SAKER[id].typ === 'agn' && hasBait(id) && !S.saker.includes(id) && (SAKER[id].antal || myTools().some(t => baitFits(t, id))));
  const own = [...S.saker.filter(id => SAKER[id] && SAKER[id].typ !== 'djur' && !S.agnAnvant.includes(id)), ...packs]
    .sort((a, b) => KAT_ORDER.indexOf(katOf(a)) - KAT_ORDER.indexOf(katOf(b)) || (SAKER[b].alltid ? 1 : 0) - (SAKER[a].alltid ? 1 : 0));
  renderRumors();
  $('#pack').innerHTML = own.length
    ? own.map((id, i) => { const it = SAKER[id], on = it.typ === 'klader' && S.pa[it.plats] === id;
        // Things that can be used are tapped like the runes in the list: clothes go on and off, the lantern is lit, the flute plays
        const light = id in LIGHTS;
        const two = id === 'flojt' && !!S.visa && !!VISA;   // two melodies: a button for each instead of a tap on the row (2026-12-15)
        const usable = it.typ === 'klader' || light || (id === 'flojt' && !two);
        const lit = light && S.tant && S.tant[id];
        const title = it.typ === 'klader' ? (on ? 'Ta av' : 'Ta på') : light ? (lit ? 'Släck' : 'Tänd') : id === 'flojt' ? 'Spela' : '';
        const state = on ? 'på' : lit ? 'tänd' : it.antal ? `${S.agnLager[id]} st` : '';
        const k = katOf(id), folded = foldedKats().includes(k);
        // a small heading with a thin line where a new category starts (Peter 2026-10-22); a tap on it folds the category away
        // and shows how many things are in it (Peter 2026-12-01)
        const head = i === 0 || katOf(own[i - 1]) !== k ? `<li class="kat-rubrik"><button type="button" class="kat-knapp" data-fall="${k}" aria-expanded="${!folded}">${KAT[k].namn}${folded ? ` (${own.filter(x => katOf(x) === k).length})` : ''}</button></li>` : '';
        if (folded) return head;
        return head + `<li${usable ? ` class="readable" data-use="${id}" role="button" tabindex="0" title="${title}"` : ''}><img class="pix" src="${katIcon(k)}" alt="${KAT[k].namn}" title="${KAT[k].namn}"><span><b>${esc(it.namn)}</b> ${esc(it.text)}</span>${two ? `<span class="melodier"><button class="btn alt" type="button" data-mel="trad">${esc(VISA.tradNamn)}</button><button class="btn alt" type="button" data-mel="visa">${esc(VISA.namn)}</button></span>` : ''}${state ? `<span class="st">${state}</span>` : ''}</li>`; }).join('')
    : '<li><span>Inget ännu. Bygg något och få en gåva!</span></li>';
}

/* ---------- HUD, toast, logg ---------- */
function updateHud(which){
  $('#starCount').textContent = S.stars; $('#coinCount').textContent = S.coins;
  if (which){ const el = which === 'stars' ? $('#chipStars') : $('#coinCount').parentElement; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
}
let toastTimer = 0;
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, Math.max(3200, msg.length * 45)); }   // long lines stay longer
function hideHint(){ $('#hint').hidden = true; }
// One line per rune or scroll, the newest first
const placeName = id => (id && NODES[id] ? NODES[id].name : '');
function renderLog(fresh){
  $('#log').innerHTML = S.log.length ? S.log.slice().reverse().map((e, i) => {
    const where = placeName(e.plats);
    const left = e.typ === 'runa'
      ? `<img class="pix" src="${e.skarva ? SHARD_URL : RUNE_URL}" alt=""><span><b>${esc(e.amne || (e.skarva ? 'Runskärva' : 'Runa'))}</b> ${[where ? 'vid ' + esc(where) : '', e.procent != null ? e.procent + ' %' : ''].filter(Boolean).join(', ')}</span>`
      : `<img class="pix" src="${SCROLL_URL}" alt=""><span><b>${esc(e.amne || 'Pergamentrulle')}</b> ${where ? 'vid ' + esc(where) + ', ' : ''}${e.ratt} av ${e.av} rätt</span>`;
    // the stars are the same pixel star as up in the corner, with a number, like the stardust on the scrolls
    const right = e.typ === 'runa' ? `<img class="pix" src="${STAR_URL}" alt="">${e.stjarnor + (e.bonus || 0)}<span class="sr"> stjärnor</span>` : `${e.black ? '<span class="black-st" title="Stjärnbläck">✦</span>' : ''}<img class="pix" src="${DUST_URL}" alt="">${e.stoft}`;
    const n = S.log.length - 1 - i;
    return `<li class="${fresh && i === 0 ? 'new' : ''}${e.text ? ' readable' : ''}"${e.text ? ` data-las="${n}" role="button" tabindex="0" title="Läs historien"` : ''}>${left}<span class="st">${right}</span></li>`;
  }).join('') : '<li><span>Inga runor eller rullar ännu.</span></li>';
}
const starsFor = pct => berattelse.regler.stjarnor.find(r => pct >= r.minProcent).antal;
// The real events: stars from the runes (with a bonus when a subject goes better than last time) and stardust from the scrolls
function applyReal(events){
  initIcons();
  let stars = 0, stoft = 0;
  const R = berattelse.regler.skarva;
  const handelser = events.map((e, i) => {
    if (e.typ === 'rulle'){ stoft += e.stoft; return e; }
    if (e.skarva){
      // uppmuntran: true gives the shard under the limit too, as an encouragement (Peter 2026-11-18, geography 77 %)
      const pct = e.procent ?? Math.round(e.poang / e.max * 100), st = pct >= R.minProcent || e.uppmuntran === true ? R.stjarnor : 0;
      stars += st;
      return { ...e, procent: pct, stjarnor: st, bonus: 0, biljett: false };
    }
    const prev = events.slice(0, i).reverse().find(x => x.typ === 'runa' && !x.skarva && x.amne === e.amne && x.procent != null);
    const st = e.stjarnor ?? starsFor(e.procent);
    const bonus = e.procent != null && prev && e.procent > prev.procent ? 1 : 0;
    stars += st + bonus;
    return { ...e, stjarnor: st, bonus, biljett: e.guldbiljett === true || (e.procent != null && e.procent > 90) };
  }).filter(e => !(e.skarva && !e.stjarnor));
  REAL = { stars, stoft, handelser };
  restart();
}
// What he has not read yet, once the saved game has loaded. restart() closed any dialog, so the letter (first time) or the news
// is shown from the start.
function tellNews(){
  if (!REAL) return;
  const seen = seenEvents();
  newsQueue = REAL.handelser.filter(e => !seen.includes(e.id));
  if (!introSeen()) showIntro(); else if (newsQueue.length) showNews(); else maybeStarfall();
}
/* ---------- sparning ---------- */
// His game is saved as spel.json in the private repo Real-MrBeam/stjarnkartan-data through GitHub's API. The key arrives
// encrypted in the page (#lasNyckel) and opens with the password, like the portraits. Without the key nothing is saved.
// Stars and stardust are never saved: they are counted from the runes and scrolls. Only what he has spent is saved.
const SAVE = { repo: '', file: '', key: '', sha: null, timer: 0, off: false, loaded: false };
const SAVED_FIELDS = ['node', 'built', 'valda', 'saker', 'steg', 'handlat', 'djur', 'fram', 'stopp', 'hittat', 'spent', 'intjant', 'kistor', 'agnAnvant', 'fiskbok', 'namn', 'bytt', 'intro', 'natt', 'salt', 'lasta', 'pa', 'tant', 'brev2', 'rykten', 'brevFiske', 'rekord', 'agnLager', 'damm', 'melodi', 'ekenOppen', 'medaljer', 'brevTagna', 'brunnen', 'guldbrunnen', 'hackat', 'alva', 'alvaGuld', 'visa', 'parlbrunnen', 'alvaParla', 'ror'];
const b64 = text => { const bytes = new TextEncoder().encode(text); let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };
const unb64 = data => new TextDecoder().decode(Uint8Array.from(atob(data.replace(/\s/g, '')), c => c.charCodeAt(0)));
function spend(n){ S.coins -= n; S.spent += n; }
function gh(method, body){
  if (VIEW && method !== 'GET') return Promise.reject(new Error('Tittläge: inget sparas'));   // looking at his game never writes
  return fetch(`https://api.github.com/repos/${SAVE.repo}/contents/${SAVE.file}`, { method, cache: 'no-store', keepalive: method === 'PUT',
    headers: { Authorization: `Bearer ${SAVE.key}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    body: body && JSON.stringify(body) });
}
// Debug mode (?debug in the address): the debug buttons show, and nothing is loaded from or saved to his game, so Peter can
// try things out without touching the saved game. The browser's own memory (news, letter) is not touched either.
// Looking mode (?titta, with or without debug, Peter 2026-10-23): his real saved game is loaded so Peter sees exactly what he
// sees, but nothing is ever saved: not to GitHub (gh refuses anything but reading) and not to the browser's memory.
const VIEW = new URLSearchParams(location.search).has('titta');
const TEST = new URLSearchParams(location.search).has('debug') || VIEW;
if (VIEW){
  const sign = document.createElement('div'); sign.className = 'tittar'; sign.setAttribute('role', 'status');
  sign.textContent = 'Tittar på hans spel. Inget sparas.';
  document.querySelector('header.top').after(sign);
}
async function loadSave(){
  if (TEST && !VIEW){ SAVE.off = true; return; }
  const el = document.getElementById('lasNyckel');
  if (!el || !el.classList.contains('unlocked') || SAVE.key) return;
  SAVE.repo = el.dataset.repo; SAVE.file = el.dataset.fil; SAVE.key = el.textContent.trim();
  try {
    const res = await gh('GET');
    if (res.status === 404){ SAVE.loaded = true; return; }
    if (!res.ok) throw new Error('GitHub ' + res.status);
    const file = await res.json();
    SAVE.sha = file.sha;
    const data = JSON.parse(unb64(file.content)); data.intro = true;
    applySaved(data);
    SAVE.loaded = true;
  } catch (err){
    console.error(err); SAVE.off = true;
    toast('Det gick inte att hämta det sparade spelet. Inget sparas förrän sidan laddas om.');
  }
}
function applySaved(data){
  haveCount = -1;
  const shownHere = S.lasta || [];
  for (const k of SAVED_FIELDS) if (data[k] !== undefined) S[k] = data[k];
  if (!S.pa) S.pa = {};
  if (!S.rykten) S.rykten = [];
  if (data.lyktaTand){ S.tant = { ...(S.tant || {}), lykta: true }; }   // the lantern was saved on its own before
  // Udden was open for everyone before the night fisherman began to show it (2026-10-22): whoever has been there keeps it
  const V = berattelse.handel && berattelse.handel.visar, onlyThere = (f, at) => Object.entries(FISKE.platser).every(([pid, p]) => pid === at || ![...p.fiskar, ...(p.fiskarNatt || [])].includes(f));
  if (V && !S.hittat.includes(V.plats) && (S.node === V.plats || S.rykten.includes(`plats:${V.plats}:natt`) || Object.keys(S.fiskbok).some(f => onlyThere(f, V.plats)))) S.hittat.push(V.plats);
  // (the night fisher's rumour about the grey shadow, rykte:skugga, is gone since 2026-11-18: an old key stays in the save but is not shown)
  const MOVED = { 'plats:host:natt': 'rykte:graskuggan', 'plats:udden:natt': 'rykte:skeppet' };
  // the raft is gone (Peter 2026-12-15): Kalle gives an old arrowhead for the sawmill instead, so a raft in the bag becomes the
  // arrowhead (its rumour sak:flotte stays in the save but is not shown)
  if (S.saker.includes('flotte')){ S.saker = S.saker.filter(x => x !== 'flotte'); if (!S.saker.includes('pilspets')) S.saker.push('pilspets'); }
  S.rykten = [...new Set(S.rykten.map(k => MOVED[k] || k))];
  buildBoy(S.pa); musicSync(); renderLetters(); renderRumors();
  S.lasta = [...new Set([...(S.lasta || []), ...shownHere])];   // stories shown before the saved game had loaded stay seen
  if (typeof data.sett === 'string') S.sett = Uint8Array.from(atob(data.sett), c => c.charCodeAt(0));
  S.coins = (REAL ? REAL.stoft : startData.stjarnstoft) - S.spent + (S.intjant || 0);   // plus what Nisse has paid
  boy.route = null; placeBoy(S.node); plotAnim.clear(); petState.clear();
  lastRevealKey = ''; maskDirty = true; setPond(!!S.damm); buildTerrain();
  cam.follow = true; centerOn(boy.x + 8, boy.y + 8, true);
  updateHud(); renderLog(); renderPack(); renderBook(); renderTickets(); renderFishBook(); tabsLoaded();
  if (S.intro && introOpen){ introOpen = false; markIntro(); toNode(); }
  else if (!dlg) showNode();
}
function snapshot(){
  const data = { version: 1, sparad: new Date().toISOString() };
  for (const k of SAVED_FIELDS) data[k] = S[k];
  let s = ''; for (const b of S.sett) s += String.fromCharCode(b);
  data.sett = btoa(s);
  return data;
}
// Saves a moment after a change. If the file was changed elsewhere (another device), the newest version is overwritten.
function saveSoon(){
  if (VIEW || !SAVE.key || !SAVE.loaded || SAVE.off) return;
  clearTimeout(SAVE.timer);
  SAVE.timer = setTimeout(saveNow, 1500);
}
async function saveNow(retry){
  clearTimeout(SAVE.timer); SAVE.timer = 0;
  if (VIEW || !SAVE.key || !SAVE.loaded || SAVE.off) return;
  try {
    const res = await gh('PUT', { message: 'Sparat spel', content: b64(JSON.stringify(snapshot())), ...(SAVE.sha ? { sha: SAVE.sha } : {}) });
    if ((res.status === 409 || res.status === 422) && !retry){
      const cur = await gh('GET'); if (cur.ok) SAVE.sha = (await cur.json()).sha;
      return saveNow(true);
    }
    if (!res.ok) throw new Error('GitHub ' + res.status);
    SAVE.sha = (await res.json()).content.sha;
  } catch (err){ console.error(err); toast('Spelet kunde inte sparas just nu. Det försöker igen vid nästa ändring.'); }
}
addEventListener('pagehide', () => { if (SAVE.timer) saveNow(); });
// The example buttons under Debug change the game, so they stop the saving until the page is loaded again
function stopSaving(){ if (SAVE.key && !SAVE.off){ SAVE.off = true; toast('Sparningen är av tills sidan laddas om, eftersom du provar med påhittade värden.'); } }

// News: a rune or scroll he has not seen on this device is told as a short story the first time
const NEWS_KEY = 'glimmerdal:handelser';
let newsQueue = [];
// Seen events are remembered in the browser and in the saved game (S.lasta), so they are not told again on every start
const seenEvents = () => { let local = []; try { local = JSON.parse(localStorage.getItem(NEWS_KEY) || '[]'); } catch (e) { /* only the saved game */ } return [...new Set([...local, ...(S.lasta || [])])]; };
function markSeen(ids){
  const all = [...new Set([...seenEvents(), ...ids])];
  S.lasta = all; saveSoon();
  try { if (!TEST) localStorage.setItem(NEWS_KEY, JSON.stringify(all)); } catch (e) { /* the saved game remembers it */ }
}
// The text of a rune or scroll: the title, the story and what it gave. Used for the news and when he taps a line in the list.
function eventSteps(e, last){
  const rune = e.typ === 'runa', shard = !!e.skarva, where = placeName(e.plats);
  const title = shard ? (e.amne ? `Runskärva: ${e.amne}` : 'Du hittade en runskärva') : rune ? (e.amne ? `Runa: ${e.amne}` : 'Du hittade en runa') : e.amne ? `Pergamentrulle: ${e.amne}` : 'Du hittade en pergamentrulle';
  if (shard) return [
    { icon: SHARD_BIG, title, text: where ? `Den låg vid ${where}.` : '', button: 'Tolka runskärvan' },
    { icon: SHARD_BIG, title, text: e.text, reward: `Runskärvan gav ${e.stjarnor} ${e.stjarnor === 1 ? 'stjärna' : 'stjärnor'}.`, button: last ? 'Till kartan' : 'Nästa' },
  ];
  const reward = rune
    ? `Runan gav ${e.stjarnor} ${e.stjarnor === 1 ? 'stjärna' : 'stjärnor'}${e.bonus ? ', och en extra för att du tolkade bättre än förra gången' : ''}.`
    : e.black ? `${e.ratt} rätt gav ${e.ratt} stjärnstoft. Stjärnbläcket lyste i ${e.black.ratt} ${e.black.ratt === 1 ? 'uppgift' : 'uppgifter'} med bläckdroppe och gav ${e.black.plus} till. Rullen gav ${e.stoft} stjärnstoft.`
    : `Rullen gav ${e.stoft} stjärnstoft.`;
  // a scroll boosted with stjärnbläck (practice before the sheet, Peter 2026-10-31) glitters violet
  const glitter = !rune && !!e.black;
  return [
    { icon: rune ? RUNE_BIG : SCROLL_BIG, title, text: where ? `Den låg vid ${where}.` : '', button: rune ? 'Tolka runan' : 'Öppna rullen', glitter },
    { icon: rune ? RUNE_BIG : SCROLL_BIG, title, text: e.text, reward, button: last ? 'Till kartan' : 'Nästa', glitter },
  ];
}
function showNews(){
  const list = newsQueue; newsQueue = [];
  // a rune or scroll stays new until he has read its story to the end (Peter 2026-10-21): closing the page halfway shows it again
  // the step that tells what it gave has the jingle of stars or of stardust (Peter 2026-10-26), only the first time, not when he reads it again
  const steps = list.flatMap((e, i) => eventSteps(e, i === list.length - 1).map(s => s.reward ? { ...s, ljud: e.typ === 'runa' ? 'stjarnor' : 'stoft' } : s));
  openModal(steps, () => { markSeen(list.map(e => e.id)); updateHud('stars'); renderTickets(); });
}
// Something he gets (a gift, a find, a thing from an adventure, a swap) is shown in a box like the runes (Peter 2026-10-23):
// a big picture (its category's), the name, the text and that it went into the bag. Things he buys are not shown like this: he chose them himself, and the seller answers.
const itemPicture = id => iconURL(KAT[katOf(id)].ico, 8);   // the picture of its category, as for finds when fishing
function itemModal(ids, done, reward){
  const list = [].concat(ids).filter(Boolean);
  if (!list.length) return done && done();
  openModal(list.map((id, i) => ({ icon: itemPicture(id), title: SAKER[id].namn, text: SAKER[id].text,
    reward: reward || (SAKER[id].typ === 'klader' ? wearText(id) : 'Lades i väskan.'), button: i === list.length - 1 ? 'Fortsätt' : 'Nästa' })), done);
}
// A box over the map with a picture, a title, a text and one button, step by step
// If the field is left empty the name stays as it was
const berattelseNamn = s => s.input;
function openModal(steps, done){
  let i = 0;
  const show = () => {
    const s = steps[i];
    if (s.ljud && window.Musik && Musik.jingel) Musik.jingel(s.ljud);   // a step can have a jingle, the stars or the stardust of the news
    $('#modalIcon').src = s.icon; $('#modalIcon').classList.toggle('glitter', !!s.glitter); $('#modalTitle').textContent = s.title; $('#modalText').textContent = s.text;
    $('#modalReward').textContent = s.reward || ''; $('#modalReward').hidden = !s.reward;
    $('#modalBtn').textContent = s.button; $('#modal').hidden = false;
    const field = $('#modalName'); field.hidden = s.input === undefined; field.value = s.input ?? '';
    (s.input === undefined ? $('#modalBtn') : field).focus();
  };
  $('#modalName').onkeydown = e => { if (e.key === 'Enter') $('#modalBtn').click(); };
  $('#modalBtn').onclick = () => { const s = steps[i]; if (s.input !== undefined && s.onInput) s.onInput($('#modalName').value.trim().slice(0, 16) || berattelseNamn(s)); i++; if (i < steps.length) show(); else { $('#modal').hidden = true; done && done(); } };
  show();
}

/* ---------- fiske ---------- */
// At a fishing place he picks a tool and, for a rod, a bait, casts and pulls when it bites. Too early or too late: the fish
// gets away but the bait stays. Mask is always there; other baits come in packs (S.agnLager) or once, like the spoon, and
// change which kinds bite (saker gillar, nej) and how big they are (stor). A thing that calls forth a water animal (typ lock,
// Lockbeten in the bag) is only offered at the animal's own place, with one of its tools, once he has heard a rumour that points
// there (fiske.djur rykten, Peter 2026-10-22). Each tool has its own words (fiske.satt): only a rod has a hook and a float.
const FISKE = berattelse.fiske;
let fishing = null; // { plats, redskap, agn, phase: 'val' | 'vanta' | 'nu' | 'kamp' | 'miss', timers, loop, kamp }
const myTools = () => ['metspo', ...FISKE.redskap].filter(id => S.saker.includes(id));
// the tools he can use at a place: no fly fishing in the pond or the cave (utanFlugor, Peter 2026-10-26)
const toolsAt = plats => myTools().filter(t => !(FISKE.platser[plats] && FISKE.platser[plats].utanFlugor && t === 'flugspo'));
const isRod = tool => FISKE.verktyg[tool] === 'spo';
const SATT = fz => FISKE.satt[FISKE.verktyg[fz.redskap]];
const hasBait = id => { const it = SAKER[id]; return it.alltid || (it.antal ? (S.agnLager[id] || 0) > 0 : S.saker.includes(id) && !S.agnAnvant.includes(id)); };
// The fly rod takes flies (agn with fluga), the other rods the other baits (Peter 2026-10-26)
const flyTool = tool => (FISKE.flugredskap || []).includes(tool);
const baitFits = (tool, id) => SAKER[id].typ === 'agn' && (flyTool(tool) ? !!SAKER[id].fluga : isRod(tool) && !SAKER[id].fluga);
const myBaits = tool => Object.keys(SAKER).filter(id => baitFits(tool, id) && hasBait(id)).sort((a, c) => (SAKER[c].alltid ? 1 : 0) - (SAKER[a].alltid ? 1 : 0));
const myLocks = () => S.saker.filter(id => SAKER[id] && SAKER[id].typ === 'lock' && !S.agnAnvant.includes(id));
const heard = keys => (keys || []).some(k => S.rykten.includes(k));
const nameIn = id => SAKER[id].egennamn ? SAKER[id].namn : SAKER[id].namn.toLowerCase();
// the things he can put out here with this tool: for an animal of this place that he has not found and has heard about
// lures never on the fly rod (Peter 2026-10-26)
const locksHere = fz => fz.redskap === 'flugspo' ? [] : FISKE.djur.filter(r => r.plats === fz.plats && !S.djur.includes(r.djur) && r.redskap.includes(fz.redskap) && heard(r.rykten))
  .flatMap(r => r.agn.filter(id => myLocks().includes(id)));
// an animal without baits (agn: []) comes to the tool alone (Peter 2026-10-26: flies are only for fishing; Näcken came to the raft
// that way until 2026-12-15, when he stopped being an animal)
const animalRule = fz => FISKE.djur.find(r => r.plats === fz.plats && r.redskap.includes(fz.redskap) && (r.agn.length ? r.agn.includes(fz.agn) : !fz.agn) && !S.djur.includes(r.djur) && heard(r.rykten));
// a rod always has a bait on the hook (mask if nothing else), the other tools never; a choice that no longer fits is reset
function fixBait(fz){
  const it = SAKER[fz.agn];
  const ok = it ? (locksHere(fz).includes(fz.agn) || (it.typ !== 'lock' && baitFits(fz.redskap, fz.agn) && hasBait(fz.agn))) : !isRod(fz.redskap) && !flyTool(fz.redskap);
  if (!ok) fz.agn = flyTool(fz.redskap) ? (myBaits(fz.redskap)[0] || '') : isRod(fz.redskap) ? 'mask' : '';
}
function fishBlock(id){
  const T = FISKE.texter, here = (LEVEL ? LEVEL.def.fiske === id : S.node === id) && !boy.route;
  if (!toolsAt(id).length) return `<div class="plot"><div><b>${esc(T.rubrik)}</b><span>${esc(T.ingetSpo)}</span></div></div>`;
  return `<div class="plot"><div><b>${esc(T.rubrik)}</b></div>${here ? `<button class="btn" type="button" data-fiska="${id}">${esc(T.knapp)}</button>` : ''}</div>`;
}
// A fisherman on a bridge sells or swaps a tool, and a shop by day (Fias fiskebutik in Fiskeläget, Peter 2026-10-28) works the
// same way: one tool and packs of bait. The shop is closed at night.
const BUTIKER = berattelse.butiker || {};
const LAN = id => (FISKE.platser[id] && FISKE.platser[id].lan) || BUTIKER[id];
// what a shop sells besides its own tool: always (saljer), or while something holds (saljerNar: Fia's paint, with its own thanks)
const lanMer = L => [...Object.entries(L.saljer || {}), ...Object.entries(L.saljerNar || {}).filter(([, o]) => villkorOk(o)).map(([id, o]) => [id, o.pris])];
function lanBlock(id){
  const L = LAN(id), here = S.node === id && !boy.route, got = S.saker.includes(L.ger);
  return `<div class="plot"><div><b>${esc(L.rubrik)}</b>${got && !L.agn ? `<span>${esc(L.klar)}</span>` : ''}</div>${here && (!got || L.agn) ? `<button class="btn" type="button" data-lan="${id}">${esc(L.knapp)}</button>` : ''}</div>`;
}
function talkFisher(id){
  const L = LAN(id);
  if (S.saker.includes(L.ger) && !L.agn) return;
  // a fisherman with a name (Ebbe on Södra bron) tells a tip about fish when he greets, one of several (prat, Peter 2026-10-26),
  // but first his rumour (rykteRad, the frog's crown under his bridge, Peter 2026-11-18) until it is heard; personRykten puts
  // it in the list. He can only be talked to until he has given the net, so it comes in the very first talk.
  const tip = L.rykteRad && L.rykte && !S.rykten.includes(L.rykte) ? L.rykteRad : L.prat && L.prat[Math.floor(Math.random() * L.prat.length)];
  sellOrSwap({ who: L.person || null, hej: L.hej, hejIgen: L.hejIgen, tip, tack: L.tack, ger: L.ger, pris: L.pris, fynd: L.fynd, more: lanMer(L), tackFor: Object.fromEntries(Object.entries(L.saljerNar || {}).map(([k, o]) => [k, o.tack])), packs: Object.entries(L.agn || {}), packTack: L.agnTack,
    again: () => talkFisher(id), back: toNode, done: () => {} });
}
// A thing in a shop (Peter 2026-10-23): the price first (or the find he gives for it), then the name and how many as the title,
// and a short text under it. The headings "Köp" and "Byt" stand over the buttons. Shop texts are kept short (the test checks).
const wareLabel = (id, left, antal, under) => `${left}<span class="vara"><b>${esc(SAKER[id].namn)}${antal ? `, ${antal} st` : ''}</b><small>${esc(under ?? SAKER[id].text)}</small></span>`;
const buyChoice = (id, pris, antal, run) => ({ label: wareLabel(id, price(pris), antal), poor: S.coins < pris, cls: 'vara-btn', run });
const swapChoice = (id, fynd, antal, run) => ({ label: wareLabel(id, `<span class="price"><img class="pix" src="${katIcon('fynd')}" alt="Byt"></span>`, antal, `Du ger ${SAKER[fynd].namn.toLowerCase()}`), cls: 'vara-btn', run });
// Someone sells a thing for stardust, or swaps it for the one find he or she wants (the fishermen on the bridges, Hulda). Peter 2026-10-21.
function sellOrSwap(o){
  const has = S.saker.includes(o.ger), finds = !has && o.fynd && S.saker.includes(o.fynd) ? [o.fynd] : [];
  // a shop can sell more tools than its own (more: Fias kräftbur, Peter 2026-10-28)
  const give = (how, id = o.ger, pris = o.pris) => {
    if (S.saker.includes(id)) return o.back();
    if (how === 'pris'){ if (S.coins < pris){ toast(berattelse.dialog.ingaStoft.replace('{n}', pris - S.coins)); return; } spend(pris); updateHud('coins'); }
    else S.saker = S.saker.filter(x => x !== how);
    S.saker.push(id); o.done(); renderPack(); saveSoon();
    if (how === 'pris') toast(`${SAKER[id].namn} lades i väskan.`);
    startDialog([{ p: o.who, t: (o.tackFor && o.tackFor[id]) || o.tack }], () => [{ label: 'Tillbaka', alt: true, run: o.back }]);
    if (how !== 'pris') itemModal(id);
    gotThing(id);
  };
  // a fisherman can also sell packs of flies (packs), again and again (Peter 2026-10-26)
  startDialog([{ p: o.who, t: has && o.hejIgen ? o.hejIgen : o.hej }, ...(o.tip ? [{ p: o.who, t: o.tip }] : [])], () => [
    { rubrik: 'Köp' }, ...(has || !o.pris ? [] : [buyChoice(o.ger, o.pris, 0, () => give('pris'))]),   // the fisherman on Forsstranden only swaps
    ...(o.more || []).filter(([id]) => !S.saker.includes(id)).map(([id, pris]) => buyChoice(id, pris, 0, () => give('pris', id, pris))),
    ...(o.packs || []).map(([id, po]) => buyChoice(id, po.pris, po.antal, () => buyPack(id, po, o.who, o.packTack, o.again))),
    ...(finds.length ? [{ rubrik: 'Byt' }, ...finds.map(id => swapChoice(o.ger, id, 0, () => give(id)))] : []),
    { label: 'Tillbaka', alt: true, run: o.back },
  ]);
}
function startFishing(id){
  fishing = { plats: id, redskap: toolsAt(id)[0], agn: '', phase: 'val', timers: [] };
  fixBait(fishing); renderFishing();
}
function stopFishing(){ if (fishing){ fishing.timers.forEach(clearTimeout); clearInterval(fishing.loop); } fishing = null; }
function renderFishing(){
  const T = FISKE.texter, fz = fishing, n = NODES[fz.plats] || { name: LEVEL ? LEVEL.def.namn : '' };
  current = { type: 'fish' };
  clearInterval(typeTimer); clearInterval(blinkTimer);
  let h = `<span class="tag">Fiske</span><h2>${esc(n.name)}</h2>`;
  if (fz.phase === 'val'){
    fixBait(fz);
    const tool = (id, name) => `<button class="btn${fz.redskap === id ? '' : ' alt'}" type="button" data-redskap="${id}">${esc(name)}</button>`;
    const pick = id => `<button class="btn${fz.agn === id ? '' : ' alt'}" type="button" data-agn="${id}">${esc(SAKER[id].namn)}${SAKER[id].antal ? ` (${S.agnLager[id]})` : ''}</button>`;
    // the baits only for a rod (Peter 2026-10-22), the special things only where they can be used
    const baits = myBaits(fz.redskap), locks = locksHere(fz), noFly = fz.redskap === 'flugspo' && !fz.agn;
    h += `<p>${esc(T.valj)}</p><div class="panel-body">
      <div><p class="sub">Redskap</p><div class="roads">${myTools().map(id => toolsAt(fz.plats).includes(id) ? tool(id, SAKER[id].namn) : `<button class="btn alt locked" type="button" data-ejhar="1">${esc(SAKER[id].namn)}</button>`).join('')}</div></div>
      ${baits.length ? `<div><p class="sub">${esc(T.agn)}</p><div class="roads">${baits.map(pick).join('')}</div></div>` : ''}
      ${locks.length ? `<div><p class="sub">${esc(T.lockbete)}</p><div class="roads">${locks.map(pick).join('')}</div></div>` : ''}
      ${noFly ? `<p class="sub" style="text-transform:none;letter-spacing:0">${esc(T.ingaFlugor)}</p>` : ''}
      <div class="roads">${noFly ? '' : `<button class="btn" type="button" data-kasta="1">${esc(SATT(fz).kasta)}</button>`}<button class="btn alt" type="button" data-back="1">${esc(T.tillbaka)}</button></div></div>`;
  } else if (fz.phase === 'vanta' || fz.phase === 'nu'){
    const s = SATT(fz), still = isRod(fz.redskap) ? `<img class="float pix" src="${iconURL(FLOAT, 3)}" alt="">` : `<img class="float pix" src="${iconURL(BUBBLES, 3)}" alt="">`;
    // the same layout as the fight below (text of a fixed height, the pond, room for the line meter, the button), so the button
    // stays in the same place when it bites and when the fight starts (Peter 2026-10-26)
    h += `<p aria-live="polite" class="fisk-text">${esc(fz.phase === 'nu' ? s.nu : s.vanta)}</p><div class="panel-body">
      <div class="pond${fz.phase === 'nu' ? ' dip' : ''}">${fz.phase === 'nu' ? `<img class="splash pix" src="${iconURL(SPLASH, 3)}" alt="">` : still}</div>
      <div class="meter kamp-mat" style="visibility:hidden" aria-hidden="true"><div class="bar"><i></i></div><span>${esc(T.linan)}</span></div>
      <div class="roads"><button class="btn veva" type="button" data-dra="1">${esc(s.dra)}</button></div></div>`;
  } else if (fz.phase === 'kamp'){
    // the fish is a shadow under the water until it is landed; the line runs from the shore (left) to its mouth
    h += `<p aria-live="polite" class="kamp-text fisk-text">${esc(T.kamp)}</p><div class="panel-body">
      <div class="pond kamp"><span class="lina"></span><img class="fisk pix" src="${fishIcon(fz.kamp.id)}" alt=""></div>
      <div class="meter kamp-mat"><div class="bar"><i></i></div><span>${esc(T.linan)}</span></div>
      <div class="roads"><button class="btn veva" type="button" data-veva="1">${esc(T.veva)}</button></div></div>`;
  } else {
    h += `<p>${esc(fz.miss)}</p><div class="panel-body"><div class="roads"><button class="btn" type="button" data-igen="1">${esc(T.igen)}</button><button class="btn alt" type="button" data-back="1">${esc(T.tillbaka)}</button></div></div>`;
  }
  panel.innerHTML = h;
  if (fz.phase === 'kamp') drawFight();
}
// The ordinary fish this tool can take at this place (fiske.fangar). fiske.max of each go in the book.
const MAXFISK = FISKE.max || 99;
const maxOf = id => FISKE.fiskar[id].max || MAXFISK;   // a fish of its own kind (Gammelgäddan) goes in the book once
// at night some places have fish that only swim in the dark (fiske.platser fiskarNatt)
const placeFish = plats => { const p = FISKE.platser[plats]; return S.natt && p.fiskarNatt ? [...p.fiskar, ...p.fiskarNatt] : p.fiskar; };
const catchList = fz => { const can = FISKE.fangar && FISKE.fangar[fz.redskap]; return placeFish(fz.plats).filter(id => !can || can.includes(id)); };

/* ---------- hoppande fisk ---------- */
// A fish jumps now and then in the water by a fishing place while there is a kind there that he has not caught and can take
// with what he has (newFishAt), a hint that there is something new to fetch (Peter 2026-11-14). It is an effect in the water
// like the ship and the stars, not a figure. It goes up in an arc, splashes, and a small plop is heard when it lands on the
// screen (if the sound effects are on). Also in the lake of a level with fishing (the cave), close to him.
// The test checks that every fishing place has water close by where a fish can jump.
const JUMPER = sprite(["o...oooo..", "oo.obbbbo.", ".ooowwwwko", "oo.owwwwo.", "o...oooo.."],
  { o: '#3a4466', b: '#8b9bb4', w: '#c0cbdc', k: '#262b44' });
const JUMP_MS = 850, JUMP_AGAIN = [5000, 10000], JUMP_W = 12, JUMP_H = 9;
const JUMPS = [], jumpNext = {};
// water with room to jump to one side: by a place on the map the water nearest to it (within 7 tiles, not under the plate),
// in a level within 6 tiles of him
function jumpSpot(id, L){
  const wet = L ? (x, y) => lvCell(x, y) === '~' : (x, y) => !!M[y] && M[y][x] === 'w' && seenAt(x, y);
  const c = L ? { x: Math.round(boy.x / TS), y: Math.round(boy.y / TS) } : NODES[id], R = L ? 6 : 7, spots = [];
  for (let y = Math.floor(c.y - R); y <= c.y + R; y++) for (let x = Math.floor(c.x - R); x <= c.x + R; x++){
    const d = Math.hypot(x - c.x, y - c.y);
    if (d > R || (!L && d < 1.5) || !wet(x, y)) continue;
    for (const dir of [1, -1]) if (wet(x + dir, y)) spots.push({ x: x*TS + 8 - dir * JUMP_W / 2, y: y*TS + 10, dir, d });
  }
  const near = spots.filter(s => L || s.d <= Math.min(...spots.map(t => t.d)) + 2);
  return near.length ? near[Math.floor(Math.random() * near.length)] : null;
}
const splash = (x, y, n) => {
  FX.push({ k: 'ring', x, y, vx: 0, vy: 0, t: 0, life: .7 });
  for (let i = 0; i < n; i++) FX.push({ k: 'spark', x: x + (Math.random() - .5) * 4, y, vx: (Math.random() - .5) * 30, vy: -22 - Math.random() * 20, t: 0, life: .4 + Math.random() * .2, col: Math.random() < .5 ? '#ffffff' : '#c0eaff' });
};
const onScreen = (x, y) => x > cam.x - 8 && x < cam.x + viewW + 8 && y > cam.y - 8 && y < cam.y + viewH + 8;
function drawJumps(now, L){
  // which water can have a fish now: the fishing places on the map he can see, or the lake of this level
  const places = L ? (L.def.fiske ? [L.def.fiske] : []) : Object.keys(FISKE.platser).filter(id => NODES[id] && nodeShown(id) && !pondHidden(id));
  for (const id of places){
    const k = (L ? 'bana:' : '') + id;
    if (!jumpNext[k]){ jumpNext[k] = now + 1500 + Math.random() * 3500; continue; }
    if (now < jumpNext[k]) continue;
    jumpNext[k] = now + JUMP_AGAIN[0] + Math.random() * (JUMP_AGAIN[1] - JUMP_AGAIN[0]);
    const at = newFishAt(id) && jumpSpot(id, L);
    if (!at) continue;
    JUMPS.push({ ...at, t0: now, L: !!L });
    splash(at.x, at.y, 3);
  }
  for (let i = JUMPS.length - 1; i >= 0; i--){
    const j = JUMPS[i], p = (now - j.t0) / JUMP_MS;
    if (j.L !== !!L){ JUMPS.splice(i, 1); continue; }   // he went into a level or came out of one
    if (p >= 1){
      JUMPS.splice(i, 1);
      const ex = j.x + j.dir * JUMP_W;
      splash(ex, j.y, 6);
      if (window.Musik && Musik.plopp && onScreen(ex, j.y)) Musik.plopp(Math.max(.3, 1 - Math.hypot(ex - boy.x - 8, j.y - boy.y - 8) / (12 * TS)));
      continue;
    }
    // up in an arc and down again, the nose along the way it moves; in and out of the water it is half seen
    const x = j.x + j.dir * JUMP_W * p, y = j.y - JUMP_H * Math.sin(Math.PI * p);
    ctx.save();
    ctx.globalAlpha = Math.min(1, p * 5, (1 - p) * 5);
    ctx.translate(Math.round(x), Math.round(y));
    if (j.dir < 0) ctx.scale(-1, 1);
    ctx.rotate(Math.atan2(-JUMP_H * Math.PI * Math.cos(Math.PI * p), JUMP_W));
    ctx.drawImage(JUMPER, -5, -3);
    ctx.restore();
  }
}
// what bites with this bait: the list of a place repeats a fish as many times as it is common there, and the bait makes a kind
// some times more common (gillar) or keeps it away (nej). A thing for an animal takes no ordinary fish.
const bites = fz => {
  const b = SAKER[fz.agn];
  if (b && b.typ === 'lock') return [];
  // a fish can bite only on one bait (bara) and be rare (sallan), like Gammelgäddan (2026-10-25). A fish of its own kind
  // (max, Gammelgäddan and Månkungen) never bites again once it is in the book (Peter 2026-12-03)
  return catchList(fz).filter(id => (!FISKE.fiskar[id].bara || FISKE.fiskar[id].bara === fz.agn) && !(FISKE.fiskar[id].max && (S.fiskbok[id] || 0) >= FISKE.fiskar[id].max))
    .map(id => ({ id, w: (!b ? 1 : (b.nej || []).includes(id) ? 0 : (b.gillar || {})[id] || 1) * (FISKE.fiskar[id].sallan || 1) })).filter(e => e.w > 0);
};
const pickW = l => { let x = Math.random() * l.reduce((a, e) => a + e.w, 0); for (const e of l){ x -= e.w; if (x < 0) return e.id; } return l[l.length - 1].id; };
function cast(){
  const fz = fishing, s = SATT(fz), T = FISKE.texter;
  // a place is never fished out: with three of a kind there is still a heavier one to catch (rekord)
  fz.phase = 'vanta'; renderFishing();
  // each place has its own wait (fiske.platser vanta: shortest and longest, ms): quick in the rapids, slow in the reeds
  const [lo, hi] = FISKE.platser[fz.plats].vanta || [1500, 4000];
  const wait = lo + Math.random() * (hi - lo);
  // nothing here takes this bait, or this tool takes nothing here: it never bites, and he is told why
  if (!animalRule(fz) && !bites(fz).length){
    fz.timers.push(setTimeout(() => miss(catchList(fz).length && fz.agn ? T.ingetPaAgn.replace('{agn}', nameIn(fz.agn)) : T.ingetHar), wait));
    return;
  }
  fz.timers.push(setTimeout(() => { fz.phase = 'nu'; buzz([70, 50, 70]); renderFishing(); }, wait));
  fz.timers.push(setTimeout(() => { if (fz.phase === 'nu') miss(s.sent); }, wait + 1100));
}
// The phone vibrates while he fishes (Peter 2026-10-28): when it bites, when the fish pulls or jumps, when the line is close to
// snapping, when it snaps and when the fish or an animal is landed. Only where the browser can (Android; iPhones cannot).
const buzz = p => { try { if (navigator.vibrate && wanted(VIB_KEY)) navigator.vibrate(p); } catch (e) { /* no vibration here */ } };
function miss(text){ const fz = fishing; fz.timers.forEach(clearTimeout); fz.timers = []; clearInterval(fz.loop); fz.loop = 0; fz.kamp = null; fz.phase = 'miss'; fz.miss = text; renderFishing(); }
// the line snaps: the fish is gone, and a lure (tappas) goes with it
function snap(){
  const fz = fishing, b = SAKER[fz.agn];
  if (!b || !b.tappas){ buzz(400); return miss(FISKE.texter.brast); }
  const name = nameIn(fz.agn);
  buzz(400);
  S.saker = S.saker.filter(x => x !== fz.agn); fz.agn = 'mask'; renderPack(); saveSoon();
  miss(FISKE.texter.brastDrag.replace('{agn}', name));
}
function pull(){
  const fz = fishing, s = SATT(fz);
  if (fz.phase !== 'nu') return miss(s.tidigt);
  fz.timers.forEach(clearTimeout); fz.timers = [];
  // the thing for an animal is used up when the animal comes
  const rule = animalRule(fz);
  if (rule){
    const it = SAKER[fz.agn];
    if (it && it.antal) S.agnLager[fz.agn] = Math.max(0, (S.agnLager[fz.agn] || 0) - 1); else if (it && !it.alltid) S.agnAnvant.push(fz.agn);
    renderPack();
    sparkle(boy.x + 8, boy.y + 2, 20, '#2ce8f5');
    buzz([120, 60, 120, 60, 350]);
    // a lure can have its own text (textAgn), like Linnea's cheese, which does not shine (Peter 2026-11-30)
    stopFishing(); giveAnimal(rule.djur, (rule.textAgn || {})[fz.agn] || rule.text, () => showNode());
    return saveSoon();
  }
  const finds = (FISKE.fynd || []).filter(id => !fyndUppe(id) && (!FISKE.fyndPlatser || !FISKE.fyndPlatser[id] || FISKE.fyndPlatser[id].includes(fz.plats)));
  if (finds.length && Math.random() < .2){
    const id = finds[Math.floor(Math.random() * finds.length)]; S.saker.push(id); renderPack(); saveSoon(); stopFishing();
    sparkle(boy.x + 8, boy.y + 2, 20, '#2ce8f5');
    // the picture of what it is: the find gem, or the hat for clothes
    return openModal([{ icon: itemPicture(id), title: SAKER[id].namn, text: `${s.fynd} ${SAKER[id].text}`, reward: SAKER[id].typ === 'klader' ? wearText(id) : 'Lades i väskan.', button: 'Till kartan' }], () => showNode());
  }
  // a kind he has not caught is a little more likely
  const list = bites(fz), fresh = list.filter(e => S.fiskbok[e.id] === undefined && !FISKE.fiskar[e.id].sallan);
  const id = pickW(fresh.length && Math.random() < .35 ? fresh : list), b = SAKER[fz.agn];
  const kg = weigh(id, b && b.stor);
  if (isRod(fz.redskap) && FISKE.fiskar[id].kamp) return startFight(id, kg);
  land(id, kg);
}
// Every fish gets a weight within its kind (fiske.fiskar vikt, kg). Most are small, a big one is rare; with a bait for big fish
// (saker stor) a big one is more common.
const weigh = (id, big) => { const [lo, hi] = FISKE.fiskar[id].vikt; return Math.round((lo + (hi - lo) * Math.random() ** (big ? 1.2 : 2)) * 100) / 100; };
const kgText = kg => kg.toFixed(2).replace('.', ',');
// The fish is up: into the fish book (three of a kind), and the heaviest of each kind is his record (S.rekord). A fourth
// of a kind goes back into the water, but if it is heavier its weight is still written in.
function land(id, kg){
  const fz = fishing, fish = FISKE.fiskar[id], T = FISKE.texter;
  buzz([80, 60, 80, 60, 220]);
  // a bait from a pack is used up when the fish is landed, not when it gets away
  if (SAKER[fz.agn] && SAKER[fz.agn].antal){ S.agnLager[fz.agn]--; renderPack(); }
  sparkle(boy.x + 8, boy.y + 2, 20, '#2ce8f5');
  const rec = S.rekord[id], best = rec === undefined || kg > rec;
  if (best) S.rekord[id] = kg;
  let step;
  if ((S.fiskbok[id] || 0) >= maxOf(id)){
    step = { icon: catchIcon(id), title: fish.namn, text: best ? T.tillbakaRekord : T.tillbaka3, reward: best ? `${kgText(kg)} kg. Nytt rekord!` : `${kgText(kg)} kg. Ditt rekord är ${kgText(rec)} kg.`, button: 'Till kartan' };
  } else {
    const isNew = S.fiskbok[id] === undefined; S.fiskbok[id] = (S.fiskbok[id] || 0) + 1;
    if (isNew && window.Musik && Musik.jingel) Musik.jingel('fisk');   // a new fish in the fish book has its own jingle (Peter 2026-10-26)
    step = { icon: catchIcon(id), title: fish.namn, text: fish.text, reward: `${kgText(kg)} kg. ${isNew ? 'Ny i fiskboken.' : `${best ? 'Nytt rekord! ' : ''}Du har fått ${S.fiskbok[id]} sådana nu.`}`, button: 'Till kartan' };
  }
  renderFishBook(); saveSoon(); stopFishing();
  openModal([step], () => showNode());
}

/* ---------- kampen ---------- */
// A fish on a rod fights (fiske.kamp). Each turn of the reel (Veva) brings it a bit closer and tightens the line, and the line
// slackens by itself. After a rest the fish may pull (or jump, for the trout): first it gets ready for a short while (Akta!),
// then the line tightens by itself and a turn tightens it much more, so he has to wait. Turning faster than five times a
// second jerks the line too (and says so). A full line snaps. A fish he stops reeling for a long while slips off the hook.
// The turns needed are a base for the way it fights plus a number per kg, so a big fish takes long (Peter 2026-10-22): a small
// roach is up in a second or two, a pike of 6 kg takes about 17 seconds. The numbers were tried out in a simulation with a
// child's reaction time: waiting when it gets ready lands every fish, wild tapping only the smallest.
const LINA = { tryck: .16, slapp: .45, drar: .2, hopp: .4, fort: 200, ryck: .1, akta: 450 };
function startFight(id, kg){
  const fz = fishing, f = FISKE.fiskar[id], K = FISKE.kamp[f.kamp], [lo, hi] = f.vikt, q = (kg - lo) / (hi - lo);
  const t = performance.now();
  fz.kamp = { id, kg, q, K, need: Math.round(K.tryck + kg * K.perKg), dist: 1, line: .15, start: t, state: 'vilar', until: t + 700 + Math.random() * 600, last: t, tapped: t, prev: 0, fast: 0 };
  fz.phase = 'kamp'; renderFishing();
  fz.loop = setInterval(fightTick, 50);
}
function fightTick(){
  const fz = fishing, k = fz && fz.kamp; if (!k) return;
  const t = performance.now(), dt = Math.min(.1, (t - k.last) / 1000); k.last = t;
  if (t > k.until){
    if (k.state === 'vilar' && Math.random() < k.K.drar){ k.state = 'akta'; k.until = t + LINA.akta; }
    else if (k.state === 'akta'){ k.state = k.K.hopp ? 'hoppar' : 'drar'; k.until = t + (k.K.hopp ? 500 + Math.random() * 300 : 700 + Math.random() * 600); }
    else { k.state = 'vilar'; k.until = t + 900 + Math.random() * 900; }
    if (k.state === 'drar') buzz(250); else if (k.state === 'hoppar') buzz([40, 40, 40, 40, 40]);
  }
  if (k.state === 'drar'){ k.line += k.K.kraft * dt; k.dist = Math.min(1.3, k.dist + .05 * dt); }
  k.line = Math.max(0, k.line - LINA.slapp * dt);
  if (k.line >= 1) return snap();
  if (t - k.tapped > 6000) return miss(FISKE.texter.loss);
  drawFight();
}
function veva(){
  const fz = fishing, k = fz && fz.kamp; if (!k) return;
  const t = performance.now(), fast = t - k.prev < LINA.fort;
  k.tapped = k.prev = t; if (fast) k.fast = t;
  k.line += LINA.tryck + (k.state === 'drar' ? LINA.drar : k.state === 'hoppar' ? LINA.hopp : 0) + (fast ? LINA.ryck : 0);
  buzz(k.line > .8 ? 45 : 12);   // a tick on each turn of the reel, harder when the line is about to snap
  k.dist -= (k.state === 'vilar' || k.state === 'akta' ? 1 : .5) / k.need;
  if (k.line >= 1) return snap();
  if (k.dist <= 0){ clearInterval(fz.loop); fz.loop = 0; fz.kamp = null; return land(k.id, k.kg); }
  drawFight();
}
function drawFight(){
  const k = fishing && fishing.kamp, pond = panel.querySelector('.pond.kamp'); if (!k || !pond) return;
  const T = FISKE.texter, fish = pond.querySelector('.fisk'), x = 6 + Math.min(1.3, k.dist) / 1.3 * (pond.clientWidth - fish.offsetWidth - 12);
  if (!fish.style.width && fish.naturalWidth) fish.style.width = Math.round(fish.naturalWidth * (.8 + .6 * k.q)) + 'px';
  const y = (pond.clientHeight - fish.offsetHeight) / 2;
  fish.style.left = x + 'px'; fish.style.top = y + 'px';
  Object.assign(pond.querySelector('.lina').style, { width: x + 'px', top: Math.round(y + fish.offsetHeight * .45) + 'px' });
  pond.className = 'pond kamp ' + k.state;
  const bar = panel.querySelector('.kamp-mat .bar');
  bar.querySelector('i').style.width = `calc(${Math.min(1, k.line) * 100}% - 4px)`;
  bar.className = 'bar' + (k.line > .8 ? ' rod' : k.line > .55 ? ' gul' : ' gron');
  const now = performance.now(), first = now - k.start < 1800 ? (k.q > .6 ? T.kampStor : T.kamp) : '';
  const text = k.state === 'akta' ? T.akta : k.state === 'drar' ? T.drar : k.state === 'hoppar' ? T.hoppar : now - k.fast < 900 ? T.forFort : first || T.vevaNu, p = panel.querySelector('.kamp-text');
  if (p.textContent !== text) p.textContent = text;
}
// Each fish in the book has its own picture (CATCH), at its own size so the long pike is not squeezed
const FISH_ICON = {};
const fishIcon = id => FISH_ICON[id] || (FISH_ICON[id] = iconURL(CATCH[id] || FISH, 3));
function renderFishBook(){
  renderRumors();
  const ids = Object.keys(FISKE.fiskar).filter(id => S.fiskbok[id] !== undefined);
  const all = Object.keys(FISKE.fiskar), done = all.filter(id => (S.fiskbok[id] || 0) >= maxOf(id)).length;
  // the society's line wraps on its own: the name and what they want, and under it how far he has come (Peter 2026-10-24)
  const next = medals().find(m => done < m.sorter);
  const head = S.brevFiske ? `<li class="fs-head"><span><b>Fiskesällskapet</b> vill ha tre av varje sort.</span><span class="st">${done} av ${all.length} sorter klara${next ? `, medalj vid ${next.sorter}` : ''}</span></li>` : '';
  $('#fishbook').innerHTML = head + (ids.length
    ? pageOf('fish', ids).map(id => `<li><span class="fishico"><img class="pix" src="${fishIcon(id)}" alt=""></span><span><b>${esc(FISKE.fiskar[id].namn)}</b> ${esc(FISKE.fiskar[id].text)}${S.rekord[id] !== undefined ? ` <span class="rek">Rekord ${kgText(S.rekord[id])} kg</span>` : ''}</span><span class="st">${S.fiskbok[id] || 0} / ${maxOf(id)}</span></li>`).join('')
    : '<li><span>Inga fiskar ännu.</span></li>');
}

/* ---------- locka fram djur ---------- */
// Some animals come out at a place if he offers them something (berattelse.locka). The offer is used up like a bait.
// Måna is lured with a light (Peter 2026-11-30): ljus: true takes any of the lights in agn, which he holds up and keeps, and needs
// no rumour. natt: true is only at night (the others only by day), and villkor works as for letters (Måna after the night
// adventure on Ängen, so the lure is the second chance when he left without her).
const LOCKA = berattelse.locka || [];
const lureOn = r => !!r.natt === !!S.natt && villkorOk(r);
const lureBait = r => r.ljus ? r.agn.find(id => S.saker.includes(id)) : heard(r.rykten) && r.agn.find(id => myLocks().includes(id));
function lureBlock(r){
  if (S.djur.includes(r.djur) || !lureOn(r)) return '';
  const here = S.node === r.plats && !boy.route, has = !!lureBait(r);
  return `<div class="plot"><div><b>${esc(r.rubrik)}</b>${has ? '' : `<span>${esc(r.saknas)}</span>`}</div>${here && has ? `<button class="btn" type="button" data-locka="${r.djur}">${esc(r.knapp)}</button>` : ''}</div>`;
}
function lure(djurId){
  const r = LOCKA.find(x => x.djur === djurId), bait = r && lureOn(r) && lureBait(r);
  if (!bait || S.djur.includes(djurId)) return;
  if (!r.ljus) S.agnAnvant.push(bait);
  renderPack();
  giveAnimal(djurId, r.text, () => showNode());
}

/* ---------- guldbiljetter ---------- */
// A rune read to more than 90 % gives a golden ticket. It lies in a golden chest at the school until he opens it there.
// The tickets are swapped for something real; Peter says when one has been used (biljettAnvand in handelser.json).
const CHEST_AT = { x: 15, y: 23, node: 'skola' };
let chestOpening = 0, chestGlitter = 0;
const allTickets = () => S.log.filter(e => e.typ === 'runa' && e.biljett);
const pendingTickets = () => allTickets().filter(e => !S.kistor.includes(e.id));
function openChest(){
  const t = pendingTickets()[0]; if (!t || chestOpening) return;
  chestOpening = performance.now();
  setTimeout(() => sparkle(CHEST_AT.x*TS + 8, CHEST_AT.y*TS + 4, 34), 650);
  setTimeout(() => {
    S.kistor.push(t.id); chestOpening = 0; saveSoon(); renderTickets();
    openModal([{ icon: TICKET_BIG, title: 'En guldbiljett', text: `Kistan var full av guldglitter, och överst låg en guldbiljett från runan i ${t.amne}. Den kan växlas mot något riktigt hos mamma eller pappa.`, button: 'Ta biljetten' }],
      () => { if (current && current.type === 'node') showNode(); });
  }, 1100);
}
function renderTickets(){
  const mine = allTickets().filter(e => S.kistor.includes(e.id)), waiting = pendingTickets().length;
  $('#tickets').innerHTML = (waiting ? `<li><span><b>En guldkista väntar vid Skolan.</b></span></li>` : '')
    + mine.map(e => `<li><img class="pix" src="${TICKET_URL}" alt=""><span><b>Guldbiljett</b> runan i ${esc(e.amne)}</span><span class="st">${e.biljettAnvand ? 'Använd' : 'Oanvänd'}</span></li>`).join('')
    + (!waiting && !mine.length ? '<li><span>Inga guldbiljetter än. En runa som tolkas till över 90 % ger en.</span></li>' : '');
}

// Made-up runes and scrolls for trying things out (the buttons under Debug)
function addTest(){
  stopSaving();
  const t = SAMPLE_TESTS[S.testIdx % SAMPLE_TESTS.length]; S.testIdx++;
  const procent = Math.round(t.p / t.max * 100);
  const prev = [...S.log].reverse().find(r => r.typ === 'runa' && r.amne === t.subj && r.procent != null);
  const st = starsFor(procent);
  const bonus = prev && procent > prev.procent ? 1 : 0;
  const before = S.stars;
  S.log.push({ typ: 'runa', id: 'prov-' + S.testIdx, amne: t.subj, procent, stjarnor: st, bonus, biljett: procent > 90 });
  S.stars += st + bonus;
  updateHud('stars'); renderLog(true); renderTickets(); if (window.Musik && Musik.jingel) Musik.jingel('stjarnor');
  const opened = GATES.filter(g => before < g.req && S.stars >= g.req);
  let msg = `Runa i ${t.subj}: ${procent} % tolkat ger ${st + bonus} ${st + bonus === 1 ? 'stjärna' : 'stjärnor'}${bonus ? ', med bonus för förbättring' : ''}.`;
  if (opened.length){
    const now = performance.now();
    opened.forEach((g, i) => { gateAnim.set(g, now + i * 300); setTimeout(() => sparkle(g.x*TS + 8, g.y*TS + 4, 26), 600 + i * 300); });
    focusGate(opened[0]); cam.focus.until = performance.now() + 2600;
    msg += ` En port öppnades!`;
    showMap();
    hideHint();
  }
  toast(msg);
  renderPanel(current && (current.type === 'gate' || current.type === 'dialog') ? current : (boy.route ? current : { type: 'node', id: S.node }));
}
function addSheet(){
  stopSaving();
  const mb = berattelse.exempel.mattebladRatt; const right = mb.min + Math.floor(Math.random() * (mb.max - mb.min + 1));
  S.coins += right; S.log.push({ typ: 'rulle', ratt: right, av: mb.max, stoft: right }); updateHud('coins'); renderLog(true); if (window.Musik && Musik.jingel) Musik.jingel('stoft');
  toast(`Pergamentrulle: ${right} rätt ger ${right} stjärnstoft.`);
  if (current && current.type !== 'walk') renderPanel(current);
}
$('#btnTest').addEventListener('click', addTest);
$('#btnSheet').addEventListener('click', addSheet);
// The debug buttons only show with ?debug in the address (Peter 2026-10-20), so the real map has no test buttons
$('#debugToggle').hidden = !new URLSearchParams(location.search).has('debug');
// Debug: give things. "Ge sak" lists every thing he has not got, a tap gives it. Animals are put straight in the book.
function debugGive(id){
  const it = SAKER[id]; if (!it) return;
  if (it.typ === 'djur'){ if (!S.djur.includes(it.djur)){ S.djur.push(it.djur); if (S.fram.length < MAX_FRAM) S.fram.push(it.djur); } }
  else if (it.antal) S.agnLager[id] = (S.agnLager[id] || 0) + it.antal;
  else if (!it.alltid && !S.saker.includes(id)){ S.saker.push(id); gotThing(id); }
  if (S.agnAnvant.includes(id)) S.agnAnvant = S.agnAnvant.filter(x => x !== id);
}
// The list is grouped by category (as in the bag, then the animals) and can be searched by name
let giveSearch = '';
function giveList(){
  const q = giveSearch.trim().toLowerCase();
  const left = Object.keys(SAKER).filter(id => (SAKER[id].typ === 'djur' ? !S.djur.includes(SAKER[id].djur) : SAKER[id].alltid ? false : SAKER[id].antal || !S.saker.includes(id) || S.agnAnvant.includes(id)) && (!q || SAKER[id].namn.toLowerCase().includes(q)));
  const groups = [...KAT_ORDER, 'djur'].map(k => [k, left.filter(id => (SAKER[id].typ === 'djur' ? 'djur' : katOf(id)) === k)]).filter(([, ids]) => ids.length);
  $('#giveList').innerHTML = groups.map(([k, ids]) => `<p class="sub">${k === 'djur' ? 'Djur' : KAT[k].namn}</p><div class="roads">${ids.map(id => `<button class="btn alt" type="button" data-ge="${id}">${esc(SAKER[id].namn)}</button>`).join('')}</div>`).join('') || '<p>Inget att ge.</p>';
}
function showGive(){
  current = { type: 'give' };
  panel.innerHTML = `<span class="tag">Debug</span><h2>Ge sak</h2><div class="panel-body"><input id="giveSearch" type="search" placeholder="Sök sak" autocomplete="off" style="font:inherit;font-size:10px;padding:6px 8px;background:var(--night);color:var(--text);border:2px solid var(--slate)" value="${esc(giveSearch)}"><div id="giveList"></div><div class="roads"><button class="btn" type="button" data-back="1">Tillbaka</button></div></div>`;
  $('#giveSearch').addEventListener('input', e => { giveSearch = e.target.value; giveList(); });
  giveList();
}
panel.addEventListener('click', ev => { const b = ev.target.closest('button[data-ge]'); if (!b) return; debugGive(b.dataset.ge); renderPack(); renderBook(); toast(`${SAKER[b.dataset.ge].namn} lades till.`); giveList(); });
$('#btnGeRykten').addEventListener('click', () => {
  const keys = [...Object.keys(SAKER).filter(id => SAKER[id].rykte).map(id => 'sak:' + id),
    ...Object.entries(berattelse.platser).flatMap(([id, p]) => [p.rykte && `plats:${id}:dag`, p.rykteNatt && `plats:${id}:natt`].filter(Boolean)),
    ...Object.keys(berattelse.rykten || {}).map(id => 'rykte:' + id)];
  for (const k of keys) if (!S.rykten.includes(k)) S.rykten.push(k);
  renderRumors(); toast('Alla rykten lades i listan.');
});
$('#btnGeFisk').addEventListener('click', () => { for (const id in FISKE.fiskar){ S.fiskbok[id] = Math.min(maxOf(id), (S.fiskbok[id] || 0) + 1); S.rekord[id] = Math.max(S.rekord[id] || 0, weigh(id)); } renderFishBook(); toast('En av varje fisk lades i fiskboken.'); });
$('#btnGe').addEventListener('click', showGive);
$('#btnGeAlla').addEventListener('click', () => { for (const id in SAKER) if (SAKER[id].typ !== 'djur') debugGive(id); renderPack(); toast('Alla saker lades i väskan.'); });
// five more kinds in the fish book, as many of each as it asks, to try the medals (Peter 2026-11-15)
$('#btnFemFisk').addEventListener('click', () => {
  Object.keys(FISKE.fiskar).filter(id => (S.fiskbok[id] || 0) < maxOf(id)).slice(0, 5).forEach(id => { S.fiskbok[id] = maxOf(id); });
  renderFishBook(); toast(`${kindsDone()} sorter är klara i fiskboken.`);
  if (current && current.type !== 'walk' && current.type !== 'dialog') renderPanel(current);
});
$('#btnGeDjur').addEventListener('click', () => { for (const id in SAKER) if (SAKER[id].typ === 'djur') debugGive(id); for (const id in berattelse.djur) if (!S.djur.includes(id)) S.djur.push(id); renderBook(); toast('Alla djur skrevs in i djurboken.'); });
$('#btnNasta').addEventListener('click', () => { if (window.Musik){ if (!Musik.spelar){ musicSync(); Musik.start(); musicButton(); } else Musik.nasta(); } });
// Debug: which song is playing
if (new URLSearchParams(location.search).has('debug')) setInterval(() => { $('#debugLat').textContent = window.Musik && Musik.spelar ? `Spelar: ${Musik.lat}` : 'Musiken är av'; }, 500);
// Debug: switch day and night at once, without sleeping in Hemmet
const nattLabel = () => { $('#btnNatt').textContent = S.natt ? 'Dag' : 'Natt'; };
$('#btnNatt').addEventListener('click', () => { S.natt = !S.natt; musicSync(); showNode(); nattLabel(); });
// Stjärnväktarnas second letter waits in Hemmet again: their first letter counts as read, and it turns night so that the
// meeting in the tower can be tried once the letter is taken
$('#btnVaktarbrev').addEventListener('click', () => {
  S.brev2 = true; S.brevTagna = S.brevTagna.filter(k => k !== 'vaktarna2'); renderLetters();
  if (!S.natt){ S.natt = true; musicSync(); nattLabel(); }
  showNode(); toast('Stjärnväktarnas andra brev ligger på trappan i Hemmet.');
});
// Straight to Pärltornet, with the pipe painted and the blue and the gold star over the tower
$('#btnParla').addEventListener('click', () => {
  if (LEVEL || FLIGHT || BRUNN_SCENE || RESA || RORSCEN || !PIPE) return;
  if (!S.brunnen) S.brunnen = { fynd: 'glittersten' };
  if (!S.guldbrunnen) S.guldbrunnen = { fynd: 'guldring' };
  S.ror = true; for (const id of [PIPE.plats, PIPE.till]) if (!S.hittat.includes(id)) S.hittat.push(id);
  dlg = null; boy.route = null; S.node = PIPE.till; placeBoy(PIPE.till); buildTerrain();
  lastRevealKey = ''; cam.focus = null; cam.follow = true; showNode(); showMap();
});
const DEBUG_LABEL = ['Debug: av', 'Debug: bygg A, ingen dimma', 'Debug: bygg B, ingen dimma', 'Debug: tomma tomter, ingen dimma'];
$('#btnDebug').addEventListener('click', () => {
  DEBUG.mode = (DEBUG.mode + 1) % DEBUG_LABEL.length;
  buildTerrain();
  $('#btnDebug').textContent = DEBUG_LABEL[DEBUG.mode];
  $('#debugBtns').hidden = DEBUG.mode === 0;
  if (current && current.type !== 'walk' && current.type !== 'dialog') renderPanel(current);
});
// The letters in the collection: the queen's, and Stjärnväktarnas, Fiskesällskapets and its medal letters once he has picked
// them up. Tapped like the runes.
const ENVELOPE = sprite(["oooooooooooo", "owwwwwwwwwwo", "oowwwwwwwwoo", "owowwwwwwowo", "owwowwwwowwo", "owwwoyyowwwo", "owwwwyywwwwo", "owwwwwwwwwwo", "oooooooooooo"], { o:'#3f2631', w:'#ead4aa', y:'#e43b44' });
function renderLetters(){
  const list = [{ id: 'drottningen', namn: 'Drottningens brev', text: 'Om djuren som gömmer sig i Glimmerdal.' }];
  if (S.brev2 && V) list.push({ id: 'stjarnvaktarna', namn: V.titel, text: 'Förseglat med en silverstjärna med ett öga.' });
  if (S.brevFiske && FS) list.push({ id: 'fiskesallskapet', namn: FS.titel, text: 'Fäst på tältduken bakom lägerelden.' });
  medals().slice(0, S.medaljer || 0).forEach((m, i) => list.push({ id: 'medalj:' + i, namn: m.titel, text: m.lista }));
  S.brevTagna.filter(k => BREV[k]).forEach(k => list.push({ id: 'b:' + k, namn: BREV[k].titel, text: BREV[k].lista }));
  $('#letters').innerHTML = list.map(l => `<li class="readable" data-brev="${l.id}" role="button" tabindex="0" title="Läs brevet"><span><b>${esc(l.namn)}</b> ${esc(l.text)}</span></li>`).join('');
}
const openLetter = li => { if (!li) return; const id = li.dataset.brev; if (id === 'drottningen') showIntro(); else if (id === 'fiskesallskapet') readFishLetter(); else if (id.startsWith('medalj:')) readMedalLetter(+id.slice(7), false); else if (id.startsWith('b:')) readMapLetter(id.slice(2)); else readLetter2(); };
$('#letters').addEventListener('click', ev => openLetter(ev.target.closest('li[data-brev]')));
$('#letters').addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' '){ const li = ev.target.closest('li[data-brev]'); if (li){ ev.preventDefault(); openLetter(li); } } });

// The collection in six tabs (Peter 2026-10-30). A yellow dot on a tab when something new has come there since he last looked:
// a thing, an animal, a new kind of fish, a rune or scroll or ticket, a letter or a rumour. The open tab and what he has seen are
// kept in this browser only, never in his game, and in debug and looking mode only for this visit.
const FLIK_KEY = 'glimmerdal:flik', SETT_KEY = 'glimmerdal:sett';
const FLIK_COUNT = {
  saker: () => S.saker.length,
  djur: () => S.djur.length,
  fiskar: () => Object.keys(S.fiskbok).length,
  runor: () => S.log.length + S.kistor.length + pendingTickets().length,
  brev: () => 1 + (S.brev2 ? 1 : 0) + (S.brevFiske ? 1 : 0) + (S.medaljer || 0) + S.brevTagna.filter(k => BREV[k]).length,
  rykten: () => S.rykten.filter(rumorText).length,
};
const readStore = (key, fallback) => { if (TEST) return fallback; try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (e) { return fallback; } };
const writeStore = (key, v) => { if (!TEST) try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* only this time */ } };
let flik = readStore(FLIK_KEY, 'saker'), tabSeen = readStore(SETT_KEY, {});
const freshTabs = new Set();   // tabs first counted before his game had loaded
if (!FLIK_COUNT[flik]) flik = 'saker';
function updateTabs(){
  let changed = false;
  for (const [id, count] of Object.entries(FLIK_COUNT)){
    let n = 0; try { n = count(); } catch (e) { /* not loaded yet */ }
    // the first time, everything he has counts as seen; when something is used up or he starts again, the count goes down with it
    if (tabSeen[id] === undefined) freshTabs.add(id);
    if (tabSeen[id] === undefined || id === flik || tabSeen[id] > n){ if (tabSeen[id] !== n){ tabSeen[id] = n; changed = true; } }
    $(`#flik-${id} .ny`).hidden = n <= tabSeen[id];
  }
  $('#flik-djur [data-antal]').textContent = `${S.djur.length}/${Object.keys(berattelse.djur).length}`;
  $('#flik-fiskar [data-antal]').textContent = `${Object.keys(S.fiskbok).length}/${Object.keys(FISKE.fiskar).length}`;
  if (changed) writeStore(SETT_KEY, tabSeen);
}
// when his saved game has loaded, what was counted before it (an empty game) is counted again, so nothing old looks new
function tabsLoaded(){ for (const id of freshTabs) delete tabSeen[id]; freshTabs.clear(); updateTabs(); }
function openTab(id, focus){
  flik = id; writeStore(FLIK_KEY, id);
  for (const b of document.querySelectorAll('.flikar [data-flik]')){
    const on = b.dataset.flik === id;
    b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
    $('#sida-' + b.dataset.flik).hidden = !on;
    if (on && focus) b.focus();
  }
  updateTabs();
}
$('.flikar').addEventListener('click', ev => { const b = ev.target.closest('[data-flik]'); if (b) openTab(b.dataset.flik); });
$('.flikar').addEventListener('keydown', ev => {
  const ids = Object.keys(FLIK_COUNT), i = ids.indexOf(flik);
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
  if (step){ ev.preventDefault(); openTab(ids[(i + step + ids.length) % ids.length], true); }
});
// every list redraws itself when something changes, so the dots follow without each render knowing about the tabs
const tabWatch = new MutationObserver(() => updateTabs());
for (const id of ['pack', 'book', 'fishbook', 'log', 'tickets', 'letters', 'rykten']) tabWatch.observe($('#' + id), { childList: true });
openTab(flik);
$('#btnReset').addEventListener('click', () => {
  stopSaving(); restart(); toast('Kartan är återställd.');
  try { localStorage.removeItem(INTRO_KEY); } catch (e) { /* nothing to clear */ }
  showIntro();
});
function restart(){
  LEVEL = null; RESA = null; RORSCEN = null; ORBIT = 0; $('#dpad').hidden = true; boy.walking = false;
  S = START(); haveCount = -1; setPond(false); buildBoy(S.pa); boy.route = null; placeBoy(S.node); plotAnim.clear(); gateAnim.clear(); FX.length = 0; buildTerrain();
  lastRevealKey = ''; maskDirty = true; revealAround(boy.x + 8, boy.y + 8);
  cam.follow = true; cam.focus = null; centerOn(boy.x + 8, boy.y + 8, true);
  dlg = null; updateHud(); renderLog(); renderPack(); renderBook(); renderTickets(); renderFishBook(); renderLetters(); renderRumors(); showNode();
}

/* ---------- pekare ---------- */
let down = null;
cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, drag: false, id: e.pointerId }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => {
  if (!down) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y;
  if (!down.drag && Math.hypot(dx, dy) > 7){ down.drag = true; cam.follow = false; cam.focus = null; hideHint(); }
  if (down.drag){ const [x, y] = clampCam(down.cx - dx / scaleCss, down.cy - dy / scaleCss); cam.x = x; cam.y = y; }
});
cv.addEventListener('pointerup', e => {
  if (!down) return; const d = down; down = null;
  if (d.drag) return;
  const r = cv.getBoundingClientRect();
  const wx = (e.clientX - r.left) / scaleCss + cam.x, wy = (e.clientY - r.top) / scaleCss + cam.y;
  tapAt(wx, wy);
});
cv.addEventListener('pointercancel', () => { down = null; });
function tapAt(wx, wy){
  if (FLIGHT || RESA || RORSCEN) return;
  if (LEVEL) return levelWalkTo(Math.floor(wx / TS), Math.floor(wy / TS));
  const tx = Math.floor(wx / TS), ty = Math.floor(wy / TS);
  if (pendingTickets().length && tx === CHEST_AT.x && ty === CHEST_AT.y){ if (S.node === CHEST_AT.node && !boy.route) openChest(); else { walkTo(CHEST_AT.node); toast('Kistan står vid Skolan.'); } return; }
  for (const id in NODES){ const n = NODES[id]; if (nodeShown(id) && Math.abs(wx - (n.x*TS + 8)) < 13 && Math.abs(wy - (n.y*TS + 6)) < 14){ walkTo(id); return; } }
  for (const g of GATES){ if (gateShown(g) && tx === g.x && (ty === g.y || ty === g.y - 1)){ showGate(g); if (!gateOpen(g)) toast(`Porten öppnas vid ${g.req} stjärnor. Du har ${S.stars}.`); return; } }
  for (const p of PLOTS){ if (seenAt(p.x + 1, p.y + 1) && tx >= p.x && tx <= p.x + 2 && ty >= p.y - 1 && ty <= p.y + 2){ goPlot(p); return; } }
}
addEventListener('keydown', e => { if (fishing && (fishing.phase === 'vanta' || fishing.phase === 'nu') && (e.key === ' ' || e.key === 'Enter')){ e.preventDefault(); pull(); } });
cv.addEventListener('keydown', e => {
  const dirs = { ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0] };
  const d = dirs[e.key]; if (!d || boy.route || LEVEL || FLIGHT || RESA || RORSCEN) return;
  e.preventDefault();
  for (const ed of edgesOf(S.node)){
    const t = ed.a === S.node ? ed.tiles : [...ed.tiles].reverse();
    const [x0, y0] = t[0], [x1, y1] = t[1];
    if (Math.sign(x1 - x0) === d[0] && Math.sign(y1 - y0) === d[1]){
      const o = otherEnd(ed, S.node);
      if (edgeOpen(ed)) walkTo(o); else { showGate(ed.gate); focusGate(ed.gate); toast(`Porten öppnas vid ${ed.gate.req} stjärnor.`); }
      return;
    }
  }
});

/* ---------- start ---------- */
// The pictures of the icons. Made once, as soon as something needs them: on a device that remembers the password the runes and
// scrolls open before the map has started, and their story must not show an empty picture (Peter 2026-10-22).
function initIcons(){
  if (STAR_URL) return;
  STAR_URL = iconURL(STAR, 4); DUST_URL = iconURL(DUST, 4); LOCK_URL = iconURL(LOCK, 4); RUNE_URL = iconURL(RUNE, 4); SCROLL_URL = iconURL(SCROLL, 4);
  FISH_BIG = iconURL(FISH, 8); $('#icoFish').src = iconURL(FISH, 4); $('#icoLetter').src = iconURL(ENVELOPE, 3); $('#icoRykten').src = iconURL(RUMOR_ICO, 3);
  SHARD_URL = iconURL(SHARD, 4); SHARD_BIG = iconURL(SHARD, 8);
  TICKET_URL = iconURL(TICKET, 4); RUNE_BIG = iconURL(RUNE, 8); SCROLL_BIG = iconURL(SCROLL, 8); TICKET_BIG = iconURL(TICKET, 8); $('#icoTicket').src = TICKET_URL;
  const pil = iconURL(sprite(["...o...", "..oyo..", ".oyyyo.", "oyyyyyo", "ooooooo"], { o:'#3f2631', y:'#fee761' }), 3);
  document.querySelectorAll('img[data-pil]').forEach(im => { im.src = pil; });
  $('#icoRunes').src = RUNE_URL; $('#icoBag').src = iconURL(BAG, 4); $('#icoBook').src = iconURL(BOOK, 4);
  $('#logoStar').src = STAR_URL; $('#icoStar').src = STAR_URL; $('#icoCoin').src = DUST_URL;
  document.querySelectorAll('img[data-ico]').forEach(im => { im.src = im.dataset.ico === 'star' ? STAR_URL : DUST_URL; });
}
function start(data){
  if (data && data.S) S = data.S;
  placeBoy(S.node); lastRevealKey = ''; revealAround(boy.x + 8, boy.y + 8);
  initIcons();
  buildTerrain();
  resize(); centerOn(boy.x + 8, boy.y + 8, true);
  updateHud(); renderLog(); renderPack(); renderBook(); renderTickets(); renderFishBook(); showNode();
  musicButton(); musicSync(); renderLetters(); renderRumors();
  loadPortraitImages();
  if (!introSeen()) showIntro();
  requestAnimationFrame(t => { lastT = t; frame(t); });
}
Promise.all([tiles, ...Object.values(SETS)].map(im => im.decode().catch(() => {}))).then(() => start());
})().catch(err => {
  console.error(err);
  const h = document.getElementById('hint');
  if (h){ h.hidden = false; h.textContent = 'Kartan kunde inte laddas. Prova att ladda om sidan.'; }
});
