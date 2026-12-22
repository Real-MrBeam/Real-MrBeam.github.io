// Procedurella texturer ritade på canvas: papper, pärm, uppslag, bord, snö.
import * as THREE from 'three';
import { t } from './sprak.js';

export const FONT_TITLE = '"Playfair Display", Georgia, serif';
export const FONT_HAND = 'Caveat, "Comic Sans MS", cursive';

export async function loadFonts() {
  const faces = [
    new FontFace('Playfair Display', 'url(fonts/playfair-display-latin-700-italic.woff2)', { style: 'italic', weight: '700' }),
    new FontFace('Caveat', 'url(fonts/caveat-latin-400-normal.woff2)', { weight: '400' }),
    new FontFace('Caveat', 'url(fonts/caveat-latin-700-normal.woff2)', { weight: '700' }),
  ];
  await Promise.all(faces.map(f => f.load().then(ff => document.fonts.add(ff)).catch(() => {})));
}

// Enkel deterministisk slump så att texturerna blir likadana varje gång
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function toTexture(c, renderer, { srgb = true, repeat = null } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  return t;
}

// ------------------------------------------------------------------ papper
let grainCanvas = null;
// Fibrer och korn i grått kring 128: används både som bumpMap och som tryckstruktur.
export function paperGrain(size = 512) {
  if (grainCanvas) return grainCanvas;
  const c = canvas(size, size), g = c.getContext('2d');
  const r = rng(7);
  const img = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = 128 + (r() - 0.5) * 34;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // fibrer
  g.lineCap = 'round';
  for (let i = 0; i < 1400; i++) {
    const x = r() * size, y = r() * size, a = r() * Math.PI * 2, l = 4 + r() * 22;
    g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.16)';
    g.lineWidth = 0.6 + r() * 0.9;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.5, y + Math.sin(a + 0.6) * l * 0.5,
      x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  // gör den sömlös genom att blanda med en förskjuten kopia
  const c2 = canvas(size, size), g2 = c2.getContext('2d');
  g2.drawImage(c, 0, 0);
  g2.globalAlpha = 0.5;
  g2.drawImage(c, size / 2, size / 2); g2.drawImage(c, -size / 2, size / 2);
  g2.drawImage(c, size / 2, -size / 2); g2.drawImage(c, -size / 2, -size / 2);
  grainCanvas = c2;
  return c2;
}

function overlayGrain(g, w, h, alpha = 0.12) {
  const pat = g.createPattern(paperGrain(), 'repeat');
  g.save();
  g.globalCompositeOperation = 'overlay';
  g.globalAlpha = alpha;
  g.fillStyle = pat;
  g.fillRect(0, 0, w, h);
  g.restore();
}

// ------------------------------------------------------------------ dekor
function star5(g, x, y, R, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
}

function snowflake(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    g.rotate(Math.PI / 3);
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(0, -s);
    g.moveTo(0, -s * 0.55); g.lineTo(s * 0.25, -s * 0.8);
    g.moveTo(0, -s * 0.55); g.lineTo(-s * 0.25, -s * 0.8);
    g.stroke();
  }
  g.restore();
}

// Kullar i "klippt papper"-stil: platta lager med mjuk skugga
function hills(g, w, h, layers, r) {
  layers.forEach((L, i) => {
    g.save();
    g.shadowColor = 'rgba(10,20,40,0.35)';
    g.shadowBlur = h * 0.012;
    g.shadowOffsetY = -h * 0.006;
    g.fillStyle = L.color;
    g.beginPath();
    g.moveTo(0, h);
    const base = h * L.y;
    const steps = 48;
    const ph = r() * 10, ph2 = r() * 10;
    for (let s = 0; s <= steps; s++) {
      const x = (s / steps) * w;
      const y = base - Math.sin(s / steps * Math.PI * L.f + ph) * h * L.a
        - Math.sin(s / steps * Math.PI * L.f * 2.3 + ph2) * h * L.a * 0.35;
      g.lineTo(x, y);
    }
    g.lineTo(w, h);
    g.closePath();
    g.fill();
    g.restore();
  });
}

function stars(g, w, h, n, r, maxY = 0.6) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h * maxY, s = 0.6 + r() * 1.8;
    g.fillStyle = `rgba(255,250,230,${0.5 + r() * 0.5})`;
    g.beginPath(); g.arc(x, y, s * w / 2048, 0, Math.PI * 2); g.fill();
    if (r() < 0.08) { g.fillStyle = 'rgba(255,240,200,0.9)'; star5(g, x, y, 9 * w / 2048, 3.5 * w / 2048); g.fill(); }
  }
}

// ------------------------------------------------------------------ pärm
// Returnerar färgcanvas + canvas med roughness (G) / metalness (B) för guldtrycket.
export function drawCover(w, h, title, subtitle, back = false) {
  const col = canvas(w, h), g = col.getContext('2d');
  const mr = canvas(w, h), m = mr.getContext('2d');
  // klotband
  const grd = g.createLinearGradient(0, 0, w, h);
  grd.addColorStop(0, '#9a1f24'); grd.addColorStop(1, '#6e1418');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  const r = rng(3);
  g.globalAlpha = 0.06;
  for (let i = 0; i < w; i += 3) { g.fillStyle = r() < 0.5 ? '#000' : '#fff'; g.fillRect(i, 0, 1, h); }
  for (let j = 0; j < h; j += 3) { g.fillStyle = r() < 0.5 ? '#000' : '#fff'; g.fillRect(0, j, w, 1); }
  g.globalAlpha = 1;
  m.fillStyle = 'rgb(0,220,0)'; m.fillRect(0, 0, w, h);   // matt klot, ingen metall

  const gold = (ctx, isMR) => {
    if (isMR) { ctx.fillStyle = ctx.strokeStyle = 'rgb(0,90,255)'; return; }
    const gg = ctx.createLinearGradient(0, 0, w, h);
    gg.addColorStop(0, '#f6dc8f'); gg.addColorStop(0.5, '#d4a945'); gg.addColorStop(1, '#f0cf78');
    ctx.fillStyle = ctx.strokeStyle = gg;
  };
  for (const [ctx, isMR] of [[g, false], [m, true]]) {
    gold(ctx, isMR);
    const inset = w * 0.06;
    ctx.lineWidth = w * 0.008;
    ctx.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset);
    ctx.lineWidth = w * 0.003;
    ctx.strokeRect(inset * 1.35, inset * 1.35, w - 2.7 * inset, h - 2.7 * inset);
    if (back) {
      ctx.font = `700 ${w * 0.05}px ${FONT_HAND}`;
      ctx.textAlign = 'center';
      ctx.fillText('★', w / 2, h * 0.5);
      continue;
    }
    // hörnstjärnor
    for (const [x, y] of [[inset * 1.35, inset * 1.35], [w - inset * 1.35, inset * 1.35],
      [inset * 1.35, h - inset * 1.35], [w - inset * 1.35, h - inset * 1.35]]) {
      star5(ctx, x, y, w * 0.025, w * 0.01); ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // titeln kan ha flera rader ("\n"); den krymps om en rad blir bredare än ramen
    const tl = String(title).split('\n');
    let fs = w * 0.2;
    ctx.font = `italic 700 ${fs}px ${FONT_TITLE}`;
    const widest = Math.max(...tl.map(s => ctx.measureText(s).width));
    if (widest > w * 0.78) { fs *= w * 0.78 / widest; ctx.font = `italic 700 ${fs}px ${FONT_TITLE}`; }
    const lh = fs * 1.02, dy = (tl.length - 1) * lh / 2;
    tl.forEach((s, i) => ctx.fillText(s, w / 2, h * 0.42 - dy + i * lh));
    ctx.font = `400 ${w * 0.075}px ${FONT_HAND}`;
    if (subtitle) ctx.fillText(subtitle, w / 2, h * 0.58 + dy, w * 0.8);
    ctx.lineWidth = w * 0.004;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + s * w * 0.06, h * 0.68 + dy); ctx.lineTo(w / 2 + s * w * 0.25, h * 0.68 + dy); ctx.stroke();
    }
    ctx.lineWidth = w * 0.004;
    snowflake(ctx, w / 2, h * 0.68 + dy, w * 0.03);
  }
  overlayGrain(g, w, h, 0.18);
  // reliefkarta för guldtrycket: guldet är blått i mr-bilden (metalness i B)
  const relief = goldRelief(m.getImageData(0, 0, w, h).data, w, h, 14, 1.25);
  return { col, mr, relief };
}

// ------------------------------------------------------------------ uppslag
// Ritar ett helt uppslag (båda sidorna) och returnerar [vänster, höger] canvas.
// Vänster sida roteras 180° eftersom den sitter på baksidan av bladet.
export function drawSpread(pw, ph, spec, greeting, seed) {
  const w = pw * 2, h = ph;
  const c = canvas(w, h), g = c.getContext('2d');
  const r = rng(seed);
  const bg = spec.bakgrund || 'vit';
  let captionColor = 'rgba(255,255,255,0.85)';

  if (bg === 'natt' || bg === 'skymning') {
    const grd = g.createLinearGradient(0, 0, 0, h);
    if (bg === 'natt') { grd.addColorStop(0, '#0b1633'); grd.addColorStop(0.65, '#244273'); grd.addColorStop(1, '#3b5f93'); }
    else { grd.addColorStop(0, '#2b1f4d'); grd.addColorStop(0.55, '#7a4c86'); grd.addColorStop(1, '#e39a9a'); }
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    stars(g, w, h, bg === 'natt' ? 260 : 120, r, 0.55);
    if (bg === 'natt') {
      // måne
      const mx = w * 0.14, my = h * 0.16, mr = h * 0.075;
      const mc = canvas(Math.ceil(mr * 2 + 4), Math.ceil(mr * 2 + 4)), m = mc.getContext('2d');
      m.fillStyle = '#fbf3da'; m.beginPath(); m.arc(mr + 2, mr + 2, mr, 0, Math.PI * 2); m.fill();
      m.globalCompositeOperation = 'destination-out';
      m.beginPath(); m.arc(mr + 2 + mr * 0.45, mr + 2 - mr * 0.2, mr * 0.9, 0, Math.PI * 2); m.fill();
      g.save(); g.shadowColor = 'rgba(255,240,200,0.8)'; g.shadowBlur = mr * 0.7;
      g.drawImage(mc, mx - mr - 2, my - mr - 2); g.restore();
    } else {
      // granar i fjärran
      g.fillStyle = 'rgba(40,25,70,0.75)';
      for (let i = 0; i < 26; i++) {
        const x = r() * w, s = h * (0.05 + r() * 0.06), y = h * 0.62 + r() * h * 0.04;
        g.beginPath(); g.moveTo(x, y - s * 2); g.lineTo(x - s * 0.6, y); g.lineTo(x + s * 0.6, y); g.fill();
      }
    }
    hills(g, w, h, [
      { y: 0.7, a: 0.05, f: 3, color: bg === 'natt' ? '#c9d8ee' : '#f1dfe8' },
      { y: 0.8, a: 0.04, f: 4.5, color: bg === 'natt' ? '#e2ebf7' : '#f8ecf0' },
      { y: 0.9, a: 0.03, f: 6, color: '#f7f9fc' },
    ], r);
    captionColor = 'rgba(40,55,90,0.85)';
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = w / 1400;
    for (let i = 0; i < 40; i++) snowflake(g, r() * w, r() * h * 0.6, (6 + r() * 10) * w / 2048);
  } else {
    // vitt papper: ljuset och de vita papperslagren får göra jobbet
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    captionColor = 'rgba(90,80,70,0.75)';
  }

  if (spec.text) {
    g.fillStyle = captionColor;
    g.font = `400 ${w * 0.024}px ${FONT_HAND}`;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillText(spec.text, w * 0.04, h * 0.952);
  }

  // tryckt skugga mot mitten (falsen)
  const gut = g.createLinearGradient(w / 2 - w * 0.05, 0, w / 2 + w * 0.05, 0);
  gut.addColorStop(0, 'rgba(0,0,0,0)'); gut.addColorStop(0.5, `rgba(0,0,0,${bg === 'natt' || bg === 'skymning' ? 0.22 : 0.08})`); gut.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gut; g.fillRect(w / 2 - w * 0.05, 0, w * 0.1, h);
  overlayGrain(g, w, h, 0.1);

  return splitSpread(c, pw, ph);
}

