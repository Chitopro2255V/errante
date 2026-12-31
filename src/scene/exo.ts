import { L } from '../core/lang';
import { FrontSide, Group, Mesh, ShaderMaterial, SphereGeometry, Vector3, CustomBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor, type Quaternion } from 'three';
import { LOGDEPTH_FRAG, LOGDEPTH_VERT, NOISE } from '../core/glsl';
import { clamp, rng } from '../core/units';

export type ExoKind = 'lava' | 'desértico' | 'templado' | 'helado' | 'subneptuno' | 'neptuniano' | 'gigante' | 'júpiter caliente';
/** Clasificación por radio (en Tierras) y temperatura de equilibrio. */
export function exoKind(re: number, Teq: number): ExoKind {
  if (re < 1.75) return Teq > 1100 ? 'lava' : Teq > 330 ? 'desértico' : Teq > 195 ? 'templado' : 'helado';
  if (re < 3.6) return 'subneptuno';
  if (re < 7) return 'neptuniano';
  return Teq > 950 ? 'júpiter caliente' : 'gigante';
}
/** Cómo se llama cada tipo en la ficha. */
export const EXO_NAME: Record<ExoKind, string> = {
  lava: L('lava', 'lava world'), desértico: L('desértico', 'desert world'), templado: L('templado', 'temperate'), helado: L('helado', 'frozen'),
  subneptuno: L('subneptuno', 'sub-Neptune'), neptuniano: L('neptuniano', 'Neptune-like'), gigante: L('gigante', 'gas giant'), 'júpiter caliente': L('júpiter caliente', 'hot Jupiter'),
};
export const EXO_TEXT: Record<ExoKind, string> = {
  lava: L('Mundo rocoso tan cercano a su estrella que la superficie estaría fundida.', 'A rocky world so close to its star that its surface would be molten.'),
  desértico: L('Mundo rocoso y muy caliente, probablemente seco.', 'A rocky, very hot world, probably dry.'),
  templado: L('Tiene el tamaño de un mundo rocoso y recibe una cantidad de luz que permitiría agua líquida, si conserva una atmósfera adecuada. No se sabe si es así.', 'It is the size of a rocky world and receives an amount of light that would allow liquid water, if it keeps a suitable atmosphere. Whether it does is unknown.'),
  helado: L('Mundo rocoso que recibe poca luz; su superficie estaría congelada.', 'A rocky world that receives little light; its surface would be frozen.'),
  subneptuno: L('Subneptuno: más grande que la Tierra y menor que Neptuno. Es el tipo de planeta más abundante de la galaxia y no existe en el sistema solar.', 'Sub-Neptune: bigger than Earth and smaller than Neptune. It is the most common type of planet in the galaxy, and there is none in the solar system.'),
  neptuniano: L('Gigante helado, con un núcleo de roca y hielos bajo una atmósfera profunda de hidrógeno y helio.', 'Ice giant, with a core of rock and ices beneath a deep atmosphere of hydrogen and helium.'),
  gigante: L('Gigante gaseoso, hecho sobre todo de hidrógeno y helio.', 'Gas giant, made mostly of hydrogen and helium.'),
  'júpiter caliente': L('Júpiter caliente: un gigante gaseoso pegado a su estrella. Siempre le muestra la misma cara, que llega a brillar por su propio calor.', 'Hot Jupiter: a gas giant hugging its star. It always shows it the same face, which gets hot enough to glow.'),
};

