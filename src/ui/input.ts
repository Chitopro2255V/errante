import type { Engine } from '../engine';

export interface Handlers { tap: (x: number, y: number, el: HTMLElement, coarse: boolean) => void; double: (x: number, y: number, el: HTMLElement, coarse: boolean) => void; hover: (x: number, y: number) => void; leave: () => void; move: () => void; gear: (d: number, pinch: boolean) => void }

/** Ratón, lápiz y dedos sobre la escena. */
export function bindInput(e: Engine, stage: HTMLElement, on: Handlers) {
  const { rig } = e;
  const pts = new Map<number, { x: number; y: number }>();
  let moved = 0;
  let look = false;
  let gap = 0;
  let mid = { x: 0, y: 0 };
  let lastTap = 0;
  let lx = 0;
  let ly = 0;
  let multi = false;
  let hoverAt = 0;
  const pair = () => {
    const [a, b] = [...pts.values()];
    return { gap: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  };
  stage.addEventListener('contextmenu', (ev) => ev.preventDefault());
  stage.addEventListener('pointerdown', (ev) => {
    stage.setPointerCapture(ev.pointerId);
    pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pts.size === 1) (moved = 0), (multi = false), (look = ev.button === 2 || ev.shiftKey);
    if (pts.size === 2) ({ gap, mid } = pair()), (multi = true);
    rig.idle = 0;
    on.leave();
  });
  stage.addEventListener('pointermove', (ev) => {
    const p = pts.get(ev.pointerId);
    if (!p) {
      if (ev.pointerType === 'mouse' && performance.now() - hoverAt > 70) (hoverAt = performance.now()), on.hover(ev.clientX, ev.clientY);
      return;
    }
    const dx = ev.clientX - p.x;
    const dy = ev.clientY - p.y;
    p.x = ev.clientX;
    p.y = ev.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) {
      if (moved < 4) return;
      stage.classList.add('arrastra');
      look ? rig.look(dx, dy) : rig.drag(dx, dy);
      on.move();
    } else if (pts.size === 2) {
      const n = pair();
      if (gap > 0 && n.gap > 0) rig.free ? on.gear(Math.log(n.gap / gap), true) : rig.zoom(Math.log(gap / n.gap) * 1.5);
      rig.look((n.mid.x - mid.x) * 0.9, (n.mid.y - mid.y) * 0.9);
      gap = n.gap;
      mid = n.mid;
      on.move();
    }
  });
  const up = (ev: PointerEvent) => {
    if (!pts.delete(ev.pointerId)) return;
    if (pts.size) return;
    stage.classList.remove('arrastra');
    rig.idle = 0;
    if (ev.type === 'pointercancel' || multi || moved >= 8 || ev.button === 2) return;
    const el = (document.elementFromPoint(ev.clientX, ev.clientY) ?? stage) as HTMLElement;
    const now = performance.now();
    const coarse = ev.pointerType !== 'mouse';
    if (now - lastTap < 360 && Math.hypot(ev.clientX - lx, ev.clientY - ly) < 26) {
      lastTap = 0;
      on.double(ev.clientX, ev.clientY, el, coarse);
    } else {
      lastTap = now;
      lx = ev.clientX;
      ly = ev.clientY;
      on.tap(ev.clientX, ev.clientY, el, coarse);
    }
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  stage.addEventListener('pointerleave', () => on.leave());
  stage.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    const k = ev.deltaMode === 1 ? 18 : ev.deltaMode === 2 ? 300 : 1;
    // El pellizco del trackpad llega como rueda con Ctrl y pasos pequeños.
    const d = Math.max(-160, Math.min(160, ev.deltaY * k));
    if (rig.free) on.gear(-d * (ev.ctrlKey ? 0.006 : 0.0012), false);
    else rig.zoom(d * (ev.ctrlKey ? 0.012 : 0.0021));
    on.move();
  }, { passive: false });
}
