// Small modelling kit. Everything is authored in "photo pixels": x and y are read straight off the
// right-hand side photo, z is distance from the centre line (+z = the rider's right). 1 px = 2.776 mm.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export const PX = 0.002776, OX = 452, GROUND = 512;
export const V = (px, py, z = 0) => new THREE.Vector3(px - OX, GROUND - py, z);

export const planar = (x0, y0, x1, y1) => p => [(p.x + OX - x0) / (x1 - x0), 1 - (GROUND - p.y - y0) / (y1 - y0)];
const flat = planar(0, 0, 860, 558);

// Piecewise curve y(x) through points; smooth = monotone cubic, otherwise straight segments.
export function curve(pts, smooth = true) {
  const n = pts.length, x = pts.map(p => p[0]), y = pts.map(p => p[1]);
  const d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (y[i + 1] - y[i]) / (x[i + 1] - x[i] || 1e-6);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return t => {
    if (t <= x[0]) return y[0]; if (t >= x[n - 1]) return y[n - 1];
    let i = 0; while (t > x[i + 1]) i++;
    const h = x[i + 1] - x[i], s = (t - x[i]) / h;
    if (!smooth) return y[i] + (y[i + 1] - y[i]) * s;
    const a = s * s, b = a * s;
    return y[i] * (2 * b - 3 * a + 1) + h * m[i] * (b - 2 * a + s) + y[i + 1] * (3 * a - 2 * b) + h * m[i + 1] * (b - a);
  };
}

function build(pos, idx, uv, crease = 0.6) {
  const g = new THREE.BufferGeometry(), a = [], t = [];
  for (const p of pos) { a.push(p.x, p.y, p.z); t.push(...uv(p)); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setIndex(idx);
  return toCreasedNormals(g, crease);
}

function signedVolume(pos, idx) {
  let v = 0; const c = new THREE.Vector3();
  for (let i = 0; i < idx.length; i += 3) v += pos[idx[i]].dot(c.crossVectors(pos[idx[i + 1]], pos[idx[i + 2]]));
  return v;
}

// Skin a list of closed rings (each an equal-length list of points) into a solid.
export function loft(rings, { uv = flat, crease = 0.6, sheet = false } = {}) {
  const n = rings.length, m = rings[0].length, pos = rings.flat(), idx = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) {
    const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m;
    idx.push(a, c, b, b, c, d);
  }
  for (const [r, f] of [[0, 0], [n - 1, 1]]) {
    if (sheet) { // thin sheet: close just the edge between its two faces, not the whole arch
      for (let j = 0; j < m / 2 - 1; j++) { const a = r * m + j, b = a + 1, c = r * m + m - 1 - j, d = c - 1; f ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
      continue;
    }
    const c = new THREE.Vector3(); rings[r].forEach(p => c.add(p)); c.divideScalar(m);
    const k = pos.push(c) - 1;
    for (let j = 0; j < m; j++) { const a = r * m + j, b = r * m + (j + 1) % m; f ? idx.push(k, b, a) : idx.push(k, a, b); }
  }
  if (signedVolume(pos, idx) < 0) for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
  return build(pos, idx, uv, crease);
}

const pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;

// Solid symmetric about the centre line, from its side silhouette (top, bottom) and half width.
export function body({ top, bot, w, p = 2.5, widest = 0.5, n = 60, m = 48, linear = false, uv, crease }) {
  const T = curve(top, !linear), B = curve(bot, !linear), W = curve(w), x0 = Math.max(top[0][0], bot[0][0]), x1 = Math.min(top.at(-1)[0], bot.at(-1)[0]);
  const k = Math.log(widest) / Math.log(0.5), rings = [];
  const xs = [...Array(n + 1).keys()].map(i => x0 + (x1 - x0) * i / n);
  for (const x of xs) {
    const r = [], a = T(x), b = B(x), h = W(x);
    for (let j = 0; j < m; j++) {
      const th = j / m * Math.PI * 2, f = ((1 - pw(Math.sin(th), 2 / p)) / 2) ** k;
      r.push(V(x, a + (b - a) * f, h * pw(Math.cos(th), 2 / p)));
    }
    rings.push(r);
  }
  return loft(rings, { uv, crease });
}

// Sweep a rounded-rectangle section along a path in the side plane. st = [px, py, z, halfWidth(z), halfHeight].
export function sweep(st, { p = 3, m = 36, sub = 4, uv, crease } = {}) {
  const c = new THREE.CatmullRomCurve3(st.map(s => V(s[0], s[1], s[2])), false, 'centripetal'), n = (st.length - 1) * sub, rings = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, f = u * (st.length - 1), k = Math.min(st.length - 2, Math.floor(f)), s = f - k;
    const w = st[k][3] + (st[k + 1][3] - st[k][3]) * s, h = st[k][4] + (st[k + 1][4] - st[k][4]) * s;
    const o = c.getPoint(u), t = c.getTangent(u); const N = new THREE.Vector3(-t.y, t.x, 0).normalize();
    rings.push([...Array(m).keys()].map(j => {
      const th = j / m * Math.PI * 2;
      return o.clone().addScaledVector(N, h * pw(Math.sin(th), 2 / p)).add(new THREE.Vector3(0, 0, w * pw(Math.cos(th), 2 / p)));
    }));
  }
  return loft(rings, { uv, crease });
}

