import { AdditiveBlending, BufferAttribute, BufferGeometry, HalfFloatType, LinearFilter, Matrix3, Matrix4, Points, RGBAFormat, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget, type PerspectiveCamera, type WebGLRenderer } from 'three';
import { ORDER9, NOISE } from '../core/glsl';
import { FullPass } from '../core/post';
import { clamp, gauss, rng } from '../core/units';
import { noise } from './noise3d';

/** Parámetros morfológicos de una galaxia. Longitudes en radios de la propia galaxia. */
export interface GalaxyLook {
  seed: number;
  /** 0 disco espiral, 1 elíptica, 2 irregular, 3 Vía Láctea, 4 en interacción, 5 Andrómeda. */
  kind: 0 | 1 | 2 | 3 | 4 | 5;
  arms: number;
  /** Ángulo de inclinación de los brazos (grados). */
  pitch: number;
  /** 0 = brazos nítidos, 1 = floculenta. */
  floc: number;
  bar: number;
  barAngle: number;
  /** Longitud de escala del disco. */
  rd: number;
  /** Semiespesor del disco. */
  hz: number;
  bulge: number;
  bulgeR: number;
  bulgeFlat: number;
  young: number;
  hii: number;
  dust: number;
  ring: number;
  /** Achatamiento de las elípticas. */
  q: number;
  gain: number;
  outflow: number;
  /** +1 / −1: sentido de giro de los brazos visto desde la normal. */
  spin: number;
}
const BASE: GalaxyLook = {
  seed: 1, kind: 0, arms: 2, pitch: 15, floc: 0.35, bar: 0, barAngle: 0.5, rd: 0.27, hz: 0.014, bulge: 0.5, bulgeR: 0.075, bulgeFlat: 0.75, young: 1, hii: 0.6, dust: 1, ring: 0, q: 0.8, gain: 1, outflow: 0, spin: 1,
};
export const look = (o: Partial<GalaxyLook>): GalaxyLook => ({ ...BASE, ...o });

/** Aspecto a partir del tipo de Hubble: 0 E, 1 S0, 2 Sa, 3 Sb, 4 Sc, 5 Irr, 6 SBa, 7 SBb, 8 SBc. */
export function lookFromType(type: number, seed: number): GalaxyLook {
  const r = rng(seed * 7919 + 13);
  const j = (a: number, b: number) => a + (b - a) * r();
  const common = { seed: 1 + (seed % 997) * 1.37, barAngle: j(0, 3), spin: r() < 0.5 ? 1 : -1 };
  switch (type) {
    case 0: return look({ ...common, kind: 1, q: j(0.55, 0.98), bulge: 1, bulgeR: 0.12, dust: 0, young: 0, hii: 0, gain: 0.9 });
    case 1: return look({ ...common, arms: 0, floc: 1, young: 0.04, hii: 0, dust: j(0.05, 0.3), bulge: 0.9, bulgeR: 0.1, rd: 0.24 });
    case 2: case 6: return look({ ...common, arms: 2, pitch: j(7, 12), floc: j(0.2, 0.6), bar: type === 6 ? j(0.22, 0.34) : 0, young: 0.55, hii: 0.2, dust: 0.9, bulge: 0.8, bulgeR: 0.1, ring: type === 6 ? 0.5 : 0 });
    case 3: case 7: return look({ ...common, arms: r() < 0.7 ? 2 : 4, pitch: j(11, 17), floc: j(0.15, 0.65), bar: type === 7 ? j(0.2, 0.36) : 0, young: 0.9, hii: 0.5, bulge: 0.55, bulgeR: 0.075 });
    case 4: case 8: return look({ ...common, arms: [2, 3, 4, 5][Math.floor(r() * 4)], pitch: j(16, 27), floc: j(0.3, 0.85), bar: type === 8 ? j(0.14, 0.28) : 0, young: 1.25, hii: 0.9, bulge: 0.22, bulgeR: 0.05, rd: 0.3 });
    default: return look({ ...common, kind: 2, arms: 1, pitch: 30, floc: 1, bar: j(0, 0.25), young: 1.2, hii: 1.1, dust: 0.5, bulge: 0.08, bulgeR: 0.09, rd: 0.33, hz: 0.05 });
  }
}

