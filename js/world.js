import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { camPos, camLook, light, thread, EGG } from './path.js';
import { figureGeometry } from './figure.js';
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

// Names set in lamp dots, for the walls of the last hall.
function namesTex(names) {
  const lw = 150, lh = 300, c = document.createElement('canvas'); c.width = lw; c.height = lh; const s = c.getContext('2d', { willReadFrequently: true });
  s.fillStyle = '#fff'; s.font = '700 17px Geist, Arial';
  names.forEach((n, i) => s.fillText(n, i % 2 ? 80 : 6, 24 + Math.floor(i / 2) * 42 + (i % 2) * 20));
  const px = s.getImageData(0, 0, lw, lh).data, k = 8;
  return canvasTex(lw * k, lh * k, g => { g.fillStyle = '#000'; g.fillRect(0, 0, lw * k, lh * k); for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) { const v = px[(y * lw + x) * 4 + 3]; if (v > 70) { g.fillStyle = `rgba(255,88,58,${v / 255})`; g.fillRect(x * k + 1, y * k + 1, k - 2, k - 2); } } });
}

export function createWorld(canvas, projects, names, calm) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, 1.5);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, .05, 400);
  scene.fog = new THREE.FogExp2(0, .01);
  const time = { value: 0 }, fogC = { value: scene.fog.color }, fogD = { value: .01 };
  const fill = new THREE.DirectionalLight(0xffffff, 1), amb = new THREE.AmbientLight(0xffffff, .12), key = new THREE.PointLight(0xff2a18, 200, 0, 2);
  scene.add(fill, fill.target, amb, key);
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
  const tube = new THREE.TubeGeometry(thread, 2600, .05, 10, false);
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

  // 0 · the cross
  const Z0 = zone(-1, .155), ring = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + Math.PI / 2, r = 4.35 + span(-.2, .25), m = new THREE.Mesh(rocks[i % 4], stone);
    m.position.set(Math.cos(a) * r * 1.1, Math.sin(a) * r, span(-1, .7)); m.scale.set(span(.95, 1.2), span(.95, 1.25), 1); m.rotation.set(span(0, 6), span(0, 6), span(0, 6)); m.userData.s = span(-.08, .08); Z0.add(m); ring.push(m);
  }
  field(Z0, 60, o => { o.position.set(span(-24, 24), span(-15, 15), span(-34, 4)); if (o.position.length() < 7) o.position.z -= 14; o.scale.setScalar(span(.05, .4)); });
  const bar = (w, h, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, .03), m); b.position.set(x, y, z); Z0.add(b); };
  const white = hot(5, 1.7, 1.35), red = hot(1.9, .1, .05);
  bar(.06, 46, -.09, 0, 0, white); bar(.09, 46, .05, 0, -.12, hot(3.4, .5, .36)); bar(9.4, .055, 0, 0, 0, hot(4, .8, .6)); bar(60, .02, 0, 0, -.2, hot(.7, .04, .03));
  for (const k of [-2.6, -1.35, 1.35, 2.6]) { bar(.035, .55, k, 0, 0, red); bar(.55, .035, 0, k, 0, red); }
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
  const marks = [[-W, H * .72, .5], [W - .3, H * .4, .5], [-W + .3, -.4, .5], [W, -H * .35, .5], [-.2, H - .2, .5]].map(m => new THREE.Vector3(...m));

  // 3 · the egg and its cards
  const Z3 = zone(.36, .715);
  field(Z3, 330, o => { do o.position.set(span(-32, 32), span(-18, 22), -235 + span(-34, 30)); while (Math.hypot(o.position.x, o.position.y - 3, o.position.z + 235) < 15 || (Math.abs(o.position.x) < 4 && Math.abs(o.position.y - 4) < 4)); o.scale.setScalar(Math.pow(rnd(), 2) * 1 + .1); });
  const isle = new THREE.Mesh(rocks[1], new THREE.MeshStandardMaterial({ color: 0x2c1516, roughness: 1 })); isle.scale.set(5.2, 3.2, 5.2); isle.position.set(0, -2.7, -235); Z3.add(isle);
  grass(Z3, 13000, 4.3, 1.9, [0, .45, -235], [0, 2, -235], '#7a0f10', .9, 1.35);
  const eg = new THREE.SphereGeometry(1, 96, 72); for (let i = 0, p = eg.attributes.position; i < p.count; i++) { const y = p.getY(i), k = 1 - .2 * y - .04 * y * y; p.setXYZ(i, p.getX(i) * 1.95 * k, y * 2.6, p.getZ(i) * 1.95 * k); } eg.computeVertexNormals();
  const eggU = { time, near: { value: 0 } };
  const eggMat = side => new THREE.ShaderMaterial({ side, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: eggU,
    vertexShader: 'varying vec3 n,e,o;void main(){o=position;n=normalMatrix*normal;vec4 v=modelViewMatrix*vec4(position,1.);e=-v.xyz;gl_Position=projectionMatrix*v;}',
    fragmentShader: NOISE + `varying vec3 n,e,o;uniform float time,near;float bolt(vec3 p,float w){vec3 q=p+.55*vec3(ns(p*2.3+time*.25),ns(p*2.3+9.),ns(p*2.3+31.));
      float a=abs(ns(q*1.7+vec3(0,time*.16,0))-.5);return w/(a+w);}
      void main(){vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.),E=normalize(e);float f=pow(1.-max(dot(N,E),0.),3.1);
      float l=pow(bolt(o,.007),1.5)+.55*pow(bolt(o*1.9+4.,.005),1.5);float cloud=smoothstep(.42,.75,fbm(o*.9+time*.05));
      vec3 H=normalize(E+normalize(vec3(-.5,.9,.4)));float s=pow(max(dot(N,H),0.),190.)*5.+pow(max(dot(N,normalize(E+vec3(.7,.5,.1))),0.),90.)*1.2;
      vec3 c=vec3(.5,.3,.85)*f*.62+vec3(.9,.5,.85)*l*(.3+near)*.8+vec3(.55,.07,.2)*cloud*.3+vec3(s*.45);
      gl_FragColor=vec4(c,clamp(f*.5+cloud*.18+.05,0.,1.));}` });
  const egg = new THREE.Group(); egg.position.copy(EGG); for (const s of [THREE.BackSide, THREE.FrontSide]) { const m = new THREE.Mesh(eg, eggMat(s)); m.renderOrder = s === THREE.BackSide ? 2 : 4; egg.add(m); } Z3.add(egg);
  const core = sprite(egg, '#ffb45a', 2.1, [.3, -.4, 0], .9); core.renderOrder = 3; sprite(Z3, '#ff2412', 20, EGG.toArray(), .3);
  const cards = projects.map((pr, i) => {
    const a = i * Math.PI / 2, g = new THREE.Group(), side = new THREE.MeshStandardMaterial({ color: pr.color, roughness: .35, metalness: .3 }), dark = new THREE.Color(pr.color).multiplyScalar(.12);
    const map = cardArt(pr), face = new THREE.MeshBasicMaterial({ map, color: 0xd8d8d8 }), back = new THREE.MeshStandardMaterial({ color: dark, roughness: .5 });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.125, .2), [side, side, side, side, face, back]));
    g.position.set(EGG.x + Math.sin(a) * 5.3 - Math.cos(a) * 1.0, 3.85, EGG.z + Math.cos(a) * 5.3 + Math.sin(a) * 1.0); g.rotation.y = a + .2; Z3.add(g); return g;
  });

  // 4 · flight
  const Z4 = zone(.67, .93), hoops = [];
  for (let i = 0; i < 6; i++) {
    const h = new THREE.Group(), r = 4.3, parts = 11; h.position.set(Math.sin(i * 2) * .8, 4.1 + Math.cos(i * 1.7) * .5, -272 - i * 25); h.rotation.set(span(-.25, .25), span(-.3, .3), 0);
    for (let k = 0; k < parts; k++) { const lit = k % 3 !== 1, m = new THREE.Mesh(new THREE.TorusGeometry(r, .11, 6, 14, Math.PI * 2 / parts * .9), lit ? hot(1.15, 1.0, .82) : new THREE.MeshStandardMaterial({ color: 0x8a7668, roughness: .5 })); m.scale.z = 3; m.rotation.z = k / parts * Math.PI * 2; h.add(m); }
    Z4.add(h); hoops.push(h);
  }
  const seaU = { time, fogC, fogD, on: { value: 0 } };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(130, 190), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: seaU,
    vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: NOISE + `varying vec3 w;uniform float time,on;void main(){vec2 p=w.xz*.16;float a=ns(vec3(p+ns(vec3(p*1.4,time*.2))*1.6,time*.22));float l=.03/(abs(a-.5)+.03);float m=.02/(abs(ns(vec3(p*2.1+8.,time*.3))-.5)+.02);
      float d=distance(w,cameraPosition);gl_FragColor=vec4((vec3(1.7,.36,.24)*l*l+vec3(.9,.14,.1)*m*m+vec3(.28,.02,.015))*on,on*smoothstep(70.,14.,d)*.9);}` }));
  sea.rotation.x = Math.PI / 2; sea.position.set(0, 9.5, -350); Z4.add(sea);

  // The figure rides with the camera
  const body = new THREE.Mesh(figureGeometry(.016), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 })), rider = new THREE.Group(); rider.add(body); scene.add(rider);

  // 5 · the hall
  const Z5 = zone(.87, 2), tex = glyphTex(), roll = namesTex(names); tex.wrapS = tex.wrapT = roll.wrapS = roll.wrapT = THREE.RepeatWrapping;
  const wall = (w, rx, pos, ry, rep) => { const t = roll.clone(); t.repeat.set(rep, 1); t.needsUpdate = true; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 17), new THREE.MeshStandardMaterial({ color: 0x3a1210, roughness: .5, metalness: .3, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .85 })); m.position.set(...pos); m.rotation.y = ry; Z5.add(m); };
  wall(46, 0, [-8.5, 7, -443], Math.PI / 2, 5.4); wall(46, 0, [8.5, 7, -443], -Math.PI / 2, 5.4); wall(17, 0, [0, 7, -464], 0, 2);
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(17, 46), new THREE.MeshStandardMaterial({ color: 0x3a1614, roughness: .38, metalness: .5 })); deck.rotation.x = -Math.PI / 2; deck.position.set(0, -.6, -443); Z5.add(deck);
  for (let i = 0; i < 9; i++) { const x = (i % 2 ? 1 : -1) * span(3.6, 7.2), z = -430 - i * 3.4, m = new THREE.Mesh(new THREE.BoxGeometry(span(.5, 1.3), 17, .4), new THREE.MeshStandardMaterial({ color: 0x1c0807, roughness: .5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .6 })); m.position.set(x, 7, z); Z5.add(m); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(.2, 40, .2), hot(5, 1.8, 1.4)); beam.position.set(-1.6, 8, -455); Z5.add(beam);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(5, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float d=abs(u.x-.5)*2.;gl_FragColor=vec4(vec3(1.,.16,.08)*pow(1.-d,3.)*.9,1.);}' })); halo.position.set(-1.6, 8, -454.8); Z5.add(halo);

  // Finishing
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target); composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .62, .85, .85); composer.addPass(bloom);
  const finish = new ShaderPass({ uniforms: { tDiffuse: { value: null }, blur: { value: 0 }, time, aspect: { value: 1 }, fade: { value: 1 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float blur,time,aspect,fade;
      float r(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec3 tone(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 d=u-.5;float e=dot(d,d);vec3 c=vec3(0.);float j=r(u+fract(time));
        for(int i=0;i<8;i++){float k=(float(i)+j)/8.;vec2 o=d*k*blur*smoothstep(0.,.16,e);float ca=.0016+e*.006+blur*.012;
          c+=vec3(texture2D(tDiffuse,u-o-d*ca).r,texture2D(tDiffuse,u-o).g,texture2D(tDiffuse,u-o+d*ca).b);}
        c/=8.;float y=dot(c,vec3(.3,.55,.15));c=max(mix(vec3(y),c,mix(1.4,.86,smoothstep(.12,.9,y))),0.);c=tone(c*.8);c=c*c*(1.-c)*.55+c*(1.-c*(1.-c)*.55);c=pow(c,vec3(1./2.2));c*=1.-e*.85;c+=(r(u*vec2(aspect,1.)+fract(time*1.7))-.5)*.055;gl_FragColor=vec4(c*fade,1.);}` });
  composer.addPass(finish);

  function resize() {
    const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h);
    camera.aspect = w / h; camera.fov = w / h < 1 ? 62 : 46; camera.updateProjectionMatrix(); dustU.px.value = h * ratio; finish.uniforms.aspect.value = w / h;
  }
  resize(); addEventListener('resize', resize);

  const P = [0, 0, 0], L = [0, 0, 0], E = new Array(21).fill(0), look = new THREE.Vector3(), q = new THREE.Vector3(), slow = { t: 0, n: 0 }, sway = { x: 0, y: 0 };
  function render(p, speed, t, dt, mouse) {
    time.value = t;
    camPos(p, P); camLook(p, L); light(p, E);
    sway.x += (mouse.x - sway.x) * Math.min(1, dt * 3); sway.y += (mouse.y - sway.y) * Math.min(1, dt * 3);
    camera.position.fromArray(P); look.fromArray(L); camera.up.set(0, 1, 0); camera.lookAt(look);
    if (!calm) { camera.translateX(sway.x * .28 + Math.sin(t * .5) * .05); camera.translateY(-sway.y * .2 + Math.cos(t * .4) * .05); camera.lookAt(look); camera.rotateZ(Math.sin(t * .23) * .008 + (p > .7 && p < .9 ? Math.sin(p * 70) * .1 * windowed(p, .7, .9, .04) : 0)); }
    camera.updateMatrixWorld();
    skyU.top.value.fromArray(E, 0); skyU.mid.value.fromArray(E, 3); skyU.low.value.fromArray(E, 6); key.color.fromArray(E, 9); key.intensity = E[12]; key.position.fromArray(E, 13); fill.color.fromArray(E, 16); fill.intensity = E[19];
    scene.fog.color.copy(skyU.mid.value).multiplyScalar(.9); scene.fog.density = fogD.value = E[20]; amb.color.copy(fill.color); amb.intensity = E[19] * .13;
    fill.position.copy(camera.position).add(q.set(-6, 9, 4)); fill.target.position.copy(camera.position).add(q.set(0, 0, -6));
    sky.position.copy(camera.position); dustU.cam.value.copy(camera.position); dustU.tint.value.copy(key.color);
    for (const [g, a, b] of zones) g.visible = p > a && p < b;
    for (const m of ring) { m.rotation.x += m.userData.s * dt; m.rotation.y += m.userData.s * dt * .7; }
    if (Z1.visible) { const k = .35 + smooth(.14, .235, p) * 1.1; for (const m of blast) { const u = m.userData; m.position.copy(blastC).addScaledVector(u.d, u.v * k); m.rotation.x = u.r * k * 3 + t * u.r * .1; } }
    if (Z3.visible) { eggU.near.value = smooth(.63, .67, p) * .45; egg.rotation.y = t * .05; core.material.opacity = .8 + .2 * Math.sin(t * 2.3) * Math.sin(t * 5.1); cards.forEach((c, i) => { const s = 1 - smooth(.632, .65, p); c.visible = s > .001; const tall = camera.aspect < 1, a = i * Math.PI / 2, off = tall ? .15 : 1; c.scale.setScalar(Math.max(s, .001) * (tall ? Math.min(1, camera.aspect * 1.32) : 1)); c.position.x = EGG.x + Math.sin(a) * 5.3 - Math.cos(a) * off; c.position.z = EGG.z + Math.cos(a) * 5.3 + Math.sin(a) * off; c.position.y = 3.85 + Math.sin(t * .7 + i) * .06; }); }
    if (Z4.visible) { hoops.forEach((h, i) => { h.rotation.z = t * .12 * (i % 2 ? -1 : 1); }); seaU.on.value = windowed(p, .755, .9, .03); }
    const fly = smooth(.69, .715, p); rider.visible = fly > 0;
    if (rider.visible) {
      const end = smooth(.87, .97, p), narrow = camera.aspect < 1 ? .45 : 1;
      rider.position.set((-1.02 - .5 * end) * narrow + Math.sin(t * .8) * .04, -.72 - .1 * end + Math.sin(t * 1.1) * .045 - (1 - fly) * 2.4, -3 - .4 * end + (1 - fly) * 2).applyMatrix4(camera.matrixWorld);
      rider.quaternion.copy(camera.quaternion); rider.rotateX(.42 + Math.sin(t * .9) * .03); rider.rotateY(-.2 - .12 * Math.sin(t * .6)); rider.rotateZ(.14 + Math.sin(t * .7) * .06); rider.scale.setScalar(1.25);
    }
    finish.uniforms.blur.value = calm ? 0 : Math.min(.26, speed * .16);
    composer.render();
    if (dt < .2) { slow.t += dt; if (++slow.n === 50) { if (slow.t / 50 > .023 && ratio > .8) { ratio = Math.max(.8, ratio * .8); resize(); } slow.t = slow.n = 0; } }
  }
  // Scroll positions where the camera passes through each ring, for the sound.
  const rings = hoops.map(h => { let a = .69, b = .9; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; camPos(m, P); if (P[2] > h.position.z) a = m; else b = m; } return a; });
  return {
    render, rings,
    mark(i) { q.copy(marks[i]); frame.localToWorld(q); q.project(camera); return { x: (q.x * .5 + .5) * innerWidth, y: (-q.y * .5 + .5) * innerHeight, ok: q.z < 1 }; },
  };
}
