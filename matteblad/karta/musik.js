// Djuren i Glimmerdal: the music. A tiny chip synth in the browser (pulse waves, a triangle bass and noise drums, like an old
// game console) plays eight songs of our own: three for the day ("Glimmerdal", "Ängsdans" and "Morgondagg"), three for the
// night ("Månsken", "Nattugglan" and "Nattviol"), one for the caves ("Djupt nere") and one for the star room behind Kristallporten
// and the star's flight ("Droppsten", the old night song Stjärnnatt on an organ, Peter 2026-11-18). The songs of the day or of the
// night take turns. No sound files, nothing downloaded.
//
// A song is a list of bars. Each bar has a chord (the bass and the arpeggio are made from it) and a melody of 8 steps (eighth notes):
// a note such as "E5", "-" holds the note before, "." is a rest. The drums are a pattern of 8 steps per bar.
//
//   Musik.start()   starts (after a click, browsers do not allow sound before that)
//   Musik.stop()
//   Musik.effekter(true | false)   the sound effects (jingles, the flute, the fiddle, the wind) on or off, apart from the music
//   Musik.paus(true | false)   pauses while the page is hidden
//   Musik.natt(true | false)   switches between the songs of the day and the songs of the night
//   Musik.grotta(true | 'brunn' | false)   the cave song (Djupt nere) while he is in a level, 'brunn' Droppsten in the star
//                                          room and during the star's flight
//   Musik.jingel(sort)   a short tune when he gets something, 'djur' a longer one for a new animal, 'fisk' one for a new fish
//                        in the fish book, 'stjarnor' or 'stoft' for stars and stardust (the same) (only when the sound is on)
//   Musik.plopp(vol)   a small plop when a fish jumps and lands in the water, vol 0 to 1 (only when the sound is on)
//   Musik.trad(sort, mel)   the tree's melody: 'flojt', 'fiol' (Näcken), 'vind' (the wind in the oak) or 'borjan' (the flute
//                      before he has learnt it), returns its length. mel 'visa' plays Näckens visa instead (Peter 2026-12-15)
//   Musik.spela(ctx, dest, index, t0)   schedules one whole song on any AudioContext (also an OfflineAudioContext), returns its length
(function (root) {
'use strict';

const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const freq = name => { const m = /^([A-G]#?)(\d)$/.exec(name); return 440 * 2 ** ((NOTE[m[1]] + 12 * (+m[2] + 1) - 69) / 12); };
const CHORD = {
  C: ['C', 'E', 'G'], G: ['G', 'B', 'D'], Am: ['A', 'C', 'E'], F: ['F', 'A', 'C'],
  Dm: ['D', 'F', 'A'], E: ['E', 'G#', 'B'], Em: ['E', 'G', 'B'], D: ['D', 'F#', 'A'],
};

// ---------- the two songs
const bar = (ch, mel) => ({ ch, mel });
const GLIMMERDAL = (() => {
  const intro = [bar('C', '. . . . . . . .'), bar('C', '. . . . . . . .')];
  const A = [
    bar('C', 'E5 - G5 - C6 - B5 A5'), bar('G', 'G5 - - - D5 - G5 -'), bar('Am', 'A5 - C6 - E5 - A5 G5'), bar('F', 'F5 - - - C5 - . .'),
    bar('C', 'E5 - G5 - C6 - D6 C6'), bar('G', 'B5 - G5 - D5 - G5 -'), bar('F', 'A5 - F5 - C6 - A5 -'), bar('G', 'G5 - - - - - . .'),
  ];
  const B = [
    bar('Am', 'C6 - B5 A5 E5 - A5 -'), bar('F', 'C6 - A5 - F5 - A5 C6'), bar('C', 'E6 - D6 C6 G5 - C6 -'), bar('G', 'D6 - - - B5 - G5 -'),
    bar('Am', 'A5 - C6 - E6 - D6 C6'), bar('F', 'C6 - A5 - F5 - G5 A5'), bar('G', 'B5 - D6 - G5 - B5 -'), bar('G', 'D6 - - - C6 B5 A5 G5'),
  ];
  const slut = [...A.slice(0, 7), bar('C', 'C6 - - - - - - -')];
  return {
    namn: 'Glimmerdal', bpm: 112,
    takter: [...intro, ...A, ...B, ...A, ...B, ...slut],
    trummor: { k: 'k . . . k . . .', s: '. . s . . . s .', h: '. h . h . h . h' },
    ljud: { lead: { form: .25, vol: .10 }, arp: { form: .125, vol: .035, oktav: 4, takt: 1 }, bas: { vol: .22 }, eko: 0 },
  };
})();
const STJARNNATT = (() => {
  const intro = [bar('Am', '. . . . . . . .'), bar('Am', '. . . . . . . .')];
  const A = [bar('Am', 'E5 - - - A5 - B5 -'), bar('F', 'C6 - - - A5 - - -'), bar('C', 'G5 - - - E5 - G5 -'), bar('G', 'D5 - - - - - - -')];
  const A2 = [bar('Am', 'E5 - - - A5 - C6 -'), bar('F', 'B5 - A5 - F5 - - -'), bar('Dm', 'A5 - - - F5 - D5 -'), bar('E', 'E5 - - - G#5 - B5 -')];
  const B = [
    bar('F', 'A5 - C6 - F6 - E6 -'), bar('G', 'D6 - - - B5 - G5 -'), bar('Em', 'B5 - - - G5 - E5 -'), bar('Am', 'A5 - - - - - . .'),
    bar('F', 'A5 - C6 - F6 - A6 -'), bar('G', 'G6 - - - D6 - B5 -'), bar('E', 'G#5 - - - B5 - E6 -'), bar('E', 'D6 - - - B5 - G#5 -'),
  ];
  const slut = [...A2.slice(0, 3), bar('Am', 'A5 - - - - - - -')];
  return {
    namn: 'Stjärnnatt', bpm: 84,
    takter: [...intro, ...A, ...A2, ...B, ...A, ...slut],
    trummor: { k: 'k . . . . . . .', s: '. . . . . . . .', h: '. . h . . . h .' },
    ljud: { lead: { form: .5, vol: .075 }, arp: { form: .125, vol: .03, oktav: 5, takt: 2 }, bas: { vol: .18 }, eko: .32 },
  };
})();
const ANGSDANS = (() => {
  const intro = [bar('G', '. . . . . . . .'), bar('G', '. . . . . . . .')];
  const A = [
    bar('G', 'B5 - D6 - B5 G5 A5 B5'), bar('D', 'A5 - F#5 - D5 - A5 -'), bar('Em', 'G5 - B5 - E6 - D6 B5'), bar('C', 'C6 - - - G5 - . .'),
    bar('G', 'B5 - D6 - G6 - F#6 E6'), bar('D', 'D6 - A5 - F#5 - A5 -'), bar('C', 'E6 - C6 - G5 - E6 -'), bar('D', 'D6 - - - - - . .'),
  ];
  const B = [
    bar('Em', 'E6 - D6 B5 G5 - B5 -'), bar('C', 'C6 - E6 - G5 - E6 -'), bar('G', 'D6 - B5 - G5 - B5 D6'), bar('D', 'F#6 - - - D6 - A5 -'),
    bar('Em', 'G5 - B5 - E6 - G6 F#6'), bar('C', 'E6 - C6 - G5 - A5 B5'), bar('D', 'C6 - D6 - E6 - F#6 -'), bar('D', 'A6 - - - G6 F#6 E6 D6'),
  ];
  const slut = [...A.slice(0, 7), bar('G', 'G6 - - - - - - -')];
  return {
    namn: 'Ängsdans', bpm: 128, tid: 'dag',
    takter: [...intro, ...A, ...B, ...A, ...B, ...slut],
    trummor: { k: 'k . . . k . k .', s: '. . s . . . s .', h: 'h h h h h h h h' },
    ljud: { lead: { form: .5, vol: .085 }, arp: { form: .25, vol: .03, oktav: 4, takt: 1 }, bas: { vol: .22 }, eko: 0 },
  };
})();
// Månsken: still the night, but lighter and more hopeful (Peter 2026-10-20): F major, a calm tempo, a melody that climbs
const MANSKEN = (() => {
  const intro = [bar('F', '. . . . . . . .'), bar('F', '. . . . . . . .')];
  const A = [bar('F', 'A5 - C6 - F6 - E6 C6'), bar('C', 'E6 - - - D6 - C6 -'), bar('Dm', 'D6 - F6 - A6 - G6 F6'), bar('C', 'E6 - - - - - . .')];
  const A2 = [bar('F', 'A5 - C6 - F6 - G6 A6'), bar('Am', 'G6 - E6 - C6 - E6 -'), bar('G', 'D6 - G6 - B5 - D6 -'), bar('C', 'C6 - - - - - . .')];
  const B = [
    bar('Dm', 'F6 - E6 D6 A5 - D6 -'), bar('Am', 'E6 - C6 - A5 - C6 E6'), bar('F', 'F6 - - - C6 - A5 -'), bar('C', 'G5 - C6 - E6 - G6 -'),
    bar('Dm', 'A6 - G6 F6 D6 - F6 -'), bar('G', 'G6 - D6 - B5 - D6 -'), bar('C', 'E6 - G6 - C6 - E6 -'), bar('C', 'D6 - - - E6 - G6 -'),
  ];
  const slut = [...A.slice(0, 3), bar('F', 'F6 - - - - - - -')];
  return {
    namn: 'Månsken', bpm: 88, tid: 'natt',
    takter: [...intro, ...A, ...A2, ...B, ...A, ...slut],
    trummor: { k: 'k . . . . . . .', s: '. . . . . . . .', h: '. . . . h . . .' },
    ljud: { lead: { form: .25, vol: .07 }, arp: { form: .125, vol: .028, oktav: 4, takt: 1 }, bas: { vol: .17 }, eko: .25 },
  };
})();
// Morgondagg: calm and sparse by day, long notes and air between them, but hopeful (Peter 2026-10-20)
const MORGONDAGG = (() => {
  const intro = [bar('C', '. . . . . . . .'), bar('C', '. . . . . . . .')];
  const A = [bar('C', 'E5 - - - G5 - - -'), bar('G', 'D5 - - - G5 - - -'), bar('Am', 'C6 - - - B5 - A5 -'), bar('F', 'A5 - - - - - . .')];
  const A2 = [bar('C', 'E5 - - - G5 - C6 -'), bar('G', 'D6 - - - B5 - - -'), bar('F', 'A5 - - - C6 - F6 -'), bar('G', 'E6 - - - D6 - . .')];
  const B = [
    bar('Am', 'C6 - - - E6 - - -'), bar('F', 'C6 - - - A5 - - -'), bar('C', 'G5 - - - C6 - E6 -'), bar('G', 'D6 - - - - - . .'),
    bar('Am', 'E6 - - - D6 - C6 -'), bar('F', 'A5 - - - C6 - - -'), bar('G', 'B5 - D6 - G6 - - -'), bar('C', 'E6 - - - - - - -'),
  ];
  const slut = [...A.slice(0, 3), bar('C', 'C6 - - - - - - -')];
  return {
    namn: 'Morgondagg', bpm: 92, tid: 'dag',
    takter: [...intro, ...A, ...A2, ...B, ...A2, ...slut],
    trummor: { k: 'k . . . . . . .', s: '. . . . . . . .', h: '. . . . h . . .' },
    ljud: { lead: { form: .25, vol: .065 }, arp: { form: .125, vol: .025, oktav: 4, takt: 2 }, bas: { vol: .15 }, eko: .15 },
  };
})();
// Nattugglan: a gentle mystery for the night, in A minor with a slow call that answers itself
const NATTUGGLAN = (() => {
  const intro = [bar('Am', '. . . . . . . .'), bar('Am', '. . . . . . . .')];
  const A = [bar('Am', 'A5 - C6 - E6 - - -'), bar('Em', 'B5 - - - G5 - E5 -'), bar('F', 'A5 - C6 - F6 - E6 -'), bar('G', 'D6 - - - - - . .')];
  const A2 = [bar('Am', 'A5 - C6 - E6 - A6 -'), bar('Em', 'G6 - E6 - B5 - - -'), bar('Dm', 'A5 - F5 - D6 - C6 -'), bar('E', 'B5 - - - G#5 - . .')];
  const B = [
    bar('F', 'C6 - - - A5 - C6 -'), bar('C', 'E6 - - - G5 - - -'), bar('Dm', 'F6 - - - E6 - D6 -'), bar('Am', 'C6 - - - - - . .'),
    bar('F', 'A5 - C6 - F6 - - -'), bar('G', 'D6 - B5 - G5 - B5 -'), bar('E', 'G#5 - B5 - E6 - - -'), bar('E', 'D6 - - - B5 - G#5 -'),
  ];
  const slut = [...A.slice(0, 3), bar('Am', 'A5 - - - - - - -')];
  return {
    namn: 'Nattugglan', bpm: 80, tid: 'natt',
    takter: [...intro, ...A, ...A2, ...B, ...A, ...slut],
    trummor: { k: 'k . . . . . . .', s: '. . . . . . . .', h: '. . . . h . . .' },
    ljud: { lead: { form: .5, vol: .068 }, arp: { form: .125, vol: .028, oktav: 5, takt: 2 }, bas: { vol: .16 }, eko: .3 },
  };
})();
// Nattviol (first called Serenad): a slow night song of our own, a singing melody over soft broken chords like a guitar under a window (Peter 2026-10-25)
const SERENAD = (() => {
  const intro = [bar('G', '. . . . . . . .'), bar('G', '. . . . . . . .')];
  const A = [bar('G', 'D5 - G5 - B5 - - A5'), bar('Em', 'G5 - - - E5 - - -'), bar('C', 'E5 - G5 - C6 - B5 A5'), bar('D', 'A5 - - - - - . .')];
  const A2 = [bar('G', 'D5 - G5 - B5 - D6 -'), bar('Em', 'E6 - D6 - B5 - G5 -'), bar('Am', 'C6 - B5 A5 E5 - A5 -'), bar('D', 'F#5 - - - A5 - D6 -')];
  const B = [
    bar('C', 'E6 - - - D6 - C6 -'), bar('G', 'B5 - - - D6 - G6 -'), bar('Am', 'E6 - D6 C6 A5 - C6 -'), bar('D', 'D6 - - - - - . .'),
    bar('C', 'G6 - E6 - C6 - E6 -'), bar('G', 'D6 - B5 - G5 - B5 -'), bar('Am', 'A5 - C6 - E6 - D6 C6'), bar('D', 'B5 - - - A5 - - -'),
  ];
  const slut = [...A2.slice(0, 3), bar('G', 'G5 - - - - - - -')];
  return {
    namn: 'Nattviol', bpm: 76, tid: 'natt',
    takter: [...intro, ...A, ...A2, ...B, ...A, ...slut],
    trummor: { k: 'k . . . . . . .', s: '. . . . . . . .', h: '. . . . . . . .' },
    ljud: { lead: { klang: 'flojt', vol: .06 }, arp: { klang: 'gitarr', vol: .03, oktav: 4, takt: 1 }, bas: { vol: .15 }, eko: .3 },
  };
})();
// Droppsten: Stjärnnatt on a soft organ (Peter 2026-10-25). Since 2026-11-18 it plays only in the star room behind Kristallporten
// and during the star's whole flight (Musik.grotta('brunn')); the rest of the caves have Djupt nere.
const DROPPSTEN = { ...STJARNNATT, namn: 'Droppsten', tid: 'brunn', ljud: { ...STJARNNATT.ljud, lead: { ...STJARNNATT.ljud.lead, klang: 'orgel' }, arp: { ...STJARNNATT.ljud.arp, klang: 'orgel' } } };
MORGONDAGG.ljud.lead.klang = 'marimba'; MORGONDAGG.ljud.arp.klang = 'marimba';   // Morgondagg on a marimba (Peter 2026-10-25)
GLIMMERDAL.tid = 'dag'; STJARNNATT.tid = 'natt';
// Djupt nere: the mine's own song (Peter 2026-11-18), very minimal and low: one short, soft bass note far down at the start of
// every bar with air after it (shorter, Peter 2026-11-18), and now and then a single drop on a marimba with a cave's echo. No
// melody, no arpeggio, no drums.
const DJUPT = (() => {
  const T = [
    bar('Am', '. . . . . . . .'), bar('Am', '. . . . E5 . . .'), bar('F', '. . . . . . . .'), bar('F', '. . A4 . . . . .'),
    bar('Dm', '. . . . . . . .'), bar('Dm', '. . . . . . F5 .'), bar('E', '. . . . . . . .'), bar('E', '. . . G#4 . . . .'),
    bar('Am', '. . . . . . . .'), bar('Am', '. . C5 . . . . .'), bar('F', '. . . . . . . .'), bar('F', '. . . . . A4 . .'),
    bar('Dm', '. . . . . . . .'), bar('E', '. . . . E5 . . .'), bar('Am', '. . . . . . . .'), bar('Am', '. . . . . . . .'),
  ];
  return {
    namn: 'Djupt nere', bpm: 52, tid: 'grotta',
    takter: T,
    trummor: {},
    ljud: { lead: { form: .5, vol: .07, klang: 'marimba' }, arp: null, bas: { vol: .16, en: 1.8 }, eko: .4, rum: { sek: 4.5, vat: .55 } },
  };
})();
const SONGS = [GLIMMERDAL, ANGSDANS, MANSKEN, MORGONDAGG, NATTUGGLAN, SERENAD, DROPPSTEN, DJUPT];   // Stjärnnatt itself no longer plays (Peter 2026-10-25), only as Droppsten

// ---------- the instruments
const waves = new WeakMap();
function pulse(ctx, duty) {
  let byDuty = waves.get(ctx); if (!byDuty) waves.set(ctx, byDuty = {});
  if (byDuty[duty]) return byDuty[duty];
  const n = 32, re = new Float32Array(n), im = new Float32Array(n);
  for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty) * 1.2;
  return (byDuty[duty] = ctx.createPeriodicWave(re, im));
}
const noiseBuf = new WeakMap();
function noise(ctx) {
  if (noiseBuf.has(ctx)) return noiseBuf.get(ctx);
  const b = ctx.createBuffer(1, ctx.sampleRate * .5, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noiseBuf.set(ctx, b); return b;
}
// Other sounds a song can choose (klang, Peter 2026-10-25): flöjt (a soft triangle with a slow vibrato), gitarr (a pluck that
// fades fast), klocka (a clear ringing tone with an overtone, like a music box), strak (fades in and sings, for long notes) and
// piano (a soft hammer with overtones that die away), elpiano (FM like an electric piano), marimba (wood), synt (an
// analogue synth with two detuned saws and a filter) and orgel (stacked sines like an organ).
// Without klang it is the old console pulse.
function klang(ctx, dest, kind, { f, t, len, vol }) {
  const g = ctx.createGain(), end = t + Math.max(.05, len);
  const osc = (type, fr) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = fr; return o; };
  const vibrato = (o, depth, from) => { const l = osc('sine', 5.2), lg = ctx.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * depth, t + from); l.connect(lg).connect(o.frequency); l.start(t); l.stop(end + .3); };
  if (kind === 'flojt') {
    const o = osc('triangle', f); vibrato(o, .007, .25);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 1.8, t + .05); g.gain.setValueAtTime(vol * 1.6, end - .06); g.gain.linearRampToValueAtTime(0, end + .05);
    o.connect(g).connect(dest); o.start(t); o.stop(end + .1);
  } else if (kind === 'gitarr') {
    const o = osc('sawtooth', f), lp = ctx.createBiquadFilter(), ring = Math.min(1.4, len + .5);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + ring);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 1.6, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + ring);
    o.connect(lp).connect(g).connect(dest); o.start(t); o.stop(t + ring + .05);
  } else if (kind === 'klocka') {
    const ring = Math.max(1.2, len + .6), o = osc('sine', f), o2 = osc('sine', f * 3), g2 = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 2, t + .005); g.gain.exponentialRampToValueAtTime(.0005, t + ring);
    g2.gain.value = .25; o2.connect(g2).connect(g);
    o.connect(g).connect(dest); o.start(t); o2.start(t); o.stop(t + ring + .05); o2.stop(t + ring + .05);
  } else if (kind === 'orgel') {   // an organ, kept for the caves: sines stacked like drawbars, held level, with a slow sway
    const bars = [[.5, .5], [1, 1], [2, .7], [3, .35], [4, .3], [6, .12]], trem = osc('sine', 5.8), tg = ctx.createGain(), sway = ctx.createGain();
    sway.gain.value = 1; tg.gain.value = .12; trem.connect(tg).connect(sway.gain);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * .45, t + .02); g.gain.setValueAtTime(vol * .45, end); g.gain.linearRampToValueAtTime(0, end + .06);
    for (const [h, a] of bars) { const o = osc('sine', f * h), pg = ctx.createGain(); pg.gain.value = a; o.connect(pg).connect(g); o.start(t); o.stop(end + .1); }
    g.connect(sway).connect(dest); trem.start(t); trem.stop(end + .1);
  } else if (kind === 'elpiano') {   // FM like an electric piano: a sine whose brightness (the modulation) fades, plus a small tine
    const ring = Math.min(2.6, len + 1), c = osc('sine', f), m = osc('sine', f), mg = ctx.createGain(), tine = osc('sine', f * 14), tg = ctx.createGain(), tm = ctx.createGain();
    mg.gain.setValueAtTime(f * 2.2, t); mg.gain.exponentialRampToValueAtTime(f * .25, t + .6); m.connect(mg).connect(c.frequency);
    tm.gain.setValueAtTime(f * 3, t); tm.gain.exponentialRampToValueAtTime(1, t + .08); tine.connect(tm).connect(c.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 2.2, t + .005); g.gain.exponentialRampToValueAtTime(vol * 1.1, t + .3);
    g.gain.setValueAtTime(vol * 1.1, end); g.gain.exponentialRampToValueAtTime(.0005, Math.min(t + ring, end + .4));
    c.connect(g).connect(dest); for (const o of [c, m, tine]) { o.start(t); o.stop(t + ring + .05); }
  } else if (kind === 'marimba') {   // wood: a sine and a high partial that dies very fast
    const ring = .7, o = osc('sine', f), o2 = osc('sine', f * 3.9), g2 = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 2.4, t + .003); g.gain.exponentialRampToValueAtTime(.0005, t + ring);
    g2.gain.setValueAtTime(.5, t); g2.gain.exponentialRampToValueAtTime(.001, t + .07); o2.connect(g2).connect(g);
    o.connect(g).connect(dest); for (const x of [o, o2]) { x.start(t); x.stop(t + ring + .05); }
  } else if (kind === 'synt') {   // an analogue synth: two slightly detuned saws through a filter that opens and closes
    const o = osc('sawtooth', f), o2 = osc('sawtooth', f * 1.006), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.exponentialRampToValueAtTime(f * 7, t + .06); lp.frequency.exponentialRampToValueAtTime(f * 2.5, t + .5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 1.1, t + .015); g.gain.setValueAtTime(vol * .9, end - .05); g.gain.linearRampToValueAtTime(0, end + .12);
    o.connect(lp); o2.connect(lp); lp.connect(g).connect(dest); for (const x of [o, o2]) { x.start(t); x.stop(end + .15); }
  } else if (kind === 'piano') {   // a soft hammer: a few overtones that die away, the higher ones first (Peter 2026-10-25)
    const ring = Math.min(2.4, len + 1.2), parts = [[1, 1, 1], [2, .35, .5], [3, .12, .35], [4, .05, .25]];
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 2.2, t + .006); g.gain.exponentialRampToValueAtTime(vol * .9, t + .25);
    g.gain.setValueAtTime(vol * .9, end); g.gain.exponentialRampToValueAtTime(.0005, Math.min(t + ring, end + .45));
    for (const [h, a, d] of parts){
      const o = osc('sine', f * h * (h > 1 ? 1.0015 : 1)), pg = ctx.createGain();
      pg.gain.setValueAtTime(a, t); pg.gain.exponentialRampToValueAtTime(a * .02, t + ring * d);
      o.connect(pg).connect(g); o.start(t); o.stop(t + ring + .05);
    }
    g.connect(dest);
  } else {   // strak
    const o = osc('sawtooth', f), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(2400, f * 4); vibrato(o, .005, .4);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 1.1, t + .18); g.gain.setValueAtTime(vol * 1.1, end - .05); g.gain.linearRampToValueAtTime(0, end + .2);
    o.connect(lp).connect(g).connect(dest); o.start(t); o.stop(end + .25);
  }
}
function tone(ctx, dest, { f, t, len, vol, duty, tri, kind }) {
  if (kind) return klang(ctx, dest, kind, { f, t, len, vol });
  const o = ctx.createOscillator(), g = ctx.createGain();
  if (tri) o.type = 'triangle'; else o.setPeriodicWave(pulse(ctx, duty));
  o.frequency.value = f;
  const end = t + Math.max(.05, len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + .008);
  g.gain.linearRampToValueAtTime(vol * .7, t + .08);
  g.gain.setValueAtTime(vol * .7, end - .04);
  g.gain.linearRampToValueAtTime(0, end);
  o.connect(g).connect(dest); o.start(t); o.stop(end + .02);
}
function drum(ctx, dest, kind, t, soft) {
  if (kind === 'k') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + .14);
    g.gain.setValueAtTime(soft ? .25 : .4, t); g.gain.exponentialRampToValueAtTime(.001, t + .16);
    o.connect(g).connect(dest); o.start(t); o.stop(t + .18);
    return;
  }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise(ctx);
  const len = kind === 's' ? .12 : .035;
  f.type = kind === 's' ? 'bandpass' : 'highpass'; f.frequency.value = kind === 's' ? 1800 : 7000;
  g.gain.setValueAtTime((kind === 's' ? .12 : .05) * (soft ? .6 : 1), t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  s.connect(f).connect(g).connect(dest); s.start(t); s.stop(t + len + .02);
}

