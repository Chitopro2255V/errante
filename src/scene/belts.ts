import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, Vector3 } from 'three';
import { AU, gauss, rng } from '../core/units';
import { LOGDEPTH_FRAG, LOGDEPTH_VERT } from '../core/glsl';

/** Partículas con órbitas keplerianas resueltas en la GPU. */
const VERT = /* glsl */ `
${LOGDEPTH_VERT}
attribute vec4 aEl; attribute vec3 aEl2;
uniform float uTime,uSize,uAlpha,uPx; uniform vec3 uSunRel; varying float vA; varying float vT;
void main(){
  float a=aEl.x, e=aEl.y, inc=aEl.z, node=aEl.w, w=aEl2.x;
  float n=6.2831853/(365.25*pow(a,1.5));
  float M=mod(aEl2.y+mod(uTime*n,6.2831853),6.2831853);
  float E=M+e*sin(M)*(1.+e*cos(M)); E=E-(E-e*sin(E)-M)/(1.-e*cos(E));
  float x=a*(cos(E)-e), y=a*sqrt(1.-e*e)*sin(E);
  float cw=cos(w),sw=sin(w),cn=cos(node),sn=sin(node),ci=cos(inc),si=sin(inc);
  float X=x*cw-y*sw, Y=x*sw+y*cw;
  vec3 p=vec3(X*cn-Y*ci*sn, Y*si, -(X*sn+Y*ci*cn))*${AU.toFixed(1)};
  vec4 v=viewMatrix*vec4(p+uSunRel,1.);
  gl_Position=projectionMatrix*v; LOGDEPTH
  float d=length(v.xyz)/${AU.toFixed(1)};
  float s=uSize*aEl2.z*(.7+1.1/(d+.35));
  gl_PointSize=clamp(s,1.,3.4*uPx); vA=uAlpha*min(1.,s)*(.35+.65*aEl2.z); vT=fract(aEl2.y*7.);
}`;
const FRAG = /* glsl */ `
${LOGDEPTH_FRAG}
uniform vec3 uA,uB; varying float vA; varying float vT;
void main(){ LOGDEPTH vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; gl_FragColor=vec4(mix(uA,uB,vT)*vA*(1.-r*r),0.); }`;

export class Belt {
  readonly points: Points;
  readonly u;
  constructor(n: number, sample: (r: () => number, i: number) => [a: number, e: number, i: number], colors: [string, string], seed: number, size: number, phase?: (r: () => number) => number) {
    const r = rng(seed);
    const el = new Float32Array(n * 4);
    const e2 = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const [a, e, inc] = sample(r, i);
      el.set([a, e, inc, r() * 6.2832], i * 4);
      e2.set([r() * 6.2832, phase ? phase(r) : r() * 6.2832, 0.45 + 0.55 * r() ** 3], i * 3);
      if (phase) (el[i * 4 + 3] = 0), (e2[i * 3] = 0), (el[i * 4 + 1] = 0.02);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aEl', new BufferAttribute(el, 4));
    g.setAttribute('aEl2', new BufferAttribute(e2, 3));
    this.u = { uTime: { value: 0 }, uSize: { value: size }, uAlpha: { value: 1 }, uPx: { value: 1 }, uSunRel: { value: new Vector3() }, uA: { value: new Color(colors[0]) }, uB: { value: new Color(colors[1]) } };
    this.points = new Points(g, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true }));
    this.points.frustumCulled = false;
  }
}

const GAPS: [number, number][] = [[2.5, 0.025], [2.82, 0.018], [2.96, 0.012], [3.27, 0.03], [2.06, 0.03]];
/** Cinturón principal con los huecos de Kirkwood (resonancias 3:1, 5:2, 7:3 y 2:1 con Júpiter). */
export const mainBelt = (n: number) =>
  new Belt(n, (r) => {
    let a = 0;
    do a = 2.1 + 1.25 * (r() * 0.65 + r() * 0.35);
    while (GAPS.some(([g, w]) => Math.abs(a - g) < w * (0.6 + 0.6 * r())));
    return [a, Math.min(0.32, Math.abs(gauss(r)) * 0.11), Math.min(0.5, Math.abs(gauss(r)) * 0.13)];
  }, ['#c9b79c', '#8f949c'], 1801, 1.25);
/** Cinturón de Kuiper: plutinos en 39.4 ua, objetos clásicos entre 42 y 48 ua y disco disperso. */
export const kuiperBelt = (n: number) =>
  new Belt(n, (r) => {
    const k = r();
    if (k < 0.2) return [39.4 + gauss(r) * 0.15, 0.08 + r() * 0.2, Math.abs(gauss(r)) * 0.18];
    if (k < 0.82) return [42 + r() * 6, Math.abs(gauss(r)) * 0.06, Math.abs(gauss(r)) * (r() < 0.5 ? 0.04 : 0.2)];
    const a = 48 + 60 * r() ** 2;
    return [a, 1 - 35 / a, Math.abs(gauss(r)) * 0.28];
  }, ['#9db4d6', '#c7a694'], 1992, 1.6);

/** Troyanos de Júpiter: 60° por delante (L4) y por detrás (L5) del planeta. */
export const trojans = (n: number) =>
  new Belt(n, (r) => [5.2026, 0.02, Math.min(0.6, Math.abs(gauss(r)) * 0.2)], ['#b3a08a', '#a08a78'], 1906, 1.3,
    (r) => ((34.4 + (r() < 0.58 ? 60 : -60)) * Math.PI) / 180 + gauss(r) * 0.2);

const OV = /* glsl */ `
${LOGDEPTH_VERT}
uniform vec3 uSunRel; uniform float uPx,uAlpha; attribute float aS; varying float vA;
void main(){ vec4 v=viewMatrix*vec4(position*${AU.toFixed(1)}+uSunRel,1.); gl_Position=projectionMatrix*v; LOGDEPTH gl_PointSize=(1.+aS)*uPx; vA=uAlpha*(.3+.7*aS); }`;
const OF = /* glsl */ `
${LOGDEPTH_FRAG}
varying float vA; void main(){ LOGDEPTH vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; gl_FragColor=vec4(vec3(.52,.68,.95)*vA*(1.-r),0.); }`;
/** Nube de Oort (hipotética): disco interior aplanado que pasa a una cáscara esférica. */
export function oortCloud(n: number) {
  const r = rng(1950);
  const p = new Float32Array(n * 3);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const R = 2000 * (50 ** r());
    const flat = Math.min(1, R / 20000);
    const v = new Vector3(gauss(r), gauss(r) * (0.25 + 0.75 * flat), gauss(r)).normalize().multiplyScalar(R);
    p.set([v.x, v.y, v.z], i * 3);
    s[i] = r() ** 2;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(p, 3));
  g.setAttribute('aS', new BufferAttribute(s, 1));
  const u = { uSunRel: { value: new Vector3() }, uPx: { value: 1 }, uAlpha: { value: 0 } };
  const points = new Points(g, new ShaderMaterial({ vertexShader: OV, fragmentShader: OF, uniforms: u, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true }));
  points.frustumCulled = false;
  return { points, u };
}
