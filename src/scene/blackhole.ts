import { L } from '../core/lang';
import { HalfFloatType, LinearFilter, Matrix3, PerspectiveCamera, Quaternion, RGBAFormat, Vector2, Vector3, WebGLRenderTarget } from 'three';
import { radec } from '../core/frames';
import { BLACKBODY, NOISE } from '../core/glsl';
import { FullPass, VIEW_SHIFT, type Post } from '../core/post';
import type { Fact, Obj } from '../core/types';
import { AU, PC, RS_SUN, big, dist, lightTime, logSmooth, num } from '../core/units';
import { HOLES, HOLE_ORBIT, type HoleData } from '../data/deep';
import type { Ctx } from './context';
import type { Cosmos } from './cosmos';
import type { StarSystems } from './systems';

interface Hole { d: HoleData; obj: Obj; rs: number; frame: Matrix3; px: number }

const FRAG = /* glsl */ `
${NOISE}
${BLACKBODY}
uniform sampler2D tEnv; uniform vec3 uCam; uniform mat3 uRot,uInv; uniform vec2 uTan,uShift,uDisk; uniform float uT,uGain,uTime,uJet,uFade,uEnv,uTile,uAcc; varying vec2 vUv;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
// Atlas de seis caras: el cielo real visto desde aquí, antes de que la gravedad lo doble.
vec3 env(vec3 d){
  vec3 a=abs(d); vec2 uv; float f;
  if(a.x>=a.y&&a.x>=a.z){ f=d.x>0.?0.:1.; uv=vec2(d.x>0.?d.z:-d.z,d.y)/a.x; }
  else if(a.y>=a.z){ f=d.y>0.?2.:3.; uv=vec2(d.x,d.y>0.?d.z:-d.z)/a.y; }
  else { f=d.z>0.?4.:5.; uv=vec2(d.z>0.?-d.x:d.x,d.y)/a.z; }
  uv=clamp(uv*.5+.5,uTile,1.-uTile);
  return texture2D(tEnv,(uv+vec2(mod(f,3.),floor(f/3.)))/vec2(3.,2.)).rgb;
}
// Gas en rotación kepleriana: vetas estiradas por la cizalla.
vec2 gas(float r,float ph,float t){
  float om=.55*pow(r/3.,-1.5), s=0., k=0.;
  for(int i=0;i<2;i++){
    float c=fract(t*.045+float(i)*.5), w=1.-abs(2.*c-1.), a=ph-om*(c-.5)*22.-float(i)*2.1;
    vec3 q=vec3(cos(a)*1.25,sin(a)*1.25,r*1.05+float(i)*7.);
    float n=gfbm(q*vec3(1.5,1.5,3.2)), m=ridged(q*vec3(2.1,2.1,6.5)+n*1.4);
    s+=w*(n*.75+m*.55); k+=w;
  }
  s/=k; return vec2(smoothstep(.30,1.02,s),s);
}
void main(){
  vec3 rdw=normalize(uRot*vec3((vUv*2.-1.+uShift)*uTan,-1.)); vec3 v=normalize(uInv*rdw), p=uCam;
  float r0=length(p), b=length(cross(p,v)), md=dot(p,v);
  vec3 L=vec3(0.); float A=0.; bool fall=false;
  // Lejos, la desviación es débil y tiene solución cerrada; cerca se integra la geodésica.
  float RS=max(uDisk.y*1.6,58.); vec3 toC=normalize(-p);
  float cosPsi=dot(v,toC); vec3 perp=toC-v*cosPsi; float pl=length(perp); perp=pl>1e-6?perp/pl:vec3(0.);
  vec3 weak=normalize(v+perp*tan(min((1.+cosPsi)/max(b,1.),1.2)));
  bool hit=true;
  if(r0>RS){ float D=md*md-r0*r0+RS*RS; if(D<0.||md>0.) hit=false; else p+=v*(-md-sqrt(D)); }
  if(hit){
    vec3 h=cross(p,v); float h2=dot(h,h); float j=.55+.45*ign(gl_FragCoord.xy);
    float jet=0.;
    for(int i=0;i<STEPS;i++){
      float r2=dot(p,p), r=sqrt(r2);
      if(r<1.012){ fall=true; break; }
      if(r>RS*1.02&&dot(p,v)>0.) break;
      float dt=clamp((r-.55)*uAcc,.018,r*.16); if(uDisk.x>0.&&abs(p.y)<r*.4) dt=min(dt,max(abs(p.y)*.75,.05+.035*r)); if(i==0) dt*=j;
      vec3 a=-1.5*h2*p/(r2*r2*r), vm=v+a*dt*.5, q=p+vm*dt; float q2=dot(q,q); v=vm-1.5*h2*q/(q2*q2*sqrt(q2))*dt*.5;
      if(uGain>0.&&p.y*q.y<0.&&A<.995){
        vec3 c=mix(p,q,p.y/(p.y-q.y)); float R=length(c.xz);
        if(R>uDisk.x&&R<uDisk.y){
          vec3 ph=normalize(vec3(-c.z,0.,c.x)); float be=sqrt(.5/max(R-1.,.6)), mu=dot(normalize(v),ph);
          // Efecto Doppler relativista y corrimiento gravitatorio.
          float g=sqrt(max(1.-1./R,.02))*sqrt(1.-be*be)/(1.+be*mu);
          float x=(R-uDisk.x)/(uDisk.y-uDisk.x);
          vec2 n=gas(R,atan(c.z,c.x),uTime);
          float prof=pow(uDisk.x/R,2.1)*smoothstep(0.,.05,x)*(1.-smoothstep(.55,1.,x));
          float T=uT*pow(uDisk.x/R,.62)*g; vec3 e=blackbody(clamp(T,1100.,24000.));
          e=mix(e,vec3(dot(e,vec3(.33))),.05);
          float I=prof*pow(g,3.4)*(.16+1.65*n.x)*uGain*7.5;
          float al=clamp((.30+.85*n.x)*(1.-smoothstep(.45,1.,x))*1.15,0.,.96)*smoothstep(0.,.03,x);
          L+=(1.-A)*e*I; A+=(1.-A)*al;
        }
      }
      if(uJet>0.){ float y=abs(q.y), w=.30+.16*pow(y,.85), rr=length(q.xz)/w; float e=exp(-rr*rr*1.6)*smoothstep(1.3,3.5,y)/(1.+y*.055)*(.55+.65*vnoise(vec3(q.xz*1.4/w,y*.55-uTime*1.6))); float bst=q.y>0.?1.25:.35; jet+=e*dt/(w*(1.+w))*bst*(1.-A); }
      p=q;
    }
    L+=vec3(.36,.54,1.)*jet*.10*uJet;
    // Continuidad con la solución débil en el borde de la zona integrada.
    if(!fall&&r0>RS) v=normalize(mix(normalize(v),weak,smoothstep(RS*.55,RS*.98,b)));
    if(!fall&&dot(p,p)<9.&&length(cross(p,v))<2.7) fall=true;
  } else v=weak;
  if(!fall) L+=(1.-A)*env(normalize(transpose(uInv)*normalize(v)))*uEnv;
  gl_FragColor=vec4(L,1.)*uFade;
}`;