// Delar ett uppslag i vänster sida (roterad 180°, sitter på baksidan av bladet) och höger sida
function splitSpread(c, pw, ph) {
  const left = canvas(pw, ph), lg = left.getContext('2d');
  lg.translate(pw, ph); lg.rotate(Math.PI);
  lg.drawImage(c, 0, 0, pw, ph, 0, 0, pw, ph);
  const right = canvas(pw, ph);
  right.getContext('2d').drawImage(c, pw, 0, pw, ph, 0, 0, pw, ph);
  return [left, right];
}

// Varmt sken på sidans bakre del, bakom den bakre ramen: "lampan" i ljuslådan.
// Används både som färg och som emissiveMap. glowEnd = hur långt fram skenet når (0..1).
export function drawGlow(pw, ph, glowEnd) {
  const w = pw * 2, h = ph;
  const c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  for (const cx of [w * 0.25, w * 0.75]) {
    const grd = g.createRadialGradient(cx, h * glowEnd * 0.55, 0, cx, h * glowEnd * 0.55, w * 0.32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.6, 'rgba(255,255,255,0.75)');
    grd.addColorStop(1, 'rgba(255,255,255,0.35)');
    g.fillStyle = grd;
    g.fillRect(cx - w / 4, 0, w / 2, h * glowEnd);
  }
  // mjuk övergång mot den vanliga sidan
  const fade = g.createLinearGradient(0, h * glowEnd - h * 0.04, 0, h * glowEnd);
  fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = fade; g.fillRect(0, h * glowEnd - h * 0.04, w, h * 0.04);
  return splitSpread(c, pw, ph);
}

export function plainPage(pw, ph, color = '#f3ede1') {
  const c = canvas(pw, ph), g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, pw, ph);
  overlayGrain(g, pw, ph, 0.14);
  return c;
}

// ------------------------------------------------------------------ bord och snö
export function woodCanvas(size = 1024) {
  const c = canvas(size, size), g = c.getContext('2d');
  const r = rng(11);
  g.fillStyle = '#4a2e1e'; g.fillRect(0, 0, size, size);
  const planks = 5;
  for (let p = 0; p < planks; p++) {
    const y0 = p * size / planks, ph = size / planks;
    const tone = 0.85 + r() * 0.3;
    g.fillStyle = `rgba(${Math.round(92 * tone)},${Math.round(58 * tone)},${Math.round(36 * tone)},1)`;
    g.fillRect(0, y0, size, ph);
    for (let i = 0; i < 90; i++) {
      const yy = y0 + r() * ph, a = 0.04 + r() * 0.1;
      g.strokeStyle = r() < 0.5 ? `rgba(30,15,8,${a})` : `rgba(160,110,70,${a * 0.8})`;
      g.lineWidth = 0.5 + r() * 2.5;
      g.beginPath();
      g.moveTo(0, yy);
      const amp = r() * 6, f = 1 + r() * 3, ph2 = r() * 6;
      for (let x = 0; x <= size; x += 16) g.lineTo(x, yy + Math.sin(x / size * Math.PI * 2 * f + ph2) * amp);
      g.stroke();
    }
    g.fillStyle = 'rgba(15,8,4,0.6)'; g.fillRect(0, y0, size, 2);
  }
  return c;
}

export function snowSprite() {
  const c = canvas(64, 64), g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.8)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return c;
}

// Ett rökmoln till robotens skorstenar: några mjuka, gråa bollar som flyter ihop.
// tone är grundgrått (0-255): mörkt för rök, ljust för ånga.
// Ett litet glitter: en ljus prick med fyra strålar, som ett guldkorn som fångar ljuset
export function glint(px = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d'), m = px / 2;
  const gr = g.createRadialGradient(m, m, 0, m, m, m * 0.45);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, px, px);
  g.globalCompositeOperation = 'lighter';
  for (const [a, len, w] of [[0, 0.98, 0.07], [Math.PI / 2, 0.98, 0.07], [Math.PI / 4, 0.55, 0.045], [-Math.PI / 4, 0.55, 0.045]]) {
    g.save(); g.translate(m, m); g.rotate(a);
    const lg = g.createLinearGradient(-m * len, 0, m * len, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,0.9)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg;
    g.beginPath(); g.ellipse(0, 0, m * len, px * w, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  return c;
}

export function smokePuff(seed = 1, px = 128, tone = 140) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d'), r = rng(seed);
  for (let i = 0; i < 7; i++) {
    const a = r() * Math.PI * 2, d = r() * px * 0.15;
    const x = px / 2 + Math.cos(a) * d, y = px / 2 + Math.sin(a) * d * 0.8;
    const rad = px * (0.19 + r() * 0.13);
    const sh = (tone - 12 + r() * 24) | 0;
    const gr = g.createRadialGradient(x, y - rad * 0.3, rad * 0.08, x, y, rad);
    gr.addColorStop(0, `rgba(${sh + 26},${sh + 26},${sh + 24},0.9)`);
    gr.addColorStop(0.5, `rgba(${sh},${sh},${sh - 2},0.7)`);
    gr.addColorStop(1, `rgba(${sh - 26},${sh - 26},${sh - 28},0)`);
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
  }
  return c;
}

