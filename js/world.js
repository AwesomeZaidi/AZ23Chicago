import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { createFluid } from './fluid.js';
import { camPos, camLook, light, thread, EGG, GAP, SHIFT, RUN, FAR, DOOR, LIFT, CARD_AT, FILM_AT, FILM_POS } from './path.js';
import { art } from './cards.js';

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const span = (a, b) => a + (b - a) * rnd();
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const windowed = (p, a, b, f = .012) => smooth(a, a + f, p) * (1 - smooth(b - f, b, p));

const NOISE = `
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}`;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const glowTex = () => canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.12, 'rgba(255,255,255,.55)'); r.addColorStop(.4, 'rgba(255,255,255,.13)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });

// Chipped boulders: a ball cut by random planes, then roughened.
function rockGeometry(detail) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal'), 1e-4);
  const planes = Array.from({ length: 13 }, () => [new THREE.Vector3(span(-1, 1), span(-1, 1), span(-1, 1)).normalize(), span(.7, .98)]);
  const o = [span(0, 9), span(0, 9), span(0, 9)], p = g.attributes.position, v = new THREE.Vector3();
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  const wave = (x, y, z) => { x += o[0]; y += o[1]; z += o[2]; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), w = f(y - j), q = f(z - k), m = (a, b, t) => a + (b - a) * t;
    return 2 * m(m(m(hash(i, j, k), hash(i + 1, j, k), u), m(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), w), m(m(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), m(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), w), q) - 1; };
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let r = 1.12; for (const [n, d] of planes) { const c = v.dot(n); if (c > .01) { const q = d / c, k = .07, h = Math.max(k - Math.abs(r - q), 0) / k; r = Math.min(r, q) - h * h * k * .25; } }
    let rough = 0, a = .055; for (let f = 2.2; f < (detail > 20 ? 30 : 5); f *= 2.1) { rough += a * wave(v.x * f, v.y * f, v.z * f); a *= .52; }
    v.multiplyScalar(r + rough); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}

const cardArt = project => canvasTex(1024, 640, art[project.art]);

function glyphTex() {
  return canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const s = 6;
    for (let col = 0; col < 5; col++) for (let row = 0; row < 14; row++) {
      if (rnd() < .42) continue;
      const lit = span(.25, 1), pat = Array.from({ length: 35 }, () => rnd() < .55);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) if (pat[(y >> 1) * 7 % 28 + (x >> 1)] ) { g.fillStyle = `rgba(255,70,45,${lit})`; g.fillRect(20 + col * 100 + x * s, 10 + row * 72 + y * s, s - 2, s - 2); }
    }
  });
}

// One name set in lamp dots, like a sign.
function nameTex(name) {
  const lh = 36, c = document.createElement('canvas'), s = c.getContext('2d', { willReadFrequently: true }), f = '600 29px Geist, Arial';
  s.font = f; const lw = c.width = Math.ceil(s.measureText(name).width) + 8; c.height = lh; s.font = f; s.fillStyle = '#fff'; s.fillText(name, 4, 26);
  const px = s.getImageData(0, 0, lw, lh).data, k = 8, t = canvasTex(lw * k, lh * k, g => { for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) { const v = px[(y * lw + x) * 4 + 3]; if (v > 60) { g.fillStyle = `rgba(255,255,255,${v / 255})`; g.beginPath(); g.arc((x + .5) * k, (y + .5) * k, k * .42, 0, 7); g.fill(); } } });
  t.userData = { aspect: lw / lh }; return t;
}

