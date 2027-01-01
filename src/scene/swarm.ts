import { AdditiveBlending, BufferAttribute, BufferGeometry, Matrix3, Points, Scene, ShaderMaterial, Vector3, type Data3DTexture, type Texture } from 'three';
import { BLACKBODY } from '../core/glsl';
import { PC, clamp, logSmooth, rng, smooth } from '../core/units';
import type { Beacon } from './andromeda';
import type { Ctx } from './context';
import type { Cosmos, Gal } from './cosmos';
import { noise } from './noise3d';
import { BLACK } from './planet';
import { STAR_BODY, STAR_FRAG } from './starfield';

/** Lado de la caja (pc), número de estrellas, exposición (magnitud límite) y reparto de magnitudes absolutas. */
const LAYERS = [
  { box: 90, n: 26000, lim: 6.4, M: (r: () => number) => { const k = r(); return k < 0.02 ? -4 + 3 * r() : k < 0.2 ? 0.4 + 1.8 * (r() - 0.5) : 2 + 4 * r(); } },
  { box: 620, n: 26000, lim: 7.6, M: (r: () => number) => 0.6 - 6.6 * r() ** 3.2 },
  { box: 4200, n: 34000, lim: 9.6, M: (r: () => number) => -3.4 - 6 * r() ** 3.4 },
];

/**
 * Las estrellas de alrededor cuando se está dentro de una galaxia. Tres cajas que se repiten en torno a la
 * cámara, cada una a su escala; el mapa de la propia galaxia decide cuántas hay y de qué color, así que
 * los brazos, los anillos y el bulbo se notan al cruzarlos.
 */
export class Swarm {
  readonly scene = new Scene();
  private layers: { pts: Points; box: number; a: number; last: Vector3; u: { uCam: { value: Vector3 }; uDim: { value: number } } }[] = [];
  private g = { tN: { value: null as Data3DTexture | null }, tMap: { value: BLACK as Texture }, uInv: { value: new Matrix3() }, uG: { value: new Vector3() }, uR: { value: 1 }, uHz: { value: 0.014 }, uBulge: { value: new Vector3() }, uEll: { value: 0 }, uDpr: { value: 1 } };
  private host: Gal | null = null;
  private beacons?: { list: Beacon[]; pts: Points; u: { uDim: { value: number } } };

