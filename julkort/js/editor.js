// Editor för ljus, skuggor, papper, guld och bakgrund. Öppnas med ?editor eller tangenten E.
// - Ändringar sparas i webbläsaren medan du testar.
// - "Save as default" skriver in värdena i site/bok.json (via den lokala servern i starta.bat);
//   på en vanlig webbserver laddas en ny bok.json ner i stället.
// - Varje reglage har en ↺-knapp: klick = tillbaka till sparad standard (bok.json),
//   Skift+klick = tillbaka till Claudes ursprungliga värde.
import * as THREE from 'three';
import GUI from '../lib/lil-gui.esm.min.js';
import { LIGHT_DEFAULTS, deepMerge, clone } from './settings.js';

const STORE = 'julkort-ljus';

const CSS = `
.lil-gui .lil-controller { position: relative; }
.lil-gui .jk-revert { flex: none; width: 20px; height: 20px; margin-left: 4px; padding: 0; border: 0; border-radius: 4px;
  background: transparent; color: #8a8a8a; font-size: 13px; line-height: 20px; cursor: pointer; opacity: 0.25; }
.lil-gui .jk-revert:hover { background: rgba(255,255,255,0.12); }
.lil-gui .lil-controller.jk-changed .jk-revert { opacity: 1; color: #f0c060; }
.lil-gui .lil-controller.jk-changed .lil-name { color: #f0c060; }
`;