// Ljudikon som tonas in över figurer som spelar ett ljud när man trycker på dem
export function soundIcon(px = 128) {
  const c = canvas(px, px), g = c.getContext('2d'), s = px / 128;
  g.scale(s, s);
  // mjuk skugga och vit rund platta
  const sh = g.createRadialGradient(64, 68, 40, 64, 68, 62);
  sh.addColorStop(0, 'rgba(60,30,20,0.28)'); sh.addColorStop(1, 'rgba(60,30,20,0)');
  g.fillStyle = sh; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#fffaf2';
  g.beginPath(); g.arc(64, 62, 46, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#d4a845'; g.lineWidth = 4;
  g.beginPath(); g.arc(64, 62, 44, 0, Math.PI * 2); g.stroke();
  // högtalare och ljudvågor
  g.fillStyle = g.strokeStyle = '#8c1c22';
  g.beginPath();
  g.moveTo(36, 52); g.lineTo(48, 52); g.lineTo(62, 39); g.lineTo(62, 85); g.lineTo(48, 72); g.lineTo(36, 72);
  g.closePath(); g.fill();
  g.lineWidth = 5; g.lineCap = 'round';
  for (const r of [12, 23]) { g.beginPath(); g.arc(64, 62, r, -0.75, 0.75); g.stroke(); }
  return c;
}

// ------------------------------------------------------------------ hälsningsskylt
// En egen uppvikt skylt med hälsningen, så att den syns även från den låga kameran.
export function drawGreetingPanel(greeting, aspect, px = 1536, image = null) {
  const w = px, h = Math.round(px / aspect);
  const c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#a8262c';
  const ins = w * 0.035;
  g.lineWidth = w * 0.006; g.strokeRect(ins, ins, w - ins * 2, h - ins * 2);
  g.lineWidth = w * 0.002; g.strokeRect(ins * 1.6, ins * 1.6, w - ins * 3.2, h - ins * 3.2);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (image) {
    // handskriven hälsning: bilden inpassad innanför ramen (med "Kära ...!" överst i personliga länkar)
    let top = ins * 2;
    if (greeting.till) {
      g.font = `400 ${h * 0.09}px ${FONT_HAND}`; g.fillStyle = '#2b3a55';
      g.fillText(t('kara', greeting.till), w / 2, top + h * 0.06, w * 0.86);
      top += h * 0.13;
    }
    const bw = w - ins * 4, bh = h - top - ins * 2;
    const k = Math.min(bw / image.width, bh / image.height);
    const iw = image.width * k, ih = image.height * k;
    // pennstrecken är tunna: rita några gånger med liten förskjutning så att de syns på avstånd
    const o = Math.max(1, w / 900);
    for (const [dx, dy] of [[0, 0], [o, 0], [-o, 0], [0, o], [0, -o]]) g.drawImage(image, (w - iw) / 2 + dx, top + (bh - ih) / 2 + dy, iw, ih);
    overlayGrain(g, w, h, 0.1);
    return c;
  }
  const lines = [];
  if (greeting.till) lines.push({ t: t('kara', greeting.till), f: `400 ${h * 0.11}px ${FONT_HAND}`, c: '#2b3a55', s: 0.15 });
  lines.push({ t: greeting.rubrik || t('rubrik'), f: `italic 700 ${h * 0.24}px ${FONT_TITLE}`, c: '#a8262c', s: 0.27 });
  lines.push({ t: greeting.rad2 || t('rad2'), f: `700 ${h * 0.12}px ${FONT_HAND}`, c: '#2b3a55', s: 0.15 });
  for (const l of String(greeting.fran || '').split('\n').filter(Boolean)) {
    lines.push({ t: l, f: `400 ${h * 0.1}px ${FONT_HAND}`, c: '#4a4a55', s: 0.12 });
  }
  const total = lines.reduce((a, l) => a + l.s, 0);
  let y = h * (0.5 - total / 2);
  for (const l of lines) {
    g.font = l.f; g.fillStyle = l.c;
    g.fillText(l.t, w / 2, y + h * l.s / 2, w * 0.86);
    y += h * l.s;
  }
  overlayGrain(g, w, h, 0.1);
  return c;
}

// Mjuk kontaktskugga under boken
export function contactShadow(size = 256) {
  const c = canvas(size, size), g = c.getContext('2d');
  g.filter = `blur(${size * 0.06}px)`;
  g.fillStyle = 'rgba(0,0,0,1)';
  const m = size * 0.16;
  g.fillRect(m, m, size - 2 * m, size - 2 * m);
  return c;
}

// ------------------------------------------------------------------ utklippta ramar
// En halv ram (en per sida) ritas i världskoordinater: r = avstånd från ryggen, y = höjd.
// Kodning i bilden: papper = grått (r=g=b = skuggning), guld = blått (0,0,skuggning),
// urklipp = genomskinligt. Shadern gör om blått till guld (metall, låg roughness) och
// använder en reliefkarta så att guldet får upphöjda kanter och mittpunkter.
export const FRAME_R0 = 0.015;
export const FRAME_EDGE_MAX = 0.03;   // största kantlinjebredd i världsenheter
export const PLAQUE = { r0: 0.27, w: 0.46, h: 0.13 };   // namnskylten framför främre ramen
export const BACK_DESIGNS = ['valv', 'by', 'skog', 'berg', 'slott', 'stjarna'];
export const FRONT_DESIGNS = ['driva', 'staket', 'kalke', 'pepparkaka', 'paket', 'ljusstake'];
const FRAME_PX = 960;
const GOLD = '#0000ff';

function circlePath(g, x, y, R) { g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); }
function bez(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
    u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
}
// gran med tre våningar och hängande grenspetsar (y0 = fot, h = höjd, w = bredd)
function pine(g, x, y0, h, w) {
  g.moveTo(x, y0 + h);
  const tiers = [[0.0, 0.42, 0.55], [0.32, 0.72, 0.8], [0.6, 1.0, 1.0]];
  const pts = [];
  for (const [a, b, ww] of tiers) {
    const top = y0 + h * (1 - a), bot = y0 + h * (1 - b), half = w / 2 * ww;
    pts.push([x + half * 0.35, top - h * 0.02], [x + half, bot], [x + half * 0.55, bot + h * 0.04]);
  }
  for (const p of pts) g.lineTo(p[0], p[1]);
  g.lineTo(x + w * 0.08, y0); g.lineTo(x - w * 0.08, y0);
  for (const p of pts.reverse()) g.lineTo(2 * x - p[0], p[1]);
  g.closePath();
}
function heart(g, x, y, s) {
  g.moveTo(x, y - s * 0.9);
  g.bezierCurveTo(x - s * 1.6, y + s * 0.1, x - s * 0.7, y + s * 1.2, x, y + s * 0.45);
  g.bezierCurveTo(x + s * 0.7, y + s * 1.2, x + s * 1.6, y + s * 0.1, x, y - s * 0.9);
  g.closePath();
}
function frameTools(g, r, H) {
  const T = { g, r, H };
  T.paper = () => { g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fff'; };
  T.gold = () => { g.globalCompositeOperation = 'source-atop'; g.fillStyle = g.strokeStyle = GOLD; };
  T.cut = () => { g.globalCompositeOperation = 'destination-out'; g.fillStyle = g.strokeStyle = '#000'; };
  T.fill = (fn) => { g.beginPath(); fn(g); g.fill(); };
  T.cutCircle = (x, y, R, ring = 0) => {
    if (ring) { T.gold(); circlePath(g, x, y, R + ring); g.fill(); }
    T.cut(); circlePath(g, x, y, R); g.fill();
  };
  T.cutStar = (x, y, R, ring = 0) => {
    if (ring) { T.gold(); g.beginPath(); star5(g, x, y, R + ring * 1.6, (R + ring * 1.6) * 0.42); g.fill(); }
    T.cut(); g.beginPath(); star5(g, x, y, R, R * 0.42); g.fill();
  };
  T.cutHeart = (x, y, s, ring = 0) => {
    if (ring) { T.gold(); g.beginPath(); heart(g, x, y, s + ring); g.fill(); }
    T.cut(); g.beginPath(); heart(g, x, y, s); g.fill();
  };
  T.cutFlake = (x, y, s) => {
    T.cut(); g.save(); g.lineWidth = s * 0.14; g.lineCap = 'round'; snowflake(g, x, y, s); g.restore();
    circlePath(g, x, y, s * 0.16); g.fill();
  };
  T.goldStar = (x, y, R) => { T.gold(); g.beginPath(); star5(g, x, y, R, R * 0.42); g.fill(); };
  T.goldDot = (x, y, R) => { T.gold(); circlePath(g, x, y, R); g.fill(); };
  T.goldLine = (pts, w) => {
    T.gold(); g.lineWidth = w; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
  };
  // fönster: guldram och spröjs, fyra urklippta rutor
  T.window = (x, y, w, h) => {
    const f = Math.min(w, h) * 0.16;
    T.gold(); g.fillRect(x - w / 2 - f, y - h / 2 - f, w + 2 * f, h + 2 * f);
    T.cut();
    const pw = (w - f) / 2, ph = (h - f) / 2;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) g.fillRect(x - w / 2 + dx * (pw + f), y - h / 2 + dy * (ph + f), pw, ph);
  };
  T.cutRect = (x, y, w, h, ring = 0) => {
    if (ring) { T.gold(); g.fillRect(x - w / 2 - ring, y - ring, w + 2 * ring, h + 2 * ring); }
    T.cut(); g.fillRect(x - w / 2, y, w, h);
  };
  // låg kulle vid falsen så att ramen kan vikas ner i tid
  T.gutterHill = (topR = 0.15, topY = 0.3) => T.fill(c => {
    c.moveTo(FRAME_R0, 0); c.lineTo(FRAME_R0, 0.04);
    c.quadraticCurveTo(topR * 0.6, 0.06, topR, topY * 0.75);
    c.quadraticCurveTo(topR + 0.04, topY, topR + 0.1, topY * 0.55);
    c.lineTo(topR + 0.1, 0); c.closePath();
  });
  // Guld som måste vara hela (kulor, stjärnor): ritas sist, med eget papper under,
  // så att inga urklipp kan skära i dem.
  T.later = [];
  T.solidDot = (x, y, R) => T.later.push(() => { T.paper(); circlePath(g, x, y, R); g.fill(); T.goldDot(x, y, R); });
  T.solidStar = (x, y, R) => T.later.push(() => { T.paper(); g.beginPath(); star5(g, x, y, R, R * 0.42); g.fill(); T.goldStar(x, y, R); });
  // Pynt i en gran: girlanger, snöhål (inte i girlangerna) och guldkulor/stjärna som aldrig skärs
  T.decorateTree = (cx, y0, h, w, { garlands = [0.38, 0.66], holes = 4, balls = 4, star = 0 } = {}) => {
    const halfAt = t => (w / 2) * Math.min(1, t * 1.05) * 0.7;      // ungefärlig halvbredd, t = 0 i toppen
    const gys = garlands.map(t => y0 + h * (1 - t));
    for (const t of garlands) {
      const y = y0 + h * (1 - t), half = halfAt(t) * 1.05, zig = [];
      for (let k = 0; k <= 8; k++) zig.push([cx - half + (2 * half * k) / 8, y + (k % 2 ? -0.008 : 0.006)]);
      T.goldLine(zig, 0.004);
    }
    const spots = [];
    const place = (R, n, fn) => {
      for (let i = 0, tries = 0; i < n && tries < 80; tries++) {
        const t = 0.2 + r() * 0.65, y = y0 + h * (1 - t) - 0.012, half = halfAt(t) - R - 0.006;
        if (half <= 0) continue;
        const x = cx + (r() * 2 - 1) * half;
        if (gys.some(gy => Math.abs(gy - y) < R + 0.014)) continue;
        if (spots.some(([sx, sy, sr]) => Math.hypot(sx - x, sy - y) < sr + R + 0.008)) continue;
        spots.push([x, y, R]); fn(x, y, R); i++;
      }
    };
    place(0.005, holes, (x, y, R) => T.cutCircle(x, y, R));
    place(0.0075, balls, (x, y, R) => T.solidDot(x, y, R));
    if (star) T.solidStar(cx, Math.min(y0 + h + star * 0.35, T.H - star - 0.004), star);   // aldrig utanför bilden
  };
  return T;
}

