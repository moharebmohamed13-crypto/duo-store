import { MEDIA_BUCKET, supabase } from '../lib/supabase';

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('bad_image'));
    };
    img.src = url;
  });
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Resize to fit `maxSize` and re-encode (WebP, or JPEG/PNG where WebP encoding is missing). */
export async function compressImage(file: File, maxSize = 1600, keepAlpha = false): Promise<Blob> {
  const img = await loadImage(file);
  const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);

  const webp = await toBlob(canvas, 'image/webp', 0.85);
  if (webp && webp.type === 'image/webp') return webp;
  const fallback = await toBlob(canvas, keepAlpha ? 'image/png' : 'image/jpeg', 0.86);
  if (!fallback) throw new Error('bad_image');
  return fallback;
}

const EXT: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };

export async function uploadImage(file: File, folder: string, opts: { maxSize?: number; keepAlpha?: boolean } = {}) {
  const blob = await compressImage(file, opts.maxSize, opts.keepAlpha);
  const path = `${folder}/${crypto.randomUUID()}.${EXT[blob.type] ?? 'jpg'}`;
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
  if (error) throw error;
  return supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}

function pathFromUrl(url: string) {
  const marker = `/storage/v1/object/public/${MEDIA_BUCKET}/`;
  const i = url.indexOf(marker);
  return i >= 0 ? decodeURIComponent(url.slice(i + marker.length)) : null;
}

/** Best effort: a leftover file only costs storage, so failures are ignored. */
export async function removeImages(urls: (string | null | undefined)[]) {
  const paths = urls.filter((u): u is string => !!u).map(pathFromUrl).filter((p): p is string => !!p);
  if (!paths.length) return;
  await supabase.storage.from(MEDIA_BUCKET).remove(paths).catch(() => {});
}