export function createEditor({ config, fromBook, current, apply, key, book, startPivot }) {
  let saved = fromBook || deepMerge(LIGHT_DEFAULTS, (config && config.ljus) || {});   // sparad standard
  let s = clone(current());
  try {
    const local = localStorage.getItem(STORE);
    if (local) s = deepMerge(saved, JSON.parse(local));
  } catch { /* privat läge e.d. */ }

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const scene = key.parent;
  const helpers = { light: new THREE.DirectionalLightHelper(key, 0.4, 0xffaa00), shadow: new THREE.CameraHelper(key.shadow.camera) };
  helpers.light.visible = helpers.shadow.visible = false;
  scene.add(helpers.light, helpers.shadow);
  const view = { showLight: false, showShadowArea: false, showHidden: true };

  // vilket objekt i inställningarna hör ett reglage till → samma objekt i standardvärdena
  const pathOf = new Map([[s, []]]);
  for (const k of Object.keys(s)) if (s[k] && typeof s[k] === 'object') pathOf.set(s[k], [k]);
  const lookup = (root, ctrl) => {
    const path = pathOf.get(ctrl.object);
    if (!path) return undefined;
    let o = root;
    for (const p of path) o = o?.[p];
    return o?.[ctrl.property];
  };
  const same = (a, b) => (typeof a === 'string' && typeof b === 'string') ? a.toLowerCase() === b.toLowerCase()
    : (typeof a === 'number' && typeof b === 'number') ? Math.abs(a - b) < 1e-9 : a === b;

  const gui = new GUI({ title: 'Light & paper editor' });
  gui.domElement.style.maxHeight = 'calc(100vh - 16px)';

  const markChanged = () => {
    for (const c of gui.controllersRecursive()) {
      if (!c._jkRevert) continue;
      c.domElement.classList.toggle('jk-changed', !same(c.getValue(), lookup(saved, c)));
    }
  };
  const commit = () => {
    apply(s);
    helpers.light.update();
    helpers.shadow.update();
    markChanged();
    try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* ignore */ }
  };
  gui.onChange(commit);

  gui.add(s, 'exposure', 0.3, 2.5, 0.01).name('Exposure');

  const lightFolder = (name, obj, open = false) => {
    const f = gui.addFolder(name);
    f.addColor(obj, 'color').name('Color');
    f.add(obj, 'intensity', 0, 8, 0.01).name('Intensity');
    f.add(obj, 'azimuth', -180, 180, 1).name('Direction (°)');
    f.add(obj, 'elevation', 2, 89, 1).name('Height (°)');
    if (!open) f.close();
    return f;
  };

  const paper = gui.addFolder('Paper');
  paper.addColor(s.paper, 'color').name('Paper color');
  paper.add(s.paper, 'translucency', 0, 1.5, 0.01).name('Translucency');
  paper.add(s.paper, 'roughness', 0.3, 1, 0.01).name('Roughness');
  paper.add(s.paper, 'bump', 0, 2, 0.01).name('Fiber grain');
  paper.add(s.paper, 'drawingTexture', 0, 3, 0.01).name('Paper texture on drawings');

  const edge = gui.addFolder('Cut edges (outline)');
  edge.addColor(s.outline, 'color').name('Color');
  edge.add(s.outline, 'strength', 0, 1, 0.01).name('Strength');
  edge.add(s.outline, 'width', 0, 1, 0.005).name('Width');
  edge.add(s.outline, 'softness', 0, 1, 0.005).name('Softness');

  const gold = gui.addFolder('Gold leaf');
  gold.addColor(s.gold, 'color').name('Color');
  gold.add(s.gold, 'roughness', 0.03, 1, 0.01).name('Roughness');
  gold.add(s.gold, 'reflections', 0, 4, 0.01).name('Reflections');
  gold.add(s.gold, 'relief', 0, 4, 0.01).name('Relief depth (frames)');
  gold.add(s.gold, 'coverRelief', 0, 5, 0.01).name('Relief depth (cover)');

  const keyF = lightFolder('Key light (shadows)', s.key, true);
  keyF.add(view, 'showLight').name('Show direction').onChange(v => { helpers.light.visible = v; });

  const sh = gui.addFolder('Shadows');
  sh.add(s.shadows, 'type', ['PCF', 'VSM', 'Basic']).name('Type');
  sh.add(s.shadows, 'strength', 0, 1, 0.01).name('Strength');
  sh.add(s.shadows, 'softness', 0, 25, 0.1).name('Softness / spread');
  sh.add(s.shadows, 'bias', -0.005, 0.005, 0.00005).name('Bias');
  sh.add(s.shadows, 'normalBias', 0, 0.06, 0.0005).name('Normal bias');
  sh.add(s.shadows, 'resolution', [512, 1024, 2048, 4096]).name('Resolution');
  sh.add(s.shadows, 'area', 0.8, 4, 0.05).name('Shadow area');
  sh.add(view, 'showShadowArea').name('Show shadow area').onChange(v => { helpers.shadow.visible = v; });
  sh.add(s.shadows, 'contact', 0, 1, 0.01).name('Contact shadow');
  sh.add(s.shadows, 'floor', 0, 1, 0.01).name('Floor shadow (plain bg)');
  sh.addColor(s.shadows, 'floorColor').name('Floor shadow color');
  sh.close();

  lightFolder('Fill light', s.fill);
  lightFolder('Rim light', s.rim);
  lightFolder('Back light (glow through paper)', s.back);

  const amb = gui.addFolder('Ambient');
  amb.addColor(s.ambient, 'sky').name('Sky color');
  amb.addColor(s.ambient, 'ground').name('Ground color');
  amb.add(s.ambient, 'intensity', 0, 2, 0.01).name('Intensity');
  amb.add(s.ambient, 'environment', 0, 2, 0.01).name('Environment');
  amb.close();

  const box = gui.addFolder('Light box glow (behind back frame)');
  box.addColor(s.lightbox, 'color').name('Color');
  box.add(s.lightbox, 'intensity', 0, 3, 0.01).name('Intensity');
  box.close();

  const bg = gui.addFolder('Background');
  bg.add(s.background, 'type', ['snow', 'plain']).name('Type');
  bg.add(s.background, 'snowfall').name('Falling snow');
  bg.add(s.background, 'flakeSize', 0.005, 0.08, 0.001).name('Flake size');
  bg.addColor(s.background, 'snowColor').name('Snow color');
  bg.add(s.background, 'snowRoughness', 0.2, 1, 0.01).name('Snow roughness');
  bg.add(s.background, 'snowBump', 0, 2, 0.01).name('Snow grain');
  bg.add(s.background, 'sparkle', 0, 12, 0.1).name('Sparkle');
  bg.add(s.background, 'sparkleAmount', 0, 0.3, 0.005).name('Sparkle amount');
  bg.add(s.background, 'drifts', 0, 3, 0.01).name('Drift height');
  bg.addColor(s.background, 'haze').name('Haze color');
  bg.add(s.background, 'fogStart', -2, 6, 0.05).name('Haze start');
  bg.add(s.background, 'fogEnd', 1, 30, 0.1).name('Haze end');
  bg.addColor(s.background, 'center').name('Plain: center');
  bg.addColor(s.background, 'edge').name('Plain: edge');
  bg.close();

  const cam = gui.addFolder('Camera');
  cam.add(s.camera, 'angleOpen', 5, 80, 0.5).name('Angle, open book');
  cam.add(s.camera, 'angleClosed', 10, 85, 0.5).name('Angle, closed book');
  cam.add(s.camera, 'fov', 15, 60, 0.5).name('Field of view');
  cam.add(s.camera, 'parallax', 0, 3, 0.01).name('Mouse parallax');
  cam.close();

  // ↺ på varje reglage som hör till inställningarna
  for (const c of gui.controllersRecursive()) {
    if (!pathOf.has(c.object)) continue;
    const btn = document.createElement('button');
    btn.className = 'jk-revert';
    btn.textContent = '↺';
    btn.title = 'Click: back to saved default. Shift+click: back to Claude\'s original value.';
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const v = lookup(e.shiftKey ? LIGHT_DEFAULTS : saved, c);
      if (v !== undefined) c.setValue(clone({ v }).v);
    });
    c.domElement.appendChild(btn);
    c._jkRevert = btn;
  }

  const refresh = () => { gui.controllersRecursive().forEach(c => c.updateDisplay()); commit(); };
  const replaceWith = next => {
    for (const k of Object.keys(next)) {
      if (next[k] && typeof next[k] === 'object') Object.assign(s[k], next[k]); else s[k] = next[k];
    }
    refresh();
  };
  const bookJson = () => JSON.stringify({ ...(config || {}), ljus: s }, null, 2) + '\n';
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bookJson()], { type: 'application/json' }));
    a.download = 'bok.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const actions = {
    async saveDefault() {
      try {
        const res = await fetch('api/ljus', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(s) });
        if (!res.ok) throw new Error(res.status);
        saved = clone(s);
        if (config) config.ljus = clone(s);
        try { localStorage.removeItem(STORE); } catch { /* ignore */ }
        markChanged();
        flash('Saved as default in site/bok.json');
      } catch {
        download();
        flash('No local save server: downloaded bok.json instead. Replace site/bok.json with it.');
      }
    },
    download() { download(); flash('Downloaded bok.json. Replace site/bok.json with it.'); },
    copy() {
      const text = JSON.stringify({ ljus: s }, null, 2);
      (navigator.clipboard?.writeText(text) || Promise.reject()).then(
        () => flash('Copied. Paste the "ljus" block into bok.json.'),
        () => flash('Could not copy to the clipboard.'));
    },
    revertSaved() { replaceWith(clone(saved)); try { localStorage.removeItem(STORE); } catch { /* ignore */ } },
    revertClaude() { replaceWith(clone(LIGHT_DEFAULTS)); },
  };
  if (book) {
    const lay = gui.addFolder('Layers: click a frame in the book to hide/show it');
    lay.add(view, 'showHidden').name('Show hidden frames (blue)').onChange(v => book.setEditMode(v));
  }
  if (book && startPivot && book.spinPieces?.length) {
    const spin = gui.addFolder('Spinning part');
    spin.add({ pivot: startPivot }, 'pivot').name('⊕ Set pivot (then click the part)');
  }
  const act = gui.addFolder('Save');
  act.add(actions, 'saveDefault').name('★ Save as default (bok.json)');
  act.add(actions, 'download').name('Download bok.json');
  act.add(actions, 'copy').name('Copy settings (JSON)');
  act.add(actions, 'revertSaved').name('Revert all to saved default');
  act.add(actions, 'revertClaude').name('Revert all to Claude\'s defaults');

  function flash(msg) {
    const d = document.createElement('div');
    d.textContent = msg;
    Object.assign(d.style, { position: 'fixed', left: '50%', top: '16px', transform: 'translateX(-50%)', zIndex: 20,
      background: 'rgba(30,20,15,0.88)', color: '#fff', padding: '8px 14px', borderRadius: '8px', font: '14px system-ui' });
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 3200);
  }

  commit();
  return gui;
}
