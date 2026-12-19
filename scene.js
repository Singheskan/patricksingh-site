// A guilloché seal, the line art of banknotes and certificates, drawn live on the GPU.
// The seal is CURVES closed curves; curve i at angle t has radius
//   r = 1 + a·cos(n·t + φi) + b·cos(m·t − 2φi) + spread·(i/CURVES − ½),  φi = 2π·twist·i/CURVES
// and a little depth, so it can tilt in 3D. Every section of the page names a seal with
// data-seal; scrolling between sections blends the parameters of their seals.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, BufferGeometry, BufferAttribute,
  LineSegments, ShaderMaterial, Color, MathUtils,
} from './vendor/three.min.js';

const CURVES = 72;
const POINTS = 1400;

// n, m: lobes of the two waves; a, b: their amplitudes; twist: how far the phase turns across
// the curves; spread: ring width; depth: 3D relief; tilt: lean towards the reader;
// bands: how often the two inks alternate; size: scale of the seal.
const SEALS = [
  { n: 18, m: 5, a: 0.20, b: 0.10, twist: 1, spread: 0.60, depth: 0.30, tilt: -0.30, bands: 1, size: 1.15 },
  { n: 12, m: 4, a: 0.14, b: 0.06, twist: 1, spread: 0.50, depth: 0.25, tilt: -0.45, bands: 1, size: 0.95 },
  { n: 6, m: 3, a: 0.18, b: 0.05, twist: 1, spread: 0.70, depth: 0.35, tilt: -0.60, bands: 2, size: 0.95 },
  { n: 9, m: 3, a: 0.15, b: 0.07, twist: 2, spread: 0.40, depth: 0.20, tilt: -0.20, bands: 1, size: 0.95 },
  { n: 24, m: 6, a: 0.10, b: 0.06, twist: 1, spread: 0.80, depth: 0.45, tilt: -0.70, bands: 3, size: 1.0 },
  { n: 7, m: 2, a: 0.20, b: 0.06, twist: 1, spread: 0.45, depth: 0.30, tilt: -0.40, bands: 1, size: 0.9 },
  { n: 16, m: 8, a: 0.12, b: 0.07, twist: 1, spread: 0.65, depth: 0.55, tilt: -0.85, bands: 2, size: 1.0 },
  { n: 10, m: 5, a: 0.16, b: 0.05, twist: 2, spread: 0.35, depth: 0.20, tilt: -0.25, bands: 1, size: 0.95 },
  { n: 14, m: 7, a: 0.14, b: 0.06, twist: 1, spread: 0.55, depth: 0.35, tilt: -0.50, bands: 2, size: 0.95 },
  { n: 20, m: 4, a: 0.12, b: 0.07, twist: 2, spread: 0.70, depth: 0.40, tilt: -0.65, bands: 3, size: 1.0 },
  { n: 30, m: 6, a: 0.08, b: 0.05, twist: 1, spread: 0.90, depth: 0.50, tilt: -0.40, bands: 1, size: 1.05 },
  { n: 8, m: 4, a: 0.16, b: 0.08, twist: 1, spread: 0.50, depth: 0.30, tilt: -0.30, bands: 2, size: 0.95 },
  { n: 5, m: 2, a: 0.20, b: 0.06, twist: 1, spread: 0.60, depth: 0.25, tilt: -0.55, bands: 1, size: 0.95 },
  { n: 22, m: 11, a: 0.10, b: 0.05, twist: 2, spread: 0.75, depth: 0.45, tilt: -0.75, bands: 4, size: 1.0 },
  { n: 11, m: 5, a: 0.16, b: 0.07, twist: 1, spread: 0.55, depth: 0.35, tilt: -0.35, bands: 1, size: 0.95 },
  { n: 18, m: 5, a: 0.20, b: 0.10, twist: 1, spread: 0.60, depth: 0.30, tilt: 0.0, bands: 2, size: 1.05 },
];
const KEYS = Object.keys(SEALS[0]);

const root = document.documentElement;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const darkScheme = matchMedia('(prefers-color-scheme: dark)');
const cssVar = (name) => getComputedStyle(root).getPropertyValue(name).trim();

// Microprint lines, filled here so the HTML stays readable.
const MICRO = 'patrick singh  trust anchor  public key  certificate  signature  '.repeat(12);
for (const el of document.querySelectorAll('.micro')) el.textContent = MICRO;

let renderer = null;
try {
  renderer = new WebGLRenderer({ canvas: document.getElementById('seal'), antialias: true, alpha: true });
} catch {
  root.classList.add('no-3d');
}
if (renderer) start();

