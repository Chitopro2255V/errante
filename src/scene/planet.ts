import {
  AddEquation, Color, CustomBlending, DataTexture, DoubleSide, FrontSide, Group, Mesh, OneFactor, OneMinusSrcAlphaFactor, Quaternion, RingGeometry, ShaderMaterial, SphereGeometry, Vector3, Vector4, type Texture,
} from 'three';
import { CHAPMAN, LOGDEPTH_FRAG, LOGDEPTH_VERT, NOISE } from '../core/glsl';
import type { Textures, TexKind } from '../core/textures';
import type { Atmo, BodyData } from '../data/solar';

const sphereHi = new SphereGeometry(1, 320, 160);
const sphereLo = new SphereGeometry(1, 64, 32);
const shellGeo = new SphereGeometry(1, 128, 64);
const px1 = (r: number, g: number, b: number, a = 255) => {
  const t = new DataTexture(new Uint8Array([r, g, b, a]), 1, 1);
  t.needsUpdate = true;
  return t;
};
export const BLACK = px1(0, 0, 0);
const GRAY = px1(120, 120, 120);
const FLATN = px1(128, 128, 255);

export const PLANET_VERT = /* glsl */ `
${LOGDEPTH_VERT}
uniform float uFlat; uniform vec3 uShape;
varying vec3 vP; varying vec2 vUv;
void main(){
  vUv=uv; vP=position*vec3(1.,1.-uFlat,1.)*uShape;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);
  LOGDEPTH
}`;

const ATMO_PARS = /* glsl */ `
uniform vec3 uRay,uMieC,uAbs; uniform float uMie,uHr,uHm,uTop,uG,uAtmGain;
${CHAPMAN}
vec3 sunDepth(float h,float mu){
  float r=chapman(1./uHr,h/uHr,mu)*uHr, m=chapman(1./uHm,h/uHm,mu)*uHm;
  return (uRay+uAbs)*r+uMieC*uMie*1.1*m;
}`;

