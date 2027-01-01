import { L } from '../core/lang';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Matrix3, Points, Scene, ShaderMaterial, Vector2, Vector3, Vector4, type PerspectiveCamera, type WebGLRenderTarget } from 'three';
import { sphereRect } from '../core/clip';
import { basisFor, radec } from '../core/frames';
import { BLACKBODY, ORDER9 } from '../core/glsl';
import { FullPass } from '../core/post';
import type { Fact, Obj } from '../core/types';
import { PC, dist, gauss, hash, lightTime, logSmooth, rng } from '../core/units';
import { GLOBULARS } from '../data/andromeda';
import { DEEP_NOTE, NEBULAE, NEB_TYPE, type NebulaData } from '../data/deep';
import type { Ctx } from './context';
import { basisM } from './cosmos';
import { noise } from './noise3d';

const FRAG = /* glsl */ `
precision highp sampler3D;
uniform sampler3D tN; uniform mat3 uRot; uniform vec3 uCam,uC0,uC1,uC2; uniform vec2 uTan,uShift; uniform float uSeed,uDens,uDust,uGain,uAlpha,uTime,uIn; uniform int uMode; varying vec2 vUv;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
${ORDER9}
vec4 N(vec3 p){ return texture(tN,p); }
float pillar(vec3 p,vec3 a,vec3 b,float r0,float r1){ vec3 ab=b-a; float t=clamp(dot(p-a,ab)/dot(ab,ab),0.,1.); return length(p-a-ab*t)-mix(r0,r1,t); }
// xyz = emisión, w = extinción
vec4 field(vec3 p){
  float r=length(p); vec3 q=p*.62+uSeed; vec3 e=vec3(0.); float k=0.;
  float env=1.-smoothstep(.62,1.,r);
  if(env<=0.) return vec4(0.);
  vec4 a=N(q*.55), b=N(q*1.45+a.rgb*.22), c=N(q*3.9+b.rgb*.16);
  if(uMode==0||uMode==4){
    float n=a.r*.55+b.r*.32+c.a*.2; float cav=length((p-vec3(.06,.04,.24))*vec3(1.,1.2,.9)); float rim=exp(-pow((cav-.34-(b.r-.5)*.5)/.13,2.));
    float d=smoothstep(.50,.88,n+.22*rim)*smoothstep(.10,.36,cav+(c.r-.5)*.25)*env;
    float fil=pow(c.g,3.2)*2.3+.12+.55*pow(b.g,3.);
    // Desde dentro hace falta detalle más fino y polvo más marcado, o todo se promedia en un velo liso.
    if(uIn>.01){ vec4 h=N(q*9.5+c.rgb*.2); d*=mix(1.,.12+2.6*pow(h.g,1.6),uIn); fil*=mix(1.,.35+1.5*h.a,uIn); }
    e=uC0*d*fil*1.9; e+=uC2*rim*d*fil*1.7; e+=uC1*exp(-cav*4.2)*(.05+.95*b.g*b.g*c.g)*env*1.5; e+=mix(uC0,uC1,.35)*smoothstep(.35,.75,a.r)*env*.055;
    float lane=smoothstep(.52,.76,b.b*.62+a.b*.42)*env; k=(lane*(3.6+6.*uIn)+d*.8)*uDust;
    if(uMode==4){
      // Columnas opacas delante del gas brillante: se ven por contraste, con el borde superior encendido por las estrellas.
      vec3 w=(b.rgb-.5)*vec3(.20,.10,.12)+(c.rgb-.5)*vec3(.085,.06,.06); vec3 z=vec3(-p.x,p.y,-p.z)+w;
      float s1=pillar(z,vec3(-.27,-.80,.40),vec3(-.17,.36,.42),.170,.062), s2=pillar(z,vec3(.04,-.80,.40),vec3(.045,.12,.42),.125,.046), s3=pillar(z,vec3(.28,-.80,.42),vec3(.22,-.10,.44),.115,.040);
      float s=min(min(s1,s2),s3), in_=1.-smoothstep(-.020,.016,s), top=smoothstep(-.55,.30,p.y+(c.g-.5)*.2);
      float front=smoothstep(.30,.46,-p.z);
      e*=(1.-in_)*(1.-.93*front); e+=mix(uC1,uC2,.35)*exp(-dot(p.xy-vec2(.02,.06),p.xy-vec2(.02,.06))*4.5)*(1.-smoothstep(.0,.34,-p.z))*env*(.30+.35*b.g)*(1.-in_);
      e+=(uC2*1.1+uC0*.3)*exp(-abs(s-.004)*95.)*top*(.25+1.1*c.g*c.g)*2.1; k=mix(k*.4*(1.-front),24.*(.55+.8*c.r),in_);
    }
  } else if(uMode==1){
    // Barril visto por el eje: interior azul verdoso, borde rojo.
    float rho=length(p.xz)*(1.+.10*sin(atan(p.z,p.x)*2.+.6)), y=abs(p.y); float wob=(b.r-.5)*.10+(c.g-.5)*.05;
    float x=(rho+wob)/(.62*sqrt(max(1.-y*y*.9,.05)));
    float sh=exp(-pow((x-.86)/.17,2.))*(1.-smoothstep(.45,.75,y)), core=(1.-smoothstep(.3,.95,x))*(1.-smoothstep(.35,.7,y));
    float knots=.45+1.2*pow(c.b,1.6); float rad=.62+.6*pow(N(vec3(normalize(p+1e-4)*1.3+uSeed)).g,2.);
    e=uC1*core*.30*(.4+.9*b.a)+(uC1*.55*exp(-pow((x-.62)/.16,2.))+mix(uC2,uC0,smoothstep(.76,.98,x))*sh*1.35)*knots*rad;
    e+=uC0*exp(-pow((r-.80)/.09,2.))*.10*rad*(.1+1.4*c.g*c.g); e*=env; k=sh*.4*uDust;
  } else if(uMode==2){
    // Cáscara de filamentos: capas ruidosas muy finas.
    vec3 o=p*vec3(1.,1.28,1.05); float ro=length(o); float wr=(a.r-.5)*.42+(b.r-.5)*.16;
    float f1=pow(smoothstep(.60,1.02,c.g*.55+b.g*.62),2.5), f2=pow(smoothstep(.50,.98,N(q*2.6+a.rgb*.3).g*.7+c.g*.4),3.);
    float shell=exp(-pow((ro+wr-.70)/(uDust>.1?.17:.045),2.)), inn=(1.-smoothstep(.45,.95,ro+wr*.6));
    e=(uC0*f1*3.6+uC2*f2*2.2)*shell*(uDust>.1?.95:1.5); if(uDust>.1){ e+=uC1*inn*(.10+.5*pow(b.g,2.5))*.62; e+=(uC0*f2*1.5+uC2*f1*.7)*inn*.55; } else e+=uC1*pow(b.g,6.)*shell*3.2;
    e*=env; k=shell*f1*1.6*uDust;
  } else if(uMode==3){
    float d=smoothstep(.40,.86,a.r*.6+b.r*.4+.08)*env; float st=.35+1.1*pow(N(q*vec3(.8,3.4,.8)+a.rgb*.3).g,2.);
    e=mix(uC0,uC1,d)*d*st*(.35+1.8*exp(-r*2.6))*.62; k=d*.25;
  } else if(uMode==6){
    // Cúmulo globular: el resplandor de las estrellas que no se separan.
    float x=r/.055; e=mix(uC0,uC1,exp(-r*9.))*(.9/pow(1.+x*x,1.35)+.010*(1.-r))*env;
  } else {
    float ax=p.y, wob=(b.r-.5)*.05; vec3 h=vec3(0.);
    float l1=length(vec3(p.x*2.7,(abs(ax)-.20)*2.1,p.z*2.7)), l2=length(p*vec3(3.,2.0,3.)+wob*5.), l3=length(vec3(p.x*1.6,ax*2.9,p.z*1.6));
    h+=uC0*exp(-pow((l1-.46+wob)/.055,2.))*3.; h+=uC1*exp(-pow((l2-.70)/.10,2.))*2.6+uC1*.35*(1.-smoothstep(.3,.7,l2)); h+=uC2*exp(-pow((l3-.62+wob*2.)/.055,2.))*2.;
    for(int i=0;i<6;i++){ float R=.40+.09*float(i); h+=mix(uC1,uC0,float(i)/6.)*exp(-pow((r-R+wob*.3)/.010,2.))*.22; }
    h+=uC0*pow(c.g,4.)*exp(-pow((r-.86)/.09,2.))*1.1; e=h*(.18+1.1*c.g*c.g+.35*b.g)*env*.62;
  }
  return vec4(e*uDens,k*uDens);
}
void main(){
  vec3 rd=normalize(uRot*vec3((vUv*2.-1.+uShift)*uTan,-1.)), ro=uCam; float B=dot(ro,rd), D=B*B-dot(ro,ro)+1.; gl_FragColor=vec4(0.); if(D<0.) return;
  D=sqrt(D); float t0=max(-B-D,0.), t1=-B+D; if(t1<=0.) return;
  vec3 L=vec3(0.), T=vec3(1.); float dt=(t1-t0)/float(STEPS), t=t0+dt*(uIn>.4?order9(gl_FragCoord.xy):ign(gl_FragCoord.xy));
  for(int i=0;i<STEPS;i++){ vec3 p=ro+rd*t; vec4 f=field(p); vec3 a=exp(-f.w*dt*vec3(2.6,3.4,4.4)); L+=T*f.rgb*dt*(.5+.5*a); T*=a; t+=dt; if(T.g<.01) break; }
  float m=max(L.r,max(L.g,L.b))*uGain; L*=uGain; if(uIn>.01) L*=mix(1.,clamp(pow(dot(L,vec3(.4,.4,.2))/.42,1.1),.05,1.7)*.62,uIn); L=pow(L,vec3(1.18)); L/=1.+m*.62; gl_FragColor=vec4(L,1.-dot(T,vec3(.3333)))*uAlpha;
}`;