function start() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.1, 50);
  camera.position.set(0, 0, 6.2);

  // Each vertex knows only its angle t and which curve it belongs to; the shader does the rest.
  const count = CURVES * POINTS;
  const aT = new Float32Array(count);
  const aI = new Float32Array(count);
  const index = new Uint32Array(count * 2);
  for (let i = 0; i < CURVES; i++) {
    for (let j = 0; j < POINTS; j++) {
      const v = i * POINTS + j;
      aT[v] = (j / POINTS) * Math.PI * 2;
      aI[v] = i / (CURVES - 1);
      index[v * 2] = v;
      index[v * 2 + 1] = i * POINTS + ((j + 1) % POINTS);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('aT', new BufferAttribute(aT, 1));
  geo.setAttribute('aI', new BufferAttribute(aI, 1));
  geo.setIndex(new BufferAttribute(index, 1));

  const uniforms = {
    uA: { value: 0 }, uB: { value: 0 }, uN: { value: 0 }, uM: { value: 0 },
    uTwist: { value: 0 }, uSpread: { value: 0 }, uDepth: { value: 0 }, uBands: { value: 1 },
    uTime: { value: 0 },
    uInkA: { value: new Color() }, uInkB: { value: new Color() }, uOpacity: { value: 0.5 },
  };
  const mat = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uA, uB, uN, uM, uTwist, uSpread, uDepth, uTime;
      attribute float aT;
      attribute float aI;
      varying float vI;
      varying float vFade;
      void main() {
        float ph = aI * 6.2831853 * uTwist + uTime * 0.05;
        float r = 1.0 + uA * cos(uN * aT + ph) + uB * cos(uM * aT - 2.0 * ph) + (aI - 0.5) * uSpread;
        float z = uDepth * sin(uN * aT + ph) * (aI - 0.5) * 2.0;
        vec4 mv = modelViewMatrix * vec4(r * cos(aT), r * sin(aT), z, 1.0);
        vI = aI;
        vFade = clamp(1.25 - (-mv.z - 5.0) * 0.35, 0.35, 1.0);  // far lines print lighter
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uInkA, uInkB;
      uniform float uBands, uOpacity;
      varying float vI;
      varying float vFade;
      void main() {
        float s = 0.5 + 0.5 * cos(vI * 6.2831853 * uBands);
        gl_FragColor = vec4(mix(uInkB, uInkA, s), uOpacity * vFade);
      }`,
  });

  const seal = new Group();
  const lines = new LineSegments(geo, mat);
  lines.frustumCulled = false;  // positions only exist in the shader
  seal.add(lines);
  scene.add(seal);

  function applyColors() {
    uniforms.uInkA.value.set(cssVar('--ink'));
    uniforms.uInkB.value.set(cssVar('--rose'));
    uniforms.uOpacity.value = darkScheme.matches ? 0.62 : 0.5;
  }
  applyColors();
  darkScheme.addEventListener('change', applyColors);

  // Scroll position -> a blend of two neighbouring seals.
  const sections = [...document.querySelectorAll('[data-seal]')].map((el) => ({
    el, seal: SEALS[Number(el.dataset.seal)] || SEALS[0], center: 0,
  }));
  function measure() {
    for (const s of sections) {
      const r = s.el.getBoundingClientRect();
      s.center = r.top + scrollY + r.height / 2;
    }
  }
  const target = { ...SEALS[0] };
  function readScroll() {
    const c = scrollY + innerHeight / 2;
    let i = 0;
    while (i < sections.length - 1 && sections[i + 1].center <= c) i++;
    const a = sections[i].seal;
    const bSec = sections[Math.min(i + 1, sections.length - 1)];
    const span = bSec.center - sections[i].center;
    const t = span > 0 ? MathUtils.clamp((c - sections[i].center) / span, 0, 1) : 0;
    const e = MathUtils.smootherstep(t, 0, 1);
    for (const k of KEYS) target[k] = MathUtils.lerp(a[k], bSec.seal[k], e);
  }

  let phone = false;
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    phone = w <= 760;
    // Desktop: the seal sits right of the text. Phone: above it.
    if (phone) camera.setViewOffset(w, h, 0, h * 0.22, w, h);
    else camera.setViewOffset(w, h, -w * 0.27, 0, w, h);
    camera.position.z = phone ? 6.2 / Math.min(1, camera.aspect * 1.45) : 6.2;
    camera.updateProjectionMatrix();
    measure();
    readScroll();
  }
  resize();
  addEventListener('resize', resize);
  addEventListener('scroll', readScroll, { passive: true });
  new ResizeObserver(() => { measure(); readScroll(); }).observe(document.body);

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mouse.tx = (e.clientX / innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  const cur = { ...target };
  let time = 0, last = performance.now();
  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    const still = reduceMotion.matches;
    if (!still) time += dt;
    const ease = still ? 1 : 1 - Math.exp(-dt * 3);
    for (const k of KEYS) cur[k] += (target[k] - cur[k]) * ease;
    const m = still ? 0 : 1 - Math.exp(-dt * 2.5);
    mouse.x += ((still ? 0 : mouse.tx) - mouse.x) * m;
    mouse.y += ((still ? 0 : mouse.ty) - mouse.y) * m;

    uniforms.uA.value = cur.a;
    uniforms.uB.value = cur.b;
    uniforms.uN.value = cur.n;
    uniforms.uM.value = cur.m;
    uniforms.uTwist.value = cur.twist;
    uniforms.uSpread.value = cur.spread;
    uniforms.uDepth.value = cur.depth;
    uniforms.uBands.value = cur.bands;
    uniforms.uTime.value = time;

    seal.scale.setScalar(cur.size * (phone ? 0.95 : 1));
    seal.rotation.x = cur.tilt + mouse.y * 0.18;
    seal.rotation.y = mouse.x * 0.22;
    seal.rotation.z = time * 0.025;

    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame((now) => { last = now; tick(now); });
}
