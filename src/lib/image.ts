/** Skalerer et billede ned (maks. side i px) og returnerer JPEG-dataURL. Fjerner samtidig EXIF/GPS-metadata. */
export async function fileToDataUrl(file: File, max = 1600, quality = 0.85): Promise<string> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions).catch(() => null);
  const img: CanvasImageSource & { width: number; height: number } = bmp ?? (await loadImg(file));
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality);
}
function loadImg(file: File): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = URL.createObjectURL(file);
  });
}
