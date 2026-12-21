import * as THREE from 'three';
import { RoomEnvironment } from '../lib/RoomEnvironment.js';
import { Book, PAGE_W } from './book.js';
import { loadFonts, contactShadow, snowSprite, toTexture } from './textures.js';
import { LIGHT_DEFAULTS, deepMerge, clone } from './settings.js';
import { createSnow } from './snow.js';
import { createAudio } from './audio.js';
import { createEnvelope } from './envelope.js';
import { confettiMaterial, makeBeam } from './ufo.js';

const audio = createAudio();

const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);

// ------------------------------------------------------------------ liggande på mobil
// På en stående mobil ritas hela kortet vridet 90 grader, så att boken fyller skärmen när man
// håller telefonen på tvären (en webbsida kan inte låsa orienteringen på iPhone). På Android
// går kortet dessutom till helskärm och låses i liggande läge vid första trycket.
// ?staende stänger av vridningen.
const touch = matchMedia('(pointer: coarse)').matches;
const scr = { w: innerWidth, h: innerHeight, rot: false };
function measure() {
  const W = innerWidth, H = innerHeight;
  scr.rot = touch && H > W && W < 600 && !params.has('staende');
  document.body.classList.toggle('liggande', scr.rot);
  Object.assign($('#app').style, scr.rot ? { width: `${H}px`, height: `${W}px`, left: `${W}px` } : { width: '', height: '', left: '' });
  scr.w = scr.rot ? H : W;
  scr.h = scr.rot ? W : H;
}
measure();
// pekarens position i kortets (eventuellt vridna) koordinater
const toView = e => (scr.rot ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY });
let lockTried = false;
function landscapeLock() {
  if (lockTried || !touch || Math.min(screen.width, screen.height) >= 600 || params.has('staende')) return;
  lockTried = true;
  const de = document.documentElement;
  if (!de.requestFullscreen || !screen.orientation?.lock) return;
  de.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => {});
}

// ------------------------------------------------------------------ renderare
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setClearColor(0x000000, 0);   // enfärgad bakgrund ritas med CSS bakom canvasen
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(scr.w, scr.h);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
$('#scen').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;

const camera = new THREE.PerspectiveCamera(28, scr.w / scr.h, 0.05, 60);

// ------------------------------------------------------------------ ljus (ljuslåda)
// Huvudljuset kommer snett framifrån och ovanifrån, så att varje papperslager kastar en mjuk
// skugga på lagret bakom. Ett lågt motljus bakifrån får papperet att lysa igenom.
// Alla värden styrs av inställningarna (bok.json "ljus" eller editorn).
const hemi = new THREE.HemisphereLight();
const key = new THREE.DirectionalLight();
key.castShadow = true;
const fill = new THREE.DirectionalLight(), rim = new THREE.DirectionalLight(), back = new THREE.DirectionalLight();
scene.add(hemi, key, key.target, fill, rim, back);
const LIGHT_DIST = 4.5;
function placeLight(light, { azimuth, elevation }) {
  const az = THREE.MathUtils.degToRad(azimuth), el = THREE.MathUtils.degToRad(elevation);
  light.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(LIGHT_DIST);
}

// ------------------------------------------------------------------ underlag
// enfärgat: bara skuggorna syns ovanpå CSS-bakgrunden
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ transparent: true }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
// snö
const snowField = createSnow(renderer);
scene.add(snowField.mesh);
const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
  map: toTexture(contactShadow(), renderer), color: 0x2a1d14, transparent: true, depthWrite: false }));
contact.rotation.x = -Math.PI / 2;
contact.position.y = 0.006;
scene.add(contact);

// ------------------------------------------------------------------ inställningar
const editorMode = params.has('editor');
let settings = clone(LIGHT_DEFAULTS);
let lastShadow = {};
const NOISE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.35 0 0 0 0 0.3 0 0 0 0 0.25 0 0 0 0.06 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