const PLANET_FRAG = /* glsl */ `
${LOGDEPTH_FRAG}
${NOISE}
uniform sampler2D tMap,tNormal,tNight,tClouds,tWater,tHeight,tRing;
uniform vec3 uCam,uSun,uTint,uShape; uniform float uFlat,uGain,uRelief,uSunR,uDetail,uTime,uHasNormal,uCloudShift,uExo,uNightGlow;
uniform vec3 uHot; uniform vec2 uRing; uniform float uRingOn; uniform vec4 uOcc[4]; uniform float uEcl;
varying vec3 vP; varying vec2 vUv;
#ifdef ATMO
${ATMO_PARS}
#endif

// Fracción visible del disco solar tras otro cuerpo: umbra y penumbra reales.
float eclipse(vec3 p){
  float s=1.;
  for(int i=0;i<4;i++){
    if(uOcc[i].w<=0.) continue;
    vec3 o=uOcc[i].xyz-p; float d=length(o); o/=d;
    float c=dot(o,uSun); if(c<0.) continue;
    float a=uOcc[i].w/d, th=length(cross(o,uSun));
    float f=clamp((a+uSunR-th)/(2.*min(a,uSunR)),0.,1.); f=f*f*(3.-2.*f);
    s*=1.-f*min(1.,(a*a)/(uSunR*uSunR));
  }
  return s;
}
float ringShadow(vec3 p){
  float sy=abs(uSun.y)<1e-4?1e-4:uSun.y, t=-p.y/sy;
  float r=(length((p+uSun*t).xz)-uRing.x)/(uRing.y-uRing.x), lod=log2(max(fwidth(r)*2048.*1.6,1e-4));
  if(uRingOn<.5||t<=0.||r<0.||r>1.) return 1.;
  return 1.-.86*textureLod(tRing,vec2(r,.5),clamp(max(lod,2.),0.,8.)).a;
}
// Muy de cerca cada punto del mapa ocupa muchos píxeles: filtro bicúbico, para que no se vean cuadros.
vec4 cub(float v){ vec4 n=vec4(1.,2.,3.,4.)-v, s=n*n*n; float x=s.x, y=s.y-4.*s.x, z=s.z-4.*s.y+6.*s.x; return vec4(x,y,z,6.-x-y-z)/6.; }
float texels(sampler2D t,vec2 dx,vec2 dy){ vec2 z=vec2(textureSize(t,0)); return max(length(dx*z),length(dy*z)); }
vec4 big(sampler2D t,vec2 uv,vec2 dx,vec2 dy){
  float px=texels(t,dx,dy); if(px>.7) return textureGrad(t,uv,dx,dy);
  vec2 z=vec2(textureSize(t,0)), p=uv*z-.5, f=fract(p); p-=f; vec4 X=cub(f.x), Y=cub(f.y), s=vec4(X.xz+X.yw,Y.xz+Y.yw);
  vec4 o=(p.xxyy+vec2(-.5,1.5).xyxy+vec4(X.yw,Y.yw)/s)/z.xxyy; float sx=s.x/(s.x+s.y), sy=s.z/(s.z+s.w);
  vec4 b=mix(mix(textureLod(t,o.yw,0.),textureLod(t,o.xw,0.),sx),mix(textureLod(t,o.yz,0.),textureLod(t,o.xz,0.),sx),sy);
  return px>.35?mix(b,textureGrad(t,uv,dx,dy),smoothstep(.35,.7,px)):b;
}
#if CRATERS > 0
// Cráteres menores que la resolución del mapa: uno por celda, con cuenco, borde levantado y la pendiente exacta para la luz.
vec3 pits(vec3 p,float k,float px){
  vec3 q=p*k, c=floor(q), h=hash33(c+.5); float R=mix(.13,.48,h.x*h.x); vec3 d=q-c-(vec3(R)+(1.-2.*R)*hash33(c+17.)); float l=length(d), x=l/R;
  if(x>=1.||h.y>.78) return vec3(0.);
  float g=x<.62?4.2*x:mix(2.6,-1.5,smoothstep(.62,.80,x))*(1.-smoothstep(.80,1.,x));
  return d/max(l,1e-4)*g*mix(.35,1.,h.z)*(1.-smoothstep(.12,.45,px*k));
}
vec3 ground(vec3 p,vec3 E,vec3 U,float px){
  vec3 g=pits(p,250.,px)+pits(FR*p,610.,px)*.9+pits(FR*FR*p,1450.,px)*.8+pits(FR*FR*FR*p,3400.,px)*.7;
  const float e=.00022; float a=fbm(p*330.), b=fbm((p+E*e)*330.), c=fbm((p+U*e)*330.);
  return g*float(CRATERS)*.1+(E*(b-a)+U*(c-a))*4.5;
}
#endif
vec2 llUv(vec3 d){ return vec2(atan(-d.z,d.x)*.15915494+.5, asin(clamp(d.y,-1.,1.))*.31830989+.5); }

void main(){
  LOGDEPTH
  float k=(1.-uFlat); 
  vec3 Ng=normalize(vP/(vec3(1.,k*k,1.)*uShape*uShape)), V=normalize(uCam-vP), S=uSun;
  vec3 E=normalize(cross(vec3(0.,1.,0.),Ng)+vec3(1e-6,0.,0.)), Nn=cross(Ng,E);
  vec2 dx=dFdx(vUv), dy=dFdy(vUv);
  float mu0g=dot(Ng,S), muV=max(dot(Ng,V),0.);
  float shade=ringShadow(vP)*(uEcl>.5?eclipse(vP):1.);
  vec3 col;
  // Cuánto se ha agotado la resolución del mapa: a partir de ahí, el detalle lo pone un ruido fractal que además rompe los contornos.
  float mag=clamp(-log2(max(texels(tMap,dx,dy),1e-4)*1.4)/3.,0.,1.); vec2 uv=vUv;
  if(mag>0.) uv+=(vec2(fbm(vP*230.),fbm(vP*230.+7.3))-.47)*vec2(1./2048.,1./1024.)*WARP*mag;

#ifdef EARTH
  vec3 day=big(tMap,uv,dx,dy).rgb;
  float water=big(tWater,uv,dx,dy).r;
  if(mag>0.){ water=mix(water,smoothstep(.3,.7,water),mag); day*=1.+((fbm(vP*700.)-.47)*.75+(fbm3(vP*4200.)-.44)*.4)*mag*(1.-water*.8); }
  // Relieve a partir del modelo de elevación.
  vec2 e=vec2(1./4096.,1./2048.);
  float hx=big(tHeight,uv+vec2(e.x,0.),dx,dy).r-big(tHeight,uv-vec2(e.x,0.),dx,dy).r;
  float hy=big(tHeight,uv+vec2(0.,e.y),dx,dy).r-big(tHeight,uv-vec2(0.,e.y),dx,dy).r;
  vec3 N=normalize(Ng-(E*hx/max(.2,sqrt(1.-Ng.y*Ng.y))+Nn*hy)*uRelief*(1.-water));
  float mu0=dot(N,S);
  vec3 T=exp(-sunDepth(0.,mu0g));
  vec3 direct=T*shade*2.5;
  // Bosques con algo más de color; los desiertos, más claros y pálidos, como en las fotografías orbitales.
  float lum=dot(day,vec3(.2126,.7152,.0722));
  float dry=smoothstep(.10,.34,lum); vec3 land=max(mix(vec3(lum),day,mix(1.2,.74,dry)),0.)*mix(1.34,1.12,dry);
  vec3 deep=vec3(.0035,.0155,.052)+max(day-vec3(.0,.004,.02),0.)*.55;
  vec3 alb=mix(land,deep,water);
  vec3 sky=vec3(.16,.30,.62)*smoothstep(-.16,.5,mu0g)*.13;
  col=alb*(direct*max(mu0,0.)*.62+sky);
  // Reflejo especular del océano (GGX, viento moderado) más Fresnel del cielo.
  vec3 H=normalize(S+V); float nh=max(dot(Ng,H),0.), a=.085+.05*fbm3(vP*28.);
  float D=a*a/(3.14159*pow(nh*nh*(a*a-1.)+1.,2.)), F=.02+.98*pow(1.-max(dot(V,H),0.),5.);
  float vis=.25/(max(mu0g,.05)*max(muV,.08)+.08);
  col+=water*direct*D*F*vis*max(mu0g,0.)*.62;
  // Nubes con paralaje, sombra propia y sombra sobre el suelo.
  float hc=.0032; vec3 pc=normalize(vP+V*hc/max(muV,.16));
  vec2 cw=vec2(uCloudShift,0.); if(mag>0.) cw+=(vec2(fbm(pc*170.+3.),fbm(pc*170.+11.))-.47)*vec2(1./2048.,1./1024.)*4.5*mag;
  vec2 cuv=llUv(pc)+cw;
  float c=big(tClouds,cuv,dx,dy).r;
  float cs=big(tClouds,llUv(normalize(pc+S*.0042/max(mu0g,.18)))+cw,dx,dy).r;
  float csh=big(tClouds,llUv(normalize(vP+S*hc*1.25/max(mu0g,.16)))+cw,dx*1.5,dy*1.5).r;
  if(uDetail>.01){ float n=fbm(pc*210.)-.47+(mag>0.?(fbm(pc*1500.)-.47)*.6*mag:0.); c+=n*uDetail*smoothstep(.03,.4,c)*(1.-c)*1.25; }
  float cov=smoothstep(.055,.82,c); cov=pow(cov,.86);
  float shadow=smoothstep(.1,.85,csh);
  col*=1.-.72*shadow*smoothstep(-.02,.15,mu0g);
  float self=clamp(1.-(cs-c)*2.3,.36,1.22)*mix(.70,1.,smoothstep(.25,.95,c));
  vec3 cloudT=exp(-sunDepth(hc,mu0g)*.8);
  vec3 cc=cloudT*shade*1.95*(max(mu0g,0.)*.56+.05*smoothstep(-.08,.2,mu0g))*self+sky*1.6;
  col=mix(col,cc,cov*.97);
  // Luces de las ciudades.
  float night=1.-smoothstep(-.16,.03,mu0g);
  float l=texture2D(tNight,vUv).r; l=pow(l,1.35);
  vec3 city=mix(vec3(1.,.56,.24),vec3(1.,.84,.62),smoothstep(.25,.95,l))*l*1.05;
  col+=city*night*(1.-cov*.86)*uNightGlow;
  col+=vec3(.0009,.0015,.0034)*night;
#else
  vec3 map=big(tMap,uv,dx,dy).rgb;
  vec3 N=Ng;
  if(uHasNormal>.5){ vec3 n=big(tNormal,uv,dx,dy).xyz*2.-1.; N=normalize(E*n.x*uRelief+Nn*n.y*uRelief+Ng*n.z); }
  else if(uRelief>0.){
    // Sin modelo de elevación: relieve aproximado a partir del brillo del mapa.
    vec2 e=max(fwidth(vUv)*.75,vec2(1./2048.)); e=min(e,vec2(.004));
    float hx=dot(big(tMap,uv+vec2(e.x,0.),dx,dy).rgb-big(tMap,uv-vec2(e.x,0.),dx,dy).rgb,vec3(.333));
    float hy=dot(big(tMap,uv+vec2(0.,e.y),dx,dy).rgb-big(tMap,uv-vec2(0.,e.y),dx,dy).rgb,vec3(.333));
    N=normalize(Ng-(E*hx+Nn*hy)*uRelief);
  }
  #if CRATERS > 0
    if(mag>0.){ vec3 g=ground(vP,E,Nn,length(fwidth(vP))); N=normalize(N-(g-Ng*dot(g,Ng))*.55*mag); }
  #endif
  float mu0=dot(N,S);
  #ifdef GAS
    // Las bandas se leen mejor con más contraste que el del mosaico original.
    float ml=dot(map,vec3(.3,.55,.15)); map=max(mix(vec3(ml),map,1.35),0.); map*=mix(.52,1.18,smoothstep(.12,.82,ml));
  #endif
  vec3 alb=map*uTint*uGain;
  #ifdef GAS
    // Turbulencia fina en las bandas, solo de cerca.
    if(uDetail>.01){
      vec3 q=vP*vec3(9.,46.,9.); q.xz+=vec2(fbm3(vP*7.+uTime*.004),fbm3(vP*7.+9.));
      alb*=1.+(fbm(q*2.4)-.47)*.20*uDetail;
    }
    float lit=smoothstep(-.03,.10,mu0g)*pow(max(mu0g,0.)+.02,.82);
    vec3 limb=mix(vec3(.50,.42,.36),vec3(1.),pow(muV,.42));
    col=alb*lit*limb*shade*1.62;
    col+=alb*vec3(.30,.38,.6)*.0035;
    float rim=pow(1.-muV,4.)*smoothstep(-.12,.35,mu0g);
    col+=alb*rim*.12*shade;
  #else
    // Regolito: mezcla de Lambert y Lommel-Seeliger, que evita el oscurecimiento hacia el borde.
    float ls=max(mu0,0.)/(max(mu0,0.)+muV+.05)*2.;
    float lit=mix(max(mu0,0.),ls*.62,.42)*smoothstep(-.02,.02,mu0g);
    if(uDetail>.01){ float n=fbm(vP*140.)-.47; alb*=1.+n*.35*uDetail; lit*=1.+(fbm(vP*420.)-.47)*.35*uDetail; if(mag>0.) lit*=1.+(fbm(vP*2600.)-.47)*.5*mag; }
    vec3 T=vec3(1.);
    #ifdef ATMO
      T=exp(-sunDepth(0.,mu0g)*.7);
      col=alb*(T*lit*shade*1.75+uMieC*.05*smoothstep(-.12,.35,mu0g));
    #else
      col=alb*lit*shade*1.75;
    #endif
    col+=alb*vec3(.5,.62,1.)*.0045;
  #endif
  // Exoplanetas muy calientes: el lado nocturno brilla por sí mismo.
  if(uExo>.0) col+=uHot*uExo*(.35+.65*fbm(vP*6.+uTime*.01))*(1.2-smoothstep(-.3,.5,mu0g));
#endif
  gl_FragColor=vec4(max(col,0.),1.);
}`;

