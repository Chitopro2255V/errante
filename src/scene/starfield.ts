import { AdditiveBlending, BufferAttribute, BufferGeometry, Matrix3, PerspectiveCamera, Points, Scene, ShaderMaterial, Vector2, Vector3, type Texture, type WebGLRenderTarget } from 'three';
import { catalog } from '../core/data';
import { FullPass } from '../core/post';
import { GAL_CENTER, GAL_NORTH, GAL_ROT } from '../core/frames';
import { BLACKBODY } from '../core/glsl';
import { KPC, LY, PC, logSmooth } from '../core/units';
import { BLACK } from './planet';
import type { Ctx } from './context';

/** Temperatura efectiva a partir del índice de color B−V (Ballesteros 2012). */
export const bvToT = (bv: number) => 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));

/** Punto con brillo según la magnitud aparente vista desde la cámara, no desde la Tierra. */
export const STAR_BODY = /* glsl */ `
  float m=aM+5.*log(max(d,1e-9))/2.302585-5.;
  float e=uLim-m;
  float flux=pow(10.,.4*e);
  float I=clamp(pow(flux,.44)*.34,0.,9.);
  float s=clamp(1.15+1.15*pow(flux,.17),1.35,9.);
  // Bajo el límite visual la estrella se apaga sin hacerse más pequeña que un píxel.
  I*=smoothstep(-2.6,.6,e);
  gl_PointSize=s*uDpr*1.55; vC=blackbody(aT)*I*uDim;
`;
export const STAR_FRAG = /* glsl */ `
varying vec3 vC;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float g=exp(-r*5.2)-.0055; gl_FragColor=vec4(vC*(g+.10*(1.-r)*(1.-r)),0.); }`;

export class StarField {
  readonly scene = new Scene();
  /** Posiciones en pársecs (mundo) y magnitudes absolutas, para la selección con el puntero. */
  pos = new Float32Array(0);
  mag = new Float32Array(0);
  bv = new Float32Array(0);
  count = 0;
  /** Índice de la estrella que se dibuja como esfera (se omite su punto). */
  hide = -1;
  private pts?: Points;
  private sun?: Points;
  private u = {
    uCam: { value: new Vector3() }, uLim: { value: 6.6 }, uDpr: { value: 1 }, uDim: { value: 1 }, uHide: { value: -1 },
  };
  readonly sky: FullPass;
  private cam = new Vector3();

  constructor(private ctx: Ctx) {
    this.sky = new FullPass(
      /* glsl */ `
      uniform sampler2D tSky; uniform mat3 uView; uniform vec2 uTan,uShift; uniform float uI,uDim; uniform vec3 uGC,uGR,uGN; varying vec2 vUv;
      void main(){
        vec3 rd=normalize(uView*vec3((vUv*2.-1.+uShift)*uTan,-1.));
        float x=dot(rd,uGC), y=dot(rd,uGR), z=dot(rd,uGN);
        vec2 t=vec2(.5-atan(y,x)*.15915494,asin(clamp(z,-1.,1.))*.31830989+.5);
        vec3 c=textureLod(tSky,t,0.).rgb;
        // El mapa de Gaia viene recortado en negros: se añade el velo difuso del disco.
        float b=abs(z), haze=exp(-b*7.5)*(.35+.65*exp(-(1.-x)*1.6))*.012+exp(-b*b*160.)*.006;
        float lu=dot(c,vec3(.34,.44,.22)); c=mix(vec3(lu),c,mix(.12,.42,smoothstep(.02,.4,lu)))*vec3(1.08,1.0,.95);
        c=pow(c,vec3(1.06))*.80+haze*vec3(.74,.70,.68);
        gl_FragColor=vec4(c*uI*uDim,1.);
      }`,
      { tSky: { value: BLACK as Texture }, uView: { value: new Matrix3() }, uTan: { value: new Vector2() }, uI: { value: 1 }, uDim: { value: 1 }, uGC: { value: GAL_CENTER }, uGR: { value: GAL_ROT }, uGN: { value: GAL_NORTH } },
      { blend: 'add' },
    );
  }