export function applySettings(s = settings) {
  settings = s;
  renderer.toneMappingExposure = s.exposure;
  for (const [light, cfg] of [[key, s.key], [fill, s.fill], [rim, s.rim], [back, s.back]]) {
    light.color.set(cfg.color);
    light.intensity = cfg.intensity;
    placeLight(light, cfg);
  }
  // skuggor
  const sh = s.shadows;
  key.shadow.intensity = sh.strength;
  key.shadow.radius = sh.softness;
  key.shadow.blurSamples = Math.max(4, Math.round(sh.softness * 2));
  key.shadow.bias = sh.bias;
  key.shadow.normalBias = sh.normalBias;
  Object.assign(key.shadow.camera, { left: -sh.area, right: sh.area, top: sh.area, bottom: -sh.area, near: 0.5, far: LIGHT_DIST * 2 });
  key.shadow.camera.updateProjectionMatrix();
  const type = { PCF: THREE.PCFShadowMap, VSM: THREE.VSMShadowMap, Basic: THREE.BasicShadowMap }[sh.type] ?? THREE.PCFShadowMap;
  if (lastShadow.res !== sh.resolution || lastShadow.type !== type) {
    key.shadow.mapSize.set(sh.resolution, sh.resolution);
    if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; }
    if (lastShadow.type !== undefined && lastShadow.type !== type) {
      renderer.shadowMap.type = type;
      scene.traverse(o => [].concat(o.material || []).forEach(m => { m.needsUpdate = true; }));
    }
    renderer.shadowMap.type = type;
    lastShadow = { res: sh.resolution, type };
  }
  floor.material.opacity = sh.floor;
  floor.material.color.set(sh.floorColor);
  contact.material.opacity = sh.contact;
  // omgivning
  hemi.color.set(s.ambient.sky);
  hemi.groundColor.set(s.ambient.ground);
  hemi.intensity = s.ambient.intensity;
  scene.environmentIntensity = s.ambient.environment;
  // bakgrund
  const bgc = s.background, snowy = bgc.type === 'snow';
  snowField.mesh.visible = snowy;
  floor.visible = !snowy;
  if (snowy) {
    scene.background = new THREE.Color(bgc.haze);
    scene.fog = scene.fog || new THREE.Fog(bgc.haze, 4, 10);
    scene.fog.color.set(bgc.haze);
    const m = snowField.material;
    m.color.set(bgc.snowColor);
    m.roughness = bgc.snowRoughness;
    m.normalScale.set(bgc.snowBump, bgc.snowBump);
    snowField.uniforms.uSparkle.value = bgc.sparkle;
    snowField.uniforms.uSparkleAmount.value = bgc.sparkleAmount;
    snowField.uniforms.uSunDir.value.copy(key.position).normalize();
    snowField.mesh.scale.y = bgc.drifts;
  } else {
    scene.background = null;
    scene.fog = null;
  }
  // fallande snö
  if (bgc.snowfall && !snow) snow = makeSnow();
  if (!bgc.snowfall && snow) { scene.remove(snow); snow.geometry.dispose(); snow.material.dispose(); snow = null; }
  if (snow) snow.material.size = bgc.flakeSize;
  document.body.style.backgroundColor = bgc.edge;
  document.body.style.backgroundImage = `${NOISE}, radial-gradient(ellipse 85% 75% at 50% 46%, ${bgc.center} 0%, ${bgc.edge} 100%)`;
  // kamera
  camera.fov = s.camera.fov;
  camera.updateProjectionMatrix();
  // boken
  if (book) {
    book.setPaper(s.paper);
    book.setOutline(s.outline);
    book.setGlow(s.lightbox);
    book.setGold(s.gold, s.ambient.environment);
  }
}

// ------------------------------------------------------------------ snö
let snow = null;
function makeSnow(count = 450) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 5;
    pos[i * 3 + 1] = Math.random() * 3;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 4;
    seed[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const tex = toTexture(snowSprite(), renderer);
  const m = new THREE.PointsMaterial({ size: 0.03, map: tex, transparent: true, depthWrite: false, opacity: 0.95, fog: false });
  const pts = new THREE.Points(g, m);
  pts.userData.seed = seed;
  scene.add(pts);
  return pts;
}
function updateSnow(dt, t) {
  if (!snow) return;
  const p = snow.geometry.attributes.position, s = snow.userData.seed;
  for (let i = 0; i < p.count; i++) {
    let y = p.getY(i) - (0.12 + s[i] * 0.12) * dt;
    let x = p.getX(i) + Math.sin(t * (0.5 + s[i]) + s[i] * 20) * 0.08 * dt;
    if (y < 0) { y += 3; x = (Math.random() - 0.5) * 5; }
    p.setXY(i, x, y);
  }
  p.needsUpdate = true;
}

// ------------------------------------------------------------------ kamera
const view = { az: 0, el: 0, tAz: 0, tEl: 0, gyro: false };
const lerp = THREE.MathUtils.lerp, rad = THREE.MathUtils.degToRad;
const _v = new THREE.Vector3(), _dir = new THREE.Vector3(), _target = new THREE.Vector3();
const _box = Array.from({ length: 8 }, () => new THREE.Vector3());
const _up = new THREE.Vector3();

