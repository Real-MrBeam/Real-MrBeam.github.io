// UFO:t på Valdemars uppslag: man trycker på paketet, ett UFO svävar ner, drar upp alla julklappar på
// uppslaget en i taget med en dragstråle från luckan och flyger iväg med dem. Här finns också smällen när
// roboten blir glansig konfetti i guld och silver. Allt räknas i bokens rot (y uppåt, sidorna i xz-planet).
import * as THREE from 'three';
import { buildCutout } from './cutout.js';

const clamp01 = x => Math.min(1, Math.max(0, x));
const smooth = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - Math.pow(1 - clamp01(t), 3);
const easeIn = t => Math.pow(clamp01(t), 3);
const easeInOut = t => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(t));

let glowTex = null;
function glow() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  gr.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}
const glowSprite = color => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glow(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0,
  }));
  s.renderOrder = 4;
  return s;
};

// dragstrålen: en genomskinlig, lysande kon med ringar som vandrar uppåt
export function makeBeam() {
  const geo = new THREE.CylinderGeometry(0.1, 1, 1, 48, 1, true);   // smal vid luckan, bred nere på sidan
  geo.translate(0, -0.5, 0);           // toppen i origo, botten på y = -1
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color(0.3, 0.92, 0.38) } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime, uOpacity; uniform vec3 uColor;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        float facing = abs(dot(normalize(vN), normalize(vV)));
        float rings = 0.55 + 0.45 * sin(vUv.y * 26.0 - uTime * 7.0);
        float a = uOpacity * (0.1 + 0.16 * rings) * (0.3 + 0.7 * facing) * mix(0.6, 1.0, vUv.y);
        gl_FragColor = vec4(uColor, a);         // grönt sken som syns även mot vitt papper
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending, toneMapped: false,
  });
  const cone = new THREE.Mesh(geo, mat);
  cone.renderOrder = 3;
  return cone;
}

// ---------------------------------------------------------------- konfetti
const CONFETTI_COLORS = [0xd9b04a, 0xc9ccd3, 0xe8c25c, 0xb8bcc4];   // guld och silver
// glansig folie i guld och silver: metall och låg roughness, så att bitarna blänker när de vänder sig
export function confettiMaterial(book) {
  return new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, metalness: 0.9, roughness: 0.24,
    envMap: book.envMap || null, envMapIntensity: 1.5 });
}

export function createConfetti(book, center, spawn, floorY, k) {
  const N = 420;
  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = confettiMaterial(book);
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const col = new THREE.Color();
  const P = [];
  for (let i = 0; i < N; i++) {
    col.setHex(CONFETTI_COLORS[i % CONFETTI_COLORS.length]).offsetHSL(0, 0, (Math.random() - 0.5) * 0.08);
    mesh.setColorAt(i, col);
    const pos = spawn();
    const dir = pos.clone().sub(center);
    dir.y = Math.max(0, dir.y);
    dir.normalize().multiplyScalar(0.6).add(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.7, Math.random() - 0.5));
    const speed = 0.55 + Math.random() * 0.95;
    P.push({
      pos, vel: dir.normalize().multiplyScalar(speed),
      w: 0.011 + Math.random() * 0.008, h: 0.016 + Math.random() * 0.012,
      q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3)),
      axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
      spin: 7 + Math.random() * 9, phase: Math.random() * 6.3, landed: false, shrink: 1,
    });
  }
  mesh.instanceColor.needsUpdate = true;
  book.root.add(mesh);
  const m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), dq = new THREE.Quaternion();
  const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  let age = 0, fade = 1;
  const onPage = p => Math.abs(p.x) < 1.0 && Math.abs(p.z) < 0.575;
  return {
    k,
    update(dt, closing) {
      age += dt;
      if (closing) fade -= dt * 2.5;
      if (fade <= 0) return false;
      P.forEach((c, i) => {
        if (!c.landed) {
          c.vel.y -= 1.5 * dt;
          const drag = Math.exp(-1.6 * dt);
          c.vel.x *= drag; c.vel.z *= drag;
          if (c.vel.y < -0.32) c.vel.y += (-0.32 - c.vel.y) * Math.min(1, dt * 6);   // fladdrar ner
          c.pos.addScaledVector(c.vel, dt);
          c.pos.x += Math.sin(age * 5 + c.phase) * 0.05 * dt;
          dq.setFromAxisAngle(c.axis, c.spin * dt);
          c.q.premultiply(dq);
          const floor = onPage(c.pos) ? floorY + 0.0007 + (i % 7) * 0.00012 : floorY - 0.08;
          if (c.pos.y <= floor) {
            c.pos.y = floor;
            c.landed = true;
            c.q.copy(flat).premultiply(dq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6.3));
            if (!onPage(c.pos)) c.shrink = 0.999;   // utanför boken: försvinner
          }
        } else if (c.shrink < 1) {
          c.shrink = Math.max(0, c.shrink - dt * 1.5);
        }
        const s = c.shrink * Math.max(0, fade);
        sc.set(c.w * s, c.h * s, 1);
        m4.compose(c.pos, c.q, sc);
        mesh.setMatrixAt(i, m4);
      });
      mesh.instanceMatrix.needsUpdate = true;
      return true;
    },
    dispose() { book.root.remove(mesh); geo.dispose(); mat.dispose(); mesh.dispose(); },
  };
}

