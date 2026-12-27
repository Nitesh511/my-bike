// All graphics are drawn as vectors on canvases, traced from the photos, so they stay sharp close up.
import * as THREE from 'three';

export const LIV = [200, 138, 584, 338];           // area of the side photo covered by the livery sheet
const NAVY = '#141d57', BLUE = '#1e3a90', RED = '#e2141b', WHITE = '#f4f5f6', INK = '#1b1c1f';

const canvas = (w, h, bg) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } return [c, g]; };
const texture = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const poly = (g, fill, s) => { const n = s.trim().split(/[\s,]+/).map(Number); g.beginPath(); for (let i = 0; i < n.length; i += 2) g.lineTo(n[i], n[i + 1]); g.closePath(); g.fillStyle = fill; g.fill(); };
// densify an outline into a smooth curve
const flow = s => { const n = s.trim().split(/[\s,]+/).map(Number), p = []; for (let i = 0; i < n.length; i += 2) p.push(new THREE.Vector2(n[i], n[i + 1])); return new THREE.SplineCurve(p).getPoints(60).map(q => q.x.toFixed(2) + ',' + q.y.toFixed(2)).join(' '); };
const line = (g, col, w, s) => { const n = s.trim().split(/[\s,]+/).map(Number); g.beginPath(); for (let i = 0; i < n.length; i += 2) g.lineTo(n[i], n[i + 1]); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };

// Squared stroke lettering on a unit box, y up.
export const GLYPH = {
  P: ['0,0 .1,1 1,1 1,.48 .06,.48'], U: ['0,1 0,0 1,0 1,1'], L: ['0,1 0,0 1,0'], S: ['1,1 0,1 0,.52 1,.52 1,0 0,0'], E: ['1,1 0,1 0,0 1,0', '0,.5 .85,.5'],
  H: ['0,0 0,1', '1,0 1,1', '0,.5 1,.5'], e: ['0,.38 1,.38 1,.72 0,.72 0,0 1,0'], r: ['0,0 0,.72 .9,.72'], o: ['0,0 0,.72 1,.72 1,0 0,0 0,.3'],
  4: ['.75,0 .75,1 0,.3 1,.3'], V: ['0,1 .45,0 1,1'], A: ['0,0 0,1 1,1 1,0', '0,.42 1,.42'], 2: ['0,1 1,1 1,.52 0,.52 0,0 1,0'], 0: ['0,0 0,1 1,1 1,0 0,0 0,.3'], F: ['0,0 0,1 1,1', '0,.5 .8,.5'], I: ['.5,0 .5,1'], B: ['0,0 0,1 .9,1 .9,.5 0,.5', '.9,.5 1,.5 1,0 0,0'], ' ': [],
};
// (x,y) baseline start, (bx,by) advance per letter, (ux,uy) letter height vector, w = share of advance used by the glyph.
function word(g, s, x, y, bx, by, ux, uy, col, lw, w = 0.72) {
  g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'miter'; g.miterLimit = 3; g.lineCap = 'butt';
  [...s].forEach((c, i) => GLYPH[c].forEach(st => {
    g.beginPath();
    for (const q of st.split(' ')) { const [a, b] = q.split(',').map(Number), t = i + a * w; g.lineTo(x + bx * t + ux * b, y + by * t + uy * b); }
    g.stroke();
  }));
}
function heroMark(g, x, y, h, col, sx = 1) {           // small emblem + wordmark, h = height
  g.save(); g.translate(x, y); g.scale(sx, 1);
  poly(g, col, `0,${-h} ${h * .28},${-h * .75} ${h * .28},0 0,${-h * .25}`);
  poly(g, col, `${h * .5},${-h} ${h * .78},${-h} ${h * .78},${-h * .7} ${h * .5},${-h * .5}`);
  poly(g, col, `${h * .5},${-h * .3} ${h * .78},${-h * .45} ${h * .78},0`);
  word(g, 'Hero', h * 1.2, 0, h * .92, 0, 0, -h * .9, col, h * .2, .74); g.restore();
}
function xpulse(g, x, y, s, ink, sub) {                // logo used on the plate and the front strip
  g.save(); g.translate(x, y); g.scale(s, s);
  poly(g, RED, '0,30 26,9 31,3 58,-6 37,8 30,15 2,31'); poly(g, RED, '24,-7 32,-3 33,8 32,24 27,14');
  word(g, 'PULSE', 33, 17, 13.4, 0, 5, -11, ink, 2.3, .7);
  if (sub) word(g, '200', 66, 27, 6.4, 0, 2, -6, RED, 1.6, .74); g.restore();
}

