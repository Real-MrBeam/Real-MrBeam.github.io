// Ett utklipp: en tunn papperbit med saxklippt kant och en vikflik.
// Används för barnens teckningar, de vita papperskullarna och hälsningsskylten.
import * as THREE from 'three';

export const PAPER_T = 0.0012;       // papperets tjocklek (tunt som ramarna)
const TAB_DEPTH = 0.016;             // vikflikens längd på sidan

const cache = new Map();

export async function loadCutout(name, texLoader, renderer) {
  if (cache.has(name)) return cache.get(name);
  const p = (async () => {
    const [data, tex] = await Promise.all([
      fetch(`utklipp/${name}.json`).then(r => {
        if (!r.ok) throw new Error(`Hittar inte utklipp/${name}.json`);
        return r.json();
      }),
      texLoader.loadAsync(`utklipp/${name}.jpg`),
    ]);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    // en egen utklippt del som snurrar (<bild>.snurra.png från klipp.py)
    let spinTex = null;
    if (data.snurra?.bild) {
      spinTex = await texLoader.loadAsync(`utklipp/${data.snurra.bild}`).catch(() => null);
      if (spinTex) { spinTex.colorSpace = THREE.SRGBColorSpace; spinTex.anisotropy = tex.anisotropy; }
      else console.warn(`Hittar inte utklipp/${data.snurra.bild}`);
    }
    return { data, tex, spinTex };
  })();
  cache.set(name, p);
  return p;
}

// Delade shader-uniforms så att editorn kan ändra alla material samtidigt
export const SHARED = {
  uTranslucency: { value: 0.6 },                   // hur mycket ljus som lyser igenom papperet
  uGoldColor: { value: new THREE.Color('#d4a845') },
  uGoldRough: { value: 0.28 },
  uReliefScale: { value: 1.0 },                   // hur djup guldets relief är
  uOutlineColor: { value: new THREE.Color('#8a8178') },   // kantlinje längs urklippen
  uOutlineStrength: { value: 0.5 },
  uOutlineWidth: { value: 0.05 },                 // 0..1 av största bredden
  uOutlineSoft: { value: 0.2 },
  uEnvPaperScale: { value: 0.2 },                  // miljöljus på papper / miljöljus på guld
  uGrainFreq: { value: 1 / 0.32 },                // papperskornet: antal rutor per världsenhet (samma på alla utklipp)
  uDrawGrain: { value: 1.0 },                     // papperets mönster på teckningarna (1 = som ramarna)
  uPaperColor: { value: new THREE.Color('#fbfaf6') },
  goldEnv: 1.0,
};

// Varje papperbit får en egen förskjutning av kornet, som om de klippts ur olika ark.
let grainCount = 0;
const nextGrainOffset = () => { grainCount++; return new THREE.Vector2((grainCount * 0.618034) % 1, (grainCount * 0.754877) % 1); };

// Papperskornet läggs i världskoordinater (planets x, y) i stället för bildens uv, så att ramar,
// teckningar och vita papperbitar får exakt samma korn och fibrer oavsett storlek och form.
function worldGrain(sh, ofs) {
  sh.uniforms.uGrainFreq = SHARED.uGrainFreq;
  sh.uniforms.uGrainOfs = { value: ofs };
  sh.vertexShader = 'uniform float uGrainFreq;\nuniform vec2 uGrainOfs;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
    #ifdef USE_BUMPMAP
    vBumpMapUv = position.xy * uGrainFreq + uGrainOfs;
    #endif`);
}

const translucencyGLSL = (factor = '1.0') => `
  #if NUM_DIR_LIGHTS > 0
  for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
    float tBack = saturate( dot( -normal, directionalLights[ i ].direction ) );
    reflectedLight.directDiffuse += tBack * directionalLights[ i ].color * diffuseColor.rgb * RECIPROCAL_PI * uTranslucency * ${factor};
  }
  #endif`;