interface Neb { d: NebulaData; obj: Obj; R: number; basis: Matrix3; px: number; stars?: Points; u?: { uCam: { value: Vector3 }; uDpr: { value: number }; uA: { value: number }; uR: { value: number } } }

export class Nebulae {
  readonly list: Neb[] = [];
  readonly scene = new Scene();
  readonly pass: FullPass;
  /** A una nebulosa bien visible le falta algo para dibujarse. */
  missing = false;
  private active: Neb[] = [];
  constructor(private ctx: Ctx) {
    this.pass = new FullPass(FRAG, {
      tN: { value: null }, uRot: { value: new Matrix3() }, uCam: { value: new Vector3() }, uTan: { value: new Vector2() }, uC0: { value: new Vector3() }, uC1: { value: new Vector3() }, uC2: { value: new Vector3() },
      uSeed: { value: 0 }, uDens: { value: 1 }, uDust: { value: 0 }, uGain: { value: 1 }, uAlpha: { value: 1 }, uTime: { value: 0 }, uIn: { value: 0 }, uMode: { value: 0 },
    }, { blend: 'premul', defines: { STEPS: Math.round(ctx.q.steps * 0.95) } });
    for (const d of [...NEBULAE, ...GLOBULARS]) this.add(d);
  }
  add(d: NebulaData, pos = radec(d.at[0], d.at[1]).multiplyScalar(d.at[2] * PC)): Obj {
    const los = pos.clone().normalize();
    const [a, b] = basisFor(los);
    const planet = d.mode === 1 || d.mode === 5;
    // Anillo y Hélice se miran casi por el eje; el resto conserva el norte arriba.
    const Y = d.mode === 1 ? los.clone().multiplyScalar(-1).addScaledVector(a, 0.32).normalize() : d.mode === 5 ? b.clone().addScaledVector(los, 0.35).normalize() : b.clone();
    const X = a.clone().projectOnPlane(Y).normalize();
    const Z = X.clone().cross(Y);
    const R = d.r * PC;
    const D = pos.length();
    const obj: Obj = {
      id: d.id, name: d.name, kind: d.kind === 'cúmulo' || d.kind === 'globular' || d.kind === 'asociación' ? 'cúmulo' : 'nebulosa', sys: pos, loc: new Vector3(), radius: R, view: d.view ?? (planet ? 2.3 : 2.05), near: 0.02, up: b.clone(), color: `rgb(${d.c0.map((x) => Math.round(255 * (0.45 + 0.55 * x))).join(',')})`, alias: d.alias,
      arrive: { dir: los.clone().multiplyScalar(-1).addScaledVector(a, 0.22).addScaledVector(b, 0.16).normalize() },
      inside: { dist: R * (d.kind === 'globular' ? 0.3 : 0.6), dir: los.clone().multiplyScalar(-1).addScaledVector(a, 0.5).addScaledVector(b, 0.12).normalize() },
      label: { prio: d.prio, min: R * 0.7, max: (d.max ?? 3500 + d.r * 60) * PC },
      info: () => ({
        tagline: d.tagline, body: d.body, facts: [[L('Tipo', 'Type'), NEB_TYPE[d.kind]], ...(d.facts.some((f) => f[0] === L('Distancia', 'Distance')) ? [] : ([[L('Distancia', 'Distance'), dist(D)]] as Fact[])), [L('La luz que vemos salió hace', 'The light we see left'), lightTime(D)], ...d.facts],
        related: d.related, note: DEEP_NOTE[d.kind],
      }),
    };
    const n: Neb = { d, obj, R, basis: basisM(X, Y, Z), px: 0 };
    const count = d.stars ?? (d.central ? 1 : 0);
    if (count) this.makeStars(n, count);
    this.list.push(n);
    return obj;
  }
  /** Estrellas jóvenes dentro de la nebulosa (o la enana central en las planetarias). */
  private makeStars(n: Neb, count: number) {
    const r = rng(hash(n.d.id));
    const p = new Float32Array(count * 3);
    const t = new Float32Array(count * 2);
    const ball = n.d.kind === 'globular';
    const young = n.d.kind === 'asociación';
    for (let i = 0; i < count; i++) {
      if (ball) {
        // Perfil de Plummer truncado; casi todas son viejas y anaranjadas, con unas pocas azules de rama horizontal.
        const R = Math.min(0.98, 0.075 / Math.sqrt(Math.max(1e-6, r() ** (-2 / 3) - 1)));
        const c = 2 * r() - 1;
        const a = r() * 2 * Math.PI;
        const s = Math.sqrt(1 - c * c) * R;
        p.set([s * Math.cos(a), c * R, s * Math.sin(a)], i * 3);
        const k = r();
        t.set(k < 0.05 ? [9500 + 4000 * r(), 0.32 + 0.2 * r()] : k < 0.16 ? [3700 + 700 * r(), 0.45 + 0.75 * r() ** 3] : [4900 + 1300 * r(), 0.05 + 0.24 * r() ** 2], i * 2);
        continue;
      }
      if (young) {
        const c = Math.floor(r() * 7);
        p.set([Math.sin(c * 2.4) * 0.26 + gauss(r) * 0.13, Math.cos(c * 1.7) * 0.34 + gauss(r) * 0.16, gauss(r) * 0.09], i * 3);
        t.set(r() < 0.07 ? [3600, 0.5 + 0.8 * r()] : [13000 + 24000 * r(), 0.16 + 1.7 * r() ** 4], i * 2);
        continue;
      }
      const s = i < 5 ? 0.02 : 0.16 + 0.12 * r();
      if (!n.d.central) p.set([gauss(r) * s, gauss(r) * s * 0.8, gauss(r) * s + 0.12], i * 3);
      t.set([n.d.central ? 40000 : i < 6 ? 32000 : 5000 + 22000 * r() * r(), n.d.central ? 1.4 : i < 6 ? 2.6 : 0.25 + 1.3 * r() ** 3], i * 2);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setAttribute('aS', new BufferAttribute(t, 2));
    n.u = { uCam: { value: new Vector3() }, uDpr: { value: 1 }, uA: { value: 1 }, uR: { value: 1 } };
    n.stars = new Points(g, new ShaderMaterial({
      vertexShader: `${BLACKBODY} attribute vec2 aS; uniform vec3 uCam; uniform float uDpr,uA; varying vec3 vC; void main(){ vec3 r=position-uCam; float d=length(r); gl_Position=projectionMatrix*viewMatrix*vec4(r,1.); float k=aS.y*clamp(1.6/d,.25,3.); gl_PointSize=uDpr*clamp(2.6+k*3.6,2.,17.); vC=blackbody(aS.x)*uA*clamp(k,.2,3.2)*1.5; }`,
      fragmentShader: `varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; gl_FragColor=vec4(vC*(exp(-r*9.)+.10*(1.-r)*(1.-r)),0.); }`,
      uniforms: n.u, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    }));
    n.stars.frustumCulled = false;
    this.scene.add(n.stars);
  }
  byId(id: string) {
    return this.list.find((n) => n.obj.id === id)?.obj;
  }
  update() {
    const { rig, px, dpr, opt } = this.ctx;
    this.active = [];
    for (const n of this.list) {
      rig.relObj(n.obj, v1);
      const d = v1.length();
      n.px = d < n.R ? 1e5 : (n.R / d) * px;
      if (n.stars) n.stars.visible = false;
      if (n.px > 5 * dpr && (opt.deepsky || rig.focus === n.obj)) this.active.push(n);
    }
    this.active.sort((a, b) => b.px - a.px);
    this.active.length = Math.min(this.active.length, 3);
    this.active.reverse();
  }
  render(target: WebGLRenderTarget, cam: PerspectiveCamera, compose: (grains: Scene | null, inside: number, rect: Vector4) => void) {
    const { rig, renderer, dpr, warm } = this.ctx;
    const ready = noise.texture && warm.ready(this.pass);
    for (const n of this.active) {
      rig.relObj(n.obj, v1);
      const a = logSmooth(5 * dpr, 26 * dpr, n.px) * (0.16 + 0.84 * logSmooth(0.06, 0.9, v1.length() / n.R));
      if (a < 0.004) continue;
      const rect = sphereRect(v1, n.R, cam, box);
      if (!rect) continue;
      if (!ready) {
        if (n.px > 60 * dpr) (this.missing = true), warm.need(noise), warm.need(this.pass);
        continue;
      }
      const { d } = n;
      const inside = 1 - logSmooth(0.55, 1.15, v1.length() / n.R);
      const u = this.pass.mat.uniforms;
      const inv = M.copy(n.basis).transpose();
      u.tN.value = noise.texture;
      u.uCam.value.copy(v1).multiplyScalar(-1 / n.R);
      if (n.u) {
        n.u.uCam.value.copy(u.uCam.value);
        n.u.uDpr.value = dpr;
        n.u.uA.value = a * logSmooth(20 * dpr, 90 * dpr, n.px);
        n.stars!.visible = n.u.uA.value > 0.01;
      }
      u.uCam.value.applyMatrix3(inv);
      u.uRot.value.setFromMatrix4(cam.matrixWorld).premultiply(inv);
      const t = Math.tan((cam.fov * Math.PI) / 360);
      u.uTan.value.set(t * cam.aspect, t);
      u.uC0.value.set(...d.c0); u.uC1.value.set(...d.c1); u.uC2.value.set(...d.c2);
      u.uSeed.value = (hash(d.id) % 97) * 0.113; u.uDens.value = d.dens ?? 1; u.uDust.value = d.dust ?? 0; u.uGain.value = d.gain ?? 1; u.uAlpha.value = a; u.uMode.value = d.mode; u.uIn.value = inside;
      this.pass.render(renderer, target, rect);
      compose(n.stars?.visible ? this.scene : null, inside, rect);
      if (n.stars) n.stars.visible = false;
    }
  }
}
const v1 = new Vector3();
const M = new Matrix3();
const box = new Vector4();