function common(g) {                                    // white base and panel shading, same both sides
  g.fillStyle = WHITE; g.fillRect(0, 0, 900, 600);
  poly(g, '#dddee1', '300,272 330,262 376,275 432,252 432,335 300,335');
  poly(g, '#c9cacd', '222,212 284,234 284,238 219,217');
  line(g, '#8b8c90', .7, '281,235 292,270');
}
const tankOnly = g => { g.beginPath(); for (const [x, y] of [[366.5, 100], [600, 100], [600, 264], [474, 255], [430, 250.5], [400, 247.5], [366.5, 244]]) g.lineTo(x, y); g.clip(); };
function shroud(g) {                                    // vent and dark shroud, painted over everything else
  poly(g, '#101113', '349,307 352,304 367,297 370,299 379,315 376,318 364,318 355,315');
  g.save(); g.clip();
  for (let i = 0; i < 9; i++) line(g, '#2b2c30', .5, `${345 + i * 4.5},320 ${355 + i * 4.5},296`); g.restore();
  // dark shroud
  poly(g, '#292a2d', '372,291 378,284 428,248 476,250 476,262 434,304 396,323');
  poly(g, '#38393d', '374,290 379,285 429,249 438,250 384,290');
  poly(g, '#222326', '380,288 400,279 440,279 434,303 396,322');
  for (const s of ['417,277 436,262', '430,280 450,265']) { line(g, '#0c0d0e', 2.6, s); }
}
function right(g) {
  g.save(); tankOnly(g);
  poly(g, '#dcdde0', '513,174 526,187 529,200 523,214 508,229 480,246 497,226 510,211 512,197 504,184');
  const sky = g.createLinearGradient(0, 146, 0, 240); sky.addColorStop(0, '#172e7c'); sky.addColorStop(.25, BLUE); sky.addColorStop(1, '#2347a2');
  const crest = flow('374,242 400,212 420,192 440,176 455,168.5 475,165.5 495,167 509,172');
  poly(g, sky, '364,246 ' + crest + ' 514,174 522,170 541,165 556,160 590,150 590,130 360,130');
  line(g, '#6f8fdc', .9, crest);
  poly(g, NAVY, crest + ' 498,197 492,204 460,214 451,218 431,226 416,230 384,240');
  for (const s of ['387,221 394,213 402,207 412,205 401,213', '390,228 420,213 427,207 425,201 431,199.5 429.5,207 424,217 416.5,230 412.5,231 418.5,220',
    '435,214 447,192 457,192 450,205.5 461,200 460,203 452,207 443,211.5', '453,219 462,201 469,187 474,186 469,196 478.5,190.5 474,195 466,200 463,206.5 467.5,204 459,211 456.5,216',
    '474,202 484,181 495,179 487,197 481,201', '460,215.5 480,206 470,212', '429,226 451,213.5 440,221', '386,240 400,230 394,237']) poly(g, WHITE, s);
  word(g, 'PULSE', 431.5, 196, 12.6, -3.9, 5.2, -9.6, WHITE, 2.05, .7);
  poly(g, RED, '398.5,218 426,194 431,187 459,168.5 452,177 434.5,192 401,217.5'); poly(g, RED, '424,180 433,181 433,190 431,197 433,200 435.5,208.5 428,200 426,192');
  poly(g, NAVY, '436,248 450,236 461,234.5 455,238 468,236 499,221 489,231.5 496.5,229.5 492,235 494.5,236 482,243 486,245 474,250.5 450,250.5');
  line(g, WHITE, .8, '449,243 462,237.5'); line(g, WHITE, .8, '456,248 470,241'); poly(g, 'rgba(70,104,200,.55)', '462,239 488,229 484,238 476,241');
  poly(g, NAVY, '507,182.5 513.5,174.5 542,165.5 553,162 543,167.5 518,176');
  word(g, '4V', 507, 239.5, 8, -.6, 2, -6.5, RED, 2.1, .85); word(g, 'VALVE', 522.5, 236, 3, -.3, .9, -3, NAVY, .75, .7); line(g, BLUE, .9, '519,239.2 536,236.8');
  g.restore(); const k = g.createLinearGradient(0, 243, 0, 290); k.addColorStop(0, '#2d62c4'); k.addColorStop(.3, '#1f3f9c'); k.addColorStop(.32, NAVY); k.addColorStop(1, NAVY);
  for (const s of ['307,243 319,254 313,290.5 302,280', '331,246 340,247 343,252 342,259 328,265', '326,278 340,271 337,289.5']) poly(g, k, s);
  g.save(); g.translate(253, 240); g.rotate(.2); heroMark(g, 0, 0, 5.4, INK); g.restore();
}
function left(g) {                                      // authored in left-photo pixels
  g.save(); tankOnly(g); const L = () => g.transform(-1.165, 0, 0, 1.165, 706 + 201 * 1.165, 514 - 450 * 1.165); L();
  poly(g, '#dcdde0', '372,160 360,169 354,181 357,196 370,210 392,223 377,206 363,192 360,178 366,168');
  const sky = g.createLinearGradient(0, 133, 0, 200); sky.addColorStop(0, '#172e7c'); sky.addColorStop(.3, BLUE); sky.addColorStop(1, '#2347a2');
  const crest = flow('374,157 390,153 410,153 427,157 440,166 455,180 470,197'), back = crest.split(' ').reverse().join(' ');
  poly(g, sky, '310,140 310,110 500,110 500,226 494,221 ' + back + ' 345,151 328,146');
  poly(g, WHITE, '466,190 474,197 498,226 490,224 462,201'); 
  poly(g, NAVY, flow('374,157.5 390,153 410,153 427,157 440,166 456,180') + ' 444,179 432,173 415,169 404,172 402,160 385,161');
  for (const s of ['360,175 368,169 376,168 395,168 410,169 400,174.5 388,174 377,171 379,174 392,180 395,181 390,182 386,180 389,184 386,185 375,181', '403,180 417,171 425,173 411,182.5', '393,187 400,182 412,187 422,194 419,194 407,190 401,189',
    '419,187 436,177 445,180 428,191 426,189', '425,197 438,191 441,193 455,204 453,205 440,201', '438,190 450,182 456,181 459,184 445,193', '454,197 464,192 470,196 463,201']) poly(g, NAVY, s);
  line(g, '#6f8fdc', .8, crest);
  word(g, 'PULSE', 402.5, 167.5, 9.8, 2.5, 4, -6.4, WHITE, 1.5, .72);
  poly(g, RED, '369,166.5 398,157 402,148 407,154 428,155 420,158.5 406,160.5 402,166 401.5,173.5 398,173.5 398,163 390,162');
  poly(g, NAVY, '383,200 395,207 418,213 414,210.5 426,214 439,221.5 402,224 397,219 388,213 391,213 386,208 391,209'); line(g, WHITE, .7, '410,217 424,222'); 
  poly(g, NAVY, '343,151.5 357,155 373,158.5 360,158.5');
  word(g, '4V', 344, 209, 6, .4, 1.8, -5, RED, 1.7, .85); word(g, 'VALVE', 355.5, 208.6, 3, 0, .8, -2.5, NAVY, .65, .7); line(g, BLUE, .7, '354,210.8 370,210.8');
  g.restore(); g.save(); L(); const k = g.createLinearGradient(0, 220, 0, 265); k.addColorStop(0, '#2d62c4'); k.addColorStop(.3, '#1f3f9c'); k.addColorStop(.32, NAVY); k.addColorStop(1, NAVY);
  for (const s of ['513,225 525,232 526.5,265 515,257.5', '533,221 540,220 545,224 545,230.5 534,239', '535,248 545,240 546,255']) poly(g, k, s);
  g.save(); g.translate(574, 220.5); g.rotate(-.2); heroMark(g, 0, 0, 4.6, INK); g.restore();
  g.restore();
}

