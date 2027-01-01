/** Descarga una imagen y la deja lista para la gráfica: sin conversiones de color y con la primera fila abajo. */
export async function bitmap(url: string, priority: RequestPriority): Promise<ImageBitmap> {
  const res = await fetch(url, { priority });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return createImageBitmap(await res.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}
