import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { TOTAL, shotAt, camAt, dofAt, lightFor, actorsAt, worldAt, fxAt } from './story.js';

const W = 1080, H = 1920, rx = (a) => a * Math.PI / 180;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, W / H, 0.06, 900);

// ---------- toon materials ----------
const grad = (() => { const t = new THREE.DataTexture(new Uint8Array([82, 82, 82, 255, 255, 255, 255, 255]), 2, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (opts = {}) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
const texM = (c, x = 1, y = 1) => toon({ map: P.tex(c, x, y) });
const M = {
  wood: texM(P.planks(14), 1, 2.5), woodDark: texM(P.beam(24, [25, 38, 33]), 1, 2),
  roof: texM(P.roof(13), 2, 2), ground: (() => { const m = texM(P.dirt(21), 22, 22); m.color.set('#57545f'); return m; })(),
  metal: toon({ color: '#81909c' }), redMetal: toon({ color: '#9c3f37' }), gold: toon({ color: '#d2a450' }),
  cream: toon({ color: '#f3ddac' }), glass: new THREE.MeshBasicMaterial({ color: '#16262e', transparent: true, opacity: 0.18, depthWrite: false }),
  fritter: toon({ color: '#d98a3a' }), fritterLight: toon({ color: '#f0b85a' }), soggy: toon({ color: '#866648' }),
  dark: toon({ color: '#222935' }), leaf: toon({ color: '#35593c' }),
};
const awningCanvas = document.createElement('canvas'); awningCanvas.width = 512; awningCanvas.height = 256;
{
  const g = awningCanvas.getContext('2d'); g.fillStyle = '#e7d2aa'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#9b4034' : '#e8d8b4'; g.fillRect(i * 64, 0, 64, 256); }
  g.fillStyle = 'rgba(44,26,22,.35)'; g.fillRect(0, 235, 512, 21);
}
M.awning = new THREE.MeshToonMaterial({ gradientMap: grad, map: P.tex(awningCanvas), side: THREE.DoubleSide });

// ---------- ink contract ----------
const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing)n=-n; gl_FragColor=vec4(n*.5+.5,vD); }`, side: THREE.DoubleSide,
});
const cardNd = (map) => new THREE.ShaderMaterial({ uniforms: { map: { value: map } },
  vertexShader: `varying vec2 vUv; varying float vD; void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
  fragmentShader: `uniform sampler2D map;varying vec2 vUv;varying float vD;void main(){if(texture2D(map,vUv).a<.5)discard;gl_FragColor=vec4(0.,0.,0.,vD);}`, side: THREE.DoubleSide });

// ---------- helpers ----------
const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, opts = {}) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = opts.cast ?? true; m.receiveShadow = opts.receive ?? true; parent.add(m);
  if (opts.ndSkip) m.userData.ndSkip = true;
  return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const tbox = (w, h, d, t = 1) => {
  const g = box(w, h, d), uv = g.attributes.uv, dims = [[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / t, uv.getY(i) * dims[f][1] / t); }
  return g;
};
const label = (text, bg = '#442d22', fg = '#fff0c7', font = 'bold 48px sans-serif') => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 220; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#d1a75e'; g.lineWidth = 12; g.strokeRect(8, 8, c.width - 16, c.height - 16);
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 112, 920);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
const sign = (parent, text, x, y, z, w, h, bg, font = 'bold 46px sans-serif') => {
  const frame = add(box(w, h, 0.1), M.woodDark, x, y, z, parent);
  const face = add(new THREE.PlaneGeometry(w - 0.09, h - 0.07), new THREE.MeshBasicMaterial({ map: label(text, bg, '#fff1cf', font) }), x, y, z + 0.056, parent, { cast: false });
  return { frame, face };
};
const cylinder = (r1, r2, h, mat, x, y, z, parent, sides = 16, opts = {}) => add(new THREE.CylinderGeometry(r1, r2, h, sides), mat, x, y, z, parent, opts);

// ---------- sky and lights ----------
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, sunSize: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 16), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false,
  vertexShader: `varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform vec3 top,hor,sunDir,sunCol;uniform float sunSize;varying vec3 vP;void main(){float h=max(vP.y,0.);vec3 c=mix(hor,top,pow(h,.55));float s=dot(normalize(vP),normalize(sunDir));c+=sunCol*(smoothstep(1.-sunSize,1.-sunSize*.6,s)+.28*pow(max(s,0.),28.)*step(.001,sunSize));gl_FragColor=vec4(c,1.);}` }));
sky.userData.sky = true; scene.add(sky);
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 1.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0007; sun.shadow.normalBias = 0.025; sun.shadow.radius = 2; scene.add(sun, sun.target);
scene.fog = new THREE.Fog('#28354f', 22, 95);

