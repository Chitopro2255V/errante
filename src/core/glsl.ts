/** Fragmentos GLSL compartidos. */
export const LOGDEPTH_VERT = /* glsl */ `
varying float vLogZ;
#define LOGDEPTH vLogZ = 1.0 + gl_Position.w;
`;
// Profundidad logarítmica: 1 km … 10¹⁴ km en un solo búfer.
export const LOGDEPTH_FRAG = /* glsl */ `
varying float vLogZ;
#define LOGDEPTH gl_FragDepth = log2(max(vLogZ, 1e-6)) * ${(1 / Math.log2(1e14)).toFixed(8)};
`;

/** Reparto ordenado de 3 × 3: nueve desfases distintos que una media de 3 × 3 cancela por completo. */
export const ORDER9 = /* glsl */ `float order9(vec2 p){ p=floor(p); return (3.*mod(p.x+p.y,3.)+mod(p.x+2.*p.y,3.)+.5)/9.; }`;

export const NOISE = /* glsl */ `
float hash11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float hash13(vec3 p3){ p3=fract(p3*.1031); p3+=dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec3 hash33(vec3 p3){ p3=fract(p3*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
float vnoise(vec3 x){
  vec3 i=floor(x), f=fract(x); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x),mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z);
}
// Ruido de gradiente: sin la cuadrícula visible del ruido de valores.
float gnoise(vec3 x){
  vec3 i=floor(x), f=x-i, u=f*f*f*(f*(f*6.-15.)+10.);
  #define GN(o) dot(hash33(i+o)*2.-1.,f-o)
  return mix(mix(mix(GN(vec3(0,0,0)),GN(vec3(1,0,0)),u.x),mix(GN(vec3(0,1,0)),GN(vec3(1,1,0)),u.x),u.y),
             mix(mix(GN(vec3(0,0,1)),GN(vec3(1,0,1)),u.x),mix(GN(vec3(0,1,1)),GN(vec3(1,1,1)),u.x),u.y),u.z);
}
const mat3 FR=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=FR*p*2.03; a*=.5; } return s; }
float gfbm(vec3 p){ float a=.62,s=0.; p=FR*p; for(int i=0;i<4;i++){ s+=a*gnoise(p); p=FR*p*2.03; a*=.52; } return .5+s; }
float fbm3(vec3 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*vnoise(p); p=FR*p*2.03; a*=.5; } return s; }
float ridged(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*(1.-abs(2.*vnoise(p)-1.)); p=FR*p*2.07; a*=.5; } return s; }
// Ruido celular: distancia a la semilla más cercana y diferencia F2−F1.
vec2 worley(vec3 x){
  vec3 i=floor(x), f=fract(x); float a=9., b=9.;
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int w=-1;w<=1;w++){
    vec3 g=vec3(w,y,z), o=hash33(i+g), r=g+o-f; float d=dot(r,r);
    if(d<a){b=a;a=d;}else if(d<b)b=d;
  }
  return vec2(sqrt(a),sqrt(b)-sqrt(a));
}
`;

/** Color aproximado de un cuerpo negro (sRGB lineal, normalizado al canal máximo). */
export const BLACKBODY = /* glsl */ `
vec3 blackbody(float T){
  float t=clamp(T,1000.,40000.)/100.; vec3 c;
  c.r = t<=66. ? 1. : clamp(1.292936*pow(t-60.,-.1332047592),0.,1.);
  c.g = t<=66. ? clamp(.39008157*log(t)-.63184144,0.,1.) : clamp(1.1298908*pow(t-60.,-.0755148492),0.,1.);
  c.b = t>=66. ? 1. : t<=19. ? 0. : clamp(.54320679*log(t-10.)-1.19625408,0.,1.);
  return pow(c,vec3(2.2));
}
`;

/** Espesor óptico de una atmósfera exponencial (aproximación de Chapman de Schüler, GPU Pro 3). */
export const CHAPMAN = /* glsl */ `
float chapman(float X,float h,float mu){
  float c=sqrt(X+h);
  if(mu>=0.) return c/(c*mu+1.)*exp(-h);
  float x0=sqrt(max(0.,1.-mu*mu))*(X+h);
  return 2.*sqrt(x0)*exp(min(X-x0,30.)) - c/(1.-c*mu)*exp(-h);
}
`;

export const FULLSCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }
`;

/** Tono «con filtro» para la superficie de una estrella: exagera el color de su temperatura. */
export const STARTONE = /* glsl */ `
vec3 starTone(float T){
  vec3 c=mix(vec3(1.,.15,.03),vec3(1.,.30,.075),smoothstep(2000.,3400.,T));
  c=mix(c,vec3(1.,.44,.12),smoothstep(3400.,4600.,T));
  c=mix(c,vec3(1.,.56,.165),smoothstep(4600.,5800.,T));
  c=mix(c,vec3(1.,.82,.56),smoothstep(5900.,6900.,T));
  c=mix(c,vec3(.80,.88,1.),smoothstep(6900.,9000.,T));
  c=mix(c,vec3(.50,.68,1.),smoothstep(9000.,17000.,T));
  return mix(c,vec3(.36,.52,1.),smoothstep(17000.,36000.,T));
}
`;
