/** Idiomas de la web. El inglés es el de partida; el español se elige en la portada o con `?lang=es`. */
export type Lang = 'en' | 'es';
const KEY = 'errante-idioma';

/** Lo decide el guion de `index.html` antes de pintar; en las pruebas no hay documento. */
export const LANG: Lang = typeof document !== 'undefined' && document.documentElement.lang === 'es' ? 'es' : 'en';
export const LOCALE = LANG === 'es' ? 'es-GT' : 'en-US';

const twins = new Map<string, string>();
/** Texto en el idioma elegido. Los dos se escriben juntos para que nunca se separen. */
export function L(es: string, en: string): string {
  const [now, other] = LANG === 'es' ? [es, en] : [en, es];
  if (now !== other && now.length < 48) twins.set(now, other);
  return now;
}
/** El mismo nombre en el otro idioma: «Júpiter» también se encuentra buscando «Jupiter». */
export const twin = (s: string) => twins.get(s) ?? '';

/** Primera letra en mayúscula. */
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Dirección de esta misma vista en otro idioma. El inglés no lleva parámetro. */
export function langUrl(to: Lang): string {
  const u = new URL(location.href);
  if (to === 'es') u.searchParams.set('lang', 'es');
  else u.searchParams.delete('lang');
  return u.href;
}
/** Guarda el idioma para la próxima visita. */
export function remember(to: Lang) {
  try {
    localStorage.setItem(KEY, to);
  } catch {
    // Sin almacén, el idioma viaja solo en la dirección.
  }
}
export function setLang(to: Lang) {
  if (to === LANG) return;
  remember(to);
  const url = langUrl(to);
  if (url === location.href) location.reload();
  else location.replace(url);
}