// Schedules a whole song from time t0 and returns how long it is, in seconds
// A cave's reverb (Peter 2026-11-18): the answer of a big stone room, made of noise that fades out over 'sek' seconds, a little
// different in each ear. No sound file: it is computed when the song starts.
function rumSvar(ctx, sek) {
  const sr = ctx.sampleRate, n = Math.floor(sr * sek), buf = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < n; i++) { const k = i / n; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - k, 2.6) * Math.min(1, i / (sr * .012)); }
  }
  return buf;
}

function spela(ctx, dest, index, t0, skip = 0) {
  const song = SONGS[index], L = song.ljud, step = 60 / song.bpm / 2;
  if (L.rum) {   // everything, the bass too, rings in the room; the room is a little dark (lowpass) like stone
    const mix = ctx.createGain(), cv = ctx.createConvolver(), lp = ctx.createBiquadFilter(), wet = ctx.createGain();
    cv.buffer = rumSvar(ctx, L.rum.sek); lp.type = 'lowpass'; lp.frequency.value = 2400; wet.gain.value = L.rum.vat;
    mix.connect(dest); mix.connect(cv); cv.connect(lp).connect(wet).connect(dest);
    dest = mix;
  }
  let out = dest;
  if (L.eko) {   // a soft echo for the dreamy song
    const mix = ctx.createGain(), d = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain();
    d.delayTime.value = step * 3; fb.gain.value = .3; wet.gain.value = L.eko;
    mix.connect(dest); mix.connect(d); d.connect(fb).connect(d); d.connect(wet).connect(dest);
    out = mix;
  }
  song.takter.forEach((b, bi) => {
    if (bi < skip) return;   // the first bars (the quiet intro) are left out
    const tb = t0 + (bi - skip) * 8 * step, notes = CHORD[b.ch];
    // melody: a note lasts until the next note or rest
    const mel = b.mel.split(' ');
    mel.forEach((tok, i) => {
      if (tok === '-' || tok === '.') return;
      let n = 1; while (i + n < 8 && mel[i + n] === '-') n++;
      tone(ctx, out, { f: freq(tok), t: tb + i * step, len: n * step * .92, vol: L.lead.vol, duty: L.lead.form, kind: L.lead.klang });
    });
    // bass: the root on beat 1 and 3, the fifth on beat 2 and 4
    const root = notes[0], fifth = notes[2];
    if (L.bas.en) tone(ctx, dest, { f: freq(root + (NOTE[root] >= NOTE.F ? '2' : '3')), t: tb, len: L.bas.en * step, vol: L.bas.vol, tri: true });   // one note a bar, en steps long
    else [root, fifth, root, fifth].forEach((nm, q) => tone(ctx, dest, { f: freq(nm + (NOTE[nm] >= NOTE.F ? '2' : '3')), t: tb + q * 2 * step, len: step * 1.7, vol: L.bas.vol, tri: true }));
    // arpeggio: the chord tones going up, one per step (or every other step in the slow song)
    if (L.arp) for (let i = 0; i < 8; i += L.arp.takt) {
      const nm = notes[(i / L.arp.takt) % 3];
      tone(ctx, out, { f: freq(nm + L.arp.oktav), t: tb + i * step, len: step * .8 * L.arp.takt, vol: L.arp.vol, duty: L.arp.form, kind: L.arp.klang });
    }
    // drums, not in the intro
    if (bi >= 2) for (const [k, pat] of Object.entries(song.trummor)) pat.split(' ').forEach((tok, i) => { if (tok === k) drum(ctx, dest, k, tb + i * step, song.bpm < 100); });
  });
  return (song.takter.length - skip) * 8 * step + 1.5;
}