const ATMO_FRAG = /* glsl */ `
${LOGDEPTH_FRAG}
${ATMO_PARS}
uniform vec3 uCam,uSun; uniform float uFlat; varying vec3 vP;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){
  LOGDEPTH
  // Se trabaja en el espacio en que el planeta es una esfera de radio 1.
  vec3 sq=vec3(1.,1./(1.-uFlat),1.);
  vec3 P=vP*sq, C=uCam*sq, rd=normalize(P-C), S=normalize(uSun*sq);
  float b=dot(P,rd), Rt=1.+uTop, d=b*b-dot(P,P)+Rt*Rt; gl_FragColor=vec4(0.); if(d<0.) return;
  float sd=sqrt(d), t0=-b-sd, t1=-b+sd;
  t0=max(t0,-length(P-C));
  float g=b*b-dot(P,P)+1.; bool ground=false;
  if(g>0.){ float tg=-b-sqrt(g); if(tg>t0){ t1=min(t1,tg); ground=true; } }
  if(t1<=t0) return;
  const int N=16; float dt=(t1-t0)/float(N), j=ign(gl_FragCoord.xy);
  vec3 tau=vec3(0.), sr=vec3(0.), sm=vec3(0.);
  for(int i=0;i<N;i++){
    vec3 p=P+rd*(t0+dt*(float(i)+.25+.5*j)); float r=length(p), h=max(r-1.,0.), mu=dot(p,S)/r;
    float dr=exp(-h/uHr)*dt, dm=exp(-h/uHm)*dt;
    vec3 dtau=(uRay+uAbs)*dr+uMieC*uMie*1.1*dm;
    float x0=r*sqrt(max(0.,1.-mu*mu));
    float lit=mu>=0.?1.:smoothstep(1.-.0025,1.+.004,x0);
    vec3 a=exp(-tau-dtau*.5-sunDepth(h,mu))*lit;
    sr+=a*dr; sm+=a*dm; tau+=dtau;
  }
  float m=dot(rd,S), pr=.0596831*(1.+m*m);
  float pm=.1193662*(1.-uG*uG)*(1.+m*m)/((2.+uG*uG)*pow(1.+uG*uG-2.*uG*m,1.5));
  vec3 L=(sr*uRay*pr+sm*uMie*uMieC*pm)*4.7*uAtmGain;
  float tr=dot(exp(-tau),vec3(.3333));
  gl_FragColor=vec4(L,(1.-tr)*(ground?.55:.9));
}`;