// ---------------------------------------------------------------- bakre ramar
const BACK = {
  // valv med måne/stjärna, stjärnhimmel och granskog
  valv(T, left) {
    const { g, r } = T;
    const A0 = [0.22, 0.44], A1 = [0.3, 0.67], A2 = [0.78, 0.67], A3 = [0.86, 0.46];
    T.paper();
    T.fill(c => {
      c.moveTo(FRAME_R0, 0); c.lineTo(FRAME_R0, 0.04);
      c.quadraticCurveTo(0.1, 0.07, 0.15, 0.3); c.lineTo(0.15, 0.47);
      c.arc(0.185, 0.495, 0.028, Math.PI, 0, true); c.lineTo(0.22, A0[1]);
      c.bezierCurveTo(A1[0], A1[1], A2[0], A2[1], A3[0], A3[1]);
      c.lineTo(0.86, 0.57); c.lineTo(0.96, 0.57); c.lineTo(0.96, 0); c.closePath();
    });
    T.fill(c => star5(c, 0.91, 0.6, 0.042, 0.018));
    T.fill(c => c.rect(0.895, 0.55, 0.03, 0.03));
    T.goldStar(0.91, 0.6, 0.042);
    T.goldDot(0.185, 0.497, 0.03);
    T.goldLine([[0.872, 0.03], [0.872, 0.555], [0.948, 0.555], [0.948, 0.03]], 0.004);
    T.goldLine([[0.162, 0.06], [0.162, 0.46]], 0.004);
    T.goldLine([[0.208, 0.06], [0.208, 0.43]], 0.004);
    const arch = [];
    for (let t = 0; t <= 1.0001; t += 0.02) { const [x, y] = bez(A0, A1, A2, A3, t); arch.push([x, y - 0.048]); }
    T.goldLine(arch, 0.005);
    T.goldLine([[0.23, 0.045], [0.85, 0.045]], 0.004);
    for (let t = 0.02; t < 0.99; t += 0.026) {
      const [x, y] = bez(A0, A1, A2, A3, t);
      T.cutCircle(x, y + 0.004, 0.0105);
      const [x2, y2] = bez(A0, A1, A2, A3, Math.min(0.99, t + 0.013));
      T.cutCircle(x2, y2 - 0.027, 0.0042);
    }
    for (let y = 0.08; y < 0.52; y += 0.045) {
      T.gold(); T.fill(c => { c.moveTo(0.91, y + 0.021); c.lineTo(0.929, y); c.lineTo(0.91, y - 0.021); c.lineTo(0.891, y); c.closePath(); });
      T.cut(); T.fill(c => { c.moveTo(0.91, y + 0.015); c.lineTo(0.924, y); c.lineTo(0.91, y - 0.015); c.lineTo(0.896, y); c.closePath(); });
    }
    for (let y = 0.1; y < 0.44; y += 0.05) T.cutCircle(0.185, y, 0.0085, 0.004);
    if (left) {
      const crescent = (R, off) => {
        const mc = canvas(240, 240), m = mc.getContext('2d');
        m.fillStyle = '#000'; m.beginPath(); m.arc(120, 120, R, 0, Math.PI * 2); m.fill();
        m.globalCompositeOperation = 'destination-out';
        m.beginPath(); m.arc(120 + 40 + off, 100 - off * 0.5, R * 0.89 - off, 0, Math.PI * 2); m.fill();
        return mc;
      };
      const tint = crescent(98, -6), tc = tint.getContext('2d');
      tc.globalCompositeOperation = 'source-in'; tc.fillStyle = GOLD; tc.fillRect(0, 0, 240, 240);
      g.save(); g.globalCompositeOperation = 'source-atop';
      g.translate(0.36, 0.43); g.scale(0.0007, -0.0007); g.drawImage(tint, -120, -120); g.restore();
      g.save(); g.globalCompositeOperation = 'destination-out';
      g.translate(0.36, 0.43); g.scale(0.0007, -0.0007); g.drawImage(crescent(90, 0), -120, -120); g.restore();
    } else {
      T.cutStar(0.66, 0.47, 0.05, 0.006);
    }
    const placed = [[left ? 0.36 : 0.66, left ? 0.43 : 0.47, 0.085]];
    const free = (x, y, s) => placed.every(([px, py, ps]) => Math.hypot(px - x, py - y) > ps + s + 0.012);
    const inArch = (x, y, s) => {
      if (x - s < 0.25 || x + s > 0.83 || y - s < 0.22) return false;
      const [, ay] = bez(A0, A1, A2, A3, Math.min(1, Math.max(0, (x - 0.22) / 0.64)));
      return y + s < ay - 0.065;
    };
    const tryPlace = (s, fn) => {
      for (let i = 0; i < 60; i++) {
        const x = 0.25 + r() * 0.58, y = 0.22 + r() * 0.36;
        if (inArch(x, y, s) && free(x, y, s)) { placed.push([x, y, s]); fn(x, y); return; }
      }
    };
    for (let i = 0; i < 3; i++) { const s = 0.035 + r() * 0.015; tryPlace(s, (x, y) => T.cutFlake(x, y, s)); }
    for (let i = 0; i < 8; i++) { const s = 0.012 + r() * 0.02; tryPlace(s, (x, y) => T.cutStar(x, y, s, i % 3 === 0 ? 0.004 : 0)); }
    for (let i = 0; i < 6; i++) { const s = 0.008 + r() * 0.01; tryPlace(s, (x, y) => T.goldStar(x, y, s)); }
    for (let i = 0; i < 22; i++) { const s = 0.004 + r() * 0.005; tryPlace(s, (x, y) => (i % 4 ? T.cutCircle(x, y, s) : T.goldDot(x, y, s))); }
    T.cut();
    for (let i = 0; i < 7; i++) {
      const x = 0.28 + i * 0.087 + (r() - 0.5) * 0.02, h = 0.1 + r() * 0.09;
      T.fill(c => pine(c, x, 0.06, h, h * 0.6));
    }
    for (let x = 0.27; x < 0.84; x += 0.03) T.cutCircle(x, 0.025, 0.0045);
    for (let x = 0.05; x < 0.13; x += 0.03) T.cutCircle(x, 0.03, 0.004);
  },

  // en liten by med upplysta fönster och en kyrka
  by(T, left) {
    const { g, r } = T;
    T.paper();
    T.gutterHill(0.16, 0.22);
    T.fill(c => c.rect(0.15, 0, 0.81, 0.06));
    const houses = [[0.17, 0.12, 0.17, 0.09], [0.3, 0.14, 0.22, 0.1], [0.67, 0.13, 0.26, 0.1], [0.81, 0.14, 0.33, 0.11]];
    for (const h of houses) h[2] += (r() - 0.5) * 0.03;
    const roof = ([x, w, wall, rh]) => [[x - 0.012, wall], [x + w / 2, wall + rh], [x + w + 0.012, wall]];
    for (const h of houses) {
      const [x, w, wall] = h;
      T.fill(c => { c.rect(x, 0.03, w, wall - 0.03); const [a, b, d] = roof(h); c.moveTo(...a); c.lineTo(...b); c.lineTo(...d); c.closePath(); });
      if (r() < 0.7) T.fill(c => c.rect(x + w * 0.68, wall + h[3] * 0.25, 0.018, h[3] * 0.65));
    }
    // kyrka med torn och spira
    const cx = 0.46, cw = 0.13, cwall = 0.26;
    T.fill(c => { c.rect(cx, 0.03, cw, cwall - 0.03); c.moveTo(cx - 0.01, cwall); c.lineTo(cx + cw / 2, cwall + 0.09); c.lineTo(cx + cw + 0.01, cwall); c.closePath(); });
    T.fill(c => { c.rect(0.585, 0.03, 0.07, 0.4); c.moveTo(0.578, 0.43); c.lineTo(0.62, 0.57); c.lineTo(0.662, 0.43); c.closePath(); });
    // guld: takfötter, spira, marklinje
    for (const h of houses) T.goldLine(roof(h).map(([x, y]) => [x, y - 0.01]), 0.004);
    T.goldLine([[cx - 0.004, cwall - 0.008], [cx + cw / 2, cwall + 0.078], [cx + cw + 0.004, cwall - 0.008]], 0.004);
    T.goldLine([[0.585, 0.425], [0.62, 0.555], [0.655, 0.425]], 0.004);
    T.solidStar(0.62, 0.6, 0.03);
    T.goldLine([[0.17, 0.045], [0.95, 0.045]], 0.004);
    // urklipp: fönster, dörrar, rosettfönster, glugg i tornet
    for (const [x, w, wall] of houses) {
      const n = w > 0.13 ? 2 : 1;
      const wy = Math.max(wall * 0.64, 0.135);
      for (let i = 0; i < n; i++) T.window(x + w * (n === 1 ? 0.7 : 0.28 + i * 0.44), wy, 0.026, 0.032);
      if (wall > 0.25) T.window(x + w * 0.5, wy + 0.07, 0.024, 0.03);
      T.cutRect(x + w * (n === 1 ? 0.27 : 0.5), 0.06, 0.022, 0.045, 0.004);
    }
    T.cutCircle(cx + cw / 2, cwall - 0.06, 0.026, 0.006);
    T.cutRect(cx + cw / 2, 0.06, 0.03, 0.07, 0.005);
    for (const y of [0.24, 0.34]) T.cutRect(0.62, y, 0.016, 0.05, 0.004);
    T.cutCircle(0.62, 0.43 + 0.04, 0.008, 0.003);
    for (let x = 0.2; x < 0.95; x += 0.03) T.cutCircle(x, 0.022, 0.004);
  },

  // granskog framför en stor fullmåne
  skog(T, left) {
    const { r } = T;
    const mx = left ? 0.6 : 0.55, my = 0.4;
    T.paper();
    T.gutterHill(0.16, 0.25);
    T.fill(c => c.rect(0.15, 0, 0.81, 0.09));
    T.fill(c => c.arc(mx, my, 0.165, 0, Math.PI * 2));
    // månen: guldring + urklippt skiva, spets runt om
    T.gold(); T.fill(c => c.arc(mx, my, 0.14, 0, Math.PI * 2));
    T.cut(); T.fill(c => c.arc(mx, my, 0.122, 0, Math.PI * 2));
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 18) T.cutCircle(mx + Math.cos(a) * 0.153, my + Math.sin(a) * 0.153, 0.0045);
    // granar framför månen
    T.paper();
    const trees = [];
    for (let x = 0.2; x < 0.94; x += 0.085 + r() * 0.03) {
      let h = Math.min(0.17 + r() * 0.2 + (x - 0.2) * 0.3, 0.58, (x - 0.02) * 2.6);
      // ingen trädtopp får sticka genom guldringen (då blir den kantig): toppen stannar inne i månen
      // eller under ringen
      const dx = Math.abs(x - mx);
      if (dx < 0.11) h = Math.min(h, my + Math.sqrt(0.11 * 0.11 - dx * dx) - 0.012 - 0.05);
      else if (dx < 0.17) h = Math.min(h, my - Math.sqrt(Math.max(0, 0.17 * 0.17 - dx * dx)) - 0.012 - 0.05);
      trees.push([x, h]);
      T.fill(c => pine(c, x, 0.05, h, h * 0.5));
    }
    // guld och urklipp i träden
    trees.forEach(([x, h], i) => T.decorateTree(x, 0.05, h, h * 0.5, {
      garlands: i % 3 === 1 ? [0.4, 0.68] : [], holes: 3, balls: i % 2 ? 2 : 0, star: i % 4 === 2 ? 0.016 : 0 }));
    T.goldLine([[0.17, 0.035], [0.95, 0.035]], 0.004);
    for (let x = 0.2; x < 0.95; x += 0.03) T.cutCircle(x, 0.018, 0.004);
  },

  // fjäll med guldkantade snöhättor och en stuga
  berg(T, left) {
    const { r } = T;
    const pk = [[0.15, 0.24], [0.24, 0.3], [0.33, 0.46], [0.42, 0.35], [0.56, 0.6], [0.68, 0.41], [0.79, 0.52], [0.88, 0.37], [0.96, 0.45]];
    for (const p of pk.slice(2)) p[1] += (r() - 0.5) * 0.04;
    T.paper();
    T.gutterHill(0.16, 0.24);
    T.fill(c => { c.moveTo(0.15, 0); pk.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(0.96, 0); c.closePath(); });
    // snöhättor i guld på topparna
    for (const i of [2, 4, 6, 8]) {
      const [px, py] = pk[i], a = pk[i - 1], b = pk[i + 1] || [1.05, pk[i][1] - 0.15];
      const yc = py - 0.085;
      const lx = a[0] + (px - a[0]) * ((yc - a[1]) / (py - a[1])), rx = px + (b[0] - px) * ((py - yc) / (py - b[1]));
      const zig = [[lx, yc]];
      const n = 6;
      for (let k = 1; k < n; k++) zig.push([lx + (rx - lx) * k / n, yc + (k % 2 ? -0.022 : 0.006)]);
      zig.push([rx, yc]);
      T.goldLine(zig, 0.005);
      if (i < 8) T.solidDot(px, py - 0.035, 0.007);
    }
    // stuga vid foten
    const sx = left ? 0.7 : 0.62;
    T.paper(); T.fill(c => { c.rect(sx - 0.05, 0.05, 0.1, 0.08); });
    T.goldLine([[sx - 0.062, 0.128], [sx, 0.175], [sx + 0.062, 0.128]], 0.005);
    T.window(sx - 0.022, 0.095, 0.022, 0.026);
    T.cutRect(sx + 0.025, 0.05, 0.02, 0.045, 0.004);
    // stjärnor och granar
    for (let i = 0; i < 9; i++) {
      const x = 0.3 + r() * 0.6, yMax = 0.25;
      T.cutStar(x, 0.17 + r() * (yMax - 0.17), 0.008 + r() * 0.008, i % 3 ? 0 : 0.003);
    }
    T.cut();
    for (let i = 0; i < 9; i++) {
      const x = 0.22 + i * 0.085 + (r() - 0.5) * 0.02;
      if (Math.abs(x - sx) < 0.08) continue;
      const h = 0.07 + r() * 0.06;
      T.fill(c => pine(c, x, 0.05, h, h * 0.6));
    }
    T.goldLine([[0.17, 0.035], [0.95, 0.035]], 0.004);
  },
  // slott med torn, tinnar och vimplar
  slott(T, left) {
    const { g, r } = T;
    T.paper();
    T.gutterHill(0.16, 0.22);
    T.fill(c => c.rect(0.15, 0, 0.81, 0.07));
    const crenels = (x0, x1, y, tw = 0.024) => {
      for (let x = x0; x < x1 - 0.001; x += tw * 2) T.fill(c => c.rect(x, y - 0.001, Math.min(tw, x1 - x), 0.024));
    };
    // borgen
    T.fill(c => c.rect(0.36, 0.05, 0.38, 0.29)); crenels(0.36, 0.74, 0.34);
    // torn med koniska tak
    const towers = [[0.24, 0.1, 0.42, 0.13], [0.52, 0.06, 0.42, 0.1], [0.77, 0.11, 0.48, 0.14]];
    for (const [x, w, top, cone] of towers) {
      T.paper();
      T.fill(c => { c.rect(x, 0.05, w, top - 0.05); c.moveTo(x - 0.012, top); c.lineTo(x + w / 2, top + cone); c.lineTo(x + w + 0.012, top); c.closePath(); });
      T.fill(c => c.rect(x + w / 2 - 0.0035, top + cone - 0.012, 0.007, 0.055));
      T.goldLine([[x + w / 2, top + cone - 0.01], [x + w / 2, top + cone + 0.04]], 0.005);
      T.goldLine([[x - 0.006, top + 0.006], [x + w / 2, top + cone - 0.006], [x + w + 0.006, top + 0.006]], 0.004);
      const fx = x + w / 2, fy = top + cone + 0.03, dir = left ? -1 : 1;
      T.later.push(() => {
        T.paper(); T.fill(c => { c.moveTo(fx + 0.002, fy + 0.012); c.lineTo(fx + 0.002 + 0.045 * dir, fy); c.lineTo(fx + 0.002, fy - 0.012); c.closePath(); });
        T.gold(); T.fill(c => { c.moveTo(fx + 0.002, fy + 0.012); c.lineTo(fx + 0.002 + 0.045 * dir, fy); c.lineTo(fx + 0.002, fy - 0.012); c.closePath(); });
      });
      T.window(x + w / 2, top - 0.06, Math.min(0.03, w * 0.35), 0.04);
      T.cutRect(x + w / 2, 0.12, 0.012, 0.06, 0.003);
    }
    // guld: tinnarnas linje, port
    T.goldLine([[0.36, 0.33], [0.74, 0.33]], 0.004);
    T.gold(); g.lineWidth = 0.005;
    g.beginPath(); g.moveTo(0.505, 0.05); g.lineTo(0.505, 0.15); g.arc(0.55, 0.15, 0.045, Math.PI, 0, true); g.lineTo(0.595, 0.05); g.stroke();
    // urklipp: port, fönsterrad, stjärnor på muren
    T.cut(); T.fill(c => { c.moveTo(0.51, 0.05); c.lineTo(0.51, 0.15); c.arc(0.55, 0.15, 0.04, Math.PI, 0, true); c.lineTo(0.59, 0.05); c.closePath(); });
    for (const x of [0.41, 0.69]) T.window(x, 0.24, 0.032, 0.045);
    for (let i = 0; i < 5; i++) T.cutStar(0.4 + i * 0.075, 0.3, 0.008 + r() * 0.004);
    for (let x = 0.2; x < 0.95; x += 0.03) T.cutCircle(x, 0.025, 0.004);
  },

  // stor adventsstjärna i ett spetsvalv
  stjarna(T, left) {
    const { g, r } = T;
    const cx = left ? 0.6 : 0.56, cy = 0.37;
    T.paper();
    T.gutterHill(0.16, 0.26);
    T.fill(c => {
      c.moveTo(0.18, 0); c.lineTo(0.18, 0.3);
      c.bezierCurveTo(0.2, 0.62, 0.92, 0.66, 0.95, 0.36); c.lineTo(0.95, 0); c.closePath();
    });
    const starPath = (R, ri) => { g.beginPath(); for (let i = 0; i < 16; i++) { const a = Math.PI / 2 + i * Math.PI / 8, rr = i % 2 ? ri : R; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); };
    // stjärnan: guldkant och urklipp, strålar med guldprickar
    T.gold(); starPath(0.172, 0.082); g.fill();
    T.cut(); starPath(0.16, 0.074); g.fill();
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 2 + i * Math.PI / 4 + Math.PI / 8;
      T.cut(); g.lineWidth = 0.006; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx + Math.cos(a) * 0.1, cy + Math.sin(a) * 0.1); g.lineTo(cx + Math.cos(a) * 0.15, cy + Math.sin(a) * 0.15); g.stroke();
      T.solidDot(cx + Math.cos(a) * 0.168, cy + Math.sin(a) * 0.168, 0.006);
    }
    // spetskant längs valvet
    for (let t = 0.03; t < 0.98; t += 0.022) {
      const [x, y] = bez([0.18, 0.3], [0.2, 0.62], [0.92, 0.66], [0.95, 0.36], t);
      T.cutCircle(x, y + 0.004, 0.009);
      if (t > 0.08 && t < 0.92) T.solidDot(x, y - 0.026, 0.0035);
    }
    // små stjärnor och flingor runt om
    const spots = [[cx, cy, 0.19]];
    for (let i = 0, tries = 0; i < 12 && tries < 200; tries++) {
      const x = 0.24 + r() * 0.66, y = 0.1 + r() * 0.36, s = 0.008 + r() * 0.012;
      const [, ay] = bez([0.18, 0.3], [0.2, 0.62], [0.92, 0.66], [0.95, 0.36], Math.min(1, Math.max(0, (x - 0.18) / 0.77)));
      if (y + s > ay - 0.05 || spots.some(([px, py, ps]) => Math.hypot(px - x, py - y) < ps + s + 0.015)) continue;
      spots.push([x, y, s]);
      if (i % 3 === 0) T.cutFlake(x, y, s * 1.6); else T.cutStar(x, y, s, i % 2 ? 0.003 : 0);
      i++;
    }
    T.goldLine([[0.19, 0.045], [0.94, 0.045]], 0.004);
    for (let x = 0.21; x < 0.94; x += 0.032) T.cutHeart(x, 0.022, 0.006);
  },
};

