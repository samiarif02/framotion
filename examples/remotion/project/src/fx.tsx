// Camera effects for any 3D scene: slow shutter, two colours, invert, cut-out and pop. A picture is taken several times while the shutter is open,
// and a second one says where the hero is, so a cut-out fits to the pixel.
import { useFrame, useThree } from "@react-three/fiber";
import React, { useMemo } from "react";
import * as THREE from "three";

export type Look = {
  duo?: number; // 0 to 1: the whole picture in two colours, `dark` and `light`
  dark?: string;
  light?: string;
  invert?: number;
  cut?: number; // 0 to 1: everything around the hero becomes `back`
  back?: string; // "none": nothing there, so that words behind the canvas show
  edge?: string; // with back "none": the colour that lies behind the canvas, so that soft edges fit to it
  solid?: number; // 0 to 1: the hero becomes one flat colour, `ink`
  ink?: string;
  line?: number; // a line around the hero, in pixels
  lineColor?: string;
  keep?: number; // 0 to 1: two colours and invert leave the hero alone
  split?: number; // red and blue drift apart, in pixels
  zoom?: number;
  curve?: number; // contrast, 0 to 1
};
const FRAG = `uniform sampler2D shot, who; uniform vec2 size; uniform float hole, duo, invert, cut, solid, line, keep, split, zoom, curve; uniform vec3 dark, light, back, ink, lineColor; varying vec2 u;
  vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){ vec2 p = (u - .5) / zoom + .5, s = vec2(split, 0.) / size;
    vec3 c = srgb(vec3(texture2D(shot, p - s).r, texture2D(shot, p).g, texture2D(shot, p + s).b));
    c = clamp(c, 0., 1.);
    c = mix(c, c * c * (3. - 2. * c), curve);
    float m = texture2D(who, p).r, l = dot(c, vec3(.299, .587, .114)), k = 1. - keep * m;
    c = mix(c, mix(dark, light, smoothstep(.0, .66, l)), duo * k);
    c = mix(c, 1. - c, invert * k);
    c = mix(c, ink, solid * m);
    c = mix(c, mix(back, c, m), cut);
    if (line > 0.) { float e = 0.; for (int i = 0; i < 24; i++) { float a = float(i) * .2617994; e = max(e, texture2D(who, p + vec2(cos(a), sin(a)) * line / size).r); } c = mix(c, lineColor, clamp(e - m, 0., 1.)); }
    c += (hash(gl_FragCoord.xy) - .5) / 255.; float a = 1. - hole * (1. - m); gl_FragColor = vec4(c * a, a); }`;
const plain = "varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const color = (c: string) => { const x = new THREE.Color(c).convertLinearToSRGB(); return new THREE.Vector3(x.r, x.g, x.b); };

