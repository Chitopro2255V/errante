import {
  AddEquation, BufferGeometry, CustomBlending, Float32BufferAttribute, HalfFloatType, LinearFilter, Mesh, NoBlending, OneFactor,
  OneMinusSrcAlphaFactor, OrthographicCamera, RGBAFormat, Scene, ShaderMaterial, Vector2, WebGLRenderTarget, type IUniform, type Texture, type WebGLRenderer,
} from 'three';
import { FULLSCREEN_VERT } from './glsl';

const tri = new BufferGeometry();
tri.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
tri.setAttribute('uv', new Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const ortho = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

/** Desplazamiento del centro de la vista (NDC), compartido por todos los pases que trazan rayos. */
export const VIEW_SHIFT = { value: new Vector2() };

/** Pase a pantalla completa. */
export class FullPass {
  readonly scene = new Scene();
  readonly mat: ShaderMaterial;
  constructor(fragmentShader: string, uniforms: Record<string, IUniform>, opts: { blend?: 'add' | 'premul'; defines?: Record<string, unknown> } = {}) {
    if (fragmentShader.includes('uShift')) uniforms.uShift = VIEW_SHIFT;
    this.mat = new ShaderMaterial({
      vertexShader: FULLSCREEN_VERT, fragmentShader, uniforms, defines: opts.defines ?? {}, depthTest: false, depthWrite: false, toneMapped: false,
      blending: opts.blend ? CustomBlending : NoBlending, transparent: !!opts.blend, premultipliedAlpha: true,
      blendEquation: AddEquation, blendSrc: OneFactor, blendDst: opts.blend === 'add' ? OneFactor : OneMinusSrcAlphaFactor,
      blendSrcAlpha: OneFactor, blendDstAlpha: opts.blend === 'add' ? OneFactor : OneMinusSrcAlphaFactor,
    });
    const m = new Mesh(tri, this.mat);
    m.frustumCulled = false;
    this.scene.add(m);
  }
  render(r: WebGLRenderer, target: WebGLRenderTarget | null) {
    r.setRenderTarget(target);
    r.render(this.scene, ortho);
  }
}

const rt = (w: number, h: number, samples = 0, depth = false) =>
  new WebGLRenderTarget(w, h, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, samples, depthBuffer: depth, generateMipmaps: false });

const LEVELS = 6;

export class Post {
  readonly hdr: WebGLRenderTarget;
  /** Objetivo de media resolución para volúmenes (galaxias y nebulosas). */
  readonly vol: WebGLRenderTarget;
  private down: WebGLRenderTarget[] = [];
  private up: WebGLRenderTarget[] = [];
  private size = new Vector2(1, 1);
  private pDown: FullPass;
  private pUp: FullPass;
  private pOut: FullPass;
  private pVol: FullPass;
  exposure = 1;
  bloom = 0.085;
  fade = 1;

