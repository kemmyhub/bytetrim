import React from 'react';
import { Download, X, Archive, Loader2, Film } from 'lucide-react';
import type { ImageItem, ResizePreset } from '../types/image';
import { calculateSavings, evaluateSizeTarget, formatBytes } from '../utils/imageMath';

interface QueueStripProps {
  items: ImageItem[];
  selectedId: string | null;
  preset: ResizePreset;
  isZipping: boolean;
  onSelect: (id: string) => void;
  onDownloadItem: (item: ImageItem) => void;
  onRemoveItem: (id: string) => void;
  onDownloadAllZip: () => void;
}

export const QueueStrip: React.FC<QueueStripProps> = ({
  items,
  selectedId,
  preset,
  isZipping,
  onSelect,
  onDownloadItem,
  onRemoveItem,
  onDownloadAllZip,
}) => {
  const readyItems = items.filter((item) => item.status === 'ready' && item.optimized !== null);
  const totalOriginal = readyItems.reduce((acc, item) => acc + item.originalSize, 0);
  const totalOptimized = readyItems.reduce((acc, item) => acc + (item.optimized?.size ?? 0), 0);
  const batchSavings = readyItems.length > 0 ? calculateSavings(totalOriginal, totalOptimized) : null;

  return (
    <section
      aria-label="Image batch queue"
      data-testid="queue-strip"
      className="border-t border-[#232936] bg-[#11141B] shrink-0"
    >
      {/* Queue summary header */}
      <div className="px-5 py-2.5 border-b border-[#1E2430] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-[#98A4BC]">
          <span className="font-semibold text-[#E5E9F2]">
            Queue ({items.length} {items.length === 1 ? 'image' : 'images'})
          </span>
          {readyItems.length > 0 && batchSavings && (
            <>
              <span aria-hidden="true" className="text-[#455066]">
                ·
              </span>
              <span className="font-mono tabular-nums">
                {formatBytes(totalOriginal)} →{' '}
                <strong className="text-[#F4F6FA] font-medium">
                  {formatBytes(totalOptimized)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-[#455066]">
                ·
              </span>
              <span
                className={`font-mono tabular-nums font-medium ${
                  batchSavings.isSmaller ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {batchSavings.label}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          disabled={readyItems.length === 0 || isZipping}
          onClick={onDownloadAllZip}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-45 disabled:cursor-not-allowed text-[12px] font-semibold text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          {isZipping ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Archive className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{isZipping ? 'Creating ZIP…' : 'Download All as ZIP'}</span>
        </button>
      </div>

      {/* Horizontal Thumbnail Strip */}
      <div className="px-5 py-3 overflow-x-auto">
        <div className="flex items-stretch gap-3 min-w-max">
          {items.map((item) => {
            const isSelected = item.id === selectedId;
            const optimized = item.optimized;
            const savings = optimized ? calculateSavings(item.originalSize, optimized.size) : null;
            const targetEval = optimized ? evaluateSizeTarget(optimized.size, preset) : null;

            return (
              <div
                key={item.id}
                data-testid="queue-item"
                className={`w-[236px] shrink-0 rounded-lg border transition-colors flex flex-col overflow-hidden ${
                  isSelected
                    ? 'bg-[#172136] border-[#3B82F6]'
                    : 'bg-[#0D1016] border-[#1E2430] hover:border-[#323C52]'
                }`}
              >
                <div className="flex items-center gap-2.5 p-2.5">
                  {/* Clickable Thumbnail + Info Button */}
                  <button
                    type="button"
                    onClick={() => onSelect(item.id)}
                    aria-pressed={isSelected}
                    aria-label={`Inspect ${item.name}`}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
                  >
                    <div className="relative w-12 h-12 rounded-md overflow-hidden checkerboard-bg border border-[#252D3D] shrink-0">
                      <img
                        src={optimized?.url ?? item.originalUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                      {item.isAnimatedGif && (
                        <span
                          title="Animated GIF — first frame captured"
                          className="absolute bottom-0.5 right-0.5 p-0.5 rounded bg-black/75 text-amber-300"
                        >
                          <Film className="w-2.5 h-2.5" aria-hidden="true" />
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        className="text-[12px] font-medium text-[#F4F6FA] truncate"
                        title={item.name}
                      >
                        {item.name}
                      </p>

                      {item.status === 'processing' && (
                        <p className="text-[11px] text-blue-300 font-mono mt-0.5">Optimizing…</p>
                      )}

                      {item.status === 'error' && (
                        <p className="text-[11px] text-red-400 mt-0.5">Failed</p>
                      )}

                      {item.status === 'ready' && optimized && savings && targetEval && (
                        <div className="mt-0.5 space-y-0.5 font-mono tabular-nums text-[11px]">
                          <p className="text-[#94A0B8] truncate">
                            {formatBytes(item.originalSize)} →{' '}
                            <span
                              className={
                                targetEval.status === 'pass'
                                  ? 'text-emerald-400 font-semibold'
                                  : 'text-amber-300 font-semibold'
                              }
                            >
                              {formatBytes(optimized.size)}
                            </span>
                          </p>
                          <p
                            className={
                              savings.isSmaller ? 'text-emerald-400/90' : 'text-amber-300/90'
                            }
                          >
                            {savings.label}
                          </p>
                        </div>
                      )}
                    </div>
                  </button>

                  {/* One-click individual actions */}
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={!optimized || item.status !== 'ready'}
                      onClick={() => onDownloadItem(item)}
                      aria-label={`Download optimized ${item.name}`}
                      title={`Download optimized ${item.name}`}
                      className="p-1.5 rounded-md text-[#9AA6BD] hover:text-white hover:bg-[#232B3D] disabled:opacity-35 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label={`Remove ${item.name}`}
                      title={`Remove ${item.name}`}
                      className="p-1.5 rounded-md text-[#7B879E] hover:text-red-300 hover:bg-red-500/15 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