const RING_FRAG = /* glsl */ `
${LOGDEPTH_FRAG}
${NOISE}
uniform sampler2D tRing; uniform vec3 uCam,uSun; uniform vec2 uRing; uniform float uGain,uFlat,uDetail; varying vec3 vP;
void main(){
  LOGDEPTH
  float r=length(vP.xz), x=(r-uRing.x)/(uRing.y-uRing.x), lod=log2(max(fwidth(x)*2048.*1.4,1e-4));
  if(x<0.||x>1.) discard;
  vec4 t=textureLod(tRing,vec2(x,.5),clamp(lod,0.,9.)); if(t.a<.003) discard;
  vec3 V=normalize(uCam-vP), S=uSun;
  // Sombra del planeta sobre los anillos, con penumbra.
  vec3 sq=vec3(1.,1./(1.-uFlat),1.), p=vP*sq, s=normalize(S*sq); float b=dot(p,s), q=length(p-b*s);
  float sh=b<0.?smoothstep(.985,1.012,q):1.;
  float same=step(0.,V.y*S.y), a=t.a;
  if(uDetail>.01){ float n=fbm3(vec3(x*900.,0.,0.)); a*=1.+(n-.45)*.5*uDetail; }
  // Cara iluminada: retrodispersión. Cara opuesta: luz transmitida por las zonas tenues.
  float c=dot(V,S), back=.62+.38*pow(max(c,0.),3.);
  float slant=clamp(abs(S.y)*2.+.62,0.,1.);
  float lit=mix(.22*(1.-a)+.10+.55*pow(max(-c,0.),6.)*(1.-a*.7), back, same)*slant;
  float op=1.-pow(1.-min(a,.995),1./max(abs(V.y),.16)*.35+.75);
  vec3 col=pow(t.rgb,vec3(1.55))*vec3(1.12,.95,.735)*3.5*uGain*lit*sh+t.rgb*.0025;
  gl_FragColor=vec4(col*op,op);
}`;