export function makeTextures() {
  const T = {}, K = 8, [x0, y0, x1, y1] = LIV;
  for (const [n, f] of [['right', right], ['left', left]]) {
    const [c, g] = canvas((x1 - x0) * K, (y1 - y0) * K); g.setTransform(K, 0, 0, K, -x0 * K, -y0 * K); common(g); f(g); shroud(g);
    if (n === 'right') word(g, 'FI', 452, 259.5, 7, 0, 3.4, -3.6, '#e9eaec', 1.4, .8); else word(g, 'FI', 463, 259.5, -7, 0, -3.4, -3.6, '#e9eaec', 1.4, .8); T[n] = texture(c);
  }
  { // seat: charcoal sides, blue-grey top
    const [c, g] = canvas(1040, 400); g.setTransform(4, 0, 0, 4, -640, -640); g.fillStyle = '#1d1e20'; g.fillRect(0, 0, 900, 600);
    const top = '164,176 175,176 190,176 250,187 262,191 280,199 310,206 350,209 375,205 395,192 410,179 420,176 420,150 164,150';
    poly(g, '#55616b', top); line(g, '#0c0c0d', .9, top.split(' ').slice(0, 12).join(' ')); T.seat = texture(c);
  }
  { // beak: u along, v across
    const [c, g] = canvas(1024, 512, WHITE);
    poly(g, '#e3e4e6', '0,190 330,215 400,256 330,297 0,322');
    poly(g, '#22348f', '985,150 1000,200 1000,312 985,362 945,408 905,420 872,396 842,404 868,372 806,380 858,340 780,334 842,306 748,290 836,268 770,240 850,226 800,186 866,184 838,142 884,140 905,96 948,110');
    g.save(); g.translate(915, 222); g.rotate(Math.PI / 2); word(g, 'FI', 0, 0, 40, 0, 9, -34, WHITE, 8, .8); g.restore(); T.beak = texture(c);
  }
  { const [c, g] = canvas(1024, 512, '#f3f4f5'); g.strokeStyle = '#c4c6c9'; g.lineWidth = 6; g.strokeRect(14, 14, 996, 484); xpulse(g, 170, 230, 6.6, INK, true); T.plate = texture(c); }
  { const [c, g] = canvas(1024, 176, WHITE); xpulse(g, 260, 62, 3.7, '#5b5d61', false); word(g, '200', 720, 158, 34, 0, 8, -22, RED, 6, .74); T.strip = texture(c); }
  { // headlamp face
    const [c, g] = canvas(1024, 1024, '#0d0e10'); g.translate(512, 512);
    const cut = f => { g.save(); g.beginPath(); g.arc(0, 0, 452, 0, 7); g.clip(); f(); g.restore(); };
    const m = g.createLinearGradient(0, -450, 0, 450); m.addColorStop(0, '#e9edf0'); m.addColorStop(.45, '#8d9498'); m.addColorStop(1, '#dfe4e7');
    cut(() => {
      g.fillStyle = '#2b2d30'; g.fillRect(-512, -512, 1024, 1024);
      g.fillStyle = m; g.beginPath(); g.moveTo(-370, -60); g.lineTo(-300, -250); g.quadraticCurveTo(-200, -345, 0, -350); g.quadraticCurveTo(200, -345, 300, -250); g.lineTo(370, -60); g.quadraticCurveTo(0, -10, -370, -60); g.fill();
      g.beginPath(); g.moveTo(-330, 170); g.quadraticCurveTo(-230, 90, 0, 84); g.quadraticCurveTo(230, 90, 330, 170); g.quadraticCurveTo(220, 370, 0, 380); g.quadraticCurveTo(-220, 370, -330, 170); g.fill();
      g.fillStyle = '#4b4f53'; for (let i = -5; i < 6; i++) { g.fillRect(i * 36 - 10, -245, 20, 80); if (Math.abs(i) < 5) g.fillRect(i * 26 - 7, 130, 14, 220 - Math.abs(i) * 14); }
      g.fillStyle = '#6d7276'; g.beginPath(); g.moveTo(-440, 20); g.quadraticCurveTo(0, -30, 440, 20); g.lineTo(440, 70); g.quadraticCurveTo(0, 20, -440, 70); g.fill();
    });
    g.strokeStyle = '#a9afb4'; g.lineWidth = 16; g.beginPath(); g.arc(0, 0, 440, 0, 7); g.stroke(); T.lamp = texture(c);
  }
  { // instrument display: LCD behind smoked glass, set to neutral with the engine idling
    const [c, g] = canvas(2048, 1024, '#08090a'), Y = '#1a2224', ghost = 'rgba(26,34,36,.07)';
    const lcd = () => { g.beginPath(); g.moveTo(330, 175); g.lineTo(1718, 175); g.lineTo(1868, 560); g.lineTo(1650, 835); g.lineTo(398, 835); g.lineTo(180, 560); g.closePath(); };
    const bg = g.createLinearGradient(0, 150, 0, 850); bg.addColorStop(0, '#b9c6c4'); bg.addColorStop(1, '#94a4a3'); g.fillStyle = bg; lcd(); g.fill(); g.lineWidth = 10; g.strokeStyle = '#2b3031'; g.stroke();
    const seg = (x, y, w, h, on) => { const t = w * .17, S = [[x + t, y, w - 2 * t, t], [x + w - t, y + t, t, h / 2 - t], [x + w - t, y + h / 2, t, h / 2 - t], [x + t, y + h - t, w - 2 * t, t], [x, y + h / 2, t, h / 2 - t], [x, y + t, t, h / 2 - t], [x + t, y + h / 2 - t / 2, w - 2 * t, t]]; const M = { 0: 63, 1: 6, 2: 91, 3: 79, 4: 102, 5: 109, 6: 125, 7: 7, 8: 127, 9: 111 }[on] ?? 0; S.forEach((r, i) => { g.fillStyle = M >> i & 1 ? Y : ghost; g.fillRect(...r); }); };
    const num = (s, x, y, w, h, gap) => [...s].forEach((d, i) => seg(x + i * (w + gap), y, w, h, d)), txt = (s, x, y, z, a = 'left') => { g.fillStyle = Y; g.font = `700 ${z}px Arial, Helvetica, sans-serif`; g.textAlign = a; g.fillText(s, x, y); };
    for (let i = 0; i < 40; i++) { const h = 46 + i * 1.6; g.fillStyle = i < 6 ? Y : i > 33 ? 'rgba(26,34,36,.3)' : 'rgba(26,34,36,.13)'; g.fillRect(400 + i * 31, 300 - h, 22, h); }
    for (let i = 0; i <= 10; i++) txt(String(i), 404 + i * 122, 345, 34, 'center'); txt('x1000 r/min', 1640, 385, 28, 'right');
    num(' 0', 830, 400, 150, 270, 40); txt('km/h', 1220, 660, 50);
    txt('N', 1430, 620, 190); txt('GEAR', 1436, 680, 34);
    for (let i = 0; i < 6; i++) { g.fillStyle = i < 4 ? Y : ghost; g.fillRect(470, 640 - i * 42, 90 + i * 12, 30); } txt('E', 420, 668, 40); txt('F', 420, 460, 40); txt('FUEL', 470, 710, 34);
    num('004218', 640, 745, 40, 66, 14); txt('ODO', 540, 806, 36); txt('km', 975, 806, 36); num('10', 1210, 745, 40, 66, 14); txt(':', 1318, 800, 60); num('24', 1346, 745, 40, 66, 14);
    // tell-tales in the black surround
    const tell = (x, y, col, s) => { g.fillStyle = col; g.font = '700 46px Arial, sans-serif'; g.textAlign = 'center'; g.fillText(s, x, y); }; tell(700, 135, '#2f6e3b', '◀'); tell(860, 135, '#29457c', 'HI'); tell(1024, 135, '#4be06c', 'N'); tell(1190, 135, '#7a5a18', 'ABS'); tell(1350, 135, '#2f6e3b', '▶');
    g.fillStyle = '#c9cdd0'; g.font = '700 38px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('SET', 760, 915); g.fillText('MODE', 1290, 915);
    const sh = g.createLinearGradient(300, 150, 900, 850); sh.addColorStop(0, 'rgba(255,255,255,.2)'); sh.addColorStop(.42, 'rgba(255,255,255,.05)'); sh.addColorStop(.43, 'rgba(255,255,255,0)'); g.fillStyle = sh; lcd(); g.fill(); T.dash = texture(c);
  }
  { const [c, g] = canvas(256, 256), k = g.createLinearGradient(40, 0, 90, 256); k.addColorStop(0, '#eef4f6'); k.addColorStop(.45, '#cfdde2'); k.addColorStop(.8, '#8fa3ac'); k.addColorStop(1, '#6d8089'); g.fillStyle = k; g.fillRect(0, 0, 256, 256); T.sky = texture(c); }
  // surface grain as tiling normal maps
  const grain = (kind, amp) => {
    const n = 256, H = new Float32Array(n * n); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    if (kind === 'hide') { // leather-like cells
      const P = [...Array(620)].map(() => [rnd() * n, rnd() * n]), B = 16, cells = [...Array(B * B)].map(() => []); P.forEach(p => cells[(p[0] / 16 | 0) + B * (p[1] / 16 | 0)].push(p));
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 1e9, b = 1e9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) for (const p of cells[((x / 16 | 0) + i + B) % B + B * (((y / 16 | 0) + j + B) % B)]) { let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy); const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } H[y * n + x] = Math.min(1, (b - a) / 4); }
    } else for (const [f, w] of kind === 'cast' ? [[32, .5], [64, .8], [128, .7]] : [[64, .5], [128, 1]]) {
      const L = [...Array(f * f)].map(rnd), sm = t => t * t * (3 - 2 * t);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * f, v = y / n * f, i = u | 0, j = v | 0, s = sm(u - i), t = sm(v - j), q = (a, b) => L[a % f + f * (b % f)]; H[y * n + x] += w * ((q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t); }
    }
    const [c, g] = canvas(n, n), d = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const h = (a, b) => H[(b + n) % n * n + (a + n) % n], dx = (h(x - 1, y) - h(x + 1, y)) * amp, dy = (h(x, y + 1) - h(x, y - 1)) * amp, l = Math.hypot(dx, dy, 1), k = (y * n + x) * 4; d.data[k] = 127.5 + dx / l * 127; d.data[k + 1] = 127.5 + dy / l * 127; d.data[k + 2] = 127.5 + 127 / l; d.data[k + 3] = 255; }
    g.putImageData(d, 0, 0); const t = texture(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.channel = 1; return t;
  };
  T.cast = grain('cast', .55); T.fine = grain('fine', .5); T.hide = grain('hide', .6);
  { const [c, g] = canvas(256, 256, '#141517'); poly(g, WHITE, '70,0 256,0 256,256 60,256 128,120'); T.shell = texture(c); }
  { const [c, g] = canvas(512, 512, '#c3c5c8'), s = 3.9; g.setTransform(8, 0, 0, 8, 256, 256);
    g.strokeStyle = '#8f9195'; g.lineWidth = .7; g.beginPath(); g.arc(0, -3, 8, 0, 7); g.stroke(); g.fillStyle = '#7d7f83'; g.beginPath(); g.arc(0, -3, 1.6, 0, 7); g.fill(); heroMark(g, -s * 2.4, 13 + s * .5, s, '#2a2b2e'); T.stator = texture(c); }
  return T;
}
