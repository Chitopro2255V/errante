import { L } from './lang';
import { bitmap } from './decode';
import DecodeWorker from './decode.worker?worker&inline';
import { Box2, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RedFormat, RepeatWrapping, RGBAFormat, SRGBColorSpace, Texture, Vector2, type WebGLRenderer } from 'three';

export type TexKind = 'color' | 'gray' | 'data' | 'ring';
interface Entry { tex: Texture; bytes: number; used: number }

/** Decodifica en otro hilo; si el navegador no lo permite, en el principal. */
class Decoder {
  private worker?: Worker;
  private jobs = new Map<number, { url: string; priority: RequestPriority; ok: (b: ImageBitmap | Promise<ImageBitmap>) => void; ko: (e: unknown) => void }>();
  private n = 0;
  constructor() {
    try {
      const w = new DecodeWorker();
      w.onmessage = ({ data }: MessageEvent<{ id: number; bmp?: ImageBitmap; error?: string }>) => {
        const j = this.jobs.get(data.id);
        this.jobs.delete(data.id);
        if (data.bmp) j?.ok(data.bmp);
        else j?.ko(new Error(data.error));
      };
      w.onerror = () => this.quit();
      this.worker = w;
    } catch {
      // Sin hilos aparte se sigue en este.
    }
  }
  private quit() {
    this.worker?.terminate();
    this.worker = undefined;
    for (const j of this.jobs.values()) j.ok(bitmap(j.url, j.priority));
    this.jobs.clear();
  }
  get(path: string, priority: RequestPriority): Promise<ImageBitmap> {
    const url = new URL(path, location.href).href;
    if (!this.worker) return bitmap(url, priority);
    return new Promise((ok, ko) => {
      const id = ++this.n;
      this.jobs.set(id, { url, priority, ok, ko });
      this.worker!.postMessage({ id, url, priority });
    });
  }
}
/** El siguiente cuadro; con la pestaña oculta no hay cuadros y basta un momento. */
const nextFrame = () =>
  new Promise<void>((go) => {
    const done = () => (clearTimeout(t), cancelAnimationFrame(f), go());
    const f = requestAnimationFrame(done);
    const t = setTimeout(done, 150);
  });

/** Carga perezosa con decodificación fuera del hilo principal y presupuesto de memoria de vídeo. */
export class Textures {
  private map = new Map<string, Entry>();
  private pending = new Map<string, Promise<Texture | null>>();
  private pinned = new Set<string>();
  frame = 0;
  loading = 0;
  /** Con la escena a la vista se sube un millón de puntos por cuadro; antes, ocho. */
  gentle = false;
  /** Puntos que aún caben en este cuadro. */
  private room = 0;
  private decoder = new Decoder();
  /** Las subidas van de una en una. */
  private line: Promise<unknown> = Promise.resolve();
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
  load(name: string, kind: TexKind, pin = false, priority: RequestPriority = 'auto'): Promise<Texture | null> {
    if (pin) this.pinned.add(name);
    const e = this.map.get(name);
    if (e) return Promise.resolve(e.tex);
    let p = this.pending.get(name);
    if (!p) {
      this.loading++;
      p = this.fetch(name, kind, priority)
        .catch((err) => (console.warn(L(`No se pudo cargar ${name}`, `Could not load ${name}`), err), null))
        .finally(() => {
          this.loading--;
          this.pending.delete(name);
        });
      this.pending.set(name, p);
    }
    return p;
  }

  private async fetch(name: string, kind: TexKind, priority: RequestPriority): Promise<Texture> {
    const bmp = await this.decoder.get(`/textures/${name}`, priority);
    const bytes = bmp.width * bmp.height * (kind === 'gray' ? 1 : 4) * 1.34;
    const up = this.line.then(() => this.upload(bmp, kind));
    this.line = up.catch(() => {});
    const t = await up;
    this.map.set(name, { tex: t, bytes, used: this.frame });
    this.evict();
    return t;
  }

  /** Sube la imagen por franjas, con un tope en cada cuadro: de una vez, un mapa de 8k detiene la página más de 100 ms. */
  private async upload(bmp: ImageBitmap, kind: TexKind): Promise<Texture> {
    const { width: w, height: h } = bmp;
    const t = new Texture({ width: w, height: h } as unknown as HTMLImageElement);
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
    // Primero solo se reserva el sitio; los niveles reducidos se calculan con la última franja.
    t.source.dataReady = false;
    t.needsUpdate = true;
    this.renderer.initTexture(t);
    const src = new Texture(bmp);
    const part = new Box2();
    const at = new Vector2();
    for (let y = 0; y < h; ) {
      if (this.room < w) await nextFrame(), (this.room = this.gentle ? 2 ** 20 : 2 ** 23);
      const n = Math.min(h - y, Math.floor(this.room / w));
      this.room -= n * w;
      part.min.set(0, y);
      part.max.set(w, y + n);
      t.generateMipmaps = y + n === h;
      this.renderer.copyTextureToTexture(src, t, part, at.set(0, y));
      y += n;
    }
    bmp.close();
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
