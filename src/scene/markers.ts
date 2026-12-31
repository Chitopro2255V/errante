import { L } from '../core/lang';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, Scene, ShaderMaterial, Vector3 } from 'three';
import { dataUrl } from '../core/data';
import type { Obj } from '../core/types';
import { KPC, PC, dist, lightTime, logSmooth } from '../core/units';
import type { Ctx, Options } from './context';
import type { Pulsars } from './pulsar';
import type { StarSystems } from './systems';

type Key = 'exoplanets' | 'pulsars' | 'clusters';
interface Layer { key: Key; pos: Float32Array; pts: Points; u: { uCam: { value: Vector3 }; uA: { value: number }; uDpr: { value: number }; uC: { value: Color } }; pick: (i: number) => Obj }

/** Capas de catálogo sobre la Vía Láctea: exoplanetas, púlsares y cúmulos abiertos. */
export class Markers {
  readonly scene = new Scene();
  private layers: Layer[] = [];
  private clusters = new Map<number, Obj>();
  private cpos = new Float32Array(0);
  private cr = new Float32Array(0);
  cnames: string[] = [];
  constructor(private ctx: Ctx) {}
  async load(systems: StarSystems, pulsars: Pulsars) {
    const [b, m] = await Promise.all([fetch(dataUrl('clusters.bin')).then((r) => r.arrayBuffer()), fetch(dataUrl('clusters_meta.txt')).then((r) => r.text()), systems.ready]);
    const f = new Float32Array(b);
    const n = f.length / 4;
    this.cnames = m.trim().split('\n');
    this.cpos = new Float32Array(n * 3);
    this.cr = new Float32Array(n);
    for (let i = 0; i < n; i++) this.cpos.set(f.subarray(i * 4, i * 4 + 3), i * 3), (this.cr[i] = f[i * 4 + 3]);
    const ex = new Float32Array(systems.exo.length * 3);
    systems.exo.forEach((s, i) => ex.set(s[1], i * 3));
    this.add('exoplanets', ex, '#5fe0a8', (i) => systems.byExo(i));
    this.add('pulsars', pulsars.pos, '#d38cff', (i) => pulsars.byIndex(i));
    this.add('clusters', this.cpos, '#7cc4ff', (i) => this.cluster(i));
  }
  private add(key: Key, pos: Float32Array, color: string, pick: (i: number) => Obj) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    const u = { uCam: { value: new Vector3() }, uA: { value: 0 }, uDpr: { value: 1 }, uC: { value: new Color(color) } };
    const pts = new Points(g, new ShaderMaterial({
      vertexShader: 'uniform vec3 uCam; uniform float uDpr,uA; varying float vA; void main(){ vec3 r=position-uCam; float d=length(r); gl_Position=projectionMatrix*viewMatrix*vec4(r,1.); gl_PointSize=uDpr*clamp(2.2+260./d,2.6,8.); vA=uA*clamp(.42+90./d,.42,1.)*smoothstep(.02,2.,d); }',
      fragmentShader: 'uniform vec3 uC; varying float vA; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>1.) discard; float a=smoothstep(1.,.7,r)*mix(.35,1.,smoothstep(.45,.75,r)); gl_FragColor=vec4(uC*a*vA,0.); }',
      uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    }));
    pts.frustumCulled = false;
    this.scene.add(pts);
    this.layers.push({ key, pos, pts, u, pick });
  }
  private cluster(i: number): Obj {
    let o = this.clusters.get(i);
    if (o) return o;
    const pos = new Vector3().fromArray(this.cpos, i * 3).multiplyScalar(PC);
    const D = pos.length();
    const name = this.cnames[i].replace(/_/g, ' ');
    const R = Math.max(this.cr[i], 1) * PC;
    o = {
      id: `cumulo-${this.cnames[i].toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name, kind: 'cúmulo', sys: pos, loc: new Vector3(), radius: R, view: 5, near: 0.05, up: new Vector3(0, 1, 0), color: '#9fd0ff', arrive: { elev: 15 }, label: { prio: 38, max: 900 * PC, min: 0 },
      info: () => ({
        tagline: L('Cúmulo abierto', 'Open cluster'), body: [L('Un grupo de estrellas nacidas de la misma nube. La gravedad las mantiene juntas unos cientos de millones de años; después se dispersan por la galaxia, como probablemente ocurrió con las hermanas del Sol.', 'A group of stars born from the same cloud. Gravity keeps them together for a few hundred million years; after that they scatter across the galaxy, as probably happened to the Sun\'s siblings.')],
        facts: [[L('Distancia', 'Distance'), dist(D)], [L('Radio que contiene la mitad de sus estrellas', 'Radius containing half of its stars'), dist(this.cr[i] * PC)], [L('La luz que vemos salió hace', 'The light we see left'), lightTime(D)]], related: ['pleyades', 'via-lactea'], note: L('Se muestran las estrellas de catálogo que hay en la zona; la mayoría de los miembros del cúmulo son demasiado tenues para figurar en él.', 'What you see are the catalog stars in the area; most members of the cluster are too faint to be listed in it.'),
      }),
    };
    this.clusters.set(i, o);
    return o;
  }
  byId(id: string): Obj | undefined {
    if (!id.startsWith('cumulo-')) return undefined;
    const i = this.cnames.findIndex((n) => `cumulo-${n.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` === id);
    return i >= 0 ? this.cluster(i) : undefined;
  }
  clusterAt = (i: number) => this.cluster(i);
  update() {
    const { rig, opt, dpr, starDim } = this.ctx;
    rig.abs(v1);
    const D = v1.length();
    for (const l of this.layers) {
      l.u.uA.value = opt[l.key as keyof Options] ? (1 - logSmooth(70 * KPC, 260 * KPC, D)) * logSmooth(0.02 * PC, 3 * PC, rig.dist) * (0.35 + 0.65 * starDim) : 0;
      l.pts.visible = l.u.uA.value > 0.01;
      l.u.uCam.value.copy(v1).multiplyScalar(1 / PC);
      l.u.uDpr.value = dpr;
    }
  }
  pick(dir: Vector3, tol: number): Obj | null {
    let best: (() => Obj) | null = null;
    let s = tol;
    for (const l of this.layers) {
      if (!l.pts.visible) continue;
      const c = l.u.uCam.value;
      for (let i = 0; i < l.pos.length / 3; i++) {
        const x = l.pos[i * 3] - c.x, y = l.pos[i * 3 + 1] - c.y, z = l.pos[i * 3 + 2] - c.z;
        const dot = x * dir.x + y * dir.y + z * dir.z;
        if (dot <= 0) continue;
        const a = Math.acos(Math.min(1, dot / Math.sqrt(x * x + y * y + z * z)));
        if (a < s) (s = a), (best = () => l.pick(i));
      }
    }
    return best ? best() : null;
  }
}
const v1 = new Vector3();