// Kortaste avstånd där hela lådan (boken + figurerna) ryms i bild
function fitDistance(dir, target, pts, mx, my) {
  let lo = 0.3, hi = 40;
  for (let i = 0; i < 24; i++) {
    const d = (lo + hi) / 2;
    camera.position.copy(target).addScaledVector(dir, d);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    let ok = true;
    for (const p of pts) {
      _v.copy(p).project(camera);
      if (Math.abs(_v.x) > mx || Math.abs(_v.y) > my || _v.z > 1) { ok = false; break; }
    }
    if (ok) hi = d; else lo = d;
  }
  return hi;
}

// ------------------------------------------------------------------ intro
// Kameran sjunker ner mot boken genom vit dimma när kortet har laddats.
// Hoppas över i editorn, med ?utanintro och för den som valt minskade rörelser.
const intro = { on: !editorMode && !params.has('utanintro') && !matchMedia('(prefers-reduced-motion: reduce)').matches,
  t0: null, dur: 4.6 };
const WHITE = new THREE.Color(0.97, 0.97, 0.965), _haze = new THREE.Color();
function introAmount(t) {        // 1 = helt i dimman högt upp, 0 = framme
  if (!intro.on) return 0;
  if (intro.t0 === null) return 1;
  const p = intro.at ?? Math.min(1, (t - intro.t0) / intro.dur);   // intro.at: fast läge (för test)
  if (p >= 1) {                  // klart: tillbaka till inställningarnas dimma
    intro.on = false;
    $('#dimma').style.display = 'none';
    if (scene.fog) scene.fog.color.set(settings.background.haze);
    if (scene.background?.isColor) scene.background.set(settings.background.haze);
    return 0;
  }
  return 1 - p * p * p * (p * (p * 6 - 15) + 10);
}

let envZoom = 1;
function updateCamera(book, t = 0) {
  const open = book ? book.openness() : 0;
  const aspect = scr.w / scr.h;
  // stängd bok: högre kamera så att pärmen syns. Öppen: lägre, mer rakt framifrån.
  const elev = rad(lerp(settings.camera.angleClosed, settings.camera.angleOpen, open));
  // det som ska synas: bokens fotavtryck + ungefär var figurernas toppar hamnar
  const portrait = aspect < 1;
  const fx0 = lerp(0, portrait ? -0.88 : -1.03, open), fx1 = portrait ? lerp(1.03, 0.88, open) : 1.03;
  const yb = lerp(0.1, 0, open);
  let i = 0;
  for (const x of [fx0, fx1]) for (const z of [-0.6, 0.6]) _box[i++].set(x, yb, z);
  for (const x of [lerp(0.1, -0.85, open), lerp(0.93, 0.85, open)]) for (const z of [0, 0.15]) _box[i++].set(x, lerp(0.1, 0.72, open), lerp(0, z, open));
  _target.set((fx0 + fx1) / 2, lerp(0.05, 0.3, open), 0);
  _dir.set(0, Math.sin(elev), Math.cos(elev));
  const mx = lerp(0.72, 0.9, open), my = lerp(0.7, 0.8, open);
  let dist = fitDistance(_dir, _target, _box, mx, my);
  // centrera lodrätt (lite över mitten, så knapparna längst ner inte skymmer)
  let ymin = 1, ymax = -1;
  for (const p of _box) { _v.copy(p).project(camera); ymin = Math.min(ymin, _v.y); ymax = Math.max(ymax, _v.y); }
  const shift = (ymin + ymax) / 2 - 0.05;
  _up.set(0, Math.cos(elev), -Math.sin(elev));
  _target.addScaledVector(_up, shift * dist * Math.tan(rad(camera.fov / 2)));
  dist = fitDistance(_dir, _target, _box, mx, my);

  envZoom += ((envelope?.active ? 1.26 : 1) - envZoom) * 0.04;
  dist *= envZoom;
  view.az += (view.tAz * settings.camera.parallax - view.az) * 0.06;
  view.el += (view.tEl * settings.camera.parallax - view.el) * 0.06;
  let el = elev + view.el, az = view.az;
  if (scene.fog) { scene.fog.near = dist + settings.background.fogStart; scene.fog.far = dist + settings.background.fogEnd; }
  const k = introAmount(t);
  audio.wind(k);   // vinden susar under färden ner och lugnar sig när kameran är framme
  if (k > 0) {
    // högt ovanifrån, lite vridet, i tät vit dimma som lättar på vägen ner
    const e = 1 - k;
    dist *= 1 + 2.8 * k ** 1.4;
    el += (rad(80) - el) * k ** 1.2;
    az += 0.45 * k ** 1.6;
    if (scene.fog) {
      // dimman räknas från kameran: först syns inget, sedan träder boken fram allt tydligare
      scene.fog.near = lerp(dist * 0.25 * e, scene.fog.near, e ** 3);
      scene.fog.far = lerp(dist * (0.55 + 1.5 * e), scene.fog.far, e ** 3);
      _haze.set(settings.background.haze);
      scene.fog.color.copy(WHITE).lerp(_haze, e);
      if (scene.background?.isColor) scene.background.copy(scene.fog.color);
    }
    $('#dimma').style.opacity = (k ** 2.2).toFixed(3);
  }
  camera.position.set(
    _target.x + Math.sin(az) * Math.cos(el) * dist,
    _target.y + Math.sin(el) * dist,
    _target.z + Math.cos(az) * Math.cos(el) * dist);
  camera.lookAt(_target);
  // kontaktskuggan följer bokens fotavtryck
  const focusX = (PAGE_W / 2) * (1 - open);
  contact.scale.set(lerp(1.05, 2.05, open) + 0.32, 1.2 + 0.32, 1);
  contact.position.x = focusX;
}