// ---------------------------------------------------------------- främre ramar
const FRONT = {
  // snödriva med spets, två granar vid ytterkanten
  driva(T) {
    // snödrivan går ända ut till kanten och sluttar ner där, med guldvåg och urklipp hela vägen
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const band = x => Math.min((0.098 + 0.014 * Math.sin(x * 38 + 1.3) + 0.008 * Math.sin(x * 91)) * (1 - 0.5 * sm(0.86, 0.975, x)),
      0.032 + 3.0 * (x - FRAME_R0));
    T.paper();
    T.fill(c => { c.moveTo(FRAME_R0, 0); for (let x = FRAME_R0; x <= 0.975; x += 0.005) c.lineTo(x, band(x)); c.lineTo(0.975, 0); c.closePath(); });
    T.fill(c => pine(c, 0.895, 0.06, 0.38, 0.16));
    T.fill(c => pine(c, 0.765, 0.06, 0.27, 0.13));
    const wave = [];
    for (let x = 0.05; x <= 0.965; x += 0.005) wave.push([x, band(x) - 0.016]);
    T.goldLine(wave, 0.004);
    for (let x = 0.06, i = 0; x < 0.95; x += 0.034, i++) {
      const y = Math.min(0.05, band(x) - 0.034);
      if (i % 2) T.cutCircle(x, y, 0.0085, 0.0035); else T.cutStar(x, y, 0.012);
      T.goldDot(x + 0.017, Math.min(0.024, y - 0.02), 0.0035);
    }
    T.decorateTree(0.895, 0.06, 0.38, 0.16, { holes: 4, balls: 5, star: 0.024 });
    T.decorateTree(0.765, 0.06, 0.27, 0.13, { holes: 3, balls: 3 });
  },

  // snötäckt staket med lykta
  staket(T) {
    const { g, r } = T;
    T.paper();
    T.fill(c => c.rect(FRAME_R0, 0, 0.95, 0.03));
    T.fill(c => { c.rect(0.03, 0.045, 0.8, 0.016); c.rect(0.05, 0.095, 0.78, 0.016); });
    const pickets = [];
    for (let x = 0.045; x < 0.82; x += 0.042) {
      const top = Math.min(0.15 + (r() - 0.5) * 0.015, 0.03 + 3.0 * (x - 0.012 - FRAME_R0));
      pickets.push([x, top]);
      T.fill(c => { c.moveTo(x - 0.012, 0); c.lineTo(x - 0.012, top - 0.024); c.lineTo(x, top); c.lineTo(x + 0.012, top - 0.024); c.lineTo(x + 0.012, 0); c.closePath(); });
    }
    T.fill(c => pine(c, 0.95, 0.03, 0.22, 0.07));
    // guld
    T.goldLine([[0.035, 0.053], [0.83, 0.053]], 0.004);
    T.goldLine([[0.055, 0.103], [0.83, 0.103]], 0.004);
    // urklipp: prickar i spjälorna
    pickets.forEach(([x, top], i) => {
      if (top < 0.1) return;
      T.cutCircle(x, 0.078, 0.004);
      T.goldDot(x, top - 0.034, 0.0035);
    });
  },

  // kälke lastad med julklappar (helt till höger om namnskylten så att den syns)
  kalke(T) {
    const { g } = T;
    const wave = x => 0.07 + 0.009 * Math.sin(x * 48);
    const snowY = x => {
      const t = Math.min(1, Math.max(0, (x - 0.64) / 0.1)), s = t * t * (3 - 2 * t);
      return Math.min(wave(x) * (1 - s) + 0.03 * s, 0.032 + 3.0 * (x - FRAME_R0));
    };
    T.paper(); g.strokeStyle = '#fff';
    T.fill(c => { c.moveTo(FRAME_R0, 0); for (let x = FRAME_R0; x <= 0.97; x += 0.004) c.lineTo(x, snowY(x)); c.lineTo(0.97, 0); c.closePath(); });
    // kälken: med, stöttor, flak och böjd framända (mot mitten av boken)
    const run = c => { c.moveTo(0.962, 0.036); c.lineTo(0.785, 0.036); c.bezierCurveTo(0.748, 0.036, 0.744, 0.086, 0.772, 0.086); };
    const struts = [0.8, 0.88, 0.946];
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = 0.016; g.beginPath(); run(g); g.stroke();
    T.fill(c => c.rect(0.765, 0.076, 0.2, 0.018));
    for (const x of struts) T.fill(c => c.rect(x - 0.008, 0.036, 0.016, 0.045));
    // paketen: ett stort på flaket och ett mindre ovanpå, båda med lock
    const A = { x: 0.785, w: 0.16, y: 0.094, h: 0.1, lid: 0.026 };
    const B = { x: 0.815, w: 0.1, y: A.y + A.h + A.lid, h: 0.062, lid: 0.02 };
    for (const P of [A, B]) {
      T.fill(c => c.rect(P.x, P.y - 0.004, P.w, P.h + 0.008));
      T.fill(c => c.rect(P.x - 0.008, P.y + P.h, P.w + 0.016, P.lid));
    }
    // guld: medar, flakets kant, snören och lockkanter på paketen
    T.gold(); g.lineWidth = 0.006; g.beginPath(); run(g); g.stroke();
    T.goldLine([[0.776, 0.0855], [0.958, 0.0855]], 0.004);
    for (const P of [A, B]) {
      const cx = P.x + P.w / 2;
      g.fillRect(cx - 0.008, P.y - 0.004, 0.016, P.h + P.lid + 0.004);
      T.goldLine([[P.x - 0.004, P.y + P.h + 0.004], [P.x + P.w + 0.004, P.y + P.h + 0.004]], 0.0035);
    }
    g.fillRect(A.x, A.y + A.h / 2 - 0.007, A.w, 0.014);
    // rosett på det översta paketet
    const bx = B.x + B.w / 2, by = B.y + B.h + B.lid;
    const loops = c => { c.ellipse(bx - 0.024, by + 0.014, 0.026, 0.013, 0.45, 0, Math.PI * 2); c.ellipse(bx + 0.024, by + 0.014, 0.026, 0.013, -0.45, 0, Math.PI * 2); };
    T.later.push(() => {
      T.paper(); T.fill(loops); T.gold(); T.fill(loops);
      T.cut(); T.fill(c => { c.ellipse(bx - 0.026, by + 0.015, 0.012, 0.005, 0.45, 0, Math.PI * 2); c.ellipse(bx + 0.026, by + 0.015, 0.012, 0.005, -0.45, 0, Math.PI * 2); });
    });
    T.solidDot(bx, by + 0.006, 0.009);
    // urklipp: stjärnor i det stora paketet, hjärtan i det lilla, hål i flaket
    for (const x of [A.x + A.w * 0.25, A.x + A.w * 0.75]) for (const y of [A.y + A.h * 0.24, A.y + A.h * 0.76]) T.cutStar(x, y, 0.011, 0.003);
    for (const x of [B.x + B.w * 0.22, B.x + B.w * 0.78]) T.cutHeart(x, B.y + B.h * 0.5, 0.009, 0.003);
    for (let x = 0.78; x < 0.96; x += 0.022) if (struts.every(sx => Math.abs(x - sx) > 0.016)) T.cutCircle(x, 0.0855, 0.0032);
    for (const x of struts) T.solidDot(x, 0.058, 0.0055);
    // band: guldvåg, snöflingor och prickar
    const top = [];
    for (let x = 0.04; x <= 0.66; x += 0.004) top.push([x, snowY(x) - 0.014]);
    T.goldLine(top, 0.0035);
    for (let x = 0.06, i = 0; x < 0.64; x += 0.04, i++) {
      if (i % 2) T.cutFlake(x, 0.038, 0.013); else T.cutCircle(x, 0.038, 0.006);
    }
  },

  // pepparkakshus med glasyr
  pepparkaka(T) {
    const { g } = T;
    T.paper();
    const icing = x => Math.min(0.085 + 0.01 * Math.cos((x - 0.03) * 120), 0.032 + 3.0 * (x - FRAME_R0));
    T.fill(c => { c.moveTo(FRAME_R0, 0); for (let x = FRAME_R0; x <= 0.74; x += 0.003) c.lineTo(x, icing(x)); c.lineTo(0.74, 0); c.closePath(); });
    // hus
    T.fill(c => c.rect(0.745, 0, 0.19, 0.212));   // går in under taket så att det inte blir en skarv
    T.fill(c => { c.moveTo(0.725, 0.2); c.lineTo(0.84, 0.34); c.lineTo(0.955, 0.2); c.closePath(); });
    T.fill(c => c.rect(0.885, 0.24, 0.025, 0.08));   // skorsten: egen fyllning så att den inte blir ett hål
    T.fill(c => pine(c, 0.7, 0.04, 0.2, 0.08));
    // guld: glasyr på taket, godis, dörrkarm
    const roofL = [], roofR = [];
    for (let k = 0; k <= 10; k++) {
      roofL.push([0.73 + k * 0.011, 0.21 + k * 0.0128 + (k % 2 ? -0.008 : 0)]);
      roofR.push([0.84 + k * 0.011, 0.34 - k * 0.0128 - 0.01 + (k % 2 ? -0.008 : 0)]);
    }
    T.goldLine(roofL, 0.004); T.goldLine(roofR, 0.004);
    for (const [x, y] of [[0.775, 0.235], [0.84, 0.29], [0.905, 0.235], [0.81, 0.255], [0.87, 0.26]]) T.solidDot(x, y, 0.007);
    const wave = [];
    for (let x = 0.03; x <= 0.725; x += 0.003) wave.push([x, icing(x) - 0.014]);
    T.goldLine(wave, 0.0035);
    T.gold(); g.lineWidth = 0.004; g.strokeRect(0.82, 0.0, 0.04, 0.095);
    // urklipp: fönster, dörr, hjärta i gaveln, mönster i glasyren
    T.window(0.775, 0.12, 0.034, 0.04);
    T.window(0.9, 0.12, 0.034, 0.04);
    T.cutRect(0.84, 0.0, 0.032, 0.088);
    T.cutHeart(0.84, 0.255, 0.014, 0.004);
    let i = 0;
    for (let x = 0.05; x < 0.7; x += 0.036, i++) {
      if (i % 2) T.cutStar(x, 0.045, 0.011, 0.003); else T.cutCircle(x, 0.045, 0.007);
    }
  },
  // julklappar med rosetter
  paket(T, left) {
    const { g, r } = T;
    const band = x => Math.min(0.075 + 0.01 * Math.sin(x * 55), 0.032 + 3.0 * (x - FRAME_R0));
    T.paper();
    T.fill(c => { c.moveTo(FRAME_R0, 0); for (let x = FRAME_R0; x <= 0.7; x += 0.004) c.lineTo(x, band(x)); c.lineTo(0.7, 0); c.closePath(); });
    // [x, y, b, h, var snöret sitter (andel av bredden)]: det övre paketet står förskjutet, så att dess snöre
    // inte fortsätter rakt ner i det nedre paketets snöre
    const boxes = [[0.69, 0.03, 0.1, 0.1, 0.5], [0.78, 0.03, 0.18, 0.15, 0.36], [0.835, 0.18, 0.11, 0.1, 0.5]];
    for (const [x, y, w, h] of boxes) T.fill(c => c.rect(x, y, w, h));
    T.fill(c => c.rect(FRAME_R0, 0, 0.96, 0.035));
    // mönster i paketen (urklipp) undvikande snörena
    for (const [x, y, w, h, f] of boxes) {
      const rx = x + w * f, ry = y + h / 2;
      for (let gx = x + 0.018; gx < x + w - 0.01; gx += 0.026) for (let gy = y + 0.018; gy < y + h - 0.01; gy += 0.026) {
        if (Math.abs(gx - rx) < 0.016 || Math.abs(gy - ry) < 0.016) continue;
        if ((Math.round(gx * 100) + Math.round(gy * 100)) % 2) T.cutCircle(gx, gy, 0.0045); else T.cutStar(gx, gy, 0.006);
      }
      // snören i guld
      T.gold(); g.fillRect(rx - 0.007, y, 0.014, h); g.fillRect(x, ry - 0.007, w, 0.014);
    }
    // rosetter
    for (const [x, y, w, h, f] of [boxes[0], boxes[2]]) {
      const bx = x + w * f, by = y + h;
      T.later.push(() => {
        T.paper(); T.fill(c => { c.ellipse(bx - 0.02, by + 0.012, 0.022, 0.012, 0.4, 0, Math.PI * 2); c.ellipse(bx + 0.02, by + 0.012, 0.022, 0.012, -0.4, 0, Math.PI * 2); });
        T.gold(); T.fill(c => { c.ellipse(bx - 0.02, by + 0.012, 0.022, 0.012, 0.4, 0, Math.PI * 2); c.ellipse(bx + 0.02, by + 0.012, 0.022, 0.012, -0.4, 0, Math.PI * 2); });
        T.cut(); T.fill(c => { c.ellipse(bx - 0.02, by + 0.012, 0.011, 0.005, 0.4, 0, Math.PI * 2); c.ellipse(bx + 0.02, by + 0.012, 0.011, 0.005, -0.4, 0, Math.PI * 2); });
      });
      T.solidDot(bx, by + 0.006, 0.008);
    }
    // band: hjärtan och prickar
    const wave = [];
    for (let x = 0.05; x <= 0.68; x += 0.004) wave.push([x, band(x) - 0.013]);
    T.goldLine(wave, 0.0035);
    for (let x = 0.06, i = 0; x < 0.67; x += 0.036, i++) {
      if (i % 2) T.cutHeart(x, 0.04, 0.008, 0.003); else T.cutCircle(x, 0.04, 0.006);
    }
  },

  // adventsljusstake med sju ljus
  ljusstake(T, left) {
    const { g } = T;
    const xc = 0.82, n = 7, sp = 0.038;
    const band = x => Math.min(0.07 + 0.008 * Math.cos(x * 70), 0.032 + 3.0 * (x - FRAME_R0));
    T.paper();
    T.fill(c => { c.moveTo(FRAME_R0, 0); for (let x = FRAME_R0; x <= 0.97; x += 0.004) c.lineTo(x, band(x)); c.lineTo(0.97, 0); c.closePath(); });
    // stakens trappformade fot
    const steps = [];
    for (let i = 0; i < n; i++) { const k = Math.min(i, n - 1 - i); steps.push([xc + (i - 3) * sp, 0.1 + k * 0.022]); }
    T.fill(c => { c.moveTo(xc - 3.6 * sp, 0.03); for (const [x, y] of steps) { c.lineTo(x - sp / 2, y); c.lineTo(x + sp / 2, y); } c.lineTo(xc + 3.6 * sp, 0.03); c.closePath(); });
    // ljusen och lågorna
    const flames = [];
    steps.forEach(([x, y], i) => {
      const ch = 0.09 + Math.min(i, n - 1 - i) * 0.012;
      T.fill(c => c.rect(x - 0.008, y - 0.002, 0.016, ch));
      flames.push([x, y + ch]);
    });
    for (const [x, y] of flames) {
      T.later.push(() => {
        const fl = c => { c.moveTo(x, y + 0.04); c.quadraticCurveTo(x + 0.018, y + 0.012, x, y + 0.002); c.quadraticCurveTo(x - 0.018, y + 0.012, x, y + 0.04); };
        T.paper(); T.fill(fl); T.gold(); T.fill(fl);
      });
    }
    // guld: kant längs trappan och ljusens hylsor
    const edge = [[xc - 3.6 * sp + 0.01, 0.04]];
    for (const [x, y] of steps) edge.push([x - sp / 2, y - 0.01], [x + sp / 2, y - 0.01]);
    edge.push([xc + 3.6 * sp - 0.01, 0.04]);
    T.goldLine(edge, 0.004);
    for (const [x, y] of steps) T.goldLine([[x - 0.011, y + 0.004], [x + 0.011, y + 0.004]], 0.006);
    // urklipp: hjärtan i foten, stjärnor i bandet
    steps.forEach(([x, y], i) => { if (y > 0.11) T.cutHeart(x, (y + 0.03) / 2 + 0.005, 0.007, 0.0025); });
    for (let x = 0.06, i = 0; x < 0.64; x += 0.036, i++) {
      if (i % 2) T.cutStar(x, 0.04, 0.01, 0.003); else T.cutCircle(x, 0.04, 0.0055);
    }
  },
};

