// player/grime.js — what a walk through this does to a white suit: mud up the legs, wet at the top
// edge of it, splashes above that; and on a suit that has been out here a long time, moss where the
// rain sits. Added to a material that is already there. No random numbers.
//
// foot: { value: y of the ground } if the pieces move about (his own legs), or null if the model
// was made standing on zero (the figures).
export function grime(m, G, foot, old = 0){
  const f = n => Number(n).toFixed(4), was = m.onBeforeCompile;
  m.onBeforeCompile = sh => {
    if(was) was(sh); if(foot) sh.uniforms.uGFoot = foot;
    sh.vertexShader = "varying vec3 vGr; varying float vGu;\n" + (foot ? "uniform float uGFoot;\n" : "") + sh.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
      ${foot ? "vGr = (modelMatrix * vec4(transformed, 1.0)).xyz; vGr.y -= uGFoot;" : "vGr = transformed;"} vGu = normalize(mat3(modelMatrix) * objectNormal).y;`);
    sh.fragmentShader = `varying vec3 vGr; varying float vGu;
      float gHash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float gNoise(vec3 p){ vec3 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u); return mix(mix(mix(gHash(i), gHash(i + vec3(1,0,0)), u.x), mix(gHash(i + vec3(0,1,0)), gHash(i + vec3(1,1,0)), u.x), u.y), mix(mix(gHash(i + vec3(0,0,1)), gHash(i + vec3(1,0,1)), u.x), mix(gHash(i + vec3(0,1,1)), gHash(i + vec3(1,1,1)), u.x), u.y), u.z); }
      ` + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      ${foot ? "vec3 gp = vec3(vUv * 3.0, vGr.y * 3.0);" : "vec3 gp = vGr * 7.0;"} float gN = gNoise(gp) * .65 + gNoise(gp * 3.1) * .35;
      float gMud = 1.0 - smoothstep(${f(G.top - .34)}, ${f(G.top)}, vGr.y + (gN - .5) * .55), gSpot = smoothstep(.70, .76, gNoise(gp * 7.0)) * (1.0 - smoothstep(${f(G.top)}, ${f(G.top + .7)}, vGr.y));
      gMud = max(gMud * ${f(G.mud)}, gSpot * .7);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${G.colour.map(f).join(",")}) * (.55 + gN * .9), gMud);
      diffuseColor.rgb *= 1.0 - ${f(G.grey)} * smoothstep(.35, .8, gNoise(gp * .8 + 9.0));
      ${old > 0 ? `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.045, .075, .018) * (.6 + gN), smoothstep(-.1, .7, vGu) * smoothstep(.42, .62, gNoise(gp * .9 + 3.0) * .6 + gN * .4) * ${f(old)});` : ""}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .52, gMud * .8);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n metalnessFactor *= 1.0 - gMud;");
  };
  m.customProgramCacheKey = () => "grime" + (foot ? 1 : 0) + "/" + old + "/" + G.top; return m;
}

// His gloves: worked into the ribs and the creases, thickest at the fingertips, and nothing on them still white.
export function handled(m, H, colour){
  const f = n => Number(n).toFixed(4);
  m.onBeforeCompile = sh => {
    sh.vertexShader = "varying vec3 vGr;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vGr = position;");
    sh.fragmentShader = `varying vec3 vGr;
      float gHash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float gNoise(vec3 p){ vec3 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u); return mix(mix(mix(gHash(i), gHash(i + vec3(1,0,0)), u.x), mix(gHash(i + vec3(0,1,0)), gHash(i + vec3(1,1,0)), u.x), u.y), mix(mix(gHash(i + vec3(0,0,1)), gHash(i + vec3(1,0,1)), u.x), mix(gHash(i + vec3(0,1,1)), gHash(i + vec3(1,1,1)), u.x), u.y), u.z); }
      ` + sh.fragmentShader.replace("#include <color_fragment>", `float gN = gNoise(vGr * 34.0) * .6 + gNoise(vGr * 110.0) * .4;
      #include <color_fragment>
      float gLum = dot(diffuseColor.rgb, vec3(.333)), gM = smoothstep(.40, .74, gN + (1.0 - smoothstep(-.19, .10, vGr.y)) * .20 + (.30 - gLum) * .35) * ${f(H.depth)};
      diffuseColor.rgb = mix(diffuseColor.rgb * ${f(H.dull)} * (.8 + .4 * gN), vec3(${colour.map(f).join(",")}) * (.7 + gN), gM);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .58, gM);");
  };
  m.customProgramCacheKey = () => "handled"; return m;
}