/** Mapa de cara: R estrellas viejas, G estrellas jóvenes, B regiones H II, A polvo. */
const MAP_FRAG = /* glsl */ `
${NOISE}
varying vec2 vUv;
uniform float uSeed,uArms,uPitch,uFloc,uBar,uBarA,uRd,uYoung,uHii,uDust,uRing,uSpin; uniform int uKind;
uniform vec4 uMwA[7]; uniform vec3 uMwB[7];
float bump(float d,float w){ return exp(-d*d/(w*w)); }
void main(){
  vec2 q=(vUv*2.-1.)*1.2; if(uKind!=3) q.y*=uSpin;
  float r=length(q)+1e-4, th=atan(q.y,q.x), lr=log(r);
  float tp=tan(radians(uPitch));
  // Coordenadas de cizalla: el ruido se estira a lo largo de los brazos, como lo hace la rotación diferencial.
  float sh=th-lr/tp;
  vec2 cs=vec2(cos(sh),sin(sh));
  vec3 along=vec3(cs*1.6,lr*2.2+uSeed);
  vec3 iso=vec3(q*3.2,uSeed*3.1);
  float n1=gfbm(iso)-.5, n2=gfbm(iso*2.7+9.)-.5, n3=gfbm(vec3(q*17.,uSeed+4.))-.5;
  float feather=ridged(vec3(cs*4.6+n1,lr*13.+uSeed*2.))-.5;
  // Detalle fino: hebras muy estiradas por la rotación y grumos de asociaciones estelares.
  float thread=ridged(vec3(cs*11.+n2*1.4,lr*37.+n1*3.+uSeed)), micro=gfbm(vec3(q*96.,uSeed+15.))-.5;
  float fine=gfbm(vec3(q*38.,uSeed+8.))-.5, fil=ridged(vec3(q*21.+n1*4.,uSeed+2.))-.5;
  float fall=exp(-r/uRd), old=fall, arm=0., lane=0., hiiW=0.;
  float barIn=uBar>0.?smoothstep(uBar*.75,uBar*1.15,r):smoothstep(.015,.10,r);
  float edge=1.-smoothstep(.82,1.12,r+n1*.25);

  if(uKind==3){
    // Vía Láctea: brazos trazados con las paralajes de máseres (Reid et al. 2019). uMwA = β0, β1, βk, Rk; uMwB = ψ<, ψ>, ancho.
    float R=r*17.; float beta=degrees(th);
    for(int i=0;i<7;i++) for(int k=-1;k<=1;k++){
      float b=beta+360.*float(k), lo=uMwA[i].x-(i==3?10.:i==6?60.:215.), hi=uMwA[i].y+(i==3?16.:i==6?200.:215.);
      float ext=smoothstep(lo-14.,lo+8.,b)*(1.-smoothstep(hi-8.,hi+14.,b)); if(ext<=0.) continue;
      float db=b-uMwA[i].z, psi=radians(db<0.?mix(uMwB[i].x,12.,smoothstep(20.,90.,-db)):mix(uMwB[i].y,12.,smoothstep(50.,130.,db)));
      float Ra=uMwA[i].w*exp(-radians(db)*tan(psi));
      float d=(R-Ra)*.96+n1*1.7+n2*.7, w=uMwB[i].z*1.55+.024*R;
      float s=(i==1||i==4)?1.:(i==3?.62:.72); s*=ext*mix(1.,.8,smoothstep(12.,16.,R));
      arm+=s*bump(d,w); lane+=s*bump(d+w*.85+n2*.4,w*.5); hiiW+=s*bump(d+.1*w,w*.55);
    }
    arm=min(arm,1.35);
  } else if(uKind==5){
    // Andrómeda: brazos muy cerrados y anillos de formación estelar a unos 5.5, 10 y 15 kpc (Spitzer, Herschel, GALEX).
    vec2 o=q-vec2(.022,-.012); float R=length(o)*19.8, w1=n1*1.5+n2*.8+n3*.45, ph=2.*sh+n1*3.4+n2*1.8;
    float sp=pow(.5+.5*cos(ph),2.2), sp2=pow(.5+.5*cos(ph+.8),4.);
    float az=.62+.38*sin(th*2.+1.1+n1*3.), az2=.55+.45*sin(th*3.-.6+n1*4.);
    float r10=bump(R-10.1+w1,.62)+.5*bump(R-11.6+w1*1.2,.5)*az2, r5=bump(R-5.6+w1*.8,.42), r15=bump(R-14.8+w1*1.4,.75)+.4*bump(R-16.4+w1*1.7,.6)*az2;
    float body=smoothstep(3.6,7.,R);
    arm=(r10*(1.05+.45*az)+r5*.42*az2+r15*.85*az+sp*.42*body*exp(-pow((R-11.)/6.5,2.)))*1.05;
    lane=r10*.45*az+bump(R-9.0+w1,.36)*1.5+bump(R-12.7+w1*1.1,.36)*1.1*az2+r5*.5+bump(R-4.9+w1*.8,.26)*1.1+bump(R-7.2+w1*1.2,.30)*1.1*az+sp2*.95*body+bump(R-3.2+n2*1.2,.22)*.6*az2;
    hiiW=r10*1.1*az+r15*.5*az2+r5*.25+sp*.2*body; barIn=smoothstep(.05,.24,r);
  } else if(uKind==4){
    // Dos discos en colisión con colas de marea.
    vec2 a=q-vec2(-.13,.06), b=q-vec2(.13,-.05);
    float da=length(a*vec2(1.,1.25)), db=length(b*vec2(1.2,1.)); old=.6*exp(-da/.055)+.55*exp(-db/.05);
    float ov=exp(-dot(q,q)/.012); arm=1.3*exp(-pow((da-.13-n1*.12)/.045,2.))+1.2*exp(-pow((db-.12-n1*.12)/.045,2.))+ov;
    float t1=length(q-vec2(-.05,.62))-.60, t2=length(q-vec2(.10,-.58))-.55;
    float ta=bump(t1+n1*.05,.030+.03*r)*step(q.x,.0+.2*q.y)*smoothstep(.12,.25,r), tb=bump(t2+n1*.05,.028+.03*r)*step(-.1,q.x)*smoothstep(.12,.25,r);
    old+=.055*(ta+tb)*(1.-smoothstep(.7,1.1,r)); arm+=.10*(ta+tb)*(1.-smoothstep(.75,1.1,r));
    lane=ov*1.2+.8*exp(-pow((da-.09)/.03,2.)); hiiW=arm; fall=1.; barIn=1.; edge=1.; n3*=1.4;
  } else if(uKind==2){
    vec2 c=vec2(n1,n2)*.5; float d=length(q*vec2(1.,1.35)+c*.5);
    // Disco suave de estrellas viejas; las jóvenes, en manchas de varios tamaños, sin brazos.
    float pat=smoothstep(-.02,.34,n1*.8+n2*.9+.02), sup=smoothstep(.10,.36,n2+n3*.6);
    old=exp(-d/.30)*(.85+n1*.7+n3*.3); arm=(.16+pat*.62+sup*.75)*exp(-d/.44); lane=smoothstep(.04,.30,-n1*.5+n2*.8+n3*.5); hiiW=(pat*.5+sup*1.1)*exp(-d/.8); fall=exp(-d/.36); barIn=1.;
  } else if(uArms>.5){
    float ph=uArms*sh+n1*(2.2+3.6*uFloc)+n2*uFloc*3.2, c=.5+.5*cos(ph);
    float sharp=mix(3.6,1.5,uFloc)*mix(1.,.75,smoothstep(.4,1.,r));
    float grand=pow(c,sharp);
    // Brazos secundarios y estructura floculenta.
    float ph2=(uArms+1.)*sh+1.7+n1*7.+n2*4.; float sec=pow(.5+.5*cos(ph2),3.)*.45;
    float flk=smoothstep(.0,.42,ridged(vec3(cs*3.1+n1*.8,lr*7.+uSeed))-.36);
    arm=mix(grand+sec*.35,flk*1.05+grand*.35,uFloc*.8);
    float cl=.5+.5*cos(ph+.95), cm=.5+.5*cos(ph+.55);
    lane=mix(pow(cl,sharp*3.2),smoothstep(.28,.6,ridged(vec3(cs*3.4+4.,lr*8.+uSeed)))*.9,uFloc*.7);
    hiiW=mix(pow(cm,sharp*2.2),flk*.8,uFloc*.7);
    if(uRing>0.){ float rr=max(uBar,.3)*1.12, g=bump(r-rr+n1*.05,.045); arm+=g*uRing*1.3; lane+=bump(r-rr+.03,.02)*uRing; hiiW+=g*uRing; }
  } else { lane=smoothstep(.5,.75,ridged(vec3(cs*2.,lr*9.+uSeed)))*.6; if(uRing>0.){ float g=bump(r-.68+n1*.03,.055); lane+=g*2.2*uRing; arm+=g*uRing; } }

  float barD=0.;
  if(uBar>0.){
    float ca=cos(uBarA), sa=sin(uBarA); vec2 b=vec2(ca*q.x+sa*q.y,-sa*q.x+ca*q.y);
    float bl=length(vec2(b.x/uBar,b.y/(uBar*.27))); barD=exp(-pow(bl,3.)*1.1);
    // Carriles de polvo rectos en el borde delantero de la barra.
    lane+=1.1*bump(b.y-sign(b.x)*uBar*.10*(1.-.4*abs(b.x)/uBar),uBar*.045)*step(abs(b.x),uBar*1.02)*smoothstep(.06,.2,abs(b.x)/uBar);
    old=old*mix(.45,1.,barIn)+barD*.42;
  }
  vec2 wb=worley(vec3(q*40.+n2*5.,uSeed+11.));
  float knots=exp(-pow(wb.x/.26,2.))*step(.35,hash13(floor(vec3(q*40.+n2*5.,uSeed+11.))));
  float clump=clamp(.22+1.25*smoothstep(-.16,.30,n3+fine*.9)+.75*max(fil,0.)+knots*1.25,.08,3.)*(.45+1.5*smoothstep(-.16,.24,micro+n3*.35));
  float disk=(uKind==2||uKind==4)?1.:fall;
  float young=arm*barIn*pow(disk,.72)*.86*clump*(.72+feather*.9)*uYoung;
  if(uKind==4) young=arm*clump*.34*uYoung;
  // Regiones H II: cúmulos compactos sobre los brazos.
  vec2 wq=worley(vec3(q*26.+n1*3.,uSeed)); vec2 wq2=worley(vec3(q*52.+n2*3.,uSeed+3.));
  float kn=exp(-pow(wq.x/.20,2.))*step(.45,hash13(floor(vec3(q*26.+n1*3.,uSeed))))+.55*exp(-pow(wq2.x/.24,2.));
  float hii=kn*pow(clamp(hiiW,0.,1.4),1.5)*barIn*pow(disk,.42)*uHii;
  float dtex=.10+1.7*smoothstep(-.05,.40,feather*.8+fil*.7+n3*.5)+1.5*pow(smoothstep(.42,.86,thread),1.5)+fine*.8;
  float dust=(lane*1.5+arm*.30+.035)*max(dtex,0.)*pow(max(disk,0.),.62)*smoothstep(.02,.09,r)*uDust;
  if(uKind==4) dust=lane*max(dtex,0.)*.8*uDust;
  old*=1.+.35*arm*barIn+n2*.25;
  gl_FragColor=vec4(max(vec3(old,young,hii),0.)*edge,max(dust,0.)*edge);
}`;