// ---------- the player on the page: the songs take turns with a short pause between them
// Each time the game starts, the first song of the day and of the night is picked at random (Peter 2026-10-22), then they take turns
const LAST_KEY = 'glimmerdal:senastLat';
const P = { fx: true, ctx: null, master: null, bus: null, next: { dag: Math.floor(Math.random() * 60), natt: Math.floor(Math.random() * 60), grotta: 0, brunn: 0 }, end: 0, timer: 0, on: false, vol: .35, natt: false };
// Off and on again carries on in the same song where it stopped (the sound is only paused). Day and night switch the song at once.
function start() {
  if (P.on) return;
  const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
  // Phones: play as media so the music is heard even with the ringer switched off (iPhone), and wake the sound at once
  // inside the tap with a tiny silent buffer, which Safari needs before it lets an AudioContext make sound
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older browsers */ }
  if (!P.ctx) { P.ctx = new AC(); P.master = P.ctx.createGain(); P.master.gain.value = 0; P.master.connect(P.ctx.destination); }
  try { const s = P.ctx.createBufferSource(); s.buffer = P.ctx.createBuffer(1, 1, 22050); s.connect(P.ctx.destination); s.start(0); } catch (e) { /* not needed */ }
  P.on = true;
  P.ctx.resume().then(() => {
    const t = P.ctx.currentTime;
    P.master.gain.cancelScheduledValues(t); P.master.gain.setValueAtTime(P.master.gain.value, t); P.master.gain.linearRampToValueAtTime(P.vol, t + .4);
    tick();
  });
  if (!P.timer) P.timer = setInterval(tick, 500);
}
function tick() {
  if (!P.on || P.ctx.state !== 'running') return;
  const now = P.ctx.currentTime;
  if (now >= P.end) {   // the song is over (or none has started): the next one, after a short pause
    if (P.bus) P.bus.disconnect();
    P.bus = P.ctx.createGain(); P.bus.connect(P.master);
    const t0 = now + (P.end ? 2 : .1);
    // the songs of the day, or of the night, take turns. The first one after the page has loaded is never the one that was
    // last heard (remembered in the browser), and it begins with its tune, without the quiet bars at the start (Peter 2026-10-25)
    const tid = P.grotta === 'brunn' ? 'brunn' : P.grotta ? 'grotta' : P.natt ? 'natt' : 'dag', list = SONGS.map((s, i) => i).filter(i => SONGS[i].tid === tid);
    const first = !P.played;
    let index = list[P.next[tid] % list.length];
    if (first && list.length > 1){ let last = null; try { last = localStorage.getItem(LAST_KEY); } catch (e) { /* no memory */ } if (SONGS[index].namn === last) { P.next[tid]++; index = list[P.next[tid] % list.length]; } }
    P.next[tid] = (P.next[tid] + 1) % list.length;
    P.end = t0 + spela(P.ctx, P.bus, index, t0, first ? 2 : 0); P.lat = SONGS[index].namn; P.played = true;
    try { localStorage.setItem(LAST_KEY, P.lat); } catch (e) { /* only this time */ }
  }
}
function stop() {
  if (!P.on) return;
  P.on = false;
  const t = P.ctx.currentTime;
  P.master.gain.cancelScheduledValues(t); P.master.gain.setValueAtTime(P.master.gain.value, t); P.master.gain.linearRampToValueAtTime(0, t + .3);
  setTimeout(() => { if (!P.on && !P.fx) P.ctx.suspend(); }, 350);   // the sound effects keep the sound awake
}
// The sound effects are turned on and off on their own (Peter 2026-10-28). The audio context is made when the first one plays.
function effekter(v) { P.fx = !!v; if (!P.fx && !P.on && P.ctx) P.ctx.suspend(); }
function ctxFx() {
  const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null;
  if (!P.ctx) { P.ctx = new AC(); P.master = P.ctx.createGain(); P.master.gain.value = 0; P.master.connect(P.ctx.destination); }
  P.ctx.resume();
  return P.ctx;
}
// The song that is playing fades out, and the right one for day or night starts
// In a cave (a level) the cave songs play, whatever the time of day: 'brunn' is Droppsten (the star room and the star's flight),
// any other true value Djupt nere. A change fades the song out and starts the other one.
function grotta(v) {
  v = v === 'brunn' ? 'brunn' : !!v; if ((P.grotta || false) === v) return;
  P.grotta = v;
  if (P.ctx){ const old = P.bus; P.bus = null; P.end = 0; if (old) { const t = P.ctx.currentTime; old.gain.setValueAtTime(old.gain.value, t); old.gain.linearRampToValueAtTime(0, t + .8); setTimeout(() => old.disconnect(), 1000); } tick(); }
}
function natt(v) {
  v = !!v; if (P.natt === v) return;
  P.natt = v;
  if (!P.ctx || P.grotta) return;
  const old = P.bus; P.bus = null; P.end = 0;
  if (old) { const t = P.ctx.currentTime; old.gain.setValueAtTime(old.gain.value, t); old.gain.linearRampToValueAtTime(0, t + .8); setTimeout(() => old.disconnect(), 1000); }
  tick();
}
// Skip to the next song of the day or the night (a debug button): the song fades out and the next one starts
function nasta() {
  if (!P.ctx || !P.on) return;
  const old = P.bus; P.bus = null; P.end = 0;
  if (old) { const t = P.ctx.currentTime; old.gain.setValueAtTime(old.gain.value, t); old.gain.linearRampToValueAtTime(0, t + .4); setTimeout(() => old.disconnect(), 600); }
  tick();
}
function paus(hidden) { if (!P.ctx || (!P.on && !P.fx)) return; if (hidden) P.ctx.suspend(); else P.ctx.resume(); }