const vec4s = () => [0, 1, 2, 3].map(() => new Vector4());

export function atmoUniforms(a?: Atmo) {
  return {
    uRay: { value: new Vector3(...(a?.ray ?? [0, 0, 0])).multiplyScalar(a ? 1 / (a.hr / (8.5 / 6371)) : 1).multiplyScalar(6.371) },
    uMie: { value: a ? a.mie * 1.0 : 0 },
    uMieC: { value: new Vector3(...(a?.mieColor ?? [1, 1, 1])) },
    uAbs: { value: new Vector3(...(a?.absorb ?? [0, 0, 0])).multiplyScalar(a ? 1 / (a.hr / (8.5 / 6371)) : 1).multiplyScalar(6.371) },
    uHr: { value: a?.hr ?? 0.01 },
    uHm: { value: a?.hm ?? 0.01 },
    uTop: { value: a?.top ?? 0.02 },
    uG: { value: a?.g ?? 0.76 },
    uAtmGain: { value: a?.gain ?? 1 },
  };
}

export interface PlanetLook {
  tex: string;
  max: 0 | 2 | 4 | 8;
  style: BodyData['style'];
  flat?: number;
  shape?: [number, number, number];
  normal?: string;
  relief?: number;
  gain?: number;
  atmo?: Atmo;
  rings?: { tex: string; inner: number; outer: number; gain: number };
  tint?: [number, number, number];
}