const VOL_FRAG = /* glsl */ `
precision highp sampler3D;
uniform sampler2D tMap; uniform sampler3D tN; uniform mat3 uRot; uniform vec3 uCam; uniform vec2 uTan,uShift; uniform float uGain,uHz,uBulge,uBulgeR,uBulgeQ,uBar,uBarA,uQ,uAlpha,uSeed,uOut,uSpin,uDet; uniform int uKind; uniform vec3 uCore;
varying vec2 vUv;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
${ORDER9}
float s2(float x){ float e=exp(-abs(x)*2.); return 4.*e/((1.+e)*(1.+e)); }
void main(){
  vec3 rd=normalize(uRot*vec3((vUv*2.-1.+uShift)*uTan,-1.)), ro=uCam;
  // Volumen envolvente: elipsoide.
  vec3 ax=uKind==1?vec3(1.1,1.1*uQ,1.1):vec3(1.16,uOut>0.?.75:max(uHz*9.,uBulgeR*3.4),1.16);
  vec3 o=ro/ax, d=rd/ax; float A=dot(d,d), B=dot(o,d), C=dot(o,o)-1., D=B*B-A*C;
  gl_FragColor=vec4(0.); if(D<0.) return;
  D=sqrt(D); float t0=max((-B-D)/A,0.), t1=(-B+D)/A; if(t1<=t0) return;
  float j=uDet>.4?order9(gl_FragCoord.xy):ign(gl_FragCoord.xy);
  // Muestreo equiangular: los pasos se aprietan donde el rayo cruza el disco, que es finísimo, y así el polvo sale nítido.
  float tp=uKind==1?-dot(ro,rd):abs(rd.y)>1e-4?-ro.y/rd.y:t1, w=uKind==1?uBulgeR*1.6:clamp(uHz*3.2/max(abs(rd.y),1e-4),.02,1.5);
  if(uKind!=1&&(tp<t0||tp>t1)) { tp=ro.y*rd.y>0.?t0:t1; w=max(w,.12); }
  if(uOut>0.) w=max(w,.25);
  float a0=atan((t0-tp)/w), a1=atan((t1-tp)/w);
  vec3 L=vec3(0.), T=vec3(1.); float prev=t0;
  for(int i=0;i<STEPS;i++){
    float t=tp+w*tan(mix(a0,a1,(float(i)+j)/float(STEPS))), tn=tp+w*tan(mix(a0,a1,(float(i)+1.)/float(STEPS))), dt=tn-prev; prev=tn;
    vec3 p=ro+rd*t;
    vec3 e=vec3(0.); float ext=0.;
    float r=length(p.xz);
    // Bulbo o cuerpo elíptico.
    vec3 bp=p; 
    if(uBar>0.){ float ca=cos(uBarA), sa=sin(uBarA); bp.xz=vec2(ca*p.x+sa*p.z,-sa*p.x+ca*p.z)*vec2(.72,1.18); }
    float br=length(bp*vec3(1.,1./(uKind==1?uQ:uBulgeQ),1.))/uBulgeR;
    float bl=uBulge/((br+.10)*pow(1.+br,uKind==1?2.05:3.0));
    vec3 bc=mix(vec3(1.,.79,.58),vec3(1.,.86,.66),exp(-br*.7));
    float env=1.-smoothstep(.45,1.,length(p/ax)); bl*=env*env;
    e+=bc*bl*(uKind==1?1.5:2.9);
    if(uKind!=1 && r<1.2){
      vec2 at=p.xz; float thin=1., patch3=1.;
      // Irregulares: el disco es grueso, así que cada altura lleva su propio dibujo; si no, las manchas se estiran en columnas.
      if(uKind==2){ vec4 k3=texture(tN,p*2.1+uSeed*.07), k4=texture(tN,p*6.3+.2); float up=clamp(abs(p.y)/uHz,0.,1.6);
        at+=((k3.rb-.5)*.55+(k4.rb-.5)*.20)*up; thin=.55; patch3=.30+1.55*smoothstep(.30,.72,k4.a*.6+k3.g*.5); }
      vec4 m=texture2D(tMap,at/2.4+.5);
      vec3 q=p*vec3(3.1,3.1,3.1)+uSeed*.13;
      float n=texture(tN,q*1.7).r, n2=texture(tN,q*5.3+.3).a;
      float warp=(n-.5)*uHz*1.1; float y=p.y+warp;
      float flare=1.+r*.7;
      // Cerca, las nubes de estrellas y de gas ganan un detalle que desde fuera no se resuelve.
      vec4 h1=vec4(.5), h2=vec4(.5); float cloud=1., glow=1.;
      if(uDet>.01){ h1=texture(tN,q*8.5+n*.25); h2=texture(tN,q*29.+h1.r*.3);
        // Donde el paso es más largo que el detalle, este se apaga: si no, aparecen franjas.
        h1=mix(vec4(.5),h1,1.-.75*smoothstep(.006,.03,dt)); h2=mix(vec4(.5),h2,1.-smoothstep(.0012,.008,dt));
        cloud=mix(1.,.10+2.9*smoothstep(.42,.78,h1.r*.55+h2.r*.3+h1.b*.25)*(.45+1.1*h2.g),uDet); glow=mix(1.,.05+7.*pow(h1.b,2.2)*pow(h2.g,1.4),uDet); }
      e+=vec3(1.,.84,.67)*m.r*s2(y/(uHz*flare*1.45))*2.1;
      e+=mix(vec3(.27,.50,1.),vec3(.68,.84,1.),clamp(m.g*.9,0.,1.))*m.g*s2(y/(uHz*flare*.62*thin))*(.45+n2*1.15)*9.5*cloud*patch3;
      e+=vec3(1.,.20,.36)*(m.b+uDet*m.g*.045)*s2(y/(uHz*.55))*24.*glow;
      float dd=m.a*s2(y/(uHz*flare*.40))*(.35+1.35*smoothstep(.25,.75,n*.55+n2*.5));
      // Desde dentro, el polvo se deshilacha en filamentos.
      if(uDet>.01) dd*=mix(1.,.08+4.8*pow(h1.g,2.4)*(.4+1.2*h2.g)+1.6*smoothstep(.45,.8,h2.a),uDet);
      ext+=dd*17.;
    }
    if(uOut>0.){ // Viento galáctico bicónico (M82).
      float c=abs(p.y)/max(length(p),.001), w=smoothstep(.70,.97,c)*exp(-abs(p.y)/.17)*smoothstep(.02,.09,abs(p.y))*(1.-smoothstep(.45,.70,abs(p.y)));
      vec3 fp=vec3(p.xz*2.6/(.25+abs(p.y)*1.6),p.y*1.7);
      float fil=pow(texture(tN,fp).g,3.)*2.2+pow(texture(tN,fp*2.7+.4).g,4.)*2.6; fil*=smoothstep(.35,.7,texture(tN,p*2.9).r+.12);
      e+=vec3(1.,.15,.13)*w*fil*uOut*5.;
    }
    vec3 tau=(vec3(.74,.96,1.24)*ext)*dt/uHz*.055;
    vec3 a=exp(-tau);
    L+=T*e*dt*(1.-.0*ext)*mix(vec3(1.),a,.5); T*=a;
    if(T.g<.012) break;
  }
  L*=uGain*3.7;
  // Desde dentro, más contraste: el velo se oscurece y las nubes de estrellas destacan.
  if(uDet>.01) L*=mix(1.,clamp(pow(dot(L,vec3(.3,.5,.2))/.10,.45),.2,2.),uDet);
  float al=1.-dot(T,vec3(.3333));
  gl_FragColor=vec4(L,al*.96)*uAlpha;
}`;