const VERT = /* glsl */ `
${LOGDEPTH_VERT}
varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); LOGDEPTH }`;
const FRAG = /* glsl */ `
${LOGDEPTH_FRAG}
${NOISE}
uniform vec3 uCam,uSun,uC0,uC1,uC2,uHot,uLight; uniform float uSeed,uTime,uBand,uSea,uCloud,uGlow,uIce,uRot; uniform int uMode; varying vec3 vP;
void main(){
  LOGDEPTH
  vec3 N=normalize(vP), V=normalize(uCam-vP); float mu0=dot(N,uSun), muV=max(dot(N,V),0.);
  vec3 p=N+uSeed; vec3 col; vec3 glow=vec3(0.);
  if(uMode==0){
    // Roca: continentes, cráteres suaves, mares, hielo y nubes según el tipo.
    float h=gfbm(p*1.7), d=gfbm(p*4.6+h*1.5), m=ridged(p*3.2+d);
    float e=h*.72+d*.28; vec3 q=p*9.;
    float hx=gfbm(q+vec3(.06,0.,0.))-gfbm(q-vec3(.06,0.,0.)), hy=gfbm(q+vec3(0.,.06,0.))-gfbm(q-vec3(0.,.06,0.)), hz=gfbm(q+vec3(0.,0.,.06))-gfbm(q-vec3(0.,0.,.06));
    float land=smoothstep(uSea-.015,uSea+.015,e);
    vec3 b=normalize(N-vec3(hx,hy,hz)*1.1*land); float mb=max(dot(b,uSun),0.);
    vec3 alb=mix(uC0,uC1,smoothstep(.36,.62,e+(m-.55)*.3)); alb*=.72+.55*d;
    vec3 sea=uC2; vec3 a=mix(sea,alb,land);
    float ice=smoothstep(1.-uIce,1.06-uIce,abs(N.y)+(d-.5)*.35); a=mix(a,vec3(.86,.90,.95),ice);
    col=a*mb*uLight*1.75;
    vec3 H=normalize(uSun+V); col+=(1.-land)*(1.-ice)*step(.001,uCloud)*pow(max(dot(N,H),0.),90.)*.8*uLight*max(mu0,0.);
    if(uCloud>.001){ vec3 w=p*2.3; w.xz+=.55*vec2(gfbm(p*1.6+uTime*.002),gfbm(p*1.6+7.)); float c=smoothstep(.62-uCloud*.32,.86-uCloud*.22,gfbm(w*vec3(1.,2.1,1.))*.7+gfbm(w*3.1)*.42); col=mix(col,vec3(.93,.95,1.)*uLight*max(mu0,0.)*1.65,c*.93); }
    if(uGlow>.001){ float cr=smoothstep(.70,.93,ridged(p*5.5+d*1.6)); float pool=smoothstep(.40,.26,e); float hot=max(cr*.8,pool)*mix(.45,1.35,smoothstep(-.3,.7,mu0)); glow=uHot*hot*uGlow; }
  } else {
    // Gas: bandas zonales con remolinos arrastrados por el viento.
    float lat=N.y; vec3 w=p*vec3(2.2,5.5,2.2); float t=gfbm(w+vec3(uTime*.004,0.,0.)), s=gfbm(p*vec3(6.,17.,6.)+t*2.6);
    float y=lat*uBand+(t-.5)*1.5+uSeed*3.; float b=.5+.5*sin(y)*.65+.35*sin(y*2.37+1.3)*.5; b=clamp(b+(s-.5)*.75,0.,1.);
    vec3 alb=mix(uC0,uC1,smoothstep(.2,.8,b)); alb=mix(alb,uC2,smoothstep(.62,.95,s)*.55);
    vec3 st=normalize(vec3(cos(uSeed*5.),-.38+.2*sin(uSeed*9.),sin(uSeed*5.))); float o=length((N-st)*vec3(1.,2.1,1.)); alb=mix(alb,uC2*1.05,(1.-smoothstep(.15,.24,o))*.75*step(8.,uBand));
    float lit=smoothstep(-.05,.12,mu0)*pow(max(mu0,0.)+.02,.85); vec3 limb=mix(vec3(.42,.42,.48),vec3(1.),pow(muV,.45));
    col=alb*lit*limb*uLight*1.6;
    if(uGlow>.001){ float day=smoothstep(-.6,1.,dot(normalize(vec3(N.x*cos(uRot)-N.z*sin(uRot),N.y,N.x*sin(uRot)+N.z*cos(uRot))),uSun)); glow=uHot*uGlow*(.10+day*day)*(.55+.9*s)*(.45+.55*muV); }
  }
  gl_FragColor=vec4(max(col+glow+uC1*.003,0.),1.);
}`;
const AIR = /* glsl */ `
${LOGDEPTH_FRAG}
uniform vec3 uCam,uSun,uAir; uniform float uTop; varying vec3 vP;
void main(){ LOGDEPTH
  vec3 rd=normalize(vP-uCam); float b=dot(vP,rd); float r=sqrt(max(dot(vP,vP)-b*b,0.));
  float h=(r-1.)/(uTop-1.), a=h<0.?.30*pow(clamp(r,0.,1.),9.)+.05:exp(-h*4.2)*(1.-smoothstep(.75,1.,h));
  vec3 N=normalize(vP-rd*(r>1.?b:0.)); float l=smoothstep(-.28,.45,dot(N,uSun));
  float f=pow(max(dot(rd,uSun),0.),8.)*1.8+1.; a*=l; gl_FragColor=vec4(uAir*a*f,a*.35); }`;