// ---------- world: paired warungs and station lane ----------
const world = new THREE.Group(); scene.add(world);
const floor = add(new THREE.PlaneGeometry(100, 100), M.ground, 0, -0.08, -12, world, { cast: false }); floor.rotation.x = -Math.PI / 2;
// Low, painted village silhouettes hold the blue dawn behind the bright steam.
for (let i = 0; i < 9; i++) {
  const x = (i - 4) * 4.8, h = 2.4 + (i % 3) * 0.6, z = -15 - (i % 2) * 2;
  add(box(3.2, h, 2.1), toon({ color: i % 2 ? '#39455a' : '#303b50' }), x, h / 2 - .03, z, world, { cast: false });
  const roof = add(new THREE.ConeGeometry(2.6, 1.5, 4), toon({ color: '#3b3949' }), x, h + .7, z, world, { cast: false }); roof.rotation.y = Math.PI / 4;
}
const lamps = [];
function makeStall(x, sariSide) {
  const g = new THREE.Group(); g.position.x = x; world.add(g);
  // Matching carts, roof, glass cabinet and bench; only paint and proprietor differ.
  add(tbox(2.45, 0.94, 1.05, .48), M.wood, 0, .78, .05, g);
  add(tbox(2.72, .12, 1.25, .38), M.woodDark, 0, 1.3, .05, g);
  for (const xx of [-1.04, 1.04]) {
    const wheel = cylinder(.34, .34, .14, M.dark, xx, .43, .4, g, 16); wheel.rotation.x = Math.PI / 2;
    cylinder(.065, .065, .15, M.gold, xx, .43, .49, g, 12);
    add(tbox(.1, 1.85, .1, .2), M.woodDark, xx * 1.18, 2.28, -.05, g);
  }
  // roof supports and striped canopy
  for (const xx of [-1.35, 1.35]) add(tbox(.12, 1.76, .13, .18), M.woodDark, xx, 2.38, -.28, g);
  add(box(3.0, .18, 1.85), M.awning, 0, 3.25, -.15, g);
  add(box(3.0, .32, .12), M.woodDark, 0, 3.03, .76, g);
  for (const xx of [-.92, 0, .92]) add(box(.08, 1.85, .11), toon({ color: '#ad8454' }), xx, 2.12, .62, g);
  // Front counter and glass fried-snack case.
  add(box(1.92, .55, .68), M.woodDark, 0, 1.72, .64, g);
  add(box(1.76, .43, .58), M.glass, 0, 2.06, .66, g, { cast: false, ndSkip: true });
  for (const xx of [-.91, .91]) add(box(.07, .56, .66), M.gold, xx, 1.96, .66, g);
  add(box(1.9, .06, .7), M.gold, 0, 2.25, .66, g);
  const snacks = [];
  for (let i = 0; i < 7; i++) {
    const x0 = -.72 + i * .24, y0 = 2.04 + (i % 2) * .1;
    const m = add(new THREE.SphereGeometry(.16, 12, 8), i % 3 ? M.fritter : M.fritterLight, x0, y0, .8, g);
    m.scale.set(1.08, .6, .72); m.rotation.z = (i % 3 - 1) * .28; snacks.push(m);
  }
  // coffee packets, mugs, and the identical front-facing price card
  for (let i = 0; i < 3; i++) {
    const packet = add(box(.17, .25, .07), toon({ color: ['#e2b32e', '#994333', '#487d56'][i] }), -.55 + i * .26, 1.43, .82, g);
    packet.rotation.z = (i - 1) * .12;
  }
  const mug = cylinder(.13, .1, .22, M.cream, .64, 1.48, .78, g, 12);
  const handle = add(new THREE.TorusGeometry(.075, .025, 6, 12), M.gold, .78, 1.49, .78, g); handle.rotation.y = Math.PI / 2;
  sign(g, 'KOPI Rp4.000', 0, 2.62, .74, 1.86, .4, '#3c3025', 'bold 76px sans-serif');
  const nameSign = sign(g, sariSide ? 'ANGKRINGAN MBAK SARI' : 'ANGKRINGAN PAK JOKO', 0, 3.72, .5, 2.9, .48,
    sariSide ? '#9E3B2A' : '#2E5A7B', 'bold 62px sans-serif');
  // Long public bench on the customer side.
  add(tbox(3.05, .13, .42, .36), M.wood, 0, .5, 2.22, g);
  for (const xx of [-1.28, 1.28]) add(tbox(.14, .5, .16, .22), M.woodDark, xx, .25, 2.22, g);
  // Hanging warm lanterns are mirrored for the two shops.
  for (const lx of [-1.18, 1.18]) {
    const lantern = new THREE.Group(); lantern.position.set(lx, 2.86, .72); g.add(lantern);
    cylinder(.03, .03, .3, M.woodDark, 0, .16, 0, lantern, 8);
    const bulb = add(new THREE.SphereGeometry(.14, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffd27a' }), 0, -.05, 0, lantern, { cast: false });
    const light = new THREE.PointLight('#ffb85e', 1.35, 6, 2); light.position.set(x + lx, 2.8, .85); scene.add(light); lamps.push({ bulb, light, phase: 0 });
  }
  return { group: g, snacks, mug, nameSign };
}
const sariStall = makeStall(-1.65, true), jokoStall = makeStall(1.65, false);
// Moon, stars and festoon lights fill the night sky in wide shots (static set dressing).
{
  const moon = add(new THREE.CircleGeometry(0.55, 32), new THREE.MeshBasicMaterial({ color: '#f7e7bd', fog: false }), 3.4, 6.4, -9, world, { cast: false, ndSkip: true });
  add(new THREE.CircleGeometry(0.48, 32), new THREE.MeshBasicMaterial({ color: '#232c44', fog: false }), 3.62, 6.55, -8.98, world, { cast: false, ndSkip: true });
  for (let i = 0; i < 42; i++) {
    const sx = -7 + ((i * 37) % 140) / 10, sy = 4.6 + ((i * 53) % 34) / 10;
    add(new THREE.CircleGeometry(0.035 + (i % 3) * 0.014, 8), new THREE.MeshBasicMaterial({ color: '#fff3d0', fog: false }), sx, sy, -9.2, world, { cast: false, ndSkip: true });
  }
}

// Thermos on a separate little table at Sari's outer edge, lid hinged open by the shot.
const thermosTable = new THREE.Group(); thermosTable.position.set(-3.18, 0, 1.05); world.add(thermosTable);
add(tbox(.95, .12, .78, .25), M.wood, 0, .92, 0, thermosTable);
for (const x of [-.38, .38]) for (const z of [-.28, .28]) add(tbox(.08, .9, .08, .18), M.woodDark, x, .45, z, thermosTable);
const thermos = new THREE.Group(); thermos.position.set(0, 1.01, 0); thermosTable.add(thermos);
cylinder(.25, .29, .74, M.redMetal, 0, .4, 0, thermos, 24);
cylinder(.28, .25, .12, M.gold, 0, .81, 0, thermos, 24);
cylinder(.16, .16, .06, M.dark, 0, .91, 0, thermos, 20);
const hinge = new THREE.Group(); hinge.position.set(.18, .94, 0); thermos.add(hinge);
cylinder(.18, .18, .09, M.redMetal, -.18, .015, 0, hinge, 20);
add(new THREE.TorusGeometry(.09, .025, 6, 12), M.gold, -.18, .09, 0, hinge);
// Catch table, little pottery cup, giant copycat pot and wet-tray drips.
const cup = cylinder(.11, .14, .22, M.cream, -1.15, 0.68, 2.42, world, 14);
const cupSteam = [];
const pan = new THREE.Group(); pan.position.set(2.8, 1.28, 1.35); world.add(pan);
cylinder(.57, .72, .78, M.metal, 0, 0, 0, pan, 32);
cylinder(.57, .57, .07, toon({ color: '#282d33' }), 0, .4, 0, pan, 32);
for (const s of [-1, 1]) { const h = add(new THREE.TorusGeometry(.18, .045, 7, 16), M.metal, s * .72, .13, 0, pan); h.rotation.y = Math.PI / 2; }
const wetDrops = [];
for (let i = 0; i < 9; i++) { const d = add(new THREE.SphereGeometry(.04 + (i % 3) * .012, 8, 6), new THREE.MeshBasicMaterial({ color: '#b8e4f5', transparent: true, opacity: .82 }), 1.0 + (i % 4) * .42, 1.95 - Math.floor(i / 4) * .16, 1.0, world, { ndSkip: true }); wetDrops.push(d); }


// ---------- Sesajen Gelas props (static unless carried/placed by a character) ----------
const fritterBasic = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.34, 0.11, 0.012, THREE.LinearSRGBColorSpace), fog: false });
const fritterLightBasic = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.48, 0.19, 0.03, THREE.LinearSRGBColorSpace), fog: false });
const soggyBasic = new THREE.MeshBasicMaterial({ color: '#5d4630' });
const teaMat = new THREE.MeshBasicMaterial({ color: '#9a5518', fog: false });
const glassMat = new THREE.MeshBasicMaterial({ color: '#9fc4cc', transparent: true, opacity: 0.16, depthWrite: false });
const dirtyGlassMat = new THREE.MeshBasicMaterial({ color: '#4a3f30', transparent: true, opacity: 0.55, depthWrite: false });
function makeGlass(dirty = false) {
  const g = new THREE.Group();
  const body = cylinder(0.095, 0.075, 0.26, dirty ? dirtyGlassMat : glassMat, 0, 0.13, 0, g, 18, { cast: false, ndSkip: true });
  cylinder(0.084, 0.07, dirty ? 0.045 : 0.15, dirty ? toon({ color: '#6e4a26' }) : teaMat, 0, dirty ? 0.028 : 0.085, 0, g, 18, { cast: false });
  const rim = add(new THREE.TorusGeometry(0.095, 0.012, 6, 22), dirty ? toon({ color: '#8a7a63' }) : toon({ color: '#e8f2f2' }), 0, 0.26, 0, g, { cast: false });
  rim.rotation.x = Math.PI / 2;
  if (dirty) for (let i = 0; i < 3; i++) {
    const sm = add(new THREE.SphereGeometry(0.028, 8, 6), toon({ color: '#7a5c38' }), Math.cos(i * 2.2) * 0.085, 0.08 + i * 0.06, Math.sin(i * 2.2) * 0.085, g, { cast: false });
    sm.scale.set(1, 1.5, 0.4);
  }
  return g;
}
const tea2Group = new THREE.Group(); world.add(tea2Group);
const teaGlasses = []; for (const gx of [-2.3, -1.82]) { const gl = makeGlass(false); gl.position.set(gx, 0.565, 2.22); gl.scale.setScalar(1.45); tea2Group.add(gl); teaGlasses.push(gl); }
const dirty10Group = new THREE.Group(); world.add(dirty10Group);
for (let i = 0; i < 10; i++) { const gl = makeGlass(true); gl.position.set(0.55 + i * 0.245, 0.565, 2.22); gl.scale.setScalar(1.3); gl.rotation.y = i * 0.7; dirty10Group.add(gl); }
function makePlate(x, crumbOnly) {
  const g = new THREE.Group(); g.position.set(x, 2.02, 0.92); world.add(g);
  cylinder(0.46, 0.34, 0.06, toon({ color: '#e9e2d2' }), 0, 0, 0, g, 28);
  const rim = add(new THREE.TorusGeometry(0.45, 0.025, 6, 32), toon({ color: '#c9bfa8' }), 0, 0.035, 0, g); rim.rotation.x = Math.PI / 2;
  if (!crumbOnly) for (const [fx, fz] of [[-0.27, 0.03], [0.0, -0.05], [0.27, 0.03]]) {
    const m = add(new THREE.SphereGeometry(0.155, 12, 8), M.fritterLight, fx, 0.11, fz, g);
    m.scale.set(1.1, 0.62, 0.8); m.rotation.z = fx * 1.4;
    add(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3cf' }), fx - 0.05, 0.19, fz + 0.08, g, { cast: false, ndSkip: true });
  } else {
    cylinder(0.36, 0.36, 0.015, toon({ color: '#c9a45c' }), 0, 0.04, 0, g, 24, { cast: false }); // oil sheen
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, r = 0.08 + (i % 5) * 0.06;
      const cr = add(new THREE.SphereGeometry(0.02 + (i % 3) * 0.007, 7, 5), i % 2 ? M.fritter : M.cream, Math.cos(a) * r, 0.055, Math.sin(a) * r * 0.8, g, { cast: false }); cr.scale.y = 0.55;
    }
  }
  return g;
}
const plate3Group = makePlate(-1.65, false);
const crumbGroup = makePlate(1.65, true);
const mountainGroup = new THREE.Group(); mountainGroup.position.set(-1.65, 1.72, 1.08); world.add(mountainGroup);
for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 7 - layer * 2; i++) {
  const m = add(new THREE.SphereGeometry(0.19, 12, 8), (i + layer) % 3 ? M.fritter : M.fritterLight,
    -0.55 + i * 0.19 + layer * 0.17, layer * 0.17, (i % 2) * 0.14 - 0.07, mountainGroup);
  m.scale.set(1.1, 0.62, 0.8); m.rotation.z = (i % 3 - 1) * 0.3;
}
const basketGroup = new THREE.Group(); world.add(basketGroup);
add(tbox(0.85, 0.34, 0.6, 0.22), texM(P.planks(31), 1, 1), 0, 0.17, 0, basketGroup);
add(box(0.92, 0.07, 0.67), M.woodDark, 0, 0.36, 0, basketGroup);
for (let i = 0; i < 5; i++) {
  const m = add(new THREE.SphereGeometry(0.16, 12, 8), i % 2 ? M.fritter : M.fritterLight, -0.3 + i * 0.16, 0.44, (i % 2) * 0.16 - 0.08, basketGroup);
  m.scale.set(1.1, 0.6, 0.8);
}
const labelGroup = new THREE.Group(); labelGroup.position.set(-0.98, 2.12, 2.3); labelGroup.scale.setScalar(0.5); world.add(labelGroup);
add(box(1.95, 0.86, 0.07), M.woodDark, 0, 0, -0.02, labelGroup);
{
  const c = document.createElement('canvas'); c.width = 1024; c.height = 460; const g = c.getContext('2d');
  g.fillStyle = '#fff6e3'; g.fillRect(0, 0, 1024, 460);
  g.strokeStyle = '#C95B42'; g.lineWidth = 18; g.strokeRect(14, 14, 996, 432);
  g.fillStyle = '#33302e'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 118px sans-serif'; g.fillText('SCARCITY &', 512, 128, 940);
  g.fillText('SOCIAL PROOF', 512, 312, 940);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  add(new THREE.PlaneGeometry(1.86, 0.79), new THREE.MeshBasicMaterial({ map: t }), 0, 0, 0.03, labelGroup, { cast: false });
}
const checkGroup = new THREE.Group(); checkGroup.position.set(-1.55, 1.28, 2.45); checkGroup.scale.setScalar(0.8); world.add(checkGroup);
add(new THREE.CircleGeometry(0.2, 28), new THREE.MeshBasicMaterial({ color: '#2e9e5b' }), 0, 0, 0, checkGroup, { cast: false, ndSkip: true });
for (const [w, x, y, r] of [[0.16, -0.07, -0.03, -0.7], [0.26, 0.05, 0.02, 0.65]]) {
  const bar = add(box(w, 0.055, 0.02), new THREE.MeshBasicMaterial({ color: '#ffffff' }), x, y, 0.02, checkGroup, { cast: false, ndSkip: true });
  bar.rotation.z = r;
}
const ghostGroup = new THREE.Group(); world.add(ghostGroup);
for (const [x, y, z, r] of [[-1.95, 2.32, 2.5, 0.58], [-1.12, 2.72, 2.75, 0.3], [-0.58, 3.0, 2.95, 0.18]]) {
  const b = add(new THREE.SphereGeometry(r, 18, 12), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.36, depthWrite: false }), x, y, z, ghostGroup, { cast: false, ndSkip: true });
  b.scale.set(1.25, 0.85, 0.5);
}
const flyGroup = new THREE.Group(); world.add(flyGroup);
const flyBody = add(new THREE.SphereGeometry(0.05, 12, 9), toon({ color: '#2b2b30' }), 0, 0, 0, flyGroup, { cast: false });
flyBody.scale.set(0.9, 0.8, 1.35);
add(new THREE.SphereGeometry(0.036, 10, 8), toon({ color: '#3a3a40' }), 0, 0.012, 0.068, flyGroup, { cast: false });
for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: '#c23b2e' }), sx * 0.02, 0.028, 0.095, flyGroup, { cast: false, ndSkip: true });
for (const sx of [-1, 1]) {
  const wing = add(new THREE.SphereGeometry(0.045, 10, 7), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }), sx * 0.06, 0.045, -0.01, flyGroup, { cast: false, ndSkip: true });
  wing.scale.set(1.25, 0.32, 0.85); wing.rotation.z = sx * 0.35; wing.rotation.y = -sx * 0.3;
}