const MW = [
  // β0, β1, βk, Rk, ψ<, ψ>, ancho (kpc)
  [5, 54, 18, 4.46, -1, 19.5, 0.14], [0, 104, 23, 4.91, 14.1, 12.1, 0.23], [2, 97, 24, 6.04, 17.1, 1, 0.27], [-8, 34, 9, 8.26, 11.4, 11.4, 0.31], [-23, 115, 40, 8.87, 10.3, 8.7, 0.35], [-16, 71, 18, 12.24, 3, 9.4, 0.65], [15, 18, 15, 3.52, -4.2, -4.2, 0.18],
];

/** Mapa de cara de una galaxia. */
export const mapPass = new FullPass(MAP_FRAG, {
    uSeed: { value: 0 }, uArms: { value: 2 }, uPitch: { value: 15 }, uFloc: { value: 0 }, uBar: { value: 0 }, uBarA: { value: 0 }, uRd: { value: 0.3 }, uYoung: { value: 1 }, uHii: { value: 1 }, uDust: { value: 1 }, uRing: { value: 0 }, uSpin: { value: 1 }, uKind: { value: 0 },
    uMwA: { value: MW.map((a) => new Vector4(a[0], a[1], a[2], a[3])) }, uMwB: { value: MW.map((a) => new Vector3(a[4], a[5], a[6])) },
  });
