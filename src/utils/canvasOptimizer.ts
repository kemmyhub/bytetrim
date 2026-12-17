import {
  FORMAT_META,
  type OptimizationSettings,
  type OptimizedOutput,
  type OutputFormat,
} from '../types/image';
import { calculateTargetDimensions, isAnimatedGifBytes } from './imageMath';

let cachedAvifSupport: boolean | null = null;

/**
 * Tests whether this browser's HTML5 Canvas actually encodes image/avif.
 * Many browsers silently fall back to image/png inside toBlob when an encoder
 * isn't supported, so we verify the returned Blob's MIME type explicitly.
 */
export async function detectAvifEncodeSupport(): Promise<boolean> {
  if (cachedAvifSupport !== null) return cachedAvifSupport;
  if (typeof document === 'undefined') return false;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 4;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      cachedAvifSupport = false;
      return false;
    }
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(0, 0, 4, 4);

    const blob = await new Promise<Blob | null>((resolve) => {
      try {
        canvas.toBlob((result) => resolve(result), 'image/avif', 0.8);
      } catch {
        resolve(null);
      }
    });

    cachedAvifSupport = Boolean(blob && blob.type === 'image/avif' && blob.size > 0);
    return cachedAvifSupport;
  } catch {
    cachedAvifSupport = false;
    return false;
  }
}

export interface DecodedImageMeta {
  width: number;
  height: number;
  originalUrl: string;
  isGif: boolean;
  isAnimatedGif: boolean;
}

/**
 * Decodes an uploaded image File locally using HTMLImageElement and checks GIF frame structure.
 */
export async function decodeImageFile(file: File, normalizedMime: string): Promise<DecodedImageMeta> {
  const isGif = normalizedMime === 'image/gif';
  let isAnimatedGif = false;

  if (isGif) {
    try {
      const buffer = await file.arrayBuffer();
      isAnimatedGif = isAnimatedGifBytes(new Uint8Array(buffer));
    } catch {
      isAnimatedGif = false;
    }
  }

  const originalUrl = URL.createObjectURL(file);

  try {
    const img = await loadHtmlImage(originalUrl);
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      originalUrl,
      isGif,
      isAnimatedGif,
    };
  } catch (err) {
    URL.revokeObjectURL(originalUrl);
    throw err;
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file. The file may be corrupted.'));
    img.src = src;
  });
}

function encodeCanvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Resizes and re-encodes an image strictly on the browser's HTML5 Canvas API.
 * Canvas re-encoding naturally strips all EXIF, GPS, and embedded camera metadata.
 */
export async function optimizeImageOnCanvas(
  originalUrl: string,
  originalWidth: number,
  originalHeight: number,
  settings: OptimizationSettings,
  avifSupported: boolean,
): Promise<OptimizedOutput> {
  const img = await loadHtmlImage(originalUrl);
  const dims = calculateTargetDimensions(
    originalWidth,
    originalHeight,
    settings.preset,
    settings.customMaxWidth,
  );

  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;

  const ctx = canvas.getContext('2d', { alpha: settings.format !== 'jpeg' });
  if (!ctx) {
    throw new Error('Browser Canvas 2D context is unavailable.');
  }

  let effectiveFormat: OutputFormat = settings.format;
  let avifFallbackUsed = false;

  if (settings.format === 'avif' && !avifSupported) {
    effectiveFormat = 'webp';
    avifFallbackUsed = true;
  }

  // Fill a clean white matte when exporting to JPEG (which has no alpha channel)
  if (effectiveFormat === 'jpeg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, dims.width, dims.height);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, dims.width, dims.height);

  const normalizedQuality = Math.min(1, Math.max(0.01, settings.quality / 100));
  const targetMeta = FORMAT_META[effectiveFormat];

  let blob = await encodeCanvasToBlob(
    canvas,
    targetMeta.mime,
    targetMeta.supportsQuality ? normalizedQuality : undefined,
  );

  // Runtime safety check: if browser claimed AVIF or silently encoded PNG instead of AVIF, fall back to WebP
  if (
    effectiveFormat === 'avif' &&
    (!blob || blob.type !== 'image/avif' || blob.size === 0)
  ) {
    effectiveFormat = 'webp';
    avifFallbackUsed = true;
    blob = await encodeCanvasToBlob(canvas, 'image/webp', normalizedQuality);
  }

  if (!blob) {
    throw new Error(`Failed to encode image as ${targetMeta.label}.`);
  }

  const url = URL.createObjectURL(blob);

  return {
    blob,
    url,
    width: dims.width,
    height: dims.height,
    size: blob.size,
    effectiveFormat,
    avifFallbackUsed,
  };
}
