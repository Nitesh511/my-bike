import * as THREE from 'three';
import { studio } from './studio.js';
import { createBike } from './bike.js';

const $ = id => document.getElementById(id), stage = $('stage'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
// name: [heading from the rider's right in degrees, height angle, distance, target]
const VIEWS = { 'Three-quarter': [152, 3.5, 4.5, [.02, .62, 0]], Right: [0, 3, 4.6, [0, .62, 0]], Left: [180, 3, 4.6, [0, .62, 0]], Front: [90, 6, 4.7, [0, .64, 0]], Rear: [-90, 10, 4.9, [0, .64, 0]], Tank: [12, 24, 1.75, [.08, .88, 0]], Engine: [14, 6, 1.6, [.1, .42, 0]], Cockpit: [-84, 34, 1.75, [.26, 1.1, 0]] };
const START = 'Three-quarter', START_STEER = -38;       // opening pose: seen from the front left, bars on full left lock
const state = { view: START, steer: START_STEER, steered: false, spin: false, turn: false, guard: true };

async function start(saved) {
  Object.assign(state, saved || {});
  await new Promise(r => setTimeout(r, 30));            // let the page paint before the heavy work
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch { $('msg').textContent = 'This browser has 3D graphics (WebGL) switched off, so the model can’t be shown.'; return; }
  const sharp = Math.min(devicePixelRatio, 2); let quality = sharp; renderer.setPixelRatio(sharp); renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;   // shadows are redrawn only when a part moves
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, .05, 60), bike = createBike();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(studio(), .012).texture; scene.environmentIntensity = .95;
  const key = new THREE.DirectionalLight('#fff4e4', 1.55); key.position.set(1.4, 4.2, 2.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .004; key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 1.7, bottom: -1.7, near: 1, far: 9 });
  const fill = new THREE.DirectionalLight('#eef3ff', .7); fill.position.set(-.6, 2.4, -3.4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .34 })); floor.receiveShadow = true;
  // soft pool of shade under the tyres
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), rg = g.createRadialGradient(128, 128, 0, 128, 128, 128); rg.addColorStop(0, 'rgba(0,0,0,.5)'); rg.addColorStop(.5, 'rgba(0,0,0,.22)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.5, .75).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); pool.position.y = .002;
  scene.add(key, fill, floor, pool, bike.root);

  // Camera: input moves a goal, and the view glides towards it by elapsed time, so motion is even at any frame rate.
  const LOW = Math.PI * .497, goal = { theta: 0, phi: 1.4, radius: 5, x: 0, y: .6, z: 0, steer: 0 }, now = { ...goal }, KEYS = Object.keys(goal);
  let dirty = true, glide = 12, roll = 0, last = 0, busy = 0, slow = 16, frames = 0; const draw = () => { dirty = true; };
  const limit = () => { goal.phi = Math.min(LOW, Math.max(.06, goal.phi)); goal.radius = Math.min(12, Math.max(.55, goal.radius)); for (const [k, a, b] of [['x', -1.3, 1.3], ['y', .05, 1.4], ['z', -.6, .6]]) goal[k] = Math.min(b, Math.max(a, goal[k])); };
  const place = () => { camera.position.setFromSphericalCoords(now.radius, now.phi, now.theta).add(new THREE.Vector3(now.x, now.y, now.z)); camera.lookAt(now.x, now.y, now.z); bike.steer(-now.steer * Math.PI / 180); };
  const free = () => { if (state.view) { state.view = null; paint(); } };

  const paint = () => {
    document.querySelectorAll('#views button').forEach(b => b.setAttribute('aria-pressed', b.textContent === state.view));
    for (const k of ['spin', 'turn', 'guard']) $(k).setAttribute('aria-pressed', state[k]);
    $('steer').value = state.steer; goal.steer = state.steer; if (bike.guard.visible !== state.guard) { bike.guard.visible = state.guard; renderer.shadowMap.needsUpdate = true; } draw();
  };
  const go = (name, jump) => {
    const [a, e, d, t] = VIEWS[name], wide = name === 'Front' || name === 'Rear' ? 1 : 1.45, th = a * Math.PI / 180;
    state.view = name; if (!state.steered) state.steer = name === START ? START_STEER : 0;
    Object.assign(goal, { theta: now.theta + Math.atan2(Math.sin(th - now.theta), Math.cos(th - now.theta)), phi: Math.PI / 2 - e * Math.PI / 180, radius: d * Math.max(.84, wide / (stage.clientWidth / stage.clientHeight)), x: t[0], y: t[1], z: t[2] });
    glide = 5; limit(); paint(); if (jump || still) { Object.assign(now, goal); renderer.shadowMap.needsUpdate = true; }
  };

  // drag to turn, right-drag or two fingers to slide, wheel or pinch to zoom
  const el = renderer.domElement, fingers = new Map(); let speed = [0, 0], moved = 0;
  const slide = (dx, dy) => { const k = 2 * now.radius * Math.tan(camera.fov * Math.PI / 360) / stage.clientHeight, m = camera.matrixWorld.elements; goal.x -= (m[0] * dx - m[4] * dy) * k; goal.y -= (m[1] * dx - m[5] * dy) * k; goal.z -= (m[2] * dx - m[6] * dy) * k; };
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); speed = [0, 0]; glide = 20; if (!e.button) Object.assign(goal, { theta: now.theta, phi: now.phi }); stage.focus({ preventScroll: true }); });
  el.addEventListener('pointermove', e => {
    const p = fingers.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; if (!dx && !dy) return; const pts = [...fingers.values()];
    if (pts.length > 1) { const o = pts.find(q => q !== p), a = Math.hypot(p.x - o.x, p.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y); goal.radius *= a / Math.max(1, b); slide(dx / 2, dy / 2); }
    else if (e.buttons & 6 || e.shiftKey) slide(dx, dy);
    else { const k = 3.6 / Math.max(420, stage.clientHeight), dt = Math.max(4, e.timeStamp - moved) / 1000, mix = Math.min(1, dt / .05); goal.theta -= dx * k; goal.phi -= dy * k; speed = [speed[0] + (-dx * k / dt - speed[0]) * mix, speed[1] + (-dy * k / dt - speed[1]) * mix]; }
    moved = e.timeStamp; p.x = e.clientX; p.y = e.clientY; limit(); free(); draw();
  });
  const lift = e => { if (!fingers.delete(e.pointerId) || fingers.size) return; if (e.timeStamp - moved < 60 && !still) { const c = v => Math.max(-6, Math.min(6, v)) * .16; goal.theta += c(speed[0]); goal.phi += c(speed[1]); limit(); } glide = 7; speed = [0, 0]; draw(); };
  el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
  el.addEventListener('wheel', e => { e.preventDefault(); goal.radius *= Math.exp(Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * .0014); glide = 10; limit(); free(); draw(); }, { passive: false });
  stage.addEventListener('keydown', e => {
    const k = { ArrowLeft: [-.16, 0, 1], ArrowRight: [.16, 0, 1], ArrowUp: [0, -.1, 1], ArrowDown: [0, .1, 1], '+': [0, 0, .88], '=': [0, 0, .88], '-': [0, 0, 1.14] }[e.key];
    if (!k) return; e.preventDefault(); goal.theta += k[0]; goal.phi += k[1]; goal.radius *= k[2]; glide = 9; limit(); free(); draw();
  });

  $('views').innerHTML = Object.keys(VIEWS).map(v => `<button aria-pressed="false">${v}</button>`).join('');
  $('views').addEventListener('click', e => { if (e.target.matches('button')) { state.turn = false; go(e.target.textContent); } });
  for (const k of ['spin', 'turn', 'guard']) $(k).addEventListener('click', () => { state[k] = !state[k]; if (k === 'turn') state.view = null; paint(); });
  $('steer').addEventListener('input', e => { state.steer = +e.target.value; state.steered = true; glide = 14; paint(); });

  const size = () => {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); if (state.view) go(state.view, true); draw();
  };
  const theme = () => { scene.background = new THREE.Color(getComputedStyle(document.body).backgroundColor); draw(); };
  new ResizeObserver(size).observe(stage); new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);
  stage.prepend(renderer.domElement); theme(); size(); go(state.view || START, true); $('msg').remove();

  renderer.shadowMap.needsUpdate = true;
  renderer.setAnimationLoop(time => {
    const gap = time - last, dt = Math.min(.1, gap / 1000); last = time;
    if (state.turn && !fingers.size) goal.theta += dt * .35;
    let moving = state.spin || state.turn || fingers.size > 0; const k = 1 - Math.exp(-dt * glide);
    for (const n of KEYS) { const d = goal[n] - now[n]; if (Math.abs(d) < (n === 'steer' ? .02 : 1e-4)) { if (d) { now[n] = goal[n]; draw(); } continue; } now[n] += d * k; moving = true; draw(); if (n === 'steer') renderer.shadowMap.needsUpdate = true; }
    if (state.spin) { bike.roll(roll += dt * 5); draw(); }
    // on slower graphics, trade a little sharpness for smoothness while moving, then redraw at full sharpness at rest
    if (moving) { busy = time; if (gap < 200) slow += (gap - slow) * .12; if (++frames % 15 === 0) { const q = slow > 24 ? Math.max(.65, quality * .82) : slow < 17.5 ? Math.min(sharp, quality * 1.1) : quality; if (Math.abs(q - quality) > .02) renderer.setPixelRatio(quality = q); } }
    else if (quality < sharp && time - busy > 180) { renderer.setPixelRatio(quality = sharp); frames = 0; draw(); }
    if (dirty) { dirty = false; place(); renderer.render(scene, camera); }
  });
  return { camera, now, renderer };
}
window.claude?.hot?.snapshot?.(() => state);
window.claude?.hot?.ready ? window.claude.hot.ready(start) : (window.bikeViewer = start(window.claude?.hot?.data));
