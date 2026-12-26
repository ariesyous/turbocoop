/** The comic look: flat colours, print dots, ink outlines and a small palette, drawn small and blown up with hard pixels. */
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex';
import { Constants } from '@babylonjs/core/Engines/constants';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';

const S = ShaderStore.ShadersStore;

/** Distances from the camera where haze starts and where it hides everything. */
export const HAZE = { near: 58, far: 120 };
/** How many fires can light the ground at once. */
export const LIGHTS = 8;

// Corners snap to whole pixels of the small picture, which gives the old-console wobble. Only things that move
// use it: on the ground, whose layers sit centimetres apart, it makes them flash through each other.
const vertex = (snap: boolean) => `precision highp float;
attribute vec3 position; attribute vec3 normal; attribute vec4 color;
attribute vec4 tone; // set per instance: struck, cold, burning, and how solid. Without one it reads 0, 0, 0, 1.
uniform mat4 viewProjection; uniform vec2 res;
#include<instancesDeclaration>
varying vec3 vN; varying vec4 vC; varying vec3 vW; varying vec3 vL; varying float vD; varying vec4 vT;
void main(){
#include<instancesVertex>
  vec4 w = finalWorld * vec4(position, 1.0);
  vN = mat3(finalWorld) * normal; vC = color; vW = w.xyz; vL = position; vT = tone;
  vec4 p = viewProjection * w; vD = p.w;
  ${snap ? 'if (p.w > 0.5) p.xy = floor(p.xy / p.w * res * 0.5 + 0.5) / (res * 0.5) * p.w;' : ''}
  gl_Position = p;
}`;

const head = `precision highp float;
varying vec3 vN; varying vec4 vC; varying vec3 vW; varying vec3 vL; varying float vD; varying vec4 vT;
uniform vec3 fog; uniform vec3 tint; uniform float murk; uniform vec4 lights[${LIGHTS}];
float b2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float b4(vec2 a){ return b2(0.5 * a) * 0.25 + b2(a); }
// A limited palette with dithering between neighbouring colours.
vec3 crush(vec3 c){ return floor(c * 27.0 + b4(gl_FragCoord.xy)) / 27.0; }
// How much firelight falls here. Each light is x, z, reach and strength.
float fire(){ float k = 0.0; for (int i = 0; i < ${LIGHTS}; i++) { vec4 l = lights[i]; k = max(k, l.w * (1.0 - smoothstep(0.15, 1.0, length(vW.xz - l.xy) / max(l.z, 0.01)))); } return k; }
// Distance, and the dark that waits outside the firelight.
float haze(float lit){ float far = clamp((vD - ${HAZE.near}.0) / ${HAZE.far - HAZE.near}.0, 0.0, 1.0); return max(far, murk * smoothstep(7.0, 24.0, length(vW.xz)) * (1.0 - lit * 0.7)); }
`;

S.comicVertexShader = vertex(true);
// Three tones: lit, print dots, shade.
S.comicFragmentShader = head + `uniform float dots;
void main(){
  if (vT.w < 0.99 && vT.w < b4(gl_FragCoord.xy)) discard;
  vec3 c = vC.rgb; float lit = fire();
  if (vC.a < 0.4) c = vec3(0.07, 0.07, 0.14);
  else if (vC.a > 0.9) {
    vec2 q = mat2(0.7071,-0.7071,0.7071,0.7071) * gl_FragCoord.xy;
    float d = length(mod(q, dots) - dots * 0.5) / dots;
    float l = dot(normalize(vN), normalize(vec3(-0.46, 0.80, -0.38)));
    float tone = clamp((0.60 - l) / 0.75, 0.0, 1.0);
    float on = tone > 0.86 ? 1.0 : tone < 0.05 ? 0.0 : step(d, tone * 0.62);
    vec3 t = mix(tint, vec3(1.10, 0.90, 0.70), lit);
    c = mix(c * t, c * t * vec3(0.58, 0.54, 0.76), on);
  }
  c = mix(c, vec3(0.62, 0.88, 1.0), vT.y); c = mix(c, vec3(1.0, 0.45, 0.12), vT.z); c = mix(c, vec3(1.0), vT.x);
  gl_FragColor = vec4(crush(mix(c, fog, haze(lit) * (vC.a > 0.4 && vC.a < 0.9 ? 0.4 : 1.0))), 1.0);
}`;
S.landVertexShader = vertex(false);
S.landFragmentShader = S.comicFragmentShader;

