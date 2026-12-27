// Hero Xpulse 200 4V, built part by part from the reference photos. Returns a group in metres:
// +x is forward, +y is up, +z is the rider's right, wheels resting on y = 0.
import * as THREE from 'three';
import { PX, V, smooth, planar, curve, loft, body, sweep, strip, skin, plate, circle, rod, tube, lathe, box, ball, mirror, pick, slab, round, taper, bakeShade, Part } from './kit.js';
import { makeTextures, LIV, GLYPH } from './livery.js';

const { PI, sin, cos, hypot, abs, min, max } = Math;
const FRONT = [706, 390], REAR = [198, 400];

function materials(T) {
  const M = (name, color, metalness, roughness, o = {}) => new (o.clearcoat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ name, color, metalness, roughness, ...o });
  const paint = { clearcoat: 1, clearcoatRoughness: .08 };
  const mats = {
    right: M('Livery right', '#fff', 0, .35, { map: T.right, ...paint }), left: M('Livery left', '#fff', 0, .35, { map: T.left, ...paint }),
    shroudR: M('Shroud right', '#fff', 0, .55, { map: T.right }), shroudL: M('Shroud left', '#fff', 0, .55, { map: T.left }),
    white: M('White paint', '#f1f2f3', 0, .35, paint), beak: M('Beak', '#fff', 0, .35, { map: T.beak, ...paint }), seat: M('Seat', '#fff', 0, .82, { map: T.seat }), pad: M('Tank pad', '#2e3033', 0, .8),
    black: M('Black plastic', '#1a1b1d', 0, .55), satin: M('Black metal', '#141517', .5, .42), dark: M('Engine black', '#1c1d1f', .4, .6), rubber: M('Rubber', '#191a1b', 0, .88), tread: M('Tyre tread', '#222325', 0, .92),
    grey: M('Graphite', '#4a4c50', .5, .45), silver: M('Silver', '#cfd1d4', .7, .4), alloy: M('Brushed alloy', '#c6c8cb', .7, .46), bar: M('Handlebar', '#c9cbce', .9, .3), chrome: M('Fork chrome', '#dfe1e3', 1, .16), steel: M('Steel', '#a2a4a7', .95, .3), disc: M('Brake disc', '#a9aaac', .9, .36),
    header: M('Exhaust header', '#7f6f5e', .85, .42), cat: M('Catalyst', '#96897a', .85, .44), orange: M('Reflector', '#ee5a0a', 0, .3, { emissive: '#7a2600', emissiveIntensity: .35 }), red: M('Tail lamp', '#b80d12', 0, .2, { emissive: '#7d0006', emissiveIntensity: .5, clearcoat: 1 }), hot: M('Red trim', '#d3161b', 0, .4), amber: M('Indicator bulb', '#ff9a3c', 0, .3, { emissive: '#a34a00', emissiveIntensity: .4 }),
    shell: M('Mirror shell', '#fff', 0, .4, { map: T.shell, clearcoat: .6 }), glass: M('Clear screen', '#eef3f6', 0, .05, { transparent: true, opacity: .26, side: THREE.DoubleSide, depthWrite: false }), lens: M('Indicator lens', '#f3e6d8', 0, .08, { transparent: true, opacity: .5, depthWrite: false }), mirror: M('Mirror glass', '#fff', .1, .04, { map: T.sky, clearcoat: 1 }),
    lamp: M('Headlamp', '#fff', .15, .18, { map: T.lamp, clearcoat: 1, clearcoatRoughness: .02 }), dash: M('Display', '#fff', 0, .2, { map: T.dash, clearcoat: 1 }), plate: M('Number plate', '#fff', 0, .5, { map: T.plate }), strip: M('Front strip', '#fff', 0, .4, { map: T.strip }), tankBlue: M('Blue paint', '#1c368a', .25, .32, paint), logo: M('Logo black', '#17181a', .1, .5), cap: M('Fuel cap', '#8d9094', .9, .3), key: M('Switch grey', '#6a6d71', 0, .5), stator: M('Stator cover', '#fff', .55, .4, { map: T.stator }), spoke: M('Spokes', '#d3d5d7', .6, .35), gold: M('Brass', '#c07a3a', .8, .4),
  };
  // real surfaces are never perfectly smooth: cast metal, moulded plastic, rubber, seat vinyl
  for (const [map, k, tile, names] of [[T.cast, .2, 11, 'alloy silver dark cat stator'], [T.fine, .4, 12, 'black shroudR shroudL pad grey'], [T.fine, .2, 14, 'satin rubber tread'], [T.hide, .3, 17, 'seat']]) for (const n of names.split(' ')) { mats[n].normalMap = map; mats[n].normalScale.setScalar(k); mats[n].userData.tile = tile; }
  mats.spoke.userData.open = true;                    // too thin for the contact shading to judge
  return mats;
}