// Clock face and station train are shared set pieces; their state is frame-driven.
const clockGroup = new THREE.Group(); clockGroup.position.set(0, 3.05, .94); clockGroup.scale.setScalar(1.45); world.add(clockGroup);
add(new THREE.CircleGeometry(.3, 32), toon({ color: '#f3e8cc' }), 0, 0, 0, clockGroup);
for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, tick = add(box(.025, .07, .015), M.dark, Math.sin(a) * .235, Math.cos(a) * .235, .012, clockGroup, { cast: false }); tick.rotation.z = -a; }
const handHour = add(box(.035, .14, .025), M.dark, 0, .035, .026, clockGroup, { cast: false });
const handMinute = add(box(.024, .21, .025), M.dark, 0, .055, .03, clockGroup, { cast: false });
const train = new THREE.Group(); world.add(train); train.visible = false;
add(box(7.5, 2.25, 2.25), toon({ color: '#45616b' }), 0, 1.55, -10, train);
add(box(7.65, .22, 2.35), toon({ color: '#273c49' }), 0, 2.77, -10, train);
add(box(1.28, 1.45, .04), toon({ color: '#d9b975' }), -2.6, 1.73, -8.84, train, { ndSkip: true });
for (let i = 0; i < 4; i++) {
  const w = add(box(.95, .76, .05), new THREE.MeshBasicMaterial({ color: '#d79a56' }), -2.1 + i * 1.4, 1.96, -8.82, train, { ndSkip: true });
  w.userData.trainWindow = true;
}
sign(train, 'KERETA PAGI', 0.4, 2.45, -8.8, 2.6, .42, '#273c49', 'bold 54px sans-serif');
add(new THREE.SphereGeometry(.17, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffe9a8' }), -3.85, 1.5, -8.9, train, { cast: false });
for (const x of [-2.6, 2.7]) { const wheel = add(new THREE.CylinderGeometry(.28, .28, .2, 16), M.dark, x, .38, -10, train); wheel.rotation.x = Math.PI / 2; }
for (const x of [-4.5, 4.5]) add(tbox(1.0, .13, .2, .4), M.dark, x, .18, -10, train);
add(tbox(6.0, .12, .2, .4), M.dark, 0, .13, -12, world, { cast: false });
add(tbox(6.0, .12, .2, .4), M.dark, 0, .13, -8, world, { cast: false });

// Foreground street furniture frames the wide shots and fills the lower frame.
for (const sx of [-3.85, 3.85]) {
  cylinder(.06, .08, 4.6, M.dark, sx, 2.3, 6.6, world, 10);
  add(new THREE.SphereGeometry(.22, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffc56a' }), sx, 4.72, 6.6, world, { cast: false });
  const pl = new THREE.PointLight('#ffb85e', 0.9, 7, 2); pl.position.set(sx, 4.6, 6.6); scene.add(pl);
}
for (const [cx, cz, r] of []) { // crates removed: foreground clutter over bench/subtitle
  const crate = add(tbox(.85, .62, .85, .3), M.wood, cx, .31, cz, world); crate.rotation.y = r;
  const crate2 = add(tbox(.7, .5, .7, .3), M.woodDark, cx + .08, .87, cz, world); crate2.rotation.y = r + .4;
}
for (let i = 0; i < 7; i++) add(box(1.15, .02, .2), toon({ color: '#aab3c0' }), -4.5 + i * 1.5, -0.05, 6.4, world, { cast: false });
// Three-dimensional steam: overlapping, slowly rising warm-lit white mesh particles.
const steamMaterials = [0.30, 0.38, 0.46, 0.54].map((opacity) => new THREE.MeshBasicMaterial({ color: '#f3f7ff', transparent: true, opacity, depthWrite: true }));
function makeSteam(count, base, height, spread, seed) {
  const parts = [], rand = P.rng(seed);
  for (let i = 0; i < count; i++) {
    const ang = rand() * Math.PI * 2, phase = rand(), rad0 = rand(), sx = .23 + rand() * .25, sy = .3 + rand() * .4;
    const m = add(new THREE.SphereGeometry(1, 9, 7), steamMaterials[i % steamMaterials.length], 0, 0, 0, scene, { cast: false, ndSkip: true });
    m.scale.set(sx, sy, sx); parts.push({ m, ang, phase, rad0, sx, sy });
  }
  return { parts, base, height, spread };
}
const mainSteam = makeSteam(38, [-3.18, 1.96, 1.05], 3.3, .64, 71);
const panSteam = makeSteam(46, [2.8, 1.78, 1.35], 4.1, 1.45, 72);
const steamClouds = [mainSteam, panSteam];
const spell = new THREE.Group(); scene.add(spell); spell.visible = false;
for (let i = 0; i < 14; i++) {
  const a = i * Math.PI * 2 / 14, star = add(new THREE.OctahedronGeometry(.13 + (i % 3) * .04), new THREE.MeshBasicMaterial({ color: i % 2 ? '#ffdc88' : '#fff8dc', transparent: true, opacity: .88 }), -3.18 + Math.cos(a) * (.8 + (i % 3) * .12), 2.9 + Math.sin(a) * .7, 1.05 + Math.sin(a * 2) * .2, spell, { ndSkip: true, cast: false });
  star.userData.phase = a;
}

// ---------- cards ----------
const CW = 900, CH = 1500, CM = 2.25;
const cardGeo = new THREE.PlaneGeometry(CM * .6, CM); cardGeo.translate(0, CM / 2 - CM * .025, 0);
const blobTex = P.tex(P.radial('18,12,22', .42));
class Card {
  constructor() {
    this.c = document.createElement('canvas'); this.c.width = CW; this.c.height = CH; this.g = this.c.getContext('2d');
    this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({ map: this.t, transparent: true, alphaTest: .02, side: THREE.DoubleSide, fog: true });
    this.mesh = new THREE.Mesh(cardGeo, this.mat); this.mesh.userData.nd = cardNd(this.t); this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.t, alphaTest: .5 });
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: true }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.userData.ndSkip = true; this.blob.renderOrder = 1;
    scene.add(this.mesh, this.blob); this.mesh.visible = this.blob.visible = false; this.key = '';
  }
  draw(key, fn) {
    if (key === this.key) return; this.key = key; this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, CW, CH); this.g.setTransform(CW / 600, 0, 0, CH / 1000, 0, 0); fn(new T.Pen(this.g)); this.t.needsUpdate = true;
  }
}
const cards = [], getCard = (i) => cards[i] || (cards[i] = new Card());

