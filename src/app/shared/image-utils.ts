/**
 * Turns a chosen photo into a small square JPEG data URL (default 640x640, ~60-150 KB).
 * Crops the centre, biased toward the top so faces are not cut off in portrait photos.
 * createImageBitmap honours EXIF rotation, so phone photos come out upright.
 */
export async function imageToDataUrl(file: File, size = 640, quality = 0.86): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file (JPG, PNG or WebP).');
  if (file.size > 15 * 1024 * 1024) throw new Error('That image is too large (max 15 MB).');
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); }
  catch { throw new Error('That image format is not supported. Try a JPG or PNG.'); }

  const side = Math.min(bmp.width, bmp.height);
  const sx = (bmp.width - side) / 2;
  const sy = (bmp.height - side) * 0.2;
  const out = Math.min(size, side);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = out;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out, out);
  ctx.drawImage(bmp, sx, sy, side, side, 0, 0, out, out);
  bmp.close();
  return canvas.toDataURL('image/jpeg', quality);
}