export function createWorld(canvas, { projects, names, films, character, calm }) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, 1.5);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, .05, 400);
  scene.fog = new THREE.FogExp2(0, .01);
  const time = { value: 0 }, fogC = { value: scene.fog.color }, fogD = { value: .01 };
  const fill = new THREE.DirectionalLight(0xffffff, 1), amb = new THREE.AmbientLight(0xffffff, .12), key = new THREE.PointLight(0xff2a18, 200, 0, 2);
  scene.add(fill, fill.target, amb, key);
  const face = new THREE.PointLight(0xffd9c8, 0, 0, 2); scene.add(face); // warms him when he is close
  const glow = glowTex();
  const zones = []; // [object, from, to]
  const zone = (a, b) => { const g = new THREE.Group(); scene.add(g); zones.push([g, a, b]); return g; };
  const sprite = (parent, color, size, pos, k = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); s.position.set(...pos); parent.add(s); return s; };
  const hot = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false });

  // Sky
  const skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, time };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + `varying vec3 d;uniform vec3 top,mid,low;uniform float time;void main(){vec3 n=normalize(d);float y=n.y;
      vec3 c=y>0.?mix(mid,top,pow(clamp(y*1.7,0.,1.),.7)):mix(mid,low,smoothstep(0.,.35,-y));
      c*=.55+.9*fbm(n*3.+time*.012);gl_FragColor=vec4(c,1.);}` }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  // Dust: one box of points that wraps around the camera, so it never runs out.
  const N = 7000, box = 46, dp = new Float32Array(N * 3), ds = new Float32Array(N);
  for (let i = 0; i < N; i++) { dp.set([rnd() * box, rnd() * box, rnd() * box], i * 3); ds[i] = Math.pow(rnd(), 9) * 3.4 + .3; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('s', new THREE.BufferAttribute(ds, 1));
  const dustU = { time, cam: { value: new THREE.Vector3() }, px: { value: 1 }, tint: { value: new THREE.Color() } };
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms: dustU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float s;uniform vec3 cam;uniform float px,time;varying float a;varying float w;void main(){
      vec3 p=mod(position+vec3(sin(time*.1+position.y),time*.12,cos(time*.08+position.x))-cam,${box}.)-${box / 2}.;
      vec4 v=viewMatrix*vec4(p+cam,1.);gl_Position=projectionMatrix*v;float z=-v.z;float r=s*px*.055/max(z,.4);
      gl_PointSize=clamp(r,1.8,px*.05);float big=smoothstep(px*.008,px*.045,r);
      a=smoothstep(${box / 2}.,12.,length(p))*smoothstep(.3,1.6,z)*mix(1.,.16,big)*clamp(r/1.8,.35,1.);w=fract(position.x*7.3);}`,
    fragmentShader: `uniform vec3 tint;varying float a,w;void main(){float r=length(gl_PointCoord-.5)*2.;float k=smoothstep(1.,.55,r);
      gl_FragColor=vec4(mix(tint,vec3(1.,.95,.88),w*.75)*k*a*1.5,1.);}` }));
  dust.frustumCulled = false; scene.add(dust);

  // The thread
  const tube = new THREE.TubeGeometry(thread, 5200, .05, 10, false);
  const threadU = { time, fogC, fogD, cut: { value: 1 } };
  const line = new THREE.Mesh(tube, new THREE.ShaderMaterial({ uniforms: threadU,
    vertexShader: `varying vec2 u;varying vec3 n,e;void main(){u=uv;float w=.55+.75*pow(.5+.5*sin(uv.x*90.),2.);vec3 p=position+normal*(.05*w-.02);
      vec4 v=modelViewMatrix*vec4(p,1.);n=normalMatrix*normal;e=-v.xyz;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec2 u;varying vec3 n,e;uniform float time,fogD;uniform vec3 fogC;void main(){float f=pow(max(dot(normalize(n),normalize(e)),0.),1.6);
      float pulse=pow(.5+.5*sin(u.x*230.-time*2.2),10.);vec3 c=mix(vec3(.75,.02,.012),vec3(2.5,.2,.07),f)*.85+vec3(2.4,.75,.5)*pow(f,3.)*(.42+1.5*pulse);
      float d=length(e);c=mix(fogC,c,exp(-pow(d*fogD*.62,2.)));gl_FragColor=vec4(c,1.);}` }));
  line.frustumCulled = false; scene.add(line);

  // Rocks
  const rocks = [0, 1, 2, 3].map(() => rockGeometry(44)), small = [0, 1].map(() => rockGeometry(6));
  const stone = new THREE.MeshStandardMaterial({ color: 0x77757c, roughness: .96 });
  const field = (parent, n, place) => small.map((g) => {
    const m = new THREE.InstancedMesh(g, stone, n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { place(o); o.rotation.set(span(0, 6), span(0, 6), span(0, 6)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    m.frustumCulled = false; parent.add(m); return m;
  });

  // 0 · the horizon
  const Z0 = zone(-1, .155), ring = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + Math.PI / 2, r = 4.35 + span(-.2, .25), m = new THREE.Mesh(rocks[i % 4], stone);
    m.position.set(Math.cos(a) * r * 1.1, Math.sin(a) * r, span(-1, .7)); m.scale.set(span(.95, 1.2), span(.95, 1.25), 1); m.rotation.set(span(0, 6), span(0, 6), span(0, 6)); m.userData.s = span(-.08, .08); Z0.add(m); ring.push(m);
  }
  field(Z0, 60, o => { o.position.set(span(-24, 24), span(-15, 15), span(-34, 4)); if (o.position.length() < 7) o.position.z -= 14; o.scale.setScalar(span(.05, .4)); });
  const bar = (w, h, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, .03), m); b.position.set(x, y, z); Z0.add(b); };
  const red = hot(1.9, .1, .05);
  // One line only: an upright through it reads as a cross.
  bar(9.4, .055, 0, 0, 0, hot(4, .8, .6)); bar(60, .02, 0, 0, -.2, hot(.7, .04, .03));
  for (const k of [-2.6, -1.35, 1.35, 2.6]) bar(.035, .26, k, .24, 0, red);
  for (const [x, y] of [[-3.9, .3], [2, .22], [2.3, -.3], [-2.9, -.22]]) for (let l = 0; l < 2; l++) for (let q = 0; q < 9; q++) if (rnd() > .25) bar(span(.03, .11), .035, x + q * .13, y - l * .08, .02, red);
  sprite(Z0, '#ff1a0c', 15, [0, 0, -.6], .42); sprite(Z0, '#ff5a30', 4.6, [0, 0, .1], .8);

  // 1 · the green blast
  const Z1 = zone(.135, .245), blast = [];
  for (let i = 0; i < 130; i++) {
    const m = new THREE.Mesh(small[i % 2], stone), d = new THREE.Vector3(span(-1, 1), span(-.5, 1), span(-1, 1)).normalize();
    m.userData = { d, v: span(3, 24), r: span(-3, 3) }; m.scale.setScalar(Math.pow(rnd(), 3) * 1.25 + .08); m.rotation.set(span(0, 6), span(0, 6), 0); Z1.add(m); blast.push(m);
  }
  const blastC = new THREE.Vector3(0, -5, -79);
  sprite(Z1, '#1fd05c', 26, blastC.toArray(), .5); sprite(Z1, '#a8ffc6', 4, blastC.toArray(), 1.4);

  // Grass, shared by two places
  const blade = new THREE.PlaneGeometry(1, 1, 1, 6); blade.translate(0, .5, 0);
  function grass(parent, count, radius, height, center, lamp, tipColor, spread, hollow = 0) {
    const g = new THREE.InstancedBufferGeometry(); g.index = blade.index; g.setAttribute('position', blade.attributes.position);
    const a = new Float32Array(count * 4), b = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) { const r = hollow + Math.pow(rnd(), .62) * (radius - hollow), t = rnd() * Math.PI * 2; a.set([Math.cos(t) * r, Math.sin(t) * r, height * span(.45, 1.15) * (1 - .35 * r / radius), rnd()], i * 4); b.set([Math.cos(t) * r / radius * spread + span(-.35, .35), Math.sin(t) * r / radius * spread + span(-.35, .35), span(.014, .034), rnd() * 6.28], i * 4); }
    g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = count;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { time, fogC, fogD, lamp: { value: new THREE.Vector3(...lamp) }, tip: { value: new THREE.Color(tipColor) } },
      vertexShader: `attribute vec4 a,b;uniform float time;varying float h;varying vec3 w;varying float q;void main(){h=position.y;q=a.w;
        float drop=-.09*dot(a.xy,a.xy)*.35;vec2 lean=b.xy+.16*vec2(sin(time*1.1+a.x*1.3+a.w*3.),cos(time*.9+a.y*1.5));
        vec3 p=vec3(a.x,drop,a.y)+vec3(lean.x*h*h,h-.32*h*h*dot(lean,lean)*.6,lean.y*h*h)*a.z;
        vec4 v=viewMatrix*modelMatrix*vec4(p,1.);v.x+=position.x*b.z*(1.-h*h*.93);w=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying float h,q;varying vec3 w;uniform vec3 lamp,tip,fogC;uniform float fogD;void main(){float d=distance(w,lamp);
        vec3 c=mix(vec3(.012,.004,.004),tip*(.35+.6*q),h*h*.9+.06);c+=vec3(1.9,.46,.15)*(.25+h)*(.5+q)*1.5/(1.+d*d*1.5);
        float z=distance(w,cameraPosition);c=mix(fogC,c,exp(-pow(z*fogD,2.)));gl_FragColor=vec4(c,1.);}` }));
    m.position.set(...center); m.frustumCulled = false; parent.add(m); return m;
  }

  // 2 · the frame on the hill
  const Z2 = zone(.225, .385);
  const gg = new THREE.PlaneGeometry(240, 200, 90, 80); gg.rotateX(-Math.PI / 2);
  for (let i = 0, p = gg.attributes.position; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z); p.setY(i, Math.sin(x * .07) * Math.cos(z * .06) * Math.min(1, d / 40) * 2.2 - .25 - Math.min(1.1, d * .09)); }
  gg.computeVertexNormals();
  const land = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: 0x2a1512, roughness: 1 })); land.position.set(0, 0, -160); Z2.add(land);
  grass(Z2, 15000, 5.4, 2, [.7, 0, -158.6], [1, 1.1, -157.4], '#8f2a10', 1.1);
  for (let i = 0; i < 5; i++) grass(Z2, 1500, 2.6, 1.3, [span(-16, 16), -.7, -157 - i * 5], [1, 1.1, -157.4], '#5c170b', .9);
  const fs = new THREE.Shape(), W = 2.5, H = 3.5, R = .35, T = .5;
  const rr = (s, w, h, r) => { s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); };
  rr(fs, W, H, R); const hole = new THREE.Path(); rr(hole, W - T, H - T, .16); fs.holes.push(hole);
  const frame = new THREE.Group(); frame.position.set(.5, 4, -162); frame.rotation.set(-.05, -.24, -.12);
  frame.add(new THREE.Mesh(new THREE.ExtrudeGeometry(fs, { depth: .5, bevelSize: .05, bevelThickness: .05, bevelSegments: 3 }), new THREE.MeshStandardMaterial({ color: 0x3a1a1a, metalness: .55, roughness: .32 })));
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(2 * (W - T), 2 * (H - T)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float time;void main(){float g=smoothstep(.9,.1,distance(u,vec2(.72,.5+.05*sin(time*.4))));gl_FragColor=vec4(vec3(1.3,.26,.1)*g,.5*g);}` })); pane.position.z = .1; frame.add(pane);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(.03, 2 * H - .8, .03), hot(1.9, 1.7, 1.8)); edge.position.set(-W - .06, 0, .56); frame.add(edge);
  Z2.add(frame); sprite(Z2, '#ffb050', 5, [1, 1.3, -157.4], .85); sprite(Z2, '#ff5a28', 26, [6, 9, -190], .8);
  const marks = [[-W, H * .72, .5], [W - .3, H * .4, .5], [-W + .3, -.4, .5], [W, H * .06, .5], [-.2, H - .2, .5]].map(m => new THREE.Vector3(...m));

  // 3 · the egg and its cards
  const Z3 = zone(.36, .722);
  field(Z3, 330, o => { do o.position.set(span(-32, 32), span(-18, 22), -235 + span(-34, 30)); while (Math.hypot(o.position.x, o.position.y - 3, o.position.z + 235) < 15 || (Math.abs(o.position.x) < 4 && Math.abs(o.position.y - 4) < 4)); o.scale.setScalar(Math.pow(rnd(), 2) * 1 + .1); });
  const isle = new THREE.Mesh(rocks[1], new THREE.MeshStandardMaterial({ color: 0x2c1516, roughness: 1 })); isle.scale.set(5.2, 3.2, 5.2); isle.position.set(0, -2.7, -235); Z3.add(isle);
  grass(Z3, 13000, 4.3, 1.9, [0, .45, -235], [0, 2, -235], '#7a0f10', .9, 1.35);
  const eg = new THREE.SphereGeometry(1, 96, 72); for (let i = 0, p = eg.attributes.position; i < p.count; i++) { const y = p.getY(i), k = 1 - .2 * y - .04 * y * y; p.setXYZ(i, p.getX(i) * 1.95 * k, y * 2.6, p.getZ(i) * 1.95 * k); } eg.computeVertexNormals();
  const eggU = { time, near: { value: 0 }, open: { value: 0 } };
  const eggMat = side => new THREE.ShaderMaterial({ side, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: eggU,
    vertexShader: 'varying vec3 n,e,o;void main(){o=position;n=normalMatrix*normal;vec4 v=modelViewMatrix*vec4(position,1.);e=-v.xyz;gl_Position=projectionMatrix*v;}',
    fragmentShader: NOISE + `varying vec3 n,e,o;uniform float time,near,open;float bolt(vec3 p,float w){vec3 q=p+.55*vec3(ns(p*2.3+time*.25),ns(p*2.3+9.),ns(p*2.3+31.));
      float a=abs(ns(q*1.7+vec3(0,time*.16,0))-.5);return w/(a+w);}
      void main(){float gone=fbm(o*1.5+3.)-open*1.05;if(gone<-.05)discard;vec3 E=normalize(e),N=normalize(n);if(dot(N,E)<0.)N=-N;float f=pow(1.-max(dot(N,E),0.),2.6);
      float l=pow(bolt(o,.012),1.4)+.6*pow(bolt(o*1.9+4.,.008),1.4);float cloud=smoothstep(.42,.75,fbm(o*.9+time*.05));
      vec3 H=normalize(E+normalize(vec3(-.5,.9,.4)));float s=pow(max(dot(N,H),0.),190.)*5.+pow(max(dot(N,normalize(E+vec3(.7,.5,.1))),0.),90.)*1.2;
      vec3 c=vec3(.42,.3,.8)*f*.75+vec3(1.,.62,1.05)*l*(.6+near*.8)+vec3(.5,.09,.3)*cloud*.3+vec3(s*.45);c+=vec3(1.5,.75,1.5)*smoothstep(.05,0.,gone)*step(.001,open);c*=1.-open*.55;
      gl_FragColor=vec4(c,clamp(f*.55+cloud*.2+.1,0.,1.)*smoothstep(-.05,.02,gone));}` });
  const egg = new THREE.Group(); egg.position.copy(EGG); for (const s of [THREE.BackSide, THREE.FrontSide]) { const m = new THREE.Mesh(eg, eggMat(s)); m.renderOrder = s === THREE.BackSide ? 2 : 4; egg.add(m); } Z3.add(egg);
  const core = sprite(egg, '#ffb45a', 2.1, [.3, -.4, 0], .9); core.renderOrder = 3; sprite(Z3, '#ff2412', 20, EGG.toArray(), .3);
  const plate = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); return s; };
  // Violet light swirling round the egg, and two lamps that travel with the camera.
  const swirlU = { time, on: { value: 0 } }, swirl = new THREE.Mesh(new THREE.RingGeometry(2.4, 17, 96, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: swirlU,
    vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + `varying vec2 q;uniform float time,on;void main(){float r=length(q),a=atan(q.y,q.x)+r*.33-time*.12;vec2 d=vec2(cos(a),sin(a));float n=fbm(vec3(d*r*.42,time*.06)+3.);
      float k=smoothstep(2.4,5.5,r)*(1.-smoothstep(6.,17.,r))*pow(max(n,1e-4),2.6)*1.15;gl_FragColor=vec4(mix(vec3(.75,.1,.8),vec3(.16,.22,.95),smoothstep(5.,12.,r+n*3.))*k*on,1.);}` }));
  swirl.rotation.set(-Math.PI / 2 + .13, .06, 0); swirl.position.set(EGG.x, 2.9, EGG.z); swirl.renderOrder = 1; Z3.add(swirl);
  const flares = [-1, 1].map(s => { const g = new THREE.Group(); g.userData.s = s; sprite(g, '#ff7a3a', 2.2, [0, 0, 0], 1.1); const w = sprite(g, '#ff2a18', 1, [0, 0, 0], .8); w.scale.set(15, .32, 1); Z3.add(g); return g; });
  const cards = projects.map((pr, i) => {
    const a = i * Math.PI / 2, g = new THREE.Group(), side = new THREE.MeshStandardMaterial({ color: pr.color, emissive: pr.color, emissiveIntensity: .22, roughness: .22, metalness: .35 }), dark = new THREE.Color(pr.color).multiplyScalar(.12);
    const map = cardArt(pr), face = new THREE.MeshBasicMaterial({ map, color: 0xd8d8d8 }), back = new THREE.MeshStandardMaterial({ color: dark, roughness: .5 });
    // A slab with soft corners and a lit edge; the picture sits just proud of it.
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(plate(1.7, 1.0625, .13), { depth: .12, bevelSize: .035, bevelThickness: .04, bevelSegments: 4, curveSegments: 10 }), [back, side]); body.position.z = -.06;
    const pic = new THREE.ShapeGeometry(plate(1.68, 1.05, .12), 10); for (let k = 0, q = pic.attributes.position, uv = pic.attributes.uv; k < q.count; k++) uv.setXY(k, q.getX(k) / 3.36 + .5, q.getY(k) / 2.1 + .5);
    const front = new THREE.Mesh(pic, face); front.position.z = .104; g.add(body, front);
    g.position.set(EGG.x + Math.sin(a) * 5.3 - Math.cos(a) * 1.0, 3.85, EGG.z + Math.cos(a) * 5.3 + Math.sin(a) * 1.0); g.rotation.y = a + .2; Z3.add(g); return g;
  });

  // Out of the egg: hoops thrown off him as he wakes.
  const halos = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, .007, 8, 160), new THREE.MeshStandardMaterial({ color: 0xcfc2b8, emissive: 0xffb890, emissiveIntensity: .16, metalness: .75, roughness: .25 })); m.scale.z = 3; m.visible = false; Z3.add(m); return m; });

  // The door on the hill
  const ZD = zone(.701, .744), DZ = -278, hill = new THREE.PlaneGeometry(260, 150, 90, 60); hill.rotateX(-Math.PI / 2);
  for (let i = 0, q = hill.attributes.position; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i) - 20; q.setY(i, 5.6 * Math.exp(-(x * x) / 900 - (z + 20) ** 2 / 240) - 5.4 + Math.sin(x * .09) * Math.cos(z * .11) * .9 * Math.min(1, Math.abs(x) / 12)); } hill.computeVertexNormals();
  const mound = new THREE.Mesh(hill, new THREE.MeshStandardMaterial({ color: 0x35373c, roughness: 1 })); mound.position.set(0, 0, DZ); ZD.add(mound);
  grass(ZD, 9000, 9, 1.2, [0, .2, DZ + 6], [0, 1.2, DZ + 1], '#4a1512', .9, .6);
  field(ZD, 150, o => { o.position.set(span(-45, 45), span(7, 34), DZ + span(-34, 24)); o.scale.setScalar(Math.pow(rnd(), 2) * 1.5 + .12); });
  const door = new THREE.Group(), jamb = hot(4.2, .7, .42); door.position.set(0, 3, DZ); ZD.add(door);
  for (const [w, h, x, y] of [[.13, 5.8, -1.6, 0], [.13, 5.8, 1.6, 0], [3.33, .13, 0, 2.9]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, .3), jamb); b.position.set(x, y, 0); door.add(b); }
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 5.8), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + `varying vec2 u;uniform float time;void main(){float n=fbm(vec3(u*vec2(3.,5.),time*.5)),e=1.-min(min(u.x,1.-u.x)*3.1,(1.-u.y)*4.);gl_FragColor=vec4(vec3(1.5,.12,.06)*(.35+n*.9+max(e,0.)*1.2),.9);}` })); door.add(veil);
  sprite(ZD, '#ff2a18', 17, [0, 3, DZ + .5], .5);

  // The long flight: the glow the laser throws, and drifting stones to read the speed by.
  const ZR = zone(1.075, 1.236), glowU = { on: { value: 0 } };
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(300, 9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: glowU, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float on;void main(){float d=min(abs(u.y-.5)*2.,1.);gl_FragColor=vec4(vec3(1.,.05,.04)*(pow(max(1.-d,1e-4),2.4)*.24+.34*exp(-d*d*160.))*on*smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x),1.);}' }));
  wash.rotation.y = Math.PI / 2; wash.position.set(-.3, 1.75, -610); ZR.add(wash);
  field(ZR, 260, o => { const s = rnd() < .8 ? -1 : 1; o.position.set(s < 0 ? span(-70, -9) : span(11, 26), span(-16, 24), span(-770, -500)); o.scale.setScalar(Math.pow(rnd(), 3) * 1.9 + .06); });

  // 4 · flight
  const Z4 = zone(.88, .93 + GAP), hoops = [];
  for (let i = 0; i < 6; i++) {
    const h = new THREE.Group(), r = 4.3, parts = 11; h.position.set(Math.sin(i * 2) * .8, 4.1 + Math.cos(i * 1.7) * .5, -272 - i * 25 + SHIFT); h.rotation.set(span(-.25, .25), span(-.3, .3), 0);
    for (let k = 0; k < parts; k++) { const lit = k % 3 !== 1, m = new THREE.Mesh(new THREE.TorusGeometry(r, .11, 6, 14, Math.PI * 2 / parts * .9), lit ? hot(1.15, 1.0, .82) : new THREE.MeshStandardMaterial({ color: 0x8a7668, roughness: .5 })); m.scale.z = 3; m.rotation.z = k / parts * Math.PI * 2; h.add(m); }
    Z4.add(h); hoops.push(h);
  }
  const seaU = { time, fogC, fogD, on: { value: 0 } };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(130, 190), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: seaU,
    vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: NOISE + `varying vec3 w;uniform float time,on;void main(){vec2 p=w.xz*.16;float a=ns(vec3(p+ns(vec3(p*1.4,time*.2))*1.6,time*.22));float l=.03/(abs(a-.5)+.03);float m=.02/(abs(ns(vec3(p*2.1+8.,time*.3))-.5)+.02);
      float d=distance(w,cameraPosition);gl_FragColor=vec4((vec3(1.7,.36,.24)*l*l+vec3(.9,.14,.1)*m*m+vec3(.28,.02,.015))*on,on*smoothstep(70.,14.,d)*.9);}` }));
  sea.rotation.x = Math.PI / 2; sea.position.set(0, 9.5, -350 + SHIFT); Z4.add(sea);

  // 3½ · the films: big screens hung in the dark over black water
  const ZF = zone(.728, .935);
  const screens = films.map((f, i) => {
    const video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'none', src: f.src });
    const tex = new THREE.VideoTexture(video), still = new THREE.TextureLoader().load(f.poster), u = { map: { value: still }, on: { value: 0 }, time };
    const h = f.aspect > 1 ? 7.4 / f.aspect : 5.2, w = h * f.aspect, g = new THREE.Group(), geo = new THREE.PlaneGeometry(w, h, 24, 1);
    for (let k = 0, p = geo.attributes.position; k < p.count; k++) p.setZ(k, p.getX(k) ** 2 * .022);
    // The finishing pass deepens colour and contrast, so the picture is eased back first to land where it was graded.
    const mat = mirror => new THREE.ShaderMaterial({ uniforms: u, transparent: mirror, depthWrite: !mirror, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 v;varying float d;void main(){v=uv;vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}',
      fragmentShader: `varying vec2 v;varying float d;uniform sampler2D map;uniform float on,time;void main(){vec2 q=v;${mirror ? 'q.x+=sin(v.y*46.+time*1.3)*.005*(1.-v.y);' : ''}
        vec3 c=pow(max(texture2D(map,q).rgb,vec3(1e-4)),vec3(2.2));float y=dot(c,vec3(.3,.55,.15));c=mix(vec3(y),c,.8);c=pow(c,vec3(.86))*.92*on;
        gl_FragColor=vec4(c,${mirror ? '.34*pow(clamp(1.-v.y,1e-4,1.),1.6)' : '1.'});}` });
    const face = new THREE.Mesh(geo, mat(false)), wet = new THREE.Mesh(geo, mat(true)); wet.scale.y = -1; wet.position.y = 2 * (1.55 - FILM_POS[i].y); wet.renderOrder = 1; g.add(face, wet);
    const haze = sprite(g, '#8f86a8', w * 1.7, [0, 0, -.6], .14); haze.scale.y = h * 2.1;
    g.position.copy(FILM_POS[i]); g.rotation.y = -Math.sign(FILM_POS[i].x) * .16; ZF.add(g);
    video.addEventListener('playing', () => { u.map.value = tex; });
    return { g, u, video, w, play: false };
  });

  // The character: swims beside the camera, and stands in two of the scenes.
  const rider = new THREE.Group(), stands = [], eyes = [], life = { value: 0 }, saved = []; let swim, tread, rest, own, bones, mixers = [];
  scene.add(rider);
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  loader.loadAsync(character).then(({ scene: model, animations }) => {
    model.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.material.fog = false; } });
    const clip = n => animations.find(a => a.name.includes(n));
    const actor = m => { const x = new THREE.AnimationMixer(m); mixers.push(x); return n => { const a = x.clipAction(clip(n)); a.play(); return a; }; };
    for (const s of stands) { const m = cloneRig(model); if (s.shade) m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.setScalar(s.shade); } }); s.add(m); actor(m)('Idle'); s.bones = {}; m.traverse(o => { if (o.isBone) s.bones[o.name] = o; }); }
    const act = actor(model); own = mixers.pop(); swim = act('Swim_Forward'); tread = act('Swim_Idle'); rest = act('Idle'); model.position.y = -.9; rider.add(model); // turns about the hips
    bones = {}; model.traverse(o => { if (o.isBone) { bones[o.name] = o; saved.push([o, o.quaternion.clone()]); } });
    // Lightning runs over him while he wakes.
    model.traverse(o => { if (!o.isMesh) return; o.material = o.material.clone(); o.material.onBeforeCompile = s => { s.uniforms.life = life; s.uniforms.time = time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 own;').replace('#include <begin_vertex>', '#include <begin_vertex>\nown=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 own;uniform float life,time;' + NOISE).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(life>.001){vec3 q=own*vec3(2.6,3.4,2.6);q+=.5*vec3(ns(q*2.+time*.7),ns(q*2.+9.),ns(q*2.+31.));float b=.014/(abs(ns(q*1.7+vec3(0.,time*.5,0.))-.5)+.014),g=smoothstep(.35,.7,ns(own*2.+vec3(0.,-time*1.6,4.)));totalEmissiveRadiance+=vec3(1.1,.7,1.6)*pow(b,1.5)*g*life*.8;}`); }; });
    for (const s of [-1, 1]) { const e = sprite(bones.Head, '#ffc04a', 5.2, [s * 2.6, 10.7, 5], 2.2); sprite(e, '#fff2c0', .42, [0, 0, .01], 2.4); e.material.opacity = 0; eyes.push(e, e.children[0]); }
  }).catch(e => console.warn('The character did not load', e));
  const stand = (parent, pos, turn, size, shade) => { const s = new THREE.Group(); s.shade = shade; s.position.set(...pos); s.rotation.y = turn; s.scale.setScalar(size); parent.add(s); stands.push(s); return s; };
  stand(Z2, [.35, .75, -160.3], Math.PI + .25, 1.45, .07);

  // Lift with me: a barbell press on a drifting rock. There is no clip for it, so the arms are solved to reach the bar.
  const gym = new THREE.Group(), lift = { show: 0, reps: 0, phase: 0, goal: 0, done: 0, last: 0 }, wristAt = new THREE.Vector3(); scene.add(gym); gym.visible = false;
  const lifter = stand(gym, [0, 0, 0], 0, 1), slab = new THREE.Mesh(rocks[1], stone); slab.scale.set(1.15, .42, .9); slab.position.y = -.36; gym.add(slab);
  const barbell = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0xb9b4b0, roughness: .3, metalness: .5 }), iron = new THREE.MeshStandardMaterial({ color: 0x17120f, roughness: .55 }), rim = hot(1.5, .32, .2);
  const rod = (r, l, x, m) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 40), m); c.rotation.z = Math.PI / 2; c.position.x = x; barbell.add(c); };
  rod(.016, 1.9, 0, steel);
  for (const s of [-1, 1]) { rod(.23, .05, s * .7, iron); rod(.19, .04, s * .76, iron); rod(.028, .05, s * .8, steel); for (const x of [.672, .728]) { const e = new THREE.Mesh(new THREE.TorusGeometry(.225, .007, 8, 48), rim); e.rotation.y = Math.PI / 2; e.position.x = s * x; barbell.add(e); } }
  gym.add(barbell);
  const band = new THREE.Mesh(new THREE.TorusGeometry(.04, .011, 8, 28), hot(1.4, 1.3, 1.2)), flash = sprite(band, '#ff6a4a', .5, [0, 0, 0], 0); gym.add(band);
  const VA = new THREE.Vector3(), VB = new THREE.Vector3(), VC = new THREE.Vector3(), VD = new THREE.Vector3(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion();
  // Turn a bone so that it points along a world direction.
  const point = (bone, tip, dir) => { bone.getWorldPosition(VA); VC.copy(tip.isVector3 ? tip : tip.getWorldPosition(VC)).sub(VA).normalize(); QA.setFromUnitVectors(VC, dir); bone.getWorldQuaternion(QB); QA.multiply(QB); bone.parent.getWorldQuaternion(QB).invert(); bone.quaternion.copy(QB.multiply(QA)); bone.updateMatrixWorld(true); };
  // Poses for the character, as directions in his own space: +x his left, +y up, +z the way he faces. `w` is how much of it to take.
  const VE = new THREE.Vector3(), VF = new THREE.Vector3(), VG = new THREE.Vector3();
  let body, facing = new THREE.Quaternion();
  const aim = (bone, tip, x, y, z, w) => { if (w < .002) return; const b = body[bone], t = body[tip]; VE.set(x, y, z).applyQuaternion(facing).normalize(); t.getWorldPosition(VF).sub(b.getWorldPosition(VG)).normalize(); VF.lerp(VE, w).normalize(); point(b, t, VG.copy(VF)); };
  // Standing easy: shoulders down, arms hanging by his sides, elbows a little soft.
  const ease = w => { for (const [n, s] of [['Left', 1], ['Right', -1]]) { aim(n + 'Shoulder', n + 'Arm', s, -.2, -.06, w); aim(n + 'Arm', n + 'ForeArm', s * .17, -1, -.03, w); aim(n + 'ForeArm', n + 'Hand', s * .05, -1, .2, w); } };
  function pose(curl, rise, soar, lookX, lookY, look) {
    if (!bones) return; rider.updateMatrixWorld(true); body = bones; facing.copy(rider.quaternion);
    if (curl > .002) { aim('Hips', 'Spine02', 0, .92, .4, curl); aim('Spine02', 'Spine01', 0, .8, .6, curl); aim('Spine01', 'Spine', 0, .66, .75, curl); aim('Spine', 'neck', 0, .5, .87, curl); aim('neck', 'Head', 0, .2, .98, curl); aim('Head', 'head_end', 0, .05, 1, curl); }
    if (rise > .002) { aim('Spine01', 'Spine', 0, 1, -.12, rise); aim('Spine', 'neck', 0, 1, -.1, rise); }
    for (const [n, s] of [['Left', 1], ['Right', -1]]) {
      if (curl > .002) { aim(n + 'UpLeg', n + 'Leg', s * .16, .42, 1, curl); aim(n + 'Leg', n + 'Foot', s * -.02, -1, -.42, curl); aim(n + 'Arm', n + 'ForeArm', s * .3, -.62, .72, curl); aim(n + 'ForeArm', n + 'Hand', s * -.55, -.3, .78, curl); }
      if (rise > .002) { aim(n + 'UpLeg', n + 'Leg', s * .2, -1, .1 + s * .1, rise); aim(n + 'Leg', n + 'Foot', s * .06, -1, -.24, rise); }
      if (soar > .002) { aim(n + 'Arm', n + 'ForeArm', s * .62, -.7, -.3, soar); aim(n + 'ForeArm', n + 'Hand', s * .3, -.9, .3, soar); aim(n + 'UpLeg', n + 'Leg', s * .1, -1, .02 - s * .12, soar); aim(n + 'Leg', n + 'Foot', s * .06, -1, -.34 - s * .24, soar); }
    }
    ease(rise);
    if (soar > .002) { aim('neck', 'Head', 0, .75, .66, soar * .9); aim('Head', 'head_end', 0, .5, -.6, soar * .9); }
    // He watches the pointer.
    if (look > .002) { const h = bones.Head; h.getWorldQuaternion(QA); QB.setFromEuler(EU.set(lookY * .42 * look, lookX * .7 * look, 0, 'YXZ')); QB.premultiply(rider.quaternion).multiply(QC.copy(rider.quaternion).invert()); QA.premultiply(QB); h.parent.getWorldQuaternion(QB).invert(); h.quaternion.copy(QB.multiply(QA)); h.updateMatrixWorld(true); }
  }
  const EU = new THREE.Euler(), QC = new THREE.Quaternion(), QD = new THREE.Quaternion(), QE = new THREE.Quaternion();
  function press(p, dt) {
    lift.show = windowed(p, .98, 1.068, .018); gym.visible = lift.show > .001;
    const moved = Math.abs(p - lift.last); lift.last = p;
    // Any scroll starts a rep and every rep is finished. Scrolling up counts too.
    if (p > LIFT[0] && p < LIFT[1]) { lift.goal += moved / .0065; } else lift.goal = Math.min(lift.goal, Math.ceil(lift.phase - .001));
    const due = Math.ceil(lift.goal - .03); if (lift.phase < due) lift.phase = Math.min(due, lift.phase + dt * Math.min(2.1, .85 + .45 * (due - lift.phase)));
    lift.reps = Math.floor(lift.phase + .5);
    if (!gym.visible) return;
    const tall = camera.aspect < 1, t = time.value;
    gym.position.set(tall ? 0 : .35, (tall ? -.75 : -1.25) - (1 - lift.show) * 4 + Math.sin(t * .9) * .03, tall ? -5.4 : -4.9).applyMatrix4(camera.matrixWorld); gym.quaternion.copy(camera.quaternion); gym.rotateY(tall ? .12 : -.3); gym.scale.setScalar(tall ? 1.05 : 1.1);
    const f = lift.phase % 1, k = smooth(0, .42, f) * (1 - smooth(.56, 1, f));
    barbell.position.set(0, 1.31 + .61 * k, .2 - .13 * k * k * k); gym.updateMatrixWorld(true);
    const b = lifter.bones; if (!b) return;
    for (const [side, s] of [['Left', 1], ['Right', -1]]) {
      const leg = b[side + 'UpLeg'], foot = b[side + 'Foot'], was = foot.getWorldQuaternion(new THREE.Quaternion()), down = leg.getWorldPosition(new THREE.Vector3());
      down.subVectors(foot.getWorldPosition(new THREE.Vector3()), down).normalize().add(new THREE.Vector3(s * .13, 0, 0).transformDirection(gym.matrixWorld).multiplyScalar(.13)).normalize(); point(leg, foot, down); // feet apart
      foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(was)); foot.updateMatrixWorld(true);
      const arm = b[side + 'Arm'], fore = b[side + 'ForeArm'], hand = b[side + 'Hand'];
      const S = arm.getWorldPosition(new THREE.Vector3()), T = gym.localToWorld(new THREE.Vector3(s * .3, barbell.position.y - .075, barbell.position.z - .02));
      const la = fore.getWorldPosition(VB).distanceTo(S), lb = hand.getWorldPosition(VD).distanceTo(VB), to = T.clone().sub(S), d = Math.min(to.length(), (la + lb) * .995); to.normalize();
      const pole = new THREE.Vector3(s * .55, -1, .25).transformDirection(gym.matrixWorld); pole.addScaledVector(to, -pole.dot(to)).normalize();
      const along = (la * la - lb * lb + d * d) / (2 * d), out = Math.sqrt(Math.max(0, la * la - along * along)), elbow = S.clone().addScaledVector(to, along).addScaledVector(pole, out);
      point(arm, fore, elbow.clone().sub(S).normalize()); point(fore, hand, S.clone().addScaledVector(to, d).sub(elbow).normalize());
      hand.getWorldPosition(VB); point(hand, hand.localToWorld(new THREE.Vector3(0, 10, 0)), new THREE.Vector3(0, 1, .12).transformDirection(gym.matrixWorld));
      if (s < 0) { fore.getWorldPosition(VA); wristAt.copy(VB).lerp(VA, .12); gym.worldToLocal(band.position.copy(wristAt)); VB.sub(VA).transformDirection(R4.copy(gym.matrixWorld).invert()); band.quaternion.setFromUnitVectors(VZ, VB); }
    }
    flash.material.opacity = Math.max(0, 1 - Math.abs(f - .5) * 6) * .9 * (lift.phase > 0 ? 1 : 0);
  }
  const R4 = new THREE.Matrix4(), VZ = new THREE.Vector3(0, 0, 1);

  // 5 · the hall
  const Z5 = zone(.97 + RUN + .09, 2), tex = glyphTex(); Z5.position.z = SHIFT + FAR; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const wall = (w, rx, pos, ry, rep) => { const t = tex.clone(); t.repeat.set(rep, 1); t.needsUpdate = true; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 17), new THREE.MeshStandardMaterial({ color: 0x3a1210, roughness: .5, metalness: .3, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .1 })); m.position.set(...pos); m.rotation.y = ry; Z5.add(m); };
  wall(46, 0, [-8.5, 7, -443], Math.PI / 2, 5.4); wall(46, 0, [8.5, 7, -443], -Math.PI / 2, 5.4); wall(17, 0, [0, 7, -464], 0, 2);
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(17, 46), new THREE.MeshStandardMaterial({ color: 0x3a1614, roughness: .38, metalness: .5 })); deck.rotation.x = -Math.PI / 2; deck.position.set(0, -.6, -443); Z5.add(deck);
  for (let i = 0; i < 9; i++) { const x = (i % 2 ? 1 : -1) * span(3.6, 7.2), z = -430 - i * 3.4, m = new THREE.Mesh(new THREE.BoxGeometry(span(.5, 1.3), 17, .4), new THREE.MeshStandardMaterial({ color: 0x1c0807, roughness: .5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .16 })); m.position.set(x, 7, z); Z5.add(m); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(.2, 40, .2), hot(5, 1.8, 1.4)); beam.position.set(-1.6, 8, -455); Z5.add(beam);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(5, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float d=abs(u.x-.5)*2.;gl_FragColor=vec4(vec3(1.,.16,.08)*pow(1.-d,3.)*.9,1.);}' })); halo.position.set(-1.6, 8, -454.8); Z5.add(halo);
  const perch = new THREE.Mesh(rocks[2], stone); perch.scale.set(1.5, .8, 1.3); perch.position.set(-1.45, .45, -448.6); Z5.add(perch);
  const last = stand(Z5, [-.53, 1.12, -448.6], Math.PI, 1.65, .16);
  // Every name once, each on its own sign. They are laid out on the last view, so all of them can be read from there.
  const signs = names.map(n => { const map = nameTex(n), m = new THREE.Mesh(new THREE.PlaneGeometry(map.userData.aspect, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false })); m.renderOrder = 3; scene.add(m); return m; });
  const lastCam = new THREE.PerspectiveCamera();
  function placeSigns() {
    const tall = camera.aspect < 1, cols = tall ? [-.6, .6] : [-.76, -.47, .12, .42], rows = Math.ceil(names.length / cols.length);
    // You stand in line with the beam; on a phone both move to the middle, between the two columns.
    beam.position.x = halo.position.x = tall ? .46 : -1.6; last.position.x = perch.position.x = tall ? .79 : -.53; last.position.y = tall ? 2.22 : 1.12; perch.position.y = tall ? 1.55 : .45;
    lastCam.copy(camera); lastCam.position.fromArray(camPos(9, [0, 0, 0])); lastCam.up.set(0, 1, 0); lastCam.lookAt(new THREE.Vector3(...camLook(9, [0, 0, 0]))); lastCam.updateMatrixWorld(); lastCam.updateProjectionMatrix();
    signs.forEach((m, i) => {
      const c = i % cols.length, r = Math.floor(i / cols.length), far = 9.5 + ((i * 7) % 5) * 1.3, view = 2 * Math.tan(lastCam.fov * Math.PI / 360) * far;
      const y = (tall ? .76 : .74) - r * (tall ? .13 : 1.02 / (rows - 1 || 1)) - (c % 2) * (tall ? .05 : .1);
      m.position.set(cols[c] * view * camera.aspect / 2, y * view / 2, -far).applyMatrix4(lastCam.matrixWorld); m.quaternion.copy(lastCam.quaternion);
      m.userData.size = view * (tall ? .042 : .062); m.scale.setScalar(m.userData.size);
    });
  }

  // Finishing
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target); composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .62, .85, .85); composer.addPass(bloom);
  const finish = new ShaderPass({ uniforms: { tDiffuse: { value: null }, water: { value: null }, wet: { value: calm ? 0 : 1 }, flash: { value: new THREE.Vector3() }, blur: { value: 0 }, time, aspect: { value: 1 }, fade: { value: 1 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse,water;uniform vec3 flash;uniform float blur,time,aspect,fade,wet;
      float r(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec3 tone(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 d=u-.5;float e=dot(d,d);vec3 c=vec3(0.);float j=r(u+fract(time));vec2 W=texture2D(water,u).zw*wet;W*=min(1.,.16/(length(W)+1e-5));
        for(int i=0;i<8;i++){float k=(float(i)+j)/8.;vec2 o=d*k*blur*smoothstep(0.,.16,e);float ca=.0016+e*.006+blur*.012;
          c+=vec3(texture2D(tDiffuse,u+W-o-d*ca).r,texture2D(tDiffuse,u+W*.88-o).g,texture2D(tDiffuse,u+W*.76-o+d*ca).b);}
        c/=8.;c+=flash;float y=dot(c,vec3(.3,.55,.15));c=max(mix(vec3(y),c,mix(1.4,.86,smoothstep(.12,.9,y))),0.);c=tone(c*.8);c=c*c*(1.-c)*.55+c*(1.-c*(1.-c)*.55);c=pow(c,vec3(1./2.2));c*=1.-e*.85;c+=(r(u*vec2(aspect,1.)+fract(time*1.7))-.5)*.055;gl_FragColor=vec4(c*fade,1.);}` });
  composer.addPass(finish);
  const water = createFluid(renderer);

  function resize() {
    const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h);
    camera.aspect = w / h; camera.fov = w / h < 1 ? 62 : 46; camera.updateProjectionMatrix(); dustU.px.value = h * ratio; finish.uniforms.aspect.value = w / h; water.resize(w / h); placeSigns();
  }
  resize(); addEventListener('resize', resize);

  const P = [0, 0, 0], L = [0, 0, 0], E = new Array(21).fill(0), look = new THREE.Vector3(), q = new THREE.Vector3(), slow = { t: 0, n: 0 }, sway = { x: 0, y: 0 };
  function render(p, speed, t, dt, mouse) {
    time.value = t;
    camPos(p, P); camLook(p, L); light(p, E);
    sway.x += (mouse.x - sway.x) * Math.min(1, dt * 3); sway.y += (mouse.y - sway.y) * Math.min(1, dt * 3);
    camera.position.fromArray(P); look.fromArray(L); camera.up.set(0, 1, 0); camera.lookAt(look);
    const close = windowed(p, .66, .706, .012), beside = windowed(p, 1.083, 1.222, .022);
    if (!calm) { const g = 1 + close * 2.6 + beside * 1.6; camera.translateX(sway.x * .28 * g + Math.sin(t * .5) * .05); camera.translateY(-sway.y * .2 * g + Math.cos(t * .4) * .05); camera.lookAt(look); camera.rotateZ(Math.sin(t * .23) * .008 + (p > .7 + GAP && p < .88 + GAP ? Math.sin(p * 70) * .1 * windowed(p, .7 + GAP, .88 + GAP, .04) : 0)); }
    camera.updateMatrixWorld();
    skyU.top.value.fromArray(E, 0); skyU.mid.value.fromArray(E, 3); skyU.low.value.fromArray(E, 6); key.color.fromArray(E, 9); key.intensity = E[12]; key.position.fromArray(E, 13); fill.color.fromArray(E, 16); fill.intensity = E[19];
    scene.fog.color.copy(skyU.mid.value).multiplyScalar(.9); scene.fog.density = fogD.value = E[20]; amb.color.copy(fill.color); amb.intensity = E[19] * .13;
    fill.position.copy(camera.position).add(q.set(-6, 9, 4)); fill.target.position.copy(camera.position).add(q.set(0, 0, -6));
    sky.position.copy(camera.position); dustU.cam.value.copy(camera.position); dustU.tint.value.copy(key.color);
    for (const [g, a, b] of zones) g.visible = p > a && p < b;
    for (const m of ring) { m.rotation.x += m.userData.s * dt; m.rotation.y += m.userData.s * dt * .7; }
    if (Z1.visible) { const k = .35 + smooth(.14, .235, p) * 1.1; for (const m of blast) { const u = m.userData; m.position.copy(blastC).addScaledVector(u.d, u.v * k); m.rotation.x = u.r * k * 3 + t * u.r * .1; } }
    if (Z3.visible) { const crack = smooth(.659, .674, p); eggU.near.value = smooth(.625, .66, p); eggU.open.value = crack; egg.visible = crack < .999; egg.scale.setScalar(1 + crack * .35 + (calm ? 0 : smooth(.64, .66, p) * .012 * Math.sin(t * 23))); egg.rotation.y = t * .05; core.material.opacity = (.8 + .2 * Math.sin(t * 2.3) * Math.sin(t * 5.1)) * (1 - crack);
      swirlU.on.value = windowed(p, .375, .665, .03); flares.forEach(f => { const k = windowed(p, .41, .668, .02); f.visible = k > .001; f.position.set(f.userData.s * 4.3, -.55, -11.5).applyMatrix4(camera.matrixWorld); f.children.forEach(c => { c.material.opacity = k * (.75 + .25 * Math.sin(t * 1.7 + f.userData.s)); }); });
      halos.forEach((m, i) => { const k = smooth(.662 + i * .002, .69 + i * .003, p), s = windowed(p, .661, .693, .008); m.visible = s > .001; m.position.set(EGG.x, EGG.y + (i - 1) * 1.3 * k + Math.sin(t * .9 + i) * .12, EGG.z); const r = (1.1 + k * (.7 + i * .2)) + (1 - s) * (p > .68 ? 5 : -1) + .01; m.scale.set(r, r, r * 2); m.rotation.set(Math.PI / 2 + Math.sin(t * .7 + i * 2) * .3, Math.cos(t * .55 + i * 1.3) * .3, 0); });
      cards.forEach((c, i) => { const s = 1 - smooth(.632, .65, p); c.visible = s > .001; const tall = camera.aspect < 1, a = i * Math.PI / 2, off = tall ? .15 : 1; c.scale.setScalar(Math.max(s, .001) * (tall ? Math.min(1, camera.aspect * 1.32) : 1)); c.position.x = EGG.x + Math.sin(a) * 5.3 - Math.cos(a) * off; c.position.z = EGG.z + Math.cos(a) * 5.3 + Math.sin(a) * off; c.position.y = 3.85 + Math.sin(t * .7 + i) * .06; c.rotation.set(sway.y * .07, a + .2 + sway.x * .1, 0);
        // On its way to its place each card sweeps right past the lens, then swings back out beside the egg.
        const d = (p - CARD_AT[i]) / .06, w = i && !calm ? smooth(-.82, -.6, d) * (1 - smooth(-.52, -.2, d)) : 0;
        if (w > .001) { VA.set(THREE.MathUtils.lerp(5.4, -.7, smooth(-.82, -.36, d)), .1, -2.5).applyMatrix4(camera.matrixWorld); c.position.lerp(VA, w); QA.copy(camera.quaternion).multiply(QB.setFromEuler(EU.set(0, -.55 + 1.0 * smooth(-.8, -.4, d), .06))); c.quaternion.slerp(QA, w); } }); }
    if (ZD.visible) jamb.color.setRGB(4.2, .7, .42).multiplyScalar(.85 + .15 * Math.sin(t * 3));
    if (ZR.visible) glowU.on.value = windowed(p, 1.082, 1.23, .025);
    if (Z4.visible) { hoops.forEach((h, i) => { h.rotation.z = t * .12 * (i % 2 ? -1 : 1); }); seaU.on.value = windowed(p, .755 + GAP, .9 + GAP, .03); }
    screens.forEach((s, i) => {
      const near = p > FILM_AT[i] - .055 && p < FILM_AT[i] + .03 && !s.hold, tall = camera.aspect < 1;
      if (p > .5 && s.video.preload === 'none' && i === 0 || near && s.video.preload === 'none' || p > FILM_AT[i] - .09 && p < FILM_AT[i] && s.video.preload === 'none') s.video.preload = 'auto';
      if (near !== s.play) { s.play = near; if (near && !calm) s.video.play().catch(() => {}); else s.video.pause(); }
      // Scroll faster and the film runs faster, like a projector.
      if (near) s.video.playbackRate = Math.min(3, 1 + speed * 1.4);
      s.u.on.value = smooth(FILM_AT[i] - .06, FILM_AT[i] - .02, p) * (.97 + .03 * Math.sin(t * 31) * Math.sin(t * 17));
      s.g.position.x = tall ? -Math.sign(FILM_POS[i].x) * .15 : FILM_POS[i].x; s.g.scale.setScalar(tall ? Math.min(1, camera.aspect * 9.6 / s.w) : 1);
    });
    if (Z5.visible) beam.material.color.setRGB(5, 1.8, 1.4).multiplyScalar(.75 + .25 * smooth(1.1 + RUN, 1.2 + RUN, p));
    signs.forEach((m, i) => { const k = smooth(1.09 + RUN + i * .0055, 1.105 + RUN + i * .0055, p); m.visible = k > .001; m.material.color.setRGB(2.3, 1.25, 1).multiplyScalar(k * (.86 + .14 * Math.sin(t * .8 + i * 2.1)) * (1 + 1.6 * windowed(p, 1.093 + RUN + i * .0055, 1.115 + RUN + i * .0055, .008))); });
    for (const x of mixers) x.update(Math.min(dt, .1));
    for (const s of stands) if (s !== lifter && s.bones && s.parent.visible) { s.updateWorldMatrix(true, true); body = s.bones; s.getWorldQuaternion(facing); ease(1); }
    press(p, Math.min(dt, .1));
    const fly = smooth(.7, .714, p); rider.visible = p > .6 && p < 1.115 + RUN; life.value = 0; face.intensity = 0;
    if (rider.visible) {
      const show = windowed(p, .74, .935, .03), gone = smooth(1.08 + RUN, 1.112 + RUN, p), dive = windowed(p, .964, 1.082, .02), tall = camera.aspect < 1, side = tall ? .42 : 1;
      let watch = 0; for (const f of FILM_AT) watch = Math.max(watch, windowed(p, f - .02, f + .02, .01));
      // The clips move him; the poses below bend what the clips left. Put the clips' own angles back first, so nothing adds up.
      const curl = 1 - smooth(.663, .681, p), rise = smooth(.664, .682, p) * (1 - smooth(.7, .708, p)), held = Math.max(1 - fly, beside);
      if (swim) { rest.setEffectiveWeight(held + .0001); swim.setEffectiveWeight((1 - watch) * (1 - held)); tread.setEffectiveWeight(watch * (1 - held)); for (const [b, q0] of saved) b.quaternion.copy(q0); own.update(Math.min(dt, .1)); for (const [b, q0] of saved) q0.copy(b.quaternion); }
      const x = -.95 + show * 1.95, y = -.3 - show * .9;
      rider.position.set(x * side + Math.sin(t * .8) * .04, y + Math.sin(t * 1.1) * .045 - (1 - fly) * 2.4 - dive * 5, -3.4 - show * 1.6 - gone * 16 + (1 - fly) * 2).applyMatrix4(camera.matrixWorld);
      rider.quaternion.copy(camera.quaternion); rider.rotateX(.75); rider.rotateY(Math.PI - .35 + .12 * Math.sin(t * .6) + show * .8); rider.rotateZ(Math.sin(t * .7) * .06); rider.scale.setScalar((1.15 - show * .2) * (1 - gone * .6) * (tall ? .85 : 1));
      if (fly < 1) { // still at the egg
        VA.set(EGG.x, EGG.y - curl * .15 + Math.sin(t * 1.3) * .07 * (1 - curl), EGG.z); QA.setFromEuler(EU.set(0, (1 - smooth(.66, .684, p)) * -1.1, 0)); rider.position.lerp(VA, 1 - fly); rider.quaternion.slerp(QA, 1 - fly); rider.scale.lerp(VB.setScalar(2.05 - curl * .5), 1 - fly);
        life.value = smooth(.61, .66, p) * .5 + windowed(p, .66, .706, .01) * (.65 + .35 * Math.sin(t * 2.1)); face.position.set(EGG.x - 1.4, 5.6, EGG.z + 3.4); face.intensity = 13 * close;
      }
      if (beside > 0) { // flat out down the laser
        VA.set(-.2, (tall ? 4.2 : 4.1) + Math.sin(t * 1.2) * .1 - sway.y * .35, look.z + (tall ? .5 : .7) - sway.x * .5); QA.setFromEuler(EU.set(1.08 + sway.y * .12 + Math.sin(t * .9) * .03, Math.PI - .5 - sway.x * .15, Math.sin(t * .7) * .06, 'YXZ'));
        rider.position.lerp(VA, beside); rider.quaternion.slerp(QA, beside); rider.scale.lerp(VB.setScalar(tall ? 1.3 : 2.15), beside); face.position.set(3.4, 5.6, look.z - 2.6); face.intensity = 20 * beside;
      }
      pose(curl, rise, beside, sway.x, sway.y, calm ? 0 : Math.max(close * smooth(.676, .688, p), beside * .5));
      const lit = Math.max(smooth(.676, .684, p) * (1 - smooth(.74, .76, p)), beside); eyes.forEach((e, i) => { e.visible = lit > .01; e.material.opacity = lit * (.8 + .2 * Math.sin(t * 6.1 + i)); });
    }
    finish.uniforms.blur.value = calm ? 0 : Math.min(.26, speed * .16 + windowed(p, .713, .737, .008) * Math.min(.16, speed * .5));
    // Two flashes: the egg giving way, and the door.
    const burst = calm ? 0 : Math.max(0, 1 - Math.abs(p - .667) / .0045), cross = calm ? 0 : Math.max(0, 1 - Math.abs(p - DOOR) / .004);
    finish.uniforms.flash.value.set(burst * .3 + cross * .7, burst * .16 + cross * .03, burst * .34 + cross * .02);
    if (!calm) { water.step(mouse.px / innerWidth, 1 - mouse.py / innerHeight, Math.max(dt, .004)); finish.uniforms.water.value = water.texture; }
    composer.render();
    if (dt < .2) { slow.t += dt; if (++slow.n === 50) { if (slow.t / 50 > .023 && ratio > .8) { ratio = Math.max(.8, ratio * .8); resize(); } slow.t = slow.n = 0; } }
  }
  // Scroll positions where the camera passes through each ring, for the sound.
  const rings = hoops.map(h => { let a = .9, b = .9 + GAP; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; camPos(m, P); if (P[2] > h.position.z) a = m; else b = m; } return a; });
  return {
    render, rings, lift, lifted: water.lift,
    wrist() { q.copy(wristAt).project(camera); return { x: (q.x * .5 + .5) * innerWidth, y: (-q.y * .5 + .5) * innerHeight }; },
    hold(i, v) { screens[i].hold = v; },
    mark(i) { q.copy(marks[i]); frame.localToWorld(q); q.project(camera); return { x: (q.x * .5 + .5) * innerWidth, y: (-q.y * .5 + .5) * innerHeight, ok: q.z < 1 }; },
  };
}
