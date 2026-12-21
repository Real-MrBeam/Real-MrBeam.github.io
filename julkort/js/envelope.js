// Kuvertet: kortet ligger i ett vitt kuvert förseglat med rött vax. Man drar en dekorerad brevkniv i
// silver från vänster till höger längs kuvertets nedre kant (närmast betraktaren), och när kanten är
// uppskuren dras kuvertet undan och boken ligger kvar i snön. Allt byggs i 3D, i samma ljus som boken.
import * as THREE from 'three';
import { paperGrain, toTexture, rng } from './textures.js';

const clamp01 = x => Math.min(1, Math.max(0, x));
const easeInOut = t => { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// ------------------------------------------------------------------ kuvertets baksida
// Klaffarna som på ett riktigt kuvert: två sidoklaffar, en bottenklaff och överst fliken med vaxet.
function drawBack(W, H) {
  const c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#fbfaf7';
  g.fillRect(0, 0, W, H);
  const r = rng(11);
  for (let i = 0; i < 9000; i++) {     // lite fläckar och fibrer
    g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(120,110,95,0.05)';
    g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2);
  }
  const cx = W / 2, tipY = H * 0.5;
  const shadowed = (path, fill, blur = 10, alpha = 0.16) => {
    g.save();
    g.shadowColor = `rgba(60,50,40,${alpha})`; g.shadowBlur = blur; g.shadowOffsetY = 3;
    g.fillStyle = fill; path(); g.fill();
    g.restore();
    g.strokeStyle = 'rgba(150,140,125,0.35)'; g.lineWidth = 1.5; path(); g.stroke();
  };
  // sidoklaffar (ligger under de andra)
  shadowed(() => { g.beginPath(); g.moveTo(0, 0); g.lineTo(cx * 0.98, H * 0.56); g.lineTo(0, H); g.closePath(); }, '#f6f3ed', 6, 0.08);
  shadowed(() => { g.beginPath(); g.moveTo(W, 0); g.lineTo(cx * 1.02, H * 0.56); g.lineTo(W, H); g.closePath(); }, '#f6f3ed', 6, 0.08);
  // bottenklaffen
  shadowed(() => {
    g.beginPath(); g.moveTo(0, H);
    g.quadraticCurveTo(W * 0.2, H * 0.6, cx, H * 0.47);
    g.quadraticCurveTo(W * 0.8, H * 0.6, W, H);
    g.closePath();
  }, '#f9f7f2', 12, 0.14);
  // fliken överst, med rundad spets där vaxet sitter
  shadowed(() => {
    g.beginPath(); g.moveTo(0, 0);
    g.lineTo(cx - W * 0.07, tipY - H * 0.035);
    g.quadraticCurveTo(cx, tipY + H * 0.03, cx + W * 0.07, tipY - H * 0.035);
    g.lineTo(W, 0);
    g.closePath();
  }, '#faf8f4', 16, 0.2);
  // vecket längst ner, där kniven skär
  g.fillStyle = 'rgba(120,110,95,0.10)';
  g.fillRect(0, H - 5, W, 5);
  return c;
}

// ------------------------------------------------------------------ vaxet
function sealRelief(px = 512) {
  const c = canvas(px, px), g = c.getContext('2d');
  const m = px / 2;
  g.fillStyle = 'rgb(118,118,118)'; g.fillRect(0, 0, px, px);
  // upphöjd kant och nedtryckt botten, som efter ett sigill
  g.beginPath(); g.arc(m, m, px * 0.45, 0, Math.PI * 2); g.fillStyle = 'rgb(160,160,160)'; g.fill();
  g.beginPath(); g.arc(m, m, px * 0.37, 0, Math.PI * 2); g.fillStyle = 'rgb(92,92,92)'; g.fill();
  // en ring av små pärlor
  for (let i = 0; i < 36; i++) {
    const a = i / 36 * Math.PI * 2;
    g.beginPath(); g.arc(m + Math.cos(a) * px * 0.33, m + Math.sin(a) * px * 0.33, px * 0.011, 0, Math.PI * 2);
    g.fillStyle = 'rgb(175,175,175)'; g.fill();
  }
  // en snöstjärna i mitten
  g.strokeStyle = 'rgb(190,190,190)'; g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    g.save(); g.translate(m, m); g.rotate(i * Math.PI / 3);
    g.lineWidth = px * 0.026;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -px * 0.26); g.stroke();
    g.lineWidth = px * 0.018;
    for (const [d, l] of [[0.1, 0.07], [0.17, 0.06]]) {
      g.beginPath(); g.moveTo(0, -px * d); g.lineTo(-px * l, -px * (d + l * 0.9)); g.stroke();
      g.beginPath(); g.moveTo(0, -px * d); g.lineTo(px * l, -px * (d + l * 0.9)); g.stroke();
    }
    g.restore();
  }
  g.beginPath(); g.arc(m, m, px * 0.035, 0, Math.PI * 2); g.fillStyle = 'rgb(195,195,195)'; g.fill();
  // mjuka kanter, som i vax
  const out = canvas(px, px), o = out.getContext('2d');
  o.filter = `blur(${px * 0.006}px)`;
  o.drawImage(c, 0, 0);
  return out;
}