/** Agujeros negros sin rotación: geodésicas nulas en la métrica de Schwarzschild, trazadas por píxel. */
export class BlackHoles {
  readonly holes: Hole[] = [];
  readonly pass: FullPass;
  /** Búfer de paso para las galaxias y nebulosas del cielo capturado, a la misma escala que en pantalla. */
  private vol: WebGLRenderTarget;
  private atlas: WebGLRenderTarget;
  private cap = new PerspectiveCamera(90, 1, 0.01, 10);
  /** Cielo capturado: `next`, la cara que toca (6, todas al día); `whole`, ya se completó una vez. */
  private captured: { h: Hole; pos: Vector3; t: number; loc: Vector3; next: number; whole: boolean; models: number } | null = null;
  private size: number;
  active: Hole | null = null;
  private goal = 0;
  /** Hay un agujero a la vista sin su cielo. */
  get waiting() {
    return this.goal > 0.004 && !this.fade;
  }
  /** Presencia en pantalla: nada hasta tener el cielo completo que su gravedad va a doblar. */
  get fade() {
    return this.active && this.captured?.h === this.active && this.captured.whole ? this.goal : 0;
  }

  constructor(private ctx: Ctx, private cosmos: Cosmos, private systems: StarSystems) {
    this.size = ctx.q.tier === 'alta' ? 1280 : ctx.q.tier === 'media' ? 1024 : 640;
    this.atlas = new WebGLRenderTarget(this.size * 3, this.size * 2, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: true });
    const n = Math.round(this.size * ctx.q.volScale);
    this.vol = new WebGLRenderTarget(n, n, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
    this.pass = new FullPass(FRAG, {
      tEnv: { value: this.atlas.texture }, uCam: { value: new Vector3() }, uRot: { value: new Matrix3() }, uInv: { value: new Matrix3() }, uTan: { value: new Vector2() }, uDisk: { value: new Vector2(3, 12) }, uT: { value: 5000 }, uGain: { value: 1 }, uTime: { value: 0 }, uJet: { value: 0 }, uFade: { value: 1 }, uEnv: { value: 1 }, uTile: { value: 0.5 / this.size }, uAcc: { value: 0.09 },
    }, { blend: 'premul', defines: { STEPS: ctx.q.tier === 'alta' ? 190 : ctx.q.tier === 'media' ? 130 : 96 } });
    this.pass.mat.uniforms.uAcc.value = ctx.q.tier === 'alta' ? 0.075 : ctx.q.tier === 'media' ? 0.105 : 0.14;
    const e = this.cap.projectionMatrix.elements;
    e[10] = -1;
    e[14] = -2e-3;
    this.cap.projectionMatrixInverse.copy(this.cap.projectionMatrix).invert();
  }