/** Malla de un planeta o luna con sombreado físico aproximado, atmósfera y anillos. */
export class PlanetView {
  readonly group = new Group();
  readonly u;
  private hi: Mesh;
  private lo: Mesh;
  private shell?: Mesh;
  private ring?: Mesh;
  private level = -1;
  private want = -1;
  private q = new Quaternion();
  readonly occ = vec4s();

  constructor(
    readonly look: PlanetLook,
    private tex: Textures,
    private maxLevel: number,
  ) {
    const atmo = atmoUniforms(look.atmo);
    this.u = {
      tMap: { value: GRAY as Texture }, tNormal: { value: FLATN as Texture }, tNight: { value: BLACK as Texture }, tClouds: { value: BLACK as Texture },
      tWater: { value: BLACK as Texture }, tHeight: { value: BLACK as Texture }, tRing: { value: BLACK as Texture },
      uCam: { value: new Vector3(0, 0, 5) }, uSun: { value: new Vector3(1, 0, 0) }, uTint: { value: new Color(...(look.tint ?? [1, 1, 1])) },
      uShape: { value: new Vector3(...(look.shape ?? [1, 1, 1])) }, uFlat: { value: look.flat ?? 0 }, uGain: { value: look.gain ?? 1 }, uRelief: { value: 0 },
      uSunR: { value: 0.00465 }, uDetail: { value: 0 }, uTime: { value: 0 }, uHasNormal: { value: 0 }, uCloudShift: { value: 0 }, uExo: { value: 0 },
      uHot: { value: new Vector3(1, 0.25, 0.05) }, uNightGlow: { value: 1 }, uRing: { value: new Vector3(0, 1, 0) as unknown as { x: number; y: number } }, uRingOn: { value: 0 }, uOcc: { value: this.occ }, uEcl: { value: 0 },
      ...atmo,
    };
    const defines: Record<string, unknown> = { WARP: look.style === 'earth' ? '2.2' : '1.2' };
    if (look.style === 'earth') defines.EARTH = 1;
    if (look.style === 'gas' || look.style === 'cloud') defines.GAS = 1;
    // Densidad de cráteres pequeños (0…10): menos con atmósfera y casi ninguno en las superficies jóvenes de hielo o lava.
    defines.CRATERS = look.style === 'earth' || defines.GAS ? 0 : ['io', 'europa', 'titan', 'triton', 'enceladus'].includes(look.tex) ? 1 : look.atmo ? 5 : 10;
    if (look.atmo) defines.ATMO = 1;
    const mat = new ShaderMaterial({ vertexShader: PLANET_VERT, fragmentShader: PLANET_FRAG, uniforms: this.u, defines, side: FrontSide });
    this.hi = new Mesh(sphereHi, mat);
    this.lo = new Mesh(sphereLo, mat);
    this.group.add(this.hi, this.lo);
    if (look.atmo) {
      const m = new ShaderMaterial({
        vertexShader: PLANET_VERT, fragmentShader: ATMO_FRAG, uniforms: { ...this.u, uShape: { value: new Vector3(1, 1, 1) } }, transparent: true, depthWrite: false,
        blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, premultipliedAlpha: true,
      });
      this.shell = new Mesh(shellGeo, m);
      this.shell.scale.setScalar(1);
      m.uniforms.uShape.value.setScalar((1 + look.atmo.top) * 1.0008);
      this.shell.renderOrder = 3;
      this.group.add(this.shell);
    }
    if (look.rings) {
      const { inner, outer, gain } = look.rings;
      const geo = new RingGeometry(inner, outer, 256, 1).rotateX(-Math.PI / 2);
      (this.u.uRing.value as unknown as Vector3).set(inner, outer, 0);
      this.u.uRingOn.value = 1;
      const ident = { uFlat: { value: 0 }, uShape: { value: new Vector3(1, 1, 1) } };
      const m = new ShaderMaterial({
        vertexShader: PLANET_VERT, fragmentShader: RING_FRAG.replace('uGain,uFlat,uDetail', 'uGain,uPFlat,uDetail').replace('1./(1.-uFlat)', '1./(1.-uPFlat)'),
        uniforms: { ...ident, tRing: this.u.tRing, uCam: this.u.uCam, uSun: this.u.uSun, uRing: this.u.uRing, uGain: { value: gain }, uPFlat: { value: look.flat ?? 0 }, uDetail: this.u.uDetail },
        side: DoubleSide, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, premultipliedAlpha: true,
      });
      this.ring = new Mesh(geo, m);
      this.ring.renderOrder = 2;
      this.group.add(this.ring);
      void tex.load(`${look.rings.tex}.png`, 'ring', true, 'low').then((t) => t && (this.u.tRing.value = t));
    }
    this.group.traverse((o) => (o.frustumCulled = false));
    this.group.visible = false;
  }