FRONT.jarnek = FRONT.dalahast = FRONT.kalke;   // gamla namn i bok.json

// skylt för bildtexten (vänstersidans främre ram)
function drawPlaque(T, pl) {
  const { g } = T;
  const path = (inset = 0) => {
    const { x, w, y0, y1 } = pl, rr = 0.03 - inset;
    const l = x - w / 2 + inset, rt = x + w / 2 - inset, t = y1 - inset, b = y0 + inset;
    g.beginPath();
    g.moveTo(l, b); g.lineTo(l, t - rr); g.quadraticCurveTo(l, t, l + rr, t);
    g.lineTo(rt - rr, t); g.quadraticCurveTo(rt, t, rt, t - rr); g.lineTo(rt, b);
    g.closePath();
  };
  T.paper(); path(); g.fill();
  T.gold(); g.lineWidth = 0.004; path(0.012); g.stroke();
  for (let x = pl.x - pl.w / 2 + 0.035; x < pl.x + pl.w / 2 - 0.025; x += 0.024) T.cutCircle(x, pl.y1 - 0.024, 0.0032);
  for (const sx of [-1, 1]) T.solidStar(pl.x + sx * (pl.w / 2 - 0.03), pl.y0 + 0.03, 0.011);
}

// ---------------------------------------------------------------- avståndsfält
// Avstånd i pixlar (chamfer 3-4) från varje pixel med inside=1 till närmaste pixel med inside=0.
function distField(inside, cw, ch) {
  const N = cw * ch, INF = 1e9, dist = new Float32Array(N);
  for (let i = 0; i < N; i++) dist[i] = inside[i] ? INF : 0;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = y * cw + x;
    if (!dist[i]) continue;
    let v = dist[i];
    if (x > 0) v = Math.min(v, dist[i - 1] + 3);
    if (y > 0) {
      v = Math.min(v, dist[i - cw] + 3);
      if (x > 0) v = Math.min(v, dist[i - cw - 1] + 4);
      if (x < cw - 1) v = Math.min(v, dist[i - cw + 1] + 4);
    } else v = Math.min(v, 3);
    dist[i] = v;
  }
  for (let y = ch - 1; y >= 0; y--) for (let x = cw - 1; x >= 0; x--) {
    const i = y * cw + x;
    if (!dist[i]) continue;
    let v = dist[i];
    if (x < cw - 1) v = Math.min(v, dist[i + 1] + 3);
    if (y < ch - 1) {
      v = Math.min(v, dist[i + cw] + 3);
      if (x < cw - 1) v = Math.min(v, dist[i + cw + 1] + 4);
      if (x > 0) v = Math.min(v, dist[i + cw - 1] + 4);
    }
    dist[i] = v;
  }
  for (let i = 0; i < N; i++) dist[i] /= 3;
  return dist;
}

