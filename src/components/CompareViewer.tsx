import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Download,
  MoveHorizontal,
  Loader2,
} from 'lucide-react';
import { FORMAT_META, type ImageItem, type ResizePreset } from '../types/image';
import {
  buildOptimizedFilename,
  calculateSavings,
  evaluateSizeTarget,
  formatBytes,
} from '../utils/imageMath';

interface CompareViewerProps {
  item: ImageItem;
  preset: ResizePreset;
  onDownload: (item: ImageItem) => void;
}

export const CompareViewer: React.FC<CompareViewerProps> = ({ item, preset, onDownload }) => {
  const [splitPercent, setSplitPercent] = useState<number>(50);
  const [isDragging, setIsDragging] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Reset split to 50% when switching to a newly selected image
  useEffect(() => {
    setSplitPercent(50);
  }, [item.id]);

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.min(100, Math.max(0, raw));
    setSplitPercent(clamped);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateSplitFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateSplitFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      setIsDragging(false);
    }
  };

  const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 2;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSplitPercent((prev) => Math.max(0, prev - step));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setSplitPercent((prev) => Math.min(100, prev + step));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSplitPercent(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setSplitPercent(100);
    }
  };

  const optimized = item.optimized;
  const savings = optimized ? calculateSavings(item.originalSize, optimized.size) : null;
  const targetEval = optimized ? evaluateSizeTarget(optimized.size, preset) : null;
  const outputFilename = optimized
    ? buildOptimizedFilename(item.name, optimized.effectiveFormat)
    : item.name;
  const outputFormatLabel = optimized ? FORMAT_META[optimized.effectiveFormat].label : '…';

  const aspectRatio =
    item.originalWidth > 0 && item.originalHeight > 0
      ? item.originalWidth / item.originalHeight
      : 16 / 9;

  return (
    <section
      aria-label="Live image comparison"
      className="flex flex-col flex-1 min-h-0"
    >
      {/* Metrics & Action Header */}
      <div className="px-5 py-3.5 border-b border-[#1E2430] bg-[#0D1016] flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[14px] font-semibold text-[#F4F6FA]">
            <span className="truncate max-w-[260px] sm:max-w-[360px]" title={item.name}>
              {item.name}
            </span>
            {optimized && (
              <>
                <ArrowRight className="w-3.5 h-3.5 text-[#5D6980] shrink-0" aria-hidden="true" />
                <span
                  className="truncate max-w-[260px] sm:max-w-[360px] font-mono text-[13px] font-medium text-blue-300"
                  title={outputFilename}
                >
                  {outputFilename}
                </span>
              </>
            )}
          </div>

          <div
            data-testid="active-metrics"
            className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#98A4BC] font-mono tabular-nums"
          >
            <span>
              Original: {item.originalWidth} × {item.originalHeight} ·{' '}
              <strong className="text-[#D4DCEB] font-medium">{formatBytes(item.originalSize)}</strong>
            </span>

            {optimized && (
              <>
                <span aria-hidden="true" className="text-[#4B5569]">
                  →
                </span>
                <span>
                  Optimized: {optimized.width} × {optimized.height} ·{' '}
                  <strong className="text-[#F4F6FA] font-semibold">
                    {formatBytes(optimized.size)}
                  </strong>
                </span>
                {savings && (
                  <>
                    <span aria-hidden="true" className="text-[#4B5569]">
                      ·
                    </span>
                    <span
                      className={
                        savings.isSmaller
                          ? 'text-emerald-400 font-semibold'
                          : 'text-amber-300 font-medium'
                      }
                    >
                      {savings.label}
                    </span>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Color-coded final file size target badge (green <= 150KB or <= 300KB Hero, amber above) */}
          {optimized && targetEval && (
            <div
              data-testid="size-target-badge"
              data-status={targetEval.status}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[12px] font-medium whitespace-nowrap ${
                targetEval.status === 'pass'
                  ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300'
                  : 'bg-amber-500/12 border-amber-500/35 text-amber-200'
              }`}
            >
              {targetEval.status === 'pass' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              )}
              <span className="font-mono tabular-nums">{formatBytes(optimized.size)}</span>
              <span aria-hidden="true" className="opacity-50">
                ·
              </span>
              <span>{targetEval.statusText}</span>
            </div>
          )}

          <button
            type="button"
            disabled={!optimized || item.status === 'processing'}
            onClick={() => onDownload(item)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1D2433] hover:bg-[#273145] disabled:opacity-45 disabled:cursor-not-allowed border border-[#2F3A50] text-[13px] font-medium text-[#F4F6FA] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Download className="w-4 h-4 text-blue-400" aria-hidden="true" />
            <span>Download</span>
          </button>
        </div>
      </div>

      {/* Interactive Before / After Comparison Viewport */}
      <div className="flex-1 min-h-[280px] sm:min-h-[360px] p-4 sm:p-5 flex flex-col items-center justify-center gap-3 bg-[#090B0F] overflow-hidden">
        {item.status === 'error' ? (
          <div className="max-w-md text-center p-6 rounded-xl border border-red-500/30 bg-red-500/10">
            <AlertTriangle className="w-6 h-6 text-red-400 mx-auto mb-2" aria-hidden="true" />
            <p className="text-[14px] font-semibold text-red-200">Optimization failed</p>
            <p className="text-[13px] text-red-300/85 mt-1">
              {item.errorMessage || 'Could not process this image on the canvas.'}
            </p>
          </div>
        ) : (
          <>
            <div className="flex-1 w-full min-h-0 flex items-center justify-center">
              <div
                ref={stageRef}
                data-testid="compare-stage"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{
                  aspectRatio: `${aspectRatio}`,
                  maxHeight: '100%',
                  maxWidth: '100%',
                  width: aspectRatio >= 1 ? 'min(100%, 920px)' : 'auto',
                  height: aspectRatio < 1 ? 'min(100%, 520px)' : 'auto',
                }}
                className="relative select-none touch-none checkerboard-bg rounded-lg overflow-hidden border border-[#252D3D] shadow-2xl cursor-ew-resize"
              >
                {/* Base Layer: Optimized (Right side visible) */}
                {optimized ? (
                  <img
                    src={optimized.url}
                    alt={`Optimized preview of ${item.name}`}
                    draggable={false}
                    className="block w-full h-full object-fill pointer-events-none"
                  />
                ) : (
                  <img
                    src={item.originalUrl}
                    alt={`Preview of ${item.name}`}
                    draggable={false}
                    className="block w-full h-full object-fill pointer-events-none opacity-60"
                  />
                )}

                {/* Clipped Overlay Layer: Original (Left side visible up to splitPercent) */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
                >
                  <img
                    src={item.originalUrl}
                    alt={`Original preview of ${item.name}`}
                    draggable={false}
                    className="block w-full h-full object-fill"
                  />
                </div>

                {/* Corner Labels with high-contrast scrims */}
                <div className="absolute top-3 left-3 pointer-events-none px-2.5 py-1 rounded bg-black/75 backdrop-blur-xs border border-white/10 text-[11px] font-medium text-[#F4F6FA] font-mono tabular-nums">
                  Original · {formatBytes(item.originalSize)}
                </div>

                {optimized && (
                  <div className="absolute top-3 right-3 pointer-events-none px-2.5 py-1 rounded bg-black/75 backdrop-blur-xs border border-white/10 text-[11px] font-medium text-[#F4F6FA] font-mono tabular-nums">
                    {outputFormatLabel} · {formatBytes(optimized.size)}
                  </div>
                )}

                {/* Vertical Split Handle */}
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Before and after comparison split"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(splitPercent)}
                  onKeyDown={handleSliderKeyDown}
                  style={{ left: `${splitPercent}%` }}
                  className="absolute top-0 bottom-0 -translate-x-1/2 w-8 flex items-center justify-center focus-visible:outline-none group"
                >
                  <div className="w-[2px] h-full bg-white/90 shadow-[0_0_8px_rgba(0,0,0,0.75)]" />
                  <div className="absolute top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#0F131B]/95 border-2 border-white text-white shadow-lg flex items-center justify-center group-focus-visible:ring-2 group-focus-visible:ring-blue-400">
                    <MoveHorizontal className="w-4 h-4" aria-hidden="true" />
                  </div>
                </div>

                {/* Processing Indicator */}
                {item.status === 'processing' && (
                  <div className="absolute inset-0 bg-black/45 flex items-center justify-center pointer-events-none">
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#11141B]/95 border border-[#2B3345] text-[12px] font-medium text-[#E5E9F2]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" aria-hidden="true" />
                      <span>Optimizing…</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Unobstructed Compare Mode Bar below image frame */}
            <div className="w-full max-w-[920px] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span className="text-[12px] text-[#7D89A0]">
                Drag divider or use arrow keys to inspect quality
              </span>
              <div className="inline-flex items-center gap-1 p-1 rounded-md bg-[#11141B] border border-[#232936] text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => setSplitPercent(100)}
                  className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap ${
                    splitPercent >= 98
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#9AA6BD] hover:text-white'
                  }`}
                >
                  Original
                </button>
                <button
                  type="button"
                  onClick={() => setSplitPercent(50)}
                  className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap ${
                    splitPercent > 2 && splitPercent < 98
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#9AA6BD] hover:text-white'
                  }`}
                >
                  50/50 Split
                </button>
                <button
                  type="button"
                  onClick={() => setSplitPercent(0)}
                  className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap ${
                    splitPercent <= 2
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#9AA6BD] hover:text-white'
                  }`}
                >
                  Optimized
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