/** Puntos de mapa que se calculan en cada cuadro. */
const BUDGET = 2 ** 18;

const mapTarget = (size: number) => new WebGLRenderTarget(size, size, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
/** Dibuja en la GPU la franja [y0, y1] del mapa de una galaxia. */
function paintMap(r: WebGLRenderer, k: GalaxyLook, rt: WebGLRenderTarget, y0 = 0, y1 = 1) {
  const u = mapPass.mat.uniforms;
  u.uSeed.value = k.seed; u.uArms.value = k.arms; u.uPitch.value = k.pitch; u.uFloc.value = k.floc; u.uBar.value = k.bar; u.uBarA.value = k.barAngle; u.uRd.value = k.rd; u.uYoung.value = k.young;
  u.uHii.value = k.hii; u.uDust.value = k.dust; u.uRing.value = k.ring; u.uKind.value = k.kind; u.uSpin.value = k.spin;
  mapPass.render(r, rt, { x: 0, y: y0, z: 1, w: y1 }, 0);
}
export function galaxyMap(r: WebGLRenderer, k: GalaxyLook, size: number): WebGLRenderTarget {
  const rt = mapTarget(size);
  paintMap(r, k, rt);
  return rt;
}

const rot = new Matrix3();
/** Volumen de una galaxia, integrado a lo largo de cada rayo. */
export const volPass = new FullPass(VOL_FRAG, {
  tMap: { value: null }, tN: { value: null }, uRot: { value: rot }, uCam: { value: new Vector3() }, uTan: { value: new Vector2() }, uGain: { value: 1 }, uHz: { value: 0.01 }, uBulge: { value: 1 }, uBulgeR: { value: 0.1 }, uBulgeQ: { value: 1 },
  uBar: { value: 0 }, uBarA: { value: 0 }, uQ: { value: 1 }, uAlpha: { value: 1 }, uSeed: { value: 0 }, uOut: { value: 0 }, uSpin: { value: 1 }, uDet: { value: 0 }, uKind: { value: 0 }, uCore: { value: new Vector3() },
}, { blend: 'premul', defines: { STEPS: 64 } });
const m4 = new Matrix4();

/** Estrellas sueltas que dan grano al disco cuando se mira de cerca. */
const starGeo = new Map<number, BufferGeometry>();
export function grains(n: number) {
  let g = starGeo.get(n);
  if (g) return g;
  const r = rng(77);
  const p = new Float32Array(n * 3);
  const s = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    // Más densas hacia el centro; el mapa decide cuáles brillan.
    const R = Math.min(1.15, -Math.log(1 - r() * 0.985) * 0.29);
    const a = r() * Math.PI * 2;
    p.set([R * Math.cos(a), gauss(r), R * Math.sin(a)], i * 3);
    s.set([r(), r()], i * 2);
  }
  g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(p, 3));
  g.setAttribute('aS', new BufferAttribute(s, 2));
  starGeo.set(n, g);
  return g;
}