  constructor(samples: number, private volScale: number) {
    this.hdr = rt(1, 1, samples, true);
    this.vol = rt(1, 1);
    for (let i = 0; i < LEVELS; i++) {
      this.down.push(rt(1, 1));
      this.up.push(rt(1, 1));
    }
    this.pDown = new FullPass(
      /* glsl */ `
      uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst; varying vec2 vUv;
      vec3 s(vec2 o){ vec3 c=texture2D(tSrc,vUv+o*uTexel).rgb; c=min(c,vec3(60.)); if(uFirst>.5){ c/=1.+max(c.r,max(c.g,c.b))*.12; } return c; }
      void main(){
        vec3 e=s(vec2(0)), a=s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1));
        vec3 b=s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)), c=s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2));
        gl_FragColor=vec4(e*.125+a*.125+b*.0625+c*.03125,1.);
      }`,
      { tSrc: { value: null }, uTexel: { value: new Vector2() }, uFirst: { value: 0 } },
    );
    this.pUp = new FullPass(
      /* glsl */ `
      uniform sampler2D tLow,tHigh; uniform vec2 uTexel; uniform float uSpread; varying vec2 vUv;
      vec3 s(float x,float y){ return texture2D(tLow,vUv+vec2(x,y)*uTexel).rgb; }
      void main(){
        vec3 l=s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.)+2.*(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))+4.*s(0.,0.);
        gl_FragColor=vec4(texture2D(tHigh,vUv).rgb+l/16.*uSpread,1.);
      }`,
      { tLow: { value: null }, tHigh: { value: null }, uTexel: { value: new Vector2() }, uSpread: { value: 0.82 } },
    );
    this.pOut = new FullPass(
      /* glsl */ `
      uniform sampler2D tHdr,tBloom; uniform float uExp,uBloom,uFade,uSeed; uniform vec2 uRes; varying vec2 vUv;
      // Curva neutra (Khronos PBR Neutral): conserva el color saturado y comprime solo las altas luces.
      vec3 neutral(vec3 c){
        const float s=.76, d=.15;
        float x=min(c.r,min(c.g,c.b)), o=x<.08?x-6.25*x*x:.04; c-=o;
        float p=max(c.r,max(c.g,c.b)); if(p<s) return c;
        float k=1.-s, n=1.-k*k/(p+k-s); c*=n/p; float g=1.-1./(d*(p-n)+1.);
        return mix(c,vec3(n),g);
      }
      float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){
        vec3 c=texture2D(tHdr,vUv).rgb+texture2D(tBloom,vUv).rgb*uBloom;
        vec2 q=(vUv-.5)*vec2(min(uRes.x/uRes.y,1.8),1.);
        c*=1.-.22*smoothstep(.45,1.15,length(q));
        c=neutral(max(c,0.)*uExp)*uFade;
        c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
        // Tramado triangular: elimina las bandas en los degradados oscuros.
        float n=ign(gl_FragCoord.xy+uSeed), m=ign(gl_FragCoord.yx+uSeed+17.);
        gl_FragColor=vec4(c+(n+m-1.)/255.,1.);
      }`,
      { tHdr: { value: null }, tBloom: { value: null }, uExp: { value: 1 }, uBloom: { value: 0 }, uFade: { value: 1 }, uSeed: { value: 0 }, uRes: { value: new Vector2() } },
    );
    this.pVol = new FullPass(
      /* glsl */ `uniform sampler2D tVol; uniform vec2 uTexel; uniform float uSoft; varying vec2 vUv;
      void main(){
        if(uSoft<.01){ gl_FragColor=texture2D(tVol,vUv); return; }
        // Dentro de una galaxia el ruido de muestreo se nota: se promedia con los vecinos.
        vec2 a=uTexel*uSoft*vec2(1.3,.5), b=uTexel*uSoft*vec2(-.5,1.3);
        vec4 c=texture2D(tVol,vUv)*.24+(texture2D(tVol,vUv+a)+texture2D(tVol,vUv-a)+texture2D(tVol,vUv+b)+texture2D(tVol,vUv-b))*.13;
        a*=1.9; b*=1.9; gl_FragColor=c+(texture2D(tVol,vUv+a)+texture2D(tVol,vUv-a)+texture2D(tVol,vUv+b)+texture2D(tVol,vUv-b))*.06;
      }`,
      { tVol: { value: this.vol.texture }, uTexel: { value: new Vector2() }, uSoft: { value: 0 } },
      { blend: 'premul' },
    );
  }

  resize(w: number, h: number) {
    if (this.size.x === w && this.size.y === h) return;
    this.size.set(w, h);
    this.hdr.setSize(w, h);
    this.vol.setSize(Math.max(1, Math.round(w * this.volScale)), Math.max(1, Math.round(h * this.volScale)));
    for (let i = 0; i < LEVELS; i++) {
      const W = Math.max(1, w >> (i + 1));
      const H = Math.max(1, h >> (i + 1));
      this.down[i].setSize(W, H);
      this.up[i].setSize(W, H);
    }
  }
  /** soft: suavizado, 0 fuera de las galaxias y 1 dentro. */
  compositeVolumes(r: WebGLRenderer, soft = 0) {
    const u = this.pVol.mat.uniforms;
    u.uTexel.value.set(1 / this.vol.width, 1 / this.vol.height);
    u.uSoft.value = soft;
    this.pVol.render(r, this.hdr);
  }
  clearVolumes(r: WebGLRenderer) {
    r.setRenderTarget(this.vol);
    r.setClearColor(0x000000, 0);
    r.clear(true, false, false);
    r.setClearColor(0x000000, 1);
  }
  finish(r: WebGLRenderer, seed: number) {
    let src: Texture = this.hdr.texture;
    let tw = this.size.x;
    let th = this.size.y;
    for (let i = 0; i < LEVELS; i++) {
      const u = this.pDown.mat.uniforms;
      u.tSrc.value = src;
      u.uTexel.value.set(1 / tw, 1 / th);
      u.uFirst.value = i === 0 ? 1 : 0;
      this.pDown.render(r, this.down[i]);
      src = this.down[i].texture;
      tw = this.down[i].width;
      th = this.down[i].height;
    }
    let low = this.down[LEVELS - 1];
    for (let i = LEVELS - 2; i >= 0; i--) {
      const u = this.pUp.mat.uniforms;
      u.tLow.value = low.texture;
      u.tHigh.value = this.down[i].texture;
      u.uTexel.value.set(1 / low.width, 1 / low.height);
      this.pUp.render(r, this.up[i]);
      low = this.up[i];
    }
    const o = this.pOut.mat.uniforms;
    o.tHdr.value = this.hdr.texture;
    o.tBloom.value = low.texture;
    o.uExp.value = this.exposure;
    o.uBloom.value = this.bloom;
    o.uFade.value = this.fade;
    o.uSeed.value = seed;
    o.uRes.value.copy(this.size);
    this.pOut.render(r, null);
  }
}