const hi = new SphereGeometry(1, 160, 80);
type V3 = [number, number, number];

/** Planeta extrasolar: nadie los ha visto de cerca, así que su aspecto se deduce de tamaño y temperatura. */
export class ExoView {
  readonly group = new Group();
  readonly u;
  constructor(kind: ExoKind, Teq: number, seed: number, light: V3) {
    const r = rng(seed);
    const v = (a: V3, j = 0.12) => new Vector3(...a.map((x) => x * (1 + (r() - 0.5) * 2 * j)));
    let c0: V3 = [0.3, 0.24, 0.2], c1: V3 = [0.55, 0.45, 0.36], c2: V3 = [0.02, 0.06, 0.14], air: V3 | null = null, top = 1.03;
    let sea = -1, cloud = 0, glow = 0, ice = -0.1, band = 0;
    let hot: V3 = [1, 0.22, 0.03];
    switch (kind) {
      case 'lava': c0 = [0.055, 0.045, 0.045]; c1 = [0.13, 0.1, 0.09]; glow = clamp((Teq - 900) / 1200, 0.45, 1.6) * 2.2; air = [0.5, 0.16, 0.05]; break;
      case 'desértico': c0 = r() < 0.5 ? [0.34, 0.2, 0.12] : [0.3, 0.27, 0.23]; c1 = [0.68, 0.48, 0.3]; air = [0.5, 0.36, 0.2]; break;
      case 'templado': c0 = [0.14, 0.19, 0.07]; c1 = [0.42, 0.33, 0.2]; c2 = [0.012, 0.045, 0.12]; sea = 0.47 + r() * 0.1; cloud = 0.45; ice = 0.12 + clamp((285 - Teq) / 220) * 0.55; air = [0.22, 0.44, 1]; top = 1.035; break;
      case 'helado': c0 = [0.5, 0.58, 0.68]; c1 = [0.88, 0.92, 0.97]; ice = 0.25; air = [0.3, 0.42, 0.6]; break;
      case 'subneptuno': if (Teq > 700) (c0 = [0.42, 0.36, 0.42]), (c1 = [0.6, 0.52, 0.52]), (c2 = [0.7, 0.62, 0.6]); else if (Teq > 300) (c0 = [0.36, 0.52, 0.6]), (c1 = [0.58, 0.72, 0.76]), (c2 = [0.8, 0.88, 0.88]); else (c0 = [0.3, 0.5, 0.62]), (c1 = [0.52, 0.72, 0.82]), (c2 = [0.85, 0.93, 0.96]); band = 5; air = [0.35, 0.5, 0.75]; top = 1.05; break;
      case 'neptuniano': if (Teq > 700) (c0 = [0.26, 0.2, 0.34]), (c1 = [0.46, 0.34, 0.5]), (c2 = [0.7, 0.55, 0.62]); else (c0 = [0.06, 0.2, 0.5]), (c1 = [0.14, 0.4, 0.72]), (c2 = [0.72, 0.86, 0.95]); band = 7; air = [0.25, 0.45, 0.95]; top = 1.045; break;
      case 'gigante': if (Teq < 0) (c0 = [0.2, 0.07, 0.06]), (c1 = [0.42, 0.17, 0.12]), (c2 = [0.62, 0.32, 0.2]), (glow = 0.55), (hot = [1, 0.2, 0.05]); else if (Teq < 170) (c0 = [0.5, 0.33, 0.2]), (c1 = [0.86, 0.76, 0.6]), (c2 = [0.93, 0.88, 0.8]); else if (Teq < 350) (c0 = [0.62, 0.62, 0.62]), (c1 = [0.88, 0.89, 0.9]), (c2 = [0.55, 0.62, 0.72]); else (c0 = [0.07, 0.15, 0.36]), (c1 = [0.16, 0.32, 0.6]), (c2 = [0.36, 0.52, 0.76]); band = 17 + r() * 9; air = Teq < 0 ? [0.8, 0.3, 0.2] : [0.4, 0.5, 0.8]; top = 1.02; break;
      case 'júpiter caliente': c0 = Teq > 1500 ? [0.1, 0.05, 0.05] : [0.035, 0.06, 0.16]; c1 = Teq > 1500 ? [0.26, 0.13, 0.1] : [0.09, 0.17, 0.38]; c2 = Teq > 1500 ? [0.4, 0.26, 0.2] : [0.25, 0.4, 0.68]; band = 6 + r() * 4; glow = clamp((Teq - 1250) / 900, 0, 1.8) * 1.5; hot = Teq > 2000 ? [1, 0.42, 0.13] : [1, 0.16, 0.03]; air = Teq > 1500 ? [0.9, 0.3, 0.14] : [0.2, 0.4, 0.9]; top = 1.045; break;
    }
    this.u = {
      uCam: { value: new Vector3(0, 0, 5) }, uSun: { value: new Vector3(1, 0, 0) }, uC0: { value: v(c0) }, uC1: { value: v(c1) }, uC2: { value: v(c2, 0.06) }, uHot: { value: new Vector3(...hot) }, uLight: { value: new Vector3(...light) },
      uSeed: { value: r() * 40 }, uTime: { value: 0 }, uBand: { value: band }, uSea: { value: sea }, uCloud: { value: cloud }, uGlow: { value: glow }, uIce: { value: ice }, uRot: { value: 0.35 }, uMode: { value: band ? 1 : 0 }, uAir: { value: new Vector3(...(air ?? [0, 0, 0])) }, uTop: { value: top },
    };
    this.group.add(new Mesh(hi, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, side: FrontSide })));
    if (air) {
      const m = new Mesh(hi, new ShaderMaterial({ vertexShader: VERT.replace('vP=position;', 'vP=position*uTop;').replace('vec4(position,1.)', 'vec4(vP,1.)').replace('varying vec3 vP;', 'uniform float uTop; varying vec3 vP;'), fragmentShader: AIR, uniforms: this.u, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
      m.renderOrder = 3;
      this.group.add(m);
    }
    this.group.traverse((o) => (o.frustumCulled = false));
  }
  update(rel: Vector3, drawn: number, quat: Quaternion, sun: Vector3, pxR: number, time: number) {
    const g = this.group;
    g.visible = pxR > 0.35;
    if (!g.visible) return;
    g.position.copy(rel);
    g.scale.setScalar(drawn);
    g.quaternion.copy(quat);
    const inv = quat.clone().invert();
    this.u.uCam.value.copy(rel).multiplyScalar(-1 / drawn).applyQuaternion(inv);
    this.u.uSun.value.copy(sun).applyQuaternion(inv);
    this.u.uTime.value = time;
    if (g.children[1]) g.children[1].visible = pxR > 5;
  }
  dispose() {
    for (const m of this.group.children) ((m as Mesh).material as ShaderMaterial).dispose();
  }
}