// ---------- the jingle when he gets something (Peter 2026-10-26): four quick chip notes up and a bell on top. Only when the
// sound effects are on; the music is turned down for a moment while it plays.
const JINGEL = [['G5', 0], ['C6', .08], ['E6', .16], ['G6', .24]];
// A new animal has its own, longer jingle (Peter 2026-10-26): a little tune on the chip with a triangle bass under it, and
// three bells together at the end. [note, start in eighths, length in eighths]
const JINGEL_DJUR = { step: .11, lead: [['C6', 0, 1], ['E6', 1, 1], ['G6', 2, 1], ['C7', 3, 2], ['A6', 5, 1], ['B6', 6, 1], ['G6', 7, 1], ['A6', 8, 1], ['B6', 9, 1], ['D7', 10, 1]],
  bas: [['C4', 0, 4], ['F3', 4, 2], ['G3', 6, 4]], slut: ['C7', 'E7', 'G7'], slutAt: 11 };
// A new fish in the fish book (Peter 2026-10-26): quick marimba notes up like bubbles, and two bells
const JINGEL_FISK = [['G5', 0], ['C6', .07], ['E6', .14], ['G6', .21], ['C7', .28]];
// Stars and stardust share one jingle of their own, unlike all the others (Peter 2026-10-26: longer, grander and lower, then
// more like the fanfare of an old role-playing game when a battle is won). Our own tune, not a copy: a triplet run up on
// brass with a snare under it, then the victory cadence A flat, B flat and C, a triplet again and a long last note, over
// strings, a deep bass and a kick. [note or chord, start in seconds, length in seconds]
const JINGEL_SKATT = {
  lead: [['E5', 0, .12], ['F5', .13, .12], ['G5', .26, .12], ['C6', .39, .48], ['D#6', .9, .34], ['F6', 1.27, .34],
    ['D6', 1.64, .12], ['E6', 1.77, .12], ['F6', 1.9, .12], ['G6', 2.03, 1.1]],
  strak: [[['C4', 'E4', 'G4'], .39, .5], [['G#3', 'C4', 'D#4'], .9, .37], [['A#3', 'D4', 'F4'], 1.27, .37], [['C4', 'E4', 'G4', 'C5'], 2.03, 1.3]],
  bas: [['C3', .39, .48], ['G#2', .9, .35], ['A#2', 1.27, .35], ['C3', 2.03, 1.1], ['C2', 2.03, 1.1]],
  kick: [.39, .9, 1.27, 2.03], snare: [0, .13, .26, 1.64, 1.77, 1.9], klockor: [['G6', 2.1], ['C7', 2.2], ['E7', 2.3]] };