// ---------------------------------------------------------------- relief för guldet
// Varje guldform får en profil från kanten in mot mitten: hög kant, grop, hög mittpunkt.
function goldRelief(d, cw, ch, cap = 7, k = 0.9) {
  const N = cw * ch;
  const gold = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const a = d[i * 4 + 3], R = d[i * 4], B = d[i * 4 + 2];
    gold[i] = a > 128 && B > 20 && R < B * 0.55 ? 1 : 0;
  }
  return reliefFromMask(gold, cw, ch, cap, k);
}

function reliefFromMask(gold, cw, ch, cap = 7, k = 0.9) {
  const N = cw * ch;
  const dist = distField(gold, cw, ch);
  // största avståndet i varje sammanhängande guldform
  const label = new Int32Array(N).fill(-1), maxD = [], queue = new Int32Array(N);
  for (let s = 0; s < N; s++) {
    if (!gold[s] || label[s] >= 0) continue;
    const id = maxD.length; let m = 0, qh = 0, qt = 0;
    queue[qt++] = s; label[s] = id;
    while (qh < qt) {
      const i = queue[qh++], x = i % cw;
      m = Math.max(m, dist[i]);
      if (x > 0 && gold[i - 1] && label[i - 1] < 0) { label[i - 1] = id; queue[qt++] = i - 1; }
      if (x < cw - 1 && gold[i + 1] && label[i + 1] < 0) { label[i + 1] = id; queue[qt++] = i + 1; }
      if (i >= cw && gold[i - cw] && label[i - cw] < 0) { label[i - cw] = id; queue[qt++] = i - cw; }
      if (i + cw < N && gold[i + cw] && label[i + cw] < 0) { label[i + cw] = id; queue[qt++] = i + cw; }
    }
    maxD.push(m);
  }
  // höjd: profil över t = avstånd / formens största avstånd
  const h = new Float32Array(N);
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < N; i++) {
    if (!gold[i]) continue;
    const dm = maxD[label[i]], dd = dist[i], t = Math.min(1, dd / Math.max(dm, 0.5));
    let f;
    if (dm < 3.5) f = Math.sin(t * Math.PI / 2);                        // tunna linjer: rundad rygg
    else {
      const rim = Math.exp(-(((t - 0.22) / 0.14) ** 2));
      const center = sm(0.55, 1.0, t);
      f = 0.25 * sm(0, 0.1, t) + 0.75 * Math.max(rim, center);           // hög kant, grop, hög mitt
    }
    h[i] = f * Math.min(dm, cap);
  }
  // normalkarta (tangentrum, +v uppåt i bilden)
  const c = canvas(cw, ch), g = c.getContext('2d'), img = g.createImageData(cw, ch), o = img.data;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = y * cw + x;
    const hx = (x < cw - 1 ? h[i + 1] : h[i]) - (x > 0 ? h[i - 1] : h[i]);
    const hy = (y < ch - 1 ? h[i + cw] : h[i]) - (y > 0 ? h[i - cw] : h[i]);
    let nx = -hx * k * 0.5, ny = hy * k * 0.5, nz = 1;
    const l = Math.hypot(nx, ny, nz);
    o[i * 4] = (nx / l * 0.5 + 0.5) * 255;
    o[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255;
    o[i * 4 + 2] = (nz / l * 0.5 + 0.5) * 255;
    o[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function drawFrame(kind, design, side, seed, caption = '', opt = {}) {
  const r = rng(seed);
  const sign = kind === 'skylt';
  const R0 = sign ? PLAQUE.r0 : FRAME_R0, W = sign ? (opt.w ?? PLAQUE.w) : 0.96;
  const H = kind === 'bak' ? 0.64 : sign ? (opt.h ?? PLAQUE.h) : 0.48, P = FRAME_PX;   // en skylt kan bli högre för ett stort namn
  const cw = Math.round(W * P), ch = Math.round(H * P);
  const c = canvas(cw, ch), g = c.getContext('2d');
  const left = side === 'L';
  if (left) g.setTransform(-P, 0, 0, -P, (R0 + W) * P, H * P);
  else g.setTransform(P, 0, 0, -P, -R0 * P, H * P);
  const T = frameTools(g, r, H);
  // namnskylten är en egen liten uppvikt bit framför den främre ramen
  const plaque = sign ? { x: R0 + W / 2, w: W - 0.004, y0: 0, y1: H - 0.004 } : null;
  if (kind === 'bak') (BACK[design] || BACK.valv)(T, left);
  else if (kind === 'fram') (FRONT[design] || FRONT.driva)(T, left);
  T.later.forEach(fn => fn());
  if (plaque) drawPlaque(T, plaque);
  g.globalCompositeOperation = 'source-over';
  g.setTransform(1, 0, 0, 1, 0, 0);

  // mörkare kanter längs klippen (pappersdjup) + lite korn
  // Avståndet till närmaste klippkant lagras i G-kanalen (0..1 = 0..FRAME_EDGE_MAX), så att
  // kantlinjen (färg, bredd, mjukhet) kan ändras i editorn utan att ritas om.
  const img = g.getImageData(0, 0, cw, ch), d = img.data;
  const inside = new Uint8Array(cw * ch);
  for (let i = 0; i < inside.length; i++) inside[i] = d[i * 4 + 3] > 127 ? 1 : 0;
  const edgeD = distField(inside, cw, ch), edgeMax = FRAME_EDGE_MAX * P;
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    if (d[i + 3] < 8) continue;
    const k = 0.985 + 0.015 * r();
    d[i] *= k; d[i + 2] *= k;
    d[i + 1] = Math.round(Math.min(1, edgeD[j] / edgeMax) * 255);
  }
  g.putImageData(img, 0, 0);
  const relief = goldRelief(d, cw, ch);

  if (plaque && caption) {
    const px = left ? (R0 + W - plaque.x) * P : (plaque.x - R0) * P;
    g.fillStyle = '#5b4f45';
    g.font = `400 ${0.058 * P}px ${FONT_HAND}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(caption, px, (H - (plaque.y0 + plaque.y1) / 2 + 0.006) * P, plaque.w * P * 0.82);
  }

  // hur högt ramen når nära falsen: minsta r/y över kolumnerna
  let ratio = Infinity;
  for (let x = 0; x < cw; x += 3) {
    let top = -1;
    for (let y = 0; y < ch; y += 2) if (d[(y * cw + x) * 4 + 3] > 128) { top = y; break; }
    if (top < 0) continue;
    const yy = H - top / P;
    const rr = left ? R0 + W - x / P : R0 + x / P;
    if (yy > 0.01) ratio = Math.min(ratio, rr / yy);
  }
  return { canvas: c, relief, width: W, height: H, r0: R0, ratio };
}


// ---------------------------------------------------------------- guld i barnens teckningar
// Gula partier (t.ex. stjärnan i toppen av granen) blir bladguld: en mjuk mask (R) för var
// guldet sitter och en reliefkarta med samma profil som ramarnas guld.
export function drawingGold(image) {
  const cw = image.width, ch = image.height;
  const src = canvas(cw, ch), sg = src.getContext('2d');
  sg.drawImage(image, 0, 0, cw, ch);
  const d = sg.getImageData(0, 0, cw, ch).data;
  const N = cw * ch, w = new Float32Array(N);
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < N; i++) {
    const r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn;
    if (c < 0.05) continue;
    let h;
    if (mx === r) h = 60 * (((g - b) / c) % 6); else if (mx === g) h = 60 * ((b - r) / c + 2); else h = 60 * ((r - g) / c + 4);
    if (h < 0) h += 360;
    // gult: kulör 42-75 grader, mättat och ljust (inte bruna stammar eller orange)
    w[i] = sm(38, 46, h) * (1 - sm(70, 80, h)) * sm(0.35, 0.55, c / mx) * sm(0.5, 0.7, mx);
  }
  // fyll små glipor mellan tuschstrecken och mjuka upp kanten lite
  const m = canvas(cw, ch), mg = m.getContext('2d'), mi = mg.createImageData(cw, ch);
  for (let i = 0; i < N; i++) { const v = Math.round(w[i] * 255); mi.data.set([v, v, v, 255], i * 4); }
  mg.putImageData(mi, 0, 0);
  const blur = canvas(cw, ch), bg = blur.getContext('2d');
  bg.filter = `blur(${Math.max(1, Math.round(cw / 400))}px)`;
  bg.drawImage(m, 0, 0);
  const bd = bg.getImageData(0, 0, cw, ch);
  const bin = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const v = sm(0.25, 0.55, bd.data[i * 4] / 255);
    bin[i] = v > 0.5 ? 1 : 0;
    const o = Math.round(v * 255);
    bd.data[i * 4] = bd.data[i * 4 + 1] = bd.data[i * 4 + 2] = o; bd.data[i * 4 + 3] = 255;
  }
  bg.filter = 'none';
  bg.putImageData(bd, 0, 0);
  return { mask: blur, relief: reliefFromMask(bin, cw, ch, 7, 0.9) };
}

// ------------------------------------------------------------------ guldskiva (snurrande del i guld)
// Kantens avstånd från (cx, cy) i 360 riktningar (sista täckta punkten längs strålen), utjämnat.
function edgeRadii(d, W, H, cx, cy) {
  const A = 360, R = new Float32Array(A), maxR = Math.hypot(W, H);
  for (let i = 0; i < A; i++) {
    const t = i / A * Math.PI * 2, dx = Math.cos(t), dy = Math.sin(t);
    let last = 0;
    for (let r = 0; r < maxR; r += 0.5) {
      const x = Math.round(cx + dx * r), y = Math.round(cy + dy * r);
      if (x < 0 || y < 0 || x >= W || y >= H) break;
      if (d[(y * W + x) * 4 + 3] >= 128) last = r;
    }
    R[i] = last;
  }
  const Rs = new Float32Array(A);
  for (let i = 0; i < A; i++) { let s = 0; for (let j = -4; j <= 4; j++) s += R[(i + j + A) % A]; Rs[i] = Math.max(1, s / 9); }
  const edgeAt = t => {
    const f = ((t / (Math.PI * 2)) % 1 + 1) % 1 * A, i0 = Math.floor(f) % A, i1 = (i0 + 1) % A, w = f - Math.floor(f);
    return Rs[i0] * (1 - w) + Rs[i1] * w;
  };
  return { Rs, edgeAt };
}

// Gör en utklippt del helt rund: bilden sträcks ut radiellt kring pivoten (px, py i 0..1) så att delens kant
// hamnar på en cirkel som täcker hela den ursprungliga delen (största kantavståndet, lite till).
// Raka strålar från pivoten (ekrar) förblir raka. Svarar { canvas, radius } med pivoten mitt i bilden.
export function roundPart(image, px, py, grow = 1.03) {
  const W = image.width, H = image.height;
  const sc = canvas(W, H), sg = sc.getContext('2d', { willReadFrequently: true });
  sg.drawImage(image, 0, 0, W, H);
  const d = sg.getImageData(0, 0, W, H).data;
  const cx = px * W, cy = py * H;
  const { Rs, edgeAt } = edgeRadii(d, W, H, cx, cy);
  let rmax = 0;
  for (const v of Rs) rmax = Math.max(rmax, v);
  const R = Math.ceil(rmax * grow), S = 2 * R + 4, c0 = S / 2;
  const oc = canvas(S, S), og = oc.getContext('2d'), img = og.createImageData(S, S), o = img.data;
  const at = (x, y, ch) => d[(Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))) * 4 + ch];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - c0, dy = y + 0.5 - c0, r = Math.hypot(dx, dy), i = (y * S + x) * 4;
    const cover = Math.min(1, Math.max(0, R + 0.5 - r));
    if (cover <= 0) continue;
    const t = Math.atan2(dy, dx), sr = Math.min(r, R) / R * Math.max(1, edgeAt(t) - 1.5);
    const sx = cx + Math.cos(t) * sr - 0.5, sy = cy + Math.sin(t) * sr - 0.5;
    const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0;
    for (let ch = 0; ch < 3; ch++) {
      o[i + ch] = (at(x0, y0, ch) * (1 - fx) + at(x0 + 1, y0, ch) * fx) * (1 - fy)
        + (at(x0, y0 + 1, ch) * (1 - fx) + at(x0 + 1, y0 + 1, ch) * fx) * fy;
    }
    o[i + 3] = cover * 255;
  }
  og.putImageData(img, 0, 0);
  return { canvas: oc, radius: R };
}
// Delen blir massivt guld formad som en kupol: högst i pivoten, ner mot kanten åt alla håll (kantens avstånd
// från pivoten mäts runt om, så att även en oval skiva får en jämn kupol). Teckningens streck blir fåror i
// guldet: bilden används som höjdkarta (ljust = högt). Svarar { normal, dome(x, y), radius }:
// normal är en normalkarta för strecken, dome(x, y) kupolens höjd 0..1 i en punkt (x, y i 0..1 från
// övre vänstra hörnet) och radius kantens medelavstånd från pivoten, i bildpunkter.
export function spinGold(image, px, py, { depth = 4, k = 0.9 } = {}) {
  const W = image.width, H = image.height, N = W * H;
  const c0 = canvas(W, H), g0 = c0.getContext('2d');
  g0.drawImage(image, 0, 0, W, H);
  const d = g0.getImageData(0, 0, W, H).data;
  const cx = px * W, cy = py * H;
  const { Rs, edgeAt } = edgeRadii(d, W, H, cx, cy);
  const A = Rs.length;
  const dome = (x, y) => {
    const dx = x * W - cx, dy = y * H - cy;
    const t = Math.hypot(dx, dy) / edgeAt(Math.atan2(dy, dx));
    return t >= 1 ? 0 : 1 - t * t;
  };
  // strecken: ljust papper högt, tusch lågt, lite utjämnat
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let h = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const lum = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
    h[i] = d[i * 4 + 3] < 128 ? depth : sm(0.42, 0.82, lum) * depth;
  }
  const blur = src => {
    const o = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0, n = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const xx = x + i, yy = y + j;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        s += src[yy * W + xx]; n++;
      }
      o[y * W + x] = s / n;
    }
    return o;
  };
  h = blur(blur(h));
  const c = canvas(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), o = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const hx = (x < W - 1 ? h[i + 1] : h[i]) - (x > 0 ? h[i - 1] : h[i]);
    const hy = (y < H - 1 ? h[i + W] : h[i]) - (y > 0 ? h[i - W] : h[i]);
    const nx = -hx * k * 0.5, ny = hy * k * 0.5, l = Math.hypot(nx, ny, 1);
    o[i * 4] = (nx / l * 0.5 + 0.5) * 255;
    o[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255;
    o[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255;
    o[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  let rm = 0;
  for (let i = 0; i < A; i++) rm += Rs[i];
  return { normal: c, dome, radius: rm / A };
}

// Silver till en rund platta (från roundPart): ljust silver där teckningen är ljus, och med "smuts" (0..1) sot i
// fårorna (tuschet), fläckar och en mörkare kant. Svarar { color, rough }: färg (med plattans alfa) och
// roughness i grönt (smutsen är mattare).
export function dirtySilver(src, amount = 0.6, seed = 7) {
  const W = src.width, H = src.height, N = W * H;
  const sg = src.getContext('2d', { willReadFrequently: true });
  const d = sg.getImageData(0, 0, W, H).data;
  const r = rng(seed);
  // fläckar: mjuka klickar i låg upplösning, uppskalade
  const lw = 48, lh = Math.max(8, Math.round(48 * H / W));
  const lo = canvas(lw, lh), lg = lo.getContext('2d');
  lg.fillStyle = '#000'; lg.fillRect(0, 0, lw, lh);
  for (let i = 0; i < 70; i++) {
    const x = r() * lw, y = r() * lh, rad = 1.5 + r() * 6, a = 0.12 + r() * 0.35;
    const gr = lg.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    lg.fillStyle = gr; lg.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const big = canvas(W, H), bgc = big.getContext('2d', { willReadFrequently: true });
  bgc.imageSmoothingQuality = 'high';
  bgc.drawImage(lo, 0, 0, W, H);
  const blot = bgc.getImageData(0, 0, W, H).data;
  const cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 2;
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const out = canvas(W, H), og = out.getContext('2d'), oi = og.createImageData(W, H), o = oi.data;
  const ro = canvas(W, H), rg = ro.getContext('2d'), ri = rg.createImageData(W, H), q = ri.data;
  const silver = [214, 216, 220], grime = [78, 70, 60];
  for (let i = 0; i < N; i++) {
    const x = i % W, y = (i / W) | 0;
    const lum = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
    const groove = 1 - sm(0.42, 0.82, lum);
    const edge = sm(0.78, 1.0, Math.hypot(x - cx, y - cy) / R);
    const speck = r() < 0.004 ? 0.6 : 0;
    const dirt = Math.min(1, amount * (0.75 * groove + 0.55 * blot[i * 4] / 255 + 0.6 * edge + speck));
    const shade = 0.82 + 0.18 * lum;          // tuschets ljushet ger lite liv även i rent silver
    for (let ch = 0; ch < 3; ch++) o[i * 4 + ch] = (silver[ch] * shade * (1 - dirt * 0.85) + grime[ch] * dirt * 0.85);
    o[i * 4 + 3] = d[i * 4 + 3];
    const rough = 0.26 + 0.55 * dirt;
    q[i * 4] = q[i * 4 + 1] = q[i * 4 + 2] = rough * 255; q[i * 4 + 3] = 255;
  }
  og.putImageData(oi, 0, 0);
  rg.putImageData(ri, 0, 0);
  return { color: out, rough: ro };
}
