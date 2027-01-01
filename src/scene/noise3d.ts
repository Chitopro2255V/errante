import { GLSL3, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, RGBAFormat, Scene, UnsignedByteType, WebGL3DRenderTarget, type Data3DTexture, type WebGLRenderer } from 'three';

const N = 64;
/** Capas que se dibujan en cada cuadro. */
const PER_FRAME = 8;

/** Textura 3D periódica con cuatro ruidos: fbm de gradiente, crestas, celular y fbm fino. Se genera en la GPU al arrancar. */
class Noise {
  readonly scene = new Scene();
  readonly mat;
  private rt = new WebGL3DRenderTarget(N, N, N, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  private z = { value: 0 };
  private k = 0;
  private cam = new OrthographicCamera();
  constructor() {
    const t = this.rt.texture;
    t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
    this.mat = material(this.z);
    const m = new Mesh(new PlaneGeometry(2, 2), this.mat);
    m.frustumCulled = false;
    this.scene.add(m);
  }
  /** La textura, o `null` si aún no está completa. */
  get texture() {
    return this.k === N ? (this.rt.texture as Data3DTexture) : null;
  }
  grow(r: WebGLRenderer) {
    for (let n = 0; n < PER_FRAME && this.k < N; n++) {
      this.z.value = (this.k + 0.5) / N;
      r.setRenderTarget(this.rt, this.k++);
      r.render(this.scene, this.cam);
    }
    return true;
  }
}
export const noise = new Noise();

function material(z: { value: number }) {
  return new RawShaderMaterial({
    glslVersion: GLSL3, depthTest: false, depthWrite: false,
    vertexShader: 'in vec3 position; out vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: /* glsl */ `precision highp float; in vec2 v; out vec4 o; uniform float z;
      vec3 h3(vec3 p,float n){ p=mod(p,n); p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
      float g(vec3 x,float n){ vec3 i=floor(x),f=x-i,u=f*f*f*(f*(f*6.-15.)+10.);
        #define G(a) dot(normalize(h3(i+a,n)*2.-1.+1e-4),f-a)
        return mix(mix(mix(G(vec3(0,0,0)),G(vec3(1,0,0)),u.x),mix(G(vec3(0,1,0)),G(vec3(1,1,0)),u.x),u.y),mix(mix(G(vec3(0,0,1)),G(vec3(1,0,1)),u.x),mix(G(vec3(0,1,1)),G(vec3(1,1,1)),u.x),u.y),u.z); }
      float w(vec3 x,float n){ vec3 i=floor(x),f=x-i; float m=9.; for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){ vec3 q=vec3(a,b,c); vec3 r=q+h3(i+q+19.,n)-f; m=min(m,dot(r,r)); } return sqrt(m); }
      void main(){ vec3 p=vec3(v,z);
        float a=0.,b=0.,s=.5,n=4.; for(int k=0;k<4;k++){ float q=g(p*n,n); a+=s*q; b+=s*(1.-2.2*abs(g(p*n+7.,n))); s*=.5; n*=2.; }
        float c=1.-(w(p*4.,4.)*.62+w(p*8.,8.)*.27+w(p*16.,16.)*.11)*1.05;
        float d=0.; s=.5; n=8.; for(int k=0;k<3;k++){ d+=s*g(p*n+3.,n); s*=.55; n*=2.; }
        o=clamp(vec4(.5+a*1.05,b,c,.5+d*1.05),0.,1.); }`,
    uniforms: { z },
  });
}
