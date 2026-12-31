import { AdditiveBlending, Group, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector2, Vector3 } from 'three';
import { BLACKBODY, LOGDEPTH_FRAG, LOGDEPTH_VERT, NOISE, STARTONE } from '../core/glsl';
import { PC, clamp, smooth } from '../core/units';

const sphere = new SphereGeometry(1, 192, 96);
const quad = new PlaneGeometry(2, 2);

const STAR_FRAG = /* glsl */ `
${LOGDEPTH_FRAG}
${NOISE}
${STARTONE}
uniform vec3 uCam; uniform float uT,uTime,uGranule,uSpots,uGain,uDetail,uSeed; varying vec3 vP;
void main(){
  LOGDEPTH
  vec3 N=normalize(vP), V=normalize(uCam-vP); float mu=max(dot(N,V),0.);
  vec3 p=N; float t=uTime*.012;
  // Convección: celdas grandes que se deforman, más gránulos finos al acercarse.
  vec3 w=p+.09*vec3(fbm3(p*5.+t+uSeed),fbm3(p*5.-t+7.),fbm3(p*5.+t*1.3+13.));
  float big=gfbm(w*uGranule*.55+vec3(0.,t*2.,uSeed));
  float mid=ridged(FR*w*uGranule*1.25+vec3(t*3.,uSeed,0.));
  float g=.50*big+.46*mid;
  if(uDetail>.01){ vec2 c=worley(p*uGranule*11.+vec3(0.,t*6.,0.)); g=mix(g,g*.72+.28*smoothstep(.02,.34,c.y),uDetail*.85); }
  float I=.46+1.02*g;
  // Manchas en las latitudes activas: umbra, penumbra y fáculas alrededor.
  float lat=abs(p.y), belt=smoothstep(.07,.16,lat)*(1.-smoothstep(.46,.62,lat));
  vec3 sp=(p+.012*(vec3(fbm3(p*34.),fbm3(p*34.+5.),fbm3(p*34.+9.))-.45))*8.+uSeed*2.7, si=floor(sp);
  float um=0., pen=0., fac=0.;
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec3 c=si+vec3(x,y,z), o=hash33(c); if(o.x+o.y*.35>.36) continue;
    float R=.07+.30*o.z*o.z, d=length(c+.5+(hash33(c+7.)-.5)*.8-sp);
    pen=max(pen,1.-smoothstep(R*.86,R,d)); um=max(um,1.-smoothstep(R*.40,R*.50,d)); fac=max(fac,1.-smoothstep(R,R*2.8,d));
  }
  float on=belt*uSpots; um*=on; pen*=on; fac*=on*(1.-pen);
  I*=1.-.34*pen; I*=1.-.62*um; I+=fac*.22*(.35+.65*(1.-mu))*mid;
  // Oscurecimiento del limbo, más intenso en azul.
  vec3 u=mix(vec3(.38,.56,.74),vec3(.22,.26,.30),smoothstep(5000.,14000.,uT));
  vec3 limb=1.-u*(1.-mu)-.08*(1.-mu)*(1.-mu);
  vec3 tone=starTone(uT);
  // Las zonas brillantes tiran a blanco; las frías, al tono saturado de la estrella.
  vec3 col=mix(tone*tone,mix(tone,vec3(1.),.13),smoothstep(.62,1.32,I))*I*I*limb;
  gl_FragColor=vec4(col*uGain,1.);
}`;

const GLARE_VERT = /* glsl */ `
${LOGDEPTH_VERT}
uniform vec3 uCenter; uniform vec2 uRes; uniform float uHalf,uPush; varying vec2 vQ;
void main(){
  vQ=position.xy*uHalf;
  vec4 v=viewMatrix*vec4(uCenter,1.); v.xyz*=1.-uPush;
  gl_Position=projectionMatrix*v;
  gl_Position.xy+=vQ/uRes*2.*gl_Position.w;
  LOGDEPTH
  // Los cuatro vértices comparten profundidad: con w=1 la interpolación no pierde precisión a miles de ua.
  if(gl_Position.w>0.) gl_Position/=gl_Position.w;
}`;
const GLARE_FRAG = /* glsl */ `
${LOGDEPTH_FRAG}
${NOISE}
${BLACKBODY}
${STARTONE}
uniform float uT,uR,uSize,uI,uHalf,uTime,uCorona,uSeed; varying vec2 vQ;
void main(){
  LOGDEPTH
  float r=length(vQ), R=max(uR,.001); vec2 d=vQ/max(r,.001);
  vec3 base=blackbody(uT), warm=starTone(uT);
  float edge=1.-smoothstep(.72,1.,r/uHalf);
  vec3 c=vec3(0.);
  // Punto brillante cuando el disco no se resuelve.
  float core=exp(-r*r/(uSize*uSize*.16)), halo=.09/(1.+pow(r/(uSize*.8),2.4));
  c+=base*(core*1.4+halo)*uI;
  // Corona con rayos cuando sí se resuelve.
  if(uCorona>.01){
    float e=max(r/R-1.,0.), a=.5+.5*fbm3(vec3(d*2.6,uTime*.03+uSeed)), b=fbm(vec3(d*6.5+uSeed,e*.5-uTime*.05));
    float k=.95*exp(-e*7.)+.30*exp(-e*2.3)*(.5+1.*b)+.014*exp(-e*.7)*(.45+a);
    c+=mix(warm*warm,warm,exp(-e*2.6))*k*uCorona*smoothstep(.90,1.02,r/R);
  }
  gl_FragColor=vec4(c*edge,0.);
}`;