function makeSeal(r, renderer) {
  const s = new THREE.Shape(), R = rng(5), n = 72;
  const ph = [R() * 6, R() * 6, R() * 6];
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2;
    const rr = r * (1 + 0.06 * Math.sin(a * 5 + ph[0]) + 0.035 * Math.sin(a * 9 + ph[1]) + 0.02 * Math.sin(a * 17 + ph[2]));
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.0055, bevelSize: 0.012, bevelSegments: 6, curveSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / (2.3 * r) + 0.5, -pos.getZ(i) / (2.3 * r) + 0.5);
  geo.computeVertexNormals();
  const relief = sealRelief();
  const bump = toTexture(relief, renderer, { srgb: false });
  // färgen: mörkare i fördjupningarna
  const col = canvas(relief.width, relief.height), cg = col.getContext('2d');
  cg.fillStyle = '#9e1a24'; cg.fillRect(0, 0, col.width, col.height);
  cg.globalCompositeOperation = 'multiply'; cg.globalAlpha = 0.55; cg.drawImage(relief, 0, 0);
  const mat = new THREE.MeshPhysicalMaterial({
    map: toTexture(col, renderer), bumpMap: bump, bumpScale: 5, roughness: 0.38,
    clearcoat: 0.55, clearcoatRoughness: 0.3, sheen: 0.3, sheenColor: new THREE.Color(0.9, 0.4, 0.4),
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ------------------------------------------------------------------ brevkniven
// Graverade rankor i silver: ljusa linjer är upphöjda, mörka är fördjupningar (där silvret mörknat).
function filigree(W, H, seed, blade = false) {
  const c = canvas(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = 'rgb(232,232,234)'; g.fillRect(0, 0, W, H);
  g.lineCap = 'round';
  const scroll = (x, y, s, dir) => {
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, a = dir * t * Math.PI * 3.2, rr = s * (1 - t * 0.85);
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
  };
  g.strokeStyle = 'rgb(105,105,110)';
  if (blade) {
    const end = W * 0.5;   // rankor nära parerstången, sedan en tunn mittlinje ut mot spetsen
    g.lineWidth = H * 0.05;
    g.beginPath(); g.moveTo(W * 0.02, H / 2);
    for (let x = W * 0.02; x < end; x += 2) g.lineTo(x, H / 2 + Math.sin(x / W * 40) * H * 0.18);
    g.stroke();
    g.lineWidth = H * 0.035;
    for (let x = W * 0.06; x < end; x += W * 0.05) {
      const up = Math.round(x / (W * 0.05)) % 2 ? 1 : -1;
      scroll(x, H / 2 + up * H * 0.22, H * 0.15, up);
    }
    g.lineWidth = H * 0.03;
    g.beginPath(); g.moveTo(end, H / 2); g.lineTo(W * 0.92, H / 2); g.stroke();
    g.strokeStyle = 'rgb(240,240,240)'; g.lineWidth = H * 0.02;
    g.beginPath(); g.moveTo(end, H / 2 - H * 0.05); g.lineTo(W * 0.9, H / 2 - H * 0.05); g.stroke();
  } else {
    for (let row = 0; row < 3; row++) {
      const y0 = H * (0.18 + row * 0.32);
      g.lineWidth = W * 0.012;
      for (let x = 0; x < W + 40; x += W / 6) scroll(x + (row % 2) * W / 12, y0, W * 0.05, row % 2 ? 1 : -1);
    }
    g.lineWidth = W * 0.008;
    for (let i = 0; i < 160; i++) {   // små punkter, som punsade
      g.beginPath(); g.arc(r() * W, r() * H, W * 0.004, 0, Math.PI * 2); g.stroke();
    }
  }
  return c;
}

function makeKnife(renderer) {
  const knife = new THREE.Group();
  const silver = (tex, rep = [1, 1]) => {
    const map = toTexture(tex, renderer);
    const bump = toTexture(tex, renderer, { srgb: false });
    for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return new THREE.MeshPhysicalMaterial({ color: 0xf2f4f8, metalness: 1, roughness: 0.3, envMapIntensity: 2.4, map, bumpMap: bump, bumpScale: 1.2, clearcoat: 0.5, clearcoatRoughness: 0.12 });
  };
  // bladet: smalt och spetsigt, platt med slipade kanter
  const L = 0.4, W = 0.017;
  const s = new THREE.Shape();
  s.moveTo(0, -W * 0.85);
  s.bezierCurveTo(L * 0.35, -W * 1.08, L * 0.78, -W * 0.75, L, 0);
  s.bezierCurveTo(L * 0.78, W * 0.75, L * 0.35, W * 1.08, 0, W * 0.85);
  s.lineTo(0, -W * 0.85);
  const bg = new THREE.ExtrudeGeometry(s, { depth: 0.0012, bevelEnabled: true, bevelThickness: 0.0011, bevelSize: 0.0045, bevelSegments: 3, curveSegments: 28 });
  bg.translate(0, 0, -0.0006);
  const bp = bg.attributes.position, buv = bg.attributes.uv;
  for (let i = 0; i < bp.count; i++) buv.setXY(i, bp.getX(i) / L, bp.getY(i) / (2.2 * W) + 0.5);
  bg.rotateX(-Math.PI / 2);
  bg.computeVertexNormals();
  const blade = new THREE.Mesh(bg, silver(filigree(1024, 128, 3, true)));
  knife.add(blade);
  // parerstången: en pärlad tvärslå med kulor i ändarna
  const guardMat = silver(filigree(256, 256, 9), [1, 1]);
  const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.05, 6, 16), guardMat);
  bar.rotation.x = Math.PI / 2;
  knife.add(bar);
  for (const z of [-0.031, 0.031]) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 20, 14), guardMat);
    ball.position.z = z;
    knife.add(ball);
  }
  // skaftet: svarvat med vulster och pärlor och en knopp längst ut, täckt av graverade rankor
  const prof = [[0, 0], [0.011, 0], [0.0145, 0.004], [0.0105, 0.009], [0.0085, 0.013], [0.0105, 0.02], [0.0085, 0.027],
    [0.0098, 0.045], [0.0122, 0.075], [0.0124, 0.1], [0.0102, 0.122], [0.0085, 0.13], [0.0118, 0.137], [0.0082, 0.145],
    [0.0108, 0.152], [0.0148, 0.161], [0.014, 0.17], [0.0085, 0.177], [0.004, 0.181], [0, 0.182]].map(([r, y]) => new THREE.Vector2(r, y));
  const hg = new THREE.LatheGeometry(prof, 40);
  hg.rotateZ(Math.PI / 2);           // längs -x, bort från bladet
  const handle = new THREE.Mesh(hg, silver(filigree(512, 512, 17), [3, 1]));
  knife.add(handle);
  knife.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  knife.userData.length = L;
  return knife;
}

