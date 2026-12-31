type Child = Node | string | null | undefined | false;
type Attrs = Record<string, string | number | boolean | undefined | ((e: never) => void)>;

/** Crea un elemento. `on…` registra eventos; `true` pone el atributo vacío. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (typeof v === 'function') el.addEventListener(k.slice(2), v as unknown as EventListener);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== undefined && v !== false) el.setAttribute(k, String(v));
  }
  el.append(...kids.filter((c): c is Node | string => !!c));
  return el;
}
const ICONS = {
  buscar: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  capas: '<path d="m12 4 8.5 4.5L12 13 3.5 8.5z"/><path d="m3.5 13 8.5 4.5 8.5-4.5"/>',
  ruta: '<circle cx="5.5" cy="18" r="2"/><circle cx="18.5" cy="6" r="2"/><path d="M7.5 18H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7.5" transform="translate(0 1)"/>',
  ayuda: '<circle cx="12" cy="12" r="8.2"/><path d="M12 11v5.5M12 7.4v.4"/>',
  cerrar: '<path d="m6 6 12 12M18 6 6 18"/>',
  pausa: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
  seguir: '<path d="M8 5.5v13l10.5-6.5z"/>',
  enlace: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.300l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>',
  volar: '<path d="M20.500 3.500 3.500 10.500l6.800 3.200 3.200 6.800z"/><path d="m10.300 13.700 4.200-4.200"/>',
  cielo: '<path d="M4.500 17.500 9 11l5.500 2L19 5.500"/><circle cx="4.500" cy="17.500" r="1.500"/><circle cx="9" cy="11" r="1.500"/><circle cx="14.500" cy="13" r="1.500"/><circle cx="19" cy="5.500" r="1.500"/>',
  mas: '<path d="M12 6.500v11M6.500 12h11"/>',
  menos: '<path d="M6.500 12h11"/>',
  volver: '<path d="M4.500 12a7.500 7.500 0 1 0 2.400-5.500"/><path d="M4 4v4.500h4.500"/>',
} as const;
export type Icon = keyof typeof ICONS;
export function icon(name: Icon): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
  return t.content.firstChild as SVGSVGElement;
}
/** Ficha al lado: escritorio, tableta apaisada o teléfono tumbado. La misma condición, al revés, está en la hoja de estilos. */
export const wide = () => matchMedia('(min-width: 860px), (min-width: 560px) and (max-height: 500px)').matches;
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
