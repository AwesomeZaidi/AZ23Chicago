import * as THREE from 'three';
// Where the camera is, and what the light is doing, at every point of the scroll.
export const EGG = new THREE.Vector3(0, 3.3, -235);
export const CARD_AT = [0.43, 0.49, 0.55, 0.61];
// The films sit between the egg and the rings. Everything after them is pushed
// GAP later in the scroll and SHIFT further down the road, so the whole journey
// runs from 0 to TOTAL rather than 0 to 1.
// The long flight beside the laser does the same again for the hall: RUN later, FAR further.
export const GAP = .2, SHIFT = -105, RUN = .14, FAR = -200, TOTAL = 1 + GAP + RUN;
// Some stretches take more scrolling than the rest: coming out of the egg and through the door, and "Lift with me".
export const HATCH = [.655, .738], DOOR = .733, LIFT = [.99, 1.055];
const SLOW = [[...HATCH, 3.4], [...LIFT, 2.2]], whole = SLOW.reduce((n, [a, b, k]) => n + (b - a) * (k - 1), TOTAL);
export const toScroll = p => SLOW.reduce((n, [a, b, k]) => n + (k - 1) * Math.max(0, Math.min(b, p) - a), p) / whole;
export const fromScroll = s => { let x = s * whole; for (const [a, b, k] of SLOW) { if (x <= a) break; x = x < a + (b - a) * k ? a + (x - a) / k : x - (b - a) * (k - 1); if (x < b) break; } return x; };
export const FILM_AT = [.775, .815, .855, .895];
export const FILM_POS = FILM_AT.map((_, i) => new THREE.Vector3(i % 2 ? -1.3 : 1.3, 4.7, -294 - i * 24));
const late = k => [k[0] + GAP, [k[1][0], k[1][1], k[1][2] + SHIFT], [k[2][0], k[2][1], k[2][2] + SHIFT]];
const V = (x, y, z) => [x, y, z];

