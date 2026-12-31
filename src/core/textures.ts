import { L } from './lang';
import { ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RedFormat, RepeatWrapping, RGBAFormat, SRGBColorSpace, Texture, type WebGLRenderer } from 'three';

export type TexKind = 'color' | 'gray' | 'data' | 'ring';
interface Entry { tex: Texture; bytes: number; used: number }

/** Carga perezosa con decodificación fuera del hilo principal y presupuesto de memoria de vídeo. */
export class Textures {
  private map = new Map<string, Entry>();
  private pending = new Map<string, Promise<Texture | null>>();
  private pinned = new Set<string>();
  frame = 0;
  loading = 0;
  constructor(
    private renderer: WebGLRenderer,
    private budget: number,
  ) {}

  has(name: string) {
    return this.map.has(name);
  }
  /** Devuelve la textura si ya está lista y la marca como usada. */
  peek(name: string): Texture | null {
    const e = this.map.get(name);
    if (!e) return null;
    e.used = this.frame;
    return e.tex;
  }
  load(name: string, kind: TexKind, pin = false): Promise<Texture | null> {
    if (pin) this.pinned.add(name);
    const e = this.map.get(name);
    if (e) return Promise.resolve(e.tex);
    let p = this.pending.get(name);
    if (!p) {
      this.loading++;
      p = this.fetch(name, kind)
        .catch((err) => (console.warn(L(`No se pudo cargar ${name}`, `Could not load ${name}`), err), null))
        .finally(() => {
          this.loading--;
          this.pending.delete(name);
        });
      this.pending.set(name, p);
    }
    return p;
  }

  private async fetch(name: string, kind: TexKind): Promise<Texture> {
    const url = `/textures/${name}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const bmp = await createImageBitmap(await res.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const t = new Texture(bmp);
    t.flipY = false;
    t.colorSpace = kind === 'color' ? SRGBColorSpace : NoColorSpace;
    t.format = kind === 'gray' ? RedFormat : RGBAFormat;
    t.wrapS = kind === 'ring' ? ClampToEdgeWrapping : RepeatWrapping;
    t.wrapT = ClampToEdgeWrapping;
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    t.generateMipmaps = true;
    if (kind === 'gray') t.unpackAlignment = 1;
    t.needsUpdate = true;
    this.renderer.initTexture(t);
    const bytes = bmp.width * bmp.height * (kind === 'gray' ? 1 : 4) * 1.34;
    this.map.set(name, { tex: t, bytes, used: this.frame });
    bmp.close();
    this.evict();
    return t;
  }

  private evict() {
    let total = 0;
    for (const e of this.map.values()) total += e.bytes;
    if (total < this.budget) return;
    const old = [...this.map.entries()].filter(([n, e]) => !this.pinned.has(n) && e.used < this.frame - 120).sort((a, b) => a[1].used - b[1].used);
    for (const [n, e] of old) {
      if (total < this.budget) break;
      e.tex.dispose();
      this.map.delete(n);
      total -= e.bytes;
    }
  }
}