// jingelPa(ctx, dest, t0, sort) schedules it on any AudioContext (also an OfflineAudioContext, to make a sound file of it)
// and returns its gain node
function jingelPa(ctx, dest, t0, sort) {
  const out = ctx.createGain(); out.gain.value = .5; out.connect(dest);
  if (sort === 'stjarnor' || sort === 'stoft') {
    const J = JINGEL_SKATT;
    for (const [n, a, l] of J.lead) { tone(ctx, out, { f: freq(n), t: t0 + a, len: l, vol: .12, kind: 'synt' }); tone(ctx, out, { f: freq(n) / 2, t: t0 + a, len: l, vol: .08, kind: 'synt' }); }
    for (const [ch, a, l] of J.strak) for (const n of ch) tone(ctx, out, { f: freq(n), t: t0 + a, len: l, vol: .05, kind: 'strak' });
    for (const [n, a, l] of J.bas) tone(ctx, out, { f: freq(n), t: t0 + a, len: l, vol: .24, tri: true });
    for (const a of J.kick) drum(ctx, out, 'k', t0 + a, false);
    for (const a of J.snare) drum(ctx, out, 's', t0 + a, false);
    for (const [n, a] of J.klockor) tone(ctx, out, { f: freq(n), t: t0 + a, len: 1, vol: .04, kind: 'klocka' });
    return out;
  }
  if (sort === 'fisk') {
    for (const [n, d] of JINGEL_FISK) tone(ctx, out, { f: freq(n), t: t0 + d, len: .25, vol: .1, kind: 'marimba' });
    tone(ctx, out, { f: freq('E7'), t: t0 + .4, len: .7, vol: .1, kind: 'klocka' });
    tone(ctx, out, { f: freq('C7'), t: t0 + .43, len: .7, vol: .1, kind: 'klocka' });
    return out;
  }
  if (sort === 'djur') {
    const J = JINGEL_DJUR, s = J.step;
    for (const [n, a, l] of J.lead) tone(ctx, out, { f: freq(n), t: t0 + a * s, len: l * s * .9, vol: .11, duty: .25 });
    for (const [n, a, l] of J.bas) tone(ctx, out, { f: freq(n), t: t0 + a * s, len: l * s * .9, vol: .2, tri: true });
    J.slut.forEach((n, i) => tone(ctx, out, { f: freq(n), t: t0 + J.slutAt * s + i * .03, len: 1.2, vol: .1, kind: 'klocka' }));
    tone(ctx, out, { f: freq('C4'), t: t0 + J.slutAt * s, len: .9, vol: .2, tri: true });
    return out;
  }
  for (const [n, d] of JINGEL) tone(ctx, out, { f: freq(n), t: t0 + d, len: .09, vol: .12, duty: .25 });
  tone(ctx, out, { f: freq('C7'), t: t0 + .34, len: .5, vol: .16, kind: 'klocka' });
  tone(ctx, out, { f: freq('G6'), t: t0 + .34, len: .5, vol: .1, kind: 'klocka' });
  return out;
}
// A small plop when a fish lands after a jump (Peter 2026-11-14): a sine that falls fast like a drop, and a little noise for
// the splash. It does not duck the music.
function plopp(vol = 1) {
  if (!P.fx || !ctxFx()) return;
  const ctx = P.ctx, t = ctx.currentTime + .01, out = ctx.createGain();
  out.gain.value = .2 * Math.max(0, Math.min(1, vol)); out.connect(ctx.destination);
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(760, t); o.frequency.exponentialRampToValueAtTime(190, t + .09);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .005); g.gain.exponentialRampToValueAtTime(.001, t + .15);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + .17);
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), ng = ctx.createGain();
  n.buffer = noise(ctx); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .8;
  ng.gain.setValueAtTime(.0001, t); ng.gain.linearRampToValueAtTime(.3, t + .025); ng.gain.exponentialRampToValueAtTime(.001, t + .2);
  n.connect(f); f.connect(ng); ng.connect(out); n.start(t); n.stop(t + .22);
  setTimeout(() => out.disconnect(), 500);
}
function jingel(sort) {
  if (!P.fx || !ctxFx()) return;
  const ctx = P.ctx, out = jingelPa(ctx, ctx.destination, ctx.currentTime + .03, sort);
  setTimeout(() => out.disconnect(), 5000);
  const t = ctx.currentTime, dur = sort === 'stjarnor' || sort === 'stoft' ? 3.2 : sort === 'djur' ? 2.2 : sort === 'fisk' ? 1.1 : .9;
  P.master.gain.cancelScheduledValues(t); P.master.gain.setValueAtTime(P.master.gain.value, t); P.master.gain.linearRampToValueAtTime(P.vol * .4, t + .05); P.master.gain.setValueAtTime(P.vol * .4, t + dur); P.master.gain.linearRampToValueAtTime(P.vol, t + dur + .5);
}