const cam = [
  [0,     V(0, 0, 13),       V(0, 0, 0)],
  [.045,  V(0, -.4, 11),     V(0, 0, 0)],
  [.085,  V(.4, -2.4, 5.6),  V(0, .1, 0)],
  [.12,   V(1.3, -2.2, 2.6), V(-.2, .2, -4)],
  [.145,  V(2.4, -1.5, -14), V(0, -4, -50)],
  [.17,   V(0, 3, -50),      V(0, -5, -78)],
  [.215,  V(1.5, 1, -63),    V(0, -6, -82)],
  [.24,   V(0, 7, -112),     V(0, 4, -150)],
  [.275,  V(-1.4, 3.2, -141), V(.4, 3.4, -162)],
  [.345,  V(-.6, 3.2, -152.5), V(.3, 3.8, -164)],
  [.37,   V(.3, 4, -168),    V(.2, 4.4, -200)],
  [.395,  V(0, 6.5, -206),   V(0, 3.2, -235)],
];
// One full orbit of the egg, pausing at each card, then straight through it.
const orbit = (p, deg, r, y) => {
  const a = deg * Math.PI / 180, d = [Math.sin(a), Math.cos(a)], t = [Math.cos(a), -Math.sin(a)];
  cam.push([p, V(EGG.x + d[0] * r + t[0] * .5, y, EGG.z + d[1] * r + t[1] * .5), V(EGG.x + t[0] * -.35, 3.0, EGG.z - t[1] * .35)]);
};
CARD_AT.forEach((p, i) => { orbit(p - .012, i * 90 - 4, 11.2, 3.7); orbit(p + .012, i * 90 + 5, 10.6, 3.6); orbit(p + .03, i * 90 + 47, 11.5, 4.8); });
cam.push(
  [.655, V(0, 3.6, -225.4), V(0, 3.4, -235)],
  [.668, V(-.9, 1.9, -227.6), V(0, 3.5, -235)],   // the egg opens; look up at him
  [.68,  V(-.4, 2.7, -229.6), V(0, 4.1, -235)],
  [.692, V(.3, 4.35, -231.9), V(0, 4.5, -235)],  // face to face
  [.701, V(1.7, 5.7, -232.6), V(0, 4.7, -237)],
  [.71,  V(1.1, 5.4, -241), V(0, 4.2, -262)],     // over his shoulder as he leaves
  [.722, V(.2, 4.3, -259), V(0, 3.4, -278)],
  [DOOR, V(0, 3.2, -278), V(0, 3.4, -294)],       // through the door
);
FILM_AT.forEach((p, i) => {
  const f = FILM_POS[i], s = Math.sign(f.x);
  cam.push([p - .011, V(-s * .5, 3.7, f.z + 9.6), V(s * .35, 3.55, f.z)], [p + .011, V(-s * .9, 3.7, f.z + 8.3), V(s * .3, 3.6, f.z)], [p + .025, V(-s * 4.6, 3.9, f.z + .5), V(-s * 1.2, 3.9, f.z - 14)]);
});
cam.push(...[
  [.75,  V(.6, 4, -296), V(0, 4, -322)],
  [.81,  V(-.6, 4.2, -336), V(.3, 4.4, -362)],
  [.865, V(.2, 4, -384), V(0, 3.8, -410)],
].map(late), ...[
  // The long flight: swing out beside him and keep pace down the laser.
  [1.088, V(4.2, 4, -503), V(-.6, 3.4, -518)],
  [1.108, V(6.8, 3.3, -528), V(0, 3.3, -529.4)],
  [1.15,  V(7.4, 3, -612), V(0, 3.4, -612.6)],
  [1.192, V(6.2, 3.7, -694), V(0, 3.5, -697)],
  [1.212, V(3, 4, -714), V(0, 3.7, -738)],
], ...[
  [.905, V(.6, 3.4, -424), V(-.2, 3.8, -446)],
  [1,    V(1.4, 2.8, -437), V(.3, 3.6, -458)],
].map(late).map(([p, a, b]) => [p + RUN, V(a[0], a[1], a[2] + FAR), V(b[0], b[1], b[2] + FAR)]));
// Cubic through unevenly spaced keys, with flat ends.
export function sampler(keys, get) {
  const n = keys.length, len = get(keys[0]).length;
  const tan = keys.map((k, i) => {
    if (i === 0 || i === n - 1) return new Array(len).fill(0);
    const a = keys[i - 1], b = keys[i + 1], h0 = k[0] - a[0], h1 = b[0] - k[0];
    return get(k).map((v, c) => { const s0 = (v - get(a)[c]) / h0, s1 = (get(b)[c] - v) / h1; return s0 * s1 <= 0 ? 0 : (h0 + h1) * 3 / ((2 * h1 + h0) / s0 + (h1 + 2 * h0) / s1); });
  });
  return (p, out) => {
    let i = 0; while (i < n - 2 && p > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], t = Math.max(0, Math.min(1, (p - keys[i][0]) / h)), t2 = t * t, t3 = t2 * t;
    const a = get(keys[i]), b = get(keys[i + 1]);
    for (let c = 0; c < len; c++) out[c] = (2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * h * tan[i][c] + (3 * t2 - 2 * t3) * b[c] + (t3 - t2) * h * tan[i + 1][c];
    return out;
  };
}
export const camPos = sampler(cam, k => k[1]), camLook = sampler(cam, k => k[2]);

const c = h => new THREE.Color(h).toArray();
//      p     sky top      horizon      below        key light    key strength, position     fill      fill  fog
const env = [
  [0,    '#050208', '#1a0307', '#090106', '#ff2a18', 150, [0, 0, -.9],     '#8b95b8', .95, .010],
  [.09,  '#240306', '#4a0709', '#120205', '#ff2a18', 130, [0, .5, -.6],     '#a06a70', .6,  .012],
  [.145, '#030303', '#0a0605', '#030303', '#ff3a20', 60,  [0, -2, -30],    '#445048', .4,  .014],
  [.17,  '#010301', '#03130a', '#010402', '#49ff8a', 420, [0, -4, -78],    '#355544', .5,  .013],
  [.215, '#010201', '#041a0c', '#010402', '#49ff8a', 320, [0, -4, -78],    '#355544', .4,  .016],
  [.24,  '#2a0403', '#7c1009', '#0c0201', '#ff6a2a', 120, [1.5, 7, -166],  '#5a2a24', .5,  .010],
  [.28,  '#6e0c06', '#c42a10', '#1a0503', '#ffa040', 150, [1, 2, -157],    '#ff9a80', .8,  .009],
  [.35,  '#8a1208', '#dc3a18', '#200704', '#ffa040', 150, [1, 2, -157],    '#ffb8a0', .9,  .008],
  [.395, '#1a1013', '#38201f', '#160c10', '#ff5030', 90,  [0, 3.4, -235],  '#a898b0', .9,  .012],
  [.45,  '#1c0b12', '#4a1a1e', '#14070b', '#ff4a2c', 130, [0, 3.4, -235],  '#c0a0c0', .9,  .012],
  [.52,  '#2c0408', '#77100e', '#140205', '#ff3a24', 150, [0, 3.4, -235],  '#d09aa8', .8,  .012],
  [.65,  '#380508', '#8a1410', '#180205', '#ff3a24', 150, [0, 3.4, -235],  '#d09aa8', .9,  .011],
  [.672, '#2a0306', '#6a0d0c', '#120204', '#ff3420', 170, [0, 2, -238],    '#ffe2dc', 1.5, .011],
  [.7,   '#2a0305', '#5c0c0a', '#140203', '#ff3a26', 120, [0, 2, -238],    '#ffe2dc', 1.6, .011],
  [.713, '#0b0d10', '#33383e', '#0a0b0d', '#ff3a26', 90,  [0, 4, -274],    '#cfd4e0', 1.3, .013],
  [.73,  '#14080a', '#4a2526', '#0c0506', '#ff3a26', 170, [0, 4, -276],    '#e0ccd0', 1.3, .013],
  [.737, '#3a0504', '#7a0c08', '#1c0202', '#ff4a30', 60,  [0, 9, -285],    '#ffd0c4', 1.5, .013],
  [.75,  '#040304', '#0b0607', '#030203', '#ff4a30', 40,  [0, 9, -285],    '#d8d4e8', 1.5, .013],
  [.92,  '#040304', '#0b0607', '#030203', '#ff4a30', 40,  [0, 9, -370],    '#d8d4e8', 1.5, .013],
  [0.945, '#08090b', '#15161a', '#060608', '#ff4a30', 40,  [2, 8, -415],    '#e4e4f0', 1.7, .010],
  [0.99,  '#5a0705', '#8c120c', '#3a0504', '#ff5a3a', 60,  [0, 9, -450],    '#ffc0b0', 1.8, .009],
  [1.06,  '#6a0906', '#9c160e', '#3c0504', '#ff5a3a', 60,  [0, 9, -500],    '#ffc0b0', 1.7, .010],
  [1.082, '#3a0505', '#5e0d0a', '#1c0303', '#ff5a3a', 60,  [0, 2, -520],    '#ffd8d0', 1.6, .011],
  [1.108, '#0d0f12', '#2c3136', '#08090b', '#ff3a26', 70,  [0, 1, -540],    '#dfe3ee', 1.7, .011],
  [1.19,  '#0d0f12', '#2c3136', '#08090b', '#ff3a26', 70,  [0, 1, -690],    '#dfe3ee', 1.7, .011],
  [1.11 + RUN, '#240404', '#5a0c08', '#120202', '#ff4a30', 160, [-1.6, 4, -559 + FAR], '#c88a80', 1.1, .013],
  [TOTAL,      '#1c0303', '#4c0a07', '#0e0202', '#ff4a30', 190, [-1.6, 4, -559 + FAR], '#c88a80', 1.0, .014],
].map(e => [e[0], [...c(e[1]), ...c(e[2]), ...c(e[3]), ...c(e[4]), e[5], ...e[6], ...c(e[7]), e[8], e[9]]]);
export const light = sampler(env, k => k[1]);

export const thread = new THREE.CatmullRomCurve3([
  [0, -26, 6], [-.8, -13, 1], [-3, -9, -14], [-9, 2, -36], [-10, 5, -54], [-5, -2, -68], [-1, -7.5, -76], [4, -6.5, -84], [8, -1, -92],
  [7, 3, -108], [3, 1.5, -124], [.6, .9, -138], [-1.6, 2.4, -150], [.4, 3.1, -158], [3.4, 3.6, -166], [6, 6, -182], [3, 10, -204], [3.5, 8, -220],
  [4.2, 4.6, -230], [2.4, 2.6, -239], [-3.4, 3, -238.6], [-4, 4, -231.6], [.4, 4.8, -229.8], [5, 4, -234], [4.6, 2.6, -243], [2.4, 1.6, -256],
  [-.6, 2.2, -266], [0, 2, -278], [1, 1.7, -286], [3, 1.4, -296], [-3, 1.4, -320], [3, 1.4, -344], [-3, 1.5, -368],
  [-4, 6.4, -393], [1.6, 7, -411], [3.4, 4, -427], [.6, 2.2, -445], [-3, 5, -463], [1.2, 6.8, -483], [1.6, 4, -500], [.3, 1.9, -520], [0, 1.7, -545], [0, 1.9, -590], [0, 1.6, -640], [0, 1.8, -690],
  [3, 3, -505 + FAR], [.4, 1.4, -529 + FAR], [-1.6, .2, -551 + FAR], [-1.6, -6, -559 + FAR],
].map(p => new THREE.Vector3(...p)), false, 'centripetal');