function resize() {
  measure();
  renderer.setSize(scr.w, scr.h);
  camera.aspect = scr.w / scr.h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ------------------------------------------------------------------ start
let book = null;
// Förvärmning medan laddningsskärmen syns: alla shaders kompileras och alla texturer laddas upp till grafikkortet
// innan kortet visas, så att det inte hackar första gången pärmen öppnas, ett uppslag reser sig, Elsas bilder
// byts eller UFO:na kommer. Allt görs synligt en kort stund och ritas en gång till en liten osynlig yta.
async function warmup() {
  const shown = new Set(), culled = new Set();
  const showAll = () => scene.traverse(o => {
    if (!o.visible) { shown.add(o); o.visible = true; }
    if (o.frustumCulled) { culled.add(o); o.frustumCulled = false; }
  });
  showAll();
  // gnistor, glitter och glödkorn skapas först när de behövs: samma sorts material, så att shadern finns
  const tmp = new THREE.Group();
  const tex = book.ufoPieces[0]?.ufo?.cut?.tex || null;
  for (const blending of [THREE.NormalBlending, THREE.AdditiveBlending]) {
    tmp.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, blending })));
  }
  // konfettins glansiga material (byggs när roboten smäller)
  const cm = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.001, 0.001), confettiMaterial(book), 1);
  cm.setColorAt(0, new THREE.Color(1, 0, 0));
  tmp.add(cm);
  tmp.add(makeBeam());                 // UFO:ts stråle
  scene.add(tmp);
  try {
    if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
    else renderer.compile(scene, camera);
  } catch (e) { console.warn('förvärmning:', e); }
  for (const p of book.ufoPieces) if (p.ufo?.cut?.tex) renderer.initTexture(p.ufo.cut.tex);
  showAll();                           // renderloopen kan ha gömt hopvikta figurer igen medan vi väntade
  const rt = new THREE.WebGLRenderTarget(8, 8);
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);      // även skuggornas shaders och texturer i egna uniforms
  renderer.setRenderTarget(null);
  rt.dispose();
  scene.remove(tmp);
  tmp.children.forEach(s => { s.material.dispose(); if (!s.isSprite) s.geometry.dispose(); });
  shown.forEach(o => { o.visible = false; });
  culled.forEach(o => { o.frustumCulled = true; });
}