S.flatVertexShader = vertex(false);
S.flatFragmentShader = head + `uniform vec4 paint;
void main(){ gl_FragColor = vec4(paint.rgb, paint.a); }`;

S.waterVertexShader = vertex(false);
S.waterFragmentShader = head + `uniform float time;
void main(){
  vec2 p = vW.xz * 2.2; float lit = fire();
  float a = sin(p.x * 0.9 + time * 0.8 + sin(p.y * 1.1 + time * 0.5) * 1.7) + sin(p.y * 1.3 - time * 0.7 + sin(p.x * 0.7) * 2.0);
  vec3 c = a > 1.5 ? mix(vC.rgb, vec3(1.0), 0.55) : a > 0.3 ? vC.rgb * 1.16 : vC.rgb;
  gl_FragColor = vec4(crush(mix(c * mix(tint, vec3(1.10, 0.90, 0.70), lit), fog, haze(lit))), 1.0);
}`;

const COMMON = ['world', 'viewProjection', 'res', 'fog', 'tint', 'murk', 'lights'];

export interface Mood { fog: number[]; tint: number[]; /** How thick the dark is outside the firelight. */ murk: number; /** How bright fires look, from 0 by day to 1 at night. */ glow: number }
export const MOODS: Record<'dawn' | 'day' | 'night', Mood> = {
  dawn: { fog: [0.99, 0.78, 0.62], tint: [1.04, 0.90, 0.84], murk: 0.5, glow: 0.25 },
  day: { fog: [0.80, 0.90, 0.90], tint: [1, 1, 1], murk: 0.55, glow: 0 },
  night: { fog: [0.07, 0.08, 0.19], tint: [0.46, 0.52, 0.82], murk: 0.95, glow: 1 },
};
export const mix = (a: Mood, b: Mood, k: number): Mood => ({ fog: a.fog.map((v, i) => v + (b.fog[i] - v) * k), tint: a.tint.map((v, i) => v + (b.tint[i] - v) * k), murk: a.murk + (b.murk - a.murk) * k, glow: a.glow + (b.glow - a.glow) * k });

const all: ShaderMaterial[] = [];
export function setMood(m: Mood) { for (const s of all) s.setVector3('fog', Vector3.FromArray(m.fog)).setVector3('tint', Vector3.FromArray(m.tint)).setFloat('murk', m.murk); }
export function setResolution(w: number, h: number) { for (const s of all) s.setVector2('res', new Vector2(w, h)); }
/** Four numbers for each light: x, z, reach, strength. */
export function setLights(list: number[]) { while (list.length < LIGHTS * 4) list.push(0); list.length = LIGHTS * 4; for (const s of all) s.setArray4('lights', list); }

function make(scene: Scene, shader: string, uniforms: string[], blend = false) {
  const m = new ShaderMaterial(shader, scene, shader, { attributes: ['position', 'normal', 'color', 'tone'], uniforms: [...COMMON, ...uniforms], needAlphaBlending: blend });
  all.push(m);
  return m;
}

export interface Materials { solid: ShaderMaterial; /** Same look as solid, without the wobble. */ land: ShaderMaterial; water: ShaderMaterial }
export function makeMaterials(scene: Scene): Materials {
  all.length = 0;
  const comic = (shader: string) => make(scene, shader, ['dots']).setFloat('dots', 4.4);
  return { solid: comic('comic'), land: comic('land'), water: make(scene, 'water', ['time']).setFloat('time', 0) };
}

export function flat(scene: Scene, r: number, g: number, b: number, a: number, onceOnly = false): ShaderMaterial {
  const m = make(scene, 'flat', ['paint'], true);
  m.setColor4('paint', new Color4(r, g, b, a));
  m.backFaceCulling = false;
  if (onceOnly) { // overlapping shadows must not darken twice
    m.stencil.enabled = true;
    m.stencil.func = Constants.NOTEQUAL; m.stencil.funcRef = 1;
    m.stencil.opStencilDepthPass = Constants.REPLACE;
  }
  return m;
}
