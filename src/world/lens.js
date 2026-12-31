// world/lens.js — the picture after it is drawn: light that spills, beams through the
// trees, and a grade. All of it at a quarter of the resolution except the last step.
//
// The beams are the real ones. The bright parts of the frame are smeared away from where
// the sun sits on the screen, so a beam exists exactly where a gap in the leaves is, and
// moves when you do. Nothing here knows about trees.
//
// If anything fails to build, or the machine is too slow, draw() is just renderer.render.

let THREE, renderer, L, on = false, rt = null, moving = null, share = 1, seen = null, calm = 0, slow = 0, then = 0, a = null, b = null, rays = null, quad = null, qs = null, qc = null, M = null;

export function initLens(config, deps){
  THREE = deps.THREE; renderer = deps.renderer; L = config.lens;
  if(!L || !L.enabled) return;
  try {
    const gl2 = renderer.capabilities.isWebGL2, o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    rt = gl2 && L.samples ? new THREE.WebGLMultisampleRenderTarget(4, 4, Object.assign({ format: THREE.RGBAFormat }, o)) : new THREE.WebGLRenderTarget(4, 4, o);
    if(rt.isWebGLMultisampleRenderTarget) rt.samples = deps.phone ? config.mobile.lensSamples : L.samples;
    rt.texture.encoding = THREE.sRGBEncoding;       // so the frame arrives exactly as it would on the screen
    a = new THREE.WebGLRenderTarget(4, 4, o); b = new THREE.WebGLRenderTarget(4, 4, o); rays = new THREE.WebGLRenderTarget(4, 4, o);
    for(const t of [a, b, rays]) t.texture.wrapS = t.texture.wrapT = THREE.ClampToEdgeWrapping;
    qs = new THREE.Scene(); qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
    const v = "varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", g = n => Number(n).toFixed(4);
    const mat = (f, un) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: "varying vec2 u;\n" + f, uniforms: un, depthTest: false, depthWrite: false });
    M = {
      bright: mat(`uniform sampler2D t; uniform vec2 p; void main(){ vec3 c = vec3(0.0); for(int i = 0; i < 4; i++) c += texture2D(t, u + p * vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0)).rgb; c *= .25;
        float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(${g(L.threshold)}, 1.0, l), 1.0); }`, { t: { value: null }, p: { value: new THREE.Vector2() } }),
      blur: mat(`uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, u).rgb * .227; c += (texture2D(t, u + d * 1.385).rgb + texture2D(t, u - d * 1.385).rgb) * .316; c += (texture2D(t, u + d * 3.231).rgb + texture2D(t, u - d * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.0); }`,
        { t: { value: null }, d: { value: new THREE.Vector2() } }),
      rays: mat(`uniform sampler2D t; uniform vec2 s; uniform float j; void main(){ vec2 d = (s - u) * ${g(L.rayLength / 28)}; vec2 q = u + d * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); vec3 c = vec3(0.0); float w = 1.0;
        for(int i = 0; i < 28; i++){ c += texture2D(t, q).rgb * w; w *= .955; q += d; } gl_FragColor = vec4(c / 14.0, 1.0); }`, { t: { value: null }, s: { value: new THREE.Vector2() }, j: { value: 0 } }),
      out: mat(`uniform vec2 px; uniform sampler2D t, bl, ry; uniform float r, n; void main(){
        vec2 e = u - .5; float k = dot(e, e); vec2 o = e * k * ${g(L.fringe)};
        vec3 c = vec3(texture2D(t, u + o).r, texture2D(t, u).g, texture2D(t, u - o).b);
        { vec3 near = (texture2D(t, u + vec2(px.x, 0.0)).rgb + texture2D(t, u - vec2(px.x, 0.0)).rgb + texture2D(t, u + vec2(0.0, px.y)).rgb + texture2D(t, u - vec2(0.0, px.y)).rgb) * .25; c += clamp((c - near) * ${g(L.sharpen)}, -.09, .09); }
        vec3 x = texture2D(bl, u).rgb * ${g(L.bloom)} + texture2D(ry, u).rgb * vec3(1.0, .90, .68) * r;
        c = 1.0 - (1.0 - c) * (1.0 - clamp(x, 0.0, 1.0));                                      // screened, so it never clips
        float l = dot(c, vec3(.299, .587, .114));
        c = mix(vec3(l), c, ${g(L.saturation)}); c = mix(c, c * c * (3.0 - 2.0 * c), ${g(L.contrast)});
        c += mix(vec3(${L.shadowTint.map(g).join(",")}), vec3(${L.lightTint.map(g).join(",")}), smoothstep(.0, .75, l));
        c += (fract(sin(dot(gl_FragCoord.xy + n, vec2(12.9898, 78.233))) * 43758.5453) - .5) * ${g(L.grain)};
        gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, bl: { value: null }, ry: { value: null }, r: { value: 0 }, n: { value: 0 }, px: { value: new THREE.Vector2(1, 1) } })
    };
    if(deps.phone && deps.share < 1){ share = deps.share; moving = rt.clone(); if(moving.isWebGLMultisampleRenderTarget) moving.samples = rt.samples; moving.texture.encoding = THREE.sRGBEncoding; }
    on = true;
  } catch(e){ on = false; }
}
const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc); };
const size = { x: 0, y: 0 };
// On a phone the picture is drawn small while he moves and at the full fineness of the screen once
// he stops to look. If the phone cannot keep up with that, it is not asked again.
function which(cam, v){
  if(!moving || share >= 1) return rt; const p = cam.position, q = cam.quaternion, now = performance.now(), dt = now - then; then = now;
  const same = seen && Math.abs(p.x - seen[0]) + Math.abs(p.y - seen[1]) + Math.abs(p.z - seen[2]) < .004 && Math.abs(q.x - seen[3]) + Math.abs(q.y - seen[4]) + Math.abs(q.z - seen[5]) + Math.abs(q.w - seen[6]) < .0008; seen = [p.x, p.y, p.z, q.x, q.y, q.z, q.w];
  calm = same ? calm + dt : 0; if(calm > L.calmMs + 500 && slow < 40) slow += dt > L.tooSlowMs ? 1 : -.2; return calm > L.calmMs && slow < 40 ? rt : moving;
}

// sun: a world position, or null when there is none in this scene.
export function draw(scene, cam, sun){
  if(!on){ renderer.setRenderTarget(null); renderer.render(scene, cam); return; }
  const v = renderer.getDrawingBufferSize(new THREE.Vector2()), auto = renderer.shadowMap.autoUpdate;
  if(v.x !== size.x || v.y !== size.y){ size.x = v.x; size.y = v.y; rt.setSize(v.x, v.y); if(moving) moving.setSize(Math.round(v.x * share), Math.round(v.y * share)); const w = Math.max(2, v.x >> 2), h = Math.max(2, v.y >> 2); for(const t of [a, b, rays]) t.setSize(w, h); }
  const to = which(cam, v); renderer.setRenderTarget(to); renderer.clear(); renderer.render(scene, cam);
  renderer.shadowMap.autoUpdate = false;
  const w = a.width, h = a.height;
  M.bright.uniforms.t.value = to.texture; M.bright.uniforms.p.value.set(1 / v.x, 1 / v.y); pass(M.bright, a);
  let power = 0;
  if(sun){
    const p = sun.clone().project(cam), d = new THREE.Vector3(); cam.getWorldDirection(d);
    const facing = d.dot(sun.clone().sub(cam.position).normalize());
    power = Math.max(0, Math.min(1, (facing - .25) / .45)) * L.rays * (1 - (draw.indoors || 0));
    if(power > 0){ M.rays.uniforms.t.value = a.texture; M.rays.uniforms.s.value.set(p.x * .5 + .5, p.y * .5 + .5); pass(M.rays, rays); }
  }
  for(let i = 0; i < 2; i++){ const s = 1 + i * 1.6;
    M.blur.uniforms.t.value = a.texture; M.blur.uniforms.d.value.set(s / w, 0); pass(M.blur, b);
    M.blur.uniforms.t.value = b.texture; M.blur.uniforms.d.value.set(0, s / h); pass(M.blur, a); }
  const u = M.out.uniforms; u.t.value = to.texture; u.px.value.set(1 / to.width, 1 / to.height); u.bl.value = a.texture; u.ry.value = rays.texture; u.r.value = power; u.n.value = (performance.now() * .06 | 0) % 97;
  pass(M.out, null);
  renderer.shadowMap.autoUpdate = auto;
}
export function applyDowngrade(){ on = false; }
export const enabled = () => on;
