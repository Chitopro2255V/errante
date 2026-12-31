import { L } from '../core/lang';
import { AdditiveBlending, BufferAttribute, BufferGeometry, ConeGeometry, DoubleSide, Group, LineSegments, Mesh, Quaternion, Scene, ShaderMaterial, Vector3 } from 'three';
import { dataUrl } from '../core/data';
import { basisFor, radec } from '../core/frames';
import { LOGDEPTH_FRAG, LOGDEPTH_VERT, NOISE } from '../core/glsl';
import type { Fact, Obj } from '../core/types';
import { PC, dist, hash, lightTime, logSmooth, num, rng } from '../core/units';
import { PULSARS } from '../data/deep';
import type { Ctx } from './context';
import { StarView } from './star';

interface Pulsar { obj: Obj; P: number; magnetar: boolean; seed: number }
const RNS = 12;

/** Estrella de neutrones con haces de radiación y campo magnético dipolar. */
class PulsarView {
  readonly group = new Group();
  readonly star: StarView;
  private spin = new Group();
  private tilt = new Group();
  private u = { uTime: { value: 0 }, uA: { value: 1 }, uK: { value: 1 } };
  constructor(p: Pulsar) {
    this.star = new StarView({ T: p.magnetar ? 26000 : 32000, radius: RNS, lum: 1e-3, seed: p.seed % 9, spots: 0 });
    this.star.u.uGranule.value = 5;
    const beam = new ConeGeometry(1, 1, 72, 24, true).translate(0, -0.5, 0).rotateX(Math.PI);
    for (const s of [1, -1]) {
      const m = new Mesh(beam, new ShaderMaterial({
        vertexShader: `${LOGDEPTH_VERT} varying float vY; varying vec3 vN,vV; varying vec2 vA; void main(){ vY=position.y; vA=normalize(position.xz+1e-6); vec4 v=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-v.xyz); gl_Position=projectionMatrix*v; LOGDEPTH }`,
        fragmentShader: `${LOGDEPTH_FRAG} ${NOISE} uniform float uTime,uA,uK; varying float vY; varying vec3 vN,vV; varying vec2 vA; void main(){ LOGDEPTH float e=pow(abs(dot(vN,vV)),1.5); float n=.6+.8*fbm3(vec3(vA*2.2,vY*9.-uTime*2.4)); float a=e*n*pow(1.-vY,2.2)*(.12+.88*exp(-vY*5.))*smoothstep(0.,.012,vY)*uA; gl_FragColor=vec4(mix(vec3(.30,.55,1.),vec3(.72,.42,1.),uK)*a*2.1,0.); }`,
        uniforms: { ...this.u, uK: { value: p.magnetar ? 1 : 0 } }, side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
      }));
      m.scale.set(RNS * 5.2, s * RNS * 46, RNS * 5.2);
      m.renderOrder = 4;
      m.frustumCulled = false;
      this.tilt.add(m);
    }
    const pts: number[] = [];
    for (const L of [2.2, 3.6, 6, 10]) for (let k = 0; k < 10; k++) {
      const ph = (k / 10) * Math.PI * 2 + L;
      const t0 = Math.asin(Math.sqrt(1 / L));
      let prev: number[] | null = null;
      for (let i = 0; i <= 48; i++) {
        const th = t0 + ((Math.PI - 2 * t0) * i) / 48;
        const r = L * Math.sin(th) ** 2;
        const c = [r * Math.sin(th) * Math.cos(ph), r * Math.cos(th), r * Math.sin(th) * Math.sin(ph)];
        if (prev) pts.push(...prev, ...c);
        prev = c;
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
    const lines = new LineSegments(g, new ShaderMaterial({
      vertexShader: `${LOGDEPTH_VERT} varying float vR; void main(){ vR=length(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); LOGDEPTH }`,
      fragmentShader: `${LOGDEPTH_FRAG} uniform float uTime,uA,uK; varying float vR; void main(){ LOGDEPTH float w=.55+.45*sin(vR*3.-uTime*3.); gl_FragColor=vec4(mix(vec3(.24,.5,1.),vec3(.9,.34,.9),uK)*uA*w*(.55/(1.+vR*.18)),0.); }`,
      uniforms: { ...this.u, uK: { value: p.magnetar ? 1 : 0 } }, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    }));
    lines.scale.setScalar(RNS);
    lines.frustumCulled = false;
    this.tilt.add(lines);
    this.tilt.rotation.z = 0.62;
    this.spin.add(this.tilt);
    this.group.add(this.spin);
  }
  update(ctx: Ctx, rel: Vector3, up: Vector3, pxR: number, P: number) {
    const { clock, w, h } = ctx;
    this.star.update(rel, RNS, pxR, clock.real, w, h);
    this.group.position.copy(rel);
    this.group.quaternion.copy(q.setFromUnitVectors(Y, up));
    // El giro real es demasiado rápido para una pantalla: se muestra a cámara lenta.
    this.spin.rotation.y = (clock.real / Math.max(2.4, P)) * Math.PI * 2;
    this.u.uTime.value = clock.real;
    this.u.uA.value = logSmooth(0.05, 1.2, pxR);
    this.group.visible = this.u.uA.value > 0.01;
  }
  dispose() {
    this.star.dispose();
    this.group.traverse((o) => {
      if (o instanceof Mesh || o instanceof LineSegments) (o.material as ShaderMaterial).dispose();
    });
  }
}
const Y = new Vector3(0, 1, 0);
const q = new Quaternion();
const v1 = new Vector3();

export class Pulsars {
  readonly scene = new Scene();
  readonly featured: Obj[] = [];
  private map = new Map<Obj, Pulsar>();
  private live: { p: Pulsar; v: PulsarView } | null = null;
  names: [string, number][] = [];
  pos = new Float32Array(0);
  constructor(private ctx: Ctx) {
    for (const d of PULSARS) this.featured.push(this.make(d.id, d.name, radec(d.at[0], d.at[1]).multiplyScalar(d.at[2] * PC), d.P, d.tagline, d.body, d.prio, d.alias, d.related, d.magnetar));
  }
  async load() {
    const [b, m] = await Promise.all([fetch(dataUrl('pulsars.bin')).then((r) => r.arrayBuffer()), fetch(dataUrl('pulsars_meta.txt')).then((r) => r.text())]);
    this.pos = new Float32Array(b);
    this.names = m.trim().split('\n').map((l) => [l.split('|')[0], +l.split('|')[1]]);
  }
  private make(id: string, name: string, pos: Vector3, P: number, tagline: string, body: string[], prio: number, alias?: string, related?: string[], magnetar = false): Obj {
    const D = pos.length();
    const r = rng(hash(id));
    const [a, b] = basisFor(pos.clone().normalize());
    const up = a.multiplyScalar(r() - 0.5).addScaledVector(b, 0.8).normalize();
    const obj: Obj = {
      id, name, kind: 'púlsar', sys: pos, loc: new Vector3(), radius: RNS, view: 15, near: 1.4, up, color: magnetar ? '#d9a0ff' : '#9cc2ff', alias, arrive: { elev: 14 }, label: { prio, max: prio > 50 ? 1200 * PC : 60 * PC, min: 0 },
      info: () => ({
        tagline, body, related: related ?? ['pulsar-del-cangrejo'],
        facts: [[L('Periodo de rotación', 'Rotation period'), P < 1 ? `${num(P * 1000, 4)} ms` : `${num(P, 4)} s`], [L('Vueltas por segundo', 'Turns per second'), num(1 / P, 3)], [L('Distancia', 'Distance'), dist(D)], [L('La luz que vemos salió hace', 'The light we see left'), lightTime(D)], [L('Radio', 'Radius'), '≈ 12 km'], [L('Masa típica', 'Typical mass'), L('1.4 soles', '1.4 Suns')]] as Fact[],
        note: L('El giro se muestra a cámara lenta. Los haces y las líneas de campo magnético son invisibles al ojo; aquí se dibujan para entender la geometría.', 'The spin is shown in slow motion. The beams and magnetic field lines are invisible to the eye; they are drawn here to make the geometry clear.'),
      }),
    };
    this.map.set(obj, { obj, P, magnetar, seed: hash(id) });
    return obj;
  }
  byIndex(i: number): Obj {
    const [n, P] = this.names[i];
    const id = `psr-${n.toLowerCase().replace(/\+/g, 'p').replace(/[^a-z0-9]+/g, '-')}`;
    for (const o of this.map.keys()) if (o.id === id) return o;
    return this.make(id, `PSR ${n.replace(/_P$/, '')}`, new Vector3().fromArray(this.pos, i * 3).multiplyScalar(PC), P || 1, P < 0.03 ? L('Púlsar de milisegundos', 'Millisecond pulsar') : L('Púlsar', 'Pulsar'), [P < 0.03 ? L('Una estrella de neutrones vieja que volvió a acelerar robando gas a una compañera. Es un reloj tan preciso como los atómicos.', 'An old neutron star that sped up again by stealing gas from a companion. It keeps time as precisely as an atomic clock.') : L('El núcleo colapsado de una estrella masiva. Sus haces de radio barren el espacio como un faro, y cada vez que uno apunta hacia aquí registramos un pulso.', 'The collapsed core of a massive star. Its radio beams sweep through space like a lighthouse, and every time one points our way we record a pulse.')], 40);
  }
  byId(id: string): Obj | undefined {
    for (const o of this.map.keys()) if (o.id === id) return o;
    const i = this.names.findIndex(([n]) => `psr-${n.toLowerCase().replace(/\+/g, 'p').replace(/[^a-z0-9]+/g, '-')}` === id);
    return i >= 0 ? this.byIndex(i) : undefined;
  }
  update() {
    const { rig, px } = this.ctx;
    const p = this.map.get(rig.focus) ?? (rig.flight ? this.map.get(rig.flight.from.obj) : undefined);
    if (this.live && this.live.p !== p) {
      this.scene.remove(this.live.v.star.group, this.live.v.group);
      this.live.v.dispose();
      this.live = null;
    }
    this.scene.visible = !!p;
    if (!p) return;
    if (!this.live) {
      this.live = { p, v: new PulsarView(p) };
      this.scene.add(this.live.v.star.group, this.live.v.group);
    }
    rig.relObj(p.obj, v1);
    this.live.v.update(this.ctx, v1, p.obj.up, (RNS / v1.length()) * px, p.P);
  }
}
