import React from 'react';
import { ShieldCheck, Upload, Info } from 'lucide-react';
import {
  FORMAT_META,
  RESIZE_PRESETS,
  type OptimizationSettings,
  type OutputFormat,
  type ResizePreset,
  type TargetDimensions,
} from '../types/image';

interface ControlSidebarProps {
  settings: OptimizationSettings;
  qualityDraft: number;
  avifSupported: boolean | null;
  activeImageDims: TargetDimensions | null;
  activeOriginalWidth: number | null;
  hasItems: boolean;
  onFormatChange: (format: OutputFormat) => void;
  onQualityDraftChange: (quality: number) => void;
  onQualityCommit: (quality: number) => void;
  onPresetChange: (preset: ResizePreset) => void;
  onCustomWidthChange: (width: number) => void;
  onBrowseClick: () => void;
}

const FORMAT_ORDER: OutputFormat[] = ['webp', 'avif', 'jpeg', 'png'];

export const ControlSidebar: React.FC<ControlSidebarProps> = ({
  settings,
  qualityDraft,
  avifSupported,
  activeImageDims,
  activeOriginalWidth,
  hasItems,
  onFormatChange,
  onQualityDraftChange,
  onQualityCommit,
  onPresetChange,
  onCustomWidthChange,
  onBrowseClick,
}) => {
  const isPng = settings.format === 'png';
  const showAvifFallback = settings.format === 'avif' && avifSupported === false;

  return (
    <aside
      aria-label="Optimization controls"
      className="order-2 lg:order-1 w-full lg:w-[320px] xl:w-[336px] shrink-0 bg-[#11141B] border-t lg:border-t-0 lg:border-r border-[#232936] flex flex-col"
    >
      <div className="p-5 space-y-6 flex-1 overflow-y-auto">
        {/* Output Format */}
        <section aria-labelledby="format-heading">
          <div className="flex items-baseline justify-between mb-2.5">
            <h2 id="format-heading" className="text-[13px] font-semibold text-[#E5E9F2]">
              Output Format
            </h2>
            <span className="text-[12px] text-[#7D89A0] font-mono">
              {showAvifFallback ? 'WebP fallback' : FORMAT_META[settings.format].mime}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-labelledby="format-heading"
            className="grid grid-cols-4 gap-1.5 p-1 bg-[#0B0D12] rounded-lg border border-[#1E2430]"
          >
            {FORMAT_ORDER.map((fmt) => {
              const active = settings.format === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onFormatChange(fmt)}
                  className={`py-2 px-2 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    active
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'text-[#9AA6BD] hover:text-[#F4F6FA] hover:bg-[#171C26]'
                  }`}
                >
                  {FORMAT_META[fmt].label}
                </button>
              );
            })}
          </div>

          {showAvifFallback && (
            <div
              role="status"
              className="mt-2.5 flex items-start gap-2 rounded-lg bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-[12px] leading-relaxed text-amber-200"
            >
              <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-400" aria-hidden="true" />
              <span>
                AVIF encoding isn&apos;t supported in this browser — exporting as WebP instead.
              </span>
            </div>
          )}
        </section>

        <div className="h-px bg-[#1E2430]" aria-hidden="true" />

        {/* Quality Slider */}
        <section aria-labelledby="quality-heading">
          <div className="flex items-center justify-between mb-2.5">
            <label
              id="quality-heading"
              htmlFor="quality-slider"
              className="text-[13px] font-semibold text-[#E5E9F2]"
            >
              Quality
            </label>
            <output
              htmlFor="quality-slider"
              className={`font-mono tabular-nums text-[13px] font-semibold ${
                isPng ? 'text-[#647087]' : 'text-[#F4F6FA]'
              }`}
            >
              {isPng ? 'Lossless' : `${qualityDraft}%`}
            </output>
          </div>

          <input
            id="quality-slider"
            type="range"
            min={1}
            max={100}
            step={1}
            value={qualityDraft}
            disabled={isPng}
            aria-label="Compression quality"
            aria-valuetext={isPng ? 'Lossless PNG' : `${qualityDraft} percent`}
            onChange={(e) => onQualityDraftChange(Number(e.target.value))}
            onMouseUp={(e) => onQualityCommit(Number((e.target as HTMLInputElement).value))}
            onTouchEnd={(e) => onQualityCommit(Number((e.target as HTMLInputElement).value))}
            onKeyUp={(e) => onQualityCommit(Number((e.target as HTMLInputElement).value))}
            className="w-full studio-slider disabled:opacity-45"
          />

          <div className="flex items-center justify-between mt-1.5 text-[11px] font-mono tabular-nums text-[#6E7A91]">
            <span>1 · Smallest</span>
            <span>50</span>
            <span>100 · Max</span>
          </div>

          {isPng && (
            <p className="mt-2 text-[12px] text-[#8894AB] leading-relaxed">
              PNG uses lossless compression. Switch to WebP, AVIF, or JPEG to adjust quality.
            </p>
          )}
        </section>

        <div className="h-px bg-[#1E2430]" aria-hidden="true" />

        {/* Resize / Max Width */}
        <section aria-labelledby="resize-heading">
          <div className="flex items-baseline justify-between mb-2.5">
            <h2 id="resize-heading" className="text-[13px] font-semibold text-[#E5E9F2]">
              Resize Max Width
            </h2>
            <span className="text-[12px] text-[#7D89A0]">Aspect locked</span>
          </div>

          <div
            role="radiogroup"
            aria-labelledby="resize-heading"
            className="grid grid-cols-1 gap-1.5"
          >
            {RESIZE_PRESETS.map((preset) => {
              const active = settings.preset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onPresetChange(preset.id)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    active
                      ? 'bg-[#172136] border-[#3B82F6] text-[#F4F6FA]'
                      : 'bg-[#0D1016] border-[#1E2430] text-[#B4BFCF] hover:border-[#30394C] hover:text-[#F4F6FA]'
                  }`}
                >
                  <span className="text-[13px] font-medium whitespace-nowrap">{preset.label}</span>
                  <span
                    className={`text-[12px] font-mono tabular-nums whitespace-nowrap ${
                      active ? 'text-blue-300' : 'text-[#738099]'
                    }`}
                  >
                    {preset.id === 'custom'
                      ? `${settings.customMaxWidth || 1000}px`
                      : preset.caption}
                  </span>
                </button>
              );
            })}
          </div>

          {settings.preset === 'custom' && (
            <div className="mt-3">
              <label
                htmlFor="custom-max-width"
                className="block text-[12px] font-medium text-[#9AA6BD] mb-1.5"
              >
                Custom max width (pixels)
              </label>
              <div className="relative">
                <input
                  id="custom-max-width"
                  type="number"
                  min={16}
                  max={10000}
                  step={10}
                  value={settings.customMaxWidth || ''}
                  onChange={(e) => {
                    const next = parseInt(e.target.value, 10);
                    onCustomWidthChange(Number.isNaN(next) ? 0 : Math.min(10000, Math.max(0, next)));
                  }}
                  placeholder="e.g. 1080"
                  className="w-full bg-[#090B0F] border border-[#2A3242] rounded-lg pl-3 pr-10 py-2 text-[13px] font-mono tabular-nums text-[#F4F6FA] focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-mono text-[#6E7A91] pointer-events-none">
                  px
                </span>
              </div>
            </div>
          )}

          {activeImageDims?.upscalePrevented && activeOriginalWidth !== null && (
            <p className="mt-2.5 text-[12px] text-[#8D9BB3] leading-relaxed">
              Selected image is{' '}
              <span className="font-mono tabular-nums text-[#D4DCEB]">{activeOriginalWidth}px</span>{' '}
              wide — kept at original dimensions (never upscaled).
            </p>
          )}
        </section>

        <div className="h-px bg-[#1E2430]" aria-hidden="true" />

        {/* Strip EXIF Metadata confirmation */}
        <section aria-labelledby="exif-heading">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="exif-heading" className="text-[13px] font-semibold text-[#E5E9F2]">
                Strip EXIF Metadata
              </h2>
              <p className="text-[12px] text-[#7D89A0] mt-0.5 leading-snug">
                Removed automatically via Canvas re-encoding.
              </p>
            </div>
            <div
              role="switch"
              aria-checked="true"
              aria-readonly="true"
              aria-labelledby="exif-heading"
              title="HTML5 Canvas re-encoding always strips EXIF, GPS, and camera metadata"
              className="flex items-center gap-1.5 shrink-0 text-[12px] font-medium text-emerald-400"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Active</span>
            </div>
          </div>
        </section>
      </div>

      {/* Compact add-more button at sidebar footer when queue has items */}
      {hasItems && (
        <div className="p-4 border-t border-[#1E2430] bg-[#0D1016]">
          <button
            type="button"
            onClick={onBrowseClick}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-dashed border-[#323C50] bg-[#11151E] hover:border-[#4B5B78] hover:bg-[#161B26] text-[13px] font-medium text-[#D6DEEC] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Upload className="w-4 h-4 text-[#8B99B2]" aria-hidden="true" />
            <span>Add More Images</span>
          </button>
          <p className="mt-2 text-center text-[11px] text-[#6E7A91]">
            Or drop files anywhere · Paste with Ctrl/Cmd+V
          </p>
        </div>
      )}
    </aside>
  );
};