  /** El panorama en baja resolución y las estrellas del catálogo: bastan para la portada. */
  first: Promise<unknown> = Promise.resolve();
  load() {
    const { tex } = this.ctx;
    const sky = tex.load('gaia-1k.webp', 'color', true, 'high').then((t) => t && this.sky.mat.uniforms.tSky.value === BLACK && (this.sky.mat.uniforms.tSky.value = t));
    const stars = this.loadStars();
    this.first = Promise.all([sky, stars]);
    return stars;
  }
  private async loadStars() {
    const { q } = this.ctx;
    const res = await catalog('stars.bin', 'high');
    const buf = await res.arrayBuffer();
    const n = buf.byteLength / 16;
    this.count = n;
    this.pos = new Float32Array(buf, 0, n * 3);
    const mi = new Int16Array(buf, n * 12, n);
    const ci = new Int16Array(buf, n * 14, n);
    this.mag = Float32Array.from(mi, (x) => x / 1000);
    this.bv = Float32Array.from(ci, (x) => x / 1000);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.pos, 3));
    g.setAttribute('aM', new BufferAttribute(this.mag, 1));
    g.setAttribute('aT', new BufferAttribute(Float32Array.from(this.bv, bvToT), 1));
    const idx = new Float32Array(n).map((_, i) => i);
    g.setAttribute('aI', new BufferAttribute(idx, 1));
    g.setDrawRange(0, Math.min(n, q.stars));
    const m = new ShaderMaterial({
      vertexShader: /* glsl */ `
      ${BLACKBODY}
      attribute float aM,aT,aI; uniform vec3 uCam; uniform float uLim,uDpr,uDim,uHide; varying vec3 vC;
      void main(){
        vec3 r=position-uCam; float d=length(r);
        gl_Position=projectionMatrix*viewMatrix*vec4(r,1.);
        ${STAR_BODY}
        if(abs(aI-uHide)<.5) gl_Position=vec4(0.,0.,2.,1.);
      }`,
      fragmentShader: STAR_FRAG, uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    });
    this.pts = new Points(g, m);
    this.pts.frustumCulled = false;
    this.scene.add(this.pts);
    // El Sol no figura en el catálogo: visto desde lejos es una estrella más.
    const sg = new BufferGeometry();
    sg.setAttribute('position', new BufferAttribute(new Float32Array(3), 3));
    sg.setAttribute('aM', new BufferAttribute(new Float32Array([4.83]), 1));
    sg.setAttribute('aT', new BufferAttribute(new Float32Array([5772]), 1));
    sg.setAttribute('aI', new BufferAttribute(new Float32Array([-9]), 1));
    this.sun = new Points(sg, m);
    this.sun.frustumCulled = false;
    this.scene.add(this.sun);
  }
  /** El panorama a toda resolución, que pesa: se pide cuando la portada ya está completa. */
  async sharpen() {
    const { tex, q } = this.ctx;
    const t = await tex.load(`gaia-${q.maxTex >= 8 ? 8 : 4}k.webp`, 'color', true);
    if (t) this.sky.mat.uniforms.tSky.value = t;
  }

  update() {
    const { rig, dpr, starDim } = this.ctx;
    rig.abs(this.cam);
    const D = this.cam.length();
    const u = this.u;
    u.uCam.value.copy(this.cam).multiplyScalar(1 / PC);
    u.uDpr.value = dpr;
    // Con aumento se ven estrellas más débiles, como con un telescopio.
    u.uLim.value = 6.6 + 3 * Math.log10(1 / Math.min(1, rig.lens));
    u.uHide.value = this.hide;
    u.uDim.value = starDim * (1 - logSmooth(2.2 * KPC, 12 * KPC, D));
    if (this.pts) this.pts.visible = u.uDim.value > 0.003;
    if (this.sun) this.sun.visible = u.uDim.value > 0.003 && D > LY;
    this.skyI = 1 - logSmooth(140 * PC, 1500 * PC, D);
  }
  skyI = 1;
  /** Atenúa el panorama para que destaquen los trazos de las constelaciones. */
  veil = 1;
  /** ¿Se distinguen las estrellas del catálogo? */
  get visible() {
    return this.u.uDim.value > 0.12 && this.count > 0;
  }

  /** Panorama de la Vía Láctea visto desde el entorno solar (ESA/Gaia). */
  renderSky(target: WebGLRenderTarget | null, cam: PerspectiveCamera = this.ctx.rig.cam) {
    if (this.skyI < 0.004) return;
    const u = this.sky.mat.uniforms;
    u.uView.value.setFromMatrix4(cam.matrixWorld);
    const t = Math.tan((cam.fov * Math.PI) / 360);
    u.uTan.value.set(t * cam.aspect, t);
    u.uI.value = this.skyI * this.veil;
    u.uDim.value = 0.35 + 0.65 * this.ctx.starDim;
    this.sky.render(this.ctx.renderer, target);
  }

  /** Estrella más cercana al puntero, ponderada por brillo. dir: rayo unitario; tol: radianes. */
  pick(dir: Vector3, tol: number): number {
    const { pos, mag } = this;
    const c = this.u.uCam.value;
    const lim = this.u.uLim.value;
    const n = Math.min(this.count, this.ctx.q.stars);
    const ct = Math.cos(tol);
    let best = -1;
    let score = Infinity;
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3] - c.x;
      const y = pos[i * 3 + 1] - c.y;
      const z = pos[i * 3 + 2] - c.z;
      const d2 = x * x + y * y + z * z;
      const dot = x * dir.x + y * dir.y + z * dir.z;
      if (dot <= 0 || dot * dot < ct * ct * d2) continue;
      const d = Math.sqrt(d2);
      const m = mag[i] + 5 * Math.log10(d) - 5;
      if (m > lim + 0.9 || i === this.hide) continue;
      const s = Math.acos(Math.min(1, dot / d)) / tol + m * 0.13;
      if (s < score) (score = s), (best = i);
    }
    return best;
  }
}
