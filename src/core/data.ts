/** Ruta de un catálogo. El número cambia con los datos: así nunca se mezclan archivos de dos versiones en la caché. */
export const dataUrl = (name: string) => `/data/${name}?v=3`;
/** Pide un catálogo. En la portada, los mapas de la Tierra van antes. */
export const catalog = (name: string, priority: RequestPriority = location.hash.length > 1 ? 'auto' : 'low') => fetch(dataUrl(name), { priority });
