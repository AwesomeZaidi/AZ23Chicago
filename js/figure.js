import * as THREE from 'three';
// The flying figure: capsules blended into one body with a distance field,
// then turned into a mesh with surface nets. Head points down -z.
const col = { shirt: [.86, .84, .82], skin: [.5, .27, .17], pants: [.035, .045, .1], hair: [.02, .017, .02], shoe: [.8, .78, .74] };
const parts = [
  ['skin', [0, .21, -.52], [0, .29, -.67], .062, .06],
  ['skin', [0, .31, -.72], [0, .29, -.79], .112, .09],
  ['hair', [0, .355, -.7], [0, .36, -.77], .118, .1],
  ['shirt', [-.15, .12, -.43], [.15, .12, -.43], .12, .12],
  ['shirt', [0, .09, -.42], [0, .0, -.02], .165, .15],
  ['shirt', [-.08, -.01, .02], [.08, -.01, .02], .125, .125],
  ['shirt', [-.21, .14, -.45], [-.37, .1, -.38], .095, .09],
  ['shirt', [.21, .14, -.45], [.35, .06, -.35], .095, .09],
  ['skin', [-.33, .11, -.4], [-.51, .06, -.3], .056, .048],
  ['skin', [-.51, .06, -.3], [-.73, .13, -.17], .047, .034],
  ['skin', [-.73, .13, -.17], [-.81, .15, -.12], .04, .024],
  ['skin', [.32, .08, -.38], [.49, -.03, -.22], .056, .048],
  ['skin', [.49, -.03, -.22], [.6, -.12, .02], .047, .034],
  ['skin', [.6, -.12, .02], [.63, -.14, .11], .04, .024],
  ['pants', [-.07, -.03, .1], [.07, -.03, .1], .128, .128],
  ['pants', [-.09, -.05, .12], [-.18, -.08, .52], .108, .078],
  ['pants', [-.18, -.08, .52], [-.23, .04, .9], .078, .062],
  ['pants', [.09, -.05, .12], [.15, -.23, .48], .108, .078],
  ['pants', [.15, -.23, .48], [.2, -.2, .88], .078, .062],
  ['shoe', [-.23, .06, .93], [-.24, -.03, 1.12], .062, .048],
  ['shoe', [.2, -.19, .91], [.21, -.28, 1.1], .062, .048],
];
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
function field(x, y, z) {
  let d = 9; const near = {};
  for (const [m, a, b, r0, r1] of parts) {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
    const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
    let s = Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (r0 + (r1 - r0) * t);
    if (!(near[m] < s)) near[m] = s;
    if (m === 'shirt') s += .008 * Math.sin(z * 30 + x * 14) * Math.sin(x * 19 - z * 9);
    d = smin(d, s, .055);
  }
  return [d, near];
}
function tint(near) {
  const best = Math.min(...Object.values(near)), c = [0, 0, 0]; let sum = 0;
  for (const m in near) { const w = Math.exp((best - near[m]) / .007); sum += w; col[m].forEach((v, i) => c[i] += v * w); }
  return c.map(v => v / sum);
}
export function figureGeometry(step = .02) {
  const min = [-.92, -.42, -.98], n = [Math.ceil(1.7 / step), Math.ceil(.96 / step), Math.ceil(2.24 / step)];
  const [nx, ny, nz] = n, at = (i, j, k) => i + nx * (j + ny * k), v = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = field(min[0] + i * step, min[1] + j * step, min[2] + k * step)[0];
  const pos = [], colr = [], nor = [], idx = [], cell = new Int32Array(v.length).fill(-1);
  const E = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = []; for (let q = 0; q < 8; q++) c.push(v[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]);
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) {
      const t = c[a] / (c[a] - c[b]);
      x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++;
    }
    if (!m) continue;
    const X = min[0] + (i + x / m) * step, Y = min[1] + (j + y / m) * step, Z = min[2] + (k + z / m) * step, e = .008;
    cell[at(i, j, k)] = pos.length / 3; pos.push(X, Y, Z); colr.push(...tint(field(X, Y, Z)[1]));
    const g = [field(X + e, Y, Z)[0] - field(X - e, Y, Z)[0], field(X, Y + e, Z)[0] - field(X, Y - e, Z)[0], field(X, Y, Z + e)[0] - field(X, Y, Z - e)[0]], l = Math.hypot(...g) || 1;
    nor.push(g[0] / l, g[1] / l, g[2] / l);
  }
  const S = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = at(i, j, k), inside = v[o] < 0;
    for (let a = 0; a < 3; a++) {
      if (inside === v[o + S[a]] < 0) continue;
      const u = S[(a + 1) % 3], w = S[(a + 2) % 3], q = [cell[o], cell[o - u], cell[o - u - w], cell[o - w]];
      if (inside) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.setIndex(idx);
  return g;
}