// ---------- render targets / ink / DOF ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const rtNd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
const inkU = { col: { value: rtColor.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, px: { value: 2.1 }, sat: { value: 1.08 }, vig: { value: .18 }, flash: { value: 0 }, toScreen: { value: 0 }, lift: { value: new THREE.Color() }, gain: { value: new THREE.Color(1, 1, 1) } };
const inkScene = fs(new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `uniform sampler2D col,nd;uniform vec2 res;uniform float px,sat,vig,flash;uniform vec3 lift,gain;uniform float toScreen;varying vec2 vUv;
  float edgeAt(vec2 uv){vec4 c=texture2D(nd,uv);if(dot(c.rgb,c.rgb)<.01)return 0.;float d=c.a;vec3 n=c.rgb*2.-1.;float e=0.;float rr=px*clamp(7./d,.62,1.25);for(int i=0;i<8;i++){float a=float(i)*.785398;float k=1.;vec2 o=vec2(cos(a),sin(a))*rr*k/res;vec4 s=texture2D(nd,uv+o);float ds=s.a;bool card=dot(s.rgb,s.rgb)<.01;if(card&&ds>0.)continue;if(card)ds=1e4;vec3 ns=s.rgb*2.-1.;e=max(e,smoothstep(.006,.02,(ds-d)/d));if(!card&&abs(ds-d)/d<.06)e=max(e,smoothstep(.88,.72,dot(n,ns))*.9);}return e*(1.-smoothstep(140.,520.,d)*.8);}
  void main(){vec3 c=texture2D(col,vUv).rgb;float e=edgeAt(vUv);c=mix(c,vec3(.012,.01,.014),e);if(flash<-.5)c=vec3(e);float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);c=c*gain+lift;vec2 q=vUv-.5;c*=1.-vig*dot(q*vec2(1.,.75),q*vec2(1.,.75))*2.2;c=mix(c,vec3(1.),flash);if(toScreen>.5)c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c,1.);}` }));
