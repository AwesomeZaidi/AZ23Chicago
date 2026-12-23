import * as THREE from 'three';
// The picture behaves like water. The pointer pushes a small fluid along, and the
// finishing pass reads how far each spot has been carried and bends the scene by it.
// One texture holds both: xy is the flow, zw is how far the picture has been carried.
export function createFluid(renderer) {
  const make = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  let a = make(), b = make(), pa = make(), pb = make(); const div = make();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const px = { value: new THREE.Vector2() };
  const pass = (uniforms, body) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { px, ...uniforms }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform vec2 px;' + body });
  const tex = () => ({ value: null });
  const flow = pass({ s: tex(), dt: { value: 0 }, at: { value: new THREE.Vector2(-9, -9) }, from: { value: new THREE.Vector2(-9, -9) }, push: { value: new THREE.Vector2() }, aspect: { value: 1 } }, `uniform sampler2D s;uniform float dt,aspect;uniform vec2 at,from,push;
    void main(){vec2 v=texture2D(s,u).xy,q=u-v*dt;vec4 c=texture2D(s,q);c.zw-=v*dt;c.xy*=exp(-dt*1.5);c.zw*=exp(-dt*2.1);
      vec2 k=vec2(aspect,1.),e=(at-from)*k,w=(u-from)*k;float h=clamp(dot(w,e)/max(dot(e,e),1e-7),0.,1.);vec2 d=w-e*h;
      c.xy=mix(c.xy,push,exp(-dot(d,d)/.0016)*min(1.,length(push)*3.));gl_FragColor=c;}`);
  const diverge = pass({ s: tex() }, 'uniform sampler2D s;void main(){gl_FragColor=vec4(.5*(texture2D(s,u+vec2(px.x,0.)).x-texture2D(s,u-vec2(px.x,0.)).x)/px.x*px.y+.5*(texture2D(s,u+vec2(0.,px.y)).y-texture2D(s,u-vec2(0.,px.y)).y),0.,0.,1.);}');
  const settle = pass({ s: tex(), d: tex() }, 'uniform sampler2D s,d;void main(){gl_FragColor=vec4((texture2D(s,u+vec2(px.x,0.)).x+texture2D(s,u-vec2(px.x,0.)).x+texture2D(s,u+vec2(0.,px.y)).x+texture2D(s,u-vec2(0.,px.y)).x-texture2D(d,u).x)*.25,0.,0.,1.);}');
  const swirl = pass({ s: tex(), d: tex() }, 'uniform sampler2D s,d;void main(){vec4 c=texture2D(s,u);c.xy-=.5*vec2(texture2D(d,u+vec2(px.x,0.)).x-texture2D(d,u-vec2(px.x,0.)).x,texture2D(d,u+vec2(0.,px.y)).x-texture2D(d,u-vec2(0.,px.y)).x);gl_FragColor=c;}');
  const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(quad, cam); };
  let last = null, still = 9;
  return {
    get texture() { return a.texture; },
    resize(aspect) { const h = 144, w = Math.round(h * Math.min(2.4, Math.max(.45, aspect))); for (const t of [a, b, pa, pb, div]) t.setSize(w, h); px.value.set(1 / w, 1 / h); flow.uniforms.aspect.value = aspect; },
    // A finger landing somewhere new should not drag the water across from where the last one lifted.
    lift() { last = null; },
    step(x, y, dt) {
      dt = Math.min(dt, .033); const f = flow.uniforms;
      if (!last) last = [x, y];
      const vx = (x - last[0]) / dt, vy = (y - last[1]) / dt, v = Math.hypot(vx, vy), k = Math.min(1, 1.3 / (v || 1)) * .75;
      still = v > .001 ? 0 : still + dt; f.from.value.set(...last); f.at.value.set(x, y); f.push.value.set(vx * k, vy * k); last = [x, y];
      if (still > 5) return; // the water has gone flat
      const was = renderer.getRenderTarget(), clear = renderer.autoClear; renderer.autoClear = false;
      f.dt.value = dt; f.s.value = a.texture; draw(flow, b); [a, b] = [b, a];
      diverge.uniforms.s.value = a.texture; draw(diverge, div); settle.uniforms.d.value = div.texture;
      for (let i = 0; i < 12; i++) { settle.uniforms.s.value = pa.texture; draw(settle, pb); [pa, pb] = [pb, pa]; }
      swirl.uniforms.s.value = a.texture; swirl.uniforms.d.value = pa.texture; draw(swirl, b); [a, b] = [b, a];
      renderer.setRenderTarget(was); renderer.autoClear = clear;
    },
  };
}