// Låter ljus bakifrån skina igenom papperet (diffus transmission), som i en ljuslåda.
export function addTranslucency(mat, { grainInWorld = false } = {}) {
  const ofs = grainInWorld ? nextGrainOffset() : null;
  mat.onBeforeCompile = (sh) => {
    if (ofs) worldGrain(sh, ofs);
    sh.uniforms.uTranslucency = SHARED.uTranslucency;
    sh.fragmentShader = 'uniform float uTranslucency;\n' + sh.fragmentShader.replace(
      '#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + translucencyGLSL());
  };
  mat.customProgramCacheKey = () => (ofs ? 'translucent-wg' : 'translucent');
  return mat;
}

// Material för barnens teckningar: samma papperskorn som ramarna, och kornet syns även i färgen.
// Pennans pigment släpper lite på fibrernas toppar (papperets "tand"), så att det ser ut som
// att teckningen är ritad direkt på kortets papper. tooth = false för tryckt text (hälsningen).
// gold = { mask, relief } (texturer från drawingGold) gör de gula partierna till bladguld.
export function makeDrawingMaterial(tex, grain, { tooth = true, gold = null, envMap = null } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, bumpMap: grain, bumpScale: 0.6 });
  if (gold) { m.envMap = envMap; m.envMapIntensity = SHARED.goldEnv; }
  const ofs = nextGrainOffset();
  m.onBeforeCompile = (sh) => {
    worldGrain(sh, ofs);
    Object.assign(sh.uniforms, { uTranslucency: SHARED.uTranslucency, uDrawGrain: SHARED.uDrawGrain, uPaperColor: SHARED.uPaperColor });
    let head = '';
    if (gold) {
      Object.assign(sh.uniforms, {
        uGoldMask: { value: gold.mask }, uReliefMap: { value: gold.relief }, uGoldColor: SHARED.uGoldColor,
        uGoldRough: SHARED.uGoldRough, uReliefScale: SHARED.uReliefScale, uEnvPaperScale: SHARED.uEnvPaperScale });
      head = 'uniform sampler2D uGoldMask;\nuniform sampler2D uReliefMap;\nuniform vec3 uGoldColor;\nuniform float uGoldRough;\nuniform float uReliefScale;\nuniform float uEnvPaperScale;\n';
    }
    sh.fragmentShader = 'uniform float uTranslucency;\nuniform float uDrawGrain;\nuniform vec3 uPaperColor;\n' + head + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef USE_BUMPMAP
        {
          float gr = texture2D( bumpMap, vBumpMapUv ).r - 0.5;
          ${tooth ? `const vec3 LUM = vec3( 0.2126, 0.7152, 0.0722 );
          float ink = clamp( 1.0 - dot( diffuseColor.rgb, LUM ) / max( dot( uPaperColor, LUM ), 1e-3 ), 0.0, 1.0 );
          diffuseColor.rgb = mix( diffuseColor.rgb, uPaperColor, smoothstep( 0.035, 0.14, gr ) * ink * 0.35 * min( uDrawGrain, 1.6 ) );` : ''}
          diffuseColor.rgb *= 1.0 + gr * 0.8 * uDrawGrain;
        }
        #endif
        float gold = 0.0;
        ${gold ? `{
          // bladguld där teckningen är gul; tuschets ljushet ger lite liv i guldet
          gold = texture2D( uGoldMask, vMapUv ).r;
          vec3 tc = texture2D( map, vMapUv ).rgb;
          float v = max( tc.r, max( tc.g, tc.b ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, uGoldColor * ( 0.8 + 0.25 * v ), gold );
        }` : ''}`);
    if (gold) {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( roughness, uGoldRough, gold );')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          ${GOLD_NORMAL_GLSL}`)
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gold;')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          ${GOLD_ENV_GLSL}
          ${translucencyGLSL('( 1.0 - gold )')}`);
    } else {
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + translucencyGLSL());
    }
  };
  m.customProgramCacheKey = () => (gold ? 'drawing-gold' : tooth ? 'drawing' : 'drawing-print');
  return m;
}

// Guldets relief: normalkartan läggs på med en egen tangentrymd från derivator
// (som three.js perturbNormal2Arb) och blandas in där det är guld.
const GOLD_NORMAL_GLSL = `
  if ( gold > 0.001 ) {
    vec3 rN = texture2D( uReliefMap, vMapUv ).xyz * 2.0 - 1.0;
    rN.xy *= uReliefScale;
    vec3 q0 = dFdx( - vViewPosition ), q1 = dFdy( - vViewPosition );
    vec2 st0 = dFdx( vMapUv ), st1 = dFdy( vMapUv );
    vec3 N0 = normal;
    vec3 q1perp = cross( q1, N0 ), q0perp = cross( N0, q0 );
    vec3 Tg = q1perp * st0.x + q0perp * st1.x;
    vec3 Bg = q1perp * st0.y + q0perp * st1.y;
    float det = max( dot( Tg, Tg ), dot( Bg, Bg ) );
    float sc = ( det == 0.0 ) ? 0.0 : faceDirection * inversesqrt( det );
    vec3 pert = normalize( Tg * ( rN.x * sc ) + Bg * ( rN.y * sc ) + N0 * rN.z );
    normal = normalize( mix( normal, pert, gold ) );
  }`;
const GOLD_ENV_GLSL = `
  {
    float envScale = mix( uEnvPaperScale, 1.0, gold );
    reflectedLight.indirectDiffuse *= envScale;
    reflectedLight.indirectSpecular *= envScale;
  }`;

// Material för de utklippta ramarna: blått i texturen blir guld (metall, låg roughness),
// resten är papper i papperets färg. Guldet får starkare reflektioner än papperet.
export function makeFrameMaterial(tex, reliefTex, grain, envMap) {
  const m = new THREE.MeshStandardMaterial({
    map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, metalness: 0,
    bumpMap: grain, bumpScale: 0.5, envMap, envMapIntensity: SHARED.goldEnv });
  const ofs = nextGrainOffset();
  m.onBeforeCompile = (sh) => {
    worldGrain(sh, ofs);
    Object.assign(sh.uniforms, {
      uTranslucency: SHARED.uTranslucency, uGoldColor: SHARED.uGoldColor, uGoldRough: SHARED.uGoldRough,
      uEnvPaperScale: SHARED.uEnvPaperScale, uReliefScale: SHARED.uReliefScale, uReliefMap: { value: reliefTex },
      uOutlineColor: SHARED.uOutlineColor, uOutlineStrength: SHARED.uOutlineStrength,
      uOutlineWidth: SHARED.uOutlineWidth, uOutlineSoft: SHARED.uOutlineSoft });
    sh.fragmentShader = 'uniform float uTranslucency;\nuniform vec3 uGoldColor;\nuniform float uGoldRough;\nuniform float uEnvPaperScale;\nuniform float uReliefScale;\nuniform sampler2D uReliefMap;\n'
      + 'uniform vec3 uOutlineColor;\nuniform float uOutlineStrength;\nuniform float uOutlineWidth;\nuniform float uOutlineSoft;\n'
      + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          float gold = 0.0;
          #ifdef USE_MAP
          {
            // texturen är förmultiplicerad med alfa och lagrad okodad: dela med alfa först och
            // avkoda sRGB sedan, så att halvtäckta pixlar inte blir mörkare (ränder i skarvar)
            vec4 tx = texture2D( map, vMapUv );
            vec3 enc = clamp( tx.rgb / max( tx.a, 1e-3 ), 0.0, 1.0 );
            float shade = pow( enc.b, 2.2 );
            gold = clamp( 1.0 - enc.r / max( enc.b, 1e-3 ), 0.0, 1.0 );
            diffuseColor.rgb = mix( diffuse * shade, uGoldColor * shade, gold );
            // kantlinje: avståndet till klippkanten ligger i G
            float eDist = enc.g;
            float edge = 1.0 - smoothstep( uOutlineWidth, uOutlineWidth + uOutlineSoft + 1e-4, eDist );
            diffuseColor.rgb = mix( diffuseColor.rgb, uOutlineColor, edge * uOutlineStrength * ( 1.0 - gold ) );
          }
          #endif`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( roughness, uGoldRough, gold );')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          #ifdef USE_MAP
          ${GOLD_NORMAL_GLSL}
          #endif`)
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gold;')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          ${GOLD_ENV_GLSL}
          ${translucencyGLSL('( 1.0 - gold )')}`);
  };
  m.customProgramCacheKey = () => 'paper-frame';
  return m;
}

// Gömda ramar i editorn: ett blått, genomskinligt spöke med ramens form, så att man kan
// klicka på det och visa ramen igen.
export function makeGhostMaterial(tex) {
  const m = new THREE.MeshBasicMaterial({ map: tex, color: 0x5d8fd6, transparent: true, opacity: 0.3,
    depthWrite: false, side: THREE.DoubleSide, alphaTest: 0.01 });
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a *= step( 0.5, texture2D( map, vMapUv ).a );');
  };
  m.customProgramCacheKey = () => 'layer-ghost';
  return m;
}

// Bygger en grupp där origo ligger mitt på vikkanten (nederkanten).
// Lokalt: x åt höger i teckningen, y uppåt, framsidan pekar mot +z.
export function buildCutout(cut, height, materials) {
  const { data, tex } = cut;
  const S = height;
  const aspect = data.aspect;
  const uc = (data.base[0] + data.base[1]) / 2;
  const pts = data.outline.map(([u, v]) => new THREE.Vector2((u - uc) * aspect * S, (v - data.baseV) * S));

  // se till att konturen går moturs
  if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();

  const shape = new THREE.Shape(pts);
  const geo = new THREE.ShapeGeometry(shape);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / (aspect * S) + uc, pos.getY(i) / S + data.baseV);
  }
  uv.needsUpdate = true;

  const group = new THREE.Group();
  const frontMat = tex
    ? makeDrawingMaterial(tex, materials.grain, { tooth: cut.tooth !== false && !data.foto, gold: cut.gold, envMap: materials.envMap })
    : materials.paperFront;
  if (tex) { frontMat.userData.whiteRef = cut.whiteRef; materials.cutoutFronts.push(frontMat); }
  if (cut.gold) materials.frameMats.push(frontMat);   // guldets reflektioner följer editorns guldinställning
  const front = new THREE.Mesh(geo, frontMat);
  front.position.z = PAPER_T / 2;
  const back = new THREE.Mesh(geo, materials.paperBack);
  back.position.z = -PAPER_T / 2;

  // kanten: fyrkanter längs konturen
  const n = pts.length;
  const ep = new Float32Array(n * 6 * 3), en = new Float32Array(n * 6 * 3);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
    const nx = dy / L, ny = -dx / L;     // utåt för moturs kontur
    const zf = PAPER_T / 2, zb = -PAPER_T / 2;
    const quad = [[a.x, a.y, zf], [b.x, b.y, zb], [b.x, b.y, zf], [a.x, a.y, zf], [a.x, a.y, zb], [b.x, b.y, zb]];
    for (const q of quad) {
      ep.set(q, k * 3); en.set([nx, ny, 0], k * 3); k++;
    }
  }
  const eg = new THREE.BufferGeometry();
  eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  eg.setAttribute('normal', new THREE.BufferAttribute(en, 3));
  const edge = new THREE.Mesh(eg, materials.paperEdge);

  for (const m of [front, back, edge]) { m.castShadow = true; m.receiveShadow = true; group.add(m); }

  let xmin = Infinity, xmax = -Infinity, ymax = 0;
  for (const p of pts) { xmin = Math.min(xmin, p.x); xmax = Math.max(xmax, p.x); ymax = Math.max(ymax, p.y); }
  const baseW = (data.base[1] - data.base[0]) * aspect * S;
  const toLocal = (u, v) => new THREE.Vector2((u - uc) * aspect * S, (v - data.baseV) * S);
  const fromLocal = (x, y) => [x / (aspect * S) + uc, y / S + data.baseV];
  return { group, xmin, xmax, top: ymax, baseW, pts, toLocal, fromLocal, S, front };
}

// ------------------------------------------------------------------ julkulor
// Blanka 3D-kulor där barnet har ritat kulor i granen (positionerna hittas av klipp.py).
// Varje kula hänger i en liten guldhätta och kan svänga när granen skakas.
const BALL_GEO = new THREE.SphereGeometry(1, 28, 18);
const CAP_GEO = new THREE.CylinderGeometry(0.3, 0.34, 0.3, 16);
export function addBaubles(c, kulor) {
  const g = new THREE.Group();
  g.position.z = PAPER_T / 2;
  const capMat = new THREE.MeshStandardMaterial({ color: 0xd4a845, metalness: 1, roughness: 0.3 });
  const radii = kulor.map(k => k.r * c.S).sort((a, b) => a - b);
  const med = radii[radii.length >> 1];
  const hangers = [];
  kulor.forEach((k, i) => {
    const p = c.toLocal(k.u, k.v);
    const r = THREE.MathUtils.lerp(k.r * c.S, med, 0.35) * 0.95;
    const col = new THREE.Color(k.farg), hsl = {};
    col.getHSL(hsl);
    // tuschens laxrosa blir en djupare röd julkula (annars ser de ut som små apelsiner)
    let hue = hsl.h > 0.5 ? hsl.h - 1 : hsl.h;
    hue = THREE.MathUtils.lerp(hue, -0.015, 0.6);
    col.setHSL(hue < 0 ? hue + 1 : hue, Math.max(0.75, hsl.s), 0.4);
    const mat = new THREE.MeshPhysicalMaterial({ color: col, metalness: 0.25, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
    const ball = new THREE.Mesh(BALL_GEO, mat);
    ball.scale.setScalar(r);
    ball.position.y = -r;
    const cap = new THREE.Mesh(CAP_GEO, capMat);
    cap.scale.setScalar(r);
    cap.position.y = -0.05 * r;
    // upphängningen sitter i kulans topp, så att kulan svänger som en pendel
    const hang = new THREE.Group();
    hang.position.set(p.x, p.y + r, r * 0.8);
    hang.add(ball, cap);
    hang.userData.phase = i * 1.7;
    for (const m of [ball, cap]) { m.castShadow = true; m.receiveShadow = true; }
    g.add(hang);
    hangers.push(hang);
  });
  c.group.add(g);
  return { group: g, hangers };
}

// ------------------------------------------------------------------ ljudikon
// En liten högtalare som tonas in ovanför figuren när uppslaget är öppet: där finns ett ljud.
let iconTex = null;
// Ikonerna är lika stora på skärmen oavsett hur långt bort figuren står (sizeAttenuation av); storleken och
// höjden över figuren sätts varje bild i Book.update. En ring bakom pulserar ut när uppslaget öppnas.
let ringTex = null;
export function makeSoundIcon(c, iconCanvas) {
  iconTex ??= new THREE.CanvasTexture(iconCanvas);
  iconTex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: iconTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false,
    sizeAttenuation: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.05, 0.05, 1);
  sp.position.set((c.xmin + c.xmax) / 2, c.top + 0.05, 0.012);
  sp.userData.top = c.top;
  sp.renderOrder = 4;
  c.group.add(sp);
  if (!ringTex) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    g.strokeStyle = '#d4a845'; g.lineWidth = 7; g.shadowColor = 'rgba(255,220,140,0.9)'; g.shadowBlur = 10;
    g.beginPath(); g.arc(64, 62, 44, 0, Math.PI * 2); g.stroke();
    ringTex = new THREE.CanvasTexture(cv);
    ringTex.colorSpace = THREE.SRGBColorSpace;
  }
  const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, opacity: 0, depthWrite: false,
    toneMapped: false, sizeAttenuation: false }));
  ring.renderOrder = 3;
  ring.visible = false;
  sp.add(ring);                         // följer ikonen; skalan räknas om i Book.update
  sp.userData.ring = ring;
  return sp;
}

// Vikfliken som limmas på sidan, framför vikkanten
export function buildTab(width, material) {
  const g = new THREE.PlaneGeometry(width, TAB_DEPTH);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, TAB_DEPTH / 2);
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------------ genererade former
// Skylt: rak nederkant (vikkanten), rundade övre hörn, lite ojämnt klippt.
export function panelData(r, aspect, radius = 0.09) {
  const pts = [];
  const W = aspect, H = 1, R = radius;
  const jit = () => (r() - 0.5) * 0.006;
  pts.push([0, 0], [W, 0]);
  for (let y = 0.1; y < H - R; y += 0.1) pts.push([W + jit(), y]);
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; pts.push([W - R + Math.cos(a) * R, H - R + Math.sin(a) * R]); }
  for (let x = W - R - 0.1; x > R; x -= 0.1) pts.push([x, H + jit()]);
  for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 + (i / 8) * Math.PI / 2; pts.push([R + Math.cos(a) * R, H - R + Math.sin(a) * R]); }
  for (let y = H - R - 0.1; y > 0.05; y -= 0.1) pts.push([jit(), y]);
  return { aspect, outline: pts.map(([x, y]) => [x / W, y]), base: [0.02, 0.98], baseV: 0 };
}