// Arched sheet (mudguards, screen, plates). hw and drop are functions of u along the path.
export function strip({ path, hw, drop = () => 0, k = 2.5, th = 1.6, n = 40, m = 16, side = 1, crease = 0.6 }) {
  const c = new THREE.CatmullRomCurve3(path.map(q => V(q[0], q[1])), false, 'centripetal'), rings = [], uvs = new Map();
  for (let i = 0; i <= n; i++) {
    const u = i / n, o = c.getPointAt(u), t = c.getTangentAt(u), N = new THREE.Vector3(-t.y, t.x, 0).multiplyScalar(side), r = [];
    for (const lower of [0, 1]) for (let j = 0; j <= m; j++) {
      const s = (lower ? m - j : j) / m * 2 - 1;
      const p = o.clone().addScaledVector(N, -drop(u) * Math.abs(s) ** k - lower * th); p.z = hw(u) * s;
      uvs.set(p, [u, (s + 1) / 2]); r.push(p);
    }
    rings.push(r);
  }
  return loft(rings, { uv: p => uvs.get(p) || [0.5, 0.5], crease, sheet: true });
}

// Curved panel on the right-hand side, bounded by top and bottom outlines, z(u, v) its height off centre.
export function skin({ top, bot, z, th = 2, n = 44, m = 12, linear = true, uv = flat, crease = 0.5 }) {
  const T = curve(top, !linear), B = curve(bot, !linear), x0 = top[0][0], x1 = top.at(-1)[0];
  const xs = [...new Set([...Array(n + 1).keys()].map(i => x0 + (x1 - x0) * i / n).concat(top.map(p => p[0]), bot.map(p => p[0])))].filter(x => x >= x0 && x <= x1).sort((a, b) => a - b);
  const rings = xs.map(x => {
    const r = [], u = (x - x0) / (x1 - x0);
    for (const back of [0, 1]) for (let j = 0; j <= m; j++) {
      const v = (back ? m - j : j) / m, y = T(x) + (B(x) - T(x)) * v;
      r.push(V(x, y, z(u, v, x, y) - back * th));
    }
    return r;
  });
  return loft(rings, { uv, crease, sheet: true });
}

// Flat plate from an outline, z0..z1, bevelled.
export function plate(pts, z0, z1, { bevel = 1, holes = [], uv = flat, seg = 2, crease = 0.5 } = {}) {
  const path = (P, q) => { q.map(a => V(a[0], a[1])).forEach((v, i) => i ? P.lineTo(v.x, v.y) : P.moveTo(v.x, v.y)); return P; };
  const s = path(new THREE.Shape(), pts); s.holes = holes.map(h => path(new THREE.Path(), h));
  let g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, z1 - z0 - 2 * bevel), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: 12 });
  g.translate(0, 0, z0 + bevel);
  return retouch(g, uv, crease);
}

function retouch(g, uv, crease) {
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, t = [], v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) t.push(...uv(v.fromBufferAttribute(p, i)));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.deleteAttribute('normal'); g.clearGroups();
  return toCreasedNormals(g, crease);
}

// Recompute soft normals after bending a sheet, flipping it if the bend turned it inside out.
export function smooth(g, crease = 0.9) {
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array; let v = 0;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let i = 0; i < p.length; i += 9) v += A.fromArray(p, i).dot(B.fromArray(p, i + 3).cross(C.fromArray(p, i + 6)));
  if (v < 0) g = mirror(g).scale(1, 1, -1);
  g.deleteAttribute('normal'); return toCreasedNormals(g, crease);
}

export const circle = (px, py, r, n = 32, a0 = 0) => [...Array(n).keys()].map(i => [px + r * Math.cos(a0 + i / n * 2 * Math.PI), py + r * Math.sin(a0 + i / n * 2 * Math.PI)]);

export function rod(a, b, r0, r1 = r0, seg = 20, open = false) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg, 1, open);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

export function tube(pts, r, { seg = 48, rad = 10, closed = false, tension = 0.5 } = {}) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', tension), seg, r, rad, closed);
}