export interface StarLook { T: number; radius: number; lum: number; seed?: number; spots?: number }

/** Estrella resuelta: fotosfera, corona y destello. Sirve para el Sol y para cualquier otra. */
export class StarView {
  readonly group = new Group();
  readonly mesh: Mesh;
  readonly glare: Mesh;
  readonly u;
  readonly g;
  constructor(public look: StarLook) {
    const seed = look.seed ?? 0;
    // Gigantes: pocas celdas de convección enormes. Enanas: miles de gránulos.
    const gran = clamp(9 / Math.pow(Math.max(look.radius / 695700, 0.05), 0.42), 1.6, 12);
    this.u = {
      uCam: { value: new Vector3() }, uT: { value: look.T }, uTime: { value: 0 }, uGranule: { value: gran }, uSpots: { value: look.spots ?? smooth(9000, 6500, look.T) },
      uGain: { value: 1.5 }, uDetail: { value: 0 }, uSeed: { value: seed },
    };
    this.mesh = new Mesh(sphere, new ShaderMaterial({
      vertexShader: `${LOGDEPTH_VERT} varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); LOGDEPTH }`,
      fragmentShader: STAR_FRAG, uniforms: this.u,
    }));
    this.g = {
      uCenter: { value: new Vector3() }, uRes: { value: new Vector2(1, 1) }, uHalf: { value: 10 }, uPush: { value: 0 }, uT: this.u.uT, uR: { value: 0 }, uSize: { value: 6 }, uI: { value: 1 },
      uTime: this.u.uTime, uCorona: { value: 0 }, uSeed: this.u.uSeed,
    };
    this.glare = new Mesh(quad, new ShaderMaterial({ vertexShader: GLARE_VERT, fragmentShader: GLARE_FRAG, uniforms: this.g, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true }));
    this.glare.renderOrder = 8;
    this.mesh.frustumCulled = this.glare.frustumCulled = false;
    this.group.add(this.mesh, this.glare);
  }
  setTemperature(T: number) {
    this.u.uT.value = T;
  }
  /** drawn: radio dibujado (km); pxR: su radio en píxeles; dim: atenuación del destello. */
  update(rel: Vector3, drawn: number, pxR: number, time: number, w: number, h: number, dim = 1) {
    this.mesh.position.copy(rel);
    this.mesh.scale.setScalar(drawn);
    this.mesh.visible = pxR > 0.4;
    this.u.uCam.value.copy(rel).multiplyScalar(-1 / drawn);
    this.u.uTime.value = time;
    this.u.uDetail.value = smooth(260, 900, pxR);
    this.u.uGain.value = 1.15 + 1.3 * (1 - smooth(8, 90, pxR));
    const d = rel.length();
    const m = 4.83 - 2.5 * Math.log10(Math.max(this.look.lum, 1e-9)) + 5 * Math.log10(Math.max(d / PC, 1e-12) / 10);
    const size = clamp(2.2 + 2.1 * Math.pow(10, -0.05 * clamp(m, -40, 9)), 2, 34);
    const resolved = smooth(2, 9, pxR);
    const g = this.g;
    g.uCenter.value.copy(rel);
    g.uRes.value.set(w, h);
    g.uR.value = pxR;
    g.uSize.value = size;
    g.uI.value = clamp(Math.pow(10, -0.14 * (m - 4)), 0.05, 7) * (1 - 0.94 * resolved) * dim;
    g.uCorona.value = resolved * dim * 0.9;
    g.uHalf.value = Math.min(Math.max(size * 9, pxR * 9), Math.max(w, h) * 1.6);
    // Se adelanta para que el propio disco no tape el destello.
    g.uPush.value = Math.min(0.5, (drawn / d) * 1.02);
    this.glare.visible = g.uI.value > 0.001 || g.uCorona.value > 0.001;
  }
  dispose() {
    (this.mesh.material as ShaderMaterial).dispose();
    (this.glare.material as ShaderMaterial).dispose();
  }
}