/** Takes the picture. `pose` puts everything where it is at a moment (in frames, also between two), `hero` is what the cut-out keeps. `open` is how long the shutter is open, in frames. `blur` is how wide the lens is open: what is nearer or farther than the sharp point gets soft. */
export const Shoot: React.FC<{ frame: number; pose: (t: number, camera: THREE.PerspectiveCamera) => THREE.Vector3; // gives back the point that is sharp
   hero: THREE.Object3D; open?: number; times?: number; blur?: number; look?: Look }> = ({ frame, pose, hero, open = 0.5, times = 8, blur = 0, look = {} }) => {
  const { size, gl } = useThree();
  const k = useMemo(() => {
    const [w, h] = [size.width * gl.getPixelRatio(), size.height * gl.getPixelRatio()], half = { type: THREE.HalfFloatType, samples: 4 };
    // Without a graphics card every picture takes long: then fewer and smaller ones have to do.
    const c = gl.getContext(), slow = /swiftshader|llvmpipe|software/i.test(String(c.getParameter(c.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? c.RENDERER))), part = slow ? 0.7 : 1;
    const quad = (m: THREE.ShaderMaterial) => { const s = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q); return s; };
    const add = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, a: { value: 1 } }, vertexShader: plain, fragmentShader: "uniform sampler2D t; uniform float a; varying vec2 u; void main(){ gl_FragColor = vec4(texture2D(t, u).rgb * a, 1.); }", blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true });
    const v = { value: 0 as unknown };
    const last = new THREE.ShaderMaterial({ uniforms: Object.fromEntries(["hole", "shot", "who", "size", "duo", "invert", "cut", "solid", "line", "keep", "split", "zoom", "curve", "dark", "light", "back", "ink", "lineColor"].map((n) => [n, { ...v }])), vertexShader: plain, fragmentShader: FRAG, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    return { one: new THREE.WebGLRenderTarget(w, h, half), quick: new THREE.WebGLRenderTarget(w * part, h * part, { type: THREE.HalfFloatType }), slow, sum: new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType }), who: new THREE.WebGLRenderTarget(w, h, half), add, last, addScene: quad(add), lastScene: quad(last), flat: new THREE.MeshBasicMaterial({ color: "#fff", toneMapped: false }), eye: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), w, h };
  }, [size.width, size.height, gl]);
  useFrame(({ gl, scene, camera }) => {
    const cam = camera as THREE.PerspectiveCamera, need = (look.cut || look.solid || look.line || look.keep) ? 1 : 0, auto = gl.autoClear;
    const clear = (t: THREE.WebGLRenderTarget) => { gl.setRenderTarget(t); gl.setClearColor(0, 1); gl.clear(); };
    clear(k.sum); clear(k.who);
    const n = k.slow ? Math.min(times, times > 50 ? 10 : times > 20 ? 8 : 4) : times, shade = gl.shadowMap.autoUpdate;
    // Many pictures, each moved by less than a pixel, make smooth edges by themselves.
    const many = n >= (k.slow ? 4 : 8), one = many ? k.quick : k.one;
    for (let i = 0; i < n; i++) {
      const sharp = pose(frame + ((i + 0.5) / n - 0.5) * open, cam);
      if (blur) {
        const a = i * 2.399963, d = blur * Math.sqrt(((i * 0.618034 * 7) % 1 + i) / n), side = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
        const to = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), far = sharp.clone().sub(cam.position).dot(to), aim = cam.position.clone().addScaledVector(to, far);
        cam.position.addScaledVector(side, Math.cos(a) * d).addScaledVector(up, Math.sin(a) * d); cam.lookAt(aim);
      }
      gl.shadowMap.autoUpdate = i === 0;
      if (many) cam.setViewOffset(k.w, k.h, ((i * 0.7548777) % 1) - 0.5, ((i * 0.5698403) % 1) - 0.5, k.w, k.h);
      cam.updateProjectionMatrix(); cam.updateMatrixWorld(); hero.updateMatrixWorld(true);
      gl.autoClear = true;
      gl.setRenderTarget(one); gl.render(scene, cam);
      const pile = (to: THREE.WebGLRenderTarget) => { gl.autoClear = false; k.add.uniforms.t.value = one.texture; k.add.uniforms.a.value = 1 / n; gl.setRenderTarget(to); gl.render(k.addScene, k.eye); gl.autoClear = true; };
      pile(k.sum);
      if (need) {
        const env = scene.environment, ground = scene.background, seen: [THREE.Object3D, boolean][] = [];
        scene.children.forEach((c) => { seen.push([c, c.visible]); let mine = false; hero.traverseAncestors((a) => { if (a === c) mine = true; }); c.visible = c === hero || mine; });
        if (look.edge) scene.background = null; // it is not part of the hero
        scene.overrideMaterial = k.flat; gl.setClearColor(0, 1); gl.setRenderTarget(one); gl.render(scene, cam); scene.overrideMaterial = null; scene.environment = env; scene.background = ground;
        seen.forEach(([c, v]) => { c.visible = v; });
        pile(k.who);
      }
    }
    gl.shadowMap.autoUpdate = shade;
    cam.clearViewOffset();
    pose(frame, cam);
    const u = k.last.uniforms, l = look;
    u.shot.value = k.sum.texture; u.who.value = k.who.texture; u.size.value = new THREE.Vector2(k.w, k.h);
    (["duo", "invert", "cut", "solid", "line", "keep", "split"] as const).forEach((n) => { u[n].value = l[n] ?? 0; });
    u.hole.value = l.back === "none" ? 1 : 0;
    u.zoom.value = l.zoom ?? 1; u.curve.value = l.curve ?? 0.85;
    u.dark.value = color(l.dark ?? "#0b0203"); u.light.value = color(l.light ?? "#ff2a1f"); u.back.value = color(l.edge ?? (l.back && l.back !== "none" ? l.back : "#e3170d")); u.ink.value = color(l.ink ?? "#0a0606"); u.lineColor.value = color(l.lineColor ?? "#fff");
    gl.setRenderTarget(null); gl.render(k.lastScene, k.eye); gl.autoClear = auto;
  }, 1);
  return null;
};

/** Blocks of one colour run over the picture, cover it at `at`, and leave on the other side. */
export const Blocks: React.FC<{ frame: number; at: number; color: string; columns?: number; rows?: number; long?: number }> = ({ frame, at, color, columns = 8, rows = 5, long = 9 }) => {
  if (Math.abs(frame - at) > long + 1) return null;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {Array.from({ length: columns * rows }, (_, i) => {
        const x = i % columns, y = Math.floor(i / columns), late = (x / columns) * 0.45 + (((y * 3) % rows) / rows) * 0.2, k = (frame - at) / long;
        const inn = Math.min(1, Math.max(0, (k + 1 - late) / 0.35)), gone = Math.min(1, Math.max(0, (k - late) / 0.35)), e = (t: number) => 1 - (1 - t) ** 3;
        return <div key={i} style={{ position: "absolute", left: `${(x * 100) / columns}%`, top: `${(y * 100) / rows}%`, width: `calc(${100 / columns}% + 1px)`, height: `calc(${100 / rows}% + 1px)`, background: color, clipPath: `inset(0 ${(1 - e(inn)) * 100}% 0 ${e(gone) * 100}%)` }} />;
      })}
    </div>
  );
};
