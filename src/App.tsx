import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import type {
  AppNotice,
  ImageItem,
  OptimizationSettings,
  OutputFormat,
  ResizePreset,
} from './types/image';
import { calculateTargetDimensions, validateImageFile } from './utils/imageMath';
import {
  decodeImageFile,
  detectAvifEncodeSupport,
  optimizeImageOnCanvas,
} from './utils/canvasOptimizer';
import { downloadBatchAsZip, downloadSingleImage } from './utils/downloadHelpers';
import { ControlSidebar } from './components/ControlSidebar';
import { CompareViewer } from './components/CompareViewer';
import { QueueStrip } from './components/QueueStrip';
import { EmptyDropzone } from './components/EmptyDropzone';
import { NoticesBar } from './components/NoticesBar';

const DEFAULT_SETTINGS: OptimizationSettings = {
  format: 'webp',
  quality: 80,
  preset: 'original',
  customMaxWidth: 1200,
};

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  const [settings, setSettings] = useState<OptimizationSettings>(DEFAULT_SETTINGS);
  const [qualityDraft, setQualityDraft] = useState<number>(DEFAULT_SETTINGS.quality);
  const [customWidthDraft, setCustomWidthDraft] = useState<number>(DEFAULT_SETTINGS.customMaxWidth);
  const [avifSupported, setAvifSupported] = useState<boolean | null>(null);

  const [items, setItems] = useState<ImageItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notices, setNotices] = useState<AppNotice[]>([]);
  const [isDragActive, setIsDragActive] = useState(false);
  const [isZipping, setIsZipping] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);
  const qualityTimerRef = useRef<number | null>(null);
  const customWidthTimerRef = useRef<number | null>(null);
  const batchRunIdRef = useRef(0);
  const itemsRef = useRef<ImageItem[]>([]);
  const pasteCounterRef = useRef(1);

  itemsRef.current = items;

  // Detect browser-native AVIF Canvas encoding support on mount
  useEffect(() => {
    let active = true;
    detectAvifEncodeSupport().then((supported) => {
      if (active) setAvifSupported(supported);
    });
    return () => {
      active = false;
    };
  }, []);

  // Cleanup all object URLs on unmount
  useEffect(() => {
    return () => {
      if (qualityTimerRef.current) window.clearTimeout(qualityTimerRef.current);
      if (customWidthTimerRef.current) window.clearTimeout(customWidthTimerRef.current);
      itemsRef.current.forEach((item) => {
        URL.revokeObjectURL(item.originalUrl);
        if (item.optimized) URL.revokeObjectURL(item.optimized.url);
      });
    };
  }, []);

  const pushNotice = useCallback((notice: Omit<AppNotice, 'id'>) => {
    setNotices((prev) => {
      // Avoid stacking identical notices back-to-back
      const duplicate = prev.find(
        (n) => n.title === notice.title && n.detail === notice.detail,
      );
      if (duplicate) return prev;
      return [{ ...notice, id: createId() }, ...prev].slice(0, 4);
    });
  }, []);

  const dismissNotice = useCallback((id: string) => {
    setNotices((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const optimizeSingleItem = useCallback(
    async (
      item: ImageItem,
      activeSettings: OptimizationSettings,
      canEncodeAvif: boolean,
      runId: number,
    ) => {
      try {
        const output = await optimizeImageOnCanvas(
          item.originalUrl,
          item.originalWidth,
          item.originalHeight,
          activeSettings,
          canEncodeAvif,
        );

        // If a newer settings run started or item was removed, discard stale output URL
        if (batchRunIdRef.current !== runId) {
          URL.revokeObjectURL(output.url);
          return;
        }

        if (output.avifFallbackUsed && avifSupported !== false) {
          setAvifSupported(false);
        }

        setItems((prev) => {
          const exists = prev.some((i) => i.id === item.id);
          if (!exists) {
            URL.revokeObjectURL(output.url);
            return prev;
          }
          return prev.map((existing) => {
            if (existing.id !== item.id) return existing;
            if (existing.optimized) {
              URL.revokeObjectURL(existing.optimized.url);
            }
            return {
              ...existing,
              status: 'ready',
              errorMessage: undefined,
              optimized: output,
            };
          });
        });
      } catch (err) {
        if (batchRunIdRef.current !== runId) return;
        const message = err instanceof Error ? err.message : 'Unable to optimize image.';
        setItems((prev) =>
          prev.map((existing) =>
            existing.id === item.id
              ? { ...existing, status: 'error', errorMessage: message }
              : existing,
          ),
        );
      }
    },
    [avifSupported],
  );

  // Re-optimize all items whenever committed settings change (prioritizing the selected image)
  useEffect(() => {
    if (itemsRef.current.length === 0) return;

    const runId = ++batchRunIdRef.current;
    const canEncodeAvif = avifSupported === true;
    const snapshot = [...itemsRef.current];

    // Process currently selected image first so live preview responds immediately
    snapshot.sort((a, b) => {
      if (a.id === selectedId) return -1;
      if (b.id === selectedId) return 1;
      return 0;
    });

    setItems((prev) =>
      prev.map((item) => ({
        ...item,
        status: 'processing',
      })),
    );

    let cancelled = false;
    (async () => {
      for (const item of snapshot) {
        if (cancelled || batchRunIdRef.current !== runId) break;
        await optimizeSingleItem(item, settings, canEncodeAvif, runId);
        // Yield briefly to keep UI responsive across large batches
        await new Promise((resolve) => window.setTimeout(resolve, 0));
      }
    })();

    return () => {
      cancelled = true;
    };
    // Intentionally triggered on settings / avifSupported change (not selectedId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings, avifSupported]);

  const handleIncomingFiles = useCallback(
    async (rawFiles: File[]) => {
      if (rawFiles.length === 0) return;

      const unsupportedNames: string[] = [];
      const validPairs: Array<{ file: File; normalizedMime: string }> = [];

      for (const file of rawFiles) {
        const validation = validateImageFile(file.name, file.type);
        if (validation.valid) {
          validPairs.push({ file, normalizedMime: validation.normalizedMime });
        } else {
          unsupportedNames.push(file.name || 'Unnamed file');
        }
      }

      if (unsupportedNames.length > 0) {
        const listed =
          unsupportedNames.length <= 3
            ? unsupportedNames.join(', ')
            : `${unsupportedNames.slice(0, 3).join(', ')} and ${unsupportedNames.length - 3} more`;
        pushNotice({
          tone: 'error',
          title: 'Unsupported file skipped',
          detail: `${listed}. Only JPG, PNG, WebP, and GIF images are supported.`,
        });
      }

      if (validPairs.length === 0) return;

      const decodedItems: ImageItem[] = [];
      const animatedGifNames: string[] = [];

      for (const { file, normalizedMime } of validPairs) {
        try {
          const decoded = await decodeImageFile(file, normalizedMime);
          if (decoded.isAnimatedGif) {
            animatedGifNames.push(file.name);
          }

          decodedItems.push({
            id: createId(),
            file,
            name: file.name,
            mimeType: normalizedMime,
            originalSize: file.size,
            originalWidth: decoded.width,
            originalHeight: decoded.height,
            originalUrl: decoded.originalUrl,
            isGif: decoded.isGif,
            isAnimatedGif: decoded.isAnimatedGif,
            status: 'processing',
            optimized: null,
          });
        } catch (err) {
          pushNotice({
            tone: 'error',
            title: `Could not read ${file.name}`,
            detail: err instanceof Error ? err.message : 'File appears to be unreadable.',
          });
        }
      }

      if (animatedGifNames.length > 0) {
        pushNotice({
          tone: 'warning',
          title: 'Animated GIF detected',
          detail: `${animatedGifNames.join(', ')} — HTML5 Canvas captures the first frame only.`,
        });
      }

      if (decodedItems.length === 0) return;

      const canEncodeAvif = avifSupported === true;
      const currentSettings = settings;
      const runId = batchRunIdRef.current;

      setItems((prev) => [...prev, ...decodedItems]);
      setSelectedId((prevSelected) => prevSelected ?? decodedItems[0].id);

      // Optimize each newly added item under current settings
      for (const newItem of decodedItems) {
        await optimizeSingleItem(newItem, currentSettings, canEncodeAvif, runId);
      }
    },
    [avifSupported, optimizeSingleItem, pushNotice, settings],
  );

  // Clipboard paste handler (Ctrl+V / Cmd+V)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const clipboard = e.clipboardData;
      if (!clipboard) return;

      const pastedFiles: File[] = [];

      if (clipboard.items && clipboard.items.length > 0) {
        for (const item of Array.from(clipboard.items)) {
          if (item.kind === 'file') {
            const raw = item.getAsFile();
            if (raw) {
              const ext = raw.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
              const hasName = raw.name && raw.name !== 'image.png';
              const file = hasName
                ? raw
                : new File([raw], `pasted-image-${pasteCounterRef.current++}.${ext}`, {
                    type: raw.type || 'image/png',
                  });
              pastedFiles.push(file);
            }
          }
        }
      } else if (clipboard.files && clipboard.files.length > 0) {
        pastedFiles.push(...Array.from(clipboard.files));
      }

      if (pastedFiles.length > 0) {
        e.preventDefault();
        handleIncomingFiles(pastedFiles);
      }
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleIncomingFiles]);

  // Global drag-and-drop handlers
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    if (e.dataTransfer.types.includes('Files')) {
      setIsDragActive(true);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragActive(false);

    const droppedFiles = Array.from(e.dataTransfer.files || []);
    if (droppedFiles.length > 0) {
      handleIncomingFiles(droppedFiles);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length > 0) {
      handleIncomingFiles(selected);
    }
  };

  const triggerFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  // Control handlers with smooth debouncing for sliders & numeric inputs
  const handleFormatChange = useCallback((format: OutputFormat) => {
    setSettings((prev) => (prev.format === format ? prev : { ...prev, format }));
  }, []);

  const handleQualityDraftChange = useCallback((nextQuality: number) => {
    setQualityDraft(nextQuality);
    if (qualityTimerRef.current) window.clearTimeout(qualityTimerRef.current);
    qualityTimerRef.current = window.setTimeout(() => {
      setSettings((prev) =>
        prev.quality === nextQuality ? prev : { ...prev, quality: nextQuality },
      );
    }, 120);
  }, []);

  const handleQualityCommit = useCallback((nextQuality: number) => {
    if (qualityTimerRef.current) window.clearTimeout(qualityTimerRef.current);
    setQualityDraft(nextQuality);
    setSettings((prev) =>
      prev.quality === nextQuality ? prev : { ...prev, quality: nextQuality },
    );
  }, []);

  const handlePresetChange = useCallback((preset: ResizePreset) => {
    setSettings((prev) => (prev.preset === preset ? prev : { ...prev, preset }));
  }, []);

  const handleCustomWidthChange = useCallback((nextWidth: number) => {
    setCustomWidthDraft(nextWidth);
    if (customWidthTimerRef.current) window.clearTimeout(customWidthTimerRef.current);
    customWidthTimerRef.current = window.setTimeout(() => {
      if (nextWidth >= 16) {
        setSettings((prev) =>
          prev.customMaxWidth === nextWidth ? prev : { ...prev, customMaxWidth: nextWidth },
        );
      }
    }, 180);
  }, []);

  const handleRemoveItem = useCallback((id: string) => {
    setItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.originalUrl);
        if (target.optimized) URL.revokeObjectURL(target.optimized.url);
      }
      const next = prev.filter((item) => item.id !== id);
      setSelectedId((curr) => {
        if (curr !== id) return curr;
        return next[0]?.id ?? null;
      });
      return next;
    });
  }, []);

  const handleClearAll = useCallback(() => {
    batchRunIdRef.current += 1;
    itemsRef.current.forEach((item) => {
      URL.revokeObjectURL(item.originalUrl);
      if (item.optimized) URL.revokeObjectURL(item.optimized.url);
    });
    setItems([]);
    setSelectedId(null);
    setNotices([]);
  }, []);

  const handleDownloadAllZip = useCallback(async () => {
    if (isZipping) return;
    setIsZipping(true);
    try {
      await downloadBatchAsZip(itemsRef.current);
    } catch (err) {
      pushNotice({
        tone: 'error',
        title: 'ZIP export failed',
        detail: err instanceof Error ? err.message : 'Unable to create ZIP archive.',
      });
    } finally {
      setIsZipping(false);
    }
  }, [isZipping, pushNotice]);

  const activeItem = useMemo(
    () => items.find((item) => item.id === selectedId) ?? items[0] ?? null,
    [items, selectedId],
  );

  const activeImageDims = useMemo(() => {
    if (!activeItem) return null;
    return calculateTargetDimensions(
      activeItem.originalWidth,
      activeItem.originalHeight,
      settings.preset,
      customWidthDraft,
    );
  }, [activeItem, settings.preset, customWidthDraft]);

  const effectiveSidebarSettings = useMemo(
    () => ({ ...settings, customMaxWidth: customWidthDraft }),
    [settings, customWidthDraft],
  );

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="min-h-screen lg:h-screen flex flex-col bg-[#090B0F] text-[#F4F6FA] relative"
    >
      {/* Hidden native file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif"
        aria-label="Upload image files"
        onChange={handleFileInputChange}
        className="sr-only"
      />

      {/* Full-window drag overlay when queue is already populated */}
      {isDragActive && items.length > 0 && (
        <div className="fixed inset-0 z-50 bg-[#090B0F]/85 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none">
          <div className="rounded-xl border-2 border-dashed border-blue-400 bg-[#111726]/95 px-10 py-8 text-center">
            <p className="text-[18px] font-semibold text-[#F4F6FA]">Drop images to add to queue</p>
            <p className="text-[13px] text-[#98A4BC] mt-1">JPG, PNG, WebP, and GIF supported</p>
          </div>
        </div>
      )}

      {/* Clean Single-Row Studio Top Bar */}
      <header className="h-14 px-5 border-b border-[#232936] bg-[#0D1016] flex items-center justify-between gap-6 shrink-0">
        <span className="text-[17px] font-bold tracking-tight text-[#F4F6FA] whitespace-nowrap shrink-0">
          FramePress
        </span>

        <div className="flex items-center gap-2.5 shrink-0">
          {items.length > 0 ? (
            <>
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#283042] bg-[#131722] hover:bg-[#1C2230] hover:border-[#39455E] text-[13px] font-medium text-[#C8D1E0] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <Trash2 className="w-3.5 h-3.5 text-[#8D99B0]" aria-hidden="true" />
                <span>Clear All</span>
              </button>

              <button
                type="button"
                onClick={triggerFilePicker}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#2A3346] bg-[#151A25] hover:bg-[#1E2536] text-[13px] font-medium text-[#F4F6FA] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Images</span>
              </button>
            </>
          ) : (
            <span className="text-[12px] text-[#7D89A0] whitespace-nowrap hidden sm:inline">
              100% browser-native · No uploads
            </span>
          )}
        </div>
      </header>

      {/* Main Split Workspace: Controls Left (desktop) / Preview First (mobile) */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <ControlSidebar
          settings={effectiveSidebarSettings}
          qualityDraft={qualityDraft}
          avifSupported={avifSupported}
          activeImageDims={activeImageDims}
          activeOriginalWidth={activeItem?.originalWidth ?? null}
          hasItems={items.length > 0}
          onFormatChange={handleFormatChange}
          onQualityDraftChange={handleQualityDraftChange}
          onQualityCommit={handleQualityCommit}
          onPresetChange={handlePresetChange}
          onCustomWidthChange={handleCustomWidthChange}
          onBrowseClick={triggerFilePicker}
        />

        <main className="order-1 lg:order-2 flex-1 flex flex-col min-w-0 min-h-0">
          <NoticesBar notices={notices} onDismiss={dismissNotice} />

          {activeItem ? (
            <>
              <CompareViewer
                item={activeItem}
                preset={settings.preset}
                onDownload={downloadSingleImage}
              />
              <QueueStrip
                items={items}
                selectedId={activeItem.id}
                preset={settings.preset}
                isZipping={isZipping}
                onSelect={setSelectedId}
                onDownloadItem={downloadSingleImage}
                onRemoveItem={handleRemoveItem}
                onDownloadAllZip={handleDownloadAllZip}
              />
            </>
          ) : (
            <EmptyDropzone isDragActive={isDragActive} onBrowseClick={triggerFilePicker} />
          )}
        </main>
      </div>
    </div>
  );
}