// ---------- the tree's melody (Peter 2026-10-26): the wind whistles its beginning in Ihåliga eken, Näcken answers the flute at
// Forsstranden at night with the whole of it on his fiddle, and after that the flute always plays it. A calm, a little wistful
// tune in A minor, 64 eighths; under the flute a guitar picks the chords, one per 8 steps.
const TRAD = { step: .22,
  mel: ('A4 - C5 D5 E5 - - - G5 E5 D5 - E5 - - - A4 - C5 D5 E5 - G5 A5 B5 - A5 G5 E5 - - - '
    + 'D5 - E5 G5 A5 - G5 E5 D5 - C5 D5 E5 - - - G5 - E5 D5 C5 - D5 B4 A4 - - - - - - -').trim().split(' '),
  ack: [['A2', 'E3', 'A3', 'C4'], ['E2', 'B2', 'E3', 'G3'], ['A2', 'E3', 'A3', 'C4'], ['E2', 'B2', 'E3', 'G3'],
    ['D3', 'A3', 'D4', 'F4'], ['A2', 'E3', 'A3', 'C4'], ['C3', 'G3', 'C4', 'E4'], ['A2', 'E3', 'A3', 'C4']],
  vind: 16,   // the wind (and the flute away from the oak) only gets this far (Peter 2026-10-26: three more notes, the first phrase), and stops, as if it waits for the rest
  kristall: .62, spets: .45,   // the crystals in the mine answer the beginning one note at a time, this far apart (Kristallporten, Peter 2026-11-17)
  dron: [['A2', 0, 32], ['D3', 32, 8], ['A2', 40, 24]] };   // the low string under Näcken's fiddle: note, from which step, how many steps
