// Pop-up-boken: styva kartongblad som vrids kring ryggen, och utklipp som reser sig
// när ett uppslag öppnas och viks ihop när man bläddrar vidare.
import * as THREE from 'three';
import { drawCover, drawSpread, drawGlow, drawGreetingPanel, drawFrame, drawingGold, spinGold, roundPart, dirtySilver, soundIcon, smokePuff, glint, BACK_DESIGNS, FRONT_DESIGNS, PLAQUE, toTexture, paperGrain, rng } from './textures.js';
import { createUfoShow, burst } from './ufo.js';
import { loadCutout, buildCutout, buildTab, addTranslucency, makeDrawingMaterial, makeFrameMaterial, makeGhostMaterial, addBaubles, makeSoundIcon, panelData, PAPER_T, SHARED } from './cutout.js';
import { t } from './sprak.js';

export const PAGE_W = 1.0;       // sidans bredd (från ryggen ut)
export const PAGE_H = 1.15;      // sidans höjd (längs ryggen)
const BOARD_T = 0.005;           // innerbladens tjocklek (tunt papper)
const COVER_T = 0.005;           // pärmarnas tjocklek (lika tunna som sidorna)
const GAP = 0.008;               // luft mellan bladen där de vikta figurerna ligger
const COVER_OVER = 0.025;        // pärmens överhäng
const PAGE_PX = 1024;            // texturupplösning per sida
const FRAME_BACK_Z = 0.574;      // bakre ramens vikkant (0 = bakkant, 1 = framkant)
const FRAME_FRONT_Z = 0.94;      // främre ramens vikkant
const PLAQUE_Z = 0.985;          // namnskyltarnas vikkant, längst fram

const smooth = t => t * t * (3 - 2 * t);
// sista uppslaget (hälsningen) har inga ramar om man inte ber om det
const framedSpread = spec => spec.ramar === true || (spec.ramar !== false && spec.bakgrund !== 'halsning');
const easeInOut = t => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));
const smoothstep = (a, b, x) => smooth(Math.min(1, Math.max(0, (x - a) / (b - a))));
const lerp = (a, b, t) => a + (b - a) * t;

const _iconPos = new THREE.Vector3();

// var tuschet sitter i en genomskinlig namnbild (0..1, y uppifrån), med lite marginal
function inkBox(img) {
  const sc = Math.min(1, 400 / img.width), cw = Math.max(1, Math.round(img.width * sc)), ch = Math.max(1, Math.round(img.height * sc));
  const c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, cw, ch);
  const d = g.getImageData(0, 0, cw, ch).data;
  let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (d[(y * cw + x) * 4 + 3] > 40) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return { x0: 0, y0: 0, x1: 1, y1: 1 };
  const m = 0.02;
  return { x0: Math.max(0, x0 / cw - m), y0: Math.max(0, y0 / ch - m), x1: Math.min(1, (x1 + 1) / cw + m), y1: Math.min(1, (y1 + 1) / ch + m) };
}
const piece_seed = s => { let h = 0; for (const ch of String(s || '')) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) % 1000; };

export class Book {
  constructor(renderer, config, greeting, { envMap = null } = {}) {
    this.renderer = renderer;
    this.envMap = envMap;
    this.config = config;
    this.greeting = greeting;
    this.root = new THREE.Group();
    this.leaves = [];
    this.spreads = [];      // index k (1..N-1): { left:[...], right:[...] }
    this.current = 0;       // antal blad som ligger till vänster
    this.listeners = [];
    this.layers = [];       // ramarna fram och bak, som kan gömmas (bok.json: "dolda")
    this.editMode = false;  // i editorn syns gömda ramar som genomskinliga spöken
    this.goldCache = new Map();
    this.interactive = [];  // figurer man kan klicka på (t.ex. granen som bjällrar)
    this.smokers = [];      // figurer med skorstenar som ryker (bok.json: "rok")
    this.puffs = [];        // rökmolnen (återanvänds)
    this.ufoPieces = [];    // paket som kallar på UFO:t (bok.json: "ufo")
    this.spinPieces = [];   // figurer med en snurrande del (bok.json: "snurra" eller en <bild>.snurra.png)
    this.seqPieces = [];    // figurer som visar en bildsekvens när man trycker (bok.json: "sekvens")
    this.show = null;       // UFO-attacken som pågår
    this.confetti = null;   // konfettin efter explosionen
  }

  get lastIndex() { return this.leaves.length - 1; }   // = antal uppslag

  onChange(fn) { this.listeners.push(fn); }
  emit() { this.listeners.forEach(fn => fn(this.current)); }

  async build(texLoader) {
    const R = this.renderer;
    const spreadsCfg = this.config.uppslag || [];
    const S = spreadsCfg.length;

    // handskrivna namn till namnskyltarna (genomskinliga PNG:er från klipp.py)
    const nameTex = new Map();
    for (const spec of spreadsCfg) for (const t of [].concat(spec.text ?? [])) if (t && typeof t === 'object' && t.bild) nameTex.set(t.bild, null);
    await Promise.all([...nameTex.keys()].map(async n => {
      try {
        const tx = await texLoader.loadAsync(`utklipp/${n}.png`);
        tx.colorSpace = THREE.SRGBColorSpace;
        tx.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy());
        nameTex.set(n, tx);
      } catch { console.warn(`Hittar inte utklipp/${n}.png, skriver namnet som text i stället`); }
    }));
    // handskriven hälsning (bok.json: "halsning": { "bild": "halsning" }) i stället för tryckt text
    let greetImg = null;
    if (this.greeting.bild) {
      greetImg = await new THREE.ImageLoader().loadAsync(`utklipp/${this.greeting.bild}.png`)
        .catch(() => { console.warn(`Hittar inte utklipp/${this.greeting.bild}.png, skriver hälsningen som text`); return null; });
    }
    const N = S + 1;                    // pärm + (S-1) innerblad + bakpärm
    const pw = PAGE_PX, ph = Math.round(PAGE_PX * PAGE_H / PAGE_W);

