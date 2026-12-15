// Sesajen Gelas — 15 micro-scenes. SHOTS/TOTAL patched from VO timing (work/gen_timing.py).
import { camFromKeys, idle, blinkAt, q, M, ramp, lerp } from './motion.js';

export const FPS = 30;
// __TIMING_START__
export const TOTAL = 2327;
export const SHOTS = [
  { id: 's01', a: 0, b: 217, light: 'flashback' },
  { id: 's02', a: 218, b: 361, light: 'night' },
  { id: 's03', a: 362, b: 557, light: 'night' },
  { id: 's04', a: 558, b: 625, light: 'night' },
  { id: 's05', a: 626, b: 802, light: 'night' },
  { id: 's06', a: 803, b: 1061, light: 'night' },
  { id: 's07', a: 1062, b: 1211, light: 'night' },
  { id: 's08', a: 1212, b: 1438, light: 'night' },
  { id: 's09', a: 1439, b: 1567, light: 'night' },
  { id: 's10', a: 1568, b: 1653, light: 'night' },
  { id: 's11', a: 1654, b: 1908, light: 'night' },
  { id: 's12', a: 1909, b: 2004, light: 'night' },
  { id: 's13', a: 2005, b: 2096, light: 'night' },
  { id: 's14', a: 2097, b: 2239, light: 'night' },
  { id: 's15', a: 2240, b: 2326, light: 'night' },
];
// __TIMING_END__
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS.at(-1);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const prog = (f, S) => clamp((f - S.a) / Math.max(1, S.b - S.a));

// Night market, warm angkringan lamps; faces stay warm, blue only in the sky top.
export const LIGHTS = {
  night: { az: 35, el: 18, sky: '#c98d5f', ground: '#4a3a30', hemi: 1.08, sun: '#ffb76d', sunI: 1.35,
    fog: '#3d3342', fogNear: 24, fogFar: 100, skyTop: '#141c33', skyHor: '#5c4250', sunDisc: '#ffb86b', sunSize: 0,
    sat: 1.1, gain: '#ffe9c9', lift: '#0a0605', vig: 0.17, shadowExt: 24 },
  flashback: { az: 35, el: 18, sky: '#c49a72', ground: '#5a4638', hemi: 1.55, sun: '#ffc98f', sunI: 1.5,
    fog: '#4d4049', fogNear: 24, fogFar: 100, skyTop: '#2a3350', skyHor: '#8a6a58', sunDisc: '#e8c49a', sunSize: 0,
    sat: 0.82, gain: '#ffe9c9', lift: '#201812', vig: 0.12, shadowExt: 24 },
};
export const lightFor = (S) => ({ ...LIGHTS[S.light] });

// [posA, lookA, fovA, posB, lookB, fovB] — gentle glide inside each scene, hard cut between scenes.
const CAMS = {
  s01: [[1.95, 2.05, 7.6], [1.8, 1.5, 0.9], 43, [1.88, 2.1, 7.85], [1.8, 1.48, 0.9], 44],
  s02: [[1.65, 2.15, 7.4], [1.65, 1.9, 1.35], 40, [1.6, 2.18, 7.15], [1.65, 1.92, 1.35], 39],
  s03: [[-0.78, 2.65, 9.7], [-1.42, 1.45, 1.0], 46, [-0.86, 2.7, 9.4], [-1.46, 1.43, 1.0], 45],
  s04: [[-1.65, 2.25, 6.35], [-1.65, 2.05, 1.05], 42, [-1.6, 2.22, 6.1], [-1.65, 2.04, 1.05], 41],
  s05: [[-1.7, 2.15, 8.65], [-1.8, 1.55, 1.5], 44, [-1.62, 2.2, 8.4], [-1.8, 1.53, 1.5], 43],
  s06: [[0.05, 2.2, 12.35], [0, 1.52, 1.2], 52, [0, 2.24, 12.12], [0, 1.51, 1.2], 51],
  s07: [[-1.55, 2.25, 8.3], [-1.55, 1.95, 1.2], 43, [-1.6, 2.28, 8.05], [-1.55, 1.95, 1.2], 42],
  s08: [[-0.55, 2.1, 8.5], [-1.55, 1.55, 1.1], 46, [-0.7, 2.15, 8.25], [-1.6, 1.53, 1.1], 45],
  s09: [[-1.55, 1.85, 6.3], [-1.72, 1.18, 2.1], 44, [-1.53, 1.88, 6.1], [-1.72, 1.2, 2.1], 43],
  s10: [[-1.15, 2.1, 8.0], [-1.7, 1.58, 1.2], 44, [-1.28, 2.16, 7.75], [-1.72, 1.56, 1.2], 43],
  s11: [[1.68, 2.2, 8.1], [1.68, 1.85, 1.3], 42, [1.64, 2.24, 7.85], [1.68, 1.85, 1.3], 41],
  s12: [[1.62, 2.5, 9.35], [1.62, 1.5, 1.4], 44, [1.6, 2.55, 9.1], [1.62, 1.48, 1.4], 43],
  s13: [[1.65, 2.34, 5.45], [1.65, 1.94, 1.0], 40, [1.67, 2.32, 5.3], [1.65, 1.93, 1.0], 39],
  s14: [[1.72, 2.1, 8.6], [1.68, 1.5, 1.6], 45, [1.62, 2.16, 8.35], [1.68, 1.48, 1.6], 44],
  s15: [[0, 2.06, 11.55], [0, 1.36, 0.7], 52, [0.06, 2.04, 11.35], [0, 1.35, 0.7], 51],
};
export const camAt = (f) => {
  const S = shotAt(f), c = CAMS[S.id];
  const keys = [
    { f: S.a, pos: c[0], look: c[1], fov: c[2] },
    { f: S.b, pos: c[3], look: c[4], fov: c[5] },
  ];
  const cam = camFromKeys(keys, f, { creep: 0.0012, kicks: [] });
  cam.shadowAt = cam.look;
  return cam;
};
export const dofAt = () => ({ focus: 14, cinf: 0, near: 1 });