  private file(level: number) {
    return `${this.look.tex}-${level === 0 ? 's' : `${level}k`}.webp`;
  }
  /** Elige el nivel de detalle según el radio en píxeles. */
  private lod(px: number) {
    const cap = Math.min(this.maxLevel, this.look.max);
    const w = px > 520 && cap >= 8 ? 8 : px > 190 && cap >= 4 ? 4 : px > 34 && cap >= 2 ? 2 : 0;
    if (w !== this.want && (w > this.want || px < 20)) {
      this.want = w;
      void this.request(w);
    }
    const n = this.file(Math.max(0, this.level));
    if (this.level >= 0) {
      if (this.tex.peek(n)) return;
      // La caché la liberó: vuelve al nivel básico hasta recuperarla.
      this.level = 0;
      this.want = 0;
      this.u.tMap.value = this.tex.peek(this.file(0)) ?? GRAY;
    }
  }
  private async request(w: number, priority?: RequestPriority) {
    // Todo se pide a la vez: el mapa básico llega antes y sirve mientras tanto.
    const base = async () => {
      if (this.level >= 0) return;
      const t = await this.tex.load(this.file(0), 'color', true, priority);
      if (t && this.level < 0) (this.u.tMap.value = t), (this.level = 0);
    };
    const main = async () => {
      if (w <= 0) return;
      const t = await this.tex.load(this.file(w), 'color', false, priority);
      if (t && w >= this.level) (this.u.tMap.value = t), (this.level = w);
    };
    const extra: [keyof typeof this.u, string, TexKind][] = [];
    if (this.look.style === 'earth' && w >= 2) {
      const hi = w >= 4;
      extra.push(['tClouds', `earth-clouds-${hi ? 4 : 2}k.webp`, 'gray'], ['tNight', `earth-night-${w >= 8 ? 8 : hi ? 4 : 1}k.webp`, 'gray'], ['tWater', `earth-water-${hi ? 4 : 1}k.webp`, 'gray'], ['tHeight', `earth-height-${hi ? 4 : 1}k.webp`, 'gray']);
    }
    if (this.look.normal && w >= 2) extra.push(['tNormal', `${this.look.normal}.jpg`, 'data']);
    await Promise.all([base(), main(), ...extra.map(async ([k, n, kind]) => {
      const t = await this.tex.load(n, kind, true, priority);
      if (!t) return;
      (this.u[k] as { value: Texture }).value = t;
      if (k === 'tNormal') (this.u.uHasNormal.value = 1), (this.u.uRelief.value = this.look.relief ?? 1);
      if (k === 'tHeight') this.u.uRelief.value = 7;
    })]);
    if (!this.look.normal && this.look.style !== 'earth' && this.look.style !== 'gas' && this.look.style !== 'cloud') this.u.uRelief.value = 2.2;
  }
  preload(level: number, priority?: RequestPriority) {
    this.want = level;
    return this.request(level, priority);
  }
  get ready() {
    return this.level;
  }

  /**
   * rel: vector cámara → centro (km); drawn: radio dibujado (km); quat: orientación; sun: dirección a la estrella (mundo).
   */
  update(rel: Vector3, drawn: number, quat: Quaternion, sun: Vector3, pxRadius: number, time: number) {
    const g = this.group;
    g.visible = pxRadius > 0.35;
    if (!g.visible) return;
    this.lod(pxRadius);
    g.position.copy(rel);
    g.scale.setScalar(drawn);
    g.quaternion.copy(quat);
    this.q.copy(quat).invert();
    this.u.uCam.value.copy(rel).multiplyScalar(-1 / drawn).applyQuaternion(this.q);
    this.u.uSun.value.copy(sun).applyQuaternion(this.q);
    this.u.uTime.value = time;
    this.u.uDetail.value = Math.min(1, Math.max(0, (pxRadius - 700) / 1600));
    this.hi.visible = pxRadius > 90;
    this.lo.visible = !this.hi.visible;
    if (this.shell) this.shell.visible = pxRadius > 5;
    if (this.ring) this.ring.visible = pxRadius > 1.2;
  }
  dispose() {
    this.group.traverse((o) => {
      if (o instanceof Mesh) (o.material as ShaderMaterial).dispose();
    });
  }
}