    const grain = toTexture(paperGrain(), R, { srgb: false, repeat: 3 });
    this.mats = {
      grain,
      paperFront: addTranslucency(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, bumpMap: grain, bumpScale: 0.7 }), { grainInWorld: true }),
      paperBack: addTranslucency(new THREE.MeshStandardMaterial({ color: 0xfbf9f4, roughness: 0.92, side: THREE.BackSide, bumpMap: grain, bumpScale: 0.6 }), { grainInWorld: true }),
      paperEdge: new THREE.MeshStandardMaterial({ color: 0xeeebe4, roughness: 0.95, side: THREE.DoubleSide }),
      tab: new THREE.MeshStandardMaterial({ color: 0xfbfaf6, roughness: 0.92, bumpMap: grain, bumpScale: 0.5 }),
      boardEdge: new THREE.MeshStandardMaterial({ color: 0xf1eee8, roughness: 0.95 }),
      coverEdge: new THREE.MeshStandardMaterial({ color: 0x6a1418, roughness: 0.8 }),
      envMap: this.envMap,
      cutoutFronts: [],   // barnens teckningar och hälsningsskylten
      frameMats: [],      // utklippta ramar
      pageMats: [],       // innersidornas ytor
      coverMats: [],      // pärmarnas utsidor med guldtryck
    };

    // ----- texturer för alla sidor
    const front = new Array(N), back = new Array(N);
    const cov = drawCover(pw + 32, ph + 64, this.config.titel || t('titel'),
      this.greeting.till ? t('till', this.greeting.till) : (this.config.undertitel || ''));
    front[0] = { map: toTexture(cov.col, R), mr: toTexture(cov.mr, R, { srgb: false }), relief: toTexture(cov.relief, R, { srgb: false }) };
    const bcov = drawCover(pw + 32, ph + 64, '', '', true);
    back[N - 1] = { map: toTexture(bcov.col, R), mr: toTexture(bcov.mr, R, { srgb: false }), relief: toTexture(bcov.relief, R, { srgb: false }), rot: true };
    for (let k = 1; k <= S; k++) {
      const spec = spreadsCfg[k - 1];
      // med ramar hamnar bildtexten på framramen i stället för på sidan
      const [L, Rr] = drawSpread(pw, ph, { ...spec, text: '' }, this.greeting, 100 + k);   // texten står på namnskyltarna
      back[k - 1] = { map: toTexture(L, R) };
      front[k] = { map: toTexture(Rr, R) };
      if (framedSpread(spec)) {
        const [gl, gr] = drawGlow(128, Math.round(128 * PAGE_H / PAGE_W), FRAME_BACK_Z - 0.01);
        back[k - 1].glow = toTexture(gl, R);
        front[k].glow = toTexture(gr, R);
      }
    }

    // ----- blad
    let yR = 0;
    const thick = i => (i === 0 || i === N - 1) ? COVER_T : BOARD_T;
    const yRight = new Array(N), yLeft = new Array(N);
    for (let i = N - 1; i >= 0; i--) { yRight[i] = yR + thick(i) / 2; yR += thick(i) + GAP; }
    let yL = 0;
    for (let i = 0; i < N; i++) { yLeft[i] = yL + thick(i) / 2; yL += thick(i) + GAP; }

    for (let i = 0; i < N; i++) {
      const cover = i === 0 || i === N - 1;
      const w = cover ? PAGE_W + COVER_OVER : PAGE_W;
      const h = cover ? PAGE_H + COVER_OVER * 2 : PAGE_H;
      const t = thick(i);
      const geo = new THREE.BoxGeometry(w, t, h);
      geo.translate(w / 2, 0, 0);
      const faceMat = (f) => {
        const m = new THREE.MeshStandardMaterial({ map: f.map, roughness: 0.9, bumpMap: grain, bumpScale: 0.5 });
        if (f.mr) { m.roughnessMap = f.mr; m.metalnessMap = f.mr; m.roughness = 1; m.metalness = 1; }
        if (f.relief) {
          // upphöjt guldtryck på pärmen (normalkarta ersätter papperskornet där)
          m.normalMap = f.relief; m.bumpMap = null; m.normalScale = new THREE.Vector2(1.5, 1.5);
          this.mats.coverMats.push(m);
        }
        if (f.glow) { m.emissiveMap = f.glow; m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = 0.85; }
        return m;
      };
      const edgeM = cover ? this.mats.coverEdge : this.mats.boardEdge;
      const fm = faceMat(front[i]), bm = faceMat(back[i]);
      if (i > 0) this.mats.pageMats.push(fm);
      if (i < N - 1) this.mats.pageMats.push(bm);
      if (back[i].rot) for (const tx of [back[i].map, back[i].mr, back[i].relief]) { if (!tx) continue; tx.center.set(0.5, 0.5); tx.rotation = Math.PI; }
      const mesh = new THREE.Mesh(geo, [edgeM, edgeM, fm, bm, edgeM, edgeM]);
      mesh.castShadow = mesh.receiveShadow = true;
      const pivot = new THREE.Group();
      pivot.add(mesh);
      // Kant som fyller luften ner till bladet under, så att sidorna i högen ser ut som ett
      // sammanhängande papper i kanten (annars syns varje blad som en ljus strimma).
      // Kanten täcker också bladets egen kant (en hårsmån utanför den) och tar inte emot skuggor,
      // så att hela högens kant får en jämn ton i stället för ljusa och mörka fläckar.
      let skirt = null;
      if (!cover) {
        const e = 0.0006;
        const sg = new THREE.BoxGeometry(w + e, 1, h + e);
        sg.translate((w + e) / 2 - e / 2, 0, 0);
        const hide = this.mats.hidden ??= new THREE.MeshBasicMaterial({ visible: false });
        // matt (Lambert): ingen miljöreflex som ger en ljus fläck på en del av kanten
        const sm = this.mats.skirt ??= new THREE.MeshLambertMaterial({ color: 0xf1eee8 });
        skirt = new THREE.Mesh(sg, [sm, sm, hide, hide, sm, sm]);
        skirt.scale.y = t + GAP;
        pivot.add(skirt);
      }
      const fa = new THREE.Group(); fa.position.y = t / 2; pivot.add(fa);
      const ba = new THREE.Group(); ba.position.y = -t / 2; ba.rotation.z = Math.PI; pivot.add(ba);
      this.root.add(pivot);
      this.leaves.push({ pivot, mesh, frontAnchor: fa, backAnchor: ba, angle: 0, target: 0, vel: 0,
        dragging: false, yR: yRight[i], yL: yLeft[i], fixed: i === N - 1, skirt, t });
    }

    // ----- figurer, papperskullar och hälsningsskylt
    // ramdesigner: varje sidhalva får egna motiv, inget används två gånger.
    // Egna val i bok.json ("ram_bak"/"ram_fram": ett namn för vänster sida, eller [vänster, höger]) går först.
    const designs = [];
    const usedB = new Set(), usedF = new Set();
    const wish = (v, i) => [].concat(v || [])[i];
    for (let k = 1; k <= S; k++) {
      const spec = spreadsCfg[k - 1];
      if (!framedSpread(spec)) continue;
      for (const i of [0, 1]) {
        if (BACK_DESIGNS.includes(wish(spec.ram_bak, i))) usedB.add(wish(spec.ram_bak, i));
        if (FRONT_DESIGNS.includes(wish(spec.ram_fram, i))) usedF.add(wish(spec.ram_fram, i));
      }
    }
    let warned = false;
    const pick = (list, used, wanted) => {
      if (list.includes(wanted)) return wanted;
      const free = list.find(d => !used.has(d));
      if (free) { used.add(free); return free; }
      if (!warned) console.warn('Fler sidor med ramar än det finns ramdesigner; några används igen');
      warned = true;
      return list[(used.size++) % list.length];
    };
    for (let k = 1; k <= S; k++) {
      const spec = spreadsCfg[k - 1];
      if (!framedSpread(spec)) continue;
      designs[k] = {
        L: [pick(BACK_DESIGNS, usedB, wish(spec.ram_bak, 0)), pick(FRONT_DESIGNS, usedF, wish(spec.ram_fram, 0))],
        R: [pick(BACK_DESIGNS, usedB, wish(spec.ram_bak, 1)), pick(FRONT_DESIGNS, usedF, wish(spec.ram_fram, 1))],
      };
    }
    for (let k = 1; k <= S; k++) {
      const spec = spreadsCfg[k - 1];
      const sp = { left: [], right: [] };
      (this.spreadPieces ??= [])[k] = sp;
      const r = rng(500 + k * 17);
      const figs = spec.figurer || [];
      const loaded = await Promise.all(figs.map(f => loadCutout(f.bild, texLoader, R).catch(e => { console.warn(e.message); return null; })));
      const ufos = await Promise.all(figs.map(f => f.ufo?.bild
        ? loadCutout(f.ufo.bild, texLoader, R).catch(e => { console.warn(e.message); return null; }) : null));
      const seqs = await Promise.all(figs.map(f => Array.isArray(f.sekvens) ? Promise.all(f.sekvens.map(s => {
        const o = typeof s === 'string' ? { bild: s } : s;
        return loadCutout(o.bild, texLoader, R).then(cut => ({ cut, hojd: o.hojd })).catch(e => { console.warn(e.message); return null; });
      })) : null));
      const framed = framedSpread(spec);
      figs.forEach((f, idx) => {
        if (!loaded[idx]) return;
        let z = f.z ?? 0.7;
        if (framed) {
          const zc = Math.min(FRAME_FRONT_Z - 0.03, Math.max(FRAME_BACK_Z + 0.045, z));
          if (zc !== z) console.warn(`"${f.bild}": z flyttad från ${z} till ${zc.toFixed(2)} så att den står mellan ramarna`);
          z = zc;
        }
        // "guld": true gör teckningens gula partier till bladguld
        const cut = f.guld ? { ...loaded[idx], gold: this.goldFor(f.bild, loaded[idx].tex) } : loaded[idx];
        // "ljud": "fil.m4a" spelar en inspelning (site/ljud/) när man trycker på figuren,
        // "bjallra": true låter som bjällror, "puttra": true puttrar som en ångmaskin och skakar.
        // "rok": [[u, v], ...] är skorstenar (punkter i utklippets bild, 0..1, v uppåt) som ryker.
        // "glitter": [u, v] är en punkt (som granens stjärna) där det sprutar guldglitter när man trycker.
        // "snurra": en del som snurrar när figuren puttrar och slår gnistor då och då. Finns en egen utklippt
        // del (<bild>.snurra.png, se klipp.py) snurrar den runt "pivot": [u, v] (sätts i editorn).
        // Utan egen bild snurrar en rund bit av teckningen: { "pivot": [u, v], "radie": r } (r i bildens bredd).
        // "sekvens": ["bild", { "bild": "bild", "hojd": 0.5 }, ...]: trycker man på figuren byts den mot bilderna
        // en i taget (de vänder sig som kort) och sedan tillbaka. "sekvens_tid" = sekunder per bild (0.9).
        // Med "ljud" spelas ljudet samtidigt (när filen finns).
        // "kulor": true sätter 3D-julkulor där kulorna är ritade.
        // "ufo": { "bild": "ufo" }: trycker man på figuren kommer ett UFO och drar upp alla julklappar på
        // uppslaget (figurer med "paket" i namnet, och figuren själv) med en dragstråle och flyger iväg med dem.
        const ufo = f.ufo && ufos[idx] ? { cut: ufos[idx], hojd: f.ufo.hojd ?? 0.22, lucka: f.ufo.lucka } : null;
        this.addPiece(k, sp, cut, f.x, z, f.hojd ?? 0.5, f.bild,
          { kulor: f.kulor, bjallra: f.bjallra, ljud: f.ljud, puttra: f.puttra, rok: f.rok, ufo, glitter: f.glitter, snurra: f.snurra,
            sekvens: seqs[idx]?.filter(Boolean), sekvensTid: f.sekvens_tid });
      });


      if (framed) {
        // en utklippt ram längst bak och en längst fram, på varje sida; varje uppslag får egna motiv.
        // "dolda": ["bak_v", "fram_h", ...] gömmer ramar (v = vänster sida, h = höger sida).
        const hidden = new Set(spec.dolda || []);
        for (const side of ['L', 'R']) {
          const [bd, fd] = designs[k][side];
          const v = side === 'L' ? 'v' : 'h';
          this.addFrame(k, sp, drawFrame('bak', bd, side, 900 + k * 31 + (side === 'L' ? 0 : 7)), side === 'L', FRAME_BACK_Z,
            { id: `bak_${v}`, kind: 'bak', design: bd, hidden: hidden.has(`bak_${v}`) });
          this.addFrame(k, sp, drawFrame('fram', fd, side, 700 + k * 13 + (side === 'L' ? 0 : 5)), side === 'L', FRAME_FRONT_Z,
            { id: `fram_${v}`, kind: 'fram', design: fd, hidden: hidden.has(`fram_${v}`) });
        }
      }

      // en namnskylt per uppslag, på vänstersidan: "text" är en sträng eller { "bild": "sigrid_namn" }
      // (barnets handskrivna namn, utklipp/sigrid_namn.png). En lista [vänster, höger] ger skyltar på båda sidorna.
      ['L', 'R'].forEach((side, i) => {
        const t = Array.isArray(spec.text) ? spec.text[i] : (i === 0 ? spec.text : null);
        if (!t) return;
        const hand = typeof t === 'object' ? nameTex.get(t.bild) : null;
        const caption = typeof t === 'object' ? (hand ? '' : String(t.text || t.bild || '')) : String(t);
        // "storlek" förstorar det handskrivna namnet; skylten blir då så mycket högre som behövs
        // (då beskärs också den tomma kanten runt tuschet, så att skylten inte blir högre än nödvändigt)
        let nameSize = null, opt = {};
        if (hand && +t.storlek) {
          const a0 = hand.image.width / hand.image.height, s = Math.max(0.3, +t.storlek);
          const base = Math.min(PLAQUE.w * 0.72, PLAQUE.h * 0.66 * a0) * s;   // samma storlek som utan beskärning, gånger s
          const cr = inkBox(hand.image);
          hand.offset.set(cr.x0, 1 - cr.y1);
          hand.repeat.set(cr.x1 - cr.x0, cr.y1 - cr.y0);
          const a = a0 * (cr.x1 - cr.x0) / (cr.y1 - cr.y0);
          const w = Math.min(base * (cr.x1 - cr.x0), 0.6);
          nameSize = { w, h: w / a };
          opt.h = Math.max(PLAQUE.h, nameSize.h + 0.05);
          opt.w = Math.max(PLAQUE.w, w / 0.8);
        }
        this.addFrame(k, sp, drawFrame('skylt', null, side, 300 + k * 7 + i, caption, opt), side === 'L', PLAQUE_Z, null, hand, nameSize);
      });

      // hälsningsskylten ("God Jul & Gott Nytt År"): på hälsningsuppslaget, eller på vilket uppslag som helst
      // med "halsning": true (eller { "x", "z", "hojd" } för att flytta den)
      if (spec.bakgrund === 'halsning' || spec.halsning) {
        const hs = typeof spec.halsning === 'object' ? spec.halsning : {};
        // med handskriven hälsning följer skylten bildens form (lite marginal runt om)
        const aspect = greetImg ? Math.min(1.8, Math.max(0.8, greetImg.width / greetImg.height * 1.08 / (this.greeting.till ? 1.18 : 1))) : 1.55;
        const tex = toTexture(drawGreetingPanel(this.greeting, aspect, 1536, greetImg), R);
        this.addPiece(k, sp, { data: panelData(r, aspect), tex, whiteRef: [255, 255, 255], tooth: false },
          hs.x ?? 0.5, hs.z ?? 0.74, hs.hojd ?? 0.48, 'hälsning');
      }

      // de som står längre fram hamnar överst när de viks ner
      for (const side of [sp.left, sp.right]) {
        side.sort((a, b) => a.z - b.z).forEach((p, rank) => { p.hinge.position.y = PAPER_T / 2 + 0.0008 + rank * 0.0015; });
      }
      this.spreads[k] = sp;
    }
    this.applyPose();
  }

  // Sätter en papperbit på uppslag k. x < 0 = vänstersidan.
  addPiece(k, sp, cut, x, z, height, name, opts = {}) {
    const isLeft = x < 0;
    const anchor = isLeft ? this.leaves[k - 1].backAnchor : this.leaves[k].frontAnchor;
    const zh = (Math.min(1, Math.max(0, z)) - 0.5) * PAGE_H;
    // måste få plats liggande bakåt på sidan
    const room = zh + PAGE_H / 2 - 0.015;
    let c = buildCutout(cut, height, this.mats);
    if (c.top > room) {
      height *= room / c.top;
      console.warn(`"${name}" var för hög för sin plats och har krympts till hojd ${height.toFixed(2)}`);
      c = buildCutout(cut, height, this.mats);
    }
    const ax = x * PAGE_W;
    // minsta (avstånd till falsen)/(höjd) över konturen avgör hur tidigt biten måste vikas
    let ratio = Infinity;
    for (const p of c.pts) {
      if (p.y < 0.02) continue;
      ratio = Math.min(ratio, (isLeft ? -(ax + p.x) : ax + p.x) / p.y);
    }
    if (ratio < 0.12) console.warn(`"${name}" står för nära mitten (falsen) och kan inte resa sig helt`);
    const hinge = new THREE.Group();
    hinge.position.set(ax, 0, zh);
    const fold = new THREE.Group();
    fold.add(c.group);
    hinge.add(fold);
    const tab = buildTab(c.baseW * 0.92, this.mats.tab);
    tab.position.set(ax, 0.0008, zh);
    anchor.add(hinge);   // vikfliken visas inte (den syntes som en ljus remsa på sidan)
    const piece = { hinge, fold, tab, ratio, z: zh, name, group: c.group, rise: 0, k, height: c.top, xmin: c.xmin, xmax: c.xmax };
    if (opts.kulor) {
      if (cut.data.kulor?.length) piece.baubles = addBaubles(c, cut.data.kulor);
      else console.warn(`"${name}": hittade inga ritade kulor (kör klipp.py igen?)`);
    }
    if (Array.isArray(opts.rok) && opts.rok.length) {
      // röken börjar några mm framför pappret, så att molnen inte skär in i skorstenarna
      piece.chimneys = opts.rok.map(([u, v]) => { const q = c.toLocal(u, v); return new THREE.Vector3(q.x, q.y, 0.03); });
      piece.puffT = piece.chimneys.map(() => Math.random());
      piece.height = c.top;
      this.smokers.push(piece);
    }
    if (Array.isArray(opts.glitter)) {
      const q = c.toLocal(opts.glitter[0], opts.glitter[1]);
      piece.glitter = new THREE.Vector3(q.x, q.y, 0.02);
    }
    piece.fromLocal = c.fromLocal;
    if ((cut.spinTex || opts.snurra?.pivot || opts.snurra?.mitt) && c.front) {
      piece.spinSrc = { cut, c, cfg: { ...(opts.snurra || {}) } };
      piece.spinner = this.makeSpinner(cut, c, piece.spinSrc.cfg);
      this.spinPieces.push(piece);
    }
    if (opts.ufo) { piece.ufo = opts.ufo; this.ufoPieces.push(piece); }
    if (opts.ljud || opts.bjallra || opts.puttra || opts.ufo) {
      piece.sound = opts.ljud ? { file: String(opts.ljud) } : opts.puttra ? { chug: true } : opts.ufo ? { ufo: true } : { bells: true };
      // en inspelning blir klickbar (och får sin ikon) först när filen finns i site/ljud/
      piece.soundReady = !opts.ljud;
      if (opts.ljud) {
        fetch(`ljud/${piece.sound.file}`, { method: 'HEAD', cache: 'no-cache' })
          .then(r => { piece.soundReady = r.ok; if (!r.ok) console.info(`ljud/${piece.sound.file} finns inte än`); })
          .catch(() => {});
      }
      piece.icon = makeSoundIcon(c, soundIcon());
      piece.icon.userData.piece = piece;
      c.group.userData.piece = piece;
      this.interactive.push(piece);
    }
    if (opts.sekvens?.length) {
      // bildsekvensen: egna utklipp i samma vikning, gömda tills man trycker
      piece.seqFrames = opts.sekvens.map(({ cut: fc, hojd }, i) => {
        let h = hojd ?? height, fcut = buildCutout(fc, h, this.mats);
        if (fcut.top > room) {
          h *= room / fcut.top;
          console.warn(`"${name}": bild ${i + 1} i sekvensen var för hög och har krympts till hojd ${h.toFixed(2)}`);
          fcut = buildCutout(fc, h, this.mats);
        }
        fcut.group.visible = false;
        fcut.group.userData.piece = piece;
        fold.add(fcut.group);
        return fcut.group;
      });
      piece.seqTime = opts.sekvensTid ?? 0.9;
      c.group.userData.piece = piece;
      if (piece.icon) fold.add(piece.icon);     // ikonen står kvar medan bilderna byts
      this.seqPieces.push(piece);
    }
    (isLeft ? sp.left : sp.right).push(piece);
  }

  // ----- klickbara figurer
  // Första figuren under pekaren; null om något annat (en ram, en sida) står framför.
  pickFigure(raycaster) {
    const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    for (const h of raycaster.intersectObject(this.root, true)) {
      const o = h.object;
      if (o.isSprite && o.userData.piece && shown(o) && o.material.opacity > 0.3 && o.userData.piece.soundReady) return o.userData.piece;
      if (!o.isMesh || !shown(o)) continue;
      const c = o.userData.alphaCanvas;
      if (c && h.uv) {
        const px = Math.min(c.width - 1, Math.floor(h.uv.x * c.width));
        const py = Math.min(c.height - 1, Math.floor((1 - h.uv.y) * c.height));
        if (c.getContext('2d').getImageData(px, py, 1, 1).data[3] < 128) continue;
        return null;
      }
      if (o.material && o.material.transparent) continue;
      for (let q = o; q; q = q.parent) {
        const p = q.userData.piece;
        if (p) return p.rise > 0.8 && (p.soundReady || p.seqFrames) ? p : null;
      }
      return null;
    }
    return null;
  }
  // skaka figuren (och låt kulorna svänga). Puttrande figurer skakar i takt med ljudet i stället (chug).
  poke(piece) {
    if (!piece.sound?.chug && !piece.seqFrames) piece.shake = { start: this.time || 0 };
    if (piece.glitter) piece.sparkle = 0.7;     // guldglitter ur stjärnan medan granen skakar
  }

  // ----- en snurrande del av teckningen
  // Med en egen utklippt bild (<bild>.snurra.png) blir delen ett eget papperslager strax framför teckningen,
  // som vrids runt pivoten. Utan bild blir det en rund bit av själva teckningen där bildens koordinater vrids.
  makeSpinner(cut, c, cfg) {
    const sd = cut.data.snurra;
    const z = PAPER_T / 2 + (cut.spinTex ? PAPER_T * 1.4 : 0.0006);
    let api;
    if (cut.spinTex && cfg.guld && cfg.rund) {
      api = this.makeRoundGold(cut, c, cfg, z);
    } else if (cut.spinTex) {
      const [pu, pv] = cfg.pivot ?? sd.mitt;
      const P = c.toLocal(pu, pv);
      const [u0, v0, u1, v1] = sd.ruta;
      const a = c.toLocal(u0, v0), b = c.toLocal(u1, v1);
      const gw = b.x - a.x, gh = b.y - a.y;
      // "guld": true gör hela delen till en kupol av guld (högst i pivoten) där teckningens streck är fåror
      const gold = cfg.guld ? spinGold(cut.spinTex.image, (pu - u0) / (u1 - u0), 1 - (pv - v0) / (v1 - v0)) : null;
      const seg = gold ? 128 : 1;
      const geo = new THREE.PlaneGeometry(gw, gh, seg, gold ? Math.max(1, Math.round(seg * gh / gw)) : 1);
      geo.translate((a.x + b.x) / 2 - P.x, (a.y + b.y) / 2 - P.y, 0);
      let mat, reliefTex = null, top = 0;
      if (gold) {
        // kupolens höjd: "kupol" (andel av skivans radie, standard 0.15)
        top = (cfg.kupol ?? 0.15) * gold.radius * gw / cut.spinTex.image.width;
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = (pos.getX(i) + P.x - a.x) / gw, y = 1 - (pos.getY(i) + P.y - a.y) / gh;
          pos.setZ(i, top * gold.dome(x, y));
        }
        geo.computeVertexNormals();
        if (!this.whiteTex) {
          this.whiteTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
          this.whiteTex.needsUpdate = true;
        }
        reliefTex = toTexture(gold.normal, this.renderer, { srgb: false });
        mat = makeDrawingMaterial(cut.spinTex, this.mats.grain, { tooth: !cut.data.foto, envMap: this.envMap,
          gold: { mask: this.whiteTex, relief: reliefTex } });
      } else {
        mat = makeDrawingMaterial(cut.spinTex, this.mats.grain, { tooth: !cut.data.foto });
      }
      mat.alphaTest = 0.5;                         // skarp kant, som klippt papper (och rätt skugga)
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      const g = new THREE.Group();
      g.position.set(P.x, P.y, z);
      g.add(mesh);
      c.group.add(g);
      // gnistorna slår från delens yttersta kant: längsta avståndet från pivoten till en ifylld punkt
      let radius = 0.5 * Math.min(b.x - a.x, b.y - a.y);
      try {
        const img = cut.spinTex.image, k = Math.min(1, 96 / Math.max(img.width, img.height));
        const cw = Math.max(1, Math.round(img.width * k)), chh = Math.max(1, Math.round(img.height * k));
        const cv = document.createElement('canvas');
        cv.width = cw; cv.height = chh;
        const cx = cv.getContext('2d');
        cx.drawImage(img, 0, 0, cw, chh);
        const d = cx.getImageData(0, 0, cw, chh).data;
        let best = 0;
        for (let y = 0; y < chh; y++) for (let x = 0; x < cw; x++) {
          if (d[(y * cw + x) * 4 + 3] < 128) continue;
          const lx = a.x + (x + 0.5) / cw * (b.x - a.x) - P.x, ly = b.y - (y + 0.5) / chh * (b.y - a.y) - P.y;
          best = Math.max(best, Math.hypot(lx, ly));
        }
        if (best > 0) radius = best * 0.95;
      } catch { /* behåll uppskattningen */ }
      api = {
        node: g, center: new THREE.Vector3(P.x, P.y, z + 0.002), top: z + top + 0.002, radius,
        setAngle(t) { g.rotation.z = t; },
        dispose() { c.group.remove(g); geo.dispose(); reliefTex?.dispose(); mat.dispose(); },
      };
    } else {
      const img = cut.tex.image, W = img.width, H = img.height;
      const [cu, cv] = cfg.pivot ?? cfg.mitt, rp = (cfg.radie ?? 0.15) * W;     // radien i bildpunkter
      const geo = new THREE.CircleGeometry(1, 72);
      const pos = geo.attributes.position, uv = geo.attributes.uv;
      const base = new Float32Array(pos.count * 2);                 // skivans egna punkter i bildpunkter från mitten
      for (let i = 0; i < pos.count; i++) {
        const dx = pos.getX(i) * rp, dy = pos.getY(i) * rp;
        base[i * 2] = dx; base[i * 2 + 1] = dy;
        const q = c.toLocal(cu + dx / W, cv + dy / H);
        pos.setXYZ(i, q.x, q.y, 0);
        uv.setXY(i, cu + dx / W, cv + dy / H);
      }
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, c.front.material);
      mesh.position.z = z;
      mesh.receiveShadow = true;
      c.group.add(mesh);
      const q0 = c.toLocal(cu, cv);
      api = {
        node: mesh, center: new THREE.Vector3(q0.x, q0.y, z + 0.0014),
        radius: c.toLocal(cu + rp / W, cv).x - q0.x,
        setAngle(a) {
          const ca = Math.cos(a), sa = Math.sin(a);
          for (let i = 0; i < pos.count; i++) {
            const dx = base[i * 2], dy = base[i * 2 + 1];
            uv.setXY(i, cu + (dx * ca - dy * sa) / W, cv + (dx * sa + dy * ca) / H);
          }
          uv.needsUpdate = true;
        },
        dispose() { c.group.remove(mesh); geo.dispose(); },
      };
    }
    return Object.assign(api, { angle: 0, speed: 0, nextSpark: 0, preview: 0 });
  }

  // ----- bildsekvens: figuren vänder sig som ett kort och visar nästa bild, en i taget, och sedan sig själv igen
  playSequence(piece) {
    if (!piece.seqFrames || piece.seq || piece.rise < 0.8) return false;
    piece.seq = { start: this.time || 0 };
    return true;
  }
  endSequence(p) {
    for (const g of [p.group, ...p.seqFrames]) { g.visible = false; g.rotation.y = 0; }
    p.group.visible = true;
    p.seq = null;
  }
  updateSequences() {
    const F = 0.32;                              // ett byte (vänd bort, vänd fram)
    for (const p of this.seqPieces) {
      if (!p.seq) continue;
      if (this.spreadAngle(p.k) < Math.PI - 0.15) { this.endSequence(p); continue; }   // man bläddrar
      const frames = [p.group, ...p.seqFrames, p.group], N = frames.length - 1, D = p.seqTime;
      const t = this.time - p.seq.start;
      if (t >= (N - 1) * D + F) { this.endSequence(p); continue; }
      // byte i (frames[i] → frames[i + 1]) börjar vid i * D, första direkt
      const i = Math.min(N - 1, Math.floor(t / D)), u = t - i * D;
      let show = frames[i + 1], ang = 0;
      if (u < F / 2) { show = frames[i]; ang = u / (F / 2) * Math.PI / 2; }                // vänder bort
      else if (u < F) ang = -(1 - (u - F / 2) / (F / 2)) * Math.PI / 2;                   // vänder fram
      for (const g of frames) { if (g !== show) { g.visible = false; g.rotation.y = 0; } }
      show.visible = true;
      show.rotation.y = ang;
    }
  }

  // ----- rund guldplatta: delen sträcks ut till en perfekt cirkel som täcker originalet ("rund": true),
  // och blir en kupol av guld (högst i pivoten) där teckningens streck är fåror.
  // "storlek": hur mycket större än delens största radie (1.03).
  makeRoundGold(cut, c, cfg, z) {
    const sd = cut.data.snurra, img = cut.spinTex.image;
    const [pu, pv] = cfg.pivot ?? sd.mitt;
    const P = c.toLocal(pu, pv);
    const [u0, v0, u1, v1] = sd.ruta;
    const kpx = (c.toLocal(u1, v0).x - c.toLocal(u0, v0).x) / img.width;     // lokala enheter per bildpunkt
    const rp = roundPart(img, (pu - u0) / (u1 - u0), 1 - (pv - v0) / (v1 - v0), cfg.storlek ?? 1.03);
    const gold = spinGold(rp.canvas, 0.5, 0.5);
    const S = rp.canvas.width, R = rp.radius * kpx, top = (cfg.kupol ?? 0.15) * R;
    const rings = 48, segs = 160, pos = [0, 0, top], uv = [0.5, 0.5], idx = [];
    for (let i = 1; i <= rings; i++) {
      const rr = i / rings;
      for (let j = 0; j < segs; j++) {
        const t = j / segs * Math.PI * 2, x = Math.cos(t) * rr * R, y = Math.sin(t) * rr * R;
        pos.push(x, y, top * (1 - rr * rr));
        uv.push(0.5 + x / kpx / S, 0.5 + y / kpx / S);
      }
    }
    for (let j = 0; j < segs; j++) idx.push(0, 1 + j, 1 + (j + 1) % segs);
    for (let i = 1; i < rings; i++) {
      const a0 = 1 + (i - 1) * segs, a1 = 1 + i * segs;
      for (let j = 0; j < segs; j++) {
        const j1 = (j + 1) % segs;
        idx.push(a0 + j, a1 + j, a1 + j1, a0 + j, a1 + j1, a0 + j1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    if (!this.whiteTex) {
      this.whiteTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
      this.whiteTex.needsUpdate = true;
    }
    let mapTex, reliefTex = toTexture(gold.normal, this.renderer, { srgb: false }), roughTex = null, mat;
    if (cfg.metall === 'silver') {
      // silver, gärna smutsigt: "smuts" 0..1 lägger sot i fårorna, fläckar och en mörkare kant, och gör det mattare där
      const sv = dirtySilver(rp.canvas, cfg.smuts ?? 0, 7 + piece_seed(sd.bild));
      mapTex = toTexture(sv.color, this.renderer);
      roughTex = toTexture(sv.rough, this.renderer, { srgb: false });
      mat = new THREE.MeshStandardMaterial({ map: mapTex, metalness: 1, roughness: 1, roughnessMap: roughTex,
        normalMap: reliefTex, normalScale: new THREE.Vector2(1, 1), envMap: this.envMap, envMapIntensity: 1.25 });
    } else {
      mapTex = toTexture(rp.canvas, this.renderer);
      mat = makeDrawingMaterial(mapTex, this.mats.grain, { envMap: this.envMap, gold: { mask: this.whiteTex, relief: reliefTex } });
    }
    mat.alphaTest = 0.5;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    const g = new THREE.Group();
    g.position.set(P.x, P.y, z);
    g.add(mesh);
    c.group.add(g);
    return {
      node: g, center: new THREE.Vector3(P.x, P.y, z + 0.002), top: z + top + 0.002, radius: R,
      setAngle(t) { g.rotation.z = t; },
      dispose() { c.group.remove(g); geo.dispose(); mapTex.dispose(); reliefTex.dispose(); roughTex?.dispose(); mat.dispose(); },
    };
  }

  // ----- pivot i editorn: var på en figur med snurrande del klickade man? Svarar med bildens u, v.
  pickPivot(raycaster) {
    const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    for (const h of raycaster.intersectObject(this.root, true)) {
      const o = h.object;
      if (!o.isMesh || !shown(o) || o.isInstancedMesh) continue;
      if (o.material?.transparent) continue;
      const p = this.spinPieces.find(q => { for (let x = o; x; x = x.parent) if (x === q.group) return true; return false; });
      if (!p) return null;
      const L = p.group.worldToLocal(h.point.clone());
      const [u, v] = p.fromLocal(L.x, L.y);
      return { piece: p, u: Math.round(u * 1e4) / 1e4, v: Math.round(v * 1e4) / 1e4 };
    }
    return null;
  }
  // flytta pivoten och låt delen snurra en stund så att man ser hur det blir
  setPivot(piece, u, v) {
    const src = piece.spinSrc;
    const angle = piece.spinner.angle;
    piece.spinner.dispose();
    src.cfg.pivot = [u, v];
    delete src.cfg.mitt;
    piece.spinner = this.makeSpinner(src.cut, src.c, src.cfg);
    piece.spinner.angle = angle;
    piece.spinner.setAngle(angle);
    this.previewSpin(piece);
  }
  previewSpin(piece, secs = 3) {
    const spn = piece.spinner;
    spn.preview = secs;
    spn.marked = true;
    if (!this.pivotMark) {
      const g = new THREE.Group();
      const m = new THREE.MeshBasicMaterial({ color: 0xff2a2a, depthTest: false, transparent: true, toneMapped: false });
      g.add(new THREE.Mesh(new THREE.RingGeometry(0.55, 1, 28), m));
      g.add(new THREE.Mesh(new THREE.CircleGeometry(0.25, 16), m));
      g.renderOrder = 20;
      g.children.forEach(x => { x.renderOrder = 20; });
      this.pivotMark = g;
    }
    const mk = this.pivotMark;
    mk.scale.setScalar(Math.max(0.006, piece.height * 0.018));
    spn.node.parent.add(mk);
    mk.position.copy(spn.center);
    if (spn.top) mk.position.z = spn.top;      // på kupolens topp
    mk.visible = true;
  }
  updateSpinPreview(dt) {
    let mark = false;
    for (const p of this.spinPieces) {
      const spn = p.spinner;
      if (p.chug) { spn.preview = 0; spn.marked = false; continue; }   // puttrandet styr skivan själv
      if (!(spn.preview > 0 || spn.speed > 0.01)) continue;
      spn.preview = Math.max(0, spn.preview - dt);
      const target = spn.preview > 0 ? 5 : 0;
      spn.speed += (target - spn.speed) * Math.min(1, dt * (target ? 4 : 2));
      spn.angle -= spn.speed * dt;
      spn.setAngle(spn.angle);
      if (spn.preview <= 0 && spn.speed < 0.05) { spn.speed = 0; spn.marked = false; }
      if (spn.marked) mark = true;
    }
    if (this.pivotMark) this.pivotMark.visible = mark;
  }


  // gnistor: små ljusa korn som sprätter ut från skivans kant och faller fort
  emitSparks(piece) {
    const sp = piece.spinner;
    if (!this.sparkGroup) {
      this.sparkGroup = new THREE.Group();
      this.root.add(this.sparkGroup);
      if (!this.glintTex) { this.glintTex = new THREE.CanvasTexture(glint()); this.glintTex.colorSpace = THREE.SRGBColorSpace; }
      // glödkorn: en mjuk rund prick
      const ec = document.createElement('canvas');
      ec.width = ec.height = 64;
      const eg = ec.getContext('2d'), grd = eg.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,0.95)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      eg.fillStyle = grd; eg.fillRect(0, 0, 64, 64);
      this.emberTex = new THREE.CanvasTexture(ec);
      this.sparks = [];
    }
    const r = Math.random, H = piece.height * 2;   // gnistorna är stora i förhållande till maskinen
    const a = r() * Math.PI * 2;
    const rad = sp.radius * 1.03;             // precis utanför kanten, och lite framför (syns även mot guldet)
    const loc = sp.center.clone().add(new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, 0.006));
    const origin = piece.group.localToWorld(loc.clone());
    this.root.worldToLocal(origin);
    const c0 = piece.group.localToWorld(sp.center.clone());
    this.root.worldToLocal(c0);
    const out = origin.clone().sub(c0).normalize();
    // glödande orange korn (vanlig blandning, så att de syns mot ljust papper och guld) och några vitheta
    const n = 14 + Math.floor(r() * 8);
    for (let i = 0; i < n; i++) {
      let q = this.sparks.find(o => !o.alive);
      if (!q) {
        if (this.sparks.length >= 200) return;
        const mat = new THREE.SpriteMaterial({ map: this.glintTex, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
        q = { sprite: new THREE.Sprite(mat), pos: new THREE.Vector3(), vel: new THREE.Vector3() };
        q.sprite.renderOrder = 6;
        this.sparkGroup.add(q.sprite);
        this.sparks.push(q);
      }
      const big = i === 0;   // en blixt där gnistan slår
      const speed = (0.5 + r() * 0.8) * H;
      q.pos.copy(origin);
      q.vel.copy(out).multiplyScalar(speed)
        .add(new THREE.Vector3((r() - 0.5) * 0.5 * speed, (0.2 + r() * 0.5) * speed, (0.3 + r() * 0.5) * speed));
      if (big) q.vel.set(0, 0, 0);
      q.age = 0;
      q.life = big ? 0.14 : 0.35 + r() * 0.4;
      q.size = (big ? 0.18 : 0.045 + r() * 0.045) * H;
      const hot = big || i % 3 === 0;
      q.sprite.material.blending = hot ? THREE.AdditiveBlending : THREE.NormalBlending;
      q.sprite.material.map = hot ? this.glintTex : this.emberTex;
      if (!hot) q.size *= 0.6;
      if (hot) q.sprite.material.color.setRGB(1, 0.85 + r() * 0.15, 0.5 + r() * 0.3);
      else q.sprite.material.color.setRGB(1, 0.42 + r() * 0.3, 0.04 + r() * 0.12);
      q.sprite.material.rotation = r() * Math.PI;
      q.alive = true;
      q.sprite.visible = true;
    }
    this.onSpark?.();
  }

  updateSparks(dt) {
    if (!this.sparks) return;
    for (const q of this.sparks) {
      if (!q.alive) continue;
      q.age += dt;
      const k = q.age / q.life;
      if (k >= 1) { q.alive = false; q.sprite.visible = false; continue; }
      q.vel.y -= 1.6 * dt;
      q.pos.addScaledVector(q.vel, dt);
      q.sprite.position.copy(q.pos);
      const s = q.size * (1 - 0.5 * k);
      q.sprite.scale.set(s, s, 1);
      q.sprite.material.opacity = 1 - k * k;
    }
  }

  // ----- guldglitter
  emitGlint(piece, n) {
    if (!this.glintGroup) {
      this.glintGroup = new THREE.Group();
      this.root.add(this.glintGroup);
      this.glintTex = new THREE.CanvasTexture(glint());
      this.glintTex.colorSpace = THREE.SRGBColorSpace;
      this.glints = [];
    }
    const H = piece.height, r = Math.random;
    const origin = piece.glitter.clone();
    piece.group.localToWorld(origin);
    this.root.worldToLocal(origin);
    for (let i = 0; i < n; i++) {
      let q = this.glints.find(o => !o.alive);
      if (!q) {
        if (this.glints.length >= 400) return;
        // de flesta korn är guld (vanlig blandning, så att de syns mot snön); vart fjärde är en ljus gnista
        const spark = this.glints.length % 4 === 0;
        const mat = new THREE.SpriteMaterial({ map: this.glintTex, transparent: true, depthWrite: false, toneMapped: false,
          blending: spark ? THREE.AdditiveBlending : THREE.NormalBlending });
        q = { sprite: new THREE.Sprite(mat), pos: new THREE.Vector3(), vel: new THREE.Vector3(), spark };
        q.sprite.renderOrder = 5;
        this.glintGroup.add(q.sprite);
        this.glints.push(q);
      }
      // ut åt alla håll från stjärnan, mest uppåt och framåt, sedan dalar det sakta ner
      const a = r() * Math.PI * 2, up = 0.3 + r() * 1.0, sp = (0.2 + r() * 0.55) * H;
      q.pos.copy(origin).add(new THREE.Vector3((r() - 0.5) * 0.03 * H, (r() - 0.5) * 0.03 * H, 0));
      q.vel.set(Math.cos(a) * sp, up * sp, Math.abs(Math.sin(a)) * sp * 0.6 + 0.02 * H);
      q.age = 0;
      q.life = 2.4 + r() * 1.8;
      q.size = (0.045 + r() * 0.05) * H;
      q.tw = 9 + r() * 14;               // hur fort det gnistrar
      q.ph = r() * 6.3;
      const tint = r();
      if (q.spark) q.sprite.material.color.setRGB(1, 0.9, 0.6);
      else q.sprite.material.color.setRGB(0.95 + tint * 0.05, 0.68 + tint * 0.14, 0.12 + tint * 0.18);
      q.sprite.material.rotation = r() * Math.PI;
      q.alive = true;
      q.sprite.visible = true;
    }
  }

  updateGlints(dt) {
    for (const p of this.interactive) {
      if (!(p.sparkle > 0)) continue;
      if (p.rise > 0.8 && p.hinge.visible) this.emitGlint(p, p.sparkle === 0.7 ? 70 : Math.ceil(dt * 110));
      p.sparkle = Math.max(0, p.sparkle - dt);
    }
    if (!this.glints) return;
    for (const q of this.glints) {
      if (!q.alive) continue;
      q.age += dt;
      const k = q.age / q.life;
      if (k >= 1) { q.alive = false; q.sprite.visible = false; continue; }
      const drag = Math.exp(-1.3 * dt);
      q.vel.multiplyScalar(drag);
      q.vel.y -= 0.1 * dt;                          // faller sakta, som glitter i luften
      q.pos.addScaledVector(q.vel, dt);
      q.pos.x += Math.sin(q.age * 3 + q.ph) * 0.008 * dt;
      q.sprite.position.copy(q.pos);
      const twinkle = 0.55 + 0.45 * Math.sin(q.age * q.tw + q.ph);
      const s = q.size * (0.65 + 0.5 * twinkle);
      q.sprite.scale.set(s, s, 1);
      q.sprite.material.opacity = (0.45 + 0.55 * twinkle) * Math.min(1, k * 12) * Math.pow(1 - k, 0.8);
    }
  }

  // Robotens puttrande: { beats, hiss, end } i sekunder från nu (från audio.chug). Falskt om den redan puttrar.
  chug(piece, plan) {
    if (piece.chug) return false;
    piece.chug = { ...plan, start: this.time || 0, next: 0, hissed: false };
    if (piece.spinner) piece.spinner.nextSpark = 0;   // gnistorna räknas från början av varje puttrande
    piece.playing = true;
    return true;
  }

  // ----- UFO:t
  // Startar attacken (makeSfx ger ljuden, se audio.ufo). Falskt om den inte kan börja nu.
  ufoAttack(piece, makeSfx) {
    if (this.show || piece.taken || !piece.ufo || piece.rise < 0.95) return false;
    const sp = this.spreadPieces?.[piece.k] || { left: [], right: [] };
    // alla julklappar på uppslaget som står kvar, den man tryckte på först
    const loot = [piece, ...[...sp.left, ...sp.right].filter(p => p !== piece && !p.taken && !p.gone && /paket/i.test(p.name || ''))];
    piece.soundReady = false;          // ikonen tonas bort
    this.show = createUfoShow(this, piece, makeSfx(), loot);
    return true;
  }

  // lägger tillbaka paketet och roboten (när uppslaget har stängts, eller om man bläddrar mitt i)
  restoreUfo(p) {
    for (const q of new Set([p, ...(p.ufo.stolen || [])])) {
      if (q.taken || q.group.parent !== q.fold) {
        q.fold.add(q.group);
        q.group.position.set(0, 0, 0);
        q.group.quaternion.identity();
        q.group.scale.set(1, 1, 1);
        q.group.visible = true;
        q.taken = false;
      }
      if (q.sound && q !== p) q.soundReady = q.prevReady ?? true;
    }
    p.ufo.stolen = [];
    p.soundReady = true;
  }

  updateUfo(dt) {
    for (const p of this.ufoPieces) {
      const ang = this.spreadAngle(p.k);
      if (this.show && this.show.piece === p && ang < Math.PI - 0.15) {   // man bläddrar mitt i
        this.show.abort(); this.show = null; this.restoreUfo(p);
      }
      if (!this.show && (p.taken || p.ufo.stolen?.length || !p.soundReady) && ang < 0.4) this.restoreUfo(p);
    }
    // figurer som har smällt (roboten) står där igen när man kommer tillbaka till uppslaget
    for (const p of this.interactive) {
      if (p.gone && this.spreadAngle(p.k) < 0.4) { p.gone = false; p.group.rotation.set(0, 0, 0); }
    }
    if (this.burst && !this.burst.update(dt)) this.burst = null;
    if (this.show && !this.show.update(dt)) this.show = null;
    if (this.confetti) {
      const closing = this.spreadAngle(this.confetti.k) < Math.PI - 0.08;
      if (!this.confetti.update(dt, closing)) { this.confetti.dispose(); this.confetti = null; }
    }
  }

  // ----- rök
  emitPuff(piece, i, kind) {
    if (!this.smokeGroup) {
      this.smokeGroup = new THREE.Group();
      this.root.add(this.smokeGroup);
      const tex = (sd, tone) => {
        const t = new THREE.CanvasTexture(smokePuff(sd, 128, tone));
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      };
      this.puffTex = [37, 74, 111].map(sd => tex(sd, 132));      // mörk rök
      this.steamTex = [53, 97].map(sd => tex(sd, 214));          // ljus ånga när maskinen stannar
    }
    const big = kind !== 'idle', steam = kind === 'steam';
    let q = this.puffs.find(o => !o.alive);
    if (!q) {
      if (this.puffs.length >= 220) return;
      const mat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, opacity: 0, toneMapped: false });
      q = { sprite: new THREE.Sprite(mat), pos: new THREE.Vector3(), vel: new THREE.Vector3() };
      q.sprite.renderOrder = 2;
      this.smokeGroup.add(q.sprite);
      this.puffs.push(q);
    }
    const H = piece.height, r = Math.random;
    const set = steam ? this.steamTex : this.puffTex;
    q.sprite.material.map = set[(r() * set.length) | 0];
    q.pos.copy(piece.chimneys[i]);
    piece.group.localToWorld(q.pos);
    this.root.worldToLocal(q.pos);
    q.vel.set((r() - 0.3) * 0.05 * H, (steam ? 0.7 : big ? 0.5 : 0.24) * H * (0.85 + r() * 0.3), (0.1 + r() * 0.3) * 0.05 * H);   // driver lite framåt, bort från pappret
    q.age = 0;
    q.life = (steam ? 1.8 : big ? 2.6 : 2.6) + r() * 0.8;
    q.s0 = (steam ? 0.1 : big ? 0.14 : 0.1) * H;
    q.s1 = q.s0 * (big ? 3.0 : 3.2);
    q.a0 = steam ? 0.8 : 1;
    q.sprite.material.rotation = r() * Math.PI * 2;
    q.spin = (r() - 0.5) * 0.5;
    q.alive = true;
    q.sprite.visible = true;
  }

  updateSmoke(dt) {
    for (const p of this.smokers) {
      // småpuffar medan maskinen puttrar (röken startar när man trycker på den)
      if (!p.chug || p.rise < 0.97 || !p.hinge.visible) continue;
      p.puffT.forEach((v, i) => {
        p.puffT[i] = v - dt;
        if (p.puffT[i] <= 0) { this.emitPuff(p, i, 'idle'); p.puffT[i] = 0.2 + Math.random() * 0.16 + i * 0.06; }
      });
    }
    for (const q of this.puffs) {
      if (!q.alive) continue;
      q.age += dt;
      const k = q.age / q.life;
      if (k >= 1) { q.alive = false; q.sprite.visible = false; continue; }
      q.vel.y *= 1 - dt * 0.55;
      q.vel.x += dt * 0.012;                  // en svag vind åt höger
      q.pos.addScaledVector(q.vel, dt);
      q.sprite.position.copy(q.pos);
      const sz = q.s0 + (q.s1 - q.s0) * (1 - (1 - k) * (1 - k));
      q.sprite.scale.set(sz, sz, 1);
      q.sprite.material.rotation += q.spin * dt;
      q.sprite.material.opacity = q.a0 * smoothstep(0, 0.06, k) * Math.pow(1 - k, 1.3);
    }
  }

  // En utklippt pappersram (genomskinliga urklipp via alphaTest, så skuggorna får mönstret).
  addFrame(k, sp, f, isLeft, z, layer = null, hand = null, nameSize = null) {
    const anchor = isLeft ? this.leaves[k - 1].backAnchor : this.leaves[k].frontAnchor;
    const zh = (z - 0.5) * PAGE_H;
    // Linjärt lagrad (avkodas i shadern efter division med alfa) och förmultiplicerad med alfa,
    // annars blir halvtäckta pixlar (kanter, skarvar mellan former) mörka ränder.
    const tex = toTexture(f.canvas, this.renderer, { srgb: false });
    tex.premultiplyAlpha = true;
    const relief = toTexture(f.relief, this.renderer, { srgb: false });
    const mat = makeFrameMaterial(tex, relief, this.mats.grain, this.envMap);
    this.mats.frameMats.push(mat);
    const geo = new THREE.PlaneGeometry(f.width, f.height);
    const cx = (f.r0 + f.width / 2) * (isLeft ? -1 : 1);
    geo.translate(cx, f.height / 2, 0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    const hinge = new THREE.Group();
    hinge.position.set(0, 0, zh);
    const fold = new THREE.Group();
    fold.add(mesh);
    hinge.add(fold);
    const tab = buildTab(f.width * 0.97, this.mats.tab);
    tab.position.set(cx, 0.0008, zh);
    anchor.add(hinge);   // vikfliken visas inte (den syntes som en ljus remsa på sidan)
    (isLeft ? sp.left : sp.right).push({ hinge, fold, tab, ratio: f.ratio, z: zh, name: 'ram', layer });
    if (hand) {
      // handskrivet namn: tuschet i sin egen färg, en hårsmån framför skylten
      const a = hand.image.width / hand.image.height;
      const w = nameSize?.w ?? Math.min(f.width * 0.72, f.height * 0.66 * a), h = nameSize?.h ?? w / a;
      const dg = new THREE.PlaneGeometry(w, h);
      dg.translate(cx, f.height * 0.5, 0.0007);
      const ink = new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ map: hand, transparent: true, depthWrite: false, roughness: 0.75 }));
      ink.receiveShadow = true;
      fold.add(ink);
    }
    mesh.userData.alphaCanvas = f.canvas;   // för att träffa själva pappret när man klickar
    if (layer) {
      Object.assign(layer, { k, side: isLeft ? 'L' : 'R', mesh, tab, mat });
      mesh.userData.layer = layer;
      this.layers.push(layer);
      this.updateLayer(layer);
    }
  }

  // ----- lager (ramarna fram och bak) som kan gömmas
  updateLayer(L) {
    const ghost = L.hidden && this.editMode;
    L.mesh.visible = !L.hidden || ghost;
    L.tab.visible = !L.hidden;
    L.mesh.material = ghost ? (L.ghostMat ??= makeGhostMaterial(L.mat.map)) : L.mat;
    L.mesh.castShadow = !L.hidden;
    L.mesh.receiveShadow = !ghost;
  }
  setLayerHidden(L, hidden) { L.hidden = hidden; this.updateLayer(L); }
  setEditMode(on) { this.editMode = on; this.layers.forEach(L => this.updateLayer(L)); }
  hiddenIds(k) { return this.layers.filter(L => L.k === k && L.hidden).map(L => L.id); }

  // Första ramen under muspekaren, om inget annat (en teckning, en sida) står framför.
  pickLayer(raycaster) {
    const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    for (const h of raycaster.intersectObject(this.root, true)) {
      const o = h.object;
      if (!o.isMesh || !shown(o)) continue;
      const c = o.userData.alphaCanvas;
      if (c) {
        if (!h.uv) continue;
        const px = Math.min(c.width - 1, Math.floor(h.uv.x * c.width));
        const py = Math.min(c.height - 1, Math.floor((1 - h.uv.y) * c.height));
        if (c.getContext('2d').getImageData(px, py, 1, 1).data[3] < 128) continue;   // urklippt hål
        return o.userData.layer || null;
      }
      if (o.material && o.material.transparent) continue;
      return null;
    }
    return null;
  }

  // guldmask och relief för en teckning (räknas ut en gång per bild)
  goldFor(name, tex) {
    if (!this.goldCache.has(name)) {
      const { mask, relief } = drawingGold(tex.image);
      this.goldCache.set(name, { mask: toTexture(mask, this.renderer, { srgb: false }), relief: toTexture(relief, this.renderer, { srgb: false }) });
    }
    return this.goldCache.get(name);
  }

  // Figurerna reser sig jämnt (nästan linjärt) från vinkeln theta0 upp till helt öppet.
  // theta0 väljs per sida så att kurvan aldrig går över gränsen där en bit skulle nå
  // över mittlinjen och krocka med andra sidan: sin(phi) <= ratio * tan(theta/2).
  static riseCurve(t) { return 0.75 * t + 0.25 * smooth(t); }
  static maxRise(theta, ratio) {
    const lim = Math.max(0, ratio) * Math.tan(Math.max(0, theta / 2 - 0.03));
    return lim >= 1 ? Math.PI / 2 : Math.asin(lim);
  }
  static startAngle(ratio) {
    for (let t0 = 0.08 * Math.PI; t0 < 0.97 * Math.PI; t0 += 0.005 * Math.PI) {
      let ok = true;
      for (let i = 0; i <= 80 && ok; i++) {
        const th = t0 + (Math.PI - t0) * i / 80;
        if (Book.riseCurve((th - t0) / (Math.PI - t0)) * Math.PI / 2 > Book.maxRise(th, ratio) + 1e-4) ok = false;
      }
      if (ok) return t0;
    }
    return 0.97 * Math.PI;
  }

  // Samma papperston på allt papper: sidor, ramar, flikar, kanter och papperet runt teckningarna.
  setPaper({ color, translucency, roughness, bump, drawingTexture = 1 }) {
    const c = new THREE.Color(color);
    SHARED.uPaperColor.value.copy(c);
    SHARED.uDrawGrain.value = drawingTexture;
    const darker = f => c.clone().multiplyScalar(f);
    for (const m of [...this.mats.pageMats, this.mats.paperFront, this.mats.paperBack, this.mats.tab, ...this.mats.frameMats]) {
      m.color.copy(c);
      m.roughness = roughness;
      m.bumpScale = bump;
    }
    this.mats.paperEdge.color.copy(darker(0.97));
    this.mats.boardEdge.color.copy(darker(0.96));
    if (this.mats.skirt) this.mats.skirt.color.copy(darker(0.9));
    // teckningarnas papper är inte helt vitt i bilden: kompensera så att det blir exakt samma ton
    for (const m of this.mats.cutoutFronts) {
      const ref = m.userData.whiteRef || [248, 246, 240];
      const w = new THREE.Color().setRGB(ref[0] / 255, ref[1] / 255, ref[2] / 255, THREE.SRGBColorSpace);
      m.color.setRGB(c.r / w.r, c.g / w.g, c.b / w.b);
      m.roughness = roughness;
      m.bumpScale = bump * drawingTexture;
    }
    SHARED.uTranslucency.value = translucency;
  }

  // Kantlinjen längs ramarnas urklipp (bredd och mjukhet 0..1 av största bredden)
  setOutline({ color, strength, width, softness }) {
    SHARED.uOutlineColor.value.set(color);
    SHARED.uOutlineStrength.value = strength;
    SHARED.uOutlineWidth.value = width;
    SHARED.uOutlineSoft.value = softness;
  }

  // Skenet bakom den bakre ramen ("lampan" i ljuslådan)
  setGlow({ color, intensity }) {
    for (const m of this.mats.pageMats) {
      if (!m.emissiveMap) continue;
      m.emissive.set(color);
      m.emissiveIntensity = intensity;
    }
  }

  setGold({ color, roughness, reflections, relief = 1, coverRelief = 2 }, environmentIntensity) {
    SHARED.uGoldColor.value.set(color);
    SHARED.uReliefScale.value = relief;
    SHARED.uGoldRough.value = roughness;
    SHARED.goldEnv = reflections;
    SHARED.uEnvPaperScale.value = environmentIntensity / Math.max(0.001, reflections);
    for (const m of this.mats.frameMats) m.envMapIntensity = reflections;
    for (const m of this.mats.coverMats) m.normalScale.set(coverRelief, coverRelief);
  }

  spreadAngle(k) {
    return this.leaves[k - 1].angle - this.leaves[k].angle;
  }

  applyPose() {
    for (const L of this.leaves) {
      L.pivot.rotation.z = L.angle;
      L.pivot.position.y = lerp(L.yR, L.yL, smooth(L.angle / Math.PI));
      if (L.skirt) {
        // bara när bladet ligger still i en hög; nedåt i högen (åt höger: -y, vänt till vänster: +y)
        const side = L.angle < 0.02 ? -1 : L.angle > Math.PI - 0.02 ? 1 : 0;
        L.skirt.visible = side !== 0;
        L.skirt.position.y = side * GAP / 2;
      }
    }
    for (let k = 1; k < this.spreads.length; k++) {
      const sp = this.spreads[k];
      if (!sp) continue;
      const theta = this.spreadAngle(k);
      const visible = theta > 0.015;
      for (const side of [sp.left, sp.right]) {
        // alla figurer på samma sida viks parallellt, så de inte går igenom varandra
        if (side.theta0 === undefined) side.theta0 = Book.startAngle(Math.min(...side.map(p => p.ratio), 10));
        const t = (theta - side.theta0) / (Math.PI - side.theta0);
        const phi = Book.riseCurve(Math.min(1, Math.max(0, t))) * Math.PI / 2;
        for (const p of side) {
          p.fold.rotation.x = -(Math.PI / 2 - phi);
          p.hinge.visible = visible && !p.gone;
          p.tab.visible = visible && !(p.layer && p.layer.hidden);
          p.rise = phi / (Math.PI / 2);
          // kulorna plattas till när figuren viks ner, glimret syns bara när den står upp
          if (p.baubles) p.baubles.group.scale.z = Math.max(0.04, smoothstep(0.3, 0.95, p.rise));
          if (p.icon) p.iconFade = smoothstep(0.88, 1, p.rise);
        }
      }
    }
  }

  update(dt) {
    this.time = (this.time || 0) + Math.min(dt, 0.1);
    let moving = false;
    for (const L of this.leaves) {
      if (L.fixed || L.dragging || !L.anim) continue;
      const { from, to, start, dur } = L.anim;
      const t = (this.time - start) / dur;
      L.angle = from + (to - from) * easeInOut(t);
      if (t >= 1) { L.angle = to; L.anim = null; } else moving = true;
    }
    this.applyPose();
    // ljudikonerna: tonas in när figuren står upp, är lika stora på skärmen oavsett avstånd, pulserar (med en ring
    // som växer ut) några gånger när uppslaget öppnas, andas lite och lyser upp medan ljudet spelas
    const cam = this.camera, tanH = cam ? Math.tan(cam.fov * Math.PI / 360) : 0.4;
    const H = 2 * (this.iconScreen ?? 0.07) * tanH;      // ikonens storlek i "sizeAttenuation: false"-enheter
    let order = 0;
    for (const p of this.interactive) {
      const target = p.soundReady ? p.iconFade || 0 : 0;
      p.iconShown = (p.iconShown || 0) + (target - (p.iconShown || 0)) * Math.min(1, dt * 3);
      if (target > 0.5 && !p.iconUp) { p.iconUp = true; p.pulse = this.time + 0.2 + (order++ % 4) * 0.2; }
      else if (target < 0.05) p.iconUp = false;
      let bump = 0, ringK = -1;
      if (p.pulse != null) {
        const t = this.time - p.pulse;
        if (t > 2.9) p.pulse = null;
        else for (let k = 0; k < 3; k++) {
          const u = t - k * 0.85;
          bump += Math.exp(-(((u - 0.12) / 0.14) ** 2));
          if (u > 0 && u < 0.8) ringK = u / 0.8;
        }
      }
      const playing = p.playing ? 1 : 0;
      p.icon.material.opacity = p.iconShown * (0.86 + 0.14 * Math.max(playing, Math.min(1, bump)));
      const sz = H * (1 + 0.04 * Math.sin(this.time * 2.4) + 0.12 * playing + 0.3 * bump);
      p.icon.scale.set(sz, sz, 1);
      // höjden över figuren: ikonens halva storlek i världen på det här avståndet, plus en liten glipa
      if (cam) {
        const d = cam.position.distanceTo(p.icon.getWorldPosition(_iconPos));
        p.icon.position.y = p.icon.userData.top + 0.45 * H * d + 0.004;
      }
      const ring = p.icon.userData.ring;
      ring.visible = ringK >= 0 && p.iconShown > 0.05;
      if (ring.visible) {
        ring.scale.set(1 + 1.1 * ringK, 1 + 1.1 * ringK, 1);    // relativt ikonen (ringen sitter på den)
        ring.material.opacity = p.iconShown * 0.95 * (1 - ringK) ** 1.5;
      }
    }
    // skakning: en dämpad gungning kring foten, kulorna svänger efter
    for (const p of this.interactive) {
      if (!p.shake) continue;
      const t = this.time - p.shake.start;
      const done = t > 1.8;
      const a = done ? 0 : 0.075 * Math.exp(-t * 2.6) * Math.sin(t * Math.PI * 2 * 4.2);
      p.group.rotation.z = a;
      p.group.rotation.x = done ? 0 : 0.03 * Math.exp(-t * 3) * Math.sin(t * Math.PI * 2 * 3.1);
      if (p.baubles) for (const h of p.baubles.hangers) {
        h.rotation.z = done ? 0 : -a * 2.4 + 0.25 * Math.exp(-t * 1.8) * Math.sin(t * 9 + h.userData.phase) * Math.min(1, t * 6);
      }
      if (done) p.shake = null;
    }
    // puttrande: en knuff i varje takt (vaggar åt varannan sida och nickar), surr emellan, rökpuffar i takten
    for (const p of this.interactive) {
      const ch = p.chug;
      if (!ch) continue;
      const t = this.time - ch.start;
      const smoke = p.chimneys && p.rise > 0.8;
      while (ch.next < ch.beats.length && ch.beats[ch.next] <= t) {
        const i = ch.next++;
        if (smoke) p.chimneys.forEach((_, c) => {
          const n = c === i % p.chimneys.length ? 3 : 1 + (Math.random() < 0.5);
          for (let k = 0; k < n; k++) this.emitPuff(p, c, 'chug');
        });
      }
      if (!ch.hissed && t >= ch.hiss) {
        ch.hissed = true;
        if (smoke) for (let n = 0; n < 3; n++) p.chimneys.forEach((_, c) => this.emitPuff(p, c, 'steam'));
      }
      let rz = 0, kick = 0;
      ch.beats.forEach((b, i) => {
        if (t < b) return;
        const e = Math.exp(-(t - b) * 12);
        rz += (i % 2 ? 1 : -1) * e;
        kick += e;
      });
      const running = t < ch.hiss ? 1 : 0;
      const after = t > ch.hiss ? Math.exp(-(t - ch.hiss) * 3) : 0;   // en sista darrning när ångan pyser ut
      p.group.rotation.z = 0.024 * rz + 0.005 * Math.sin(t * Math.PI * 2 * 21) * (running + after);
      p.group.rotation.x = -0.02 * Math.min(1.6, kick);
      // den inre skivan snurrar igång med tjoffen och rullar ut när ångan pyser; gnistor då och då
      if (p.spinner) {
        const spn = p.spinner;
        const target = t < ch.hiss ? 7 * Math.min(1, t / 2) : 7 * Math.exp(-(t - ch.hiss) * 1.4);
        const step = Math.min(dt, 0.1);
        spn.speed += (target - spn.speed) * Math.min(1, step * 4);
        spn.angle -= spn.speed * step;
        spn.setAngle(spn.angle);
        if (t < ch.hiss && t > 0.6 && t >= spn.nextSpark && p.rise > 0.8) {
          this.emitSparks(p);
          spn.nextSpark = t + 0.35 + Math.random() * 0.8;
        }
      }
      // när den har tutat klart smäller den upp i konfetti
      if (p.sound?.chug && !ch.boomed && t >= ch.hiss + (ch.horn ?? 1.3) + 0.15 && p.rise > 0.8) {
        ch.boomed = true;
        this.onBoom?.();
        if (this.confetti) this.confetti.dispose();
        const b = burst(this, p);
        this.burst = b;
        this.confetti = b.confetti;
        p.gone = true;
        p.chug = null; p.playing = false; p.group.rotation.set(0, 0, 0);
        continue;
      }
      if (t > ch.end) { p.chug = null; p.playing = false; p.group.rotation.set(0, 0, 0); }
    }
    this.updateSmoke(Math.min(dt, 0.1));
    this.updateGlints(Math.min(dt, 0.1));
    this.updateSparks(Math.min(dt, 0.1));
    this.updateSpinPreview(Math.min(dt, 0.1));
    this.updateSequences();
    this.updateUfo(Math.min(dt, 0.1));
    return moving;
  }

  // Mjuk vändning med jämn fart: längre väg tar längre tid
  setTarget(L, target) {
    L.target = target;
    const dist = Math.abs(target - L.angle);
    if (dist < 1e-4) { L.angle = target; L.anim = null; return; }
    L.anim = { from: L.angle, to: target, start: this.time || 0, dur: 0.45 + 1.15 * dist / Math.PI };
  }

  // ----- bläddring
  turnNext() {
    if (this.current >= this.lastIndex) return false;
    this.setTarget(this.leaves[this.current], Math.PI);
    this.current++;
    this.emit();
    return true;
  }

  turnPrev() {
    if (this.current <= 0) return false;
    this.current--;
    this.setTarget(this.leaves[this.current], 0);
    this.emit();
    return true;
  }

  closeAll() {
    const n = this.current;
    for (let i = n - 1; i >= 0; i--) {
      setTimeout(() => this.setTarget(this.leaves[i], 0), (n - 1 - i) * 160);
    }
    this.current = 0;
    this.emit();
  }

  beginDrag(dir) {
    const idx = dir === 'next' ? this.current : this.current - 1;
    if (idx < 0 || idx >= this.lastIndex) return -1;
    const L = this.leaves[idx];
    L.dragging = true;
    L.anim = null;
    this.drag = { idx, dir, lastA: L.angle, lastT: performance.now(), v: 0 };
    return idx;
  }

  dragTo(angle) {
    if (!this.drag) return;
    const L = this.leaves[this.drag.idx];
    const now = performance.now();
    const dt = Math.max(1, now - this.drag.lastT) / 1000;
    const v = (angle - this.drag.lastA) / dt;
    this.drag.v = this.drag.v * 0.6 + v * 0.4;
    this.drag.lastA = angle; this.drag.lastT = now;
    L.angle = Math.min(Math.PI, Math.max(0, angle));
  }

  endDrag() {
    if (!this.drag) return;
    const { idx } = this.drag;
    // har fingret stått still en stund räknas det inte som en snärt
    const still = performance.now() - this.drag.lastT;
    const v = still > 120 ? 0 : this.drag.v;
    const L = this.leaves[idx];
    L.dragging = false;
    L.vel = v * 0.5;
    let toLeft = L.angle > Math.PI / 2;
    if (v > 2.5) toLeft = true;
    if (v < -2.5) toLeft = false;
    this.setTarget(L, toLeft ? Math.PI : 0);
    this.current = toLeft ? idx + 1 : idx;
    this.drag = null;
    this.emit();
  }

  dragAngle() { return this.drag ? this.leaves[this.drag.idx].angle : null; }

  // 0 = stängd bok (bara pärmen syns), 1 = uppslaget öppet
  openness() { return smooth(this.leaves[0].angle / Math.PI); }
}
