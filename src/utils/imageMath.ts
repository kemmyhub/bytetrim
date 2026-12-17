import {
  FORMAT_META,
  type OutputFormat,
  type ResizePreset,
  type SavingsSummary,
  type SizeTargetEvaluation,
  type TargetDimensions,
} from '../types/image';

const PRESET_MAX_WIDTH: Record<Exclude<ResizePreset, 'original' | 'custom'>, number> = {
  hero: 1920,
  content: 1200,
  card: 600,
};

export const CONTENT_TARGET_BYTES = 150 * 1024; // 150 KB
export const HERO_TARGET_BYTES = 300 * 1024; // 300 KB

export const ACCEPTED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const ACCEPTED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);

/**
 * Computes target canvas dimensions for a given resize preset.
 * Always preserves aspect ratio and strictly never upscales smaller images.
 */
export function calculateTargetDimensions(
  originalWidth: number,
  originalHeight: number,
  preset: ResizePreset,
  customMaxWidth: number,
): TargetDimensions {
  const safeW = Math.max(1, Math.round(originalWidth));
  const safeH = Math.max(1, Math.round(originalHeight));

  let targetMaxWidth: number | null = null;
  if (preset === 'hero' || preset === 'content' || preset === 'card') {
    targetMaxWidth = PRESET_MAX_WIDTH[preset];
  } else if (preset === 'custom') {
    const parsed = Math.floor(customMaxWidth);
    targetMaxWidth = Number.isFinite(parsed) && parsed >= 16 ? parsed : null;
  }

  if (targetMaxWidth === null) {
    return {
      width: safeW,
      height: safeH,
      wasResized: false,
      upscalePrevented: false,
      targetMaxWidth: null,
    };
  }

  if (safeW <= targetMaxWidth) {
    return {
      width: safeW,
      height: safeH,
      wasResized: false,
      upscalePrevented: safeW < targetMaxWidth,
      targetMaxWidth,
    };
  }

  const ratio = targetMaxWidth / safeW;
  const targetHeight = Math.max(1, Math.round(safeH * ratio));

  return {
    width: targetMaxWidth,
    height: targetHeight,
    wasResized: true,
    upscalePrevented: false,
    targetMaxWidth,
  };
}

/**
 * Formats a byte count into a clean human-readable string (B, KB, MB).
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) {
    return kb >= 100 ? `${Math.round(kb)} KB` : `${kb.toFixed(1).replace(/\.0$/, '')} KB`;
  }
  const mb = kb / 1024;
  const formattedMb = Number(mb.toFixed(mb >= 10 ? 1 : 2));
  return `${formattedMb} MB`;
}

/**
 * Computes percentage size savings between original and optimized byte counts.
 */
export function calculateSavings(originalBytes: number, optimizedBytes: number): SavingsSummary {
  if (originalBytes <= 0) {
    return { percentChange: 0, isSmaller: false, label: '0% change' };
  }

  const diff = originalBytes - optimizedBytes;
  const rawPct = (diff / originalBytes) * 100;
  const rounded = Math.round(rawPct);

  if (diff > 0) {
    const displayPct = rawPct > 0 && rawPct < 1 ? '<1' : String(Math.min(99, Math.max(1, rounded)));
    return {
      percentChange: rawPct,
      isSmaller: true,
      label: `${displayPct}% smaller`,
    };
  }

  if (diff < 0) {
    const absPct = Math.abs(rawPct);
    const displayPct = absPct > 0 && absPct < 1 ? '<1' : String(Math.max(1, Math.round(absPct)));
    return {
      percentChange: rawPct,
      isSmaller: false,
      label: `+${displayPct}% larger`,
    };
  }

  return {
    percentChange: 0,
    isSmaller: false,
    label: 'Same size',
  };
}

/**
 * Evaluates optimized size against the web performance target:
 * - Hero Banner preset: green if <= 300 KB, amber above.
 * - All other presets: green if <= 150 KB, amber above.
 */
export function evaluateSizeTarget(
  optimizedBytes: number,
  preset: ResizePreset,
): SizeTargetEvaluation {
  const isHero = preset === 'hero';
  const targetBytes = isHero ? HERO_TARGET_BYTES : CONTENT_TARGET_BYTES;
  const targetLabel = isHero ? '300 KB' : '150 KB';
  const contextLabel = isHero ? 'Hero target' : 'Content target';
  const pass = optimizedBytes <= targetBytes;

  return {
    status: pass ? 'pass' : 'warn',
    targetBytes,
    targetLabel,
    contextLabel,
    statusText: pass
      ? `Under ${targetLabel} ${isHero ? 'Hero ' : ''}target`
      : `Above ${targetLabel} ${isHero ? 'Hero ' : ''}target`,
  };
}

