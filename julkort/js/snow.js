// Ett snöfält som boken ligger på: mjuka drivor, fin snöstruktur och små glittrande kristaller.
import * as THREE from 'three';
import { rng } from './textures.js';

// --- brus
function valueNoise2D(seed, period = 0) {
  const r = rng(seed);
  const N = 256, perm = new Uint8Array(N * 2), vals = new Float32Array(N);
  for (let i = 0; i < N; i++) { perm[i] = i; vals[i] = r(); }
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < N; i++) perm[N + i] = perm[i];
  const wrap = v => (period ? ((v % period) + period) % period : v) & 255;
  const at = (x, y) => vals[perm[wrap(x) + perm[wrap(y)]]];
  const fade = t => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = fade(x - xi), fy = fade(y - yi);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  };
}

// Sömlös normalkarta för snöns kornighet
function snowNormalCanvas(size = 512) {
  const n1 = valueNoise2D(3, 16), n2 = valueNoise2D(5, 48), n3 = valueNoise2D(9, 128);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    h[y * size + x] = n1(u * 16, v * 16) * 0.55 + n2(u * 48, v * 48) * 0.3 + n3(u * 128, v * 128) * 0.15;
  }
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size);
  const k = 5.0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const hx = h[y * size + ((x + 1) % size)] - h[y * size + ((x - 1 + size) % size)];
    const hy = h[((y + 1) % size) * size + x] - h[((y - 1 + size) % size) * size + x];
    let nx = -hx * k, ny = hy * k, nz = 1;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * size + x) * 4;
    img.data[i] = (nx * 0.5 + 0.5) * 255;
    img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
    img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function createSnow(renderer) {
  // --- terräng: platt där boken ligger, mjuka drivor runt om
  const SIZE = 22, SEG = 330;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const big = valueNoise2D(21), mid = valueNoise2D(33), small = valueNoise2D(47);
  const pos = geo.attributes.position;
  const bx = 1.12, bz = 0.68;     // bokens fotavtryck (öppen)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const dx = Math.max(0, Math.abs(x) - bx), dz = Math.max(0, Math.abs(z) - bz);
    const d = Math.hypot(dx, dz);                       // avstånd utanför boken
    const drift = (big(x * 0.3 + 10, z * 0.3 + 3) - 0.5) * 0.7 + (mid(x * 0.9, z * 0.9) - 0.5) * 0.16
      + (small(x * 3.1, z * 3.1) - 0.5) * 0.035 + (small(x * 9.0 + 40, z * 9.0) - 0.5) * 0.01;
    const m = THREE.MathUtils.smoothstep(d, 0.02, 0.7);
    // lite uppskjuten snö runt kanten, men inget under själva boken
    const rim = Math.exp(-(((d - 0.09) / 0.06) ** 2)) * 0.025 * THREE.MathUtils.smoothstep(d, 0.0, 0.05);
    pos.setY(i, -0.004 + drift * m + rim + m * 0.04);
  }
  geo.computeVertexNormals();

  const normalTex = new THREE.CanvasTexture(snowNormalCanvas());
  normalTex.wrapS = normalTex.wrapT = THREE.RepeatWrapping;
  normalTex.repeat.set(SIZE / 0.7, SIZE / 0.7);
  normalTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const uniforms = {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSparkle: { value: 2.5 },
    uSparkleAmount: { value: 0.06 },
  };
  const mat = new THREE.MeshStandardMaterial({
    color: 0xf6f8fb, roughness: 0.8, metalness: 0, normalMap: normalTex, normalScale: new THREE.Vector2(0.6, 0.6) });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'varying vec3 vSnowW;\n' + sh.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n  vSnowW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = `varying vec3 vSnowW;
      uniform vec3 uSunDir; uniform float uSparkle; uniform float uSparkleAmount;
      float snowHash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
      ` + sh.fragmentShader.replace('#include <opaque_fragment>', `
      {
        // glittrande iskristaller: varje liten cell har en slumpvis lutad spegel
        vec2 cp = vSnowW.xz * 95.0;
        vec2 cell = floor( cp );
        float h = snowHash( cell );
        if ( h < uSparkleAmount ) {
          vec3 rn = normalize( vec3( snowHash( cell + 1.7 ) - 0.5, 0.45, snowHash( cell + 3.1 ) - 0.5 ) );
          vec3 V = normalize( cameraPosition - vSnowW );
          float g = pow( max( dot( reflect( -V, rn ), normalize( uSunDir ) ), 0.0 ), 60.0 );
          float dotMask = smoothstep( 0.42, 0.0, length( fract( cp ) - 0.5 ) );
          float lit = clamp( dot( reflectedLight.directDiffuse, vec3( 0.3333 ) ) * 3.0, 0.0, 1.0 );
          float fadeDist = smoothstep( 10.0, 2.5, distance( cameraPosition, vSnowW ) );
          outgoingLight += vec3( 1.0, 0.98, 0.95 ) * g * dotMask * lit * fadeDist * uSparkle;
        }
      }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'snow';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return { mesh, material: mat, uniforms };
}
