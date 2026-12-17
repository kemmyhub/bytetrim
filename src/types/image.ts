export type OutputFormat = 'webp' | 'avif' | 'jpeg' | 'png';

export type ResizePreset = 'original' | 'hero' | 'content' | 'card' | 'custom';

export interface OptimizationSettings {
  format: OutputFormat;
  quality: number; // 1..100
  preset: ResizePreset;
  customMaxWidth: number;
}

export interface TargetDimensions {
  width: number;
  height: number;
  wasResized: boolean;
  upscalePrevented: boolean;
  targetMaxWidth: number | null;
}

export interface SavingsSummary {
  percentChange: number; // positive means smaller (saved), negative means larger
  isSmaller: boolean;
  label: string; // e.g., "95% smaller" or "12% larger" or "No change"
}

export interface SizeTargetEvaluation {
  status: 'pass' | 'warn';
  targetBytes: number;
  targetLabel: string; // "150 KB" or "300 KB"
  contextLabel: string; // "Content target" or "Hero Banner target"
  statusText: string; // e.g., "Under 150 KB target" or "Above 300 KB Hero target"
}

export interface OptimizedOutput {
  blob: Blob;
  url: string;
  width: number;
  height: number;
  size: number;
  effectiveFormat: OutputFormat;
  avifFallbackUsed: boolean;
}

export interface ImageItem {
  id: string;
  file: File;
  name: string;
  mimeType: string;
  originalSize: number;
  originalWidth: number;
  originalHeight: number;
  originalUrl: string;
  isGif: boolean;
  isAnimatedGif: boolean;
  status: 'processing' | 'ready' | 'error';
  errorMessage?: string;
  optimized: OptimizedOutput | null;
}

export interface AppNotice {
  id: string;
  tone: 'warning' | 'info' | 'error';
  title: string;
  detail: string;
}

export const RESIZE_PRESETS: Array<{
  id: ResizePreset;
  label: string;
  maxWidth: number | null;
  caption: string;
}> = [
  { id: 'original', label: 'Original', maxWidth: null, caption: 'Keep native width' },
  { id: 'hero', label: 'Hero Banner', maxWidth: 1920, caption: '1920px max' },
  { id: 'content', label: 'Content', maxWidth: 1200, caption: '1200px max' },
  { id: 'card', label: 'Card / Thumb', maxWidth: 600, caption: '600px max' },
  { id: 'custom', label: 'Custom', maxWidth: null, caption: 'Set max width' },
];

export const FORMAT_META: Record<
  OutputFormat,
  { label: string; mime: string; ext: string; supportsQuality: boolean }
> = {
  webp: { label: 'WebP', mime: 'image/webp', ext: 'webp', supportsQuality: true },
  avif: { label: 'AVIF', mime: 'image/avif', ext: 'avif', supportsQuality: true },
  jpeg: { label: 'JPEG', mime: 'image/jpeg', ext: 'jpg', supportsQuality: true },
  png: { label: 'PNG', mime: 'image/png', ext: 'png', supportsQuality: false },
};