// ---------------------------------------------------------------- UFO:t som stjäl julklapparna
// Det svävar ner, drar upp julklapparna på uppslaget en i taget med en dragstråle och flyger iväg med dem.
export function createUfoShow(book, piece, sfx, loot) {
  const R = book.root;
  const toRoot = (obj, x = 0, y = 0, z = 0) => R.worldToLocal(obj.localToWorld(new THREE.Vector3(x, y, z)));
  const pBase = toRoot(piece.group), pTop = toRoot(piece.group, 0, piece.height);
  const up = pTop.clone().sub(pBase).normalize();
  const floorY = pBase.y;
  const qRoot = new THREE.Quaternion(); R.getWorldQuaternion(qRoot);
  const qFig = new THREE.Quaternion(); piece.group.getWorldQuaternion(qFig);
  const qFace = qRoot.invert().multiply(qFig);
  const spinQ = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);

  // UFO:t: ett utklipp som vänder sig mot kameran som figurerna gör
  const c = buildCutout(piece.ufo.cut, piece.ufo.hojd, book.mats);
  c.group.position.set(-(c.xmin + c.xmax) / 2, -c.top / 2, 0);
  const ufo = new THREE.Group();
  ufo.add(c.group);
  ufo.quaternion.copy(qFace);
  R.add(ufo);
  const uH = c.top;
  // luckan där strålen börjar: "lucka": [u, v] i UFO-bildens koordinater (annars mitt på undersidan)
  const [lu, lv] = piece.ufo.lucka ?? [0.5, 0.2];
  const hl = c.toLocal(lu, lv);
  const hatchLocal = new THREE.Vector3(hl.x + c.group.position.x, hl.y + c.group.position.y, 0.004);
  const hatch = () => hatchLocal.clone().applyQuaternion(ufo.quaternion).add(ufo.position);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(qFace);   // UFO:ts framsida
  const FWD = 0.035;                                               // julklapparna och strålen ligger så långt framför

  // julklapparna ligger i en grupp: UFO:t svävar över gruppens mitt och suger upp dem en i taget
  const items = loot.map(p => ({ p, base: toRoot(p.group) }));
  const mid = items.reduce((a, it) => a.add(it.base), new THREE.Vector3()).multiplyScalar(1 / items.length);
  let spread = 0;
  for (const it of items) spread = Math.max(spread, Math.hypot(it.base.x - mid.x, it.base.z - mid.z) + Math.max(0.06, it.p.height * 0.5));
  const tallest = Math.max(...items.map(it => it.p.height), 0.2);
  const hover = mid.clone().addScaledVector(up, tallest + 0.3 + uH / 2);
  const start = hover.clone().addScaledVector(up, 1.5); start.x -= 0.35;
  const away = hover.clone().addScaledVector(up, 2.2); away.x += 1.4;
  const GAP = 0.5, LIFT = 1.9;
  items.forEach((it, i) => { it.t0 = 0.35 + i * GAP; it.sway = Math.random() * 6.3; });
  const liftEnd = 0.35 + (items.length - 1) * GAP + LIFT;
  const ph = { strale: 1.8, vila: 1.8 + liftEnd + 0.35, ivag: 1.8 + liftEnd + 0.75 };
  const total = ph.ivag + 1.7;
  ufo.position.copy(start);

  const beam = makeBeam();
  beam.visible = false;
  R.add(beam);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: glow(), color: new THREE.Color(0.35, 0.9, 0.4), transparent: true, depthWrite: false,
    blending: THREE.NormalBlending, toneMapped: false, opacity: 0,
  }));
  pool.rotation.x = -Math.PI / 2;
  pool.renderOrder = 3;
  pool.visible = false;
  R.add(pool);

  let t = 0, beamOn = false, awayPlayed = false;
  piece.ufo.stolen = [];

  function cleanup() {
    for (const o of [ufo, beam, pool]) R.remove(o);
    beam.geometry.dispose(); beam.material.dispose(); pool.geometry.dispose(); pool.material.dispose();
  }

  return {
    piece,
    update(dt) {
      t += dt;
      if (t < ph.strale) ufo.position.lerpVectors(start, hover, easeOut(clamp01(t / 1.8)));
      else if (t < ph.ivag) ufo.position.copy(hover);
      else ufo.position.lerpVectors(hover, away, easeIn(clamp01((t - ph.ivag) / 1.7)));
      ufo.position.addScaledVector(up, 0.012 * Math.sin(t * 2.6));
      ufo.quaternion.copy(qFace).multiply(spinQ.setFromAxisAngle(Z, 0.05 * Math.sin(t * 1.9)));

      // en stråle från luckan ner över hela gruppen
      let beamK = 0;
      if (t >= ph.strale && t < ph.vila) {
        const tau = t - ph.strale, len = ph.vila - ph.strale;
        if (!beamOn) { beamOn = true; sfx.beam(len); }
        beamK = tau < 0.3 ? smooth(tau / 0.3) : tau > len - 0.35 ? 1 - smooth((tau - (len - 0.35)) / 0.35) : 1;
        const h = hatch();
        // varje julklapp åker upp för sig: egen start, egen gungning, krymper in i luckan
        for (const it of items) {
          const p = it.p, k = tau - it.t0;
          if (k < 0) continue;
          if (!it.taken) {
            it.taken = true;
            R.attach(p.group);
            it.from = p.group.position.clone();
            it.q = p.group.quaternion.clone();
            p.taken = true;
            piece.ufo.stolen.push(p);
            if (p.sound && p !== piece) { p.prevReady = p.soundReady; p.soundReady = false; }
          }
          const lk = clamp01(k / LIFT), e = smooth(lk);
          // en bit framför UFO:t (mot betraktaren), så att julklappen inte krigar med skeppet i luckan
          const dest = h.clone().addScaledVector(up, -p.height * 0.25 * (1 - lk)).addScaledVector(fwd, FWD);
          p.group.position.lerpVectors(it.from, dest, e);
          p.group.position.x += 0.025 * Math.sin(lk * Math.PI * 2 + it.sway) * (1 - lk);
          p.group.quaternion.copy(it.q).multiply(spinQ.setFromAxisAngle(Y, 0.6 * Math.sin(lk * Math.PI * 3 + it.sway)));
          p.group.scale.setScalar(1 - 0.85 * smooth((lk - 0.55) / 0.45));
          p.group.visible = lk < 1;
        }
      }
      beam.visible = beamK > 0.001;
      if (beam.visible) {
        const top = hatch().addScaledVector(fwd, FWD);     // lika långt fram som julklapparna, så att de åker inuti
        const len = Math.max(0.01, top.y - floorY);
        const rad = Math.max(0.1, spread * 1.1);
        beam.position.copy(top);
        // strålen smalnar av till luckans storlek uppe vid UFO:t
        beam.scale.set(rad, len * Math.min(1, beamK * 1.3), rad);
        beam.material.uniforms.uOpacity.value = beamK;
        beam.material.uniforms.uTime.value = t;
        pool.visible = true;
        pool.position.set(top.x, floorY + 0.002, top.z);
        pool.scale.set(rad * 2.4, rad * 2.4, 1);
        pool.material.opacity = 0.3 * beamK;
      } else pool.visible = false;
      if (t >= ph.ivag && !awayPlayed) { awayPlayed = true; sfx.away(); }
      if (t >= total) { cleanup(); return false; }
      return true;
    },
    abort() { sfx.stop(); cleanup(); },
  };
}