// Kortet ligger i ett förseglat kuvert som man skär upp med en brevkniv (envelope.js).
// Inte i editorn, och inte med ?utankuvert.
let envelope = null;
async function start() {
  const bookFile = /^[\w.-]+\.json$/.test(params.get('bok') || '') ? params.get('bok') : 'bok.json';
  const config = await fetch(bookFile, { cache: 'no-cache' }).then(r => r.json());
  window.__bokConfig = config;
  await loadFonts();
  const greeting = { ...(config.halsning || {}), till: params.get('till') || '' };
  if (params.get('fran')) greeting.fran = params.get('fran');
  const b = new Book(renderer, config, greeting, { envMap: envTex });
  await b.build(new THREE.TextureLoader());
  book = b;   // först när boken är byggd (renderloopen och pekarna använder den)
  book.onSpark = () => audio.spark();   // robotens gnistor knastrar
  book.onBoom = () => audio.boom();     // och smäller när den har tutat klart
  book.root.position.y = 0.015;   // boken ligger ovanpå snön, inte nedsjunken
  scene.add(book.root);
  if (!editorMode && !params.has('utankuvert')) {
    envelope = createEnvelope({ renderer, scene, book, audio });
    envZoom = 1.26;                 // kameran börjar lite längre bort, så att hela kniven syns
  }
  const fromBook = deepMerge(LIGHT_DEFAULTS, config.ljus || {});
  if (config.sno === false || params.has('utansno')) fromBook.background.snowfall = false;
  applySettings(fromBook);
  if (!params.has('utanforvarmning')) await warmup();
  if (editorMode) openEditor(config, fromBook);
  book.onChange(updateUi);
  updateUi();
  const laddar = $('#laddar');
  if (intro.on) {
    // Ett tryck behövs innan webbläsaren tillåter ljud: först då börjar resan ner genom dimman, med vind.
    laddar.textContent = '';
    const rubrik = document.createElement('div'), tryck = document.createElement('div');
    rubrik.className = 'rubrik'; rubrik.textContent = config.titel || 'God Jul';
    tryck.className = 'tryck'; tryck.textContent = 'Tryck för att öppna kortet';
    const box = document.createElement('div'); box.append(rubrik, tryck);
    laddar.append(box);
    laddar.classList.add('klar');
    const go = e => {
      if (e.type === 'keydown' && !['Enter', ' '].includes(e.key)) return;
      laddar.removeEventListener('pointerup', go);
      removeEventListener('keydown', go);
      laddar.classList.add('borta');
      intro.t0 = timer.getElapsed();
      startSound();
      if (e.pointerType && e.pointerType !== 'mouse') landscapeLock();
    };
    laddar.addEventListener('pointerup', go);
    addEventListener('keydown', go);
  } else {
    laddar.classList.add('borta');
    intro.t0 = timer.getElapsed();
    $('#dimma').style.display = 'none';
  }
  window.__julkort = { book, THREE, renderer, scene, camera, applySettings, intro, audio, envelope: () => envelope, render: () => renderer.render(scene, camera) };
  window.__settings = () => settings;
}

// ------------------------------------------------------------------ UI
let turns = 0;
function updateUi() {
  const c = book.current, last = book.lastIndex;
  $('#bak').disabled = c <= 0 || !!envelope;
  $('#fram').disabled = c >= last || !!envelope;
  $('#igen').classList.toggle('syns', c >= last);
  const hint = $('#tips');
  if (envelope) {
    hint.textContent = 'Dra brevkniven åt höger för att öppna kuvertet';
    hint.classList.toggle('borta', !envelope.ready);
    return;
  }
  if (c === 0 && turns === 0) hint.textContent = 'Tryck på boken för att öppna den';
  else if (turns < 3) hint.textContent = 'Dra i sidan eller tryck för att bläddra';
  hint.classList.toggle('borta', turns >= 3 || c >= last);
  // stående mobil: tipsa en gång om att vända telefonen när boken öppnats
  const portrait = !scr.rot && scr.w < scr.h && scr.w < 700;
  const vand = $('#vand');
  if (portrait && c > 0 && !vand.dataset.visad) {
    vand.dataset.visad = '1';
    vand.classList.add('syns');
    setTimeout(() => vand.classList.remove('syns'), 5000);
  }
  if (!portrait) vand.classList.remove('syns');
}
addEventListener('resize', () => book && updateUi());
$('#fram').onclick = () => { if (envelope) return; if (book?.turnNext()) turns++; updateUi(); };
$('#bak').onclick = () => { if (envelope) return; if (book?.turnPrev()) turns++; updateUi(); };
$('#igen').onclick = () => book?.closeAll();
let editorOpen = false;
async function openEditor(config, fromBook) {
  if (editorOpen) return;
  editorOpen = true;
  const { createEditor } = await import('./editor.js');
  createEditor({ config, fromBook, current: () => settings, apply: applySettings, key, book, startPivot });
  book.setEditMode(true);
}
addEventListener('keydown', e => {
  if (!book) return;
  if (e.target.closest && e.target.closest('input, select, textarea, .lil-gui')) return;
  if (e.key === 'e' || e.key === 'E') { openEditor(window.__bokConfig, null); return; }
  if (envelope) { if (['Enter', ' ', 'ArrowRight'].includes(e.key)) envelope.autoCut(); return; }
  if (e.key === 'ArrowRight' || e.key === ' ') { book.turnNext() && turns++; updateUi(); }
  if (e.key === 'ArrowLeft') { book.turnPrev() && turns++; updateUi(); }
});