  /** Se llama cuando ya están las galaxias y los sistemas estelares. */
  build() {
    for (const d of HOLES) {
      const rs = d.mass * RS_SUN;
      const n = new Vector3(...d.incl).normalize();
      let obj: Obj;
      let sys: Vector3;
      if (d.star) {
        const o = HOLE_ORBIT[d.id];
        const pos = radec(d.star.at![0], d.star.at![1]).multiplyScalar(d.star.at![2] * PC);
        const s = this.systems.addHost({ ...d.star, prio: d.prio - 24, related: [d.id], companion: { id: d.id, name: d.name, kind: 'agujero negro', T: 0, R: 0, M: d.mass, a: o.a, e: o.e, P: o.P, tagline: d.tagline, body: d.body } }, pos);
        obj = s.stars[1].obj;
        sys = pos;
        n.copy(s.normal);
        s.root.view = Math.max(5.2, (o.a * AU * 3.4) / s.root.radius);
      } else {
        sys = d.host ? this.cosmos.byId(d.host)!.sys : radec(d.at![0], d.at![1]).multiplyScalar(d.at![2] * PC);
        obj = { id: d.id, name: d.name, kind: 'agujero negro', sys, loc: new Vector3(), radius: rs, view: 24, near: 1.7, up: n, color: '#ffb469', arrive: { elev: 8 }, info: () => ({ tagline: '', body: [], facts: [] }) };
      }
      obj.near = 1.7;
      obj.view = d.disk[3] > 0 ? 25 : 16;
      obj.color = '#ffb469';
      obj.arrive = { elev: 7.5 };
      obj.alias = d.alias;
      obj.up = n;
      obj.label = { prio: d.prio, max: d.max * PC, min: d.min };
      const D = sys.length();
      obj.info = () => ({
        tagline: d.tagline, body: d.body,
        facts: [[L('Masa', 'Mass'), d.mass > 1e4 ? L(`${big(d.mass)} de soles`, `${big(d.mass)} Suns`) : L(`${num(d.mass, 3)} soles`, `${num(d.mass, 3)} Suns`)], [L('Radio del horizonte', 'Horizon radius'), dist(rs)], [L('Distancia', 'Distance'), dist(D)], ...(D < 1e21 ? ([[L('La luz que vemos salió hace', 'The light we see left'), lightTime(D)]] as Fact[]) : []), [L('Vuelta más rápida posible para la materia', 'Fastest possible orbit for matter'), lightTime((2 * Math.PI * 3 * rs) / 0.5)], ...(d.facts ?? [])],
        related: d.related,
        note: L('La imagen se calcula siguiendo cada rayo de luz por el espacio curvo de un agujero negro sin rotación. El arco sobre la sombra es la parte trasera del disco, y un lado brilla más porque el gas viene hacia ti.', 'The image is computed by following every ray of light through the curved space of a non-rotating black hole. The arc above the shadow is the far side of the disk, and one side is brighter because its gas is moving toward you.'),
      });
      const x = new Vector3(1, 0, 0).projectOnPlane(n).normalize();
      const z = new Vector3().crossVectors(x, n);
      // Filas = ejes locales: mundo → marco del disco.
      const frame = new Matrix3().set(x.x, x.y, x.z, n.x, n.y, n.z, z.x, z.y, z.z);
      this.holes.push({ d, obj, rs, frame, px: 0 });
    }
  }
  objs() {
    return this.holes.map((h) => h.obj);
  }
  byId(id: string) {
    return this.holes.find((h) => h.obj.id === id)?.obj;
  }

  update() {
    const { rig, px, dpr } = this.ctx;
    this.active = null;
    this.goal = 0;
    for (const h of this.holes) {
      rig.relObj(h.obj, v1);
      const d = v1.length();
      h.px = ((2.6 * h.rs) / d) * px;
      const f = logSmooth(0.9 * dpr, 5 * dpr, h.px);
      if (f > this.goal) (this.goal = f), (this.active = h);
    }
  }

