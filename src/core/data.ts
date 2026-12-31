/** Ruta de un catálogo. El número cambia con los datos: así nunca se mezclan archivos de dos versiones en la caché. */
export const dataUrl = (name: string) => `/data/${name}?v=2`;