export const worldAt = (f) => {
  const S = shotAt(f), p = prog(f, S);
  return {
    id: S.id, f, p,
    pan: S.id === 's01',
    soggy: S.id === 's01',
    basket: S.id === 's03',
    basketK: M.smooth(clamp(p * 1.7)),
    plate3: ['s04', 's10', 's15'].includes(S.id),
    mountain: S.id === 's08',
    tea2: ['s05', 's06', 's09', 's15'].includes(S.id),
    teaK: S.id === 's05' ? M.smooth(clamp(p * 1.6)) : 1,
    ghost: S.id === 's06',
    label: S.id === 's07',
    check: S.id === 's09',
    dirty10: ['s12', 's14', 's15'].includes(S.id),
    crumb: ['s13', 's15'].includes(S.id),
    fly: S.id === 's13',
    sariSnacks: ['s04', 's10', 's15'].includes(S.id) ? 0 : S.id === 's08' ? 7 : ['s01', 's02', 's03'].includes(S.id) ? 7 : 3,
    jokoSnacks: S.id === 's01' ? 7 : ['s12', 's13', 's14', 's15'].includes(S.id) ? 0 : 5,
  };
};

const R = (T, who, o, pos, extra = {}) => ({ key: `${who}:${JSON.stringify(o)}`, draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });
const qpos = (x) => q(x, 3);
const breathe = (f, seed) => { const i = idle(f, seed); const st = (x, s) => Math.round(x / s) * s;
  return { tilt: st(i.tilt, 0.2), headTilt: st(i.headTilt, 0.2), bob: st(0.016 * Math.sin((f + seed * 11) * 0.11), 0.004) }; }; // quantized: card redraw only on visible pose change

