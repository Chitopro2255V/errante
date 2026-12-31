import { AdditiveBlending, BufferAttribute, BufferGeometry, LineSegments, Scene, ShaderMaterial, Vector3 } from 'three';
import { rng } from '../core/units';
import type { Ctx } from './context';

const v = new Vector3();

/** Motas que pasan junto a la nave en vuelo libre: sin ellas, en el vacío no se nota el movimiento. */
export class Streaks {
  readonly scene = new Scene();
  enabled = true;
  private u = { uO: { value: new Vector3() }, uV: { value: new Vector3() }, uA: { value: 0 } };
  constructor(private ctx: Ctx) {
    const n = 420;
    const r = rng(4);
    const p = new Float32Array(n * 6);
    const e = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const a = [r(), r(), r()];
      const s = r();
      p.set([...a, ...a], i * 6);
      e.set([0, s, 1, s], i * 4);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setAttribute('aE', new BufferAttribute(e, 2));
    const m = new LineSegments(g, new ShaderMaterial({
      vertexShader: /* glsl */ `
      attribute vec2 aE; uniform vec3 uO,uV; uniform float uA; varying float vA;
      void main(){
        vec3 p=(fract(position-uO)-.5)*2.; float d=length(p); p-=uV*aE.x;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        vA=uA*(1.-aE.x)*smoothstep(1.,.55,d)*smoothstep(.02,.16,d)*(.25+.75*aE.y);
      }`,
      fragmentShader: 'varying float vA; void main(){ gl_FragColor=vec4(vec3(.62,.74,1.)*vA,0.); }',
      uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    }));
    m.frustumCulled = false;
    this.scene.add(m);
    this.scene.visible = false;
  }
  /** `room`: escala con la que se mide el avance (km). */
  update(room: number) {
    const { rig, dt } = this.ctx;
    const on = this.enabled && rig.free && room > 0;
    const s = on ? rig.vel.length() / room : 0;
    this.u.uA.value += ((on ? 0.42 * Math.min(1, s / 0.6) : 0) - this.u.uA.value) * (1 - Math.exp(-dt * 5));
    this.scene.visible = this.u.uA.value > 0.004;
    if (!this.scene.visible || !on) return;
    // A mucha velocidad el paso por cuadro se limita para que las motas no parpadeen.
    const step = Math.min(s, 2.4) * 0.5;
    v.copy(rig.vel).normalize();
    const o = this.u.uO.value.addScaledVector(v, step * dt);
    o.set(o.x % 1, o.y % 1, o.z % 1);
    this.u.uV.value.copy(v).multiplyScalar(-0.035 * Math.min(s, 6));
  }
}