const dofU = { src: { value: rtInk.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 8 }, cinf: { value: 0 }, near: { value: 1 } };
const dofScene = fs(new THREE.ShaderMaterial({ uniforms: dofU, vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `uniform sampler2D src,nd;uniform vec2 res;uniform float focus,cinf,near;varying vec2 vUv;float coc(vec2 uv){float d=texture2D(nd,uv).a;if(d<=0.)d=2000.;float k=1.-focus/d;return k>0.?cinf*k:min(-k*cinf*near,cinf*1.4);}void main(){float c0=coc(vUv);if(cinf<.5||c0<.6){gl_FragColor=linearToOutputTexel(vec4(texture2D(src,vUv).rgb,1.));return;}vec3 acc=vec3(0.);float ws=0.;for(int i=0;i<48;i++){float fi=float(i);float r=sqrt((fi+.5)/48.);float a=fi*2.39996;vec2 o=vec2(cos(a),sin(a))*r*c0/res;float cs=coc(vUv+o);float w=smoothstep(r*c0-1.5,r*c0+.5,cs+.5);acc+=texture2D(src,vUv+o).rgb*w;ws+=w;}gl_FragColor=linearToOutputTexel(vec4(acc/max(ws,1e-3),1.));}` }));
dofScene.children[0].material.toneMapped = false;