export const actorsAt = (f, T) => {
  const S = shotAt(f), p = prog(f, S), out = [];
  const sari = (o = {}, pos = [-1.95, 0, 1.35], extra = {}) =>
    R(T, 'sari', { seed: 3, blink: blinkAt(f, 3), ...breathe(f, 3), expr: 'neutral', L: 'hang', R: 'hang', ...o }, pos, extra);
  const joko = (o = {}, pos = [1.95, 0, 1.35], extra = {}) =>
    R(T, 'joko', { seed: 8, blink: blinkAt(f, 8), ...breathe(f, 8), expr: 'neutral', L: 'hang', R: 'hang', ...o }, pos, extra);
  const buyer = (who, seed, o, pos, extra = {}) =>
    R(T, who, { seed, blink: blinkAt(f, seed), ...breathe(f, seed), expr: 'neutral', L: 'hang', R: 'hang', ...o }, pos, extra);

  switch (S.id) {
    case 's01':
      out.push(joko({ expr: 'squint', headTilt: q(6 + 2 * Math.sin(f * 0.05), 1), tilt: 3 }, [1.25, 0, 1.7], { s: 1.12 }));
      break;
    case 's02':
      out.push(joko({ expr: 'stubborn', L: 'fistChest', R: 'fistChest', headTilt: q(7 * Math.sin(f * 0.34), 1) }, [1.65, 0, 1.5], { s: 1.18 }));
      break;
    case 's03':
      out.push(sari({ expr: 'neutral', tilt: q(9 + 3 * Math.sin(p * Math.PI), 1), L: 'hang', R: 'place', facing: 1, look: 0.6 }, [-2.05, 0, 1.95], { s: 1.22 }));
      out.push(joko({ expr: 'squint', facing: -1, look: -0.8, headTilt: q(-5 + 2 * Math.sin(f * 0.06), 1), L: 'hip', R: 'hang' }, [-0.22, 0, 4.35], { s: 1.12 }));
      break;
    case 's04': // insert piring saja; Sari di luar frame (sebelumnya terpotong tepi kiri)
      break;
    case 's05':
      out.push(sari({ expr: 'smile', L: 'place', R: 'place', tilt: q(9 * (1 - p) + 2, 1) }, [-1.95, 0, 1.55], { s: 1.0 }));
      break;
    case 's06': {
      out.push(joko({ expr: 'nervous', facing: -1, look: -0.7, L: 'hang', R: 'coverMouth' }, [0.42, 0, 3.15], { s: 1.05 }));
      out.push(buyer('neighbor', 31, { expr: 'nervous', facing: -1, look: -0.8, L: 'coverMouth', R: 'hang', headTilt: q(-4 + 2 * Math.sin(f * 0.09), 1) }, [1.28, 0, 3.3], { s: 1.0 }));
      out.push(buyer('customer', 44, { expr: 'smile', L: 'hang', R: 'reach', lift: 0.1 }, [-1.95, 0.5, 2.55], { s: 1.32, alpha: 0.78, blob: false, tint: '#e8f4ff' }));
      break; }
    case 's07':
      out.push(sari({ expr: 'smile', L: 'hang', R: 'index', headTilt: q(2 * Math.sin(f * 0.05), 1) }, [-2.12, 0, 2.5], { s: 1.3 }));
      break;
    case 's08': {
      const x = lerp(0.15, -1.0, M.smooth(p));
      out.push(buyer('buyerA', 51, { expr: 'squint', facing: -1, look: -0.6, headTilt: q(6 * Math.sin(f * 0.16), 1), step: q((f * 0.022) % 1, 3), bob: q(0.02 * Math.abs(Math.sin(f * 0.55)), 4) }, [qpos(x), 0, 3.35], { s: 1.06 }));
      break; }
    case 's09':
      out.push(buyer('buyerA', 51, { expr: 'smile', facing: 1, look: 0.7, headTilt: -3, L: 'hang', R: 'point' }, [-1.92, 0, 3.3], { s: 1.0 }));
      break;
    case 's10': {
      const x = lerp(-0.55, -1.05, M.smooth(p));
      out.push(sari({ expr: 'smile', L: 'reach', R: 'hang', lift: 0.3 }, [-2.25, 0, 1.3], { s: 0.96 }));
      out.push(buyer('buyerA', 51, { expr: 'grin', facing: -1, look: -0.6, L: 'point', R: 'hang', step: q((f * 0.04) % 1, 3), bob: q(0.028 * Math.abs(Math.sin(f * 0.8)), 4) }, [qpos(x), 0, 2.85], { s: 1.02 }));
      break; }
    case 's11':
      out.push(joko({ expr: 'laugh', L: 'hip', R: 'thumb', headTilt: q(8 * Math.sin(f * 0.42), 1), bob: q(0.02 * Math.abs(Math.sin(f * 0.44)), 4) }, [1.68, 0, 1.6], { s: 1.12 }));
      break;
    case 's12':
      out.push(joko({ expr: 'grin', L: 'hip', R: 'point', headTilt: 3 }, [1.65, 0, 1.5], { s: 1.16 })); // di belakang bangku sesuai storyboard; 10 gelas di depan tak tertutup
      break;
    case 's13': // insert piring remah + lalat saja
      break;
    case 's14': {
      const back = 0.28 * M.smooth(p);
      out.push(joko({ expr: 'neutral', L: 'hip', R: 'hang' }, [1.65, 0, 1.2], { s: 0.94 }));
      out.push(buyer('buyerA', 51, { expr: 'disgust', facing: 1, look: 0.6, L: 'coverNose', R: 'hang', headTilt: q(-6 * Math.sin(f * 0.3), 1) }, [qpos(1.02 - back), 0, 3.15 + back], { s: 1.0 }));
      out.push(buyer('buyerB', 62, { expr: 'disgust', facing: 1, look: 0.5, L: 'hang', R: 'coverNose', headTilt: q(6 * Math.sin(f * 0.3 + 1), 1) }, [qpos(2.28 + back * 0.4), 0, 3.3 + back], { s: 0.96 }));
      break; }
    case 's15': {
      const k = M.smooth(clamp(p * 1.5));
      out.push(sari({ expr: 'smile', L: 'reach', R: 'wave', lift: 0.35, wv: q(f * 0.3, 2) }, [-1.88, 0, 2.0], { s: 1.29 }));
      out.push(joko({ expr: 'melongo', L: 'hang', R: 'hang', headTilt: q(3 * Math.sin(f * 0.04), 1) }, [1.98, 0, 1.9], { s: 1.27 }));
      out.push(buyer('buyerA', 51, { expr: 'smile', facing: -1, step: q((f * 0.03) % 1, 3), bob: q(0.024 * Math.abs(Math.sin(f * 0.65)), 4) }, [qpos(lerp(0.1, -1.3, k)), 0, 3.35], { s: 1.18 }));
      out.push(buyer('buyerB', 62, { expr: 'grin', facing: -1, step: q((f * 0.03 + 0.5) % 1, 3), bob: q(0.024 * Math.abs(Math.sin(f * 0.65 + 2)), 4) }, [qpos(lerp(0.85, -0.5, k)), 0, 3.75], { s: 1.13 }));
      break; }
  }
  return out;
};

export const fxAt = () => [];