  /** `scene(cam, target, vol)` dibuja el cielo de fondo con la cámara dada. */
  render(post: Post, scene: Backdrop) {
    const h = this.active;
    const { rig, renderer, clock, warm, dpr } = this.ctx;
    if (!h || this.goal < 0.004 || !warm.need(this.pass)) return;
    rig.relObj(h.obj, v1);
    rig.abs(v2);
    let c = this.captured;
    if (c?.h !== h) c = this.captured = { h, pos: v2.clone(), t: clock.real, loc: h.obj.loc.clone(), next: 0, whole: false, models: this.cosmos.models };
    else if (c.next === 6) {
      // El fondo se rehace si la cámara o la compañera se mueven lo bastante, o si ha aparecido una galaxia.
      const moved = v2.distanceTo(c.pos);
      const orbit = h.obj.loc.lengthSq() ? h.obj.loc.angleTo(c.loc) : 0;
      const scale = h.obj.loc.lengthSq() ? h.obj.loc.length() * 0.02 : Math.max(h.rs * 2000, 1e9);
      const age = clock.real - c.t;
      if (age > 0.4 && (moved > scale || orbit > 0.03 || age > 20 || c.models !== this.cosmos.models)) c.pos.copy(v2), c.loc.copy(h.obj.loc), (c.t = clock.real), (c.next = 0), (c.models = this.cosmos.models);
    }
    // Una cara por cuadro: las seis juntas detendrían la imagen. Solo van de una vez si el agujero ya está encima.
    const now = !c.whole && h.px > 12 * dpr ? 6 : 1;
    for (let i = 0; i < now && c.next < 6 && (!c.whole || clock.real >= c.t + c.next * 0.066); i++) this.capture(scene, c.next++);
    if (c.next === 6) c.whole = true;
    if (!c.whole) return;
    const u = this.pass.mat.uniforms;
    u.uCam.value.copy(v1).multiplyScalar(-1 / h.rs).applyMatrix3(h.frame);
    u.uInv.value.copy(h.frame);
    u.uRot.value.setFromMatrix4(rig.cam.matrixWorld);
    const t = Math.tan((rig.cam.fov * Math.PI) / 360);
    u.uTan.value.set(t * rig.cam.aspect, t);
    u.uDisk.value.set(h.d.disk[0], h.d.disk[1]);
    u.uT.value = h.d.disk[2];
    u.uGain.value = h.d.disk[3];
    u.uJet.value = h.d.jet ?? 0;
    u.uTime.value = clock.real;
    u.uFade.value = this.goal;
    this.pass.render(renderer, post.hdr);
  }

  /** Dibuja una cara del cielo que rodea al agujero. */
  private capture(scene: Backdrop, i: number) {
    const { renderer } = this.ctx;
    const n = this.size;
    const a = this.atlas;
    const sx = VIEW_SHIFT.value.x;
    const sy = VIEW_SHIFT.value.y;
    VIEW_SHIFT.value.set(0, 0);
    a.viewport.set((i % 3) * n, Math.floor(i / 3) * n, n, n);
    a.scissor.copy(a.viewport);
    a.scissorTest = true;
    renderer.setRenderTarget(a);
    renderer.setClearColor(0x000000, 1);
    renderer.clear(true, true, false);
    this.cap.quaternion.copy(FACES[i]);
    this.cap.updateMatrixWorld(true);
    scene(this.cap, a, this.vol);
    a.scissorTest = false;
    a.viewport.set(0, 0, n * 3, n * 2);
    VIEW_SHIFT.value.set(sx, sy);
    renderer.setRenderTarget(null);
  }
}
type Backdrop = (cam: PerspectiveCamera, target: WebGLRenderTarget, vol: WebGLRenderTarget) => void;
const v1 = new Vector3();
const v2 = new Vector3();
/** Orientaciones de las caras: +X, −X, +Y, −Y, +Z, −Z, con el mismo convenio que env(). */
const face = (r: [number, number, number], u: [number, number, number], f: [number, number, number]) => {
  const q = new Quaternion();
  const m = new PerspectiveCamera().matrix;
  m.set(r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, 0, 0, 0, 1);
  return q.setFromRotationMatrix(m);
};
const FACES = [
  face([0, 0, 1], [0, 1, 0], [1, 0, 0]), face([0, 0, -1], [0, 1, 0], [-1, 0, 0]),
  face([1, 0, 0], [0, 0, 1], [0, 1, 0]), face([1, 0, 0], [0, 0, -1], [0, -1, 0]),
  face([-1, 0, 0], [0, 1, 0], [0, 0, 1]), face([1, 0, 0], [0, 1, 0], [0, 0, -1]),
];