export function createBike() {
  const m = materials(makeTextures()), liv = planar(...LIV);
  const root = new THREE.Group(); root.name = 'Hero Xpulse 200 4V'; root.scale.setScalar(PX);

  // bolt head standing proud of a side surface
  const bolt = (p, x, y, z, r = 3, s = 1, mat = m.steel) => { p.add(mat, lathe(V(x, y, z), V(x, y, z + s), [[0, -2], [r, -2], [r, .9], [r * .8, 1.5], [r * .5, 1.5], [r * .42, .7], [0, .7]], 18)); };

  // reverse the winding only, so a flat face can be seen from the other side
  const flip = g => { for (const a of Object.values(g.attributes)) { const s = a.itemSize, A = a.array; for (let i = 0; i < a.count; i += 3) for (let k = 0; k < s; k++) { const p = i * s + k, q = p + s; [A[p], A[q]] = [A[q], A[p]]; } } return g; };
  const X1 = new THREE.Vector3(1, 0, 0), Y1 = new THREE.Vector3(0, 1, 0), Z1 = new THREE.Vector3(0, 0, 1), dir = (x, y, z = 0) => new THREE.Vector3(x, y, z).normalize();
  // flanged hex bolt, or socket-head cap screw, standing on a surface at c with normal n
  const hexBolt = (p, c, n, r = 2.4, mat = m.steel) => p.add(mat, lathe(c, c.clone().add(n), [[0, 0], [r * 1.35, 0], [r * 1.3, r * .22], [r * .98, r * .3]], 24), lathe(c, c.clone().add(n), [[r, r * .2], [r, r * .95], [r * .8, r * 1.15], [0, r * 1.15]], 6, .3));
  const capBolt = (p, c, n, r = 2, mat = m.steel) => p.add(mat, lathe(c, c.clone().add(n), [[0, 0], [r, 0], [r, r * .9], [r * .85, r * 1.1], [r * .55, r * 1.1], [r * .5, r * .5], [0, r * .5]], 20));

  // ───────── wheels
  function wheel(name, [cx, cy], R, Rr, W, pitch, rear) {
    const w = new Part(name, V(cx, cy)), P = (a, r, z) => V(cx + r * cos(a), cy - r * sin(a), z), axis = [V(cx, cy, 0), V(cx, cy, 1)];
    const base = R - 3.4, rc = (base + Rr) / 2, h = (base - Rr) / 2, prof = [];
    for (let i = 0; i <= 36; i++) { const f = -PI * .9 + i / 36 * PI * 1.8; prof.push([rc + h * cos(f), W * sin(f) * (cos(f) < 0 ? .93 : 1)]); }
    w.add(m.rubber, lathe(...axis, prof, 110, .9));
    for (const s of [-1, 1]) w.add(m.rubber, lathe(...axis, [[rc + h * .1, s * (W - .3)], [rc + h * .06, s * (W + .5)], [rc - h * .02, s * (W + .5)], [rc - h * .06, s * (W - .3)]], 110));
    // tread blocks: [from, to] across the crown in degrees, height, angular width share, offset share
    const cols = [[-1, 27, 3.4, .62, 0], [32, 55, 3.4, .6, .3], [60, 84, 2.9, .66, .5]], step = 2 * PI / pitch, tri = [];
    const at = (a, f, lift) => P(a, rc + (h + lift) * cos(f), (W + lift) * sin(f));
    for (let i = 0; i < pitch; i++) for (const sgn of [1, -1]) for (const [f0, f1, lift, wd, off] of cols) {
      const skew = f => (abs(f) * .62 * 57.3 / 84) * step * 1.7, g = (f, e, l) => { const q = f * PI / 180; return at(i * step + (off + (sgn < 0 ? .5 : 0)) * step - skew(q) + e * wd * step * (l > 0 ? .46 : .54), sgn * q, l); };
      const N = 2; for (let k = 0; k < N; k++) {
        const a = f0 + (f1 - f0) * k / N, b = f0 + (f1 - f0) * (k + 1) / N, c = [g(a, -1, lift), g(a, 1, lift), g(b, 1, lift), g(b, -1, lift)], d = [g(a, -1, -.6), g(a, 1, -.6), g(b, 1, -.6), g(b, -1, -.6)];
        const Q = (p, q, r, s) => sgn > 0 ? tri.push(p, q, r, p, r, s) : tri.push(p, r, q, p, s, r);
        Q(...c); Q(d[0], c[0], c[3], d[3]); Q(c[1], d[1], d[2], c[2]); if (!k) Q(d[0], d[1], c[1], c[0]); if (k === N - 1) Q(c[3], c[2], d[2], d[3]);
      }
    }
    const tg = new THREE.BufferGeometry().setFromPoints(tri); tg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(tri.length * 2), 2)); tg.computeVertexNormals();
    { // make sure blocks face outwards
      const n = tg.attributes.normal, p = tg.attributes.position; let o = 0; const c = V(cx, cy);
      for (let i = 0; i < 6; i++) o += (p.getX(i) - c.x) * n.getX(i) + (p.getY(i) - c.y) * n.getY(i);
      if (o < 0) { const a = p.array; for (let i = 0; i < p.count; i += 3) for (let k = 0; k < 3; k++) [a[i * 3 + k], a[i * 3 + 3 + k]] = [a[i * 3 + 3 + k], a[i * 3 + k]]; tg.computeVertexNormals(); }
    }
    w.add(m.tread, tg);
    // rim, hub, spokes
    const rw = W * .8; w.add(m.satin, lathe(...axis, [[Rr + 4, -rw], [Rr + 5, -rw + 1.4], [Rr - .5, -rw + 2.5], [Rr - 3, -rw * .45], [Rr - 4.4, 0], [Rr - 3, rw * .45], [Rr - .5, rw - 2.5], [Rr + 5, rw - 1.4], [Rr + 4, rw], [Rr + .5, rw - .5], [Rr - 5, rw * .45], [Rr - 6.5, 0], [Rr - 5, -rw * .45], [Rr + .5, -rw + .5], [Rr + 4, -rw]], 96));
    const hz = rear ? 20 : 17, hr = rear ? 15 : 12;
    w.add(m.dark, lathe(...axis, [[0, -hz - 3], [hr * .8, -hz - 3], [hr + 3, -hz], [hr + 3, -hz + 3], [hr * .7, -hz + 7], [hr * .62, 0], [hr * .7, hz - 7], [hr + 3, hz - 3], [hr + 3, hz], [hr * .8, hz + 3], [0, hz + 3]], 40));
    for (let i = 0; i < 36; i++) {
      const a = (i + .5) / 36 * 2 * PI, s = i % 2 ? 1 : -1, t = i % 4 < 2 ? 1 : -1, A = P(a + t * .95, hr + 1.5, s * (hz - 1.5)), B = P(a, Rr - 4.8, s * 2);
      w.add(m.spoke, rod(A, B, .62, .62, 6)); w.add(m.satin, rod(B.clone().lerp(A, .055), B, .95, 1.3, 8));
    }
    w.add(m.gold, rod(P(-PI / 2, Rr - 6, 1), P(-PI / 2, Rr - 13, 1), 1)); w.add(m.rubber, rod(P(-PI / 2, Rr - 13, 1), P(-PI / 2, Rr - 17, 1), 1.3));
    // petal disc on the right
    const Rd = rear ? 40 : 49, z = rear ? 26 : 22, petals = rear ? 12 : 14, slots = [], rim = [];
    for (let i = 0; i < 168; i++) { const a = i / 168 * 2 * PI; rim.push([cx + (Rd - 1.6 + 1.6 * Math.tanh(2.2 * cos(a * petals))) * cos(a), cy + (Rd - 1.6 + 1.6 * Math.tanh(2.2 * cos(a * petals))) * sin(a)]); }
    for (let i = 0; i < petals * 2; i++) { const a = (i + .25) * PI / petals, r = Rd - (i % 2 ? 9.5 : 5), q = []; for (let k = 0; k < 10; k++) { const b = k / 10 * 2 * PI, u = 2.6 * cos(b), v = 1.15 * sin(b), c = a + .5; q.push([cx + r * cos(a) + u * cos(c + PI / 2) - v * sin(c + PI / 2), cy + r * sin(a) + u * sin(c + PI / 2) + v * cos(c + PI / 2)]); } slots.push(q); }
    w.add(m.disc, plate(rim, z, z + 1.6, { bevel: .3, holes: [circle(cx, cy, Rd - 13.5, 60), ...slots], seg: 1 }));
    const n = 6, win = [...Array(n).keys()].map(i => { const a = i / n * 2 * PI, q = [], r0 = Rd * .42, r1 = Rd - 17; for (let k = 0; k <= 8; k++) q.push([cx + r1 * cos(a - .32 + k * .08), cy + r1 * sin(a - .32 + k * .08)]); for (let k = 8; k >= 0; k--) q.push([cx + r0 * cos(a - .25 + k * .0625), cy + r0 * sin(a - .25 + k * .0625)]); return q; });
    w.add(m.satin, plate(circle(cx, cy, Rd - 12.5, 60), z - 1.2, z + .8, { bevel: .4, holes: win, seg: 1 }));
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * 2 * PI; bolt(w, cx + (Rd - 16) * cos(a), cy + (Rd - 16) * sin(a), z + 1.2, 2.3); }
    if (!rear) { // ABS tone ring
      const teeth = [...Array(48).keys()].map(i => circle(cx + 17.5 * cos(i / 48 * 2 * PI), cy + 17.5 * sin(i / 48 * 2 * PI), .62, 5));
      w.add(m.steel, plate(circle(cx, cy, 20, 48), z + 2.2, z + 3.2, { bevel: .2, holes: [circle(cx, cy, 13, 32), ...teeth], seg: 1 }));
    } else { // sprocket on the left
      const T = 40, out = []; for (let i = 0; i < T; i++) for (const [o, r] of [[-.3, 36.2], [-.12, 39], [.12, 39], [.3, 36.2]]) { const a = (i + o) / T * 2 * PI; out.push([cx + r * cos(a), cy + r * sin(a)]); }
      const hs = [...Array(5).keys()].map(i => circle(cx + 24 * cos(i * 1.2566), cy + 24 * sin(i * 1.2566), 6.4, 20));
      w.add(m.steel, plate(out, -29.5, -27.8, { bevel: .2, holes: [circle(cx, cy, 11, 32), ...hs], seg: 1 }));
      w.add(m.dark, lathe(V(cx, cy, -20), V(cx, cy, -30), [[0, 0], [17, 0], [17, 6], [13, 9.5], [0, 9.5]], 36));
      for (let i = 0; i < 5; i++) bolt(w, cx + 16 * cos(i * 1.2566 + .63), cy + 16 * sin(i * 1.2566 + .63), -29.6, 2, -1);
    }
    return w;
  }

  // ───────── body: tank, seat, side panels, tail
  const B = new Part('Bodywork');
  const tankTop = [[367, 243], [380, 230], [396, 208], [418, 172], [440, 158.5], [460, 151.5], [482, 146], [510, 147.5], [535, 150.5], [553, 155], [561, 168], [569, 188], [575, 206]];
  const tank = body({ top: tankTop, bot: [[367, 244], [400, 247], [430, 250], [472, 254.5], [505, 257], [525, 255], [542, 249], [556, 236], [567, 222], [575, 209]], w: [[367, 38], [395, 42], [420, 45], [455, 51], [495, 56.5], [525, 56.5], [550, 50], [566, 41], [575, 32]], p: 2.65, widest: .6, n: 110, m: 72, uv: liv, crease: .8 });
  B.add(m.right, pick(tank, c => c.z >= 0)); B.add(m.left, pick(tank, c => c.z < 0));
  // raised centre section of the tank, with the filler cap set into it
  { const top = curve([[434, 162.5], [446, 155.8], [462, 149.6], [478, 145.2], [486, 144.2], [510, 145.8], [535, 148.8], [552, 153.2], [558, 157.5]]), w = curve([[434, 17], [446, 20], [466, 24], [490, 27], [520, 26], [545, 21], [558, 15]]), rings = [];
    for (let i = 0; i <= 60; i++) { const x = 434 + 124 * i / 60, y = top(x), h = w(x); rings.push([[-h - 6, 16], [-h - 2.2, 5], [-h - .6, 2.4], [-h + 1.4, 1], [-h + 4, .55], [-h * .5, .12], [0, 0], [h * .5, .12], [h - 4, .55], [h - 1.4, 1], [h + .6, 2.4], [h + 2.2, 5], [h + 6, 16]].map(([z, d]) => V(x, y + d, z))); }
    B.add(m.tankBlue, loft(rings, { crease: 1 }));
    const n = dir(.095, 1), o = V(511, 145.6), f = new THREE.Vector3().crossVectors(n, Z1).normalize(), on = (a, z, h = 0) => o.clone().addScaledVector(f, a).addScaledVector(n, h).add(new THREE.Vector3(0, 0, z));
    B.add(m.satin, lathe(o, o.clone().add(n), [[17, -2], [17, .5], [16.3, 1.3], [12.6, 1.6], [12.2, .9], [12.2, -1]], 64));
    B.add(m.cap, lathe(o, o.clone().add(n), [[0, 2.7], [6, 2.6], [10.4, 2.1], [11.6, 1.2], [11.6, -1]].reverse(), 56));
    for (let i = 0; i < 6; i++) { const a = i * PI / 3 + .26; capBolt(B, on(14.5 * cos(a), 14.5 * sin(a), 1.2), n, 1.25); }
    B.add(m.satin, slab(on(0, 0, 2.3), f, dir(0, 0, -1), round([[-9, -3.2], [4, -3.6], [6, 0], [4, 3.6], [-9, 3.2]], 2), 1.7, { bevel: .5 }), rod(on(-9.5, -4, 2.4), on(-9.5, 4, 2.4), 1.1)); B.add(m.steel, lathe(on(0, 0, 3.8), on(0, 0, 5), [[0, 0], [2.3, 0], [2.2, .5], [0, .5]], 24)); B.add(m.logo, box(on(0, 0, 4.4), 3, .3, .6)); }
  // ribbed pad between the seat nose and the raised section
  B.add(m.pad, body({ top: [[415, 173], [420, 166.8], [430, 160], [441, 155.4], [445, 155.8]], bot: [[415, 178], [430, 172], [445, 166]], w: [[415, 16], [430, 17.5], [441, 17], [445, 15]], p: 6, n: 24, m: 40 })); for (let i = 0; i < 4; i++) { const x = 425 + i * 4.6, t = curve([[415, 173], [420, 166.8], [430, 160], [441, 155.4]]); B.add(m.logo, rod(V(x, t(x) - .1, -12), V(x, t(x) - .1, 12), .55, .55, 8)); }
  const seatTop = [[168, 174], [172, 168.5], [180, 165.5], [195, 166.5], [225, 172], [250, 177.5], [263, 182], [280, 189.5], [305, 196.5], [330, 199.5], [352, 200], [372, 197.5], [390, 189], [404, 177], [411, 171.4], [416, 169.4], [420, 169.2], [422, 171.5]];
  B.add(m.seat, body({ top: seatTop, bot: [[168, 177], [185, 197], [200, 206], [215, 214], [250, 226], [283, 236.5], [310, 242], [345, 246], [366, 244.5], [380, 229], [396, 207], [418, 177], [422, 173]], w: [[168, 26], [185, 34], [230, 40], [290, 45], [335, 44], [365, 36], [390, 29], [408, 23.5], [416, 20], [420, 17], [422, 14]], p: 3.6, widest: .56, n: 110, m: 64, uv: planar(160, 160, 420, 260), crease: .8 }));
  // white side panel, dark shroud, "Hero" tail panel — both sides
  const sp = skin({ top: [[282, 235], [310, 242], [345, 246.5], [366, 245], [400, 248], [432, 251]], bot: [[282, 238], [290, 270], [305, 287], [331, 315], [345, 325.5], [378, 331], [396, 321], [412, 290], [432, 252]], z: (u, v) => 44 + 3.5 * u + 5.5 * sin(PI * min(1, v * 1.05)) - 6 * max(0, v - .7), th: 2.5, n: 60, m: 14, uv: liv });
  const sh = skin({ top: [[373, 291], [378, 284], [428, 248.5], [471, 251.5], [474, 254]], bot: [[373, 292.5], [396, 321.5], [433, 302], [474, 256]], z: (u, v) => 52.5 - 2.5 * u + 3 * sin(PI * v) + 2 * sin(PI * u), th: 5, n: 50, m: 10, uv: liv });
  const tp = skin({ top: [[207, 223], [223, 212.5], [283, 235], [291, 268.5]], bot: [[207, 224.5], [221, 246], [256, 267], [291, 270]], z: (u, v) => 43 + 3 * u + 3.5 * sin(PI * v), th: 2.5, n: 40, m: 10, uv: liv });
  for (const [g, r, l] of [[sp, m.right, m.left], [sh, m.shroudR, m.shroudL], [tp, m.right, m.left]]) { B.add(r, g); B.add(l, mirror(g)); }
  for (const s of [1, -1]) { bolt(B, 406.5, 301.5, s * 56.5, 4.6, s, m.grey); bolt(B, 406.5, 301.5, s * 57, 2.6, s); bolt(B, 232.5, 235.5, s * 47.8, 2.6, s, m.grey); bolt(B, 268.5, 255.5, s * 49, 2.6, s, m.grey); }
  // tail unit
  B.add(m.black, body({ top: [[127, 184], [135, 180.5], [160, 176], [190, 190], [214, 205]], bot: [[127, 197], [145, 206], [175, 214], [214, 222]], w: [[127, 30], [150, 35], [214, 39]], p: 4, n: 30, m: 40 }));
  B.add(m.red, body({ top: [[120.5, 189], [124, 185.5], [136, 181.5]], bot: [[120.5, 190.5], [126, 196], [137, 198]], w: [[120.5, 22], [126, 26.5], [137, 28]], p: 3.4, n: 14, m: 40 }));
  B.add(m.black, body({ top: [[80, 224], [84, 217], [97, 210.5], [125, 206.5], [160, 205], [215, 210], [235, 222]], bot: [[80, 236], [100, 239], [130, 236], [175, 233.5], [215, 236], [235, 236]], w: [[80, 29], [95, 35], [130, 39], [235, 38]], p: 3.6, n: 40, m: 40 }));
  B.add(m.black, sweep([[92, 234, 0, 27, 12], [82, 254, 0, 24, 8.5], [68, 281, 0, 21, 5], [50, 308, 0, 21, 3], [42, 319, 0, 22, 1.8], [29, 329, 0, 23, 1.5]], { p: 4.5, sub: 6 }));
  B.add(m.black, plate([[62, 224], [66, 222.5], [118, 228], [116, 242], [98, 240], [66, 233], [62, 231.5]], -14, 14, { bevel: 1.5 }));
  { // number plate hanging off the tail
    const a = V(71, 243), b = V(55, 275), d = b.clone().sub(a), n = new THREE.Vector3(d.y, -d.x, 0).normalize(), c = a.clone().add(b).multiplyScalar(.5), L = d.length();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), d.clone().normalize().negate(), new THREE.Vector3(0, 0, 1).cross(d.clone().normalize().negate())));
    B.add(m.plate, new THREE.PlaneGeometry(70, L).applyQuaternion(q).translate(c.x - .9, c.y, 0)); B.add(m.white, new THREE.BoxGeometry(70.5, L + .5, 1.2).applyQuaternion(q).translate(c.x, c.y, 0));
    B.add(m.red, box(V(75, 239), 2.5, 13, 24, 0, 1)); B.add(m.satin, rod(V(82, 251), V(71, 256), 5, 4), box(V(76, 238), 3, 16, 28));
  }
  // rear indicators
  const indicator = (P, x, y, z0) => { for (const s of [1, -1]) { P.add(m.black, rod(V(x, y, s * z0), V(x, y, s * (z0 + 16)), 3, 2.5), ball(V(x + 1.5 * (P === B ? 1 : -1), y, s * (z0 + 26)), 5, 5.5, 13)); P.add(m.amber, ball(V(x + (P === B ? -2 : 2), y, s * (z0 + 26)), 3, 3, 5)); P.add(m.lens, ball(V(x + (P === B ? -2 : 2), y, s * (z0 + 27)), 6, 6.2, 13.5)); } };
  indicator(B, 110, 238, 28);
  // grab rails and rack
  const rail = plate([[112, 165.5], [126, 166], [150, 171], [172, 178], [188, 187], [200, 200], [214, 217], [206, 220.5], [194, 221.5], [184, 218.5], [172, 211.5], [146, 196], [141, 191], [139, 178], [113, 169.5]], 43, 49, { bevel: 1.8, holes: [[[143, 179], [160, 183.5], [174, 189.5], [184, 199.5], [189.5, 213], [186, 213.5], [170, 205], [150, 192.5], [146, 189]]], crease: .7 });
  B.both(m.silver, rail);
  B.add(m.satin, tube([V(170, 172, 40), V(135, 165, 40), V(115, 163.5, 34), V(112, 163.5, 20), V(112, 163.5, -20), V(115, 163.5, -34), V(135, 165, -40), V(170, 172, -40)], 2.5, { seg: 70, tension: .3 }), plate([[116, 160], [134, 161], [164, 166.5], [164, 169], [134, 164], [116, 163]], -27, 27, { bevel: .8 }), box(V(140, 166), 3, 3, 80), box(V(162, 169.5), 3, 3, 80));
  for (let i = -2; i <= 2; i++) B.add(m.grey, box(V(138, 161.3, i * 10), 34, 1.2, 4, -.08));

  // ───────── frame and engine-bay structure
  const F = new Part('Frame');
  F.add(m.black, body({ top: [[212, 214], [285, 236], [365, 249], [430, 252], [468, 256]], bot: [[212, 232], [240, 256], [290, 280], [330, 318], [370, 326], [425, 316], [468, 262]], w: [[212, 34], [300, 38], [420, 34], [468, 24]], p: 4, linear: true, n: 40, m: 32 }));
  F.add(m.satin, lathe(V(566, 142), V(591, 193), [[0, 0], [11, 0], [11, 8], [9.5, 11], [9.5, 46], [11, 49], [11, 57], [0, 57]], 28)); // headstock
  F.add(m.satin, tube([V(578, 178), V(561, 225), V(541, 285), V(524, 338), V(520, 385), V(508, 409)], 5.5));
  F.both(m.satin, tube([V(574, 164, 5), V(545, 185, 20), V(480, 220, 26), V(420, 250, 28), V(392, 300, 32), V(385, 385, 33), V(396, 412, 30)], 4.6), tube([V(576, 176, 5), V(552, 240, 22), V(532, 290, 27), V(516, 332, 27), V(508, 350, 26)], 3.6), tube([V(400, 262, 34), V(330, 256, 36), V(240, 222, 34), V(150, 194, 30)], 4), tube([V(395, 330, 34), V(330, 300, 36), V(260, 238, 35)], 3.6), tube([V(396, 412, 30), V(430, 417, 26), V(500, 414, 20), V(508, 409, 6)], 4));
  // rider footrest hangers
  F.both(m.black, plate([[349, 364], [357, 354], [386, 350], [392, 363], [400, 368], [402, 398], [408, 414], [393, 418], [378, 404], [364, 382], [350, 372]], 38, 43, { bevel: 1.5 }), plate([[354, 366], [362, 359], [384, 360], [377, 378]], 42, 46, { bevel: 1.2 }));
  for (const s of [1, -1]) { bolt(F, 395, 370, s * 43, 5, s); bolt(F, 395, 408, s * 43, 4.2, s); }
  F.both(m.satin, rod(V(395, 398, 42), V(395, 398, 58), 4), box(V(395, 398, 75), 17, 5, 34, 0, 2)); for (let i = 0; i < 6; i++) F.both(m.steel, box(V(395, 394.5, 62 + i * 5.2), 16, 2.6, 1.4));
  F.both(m.satin, tube([V(352, 366, 42), V(328, 372, 50), V(312, 366, 53), V(300, 352, 54)], 2.6, { tension: .2 }), tube([V(300, 352, 54), V(328, 356, 50), V(352, 360, 42)], 2.2), rod(V(303, 356, 54), V(301, 352, 64), 3)); F.both(m.grey, box(V(297, 351, 67), 34, 5, 11, -.75, 2));
  // shock, coil and air box side
  F.add(m.steel, rod(V(348, 300), V(362, 376), 4)); { const p = []; for (let i = 0; i <= 160; i++) { const t = i / 160, a = t * 2 * PI * 7.5; p.push(V(348.5 + 12 * t + 9.5 * cos(a), 306 + 58 * t, 9.5 * sin(a))); } F.add(m.satin, tube(p, 1.9, { seg: 260, rad: 8 })); }
  F.add(m.grey, box(V(397, 335, 30), 22, 9, 10, .1, 3)); F.add(m.satin, box(V(360, 345, -10), 40, 40, 22, .1, 4));
  // bash plate
  F.add(m.silver, plate([[432, 418], [448, 415], [497, 413], [513, 418], [522, 430], [432, 428.5]], 30, 32.5, { bevel: .6 }), plate([[432, 418], [448, 415], [497, 413], [513, 418], [522, 430], [432, 428.5]], -32.5, -30, { bevel: .6 }), box(V(476, 428.5), 88, 2, 63, -.017), strip({ path: [[518, 430], [527, 408], [535, 380]], hw: u => 32 - 12 * u, th: 2, side: -1 }));
  F.add(m.black, ...[0, 1, 2].flatMap(i => [box(V(526.5 + i * 2.6, 407 - i * 7, 0), 2.2, 2.6, 26, -.3)]));
  // side stand and gear lever (left), brake pedal (right)
  F.add(m.satin, tube([V(398, 418, -38), V(360, 424, -44), V(310, 427, -50)], 3.2), box(V(308, 427, -52), 14, 3, 12, 0, 1), tube([V(396, 418, -44), V(420, 412, -50), V(450, 398, -52)], 2.2), rod(V(450, 398, -52), V(450, 398, -66), 3.4));
  F.add(m.satin, tube([V(390, 400, 46), V(400, 420, 48), V(418, 421, 50), V(440, 410, 52), V(460, 404, 53)], 4.2, { tension: .4 }), tube([V(458, 404, 53), V(462, 388, 54), V(466, 385, 54), V(470, 390, 54), V(470, 405, 53)], 1.2)); F.add(m.grey, box(V(464, 403, 57), 14, 3.5, 13, .1, 1));
  // oil cooler on the left
  { const c = V(553, 309, -52), r = -.31; F.add(m.satin, box(c, 7, 78, 31, r, 1), box(c.clone().add(new THREE.Vector3(12, 39, 0)), 10, 6, 33, r, 2), box(c.clone().add(new THREE.Vector3(-12, -39, 0)), 10, 6, 33, r, 2)); for (let i = -14; i <= 14; i++) F.add(m.grey, box(c.clone().add(new THREE.Vector3(-i * 2.5 * sin(r) , i * 2.5 * cos(r), 0)), 9, .8, 29, r)); F.add(m.rubber, tube([V(560, 274, -40), V(545, 280, -30), V(520, 300, -30), V(505, 330, -34)], 2.2), tube([V(541, 346, -40), V(525, 350, -34), V(505, 352, -36)], 2.2)); }
  // horn, hoses
  F.add(m.black, lathe(V(548, 268, 14), V(560, 272, 14), [[0, 0], [9, 0], [10, 3], [9, 6], [0, 7]], 24)); F.add(m.rubber, tube([V(568, 205, 12), V(548, 260, 26), V(526, 320, 30), V(480, 330, 32), V(455, 326, 22), V(436, 318, 6)], 1.5), tube([V(566, 210, -10), V(540, 262, -26), V(500, 300, -32), V(465, 320, -34)], 1.5));

  // ───────── engine
  const E = new Part('Engine');
  E.add(m.dark, plate([[408, 352], [425, 340], [455, 334], [490, 338], [506, 356], [508, 382], [497, 402], [480, 411], [420, 411], [406, 396], [402, 372]], -36, 38, { bevel: 4, seg: 3 }));
  // right-hand casing: stepped casting with bolt bosses, an open pocket for the clutch arm and a bevelled round cover
  const CX = 450, CY = 367.5, zf = dir(0, 0, 1), caseR = round([[408, 372], [411, 354], [420, 344], [434, 337], [458, 335], [484, 338], [494, 352], [503, 356], [507, 372], [500, 386], [486, 392], [478, 404], [440, 406], [424, 402], [412, 390]], 2);
  const pocket = round([[484, 364], [492, 361], [498, 364], [497, 372], [489, 380], [482, 389], [475, 388], [480, 379], [483, 372]], 2);
  E.add(m.logo, plate(caseR.map(([x, y]) => [457 + (x - 457) * 1.012, 371 + (y - 371) * 1.012]), 34, 36, { bevel: .3 }));
  E.add(m.alloy, plate(caseR, 35.5, 42.5, { bevel: 2, seg: 4, holes: [pocket], crease: .8 }));
  E.add(m.alloy, plate(round([[452, 339], [480, 342.5], [490, 354], [482, 356], [468, 348], [455, 343.5]], 2), 41, 45.5, { bevel: 1.6, seg: 4, crease: .8 }), plate(round([[482, 358], [501, 358.5], [502, 362], [484, 362.5]], 2), 41, 44.5, { bevel: 1.2, seg: 3, crease: .8 }), plate(round([[472, 386], [477, 390], [476, 400], [470, 402], [468, 390]], 2), 41, 44, { bevel: 1.2, seg: 3, crease: .8 }));
  for (const y of [396, 399.6]) E.add(m.alloy, plate(round([[432, y - 1], [468, y - 1], [468, y + .6], [434, y + .6]], 1), 41.5, 43.6, { bevel: .7 }));
  E.add(m.alloy, lathe(V(CX, CY, 41), V(CX, CY, 60), [[31.5, 0], [31, 3], [29.6, 5], [28, 5.6], [27.2, 5], [27, 1.5]], 80, .8)); E.add(m.logo, lathe(V(CX, CY, 41), V(CX, CY, 60), [[27.4, 2], [25.4, 2]], 60));
  E.add(m.alloy, lathe(V(CX, CY, 41), V(CX, CY, 60), [[26, 0], [26, 6.2], [25.3, 7.8], [23.8, 8.8], [12, 9.4], [0, 9.6]], 80, .8));
  { const R = 24.4, a = t => [CX + R * cos(t), CY + R * sin(t)], arc = (t0, t1, n) => [...Array(n + 1).keys()].map(i => a(t0 + (t1 - t0) * i / n));   // raised band carrying the name
    E.add(m.alloy, plate([...arc(-2.91, -3.42, 6), [462, 383], ...arc(.68, .5, 2), [466.5, 374], [466.5, 361], ...arc(-.42, -.62, 2), [461, 353.5]], 49, 52.2, { bevel: 1.1, seg: 4, crease: .7 }));
    E.add(m.alloy, plate([[468, 361.5], ...arc(-.24, .3, 8), [468, 373.5]], 48.5, 51.4, { bevel: .9, seg: 3, crease: .7 }));
    const Lz = 52.1, st = (x0, y0, x1, y1) => { const L = hypot(x1 - x0, y1 - y0) + 1; E.add(m.logo, box(V((x0 + x1) / 2, (y0 + y1) / 2, Lz + .3), L, 1.15, .9, -Math.atan2(y1 - y0, x1 - x0))); }, h = 5.6, x0 = 440.5, y0 = 370.6;
    [...'Hero'].forEach((c, i) => GLYPH[c].forEach(q => { const p = q.split(' ').map(k => k.split(',').map(Number)); for (let k = 1; k < p.length; k++) { const f = ([u, v]) => [x0 + i * 5.7 + u * 4.1, y0 - v * h]; st(...f(p[k - 1]), ...f(p[k])); } }));
    for (const q of [[[432, 363.8], [434.2, 365.4], [434.2, 371.6], [432, 369.8]], [[435.6, 364], [437.6, 364.2], [437.6, 366.2], [435.6, 367.4]], [[435.6, 369], [437.6, 368], [437.6, 371]]]) E.add(m.logo, plate(q, Lz - .2, Lz + .8, { bevel: .15, seg: 1 })); }
  for (const [x, y] of [[414, 356], [425, 344], [441, 338.6], [461, 337.6], [480, 340.6], [496, 354], [503.5, 372], [497, 384.5], [479, 400], [457, 403], [437, 403], [421, 397.5], [411.5, 376]]) { E.add(m.alloy, lathe(V(x, y, 38), V(x, y, 50), [[4.4, 0], [4, 5.2], [3.6, 6], [0, 6]], 28, .7)); hexBolt(E, V(x, y, 43.9), zf, 1.9); }
  // clutch arm and its cable end inside the pocket, oil filler, breather cap
  E.add(m.steel, lathe(V(491, 368, 38.5), V(491, 368, 50), [[4, 0], [4, 3], [2.6, 3.4], [2.6, 6], [0, 6]], 28)); E.add(m.satin, plate(round([[488, 366], [494, 366], [493, 372], [483, 386], [479, 385], [486, 374]], 2), 41, 43, { bevel: .6 })); E.add(m.rubber, tube([V(480, 385, 42), V(474, 393, 46), V(468, 404, 44)], 1.3)); E.add(m.steel, rod(V(482, 394, 45), V(497, 409, 40), 1));
  E.add(m.alloy, lathe(V(446, 325, 22), V(446, 325, 40), [[0, 0], [13, 0], [13, 11], [11.4, 13.4], [8, 14.2], [0, 14.6]], 44, .8)); hexBolt(E, V(457, 331, 34), zf, 2.1); hexBolt(E, V(434, 331, 34), zf, 2.1); E.add(m.steel, rod(V(458, 332, 38), V(484, 332.5, 38), 1.1), rod(V(467, 332.2, 38), V(477, 332.4, 38), 2.2)); E.add(m.rubber, tube([V(434, 318, 38), V(428, 342, 48), V(425, 364, 50), V(420, 382, 47), V(411, 396, 38), V(404, 402, 24)], 1.7), tube([V(440, 312, 36), V(432, 338, 47), V(429.5, 360, 50), V(424, 383, 47), V(415, 399, 38), V(408, 405, 24)], 1.3));
  // left covers
  E.add(m.dark, plate([[404, 358], [418, 350], [444, 348], [452, 360], [452, 392], [440, 402], [412, 400], [402, 386]], -46, -35, { bevel: 3, seg: 3 }), lathe(V(422, 374, -45), V(422, 374, -52), [[0, 0], [17, 0], [17, 2.5], [14, 5.5], [11, 5.5], [10, 4], [0, 4]], 40));
  E.add(m.alloy, lathe(V(469, 374, -34), V(469, 374, -56), [[0, 0], [28, 0], [28, 12], [26, 17], [23.5, 18.5], [0, 18.5]], 56), plate([[446, 350], [441, 334], [452, 329], [463, 340], [488, 350], [488, 366], [452, 366]], -48, -34, { bevel: 3, seg: 3 }));
  E.add(m.stator, new THREE.CircleGeometry(23, 48).rotateY(PI).translate(V(469, 374).x, V(469, 374).y, -52.8));
  for (const a of [.5, 1.5, 2.6, 3.7, 4.8, 5.8]) bolt(E, 469 + 27 * cos(a), 374 + 27 * sin(a), -47, 2, -1);
  // cylinder: fins stacked along an axis leaning forward
  const lean = -.2, C = t => V(483 + 14 * t, 337 - 72 * t), fin = (t, w, d, h = 1.3, mat = m.dark) => E.add(mat, box(C(t), w, h, d, lean, min(h * .45, 3)));
  E.add(m.dark, box(C(.3), 38, 50, 44, lean, 3)); for (let i = 0; i < 12; i++) fin(.04 + i * .052, 56 - (i > 9 ? 3 : 0), 62);
  E.add(m.dark, box(C(.77), 54, 20, 56, lean, 4)); E.add(m.silver, box(C(.69), 58, 3, 60, lean, 1.2)); E.add(m.silver, box(C(.95), 44, 15, 62, lean, 4), box(C(.83), 57, 3, 60, lean, 1.2)); E.add(m.dark, box(C(1.08), 52, 5, 57, lean, 2), box(C(.95), 52, 11, 50, lean, 3));
  for (const s of [1, -1]) for (let i = -2; i < 3; i++) { const c = C(.95); E.add(m.dark, box(new THREE.Vector3(c.x + i * 8, c.y + i * -1.6, s * 31), 1.6, 13, 1.4, lean)); }
  E.add(m.hot, sweep([[499, 277, 33, 3, 3], [494, 287, 35, 3.6, 3.6], [489, 298, 33, 3, 3]], { p: 2 })); E.add(m.gold, box(V(503, 270, 33), 6, 4, 4, .5, 1)); E.add(m.rubber, tube([V(500, 275, 33), V(508, 262, 30), V(500, 250, 20)], 1.3));
  // throttle body and intake
  E.add(m.satin, rod(V(474, 286), V(444, 296), 11, 12), rod(V(444, 296), V(420, 300), 14, 16)); E.add(m.silver, box(V(444, 292, 14), 15, 16, 12, .3, 3), lathe(V(444, 292, 19), V(444, 292, 30), [[0, 0], [7, 0], [7, 3], [3, 5], [0, 5]], 20)); E.add(m.satin, rod(V(450, 296, 26), V(476, 284, 30), 5, 4));

  // ───────── exhaust
  const X = new Part('Exhaust');
  X.add(m.header, tube([V(514, 306, 6), V(530, 307, 14), V(541, 318, 26), V(544, 332, 33), V(540, 347, 36)], 6.8, { seg: 50, rad: 18 }), lathe(V(518, 306, 8), V(526, 306, 12), [[0, 0], [10, 0], [10, 3], [0, 3]], 24));
  X.add(m.cat, lathe(V(541, 344, 36), V(511, 414, 36), [[0, 0], [7.5, 0], [8.5, 2], [14, 8], [14.5, 11], [14.5, 60], [13.5, 64], [8, 71], [7, 75], [0, 75]], 36)); X.add(m.alloy, plate([[533, 360], [537, 358.5], [539, 362], [526, 392], [522, 393.5], [520, 390]], 49, 51.5, { bevel: 1 })); bolt(X, 532, 364, 51.5, 2.6); bolt(X, 523, 389, 51.5, 2.6);
  X.add(m.header, tube([V(511, 409, 34), V(496, 411, 22), V(460, 413, 19), V(425, 417, 25), V(398, 421, 32), V(362, 419, 37), V(338, 409, 45), V(324, 393, 52), V(318, 375, 57), V(312, 352, 61)], 7, { seg: 90, rad: 18 }));
  const can = [[136, 271, 62, 20, 14], [146, 272, 62, 24, 23.5], [170, 276, 62, 25.5, 26], [200, 288, 62, 25.5, 26.5], [240, 304, 62, 25, 26], [285, 323, 61, 23, 23], [308, 334, 60, 19, 18], [318, 345, 59, 12, 12]];
  X.add(m.black, sweep(can, { p: 3, m: 44, sub: 5 }));
  X.add(m.silver, sweep([[133.5, 271, 62, 17, 12.5], [135, 271, 62, 21, 17], [150, 272.5, 62, 25.5, 24.5], [161, 274, 62, 26.6, 27]], { p: 3, m: 44, sub: 5 }), sweep([[131, 271, 62, 8.5, 9], [134, 271, 62, 9, 9.5]], { p: 3 })); X.add(m.satin, rod(V(130, 271, 62), V(138, 272, 62), 6, 6)); 
  { // heat shield wraps the outside of the can
    const cx = can.map(c => c[0]), cy = curve(can.map(c => [c[0], c[1]])), hh = curve(can.map(c => [c[0], c[4]])), hw = curve(can.map(c => [c[0], c[3]]));
    const zc = (x, y, o) => { const t = min(1, abs(y - cy(x)) / (max(25, hh(x)) * 1.16)); return 62 + (max(23.5, hw(x)) + o) * (1 - .62 * t ** 3.2); };
    X.add(m.silver, skin({ top: [[174, 247], [179, 246.5], [240, 274], [307, 303]], bot: [[174, 252], [181, 281], [254, 325], [262, 325], [307, 305]], z: (u, v, x, y) => zc(x, y, 4), th: 3, n: 60, m: 20, crease: .7 }));
    X.add(m.satin, skin({ top: [[222, 285.5], [258, 301]], bot: [[222, 286.5], [248, 305.5], [258, 302]], z: (u, v, x, y) => zc(x, y, 4) + .5, th: 1, n: 16, m: 4 }));
    for (const [x, y] of [[199, 274.5], [260.5, 310.5]]) { bolt(X, x, y, zc(x, y, 4), 4.8, 1, m.grey); bolt(X, x, y, zc(x, y, 4) + .8, 3.2); }
  }
  X.add(m.black, skin({ top: [[262, 326], [300, 307], [310, 306], [324, 325], [331, 358], [337, 394]], bot: [[262, 330], [288, 345], [300, 374], [313, 398], [337, 396]], z: (u, v) => 70 - 9 * u + 4 * sin(PI * v), th: 7, n: 40, m: 10, crease: .7 })); bolt(X, 309.5, 331, 71, 2.8); bolt(X, 323, 369, 68, 2.8); X.add(m.satin, box(V(299, 320, 71.5), 15, 2.2, 1.5, .5));

  // ───────── swingarm, chain, rear brake
  const S = new Part('Swingarm');
  const arm = plate([[168, 402.5], [306, 378], [345, 371], [388, 372], [388, 390], [345, 392], [313, 394], [171, 417.5]], 32, 40, { bevel: 1.5 }); S.both(m.alloy, arm); S.add(m.alloy, box(V(338, 382), 18, 18, 62, 0, 3)); S.add(m.satin, rod(V(384, 381, -44), V(384, 381, 44), 5));
  for (const s of [1, -1]) { S.add(m.steel, lathe(V(...REAR, s * 38), V(...REAR, s * 48), [[0, 0], [7, 0], [7, 3], [5, 3.5], [5, 8], [0, 8]], 6, .3), box(V(196, 408.5, s * 40.5), 24, 11, 2, .17, 1)); }
  S.add(m.satin, rod(V(...REAR, -40), V(...REAR, 40), 3));
  S.add(m.satin, box(V(203, 366, 30), 26, 22, 14, .1, 3), plate([[182, 372], [228, 372], [250, 380], [252, 392], [216, 400], [190, 396]], 27, 31, { bevel: 1 })); S.add(m.black, box(V(203, 363, 37), 18, 12, 5, .1, 2)); S.add(m.rubber, tube([V(212, 362, 34), V(260, 368, 38), V(330, 372, 40), V(372, 392, 42)], 1.5));
  S.add(m.black, mirror(skin({ top: [[165, 342], [172, 341], [250, 334], [330, 332], [352, 346]], bot: [[165, 345], [178, 351], [250, 346], [300, 356], [352, 372]], z: (u, v) => 39 - 3 * (1 - v), th: 3, n: 30, m: 4 })), strip({ path: [[165, 342], [250, 334], [330, 332]], hw: () => 7, th: 1.5, n: 16 }).translate(0, 0, -30));
  S.add(m.black, plate([[262, 396], [226, 418], [206, 446], [196, 444], [222, 412], [226, 396]], -34, -28, { bevel: 1 }));
  { // chain: links laid around both sprockets
    const a = REAR, b = [422, 377], ra = 38, rb = 13.5, d = hypot(b[0] - a[0], b[1] - a[1]), th = Math.atan2(b[1] - a[1], b[0] - a[0]), g = Math.acos((ra - rb) / d), pts = [];
    const arc = (c, r, s, e, n) => { for (let i = 0; i <= n; i++) { const t = s + (e - s) * i / n; pts.push([c[0] + r * cos(t), c[1] + r * sin(t)]); } };
    arc(a, ra, th + g, th + 2 * PI - g, 60); arc(b, rb, th - g, th + g, 24); pts.push(pts[0]);
    const seg = pts.slice(1).map((p, i) => hypot(p[0] - pts[i][0], p[1] - pts[i][1])), tot = seg.reduce((x, y) => x + y), n = 2 * Math.round(tot / 5.7 / 2), at = s => { let i = 0; s = (s + tot) % tot; while (s > seg[i]) s -= seg[i++]; const t = s / seg[i]; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]; };
    for (let i = 0; i < n; i++) { const p = at(i * tot / n), q = at((i + 1) * tot / n), r = -Math.atan2(q[1] - p[1], q[0] - p[0]), c = V((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, -28.7), o = i % 2 ? 2.3 : 1.500; for (const s of [1, -1]) S.add(i % 2 ? m.grey : m.steel, box(new THREE.Vector3(c.x, c.y, c.z + s * o), 7.4, 3.6, .7, r)); S.add(m.steel, rod(V(...p, -31.5), V(...p, -25.9), 1.25, 1.25, 8)); }
  }
  S.add(m.black, body({ top: [[232, 290], [262, 276], [310, 280], [345, 312], [350, 330]], bot: [[232, 293], [270, 300], [305, 326], [335, 360], [350, 372]], w: [[232, 24], [350, 27]], p: 5, n: 30, m: 28 }));

  // ───────── everything that turns with the handlebar
  const T0 = [572, 137], T1 = [713, 425], K = (t, z = 0) => V(T0[0] + (T1[0] - T0[0]) * t, T0[1] + (T1[1] - T0[1]) * t, z);
  const H = new Part('Steering', V(580, 168)), Z = 30;
  for (const s of [1, -1]) {
    const z = s * Z, L = K(0).distanceTo(K(1));
    H.add(m.chrome, rod(K(-.02, z), K(.3, z), 6.4)); H.add(m.steel, lathe(K(-.03, z), K(1, z), [[0, 0], [5, 0], [7, 1.5], [7, 6], [0, 6]], 24));
    const bp = [[7, L * .235]]; for (let i = 0; i <= 19; i++) { const r = 10 + 2 * i / 19, a = L * (.24 + .27 * i / 19); bp.push([r + 1.3, a], [r - 1.2, a + L * .007]); } bp.push([10.5, L * .518], [8, L * .52]); H.add(m.rubber, lathe(K(0, z), K(1, z), bp, 32, .9));
    H.add(m.alloy, lathe(K(0, z), K(1, z), [[8, L * .5], [9.8, L * .515], [9.8, L * .56], [9, L * .575], [9, L * .88], [9.6, L * .9], [9.6, L * .985], [7, L], [0, L]], 32));
    H.add(m.alloy, box(V(704, 392, s * 31), 20, 18, 11, .3, 3)); H.add(m.steel, lathe(V(...FRONT, s * 30), V(...FRONT, s * 44), [[0, 0], [6, 0], [6, 9], [4, 10], [0, 10]], 6, .3));
    const c = K(.655, z), r = Math.atan2(-(T1[1] - T0[1]), T1[0] - T0[0]); H.add(m.black, box(new THREE.Vector3(c.x, c.y, s * (Z + 9)), 28, 12.5, 3, r, 1)); H.add(m.orange, box(new THREE.Vector3(c.x, c.y, s * (Z + 10.6)), 25, 10, 2, r, 1));
  }
  H.add(m.satin, rod(V(...FRONT, -34), V(...FRONT, 34), 3.5));
  // forged top clamp (lightening pockets, pinch bolts), lower clamp
  const U = dir(-(T1[0] - T0[0]), T1[1] - T0[1]), FW = dir(U.y, -U.x), SD = dir(0, 0, -1);           // up the fork, forward, and across
  const yk = (a, z, h) => K(.012).addScaledVector(FW, a).addScaledVector(U, h).add(new THREE.Vector3(0, 0, z)), both = p => [...p, ...p.slice().reverse().map(([a, b]) => [a, -b])];
  const outline = round(both([[-19, 5], [-18, 14], [-13, 21], [-12, 34], [-7, 41], [3, 42], [11, 36], [12, 27], [6, 19], [3, 8]]), 2), pockets = [1, -1].map(q => round([[-13, 7], [-9, 18], [-3, 17], [-1, 8]].map(([a, b]) => [a, b * q]), 2));
  H.add(m.silver, slab(yk(0, 0, -6), FW, SD, outline, 6, { bevel: 1.2 }), slab(yk(0, 0, -.6), FW, SD, outline.map(([a, b]) => [a * .97 - .1, b * .985]), 3.4, { bevel: 1, holes: pockets }));
  H.add(m.satin, slab(K(.235), FW, SD, round(both([[-20, 8], [-12, 22], [-12, 37], [-2, 43], [11, 38], [12, 25], [4, 12]]), 2), 13, { bevel: 2 }));
  for (const s of [1, -1]) {
    const c = yk(0, s * Z, 2.6), up = c.clone().add(U); H.add(m.silver, lathe(c, up, [[11.4, -1], [11, .8], [8.8, 1.4], [8.6, 0]], 44)); H.add(m.tankBlue, lathe(c, up, [[8.2, -1], [8.2, 2.6], [7.4, 3.6], [5, 3.8], [4.8, 2.8], [0, 2.8]], 40)); H.add(m.steel, lathe(c, up, [[3.4, 2.4], [3.4, 5.4], [2.8, 6], [1.2, 6], [1.1, 5], [0, 5]], 6, .3));
    capBolt(H, yk(-12.4, s * 27, -3), FW.clone().negate(), 2); capBolt(H, yk(-12.4, s * 35, -3), FW.clone().negate(), 2);
  }
  { const c = yk(-10.5, 0, 2.4), up = c.clone().add(U); H.add(m.steel, lathe(c, up, [[8.8, 0], [8.8, 1], [7.4, 1.4]], 40), lathe(c, up, [[7.4, 1], [7.4, 5], [6.6, 5.8], [0, 5.8]], 6, .3)); H.add(m.logo, lathe(c, up, [[3.3, 5.7], [3.1, 6], [0, 6]], 32));
    const k = yk(12, 0, -4), ku = k.clone().add(U); H.add(m.satin, lathe(k, ku, [[0, -14], [9, -14], [9, 5], [8, 6.4], [6.2, 6.8]], 40)); H.add(m.steel, lathe(k, ku, [[6.2, 6.4], [5.8, 7.4], [0, 7.4]], 36)); H.add(m.logo, slab(k.clone().addScaledVector(U, 7.3), FW, SD, [[-2.8, -.5], [2.8, -.5], [2.8, .5], [-2.8, .5]], .4, { bevel: 0 })); }
  // risers, bar clamps and the bar itself
  const BAR = V(558, 119), up = dir(-.2, 1), fw = dir(1, .2);
  for (const s of [1, -1]) {
    const q = (a, h, z = 15) => BAR.clone().addScaledVector(fw, a).addScaledVector(up, h).add(new THREE.Vector3(0, 0, s * z));
    H.add(m.alloy, sweep([[561.5, 136, s * 15, 6, 8], [560, 129, s * 15, 5.4, 7], [558.4, 122.5, s * 15, 6.4, 9]], { p: 3.4, sub: 6 }));
    H.add(m.silver, slab(q(-10, 1, 15).add(new THREE.Vector3(0, 0, 6.2)), fw, up, round([[0, 0], [20, 0], [20, 3.2], [16, 5.2], [10, 6.6], [4, 5.2], [0, 3.2]], 1), 12.4, { bevel: 1 }).translate(0, 0, -12.4));
    for (const a of [-7.2, 7.2]) for (const z of [11.6, 18.4]) capBolt(H, q(a, 4.4, z), up, 1.7);
  }
  H.add(m.silver, slab(BAR.clone().addScaledVector(fw, -5).addScaledVector(up, 5.4).add(new THREE.Vector3(0, 0, -9)), fw, up, round([[0, 0], [10, 0], [9, 2.4], [1, 2.4]], 1), 18, { bevel: .6 }));
  H.add(m.bar, tube([V(516, 102, -132), V(528, 101, -100), V(540, 101, -70), V(547, 105.5, -58), V(555, 116, -42), V(558, 119, -30), V(558, 119, 0), V(558, 119, 30), V(555, 116, 42), V(547, 105.5, 58), V(540, 101, 70), V(528, 101, 100), V(516, 102, 132)], 4, { seg: 160, rad: 22 }));
  // grips: flange, fine moulded ribs, bar-end weight
  for (const s of [1, -1]) {
    const a = V(534, 101, s * 84), b = V(516, 102, s * 132), L = a.distanceTo(b), prof = [[4, 0], [9, 0], [9.2, 1], [8.4, 2.2], [6.3, 2.8]];
    for (let i = 0; i < 46; i++) { const t = i / 46, bulge = .5 * sin(PI * t); prof.push([5.7 + bulge, 3.4 + (L - 6) * t], [6.05 + bulge, 3.4 + (L - 6) * (t + .35 / 46)], [6.05 + bulge, 3.4 + (L - 6) * (t + .65 / 46)]); } prof.push([5.9, L - 2.2], [7, L - 1.8], [7.2, L - .3], [6.4, L], [4, L]); H.add(m.rubber, lathe(a, b, prof, 32, .5));
    H.add(m.satin, lathe(b, b.clone().add(b.clone().sub(a)), [[5, 0], [5, 1], [6.6, 1.4], [6.8, 7.4], [5.8, 9], [2, 9.4], [1.8, 8], [0, 8]], 30)); }
  // switchgear: split housings with real buttons, facing the rider
  const back = dir(-1, .42), top = dir(.42, 1);
  for (const s of [1, -1]) {
    const at = (b, t, z) => V(537, 101, s * z).addScaledVector(back, b).addScaledVector(top, t), pod = (b, t, z, w, h, d, r, mat) => { const g = box(new THREE.Vector3(), w, h, d, 0, r); g.applyMatrix4(new THREE.Matrix4().makeBasis(top.clone().multiplyScalar(-1).negate(), back.clone(), new THREE.Vector3().crossVectors(top, back)).setPosition(at(b, t, z))); H.add(mat, g); };
    pod(0, -1, 75.5, 19, 15, 14.5, 3.6, m.black); pod(0, -1, 75.5, 19.4, .7, 14.8, .2, m.logo); H.add(m.black, lathe(V(537, 101, s * 68), V(536, 101, s * 60), [[5.6, 0], [6.4, 1], [6, 6], [4.4, 8]], 28));
    if (s > 0) { pod(7.6, 3.4, 75.5, 7.4, 3.4, 8.4, 1.1, m.hot); pod(7.4, -5, 75.5, 4.6, 2.6, 6.4, 1, m.key); }
    else { pod(7.6, 4.6, 75.5, 4.6, 3, 9, 1, m.key); pod(7.6, -.6, 75.5, 3.4, 4.2, 4.6, 1, m.grey); pod(7.4, -6, 75.5, 4.4, 2.6, 7, 1.1, m.orange); }
    for (const z of [71.5, 79.5]) capBolt(H, at(-1, -10, z), top.clone().negate(), 1.3);
    // lever perch, pivot and blade
    H.add(m.satin, sweep([[537, 101, s * 64.5, 4, 7.4], [545, 102.5, s * 65, 4.4, 5.6], [552, 105, s * 67, 5, 4.4]], { p: 3, sub: 5 })); capBolt(H, V(552, 100.4, s * 68), Y1, 2.3); capBolt(H, V(542, 98.4, s * 64.6), dir(.3, 1), 1.5);
    H.add(m.satin, taper([V(552, 104.8, s * 66), V(555, 105.8, s * 74), V(551, 106.8, s * 88), V(544, 107.6, s * 106), V(538, 108.6, s * 122), V(536, 109.2, s * 131)], u => (u < .12 ? 3.4 : 2.7 - .7 * u), { flatY: .62 }), ball(V(535.6, 109.3, s * 132), 3, 2.7, 3));
  }
  // front brake reservoir on the right, clutch adjuster on the left
  { const o = V(551, 92.5, 57), a = dir(1, .1), q = (x, z, h) => o.clone().addScaledVector(a, x).add(new THREE.Vector3(0, h, z)), rr = round([[-8, -9], [8, -9], [9, 0], [8, 9], [-8, 9], [-9, 0]], 2, .2), n = Y1.clone();
    H.add(m.satin, slab(q(0, 0, -7), a, SD, rr, 10, { bevel: 1.2 })); H.add(m.black, slab(q(0, 0, 2.8), a, SD, rr.map(([x, z]) => [x * 1.06, z * 1.06]), 2.6, { bevel: .8 })); for (const z of [-6, 6]) capBolt(H, q(0, z, 5), n, 1.2); H.add(m.glass, lathe(q(-8.4, 0, -2), q(-10, 0, -2), [[0, 0], [2.6, 0], [2.4, .8], [0, .8]], 24));
    H.add(m.steel, lathe(V(556, 104.6, -62), V(562, 105.6, -54), [[0, 0], [2.6, 0], [2.6, 2.4], [1.8, 2.6], [1.8, 6], [0, 6]], 14)); H.add(m.rubber, tube([V(559, 105, -57), V(574, 110, -40), V(586, 126, -22), V(584, 150, -14), V(575, 188, -11)], 1.5, { seg: 60 }), tube([V(540, 106, 66), V(556, 117, 50), V(578, 124, 26), V(584, 146, 13), V(574, 190, 10)], 1.4, { seg: 60 }), tube([V(536, 107, 66), V(552, 121, 50), V(576, 130, 22), V(580, 152, 9), V(572, 192, 7)], 1.4, { seg: 60 }), tube([V(537, 106, -66), V(549, 114, -50), V(564, 126, -34), V(578, 132, -14), V(582, 150, -5)], 1.8, { seg: 60 })); }
  // hand guards
  { const g = skin({ top: [[-134, 95], [-122, 88], [-92, 87], [-66, 95], [-60, 100]], bot: [[-134, 102], [-120, 118], [-92, 121], [-70, 114], [-60, 105]], z: (u, v) => 0, th: 1.8, n: 30, m: 14, linear: false }); const p = g.attributes.position, o = V(0, 0).x; for (let i = 0; i < p.count; i++) { const q = p.getX(i) - o, y = p.getY(i), back = p.getZ(i), v = (512 - 104 - y) / 17; p.setXYZ(i, V(575, 0).x + back - 3.6 * v * v - ((abs(q) - 78) / 56) ** 2 * (abs(q) > 78 ? 26 : 10), y, -q); } H.both(m.white, smooth(g, .7)); H.both(m.satin, taper([V(546, 103, 61), V(560, 104, 66), V(570, 104, 78)], () => 3, { flatY: 1.5 }), taper([V(512, 102, 139), V(526, 103, 140), V(543, 104, 129)], () => 2.6, { flatY: 1.4 })); for (const q of [1, -1]) { capBolt(H, V(575.6, 104, q * 80), X1, 2); capBolt(H, V(552, 104, q * 126), dir(.8, 0, q * .5), 2); } }
  // mirrors
  for (const s of [1, -1]) {
    H.add(m.satin, tube([V(545, 93, s * 71), V(546, 76, s * 71), V(547, 62, s * 72), V(546, 57, s * 77), V(543, 50, s * 100), V(543, 47, s * 106)], 2, { tension: .3 }), rod(V(545, 95, s * 71), V(545, 78, s * 71), 4, 3));
    const hex = k => [[102, 46], [116, 28.5], [141, 26], [148, 37], [140, 54.5], [118, 57]].map(([z, y]) => [124 + (z - 124) * k, 41.5 + (y - 41.5) * k]), ring = (k, x) => { const h = hex(k), r = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const a = h[i], b = h[(i + 1) % 6], t = j / 6, e = .12; const mix = u => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; const p = mix(e + (1 - 2 * e) * t * 6 / 5); r.push(V(x + (p[0] - 124) * .14, p[1], s * p[0])); } return r; };
    H.add(m.satin, loft([ring(.97, 539), ring(1, 540), ring(1.01, 543), ring(.94, 547)])); H.add(m.shell, loft([ring(.955, 546.5), ring(.86, 550), ring(.6, 554), ring(.2, 555.5)], { uv: p => [(abs(p.z) - 101) / 48, (p.y - 454) / 33], crease: .9 })); H.add(m.mirror, loft([ring(.92, 538.4), ring(.92, 539.3)], { uv: p => [(abs(p.z) - 100) / 50, (p.y - 453) / 34] }));
  }
  // instrument pod: deep housing, raised bezel, glossy face, two buttons
  { const c = V(590, 97), up = dir(18, 16), nrm = dir(-16, 18), hx = (k, d, e = 0) => round([[-30, 1], [-21, 15], [-8, 17], [8, 17], [21, 15], [30, 1], [21, -14], [-21, -14]].map(([z, y]) => [z * k, y * k + e]), 2, .14).map(([z, y]) => c.clone().addScaledVector(up, y).addScaledVector(nrm, d).add(new THREE.Vector3(0, 0, z)));
    H.add(m.black, loft([hx(.5, -24, -3), hx(.78, -20, -2), hx(.98, -10), hx(1.04, -2), hx(1.05, 1), hx(1.02, 2.6), hx(.96, 3), hx(.93, 2.2), hx(.92, .4)], { crease: .7 }));
    const face = hx(.925, .9), y0 = -13, y1 = 15.8, uv = p => { const q = p.clone().sub(c); return [.5 + p.z / 56, (q.dot(up) - y0) / (y1 - y0)]; }, g = new THREE.BufferGeometry(), pos = [], t = []; for (let i = 0; i < face.length; i++) for (const p of [c.clone().addScaledVector(nrm, .9), face[i], face[(i + 1) % face.length]]) { pos.push(p.x, p.y, p.z); t.push(...uv(p)); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.computeVertexNormals();
    for (let i = 0; i < pos.length / 3; i++) g.attributes.normal.setXYZ(i, nrm.x, nrm.y, 0); H.add(m.dash, face[0].clone().sub(c).cross(face[1].clone().sub(c)).dot(nrm) > 0 ? g : flip(g)); for (const z of [-7, 7]) H.add(m.rubber, box(c.clone().addScaledVector(up, -11.6).addScaledVector(nrm, 1.4).add(new THREE.Vector3(0, 0, z)), 2.2, 1.4, 5.5, Math.atan2(up.y, up.x), .5));
    H.add(m.satin, rod(V(596, 112, 12), V(606, 122, 14), 2.4), rod(V(596, 112, -12), V(606, 122, -14), 2.4)); H.add(m.rubber, tube([V(598, 114, 0), V(602, 126, 3), V(598, 142, 6), V(588, 160, 8)], 2.6)); }
  // headlamp, bracket, front strip, screen
  H.add(m.satin, lathe(V(606, 158), V(640, 158), [[0, 0], [15, 0], [22, 6], [26.5, 16], [27, 28], [27.5, 31], [25.6, 32.5], [25, 30], [0, 30]], 56)); H.add(m.steel, lathe(V(636.5, 158), V(640, 158), [[25.4, 0], [26.8, .6], [26.8, 1.8], [25.2, 2.2]], 56));
  { const g = new THREE.SphereGeometry(60, 48, 12, 0, 2 * PI, 0, .435), p = g.attributes.position, u = []; for (let i = 0; i < p.count; i++) u.push(.5 - p.getX(i) / 50.6 * -1, .5 + p.getZ(i) / 50.6 * -1); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.rotateX(PI / 2).rotateY(PI / 2).translate(V(637, 158).x - 54.4, V(637, 158).y, 0); H.add(m.lamp, g); }
  H.both(m.grey, plate([[607, 121], [613, 126], [603, 139], [606, 146], [632, 148.5], [637, 150], [635.5, 164], [632, 167], [604, 174], [601, 170], [606, 160], [590, 148], [585, 144.5]], 27.5, 31, { bevel: 1, holes: [[[606, 151], [617, 153], [611, 165], [607, 163]]] })); H.both(m.steel, rod(V(621.5, 157, 30), V(621.5, 157, 33), 2.5), rod(V(592, 147, 30), V(592, 147, 33), 2.5));
  { const f = skin({ top: [[-50, 107], [-44, 104.5], [44, 104.5], [50, 107]], bot: [[-50, 118], [-42, 121.5], [42, 121.5], [50, 118]], z: () => 0, th: 2.5, n: 40, m: 5, uv: p => [(p.x + 452 + 50) / 100, 1 - (512 - p.y - 104) / 18] }), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const q = p.getX(i) + 452, y = p.getY(i), b = p.getZ(i); p.setXYZ(i, V(634, 0).x + b - (q / 50) ** 2 * 15 - (y - 392) * .35, y, -q); } H.add(m.strip, smooth(f)); }
  H.both(m.silver, plate([[606, 114], [612, 110], [634, 124], [637, 131], [630, 136], [622, 128], [610, 122]], 33, 36, { bevel: .8 })); H.both(m.satin, rod(V(610, 117, 30), V(619, 115, 30), 4), rod(V(618, 119, 36), V(618, 119, 39), 2.5), rod(V(629, 130, 36), V(629, 130, 38.5), 2.3));
  H.add(m.glass, strip({ path: [[585, 48], [596, 66], [612, 90], [626, 108], [636, 119]], hw: u => (31 + 6 * sin(u * PI * .7)) * min(1, .8 + .2 * Math.sqrt(min(1, u * 9))), drop: () => 11, k: 2, th: 1.3, side: 1, n: 60, m: 32, crease: 1 }));
  indicator(H, 600, 146, 30);
  // beak (high mudguard) and its tail behind the fork
  const wB = curve([[0, 23], [.12, 26], [.24, 27], [.4, 21], [.8, 19.5], [.93, 17], [1, 15]]);
  H.add(m.beak, strip({ path: [[598, 187], [622, 187.5], [645, 188.5], [680, 193.5], [715, 204], [745, 217.5], [774, 237]], hw: wB, drop: u => (u > .85 ? 1 - (u - .85) * 5.5 : min(1, .55 + u * 3)) * 21, k: 3, th: 2, n: 60, m: 28, crease: .9 }));
  H.add(m.white, strip({ path: [[606, 196], [596, 206], [584, 224], [568, 250]], hw: u => 23 - 3 * u, drop: () => 10, k: 3, th: 2, side: 1 }));
  // hugger
  { const [cx, cy] = FRONT, r = 129, p = []; for (let i = 0; i <= 16; i++) { const a = (105 + i * 88 / 16) * PI / 180; p.push([cx + r * cos(a), cy - r * sin(a)]); } H.add(m.black, strip({ path: p, hw: u => 21 - 3 * max(0, .12 - u) * 20 - 3 * max(0, u - .8) * 4, drop: u => 17 * min(1, .35 + u * 5, (1 - u) * 6 + .3), k: 3.5, th: 2, side: -1, n: 50, m: 24, crease: .9 }));
    H.both(m.black, plate([[610, 336], [622, 326], [640, 318], [656, 316], [668, 346], [660, 354], [646, 353], [630, 343]], 20, 23.5, { bevel: 1 })); H.both(m.steel, rod(V(655, 347, 22), V(655, 347, 26), 2.4)); }
  // caliper and hose
  H.add(m.satin, box(V(664, 391, 27), 20, 35, 15, .4, 3), box(V(657, 393, 36), 15, 28, 6, .4, 2), plate([[666, 362], [690, 378], [704, 396], [688, 412], [672, 402]], 25, 28, { bevel: 1 })); bolt(H, 670, 364, 31, 3.2); bolt(H, 683, 394, 31, 3.2); H.add(m.grey, lathe(V(659, 386, 38), V(659, 386, 42), [[0, 0], [5, 0], [5, 2], [0, 2]], 20), lathe(V(657, 399, 38), V(657, 399, 42), [[0, 0], [5, 0], [5, 2], [0, 2]], 20));
  H.add(m.rubber, tube([V(550, 99, 64), V(566, 130, 40), V(580, 180, 34), V(591, 215, 40), V(598, 255, 42), V(622, 315, 42), V(640, 360, 38), V(652, 378, 34)], 1.5, { seg: 90 }), tube([V(552, 101, -62), V(572, 122, -34), V(576, 150, -20), V(572, 190, -12)], 1.5), tube([V(548, 99, 60), V(574, 112, 30), V(578, 150, 14), V(568, 195, 12)], 1.5), tube([V(600, 100, 0), V(588, 130, 6), V(580, 165, 12), V(566, 205, 12)], 2.6));

  // ───────── crash guard accessory, seen in the front and rear photos
  const G = new Part('Crash guard'); G.both(m.satin, tube([V(556, 236, 6), V(554, 234, 40), V(550, 235, 66), V(545, 246, 84), V(540, 264, 93), V(534, 280, 90), V(528, 291, 74), V(524, 294, 45), V(522, 295, 6)], 4, { seg: 80, tension: .4, rad: 12 }));

  H.child(wheel('Front wheel', FRONT, 122, 93, 16.5, 46, false));
  const parts = [B, F, E, X, S, H, G].map(p => p.done()); parts.forEach(p => root.add(p));
  root.add(wheel('Rear wheel', REAR, 112, 83, 22, 38, true).done());
  root.updateMatrixWorld(true); bakeShade(root);

  const steering = root.getObjectByName('Steering'), front = root.getObjectByName('Front wheel'), rear = root.getObjectByName('Rear wheel');
  const axis = new THREE.Vector3(-(T1[0] - T0[0]), T1[1] - T0[1], 0).normalize();
  return { root, guard: root.getObjectByName('Crash guard'), steer: a => steering.quaternion.setFromAxisAngle(axis, a), roll: a => { front.rotation.z = -a; rear.rotation.z = -a * 122 / 112; } };
}