// ---------- per-frame state ----------
const tmp = new THREE.Vector3();
function applyLight(L) {
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi;
  sun.color.set(L.sun); sun.intensity = L.sunI; scene.fog.color.set(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
  skyU.top.value.set(L.skyTop); skyU.hor.value.set(L.skyHor); skyU.sunCol.value.set(L.sunDisc); skyU.sunSize.value = L.sunSize || 0;
  inkU.sat.value = L.sat; inkU.gain.value.set(L.gain || '#ffffff'); inkU.lift.value.set(L.lift || '#000000'); inkU.vig.value = L.vig;
}
function placeSun(L, focus) {
  const a = rx(L.az), e = rx(L.el); tmp.set(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
  skyU.sunDir.value.copy(tmp); sun.position.copy(focus).addScaledVector(tmp, 45); sun.target.position.copy(focus);
  const ext = L.shadowExt || 24, c = sun.shadow.camera; c.left = -ext; c.right = ext; c.top = ext; c.bottom = -ext; c.near = 1; c.far = 100; c.updateProjectionMatrix();
}
function updateSteam(S, f, on, wind = 0, boost = 1) {
  const t = f / 30;
  S.parts.forEach(({ m, ang, phase, rad0, sx, sy }, i) => {
    m.visible = on; if (!on) return;
    const v = (t * (.22 + phase * .07) + phase) % 1, y = S.base[1] + v * S.height;
    const spread = S.spread * (.22 + v * .84) * boost, drift = wind * v * 1.12;
    const wobble = Math.sin(t * 1.8 + i * 2.1) * .1;
    m.position.set(S.base[0] + Math.cos(ang + t * .14) * spread * (.25 + rad0 * .7) + drift,
      y, S.base[2] + Math.sin(ang + t * .11) * spread * (.2 + rad0 * .6) + wobble);
    const fade = Math.max(.3, 1 - v * .46); m.scale.set(sx * (1 + v * .45) * fade, sy * fade, sx * (1 + v * .45) * fade);
  });
}
function worldState(S, f) {
  hinge.rotation.z = 0;
  thermosTable.visible = false; cup.visible = false; clockGroup.visible = false;
  train.visible = false; spell.visible = false;
  wetDrops.forEach((d) => { d.visible = false; });
  pan.visible = S.pan; pan.position.set(2.58, 0.3, 1.55); pan.scale.setScalar(0.62);
  basketGroup.visible = S.basket;
  if (S.basket) basketGroup.scale.setScalar(1.0); basketGroup.position.set(-2.3 - 0.2 * S.basketK, 0.68 - 0.66 * S.basketK, 2.7 - 1.35 * S.basketK);
  plate3Group.visible = S.plate3;
  crumbGroup.visible = S.crumb;
  mountainGroup.visible = S.mountain;
  tea2Group.visible = S.tea2;
  if (S.tea2) { tea2Group.position.y = 0.34 * (1 - S.teaK); tea2Group.position.x = S.id === 's09' ? 0.68 : S.id === 's15' ? -0.18 : 0.22; teaGlasses.forEach((gl) => gl.scale.setScalar(S.id === 's09' ? 1.55 : 1.28)); }
  dirty10Group.visible = S.dirty10;
  labelGroup.visible = S.label;
  checkGroup.visible = S.check;
  ghostGroup.visible = S.ghost;
  flyGroup.visible = S.fly;
  if (S.fly) { const a = f * 0.32; flyGroup.scale.setScalar(1.15); flyGroup.position.set(1.65 + Math.cos(a) * 0.3, 2.16 + Math.sin(f * 0.5) * 0.035, 1.05 + Math.sin(a) * 0.18); flyGroup.rotation.y = -a; }
  sariStall.snacks.forEach((m, i) => { m.visible = i < S.sariSnacks; m.material = i % 3 ? fritterBasic : fritterLightBasic; m.scale.y = 0.6; });
  jokoStall.snacks.forEach((m, i) => { m.visible = i < S.jokoSnacks; m.material = S.soggy ? soggyBasic : (i % 3 ? fritterBasic : fritterLightBasic); m.scale.y = S.soggy ? 0.4 : 0.6; });
  updateSteam(mainSteam, f, false, 0, 1);
  updateSteam(panSteam, f, false, 0, 1);
  const hideSariSign = ['s01', 's02', 's11', 's12', 's13', 's14'].includes(S.id);
  const hideJokoSign = ['s03', 's04', 's05', 's07', 's08', 's09', 's10'].includes(S.id);
  sariStall.nameSign.frame.visible = sariStall.nameSign.face.visible = !hideSariSign;
  jokoStall.nameSign.frame.visible = jokoStall.nameSign.face.visible = !hideJokoSign;
  lamps.forEach(({ bulb, light }) => { bulb.scale.setScalar(1); light.intensity = 1.25; });
}
function drawActors(list, cam) {
  cards.forEach((c) => { c.mesh.visible = c.blob.visible = false; });
  list.forEach((a, i) => {
    const c = getCard(i); c.draw(a.key, a.draw); c.mesh.visible = true; c.mesh.position.set(a.x, a.y, a.z);
    const s = a.s || 1; c.mesh.scale.set(s * (a.flip ? -1 : 1), s, s);
    c.mesh.rotation.set(0, Math.atan2(cam.position.x - a.x, cam.position.z - a.z) + (a.yaw || 0), a.roll || 0);
    c.mat.color.set(a.tint || '#ffffff'); c.mat.opacity = a.alpha ?? 1; c.mesh.castShadow = a.shadow !== false; c.mesh.renderOrder = a.order || 2;
    if (a.blob !== false && a.y < .5) { c.blob.visible = true; c.blob.position.set(a.x, (a.ground ?? 0) + .01, a.z); c.blob.scale.set(.85 * s, .56 * s, 1); }
  });
}
const swapForNd = (on) => scene.traverse((o) => {
  if (!o.isMesh) return;
  if (on) {
    o.userData.mat0 = o.material;
    if (o.userData.ndSkip || o.userData.sky) { o.userData.vis0 = o.visible; o.visible = false; return; }
    if (o.userData.nd) o.material = o.userData.nd; else o.material = ndMat;
  } else {
    o.material = o.userData.mat0;
    if (o.userData.vis0 !== undefined) { o.visible = o.userData.vis0; delete o.userData.vis0; }
  }
});
window.renderFrame = (f) => {
  const S = shotAt(f), L = lightFor(S, f), C = camAt(f); applyLight(L);
  camera.position.set(...C.pos); camera.up.set(0, 1, 0); camera.lookAt(...C.look); camera.rotateZ(rx(C.roll || 0)); camera.fov = C.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  worldState(worldAt(f), f); placeSun(L, new THREE.Vector3(...(C.shadowAt || C.look))); drawActors([...actorsAt(f, T), ...fxAt(f, T)], camera); sky.position.copy(camera.position);
  renderer.setRenderTarget(rtColor); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  const fog = scene.fog, shadows = renderer.shadowMap.enabled; scene.fog = null; renderer.shadowMap.enabled = false; renderer.shadowMap.autoUpdate = false;
  swapForNd(true); renderer.setRenderTarget(rtNd); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); swapForNd(false);
  scene.fog = fog; renderer.shadowMap.enabled = shadows; renderer.shadowMap.autoUpdate = true;
  const D = dofAt(f); inkU.flash.value = C.flash || 0;
  if (D.cinf < 0.5) { inkU.toScreen.value = 1; renderer.setRenderTarget(null); renderer.render(inkScene, fsCam); }
  else { inkU.toScreen.value = 0; renderer.setRenderTarget(rtInk); renderer.render(inkScene, fsCam);
    dofU.focus.value = D.focus; dofU.cinf.value = D.cinf; dofU.near.value = D.near || 1; renderer.setRenderTarget(null); renderer.render(dofScene, fsCam); }
  return true;
};
window.TOTAL = TOTAL; window.ready = true;