// ------------------------------------------------------------------ dra och tryck
const ray = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.08);
const ndcOf = v => new THREE.Vector2(v.x / scr.w * 2 - 1, -(v.y / scr.h) * 2 + 1);
function worldX(e) {
  ray.setFromCamera(ndcOf(toView(e)), camera);
  const p = new THREE.Vector3();
  return ray.ray.intersectPlane(plane, p) ? p.x : null;
}
let press = null;
const el = renderer.domElement;
el.addEventListener('pointerdown', e => {
  askGyro();
  startSound();
  if (e.pointerType !== 'mouse') landscapeLock();
  closeLayerMenu();
  if (!book) return;
  if (envelope) {
    envelope.down(ndcOf(toView(e)), camera);
    el.setPointerCapture(e.pointerId);
    el.style.cursor = envelope.ready ? 'grabbing' : '';
    return;
  }
  const x = worldX(e);
  if (x === null) return;
  const dir = book.current === 0 ? 'next' : (x > 0 ? 'next' : 'prev');
  press = { dir, x0: x, sx: e.clientX, sy: e.clientY, t: performance.now(), dragging: false };
  el.setPointerCapture(e.pointerId);
});
el.addEventListener('pointermove', e => {
  if (!view.gyro && e.pointerType === 'mouse') {
    const v = toView(e);
    view.tAz = (v.x / scr.w - 0.5) * 0.16;
    view.tEl = (v.y / scr.h - 0.5) * 0.1;
    // handen över saker som går att klicka på
    if (envelope) el.style.cursor = envelope.ready ? 'grab' : '';
    else if (!press && book && performance.now() - hoverT > 90) {
      hoverT = performance.now();
      el.style.cursor = pivotMode ? 'crosshair' : figureAt(v) ? 'pointer' : '';
    }
  }
  if (envelope) { envelope.move(ndcOf(toView(e)), camera); return; }
  if (!press || !book) return;
  if (!press.dragging) {
    if (Math.hypot(e.clientX - press.sx, e.clientY - press.sy) < 8) return;
    if (book.beginDrag(press.dir) < 0) { press = null; return; }
    press.dragging = true;
    press.a0 = Math.acos(THREE.MathUtils.clamp(press.x0 / PAGE_W, -1, 1));
  }
  const x = worldX(e);
  if (x === null) return;
  const a = Math.acos(THREE.MathUtils.clamp(x / PAGE_W, -1, 1)) - press.a0;
  book.dragTo(press.dir === 'next' ? a : Math.PI + a);
});
const release = e => {
  if (envelope) { envelope.up(); el.style.cursor = envelope.ready ? 'grab' : ''; return; }
  if (!press || !book) return;
  if (press.dragging) { const before = book.current; book.endDrag(); if (book.current !== before) turns++; }
  else if (performance.now() - press.t < 500 && e.type === 'pointerup') {
    // i editorn: ett klick på en ram öppnar lagermenyn i stället för att bläddra.
    // Ett klick på en klickbar figur (granen) skakar den och bjällrar.
    const v = toView(e);
    if (pivotMode) { pivotAt(v); press = null; updateUi(); return; }
    const L = editorOpen ? layerAt(v) : null;
    const fig = L ? null : figureAt(v);
    if (L) showLayerMenu(L, v.x, v.y);
    else if (fig) { book.poke(fig); playSound(fig); }
    else if (press.dir === 'next' ? book.turnNext() : book.turnPrev()) turns++;
  }
  press = null;
  updateUi();
};
el.addEventListener('pointerup', release);
el.addEventListener('pointercancel', release);

