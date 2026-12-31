import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial, Vector2, Vector3 } from 'three';
import { LOGDEPTH_FRAG, LOGDEPTH_VERT } from '../core/glsl';
import type { Ellipse } from '../core/ephem';

/** Cinta de una elipse: los vértices se concentran junto al planeta, donde la cámara se acerca. */
const SEG = 420;
const geo = (() => {
  const g = new BufferGeometry();
  const a = new Float32Array((SEG + 1) * 2 * 3);
  const idx: number[] = [];
  const f = (k: number) => {
    const s = (k / SEG) * 2 - 1;
    return Math.PI * Math.sign(s) * (0.35 * Math.abs(s) + 0.65 * Math.abs(s) ** 3.2);
  };
  for (let k = 0; k <= SEG; k++) {
    for (let s = 0; s < 2; s++) a.set([f(k), f(Math.min(SEG, k + 1)) - f(k) || f(k) - f(k - 1), s ? 1 : -1], (k * 2 + s) * 3);
    if (k < SEG) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  }
  g.setAttribute('position', new BufferAttribute(a, 3));
  g.setIndex(idx);
  return g;
})();

const VERT = /* glsl */ `
${LOGDEPTH_VERT}
uniform vec3 uP,uQ,uCenter; uniform float uE,uWidth; uniform vec2 uRes; varying float vD,vS;
vec3 at(float d){ float s=sin(d*.5); return uCenter+uP*(-2.*sin(uE+d*.5)*s)+uQ*(2.*cos(uE+d*.5)*s); }
void main(){
  vD=position.x; vS=position.z;
  vec4 a=viewMatrix*vec4(at(position.x),1.), b=viewMatrix*vec4(at(position.x+position.y),1.);
  // Recorte manual contra el plano de la cámara.
  float n=-1e-3*length(uCenter)-1e-3;
  if(a.z>n&&b.z<n) a=mix(b,a,(n-b.z)/(a.z-b.z)); else if(b.z>n&&a.z<n) b=mix(a,b,(n-a.z)/(b.z-a.z));
  vec4 A=projectionMatrix*a, B=projectionMatrix*b;
  if(a.z>=n*.999){ gl_Position=vec4(0.,0.,2.,1.); vLogZ=1.; return; }
  vec2 t=(B.xy/B.w-A.xy/A.w)*uRes; float l=length(t); t=l>1e-5?t/l:vec2(1.,0.);
  A.xy+=vec2(-t.y,t.x)*position.z*(uWidth*.5+.75)/uRes*2.*A.w;
  gl_Position=A; LOGDEPTH
}`;
const FRAG = /* glsl */ `
${LOGDEPTH_FRAG}
uniform vec3 uColor; uniform float uAlpha,uWidth,uTrail; varying float vD,vS;
void main(){
  LOGDEPTH
  float age=vD<0.?-vD/6.2831853:1.-vD/6.2831853;
  float a=mix(1.,.20+.80*pow(1.-age,1.7),uTrail);
  float w=uWidth*.5+.75, e=1.-smoothstep(uWidth*.5-.25,w,abs(vS)*w);
  gl_FragColor=vec4(uColor*a*uAlpha*e,0.);
}`;

export class OrbitView {
  readonly mesh: Mesh;
  readonly u;
  constructor(color: string, trail = 1, width = 1.15) {
    this.u = {
      uP: { value: new Vector3() }, uQ: { value: new Vector3() }, uCenter: { value: new Vector3() }, uE: { value: 0 }, uWidth: { value: width }, uRes: { value: new Vector2() },
      uColor: { value: new Color(color) }, uAlpha: { value: 1 }, uTrail: { value: trail },
    };
    this.mesh = new Mesh(geo, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true, side: DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
  update(ell: Ellipse, center: Vector3, alpha: number, w: number, h: number, dpr: number) {
    this.mesh.visible = alpha > 0.004;
    if (!this.mesh.visible) return;
    const u = this.u;
    u.uP.value.copy(ell.P);
    u.uQ.value.copy(ell.Q);
    u.uE.value = ell.E;
    u.uCenter.value.copy(center);
    u.uAlpha.value = alpha;
    u.uRes.value.set(w, h);
    u.uWidth.value = 1.1 * dpr;
  }
  dispose() {
    (this.mesh.material as ShaderMaterial).dispose();
  }
}