// Solid of revolution. prof = [radius, along]; axis runs from a towards b.
export function lathe(a, b, prof, seg = 40, crease = 0.5) {
  const d = b.clone().sub(a).normalize();
  let g = new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(Math.max(1e-3, q[0]), q[1])), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)).translate(a.x, a.y, a.z);
  g.deleteAttribute('normal'); return toCreasedNormals(g, crease);
}

export function box(c, w, h, d, rot = 0, r = 0) {
  const g = r ? plateBox(w, h, d, r) : new THREE.BoxGeometry(w, h, d);
  return g.rotateZ(rot).translate(c.x, c.y, c.z);
}
function plateBox(w, h, d, r) {
  const a = w / 2 - r, b = h / 2 - r, s = new THREE.Shape();
  s.absarc(a, b, r, 0, Math.PI / 2).absarc(-a, b, r, Math.PI / 2, Math.PI).absarc(-a, -b, r, Math.PI, Math.PI * 1.5).absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2);
  const e = Math.min(r, d / 4), g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * e, bevelEnabled: true, bevelSize: e * .8, bevelThickness: e, bevelOffset: -e * .8, bevelSegments: 2, curveSegments: 4 });
  return retouch(g.translate(0, 0, -d / 2 + e), flat, 0.5);
}

// Plate lying in any plane: outline in (a, b) along ex, ey; grows h along ex × ey from o.
export function slab(o, ex, ey, pts, h, { bevel = 1, holes = [], seg = 3, crease = 0.6 } = {}) {
  const P = (p, q) => { q.forEach(([a, b], i) => i ? p.lineTo(a, b) : p.moveTo(a, b)); return p; };
  const s = P(new THREE.Shape(), pts); s.holes = holes.map(q => P(new THREE.Path(), q));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.01, h - 2 * bevel), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: seg });
  g.translate(0, 0, bevel).applyMatrix4(new THREE.Matrix4().makeBasis(ex, ey, new THREE.Vector3().crossVectors(ex, ey)).setPosition(o));
  return retouch(g, flat, crease);
}
// Corner-cutting: turns a coarse outline into a soft one.
export function round(pts, n = 2, k = .25) {
  for (; n--;) pts = pts.flatMap((p, i) => { const q = pts[(i + 1) % pts.length]; return [[p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], [q[0] + (p[0] - q[0]) * k, q[1] + (p[1] - q[1]) * k]]; });
  return pts;
}
// Tube whose radius varies along its length, optionally flattened vertically.
export function taper(pts, r, { seg = 40, rad = 14, flatY = 1 } = {}) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), g = new THREE.TubeGeometry(c, seg, 1, rad), p = g.attributes.position, o = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { c.getPointAt(i / seg, o); const R = r(i / seg); for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(p, k).sub(o).multiplyScalar(R); p.setXYZ(k, o.x + v.x, o.y + v.y * flatY, o.z + v.z); } }
  g.computeVertexNormals(); return g;
}

export function ball(c, rx, ry, rz) { return new THREE.SphereGeometry(1, 28, 18).scale(rx, ry, rz).translate(c.x, c.y, c.z); }

export function mirror(g) {
  g = (g.index ? g.toNonIndexed() : g.clone()).scale(1, 1, -1);
  for (const a of Object.values(g.attributes)) {
    const s = a.itemSize, A = a.array;
    for (let i = 0; i < a.count; i += 3) for (let k = 0; k < s; k++) { const p = i * s + k, q = (i + 1) * s + k; [A[p], A[q]] = [A[q], A[p]]; }
  }
  return g;
}

// Keep only triangles whose centre passes the test.
export function pick(g, test) {
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, keep = [], c = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) { c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(t.fromBufferAttribute(p, i + k)); if (test(c.divideScalar(3))) keep.push(i, i + 1, i + 2); }
  const o = new THREE.BufferGeometry();
  for (const [n, a] of Object.entries(g.attributes)) o.setAttribute(n, new THREE.Float32BufferAttribute(keep.flatMap(i => [...a.array.slice(i * a.itemSize, (i + 1) * a.itemSize)]), a.itemSize));
  return o;
}

