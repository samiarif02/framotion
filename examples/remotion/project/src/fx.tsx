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
  back?: string;
  solid?: number; // 0 to 1: the hero becomes one flat colour, `ink`
  ink?: string;
  line?: number; // a line around the hero, in pixels
  lineColor?: string;
  keep?: number; // 0 to 1: two colours and invert leave the hero alone
  split?: number; // red and blue drift apart, in pixels
  zoom?: number;
  curve?: number; // contrast, 0 to 1
};
const FRAG = `uniform sampler2D shot, who; uniform vec2 size; uniform float duo, invert, cut, solid, line, keep, split, zoom, curve; uniform vec3 dark, light, back, ink, lineColor; varying vec2 u;
  vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){ vec2 p = (u - .5) / zoom + .5, s = vec2(split, 0.) / size;
    vec3 c = srgb(vec3(texture2D(shot, p - s).r, texture2D(shot, p).g, texture2D(shot, p + s).b));
    c = clamp(c, 0., 1.);
    c = mix(c, c * c * (3. - 2. * c), curve);
    float m = texture2D(who, p).r, l = dot(c, vec3(.299, .587, .114)), k = 1. - keep * m;
    c = mix(c, mix(dark, light, smoothstep(.02, .82, l)), duo * k);
    c = mix(c, 1. - c, invert * k);
    c = mix(c, ink, solid * m);
    c = mix(c, mix(back, c, m), cut);
    if (line > 0.) { float e = 0.; for (int i = 0; i < 24; i++) { float a = float(i) * .2617994; e = max(e, texture2D(who, p + vec2(cos(a), sin(a)) * line / size).r); } c = mix(c, lineColor, clamp(e - m, 0., 1.)); }
    gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - .5) / 255., 1.); }`;
const plain = "varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const color = (c: string) => { const x = new THREE.Color(c).convertLinearToSRGB(); return new THREE.Vector3(x.r, x.g, x.b); };

/** Takes the picture. `pose` puts everything where it is at a moment (in frames, also between two), `hero` is what the cut-out keeps. `open` is how long the shutter is open, in frames. */
export const Shoot: React.FC<{ frame: number; pose: (t: number, camera: THREE.PerspectiveCamera) => void; hero: THREE.Object3D; open?: number; times?: number; look?: Look }> = ({ frame, pose, hero, open = 0.5, times = 8, look = {} }) => {
  const { size, gl } = useThree();
  const k = useMemo(() => {
    const [w, h] = [size.width * gl.getPixelRatio(), size.height * gl.getPixelRatio()], half = { type: THREE.HalfFloatType, samples: 4 };
    const quad = (m: THREE.ShaderMaterial) => { const s = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q); return s; };
    const add = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, a: { value: 1 } }, vertexShader: plain, fragmentShader: "uniform sampler2D t; uniform float a; varying vec2 u; void main(){ gl_FragColor = vec4(texture2D(t, u).rgb * a, 1.); }", blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true });
    const v = { value: 0 as unknown };
    const last = new THREE.ShaderMaterial({ uniforms: Object.fromEntries(["shot", "who", "size", "duo", "invert", "cut", "solid", "line", "keep", "split", "zoom", "curve", "dark", "light", "back", "ink", "lineColor"].map((n) => [n, { ...v }])), vertexShader: plain, fragmentShader: FRAG, depthTest: false, depthWrite: false });
    return { one: new THREE.WebGLRenderTarget(w, h, half), sum: new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType }), who: new THREE.WebGLRenderTarget(w, h, half), who1: new THREE.WebGLRenderTarget(w, h, half), add, last, addScene: quad(add), lastScene: quad(last), flat: new THREE.MeshBasicMaterial({ color: "#fff", toneMapped: false }), eye: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), w, h };
  }, [size.width, size.height, gl]);
  useFrame(({ gl, scene, camera }) => {
    const cam = camera as THREE.PerspectiveCamera, need = (look.cut || look.solid || look.line || look.keep) ? 1 : 0, auto = gl.autoClear;
    const clear = (t: THREE.WebGLRenderTarget) => { gl.setRenderTarget(t); gl.setClearColor(0, 1); gl.clear(); };
    clear(k.sum); clear(k.who);
    for (let i = 0; i < times; i++) {
      pose(frame + ((i + 0.5) / times - 0.5) * open, cam);
      cam.updateProjectionMatrix(); cam.updateMatrixWorld(); hero.updateMatrixWorld(true);
      gl.autoClear = true;
      gl.setRenderTarget(k.one); gl.render(scene, cam);
      const pile = (to: THREE.WebGLRenderTarget) => { gl.autoClear = false; k.add.uniforms.t.value = k.one.texture; k.add.uniforms.a.value = 1 / times; gl.setRenderTarget(to); gl.render(k.addScene, k.eye); gl.autoClear = true; };
      pile(k.sum);
      if (need) {
        const env = scene.environment, seen: [THREE.Object3D, boolean][] = [];
        scene.children.forEach((c) => { seen.push([c, c.visible]); let mine = false; hero.traverseAncestors((a) => { if (a === c) mine = true; }); c.visible = c === hero || mine; });
        scene.overrideMaterial = k.flat; gl.setClearColor(0, 1); gl.setRenderTarget(k.one); gl.render(scene, cam); scene.overrideMaterial = null; scene.environment = env;
        seen.forEach(([c, v]) => { c.visible = v; });
        pile(k.who);
      }
    }
    pose(frame, cam);
    const u = k.last.uniforms, l = look;
    u.shot.value = k.sum.texture; u.who.value = k.who.texture; u.size.value = new THREE.Vector2(k.w, k.h);
    (["duo", "invert", "cut", "solid", "line", "keep", "split"] as const).forEach((n) => { u[n].value = l[n] ?? 0; });
    u.zoom.value = l.zoom ?? 1; u.curve.value = l.curve ?? 0.85;
    u.dark.value = color(l.dark ?? "#0b0203"); u.light.value = color(l.light ?? "#ff2a1f"); u.back.value = color(l.back ?? "#e3170d"); u.ink.value = color(l.ink ?? "#0a0606"); u.lineColor.value = color(l.lineColor ?? "#fff");
    gl.setRenderTarget(null); gl.render(k.lastScene, k.eye); gl.autoClear = auto;
  }, 1);
  return null;
};