// ---------------------------------------------------------------- en figur som smäller och blir konfetti
// (roboten när den har puttrat och tutat klart). Blixten tonar ut av sig själv; konfettin tar boken hand om.
export function burst(book, piece) {
  const R = book.root;
  const toRoot = (x = 0, y = 0, z = 0) => R.worldToLocal(piece.group.localToWorld(new THREE.Vector3(x, y, z)));
  const H = piece.height, mid = toRoot(0, H * 0.5), floorY = toRoot().y;
  const spawn = () => toRoot(piece.xmin * 0.85 + Math.random() * (piece.xmax - piece.xmin) * 0.85,
    H * (0.12 + Math.random() * 0.82), (Math.random() - 0.5) * 0.02);
  const confetti = createConfetti(book, mid, spawn, floorY, piece.k);
  const flash = glowSprite(new THREE.Color(1, 0.92, 0.6));
  flash.position.copy(mid);
  flash.visible = true;
  R.add(flash);
  let t = 0;
  return {
    confetti,
    update(dt) {
      t += dt;
      const k = t / 0.6;
      if (k >= 1) { R.remove(flash); return false; }
      const s = H * (0.3 + 1.5 * easeOut(Math.min(1, k * 2)));
      flash.scale.set(s, s, 1);
      flash.material.opacity = 1 - smooth(k);
      return true;
    },
  };
}