// ------------------------------------------------------------------ lager i editorn
// Klicka på en bakre eller främre ram för att gömma eller visa den. Valet sparas direkt
// i bok.json ("dolda" på uppslaget) via den lokala servern (starta.bat).
const LAYER_NAMES = { bak: 'Bakre ram', fram: 'Främre ram' };
const LAYER_CSS = `
.lagermeny { position: fixed; z-index: 30; width: 230px; background: rgba(30, 22, 18, 0.93); color: #fff;
  border-radius: 10px; padding: 10px 12px; font: 13px system-ui, sans-serif; box-shadow: 0 6px 24px rgba(0, 0, 0, 0.3); }
.lagermeny b { display: block; font-size: 14px; }
.lagermeny .sub { opacity: 0.7; margin: 2px 0 9px; }
.lagermeny button { font: inherit; margin-right: 6px; padding: 5px 11px; border-radius: 6px; border: 0; cursor: pointer;
  background: #e9dcc0; color: #2a1d14; }
.lagermeny button.vald { outline: 2px solid #d4a845; background: #fff3d6; font-weight: 600; }
.lagermeny button.stang { background: transparent; color: #ccc; float: right; margin: 0; padding: 5px 4px; }
.lagermeny .status { margin-top: 8px; font-size: 12px; opacity: 0.85; min-height: 1em; }`;
let layerMenu = null;
function closeLayerMenu() { layerMenu?.remove(); layerMenu = null; }
addEventListener('keydown', e => { if (e.key === 'Escape') closeLayerMenu(); });
function layerAt(v) {
  ray.setFromCamera(ndcOf(v), camera);
  return book.pickLayer(ray);
}
function showLayerMenu(L, x, y) {
  closeLayerMenu();
  if (!document.getElementById('lagermeny-css')) {
    const st = document.createElement('style');
    st.id = 'lagermeny-css';
    st.textContent = LAYER_CSS;
    document.head.appendChild(st);
  }
  const m = layerMenu = document.createElement('div');
  m.className = 'lagermeny';
  const side = L.side === 'L' ? 'vänster' : 'höger';
  m.innerHTML = `<button class="stang" title="Stäng">✕</button><b>${LAYER_NAMES[L.kind]}, ${side} sida</b>
    <div class="sub">Uppslag ${L.k} · ${L.design}</div>
    <button data-v="visa">Visa</button><button data-v="gom">Göm</button><div class="status"></div>`;
  const status = m.querySelector('.status');
  const mark = () => m.querySelectorAll('[data-v]').forEach(b => b.classList.toggle('vald', (b.dataset.v === 'gom') === L.hidden));
  mark();
  m.querySelector('.stang').onclick = closeLayerMenu;
  m.querySelectorAll('[data-v]').forEach(b => b.onclick = async () => {
    const hide = b.dataset.v === 'gom';
    if (hide === L.hidden) return;
    book.setLayerHidden(L, hide);
    mark();
    status.textContent = 'Sparar…';
    try {
      await saveHidden(L.k);
      status.textContent = hide ? 'Gömd. Sparat i bok.json.' : 'Syns igen. Sparat i bok.json.';
    } catch {
      status.textContent = 'Ändrat här, men kunde inte spara i bok.json. Starta kortet med starta.bat.';
    }
  });
  $('#app').appendChild(m);
  m.style.left = `${Math.min(scr.w - m.offsetWidth - 8, x + 12)}px`;
  m.style.top = `${Math.min(scr.h - m.offsetHeight - 8, y + 12)}px`;
}
async function saveHidden(k) {
  const dolda = book.hiddenIds(k);
  const spec = window.__bokConfig?.uppslag?.[k - 1];
  if (spec) { if (dolda.length) spec.dolda = dolda; else delete spec.dolda; }
  const r = await fetch('api/dolda', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uppslag: k - 1, dolda }) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
}

// ------------------------------------------------------------------ pivot för en snurrande del (editorn)
// Knappen i editorn slår på läget; nästa klick på figuren sätter pivoten där. Delen snurrar en stund
// så att man ser resultatet, och pivoten sparas i bok.json ("snurra": {"pivot": [u, v]}) via den lokala servern.
let pivotMode = false, pivotNote = null;
function pivotInfo(text, stay) {
  pivotNote?.remove();
  const d = pivotNote = document.createElement('div');
  d.textContent = text;
  Object.assign(d.style, { position: 'fixed', left: '50%', top: '16px', transform: 'translateX(-50%)', zIndex: 30,
    background: 'rgba(30,20,15,0.9)', color: '#fff', padding: '8px 14px', borderRadius: '8px', font: '14px system-ui' });
  $('#app').appendChild(d);
  if (!stay) setTimeout(() => { if (pivotNote === d) { d.remove(); pivotNote = null; } }, 3500);
}
function startPivot() {
  closeLayerMenu();
  pivotMode = true;
  el.style.cursor = 'crosshair';
  pivotInfo('Klicka där delen ska snurra runt (Esc avbryter)', true);
}
function stopPivot(text) {
  pivotMode = false;
  el.style.cursor = '';
  if (text) pivotInfo(text); else { pivotNote?.remove(); pivotNote = null; }
}
addEventListener('keydown', e => { if (e.key === 'Escape' && pivotMode) stopPivot(); });
async function pivotAt(v) {
  ray.setFromCamera(ndcOf(v), camera);
  const hit = book.pickPivot(ray);
  if (!hit) { pivotInfo('Klicka på figuren med den snurrande delen (Esc avbryter)', true); return; }
  const p = hit.piece;
  book.setPivot(p, hit.u, hit.v);
  stopPivot(`Pivot ${hit.u.toFixed(3)}, ${hit.v.toFixed(3)} · sparar…`);
  const f = window.__bokConfig?.uppslag?.[p.k - 1]?.figurer?.find(x => x.bild === p.name);
  if (f) { const sn = typeof f.snurra === 'object' && f.snurra ? f.snurra : {}; delete sn.mitt; sn.pivot = [hit.u, hit.v]; f.snurra = sn; }
  try {
    const r = await fetch('api/snurra', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uppslag: p.k - 1, bild: p.name, pivot: [hit.u, hit.v] }) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    pivotInfo(`Pivot ${hit.u.toFixed(3)}, ${hit.v.toFixed(3)} · sparad i bok.json`);
  } catch {
    pivotInfo('Pivoten är ändrad här, men kunde inte sparas i bok.json. Starta kortet med starta.bat.');
  }
}