/** Galaxia volumétrica: mapa de cara + bulbo, integrados a lo largo de cada rayo con extinción por polvo. */
export class GalaxyView {
  readonly scene = new Scene();
  private map: WebGLRenderTarget;
  readonly pts: Points;
  private pu;
  /** Parte del mapa ya dibujada. */
  private done = 0;
  /** Presencia, de 0 a 1: entra poco a poco cuando el mapa está completo. */
  k = 0;
  used = 0;
  constructor(readonly look: GalaxyLook, mapSize: number, points: number) {
    this.map = mapTarget(look.kind === 1 ? 4 : mapSize);
    this.pu = {
      tMap: { value: this.map.texture }, uM: { value: new Matrix4() }, uPx: { value: 1 }, uI: { value: 1 }, uHz: { value: look.hz }, uScale: { value: 1 },
    };
    this.pts = new Points(grains(points), new ShaderMaterial({
      vertexShader: /* glsl */ `
      uniform sampler2D tMap; uniform mat4 uM; uniform float uPx,uI,uHz,uScale; attribute vec2 aS; varying vec3 vC;
      void main(){
        vec4 m=textureLod(tMap,position.xz/2.4+.5,0.);
        float y=m.g>m.r*.8?.55:1.25; vec3 p=vec3(position.x,position.y*uHz*y,position.z);
        vec4 v=uM*vec4(p,1.); gl_Position=projectionMatrix*v;
        float d=length(v.xyz), b=pow(aS.x,7.);
        float w=clamp(m.g*2.2+m.r*.45+m.b*2.,0.,2.2);
        float hot=clamp(m.g/(m.g+m.r*.6+1e-4),0.,1.);
        vec3 c=aS.y<hot?mix(vec3(.55,.70,1.),vec3(.85,.92,1.),aS.x):mix(vec3(1.,.62,.36),vec3(1.,.86,.66),aS.x);
        if(m.b>.12&&aS.y>.75) c=vec3(1.,.36,.46);
        float near=clamp(.9/d,.25,2.6);
        gl_PointSize=uPx*clamp((.95+1.5*b)*sqrt(near)*1.15,1.,3.);
        // Muy cerca toman el relevo las estrellas de la capa interior.
        vC=c*w*(.07+1.25*b)*uI*smoothstep(.03,.15,d);
        if(w<.02) gl_Position=vec4(0.,0.,2.,1.);
      }`,
      fragmentShader: `varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; gl_FragColor=vec4(vC*exp(-r*3.2),0.); }`,
      uniforms: this.pu, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    }));
    this.pts.frustumCulled = false;
    if (look.kind !== 1) this.scene.add(this.pts);
  }