// A named part: collects geometry per material, then becomes a few merged meshes around its pivot.
export class Part {
  constructor(name, pivot = new THREE.Vector3()) { this.name = name; this.pivot = pivot; this.bins = new Map(); this.kids = []; }
  add(mat, ...geos) { if (!this.bins.has(mat)) this.bins.set(mat, []); this.bins.get(mat).push(...geos); return this; }
  both(mat, ...geos) { return this.add(mat, ...geos, ...geos.map(mirror)); }
  child(p) { this.kids.push(p); return p; }
  done(parent = new THREE.Vector3()) {
    const o = new THREE.Group(); o.name = this.name; o.position.copy(this.pivot).sub(parent);
    for (const [mat, gs] of this.bins) {
      const list = gs.map(g => {
        g = g.index ? g.toNonIndexed() : g;
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
        if (mat.normalMap) { // second UV set: box projection, so surface grain has one true size everywhere
          const p = g.attributes.position.array, u = new Float32Array(p.length / 3 * 2), T = 1 / (mat.userData.tile || 24);
          for (let i = 0; i < p.length; i += 9) {
            const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
            const nx = Math.abs(ay * bz - az * by), ny = Math.abs(az * bx - ax * bz), nz = Math.abs(ax * by - ay * bx), [a, b] = nz >= nx && nz >= ny ? [0, 1] : ny >= nx ? [0, 2] : [2, 1];
            for (let k = 0; k < 3; k++) { u[(i / 3 + k) * 2] = p[i + k * 3 + a] * T; u[(i / 3 + k) * 2 + 1] = p[i + k * 3 + b] * T; }
          }
          g.setAttribute('uv1', new THREE.BufferAttribute(u, 2));
        }
        g.morphAttributes = {}; return g;
      });
      const g = mergeVertices(mergeGeometries(list), 1e-3).translate(-this.pivot.x, -this.pivot.y, -this.pivot.z);
      const mesh = new THREE.Mesh(g, mat); mesh.name = `${this.name} ${mat.name}`; mesh.castShadow = !mat.transparent; mesh.receiveShadow = true; o.add(mesh);
    }
    for (const k of this.kids) o.add(k.done(this.pivot));
    return o;
  }
}

// Contact shading: how much open sky each vertex sees, measured in a voxel copy of the model, stored as vertex colour.
export function bakeShade(root, { cell = 3, reach = 34, dirs = 22, strength = .8 } = {}) {
  const meshes = []; root.traverse(o => { if (o.isMesh && !o.material.transparent) meshes.push(o); });
  const inv = root.matrixWorld.clone().invert(), m = new THREE.Matrix4(), nx = 270, ny = 185, nz = 110, x0 = -nx * cell / 2 - 5, z0 = -nz * cell / 2, grid = new Uint8Array(nx * ny * nz);
  const at = (x, y, z) => { const i = (x - x0) / cell | 0, j = y / cell | 0, k = (z - z0) / cell | 0; return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : i + nx * (j + ny * k); };
  const world = meshes.map(o => {
    m.multiplyMatrices(inv, o.matrixWorld); const p = o.geometry.attributes.position.clone().applyMatrix4(m).array, I = o.geometry.index.array;
    if (o.parent.name !== 'Crash guard') for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], L = Math.max(Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]), Math.hypot(p[a] - p[c], p[a + 1] - p[c + 1], p[a + 2] - p[c + 2]), Math.hypot(p[c] - p[b], p[c + 1] - p[b + 1], p[c + 2] - p[b + 2])), n = Math.ceil(L / (cell * .8)) || 1;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v, k = at(p[a] * w + p[b] * u + p[c] * v, p[a + 1] * w + p[b + 1] * u + p[c + 1] * v, p[a + 2] * w + p[b + 2] * u + p[c + 2] * v); if (k >= 0) grid[k] = 1; }
    }
    return p;
  });
  const D = [...Array(dirs * 2).keys()].map(i => { const y = 1 - (i + .5) / dirs, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [r * Math.cos(a), y, r * Math.sin(a)]; });
  meshes.forEach((o, q) => {
    const p = world[q], N = o.geometry.attributes.normal.array, C = new Float32Array(p.length);
    for (let i = 0; i < p.length; i += 3) {
      let sum = 0, tot = 0; const X = p[i] + N[i] * cell * 1.6, Y = p[i + 1] + N[i + 1] * cell * 1.6, Z = p[i + 2] + N[i + 2] * cell * 1.6;
      for (const [a, b, c] of D) {
        const w = a * N[i] + b * N[i + 1] + c * N[i + 2]; if (w < .12) continue; tot += w;
        for (let d = cell * .5; d < reach; d += cell) { if (Y + b * d < 0) { sum += w * .6 * (1 - d / reach); break; } const k = at(X + a * d, Y + b * d, Z + c * d); if (k >= 0 && grid[k]) { sum += w * (1 - .75 * d / reach); break; } }
      }
      const v = o.material.userData.open ? 1 : Math.max(.22, 1 - strength * sum / (tot || 1)); C[i] = C[i + 1] = C[i + 2] = v ** 1.15;
    }
    o.geometry.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.material.vertexColors = true;
  });
}