// ------------------------------------------------------------------ klickbara figurer och bjällror
let hoverT = 0;
function figureAt(v) {
  ray.setFromCamera(ndcOf(v), camera);
  return book.pickFigure(ray);
}
// Inspelningar (site/ljud/), granens bjällror och robotens puttrande går via ljudmodulen (audio.js).
function playSound(piece) {
  if (piece.seqFrames) {                       // bildsekvens (Elsa), med ljud om filen finns
    if (!book.playSequence(piece)) return;
    if (piece.soundReady && piece.sound?.file) { piece.playing = true; audio.play(piece.sound.file, () => { piece.playing = false; }); }
    return;
  }
  if (piece.sound.bells) { audio.jingle(); return; }
  if (piece.sound.chug) { if (!piece.chug) book.chug(piece, audio.chug()); return; }
  if (piece.sound.ufo) { book.ufoAttack(piece, () => audio.ufo()); return; }
  piece.playing = true;
  audio.play(piece.sound.file, () => { piece.playing = false; });
}

// ljud av/på-knappen syns när ljudet har kommit igång
const SPEAKER = (on) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" stroke="none"/>${on
    ? '<path d="M16 9a4 4 0 0 1 0 6"/><path d="M18.5 6.5a7.5 7.5 0 0 1 0 11"/>'
    : '<path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>'}</svg>`;
function showMuteButton() {
  const btn = $('#ljud');
  btn.innerHTML = SPEAKER(!audio.muted);
  btn.classList.add('syns');
}
$('#ljud').addEventListener('click', () => { audio.toggleMute(); showMuteButton(); });
function startSound() {
  audio.unlock();
  if (audio.started) showMuteButton();
}

// ------------------------------------------------------------------ gyroskop (mobil)
let gyroAsked = false, g0 = null;
function askGyro() {
  if (gyroAsked) return;
  gyroAsked = true;
  const listen = () => addEventListener('deviceorientation', e => {
    if (e.beta == null) return;
    if (!g0) g0 = { b: e.beta, g: e.gamma };
    view.gyro = true;
    // vriden vy (mobilen hålls på tvären men sidan står): axlarna byter plats
    const h = scr.rot ? -(e.beta - g0.b) : e.gamma - g0.g, v = scr.rot ? e.gamma - g0.g : e.beta - g0.b;
    view.tAz = THREE.MathUtils.clamp(h / 35, -1, 1) * 0.12;
    view.tEl = THREE.MathUtils.clamp(v / 35, -1, 1) * 0.07;
  });
  if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
    DeviceOrientationEvent.requestPermission().then(s => s === 'granted' && listen()).catch(() => {});
  } else listen();
}

// ------------------------------------------------------------------ loop
const timer = new THREE.Timer();
timer.connect(document);
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const dt = timer.getDelta(), t = timer.getElapsed();
  if (book) book.update(dt);
  if (envelope) {
    // kniven går att ta i först när resan ner genom dimman är klar
    const ready = intro.t0 !== null && !intro.on;
    if (ready !== envelope.ready) { envelope.ready = ready; updateUi(); }
    envelope.update(dt, () => { envelope = null; updateUi(); });
  }
  updateSnow(dt, t);
  updateCamera(book, t);
  renderer.render(scene, camera);
});

start().catch(err => {
  console.error(err);
  $('#laddar').textContent = 'Något gick fel när kortet skulle laddas: ' + err.message;
});
