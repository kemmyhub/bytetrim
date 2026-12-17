import JSZip from 'jszip';
import type { ImageItem } from '../types/image';
import { buildOptimizedFilename, deduplicateFilenames } from './imageMath';

/**
 * Triggers a clean browser download for a single Blob with the given filename.
 */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Downloads a single optimized image item with `-optimized.<ext>` suffix.
 */
export function downloadSingleImage(item: ImageItem): void {
  if (!item.optimized) return;
  const filename = buildOptimizedFilename(item.name, item.optimized.effectiveFormat);
  triggerBlobDownload(item.optimized.blob, filename);
}

/**
 * Bundles all ready optimized images into a single ZIP archive using JSZip and downloads it.
 */
export async function downloadBatchAsZip(items: ImageItem[]): Promise<number> {
  const readyItems = items.filter(
    (item): item is ImageItem & { optimized: NonNullable<ImageItem['optimized']> } =>
      item.status === 'ready' && item.optimized !== null,
  );

  if (readyItems.length === 0) return 0;

  const zip = new JSZip();
  const rawNames = readyItems.map((item) =>
    buildOptimizedFilename(item.name, item.optimized.effectiveFormat),
  );
  const uniqueNames = deduplicateFilenames(rawNames);

  readyItems.forEach((item, index) => {
    zip.file(uniqueNames[index], item.optimized.blob);
  });

  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'STORE', // Images are already compressed; STORE is instant and avoids wasted CPU
  });

  const stamp = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(zipBlob, `framepress-optimized-${stamp}.zip`);
  return readyItems.length;
}