// Näckens visa (Peter 2026-12-15): the song Näcken plays when he gets his fiddle string back, and that opens Pärlporten. Slower
// and sadder than the tree's melody, in D minor, 64 eighths, with the same parts (the flute with the guitar, the fiddle, the
// beginning that the gate hums and the pearls answer).
const VISA = { step: .26,
  mel: ('D5 - - - A4 - D5 E5 F5 - - - E5 - D5 - C5 - - - D5 - E5 F5 E5 - - - - - - - '
    + 'A5 - - - G5 - F5 E5 F5 - - - E5 - D5 - C5 - A4 - C5 D5 E5 - D5 - - - - - - -').trim().split(' '),
  ack: [['D3', 'A3', 'D4', 'F4'], ['A#2', 'F3', 'A#3', 'D4'], ['C3', 'G3', 'C4', 'E4'], ['A2', 'E3', 'A3', 'C#4'],
    ['F2', 'C3', 'F3', 'A3'], ['D3', 'A3', 'D4', 'F4'], ['C3', 'G3', 'C4', 'E4'], ['D3', 'A3', 'D4', 'F4']],
  vind: 16, kristall: .7, spets: .45,
  dron: [['D3', 0, 24], ['A2', 24, 8], ['D3', 32, 32]] };
const MEL = { trad: TRAD, visa: VISA };
const melOf = mel => MEL[mel] || TRAD;
const beginning = (M = TRAD) => M.mel.slice(0, M.vind).filter(tok => tok !== '-');
const STJARNA = ['E6', 'G6', 'A6', 'C7', 'E7'];
// Bjällra's bell up on the mountain behind the beach (Peter 2026-11-30): a few small, uneven clinks, as when a goat moves its head
const BJALLRA = [['B6', 0], ['A6', .17], ['B6', .31], ['G#6', .74], ['A6', .9]];
// the partials of the big bell: the deep hum, the strike note, the minor third, the fifth and the octave
const STORKLOCKA = [['A2', .16, 4.6], ['A3', .13, 3.8], ['C4', .07, 2.8], ['E4', .05, 2.2], ['A4', .06, 1.6]];
// tradPa(ctx, dest, t0, sort) schedules it on any AudioContext: 'flojt' (the flute with the guitar), 'fiol' (Näcken's fiddle
// over a low drone), 'vind' (the beginning, whistled by the wind) or 'borjan' (the beginning on the flute, all he can play
// before he has learnt it, Peter 2026-10-26). Returns its length in seconds.
// 'kristall' is the crystals in the mine answering the beginning one note at a time, ringing like bells and a little louder for
// each note, and 'eko' the crystals ringing faintly along with the flute's beginning, an octave up (Peter 2026-11-17).
function tradPa(ctx, dest, t0, sort, mel) {
  const M = melOf(mel);
  if (sort === 'stjarna') {   // the star's five points light up one at a time in Stjärnbrunnen, each with a bell, higher and higher
    STJARNA.forEach((n, i) => tone(ctx, dest, { f: freq(n), t: t0 + i * TRAD.spets, len: .6, vol: .1, kind: 'klocka' }));
    return STJARNA.length * TRAD.spets + 1.2;
  }
  if (sort === 'storklocka') {   // the big bell in Pärltornet, one deep stroke with a long tail (2026-12-23)
    STORKLOCKA.forEach(([n, vol, len]) => tone(ctx, dest, { f: freq(n), t: t0 + .1, len, vol, kind: 'klocka' }));
    return 5;
  }
  if (sort === 'bjallra') {
    BJALLRA.forEach(([n, at], i) => tone(ctx, dest, { f: freq(n), t: t0 + at, len: .35, vol: i === 3 ? .035 : .05, kind: 'klocka' }));
    return 1.6;
  }
  if (sort === 'kristall') {
    const notes = beginning(M);
    notes.forEach((tok, i) => tone(ctx, dest, { f: freq(tok) * 2, t: t0 + i * M.kristall, len: .5, vol: .08 + i * .012, kind: 'klocka' }));
    return notes.length * M.kristall + 1.2;
  }
  const st = M.step, toks = sort === 'vind' || sort === 'borjan' || sort === 'eko' || sort === 'sang' ? M.mel.slice(0, M.vind) : M.mel;
  toks.forEach((tok, i) => {
    if (tok === '-') return;
    let n = 1; while (i + n < toks.length && toks[i + n] === '-') n++;
    const t = t0 + i * st, len = n * st * .95, f = freq(tok);
    if (sort === 'fiol') tone(ctx, dest, { f, t, len: len + .05, vol: .14, kind: 'strak' });
    else if (sort === 'vind') tone(ctx, dest, { f: f * 2, t, len: len * 1.2, vol: .05, kind: 'flojt' });
    else if (sort === 'eko') tone(ctx, dest, { f: f * 2, t: t + .09, len: .3, vol: .025, kind: 'klocka' });
    else if (sort === 'sang') tone(ctx, dest, { f: f * 2, t, len: Math.max(.45, len), vol: .045, kind: 'klocka' });   // the shut crystal gate hums (2026-11-30)
    else tone(ctx, dest, { f, t, len, vol: .16, kind: 'flojt' });
  });
  if (sort === 'flojt') M.ack.forEach((ch, b) => [0, 1, 2, 3, 2, 1].forEach((k, q) =>
    tone(ctx, dest, { f: freq(ch[k]), t: t0 + (b * 8 + [0, 1, 2, 3, 5, 6][q]) * st, len: st * 2.5, vol: .07, kind: 'gitarr' })));
  if (sort === 'fiol') M.dron.forEach(([n, a, l]) => tone(ctx, dest, { f: freq(n), t: t0 + a * st, len: l * st, vol: .06, kind: 'strak' }));
  return toks.length * st + (toks.length < M.mel.length ? .8 : 1.2);
}
// tradToner(sort): when each note of it starts, in seconds from the beginning (for notes rising from the tree in time)
function tradToner(sort, mel) {
  const M = melOf(mel);
  if (sort === 'kristall') return beginning(M).map((tok, i) => i * M.kristall);
  if (sort === 'stjarna') return STJARNA.map((n, i) => i * TRAD.spets);
  if (sort === 'storklocka') return [.1];
  if (sort === 'bjallra') return BJALLRA.map(([, at]) => at);
  const toks = sort === 'vind' || sort === 'borjan' || sort === 'eko' || sort === 'sang' ? M.mel.slice(0, M.vind) : M.mel;
  return toks.map((tok, i) => tok === '-' ? null : i * M.step).filter(t => t !== null);
}
// Musik.trad(sort) plays it now and returns its length. It is a sound effect: it plays when the sound effects are on, whether
// the music is on or not. The music is turned down while it plays.
function trad(sort, mel) {
  if (!P.fx) return sort === 'vind' || sort === 'bjallra' || sort === 'sang' ? 0 : tradToner(sort, mel).slice(-1)[0] + 1;   // silent, but the flute and Näcken still take their time
  if (!ctxFx()) return 0;
  const ctx = P.ctx, out = ctx.createGain(); out.gain.value = .5; out.connect(ctx.destination);
  const dur = tradPa(ctx, out, ctx.currentTime + .05, sort, mel);
  setTimeout(() => out.disconnect(), (dur + 3) * 1000);
  if (P.on) { const t = ctx.currentTime, low = sort === 'vind' || sort === 'bjallra' || sort === 'sang' ? .5 : .2; P.master.gain.cancelScheduledValues(t); P.master.gain.setValueAtTime(P.master.gain.value, t); P.master.gain.linearRampToValueAtTime(P.vol * low, t + .3); P.master.gain.setValueAtTime(P.vol * low, t + dur); P.master.gain.linearRampToValueAtTime(P.vol, t + dur + 1); }
  return dur;
}

root.Musik = { effekter, get effekterPa() { return P.fx; }, trad, tradPa, tradToner, jingel, jingelPa, plopp, nasta, grotta, start, stop, paus, spela, natt, get spelar() { return P.on; }, get lat() { return P.lat || ''; }, lattar: SONGS.map(s => s.namn) };
})(typeof window !== 'undefined' ? window : globalThis);