  constructor(private ctx: Ctx) {
    LAYERS.forEach((l, i) => {
      const n = Math.round(l.n * (0.35 + 0.65 * ctx.q.points));
      const r = rng(8 + i);
      const p = new Float32Array(n * 3);
      const s = new Float32Array(n * 4);
      for (let k = 0; k < n; k++) {
        p.set([r(), r(), r()], k * 3);
        // Magnitud, temperatura si es joven, temperatura si es vieja, azar.
        s.set([l.M(r), 9000 + 22000 * r() ** 1.6, r() < 0.2 ? 5600 + 2400 * r() : 3500 + 1700 * r(), r()], k * 4);
      }
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(p, 3));
      geo.setAttribute('aS', new BufferAttribute(s, 4));
      const u = { uCam: { value: new Vector3() }, uDim: { value: 0 } };
      const pts = new Points(geo, new ShaderMaterial({
        vertexShader: /* glsl */ `
        precision highp sampler3D;
        ${BLACKBODY}
        attribute vec4 aS; uniform sampler2D tMap; uniform sampler3D tN; uniform mat3 uInv; uniform vec3 uCam,uG,uBulge; uniform float uR,uHz,uEll,uDpr,uDim; varying vec3 vC;
        float s2(float x){ float e=exp(-abs(x)*2.); return 4.*e/((1.+e)*(1.+e)); }
        void main(){
          const float uBox=${l.box.toFixed(1)}, uLim=${l.lim.toFixed(1)};
          vec3 r=(fract(position-uCam)-.5)*uBox; float d=length(r);
          vec3 g=uG+uInv*r/uR; float R=length(g.xz);
          vec4 mp=uEll>.5?vec4(0.):textureLod(tMap,g.xz/2.4+.5,0.);
          float fl=1.+R*.7, old=mp.r*s2(g.y/(uHz*fl*1.45))*3.2, young=mp.g*s2(g.y/(uHz*fl*.62))*2.6;
          float b=length(g*vec3(1.,1./uBulge.z,1.))/uBulge.y; old+=uBulge.x*2.6*exp(-b*.7)*(1.-smoothstep(.6,1.1,length(g)));
          // Las jóvenes nacen en grupos; las viejas ya se han repartido.
          vec4 n=textureLod(tN,g*9.7,0.), n2=textureLod(tN,g*31.+.3,0.);
          young*=.12+2.4*smoothstep(.46,.72,n.r*.6+n2.r*.4)+1.6*smoothstep(.62,.9,n2.b); old*=.55+.9*n.r;
          float amt=clamp(old+young,0.,1.);
          float hot=young/(young+old*.75+1e-4), aT=fract(aS.w*57.31)<hot?aS.y:aS.z, aM=aS.x+(1.-hot)*.5;
          gl_Position=projectionMatrix*viewMatrix*vec4(r,1.);
          ${STAR_BODY}
          vC*=smoothstep(.5,.34,d/uBox)*smoothstep(.0,.012,d/uBox);
          if(aS.w>amt) gl_Position=vec4(0.,0.,2.,1.);
        }`,
        fragmentShader: STAR_FRAG, uniforms: { ...this.g, ...u }, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
      }));
      pts.frustumCulled = false;
      this.scene.add(pts);
      this.layers.push({ pts, box: l.box, a: 0, last: new Vector3(), u });
    });
    this.scene.visible = false;
  }

  /** Estrellas con nombre de otras galaxias: brillan según su luminosidad real, vistas desde donde estés. */
  setBeacons(list: Beacon[]) {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(list.length * 3), 3));
    geo.setAttribute('aS', new BufferAttribute(new Float32Array(list.flatMap((b) => [b.M, b.T])), 2));
    const u = { uDim: { value: 0 } };
    const pts = new Points(geo, new ShaderMaterial({
      vertexShader: /* glsl */ `
      ${BLACKBODY}
      attribute vec2 aS; uniform float uDpr,uDim; varying vec3 vC;
      void main(){ const float uLim=9.6; float aM=aS.x, aT=aS.y, d=length(position); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); ${STAR_BODY} if(d<.05) gl_Position=vec4(0.,0.,2.,1.); }`,
      fragmentShader: STAR_FRAG, uniforms: { uDpr: this.g.uDpr, ...u }, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    }));
    pts.frustumCulled = false;
    this.scene.add(pts);
    this.beacons = { list, pts, u };
  }

  update(cosmos: Cosmos) {
    const { rig, starDim, dpr, dt } = this.ctx;
    const h = cosmos.host;
    const map = h?.view?.ready && noise.texture ? h.view.texture : undefined;
    this.scene.visible = !!(h && map);
    if (!h || !map) return void (this.host = null);
    const { g } = this;
    rig.rel(h.obj.sys, null, v1).negate();
    const fresh = this.host !== h;
    this.host = h;
    // Junto al Sol manda el catálogo real.
    const away = h === cosmos.mw ? logSmooth(260 * PC, 1300 * PC, rig.abs(v2).length()) : 1;
    const edge = 1 - smooth(1.05, 1.3, v1.length() / h.R);
    g.tMap.value = map;
    g.tN.value = noise.texture;
    g.uInv.value.copy(h.basis).transpose();
    g.uG.value.copy(v1).multiplyScalar(1 / h.R).applyMatrix3(g.uInv.value);
    g.uR.value = h.R / PC;
    g.uHz.value = h.look.hz;
    g.uBulge.value.set(h.look.bulge, h.look.bulgeR * 1.5, h.look.kind === 1 ? h.look.q : h.look.bulgeFlat);
    g.uEll.value = h.look.kind === 1 ? 1 : 0;
    g.uDpr.value = dpr;
    for (const l of this.layers) {
      const box = l.box * PC;
      // Si en un cuadro se cruza buena parte de la caja, las estrellas parpadearían: se funden.
      const step = fresh ? 1 : v2.copy(v1).sub(l.last).length() / box;
      l.last.copy(v1);
      const goal = 1 - smooth(0.05, 0.22, step);
      l.a = goal < l.a ? goal : Math.min(goal, l.a + dt * 2.5);
      l.u.uDim.value = l.a * starDim * away * edge;
      l.pts.visible = l.u.uDim.value > 0.004;
      l.u.uCam.value.set((v1.x % box) / box, (v1.y % box) / box, (v1.z % box) / box);
    }
    const b = this.beacons;
    if (!b) return;
    b.pts.visible = b.list[0]?.obj.parent === h.obj.id;
    if (!b.pts.visible) return;
    b.u.uDim.value = clamp(starDim * edge);
    const p = b.pts.geometry.attributes.position as BufferAttribute;
    b.list.forEach((x, i) => {
      rig.rel(x.obj.sys, null, v2).multiplyScalar(1 / PC);
      p.setXYZ(i, v2.x, v2.y, v2.z);
    });
    p.needsUpdate = true;
  }
}
const v1 = new Vector3();
const v2 = new Vector3();