/**
 * Builds a clean optimized filename with `-optimized.<ext>` suffix.
 */
export function buildOptimizedFilename(originalName: string, format: OutputFormat): string {
  const trimmed = originalName.trim() || 'image';
  const lastDot = trimmed.lastIndexOf('.');
  const rawBase = lastDot > 0 ? trimmed.slice(0, lastDot) : trimmed;
  const cleanBase = rawBase.replace(/-optimized$/i, '').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'image';
  const ext = FORMAT_META[format].ext;
  return `${cleanBase}-optimized.${ext}`;
}

/**
 * Ensures unique filenames inside a ZIP archive when multiple uploaded files share a base name.
 */
export function deduplicateFilenames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((name) => {
    const lower = name.toLowerCase();
    const count = seen.get(lower) ?? 0;
    seen.set(lower, count + 1);
    if (count === 0) return name;

    const dotIndex = name.lastIndexOf('.');
    if (dotIndex > 0) {
      return `${name.slice(0, dotIndex)}-${count + 1}${name.slice(dotIndex)}`;
    }
    return `${name}-${count + 1}`;
  });
}

/**
 * Validates whether a file is one of the supported web image formats (JPG, PNG, WebP, GIF).
 */
export function validateImageFile(
  fileName: string,
  mimeType: string,
): { valid: true; normalizedMime: string } | { valid: false; reason: string } {
  const lowerMime = (mimeType || '').toLowerCase().trim();
  if (lowerMime && ACCEPTED_MIME_TYPES.has(lowerMime)) {
    return { valid: true, normalizedMime: lowerMime === 'image/jpg' ? 'image/jpeg' : lowerMime };
  }

  const dotIdx = fileName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? fileName.slice(dotIdx + 1).toLowerCase() : '';
  if (!lowerMime && ACCEPTED_EXTENSIONS.has(ext)) {
    const extMimeMap: Record<string, string> = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      gif: 'image/gif',
    };
    return { valid: true, normalizedMime: extMimeMap[ext] };
  }

  const displayType = lowerMime || (ext ? `.${ext}` : 'unknown format');
  return {
    valid: false,
    reason: `Unsupported file type (${displayType}). Only JPG, PNG, WebP, and GIF images are supported.`,
  };
}

/**
 * Detects whether a GIF byte buffer contains multiple frames (animated GIF).
 * Scans the GIF block structure after the Global Color Table.
 */
export function isAnimatedGifBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 14) return false;
  // Verify GIF87a or GIF89a magic header
  const isGifHeader =
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61;

  if (!isGifHeader) return false;

  let offset = 10;
  const packed = bytes[offset];
  offset += 3; // packed, bgColorIndex, pixelAspectRatio

  // Skip Global Color Table if present
  if ((packed & 0x80) !== 0) {
    const gctSize = 3 * (1 << ((packed & 0x07) + 1));
    offset += gctSize;
  }

  let frameCount = 0;

  while (offset < bytes.length) {
    const introducer = bytes[offset++];
    if (introducer === 0x3b) {
      // Trailer
      break;
    } else if (introducer === 0x2c) {
      // Image Descriptor
      frameCount += 1;
      if (frameCount > 1) return true;

      if (offset + 9 > bytes.length) break;
      const imgPacked = bytes[offset + 8];
      offset += 9;

      // Skip Local Color Table if present
      if ((imgPacked & 0x80) !== 0) {
        const lctSize = 3 * (1 << ((imgPacked & 0x07) + 1));
        offset += lctSize;
      }

      // Skip LZW Minimum Code Size + data sub-blocks
      offset += 1;
      while (offset < bytes.length) {
        const blockSize = bytes[offset++];
        if (blockSize === 0) break;
        offset += blockSize;
      }
    } else if (introducer === 0x21) {
      // Extension block
      if (offset >= bytes.length) break;
      offset += 1; // extension label
      while (offset < bytes.length) {
        const blockSize = bytes[offset++];
        if (blockSize === 0) break;
        offset += blockSize;
      }
    } else {
      // Unexpected byte, stop scanning safely
      break;
    }
  }

  return frameCount > 1;
}
