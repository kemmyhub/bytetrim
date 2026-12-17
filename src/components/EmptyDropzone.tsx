import React from 'react';
import { ImagePlus, ClipboardPaste } from 'lucide-react';

interface EmptyDropzoneProps {
  isDragActive: boolean;
  onBrowseClick: () => void;
}

export const EmptyDropzone: React.FC<EmptyDropzoneProps> = ({ isDragActive, onBrowseClick }) => {
  return (
    <div className="flex-1 flex items-center justify-center p-6 sm:p-10 bg-[#090B0F]">
      <div
        data-testid="empty-dropzone"
        className={`w-full max-w-2xl rounded-xl border border-dashed px-6 py-14 sm:px-12 sm:py-16 text-center transition-colors ${
          isDragActive
            ? 'border-blue-400 bg-blue-500/10'
            : 'border-[#2B3345] bg-[#0E1118] hover:border-[#3E4A63]'
        }`}
      >
        <div className="w-12 h-12 rounded-xl bg-[#161C29] border border-[#283246] flex items-center justify-center mx-auto mb-5">
          <ImagePlus className="w-6 h-6 text-blue-400" aria-hidden="true" />
        </div>

        <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-tight text-[#F4F6FA] [text-wrap:balance]">
          Drop images to resize and compress locally
        </h1>

        <p className="mt-2.5 text-[14px] text-[#94A0B8] max-w-md mx-auto leading-relaxed">
          Convert single files or entire batches directly inside your browser with HTML5 Canvas.
          Your files never leave your device.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onBrowseClick}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-[14px] font-semibold text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0E1118]"
          >
            <ImagePlus className="w-4 h-4" aria-hidden="true" />
            <span>Select Images</span>
          </button>

          <span className="inline-flex items-center gap-1.5 text-[13px] text-[#8B97AF] px-2 py-1">
            <ClipboardPaste className="w-4 h-4 text-[#6B778F]" aria-hidden="true" />
            <span>
              or paste with <kbd className="font-mono text-[#D4DCEB]">Ctrl+V</kbd> /{' '}
              <kbd className="font-mono text-[#D4DCEB]">Cmd+V</kbd>
            </span>
          </span>
        </div>

        <div className="mt-8 pt-6 border-t border-[#1C2230] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12px] text-[#7D89A0]">
          <span>Supports JPG, PNG, WebP, GIF</span>
          <span aria-hidden="true">·</span>
          <span>EXIF stripped automatically</span>
          <span aria-hidden="true">·</span>
          <span>Zero uploads</span>
        </div>
      </div>
    </div>
  );
};