// ------------------------------------------------------------------ själva kuvertet
export function createEnvelope({ renderer, scene, book, audio }) {
  book.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(book.root);
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  const w = box.max.x - box.min.x + 0.14, d = box.max.z - box.min.z + 0.2;
  const th = Math.max(0.03, box.max.y - box.min.y + 0.006);   // tätt kring kortet, så att kanten möter pärmen
  const y0 = Math.max(0, box.min.y - 0.004);
  const top = y0 + th;
  const zFar = cz - d / 2, zNear = cz + d / 2;

  const group = new THREE.Group();
  scene.add(group);

  // kuvertet: en låda med mjukt rundade kanter
  const sh = new THREE.Shape(), rr = 0.012, x0 = -w / 2, z0 = -d / 2;
  sh.moveTo(x0 + rr, z0); sh.lineTo(x0 + w - rr, z0); sh.quadraticCurveTo(x0 + w, z0, x0 + w, z0 + rr);
  sh.lineTo(x0 + w, z0 + d - rr); sh.quadraticCurveTo(x0 + w, z0 + d, x0 + w - rr, z0 + d);
  sh.lineTo(x0 + rr, z0 + d); sh.quadraticCurveTo(x0, z0 + d, x0, z0 + d - rr);
  sh.lineTo(x0, z0 + rr); sh.quadraticCurveTo(x0, z0, x0 + rr, z0);
  const bev = 0.005;
  const eg = new THREE.ExtrudeGeometry(sh, { depth: th - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 3, curveSegments: 4 });
  eg.rotateX(Math.PI / 2);          // formen ligger i xz-planet (y i formen = z i världen), tjockleken nedåt
  eg.translate(0, th - bev, 0);
  const ep = eg.attributes.position, euv = eg.attributes.uv;
  for (let i = 0; i < ep.count; i++) euv.setXY(i, (ep.getX(i) + w / 2) / w, 1 - (ep.getZ(i) + d / 2) / d);
  eg.computeVertexNormals();
  const TW = 1024, TH = Math.round(1024 * d / w);
  const grain = toTexture(paperGrain(), renderer, { srgb: false, repeat: 3 });
  const back = toTexture(drawBack(TW, TH), renderer);
  // vitt papper: lite eget ljus så att kuvertet blir vitt och inte grått i snön
  const paper = new THREE.MeshStandardMaterial({ map: back, emissiveMap: back, emissive: 0xffffff, emissiveIntensity: 0.3, bumpMap: grain, bumpScale: 0.5, roughness: 0.93 });
  const side = new THREE.MeshStandardMaterial({ color: 0xf2efe9, emissive: 0xffffff, emissiveIntensity: 0.1, roughness: 0.95 });
  const env = new THREE.Mesh(eg, [paper, side]);
  env.position.set(cx, y0, cz);
  env.castShadow = true;
  env.receiveShadow = true;
  group.add(env);

  // vaxet sitter på flikens spets
  const seal = makeSeal(0.085, renderer);
  seal.position.set(cx, top + 0.0005, zFar + d * 0.5);
  seal.rotation.y = 0.3;
  group.add(seal);

  // snittet längs nedre kanten: en mörk springa och en ljus papperskant som lyfts lite
  const slitMat = new THREE.MeshBasicMaterial({ color: 0x3b342d });
  const slit = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.0065), slitMat);
  slit.rotation.x = -Math.PI / 2;
  const zSlit = zNear - 0.012;        // linjen där kniven skär
  slit.position.set(0, top + 0.0007, zSlit);
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.9 });
  const lip = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.004), lipMat);
  lip.rotation.x = -Math.PI / 2 - 0.3;
  lip.position.set(0, top + 0.0018, zNear - 0.0165);
  slit.visible = lip.visible = false;
  group.add(slit, lip);

  // kuvertet kan vippas kring sin öppna kant (närmast betraktaren) när det dras bort, så att bortre
  // änden lyfts över snödrivorna medan den uppskurna kanten ligger kvar nere vid kortet
  const tiltG = new THREE.Group();
  tiltG.position.set(0, y0, zNear);
  group.add(tiltG);
  for (const o of [env, seal, slit, lip]) tiltG.attach(o);

  // brevkniven: nästan lika lång som kuvertet är brett. Spetsen är instucken snett genom nedre kanten
  // och skaftet sticker ut mot betraktaren nere till vänster
  const knife = makeKnife(renderer);
  const KS = 1.6;
  knife.scale.setScalar(KS);
  group.add(knife);
  // Bladet ligger nästan längs snittet och går ner i springan precis där kniven skär: allt av kniven
  // som är innanför snittlinjen (inne i kuvertet) klipps bort, så det ser ut som att spetsen sitter i springan.
  const tilt = 0.09, yaw = 0.3;
  const qKnife = new THREE.Quaternion(), axis = new THREE.Vector3(), eul = new THREE.Euler(0, yaw, -tilt, 'YZX');
  const S0 = 0.24 * KS;               // där bladet går ner i kuvertet, räknat från parerstången
  const xL = cx - w / 2 + 0.03, xR = cx + w / 2 - 0.03;
  const knifeMats = [];
  knife.traverse(o => { if (o.isMesh) knifeMats.push(o.material); });
  renderer.localClippingEnabled = true;
  const inside = new THREE.Plane(new THREE.Vector3(0, 0, 1), -zSlit);   // behåller det som är framför snittet
  knifeMats.forEach(m => { m.clippingPlanes = [inside]; m.clipShadows = true; });

  const st = {
    ready: false, active: true, cut: xL + 0.1, target: xL + 0.1, dragging: false, auto: false, grabbed: false,
    done: false, t: 0, finishT: null, lift: 0, liftT: 0, sound: null, lastCut: xL, moved: 0,
  };
  book.root.visible = false;

  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -top), hit = new THREE.Vector3();
  const pointX = (ndc, camera) => {
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(plane, hit) ? hit.x : null;
  };

  // när man håller i kniven reser sig skaftet lite, men bladet går ner i kuvertet på samma ställe
  function placeKnife() {
    eul.z = -(tilt + 0.07 * st.lift);
    qKnife.setFromEuler(eul);
    knife.quaternion.copy(qKnife);
    axis.set(1, 0, 0).applyQuaternion(qKnife);
    knife.position.set(st.cut, top, zSlit).addScaledVector(axis, -S0);
  }
  placeKnife();

  function grab() {
    if (st.grabbed) return;
    st.grabbed = true;
    audio.knifeTick?.();
    st.sound = audio.paperCut?.() || null;
  }

  function finish() {
    inside.constant = 1e6;   // kniven dras ut ur springan: planet klipper inget längre (utan att shadern byggs om)
    st.done = true;
    st.finishT = st.t;
    st.sound?.end();
    st.sound = null;
  }

  return {
    get active() { return st.active; },
    get ready() { return st.ready; },
    set ready(v) { st.ready = v; },
    get progress() { return (st.cut - xL) / (xR - xL); },
    frame: () => (st.active ? 1.1 : 1),
    down(ndc, camera) {
      if (!st.ready || st.done) return;
      st.dragging = true; st.moved = 0;
      st.down = performance.now();
      grab();
      const x = pointX(ndc, camera);
      st.grabOffset = x === null ? 0 : st.cut - x;   // kniven följer fingret därifrån man tog tag
    },
    move(ndc, camera) {
      if (!st.dragging || st.done) return;
      const x = pointX(ndc, camera);
      if (x === null) return;
      const tgt = x + st.grabOffset;
      st.moved = Math.max(st.moved, Math.abs(tgt - st.cut));
      st.target = Math.max(st.target, Math.min(xR + 0.02, tgt));
    },
    up() {
      if (!st.dragging) return;
      st.dragging = false;
      // ett kort tryck utan att dra: kniven skär upp kanten av sig själv
      if (st.moved < 0.02 && performance.now() - st.down < 450) st.auto = true;
    },
    autoCut() { if (st.ready && !st.done) { grab(); st.auto = true; } },
    update(dt, onDone) {
      if (!st.active) return;
      dt = Math.min(dt, 0.05);     // ett ryck i bildflödet ska inte hoppa över skärandet
      st.t += dt;
      st.lift += ((st.dragging || st.auto) && !st.done ? 1 - st.lift : -st.lift) * Math.min(1, dt * 10);
      if (!st.done) {
        if (st.auto) st.target = Math.min(xR + 0.02, st.target + dt * (xR - xL) / 1.4);
        const before = st.cut;
        st.cut += (st.target - st.cut) * Math.min(1, dt * 14);
        const v = (st.cut - before) / Math.max(dt, 1e-3) / (xR - xL);
        st.sound?.speed(v);
        if (!st.grabbed) {          // kniven lockar lite innan man tagit i den
          knife.position.y += Math.sin(st.t * 2.4) * 0.0004;
        }
        placeKnife();
        const len = st.cut - xL;
        slit.visible = lip.visible = len > 0.004;
        if (slit.visible) {
          slit.scale.x = lip.scale.x = len;
          slit.position.x = lip.position.x = xL + len / 2;
        }
        if (st.cut >= xR - 0.006) finish();
      } else {
        const k = st.t - st.finishT;
        // kniven glider av kanten och lyfts bort
        const kk = clamp01(k / 0.8);
        st.cut = xR + kk * 0.35;
        placeKnife();
        knife.position.y += kk * kk * 0.25;
        knifeMats.forEach(m => { m.transparent = true; m.opacity = 1 - kk; });
        knife.visible = kk < 1;
        // sedan dras kuvertet bort, och boken glider ut genom den uppskurna kanten och blir kvar
        const s = clamp01((k - 0.7) / 2.1);
        if (s > 0) book.root.visible = true;
        // kuvertet glider längs snön så att den uppskurna kanten följer kortet ut; först när kortet är helt
        // ute lyfts det lite, så att det går fritt från snödrivorna längre bort
        const off = easeInOut(s) * (d + 1.0);
        group.position.z = -off;
        const lift = clamp01(off / (0.6 * d));
        tiltG.rotation.x = 0.3 * lift * lift * (3 - 2 * lift);
        const free = Math.max(0, off - d);
        group.position.y = 0.3 * free * free;
        const fade = clamp01((s - 0.6) / 0.4);
        if (fade > 0) for (const o of [env, seal, slit, lip]) {
          for (const m of [].concat(o.material)) { m.transparent = true; m.opacity = 1 - fade; }
        }
        if (s >= 1) {
          st.active = false;
          scene.remove(group);
          group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach(m => { m.map?.dispose(); m.bumpMap?.dispose(); m.dispose(); }); } });
          onDone?.();
        }
      }
    },
  };
}
