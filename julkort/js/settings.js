// Standardvärden för ljus, skuggor, papper och bakgrund.
// Allt här kan skrivas över i bok.json under "ljus" (editorn kan ladda ner en färdig bok.json).
export const LIGHT_DEFAULTS = {
  exposure: 0.9,
  paper: { color: '#fbfaf6', translucency: 0.6, roughness: 0.9, bump: 0.6, drawingTexture: 1 },   // drawingTexture: papperets mönster på teckningarna
  outline: { color: '#8a8178', strength: 0.5, width: 0.05, softness: 0.2 },   // kantlinje längs ramarnas urklipp
  key: { color: '#fff8ee', intensity: 3.1, azimuth: -39, elevation: 53 },
  shadows: {
    type: 'PCF', strength: 1, softness: 7, bias: -0.0004, normalBias: 0.01,
    resolution: 2048, area: 2.2, floor: 0.28, floorColor: '#3b2a1e', contact: 0.3,
  },
  fill: { color: '#e8eeff', intensity: 0.35, azimuth: 40, elevation: 25 },
  rim: { color: '#fff0e0', intensity: 0.4, azimuth: 121, elevation: 19 },
  back: { color: '#fff2de', intensity: 1.3, azimuth: 172, elevation: 13 },
  ambient: { sky: '#b9d0ee', ground: '#ffffff', intensity: 0.55, environment: 0.22 },
  lightbox: { color: '#ffe2a0', intensity: 0.85 },
  gold: { color: '#d4a845', roughness: 0.28, reflections: 1.2, relief: 1.3, coverRelief: 2.0 },
  camera: { angleOpen: 27, angleClosed: 48, fov: 28, parallax: 1 },
  background: {
    type: 'snow',
    center: '#f6f2ec', edge: '#d8cec1',                       // enfärgad bakgrund
    snowColor: '#e8eef6', snowRoughness: 0.85, snowBump: 1.0,  // snö
    sparkle: 4, sparkleAmount: 0.08, drifts: 1,
    haze: '#dce5f0', fogStart: 1.5, fogEnd: 12,
    snowfall: true, flakeSize: 0.03,
  },
};

export function deepMerge(base, over) {
  const out = Array.isArray(base) ? [...base] : { ...base };
  if (!over || typeof over !== 'object') return out;
  for (const [k, v] of Object.entries(over)) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && typeof base[k] === 'object'
      ? deepMerge(base[k], v) : v;
  }
  return out;
}

export const clone = o => JSON.parse(JSON.stringify(o));