  get texture() {
    return this.map.texture;
  }
  get ready() {
    return this.done >= 1;
  }
  /** Dibuja otra franja del mapa: entero ocuparía a la gráfica lo que veinte cuadros. */
  grow(r: WebGLRenderer) {
    const to = Math.min(1, this.done + BUDGET / this.map.width ** 2);
    paintMap(r, this.look, this.map, this.done, to);
    this.done = to;
  }
  /**
   * center: cámara → centro (km); basis: ejes de la galaxia (X, normal, Z) en el mundo; R: radio (km).
   * Dibuja el volumen en `target` (media resolución) y deja las estrellas sueltas listas en `scene`.
   */
  render(r: WebGLRenderer, target: WebGLRenderTarget, cam: PerspectiveCamera, center: Vector3, basis: Matrix3, R: number, alpha: number, px: number, grainI: number, expo = 1, detail = 0, rect?: Vector4) {
    const k = this.look;
    const u = volPass.mat.uniforms;
    // Mundo → galaxia: la base es ortonormal, su inversa es la traspuesta.
    const inv = basisInv.copy(basis).transpose();
    u.uCam.value.copy(center).multiplyScalar(-1 / R).applyMatrix3(inv);
    rot.setFromMatrix4(cam.matrixWorld).premultiply(inv);
    const t = Math.tan((cam.fov * Math.PI) / 360);
    u.uTan.value.set(t * cam.aspect, t);
    u.tMap.value = this.map.texture; u.tN.value = noise.texture; u.uGain.value = k.gain * expo; u.uHz.value = k.hz; u.uBulge.value = k.bulge; u.uBulgeR.value = k.bulgeR; u.uBulgeQ.value = k.bulgeFlat; u.uBar.value = k.bar; u.uBarA.value = k.barAngle;
    u.uQ.value = k.q; u.uAlpha.value = alpha; u.uSeed.value = k.seed; u.uOut.value = k.outflow; u.uKind.value = k.kind; u.uDet.value = detail;
    volPass.render(r, target, rect);
    this.pts.visible = grainI > 0.004;
    if (this.pts.visible) {
      const e = basis.elements;
      m4.set(e[0], e[3], e[6], center.x / R, e[1], e[4], e[7], center.y / R, e[2], e[5], e[8], center.z / R, 0, 0, 0, 1);
      this.pu.uM.value.copy(cam.matrixWorldInverse).multiply(m4);
      this.pu.uPx.value = px;
      this.pu.uI.value = grainI * alpha * clamp(k.gain, 0.5, 1.5);
    }
  }
  dispose() {
    this.map.dispose();
    (this.pts.material as ShaderMaterial).dispose();
  }
}
const basisInv = new Matrix3();
