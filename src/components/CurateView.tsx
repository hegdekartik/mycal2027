import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarHeart,
  Check,
  Crop,
  ImagePlus,
  LayoutGrid,
  MessageSquareText,
  ScanFace,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CalendarSettings, MonthData, PageFormatId, PhotoItem } from '../types';
import {
  getCollageContainerRect,
  MONTH_NAMES,
  MONTH_SHORT,
  PAGE_FORMATS,
  YEAR,
} from '../lib/calendar2027';
import {
  getLayoutsForCount,
  getSlotAspect,
  resolveLayout,
} from '../lib/collageLayouts';
import { CollageImage } from './CollageImage';

interface CurateViewProps {
  months: MonthData[];
  photosByMonth: PhotoItem[][];
  settings: CalendarSettings;
  assignMode: 'even' | 'exif';
  onAssignModeChange: (mode: 'even' | 'exif') => void;
  onFormatChange: (format: PageFormatId) => void;
  uploadStatus: { label: string; progress: number } | null;
  totalPhotos: number;
  monthsFilled: number;
  onBatchUpload: (files: FileList) => void;
  onMonthUpload: (monthIndex: number, files: FileList) => void;
  onOpenMonthEditor: (monthIndex: number) => void;
  onOpenCrop: (photo: PhotoItem, slotAspect: number, slotLabel: string) => void;
  onCycleLayout: (monthIndex: number) => void;
  onMovePhotoToMonth: (photoId: string, targetMonth: number) => void;
  onRequestClearAll: () => void;
  onGoToExport: () => void;
}

export const CurateView: React.FC<CurateViewProps> = ({
  months,
  photosByMonth,
  settings,
  assignMode,
  onAssignModeChange,
  onFormatChange,
  uploadStatus,
  totalPhotos,
  monthsFilled,
  onBatchUpload,
  onMonthUpload,
  onOpenMonthEditor,
  onOpenCrop,
  onCycleLayout,
  onMovePhotoToMonth,
  onRequestClearAll,
  onGoToExport,
}) => {
  const batchInputRef = useRef<HTMLInputElement>(null);
  const monthInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [batchDragOver, setBatchDragOver] = useState(false);
  const [windowFileDrag, setWindowFileDrag] = useState(false);
  const [dragOverMonth, setDragOverMonth] = useState<number | null>(null);
  const [draggingPhotoId, setDraggingPhotoId] = useState<string | null>(null);

  const format = PAGE_FORMATS[settings.format];
  const collageRect = getCollageContainerRect(format);
  const gapPx = settings.showGapBorders ? 4 : 0;

  // Full-window drag-and-drop indicator for files (ignores internal photo-to-month drags)
  useEffect(() => {
    let dragDepth = 0;

    const isFileDrag = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes('Files');

    const onDragEnter = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      dragDepth++;
      setWindowFileDrag(true);
    };

    const onDragLeave = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) setWindowFileDrag(false);
    };

    const onDragOver = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
    };

    const onDrop = (e: DragEvent) => {
      dragDepth = 0;
      setWindowFileDrag(false);
      // Only handle if not already caught by a month card or dropzone
      if (!e.defaultPrevented && e.dataTransfer?.files?.length) {
        e.preventDefault();
        onBatchUpload(e.dataTransfer.files);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [onBatchUpload]);

  const handleBatchDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setBatchDragOver(false);
    setWindowFileDrag(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onBatchUpload(e.dataTransfer.files);
    }
  };

  const handleMonthDrop = (e: React.DragEvent, monthIndex: number) => {
    e.preventDefault();
    setDragOverMonth(null);
    setWindowFileDrag(false);
    const draggedId = e.dataTransfer.getData('application/x-mycal-photo') || draggingPhotoId;
    if (draggedId) {
      onMovePhotoToMonth(draggedId, monthIndex);
      setDraggingPhotoId(null);
      return;
    }
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onMonthUpload(monthIndex, e.dataTransfer.files);
    }
  };

  const scrollToMonth = (monthIndex: number) => {
    const el = document.getElementById(`month-card-${monthIndex}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const emptyMonths = months
    .filter((m) => photosByMonth[m.monthIndex].length === 0)
    .map((m) => m.monthIndex);

  return (
    <div className="animate-step-in space-y-6 sm:space-y-8">
      {/* Shared hidden batch file input */}
      <input
        ref={batchInputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onBatchUpload(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Full-viewport subtle file drop cue */}
      {windowFileDrag && dragOverMonth === null && !batchDragOver && (
        <div
          aria-hidden="true"
          className="fixed inset-4 z-50 pointer-events-none rounded-3xl border-2 border-dashed border-[#18181b] bg-[#f7f6f2]/88 backdrop-blur-xs flex flex-col items-center justify-center gap-3 animate-fade-in shadow-2xl"
        >
          <div className="w-14 h-14 rounded-2xl bg-[#18181b] text-white flex items-center justify-center shadow-lg">
            <Upload className="w-6 h-6" />
          </div>
          <p className="font-serif font-bold text-2xl text-[#18181b]">
            Drop photos anywhere to add
          </p>
          <p className="text-sm text-[#524d47]">
            {assignMode === 'exif'
              ? 'Matched to the month each photo was taken (with even fallback)'
              : 'Spread evenly across your least-filled months'}
          </p>
        </div>
      )}

      {totalPhotos === 0 ? (
        /* First-run editorial hero & inviting dropzone */
        <div className="space-y-6 pt-2 sm:pt-4">
          <div className="text-center max-w-2xl mx-auto">
            <h1 className="font-serif font-bold text-4xl sm:text-5xl text-[#18181b] tracking-[-0.025em] leading-[1.06]">
              Your {YEAR}, in print &amp; pixels
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#524d47] leading-relaxed">
              Add 12 or more photos to build balanced monthly collages. Faces are automatically kept in frame, and your photos never leave your device.
            </p>
          </div>

          <div className="max-w-3xl mx-auto">
            <div
              onDragOver={(e) => {
                if (!Array.from(e.dataTransfer.types).includes('Files')) return;
                e.preventDefault();
                setBatchDragOver(true);
              }}
              onDragLeave={() => setBatchDragOver(false)}
              onDrop={handleBatchDrop}
              className={`relative rounded-3xl border-2 border-dashed transition-all p-6 sm:p-9 text-center ${
                batchDragOver
                  ? 'border-[#18181b] bg-white shadow-lg scale-[1.01]'
                  : 'border-[#d6d1c7] bg-white/80 hover:border-[#18181b]/45 hover:bg-white'
              }`}
            >
              <div className="flex flex-col items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#18181b] text-[#faf9f6] flex items-center justify-center shadow-sm">
                  <Upload className="w-5 h-5" strokeWidth={1.8} />
                </div>

                <div>
                  <p className="text-base sm:text-lg font-semibold text-[#18181b]">
                    Drop 12 or more photos here
                  </p>
                  <p className="mt-1 text-xs sm:text-sm text-[#524d47]">
                    {assignMode === 'exif'
                      ? 'Automatically sorted by capture month when EXIF dates are available'
                      : 'Spread evenly from January through December — rearrange anytime'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => batchInputRef.current?.click()}
                    disabled={Boolean(uploadStatus)}
                    className="min-h-11 px-6 rounded-xl bg-[#18181b] text-white text-sm font-semibold hover:bg-zinc-800 active:scale-[0.98] transition-all inline-flex items-center gap-2 shadow-sm disabled:opacity-60"
                  >
                    <ImagePlus className="w-4 h-4" />
                    Choose photos
                  </button>

                  <div
                    role="group"
                    aria-label="How to assign batch photos"
                    className="inline-flex items-center p-1 rounded-xl bg-stone-100 border border-[#e4e0d6] text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onAssignModeChange('even')}
                      className={`min-h-9 px-3 rounded-lg font-medium transition-colors ${
                        assignMode === 'even'
                          ? 'bg-white text-[#18181b] shadow-2xs'
                          : 'text-[#524d47] hover:text-[#18181b]'
                      }`}
                    >
                      Spread evenly
                    </button>
                    <button
                      type="button"
                      onClick={() => onAssignModeChange('exif')}
                      className={`min-h-9 px-3 rounded-lg font-medium transition-colors ${
                        assignMode === 'exif'
                          ? 'bg-white text-[#18181b] shadow-2xs'
                          : 'text-[#524d47] hover:text-[#18181b]'
                      }`}
                    >
                      By month taken
                    </button>
                  </div>
                </div>

                {uploadStatus && (
                  <div className="w-full max-w-md pt-2 space-y-1.5" role="status" aria-live="polite">
                    <div className="flex items-center justify-between text-xs text-[#524d47]">
                      <span className="truncate pr-2">{uploadStatus.label}</span>
                      <span className="tabular-nums font-medium shrink-0">
                        {Math.round(uploadStatus.progress * 100)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-stone-200 overflow-hidden">
                      <div
                        className="h-full bg-[#18181b] rounded-full transition-all duration-200"
                        style={{ width: `${Math.round(uploadStatus.progress * 100)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Subtle 3-step guide */}
            <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-4 text-center text-[11px] sm:text-xs text-[#524d47]">
              <div className="rounded-2xl bg-white/60 border border-[#e4e0d6]/80 px-2.5 py-2.5 flex flex-col sm:flex-row items-center justify-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-stone-200/80 text-[#18181b] font-semibold text-[10px] inline-flex items-center justify-center shrink-0">
                  1
                </span>
                <span>Add photos</span>
              </div>
              <div className="rounded-2xl bg-white/60 border border-[#e4e0d6]/80 px-2.5 py-2.5 flex flex-col sm:flex-row items-center justify-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-stone-200/80 text-[#18181b] font-semibold text-[10px] inline-flex items-center justify-center shrink-0">
                  2
                </span>
                <span>Auto-frame &amp; crop</span>
              </div>
              <div className="rounded-2xl bg-white/60 border border-[#e4e0d6]/80 px-2.5 py-2.5 flex flex-col sm:flex-row items-center justify-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-stone-200/80 text-[#18181b] font-semibold text-[10px] inline-flex items-center justify-center shrink-0">
                  3
                </span>
                <span>Save PDF / PNG</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Compact workspace ribbon once photos exist */
        <div
          onDragOver={(e) => {
            if (!Array.from(e.dataTransfer.types).includes('Files')) return;
            e.preventDefault();
            setBatchDragOver(true);
          }}
          onDragLeave={() => setBatchDragOver(false)}
          onDrop={handleBatchDrop}
          className={`rounded-3xl border transition-all p-4 sm:p-5 space-y-4 ${
            batchDragOver
              ? 'border-[#18181b] bg-white shadow-lg ring-2 ring-[#18181b]/10'
              : 'border-[#e4e0d6] bg-white/90 shadow-2xs'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center flex-wrap gap-2">
                <h1 className="font-serif font-bold text-2xl sm:text-[26px] text-[#18181b] tracking-[-0.02em] leading-none">
                  Your {YEAR} Calendar
                </h1>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                    monthsFilled === 12
                      ? 'bg-emerald-50 border border-emerald-200/80 text-emerald-800'
                      : 'bg-amber-50 border border-amber-200/80 text-amber-900'
                  }`}
                >
                  {monthsFilled === 12 ? (
                    <>
                      <Check className="w-3 h-3" strokeWidth={2.5} />
                      All 12 months filled
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3 text-[#b84d27]" />
                      {monthsFilled}/12 months filled
                    </>
                  )}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#524d47]">
                {totalPhotos} {totalPhotos === 1 ? 'photo' : 'photos'} curated · Click any photo to crop, or drag between months to swap
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => batchInputRef.current?.click()}
                disabled={Boolean(uploadStatus)}
                className="min-h-10 px-4 rounded-xl bg-[#18181b] text-white text-xs sm:text-sm font-semibold hover:bg-zinc-800 active:scale-[0.98] transition-all inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <ImagePlus className="w-4 h-4" />
                Add photos
              </button>

              <div
                role="group"
                aria-label="How to assign batch photos"
                className="inline-flex items-center p-1 rounded-xl bg-stone-100 border border-[#e4e0d6] text-xs"
              >
                <button
                  type="button"
                  onClick={() => onAssignModeChange('even')}
                  className={`min-h-8 px-2.5 rounded-lg font-medium transition-colors ${
                    assignMode === 'even'
                      ? 'bg-white text-[#18181b] shadow-2xs'
                      : 'text-[#524d47] hover:text-[#18181b]'
                  }`}
                >
                  Even
                </button>
                <button
                  type="button"
                  onClick={() => onAssignModeChange('exif')}
                  className={`min-h-8 px-2.5 rounded-lg font-medium transition-colors ${
                    assignMode === 'exif'
                      ? 'bg-white text-[#18181b] shadow-2xs'
                      : 'text-[#524d47] hover:text-[#18181b]'
                  }`}
                >
                  Date taken
                </button>
              </div>

              <button
                type="button"
                onClick={onGoToExport}
                className="min-h-10 px-4 rounded-xl border border-[#d6d1c7] bg-white text-xs sm:text-sm font-semibold text-[#18181b] hover:bg-stone-50 inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Preview &amp; Save</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {uploadStatus && (
            <div className="space-y-1.5 pt-1" role="status" aria-live="polite">
              <div className="flex items-center justify-between text-xs text-[#524d47]">
                <span className="truncate pr-2">{uploadStatus.label}</span>
                <span className="tabular-nums font-medium shrink-0">
                  {Math.round(uploadStatus.progress * 100)}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-stone-200 overflow-hidden">
                <div
                  className="h-full bg-[#18181b] rounded-full transition-all duration-200"
                  style={{ width: `${Math.round(uploadStatus.progress * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* 12-month visual readiness bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
            {MONTH_SHORT.map((short, idx) => {
              const count = photosByMonth[idx].length;
              return (
                <button
                  key={short}
                  type="button"
                  onClick={() => scrollToMonth(idx)}
                  title={`${MONTH_NAMES[idx]}: ${count} ${count === 1 ? 'photo' : 'photos'}`}
                  className={`flex-1 min-w-[44px] h-8 px-1.5 rounded-xl border text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-all ${
                    count > 0
                      ? 'bg-[#18181b] border-[#18181b] text-white hover:bg-zinc-800'
                      : 'bg-[#faf9f6] border-dashed border-[#d6d1c7] text-[#666058] hover:border-[#18181b]/40 hover:text-[#18181b]'
                  }`}
                >
                  <span>{short}</span>
                  {count > 0 && (
                    <span className="text-[10px] opacity-70 tabular-nums leading-none">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {emptyMonths.length > 0 && emptyMonths.length <= 6 && (
            <p className="text-[11px] text-[#666058]">
              Still empty:{' '}
              {emptyMonths.map((mIdx, i) => (
                <React.Fragment key={mIdx}>
                  {i > 0 && ', '}
                  <button
                    type="button"
                    onClick={() => monthInputRefs.current[mIdx]?.click()}
                    className="font-medium text-[#b84d27] hover:underline"
                  >
                    {MONTH_SHORT[mIdx]}
                  </button>
                </React.Fragment>
              ))}
              {' '}— click a month name to add photos directly.
            </p>
          )}
        </div>
      )}

      {/* Section divider with inline format switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e0d6] pb-3">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold text-[#18181b]">
            Monthly Collages
          </h2>
          <span className="text-xs text-[#666058] hidden md:inline">
            Click a photo to crop · Click a month name to manage
          </span>
        </div>

        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-xs text-[#524d47]">
            <span className="hidden sm:inline text-[#666058]">Format:</span>
            <select
              aria-label="Calendar page format"
              value={settings.format}
              onChange={(e) => onFormatChange(e.target.value as PageFormatId)}
              className="h-8 px-2.5 rounded-lg border border-[#e4e0d6] bg-white text-xs font-medium text-[#18181b] hover:border-stone-300"
            >
              {(Object.keys(PAGE_FORMATS) as PageFormatId[]).map((id) => (
                <option key={id} value={id}>
                  {PAGE_FORMATS[id].name}
                </option>
              ))}
            </select>
          </label>

          {totalPhotos > 0 && (
            <button
              type="button"
              onClick={onRequestClearAll}
              className="h-8 px-2 rounded-lg text-xs font-medium text-[#666058] hover:text-red-600 hover:bg-red-50/70 inline-flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear all</span>
            </button>
          )}
        </div>
      </div>

      {/* 12 Month Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {months.map((month) => {
          const mPhotos = photosByMonth[month.monthIndex];
          const layout = resolveLayout(mPhotos.length, month.layoutId, collageRect.aspect);
          const layoutOptions = getLayoutsForCount(mPhotos.length, collageRect.aspect);
          const isOver = dragOverMonth === month.monthIndex;
          const isMoveTarget = isOver && Boolean(draggingPhotoId);
          const hasCaption = month.caption.trim().length > 0;
          const specialCount = month.specialDates.length;

          return (
            <article
              key={month.monthIndex}
              id={`month-card-${month.monthIndex}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverMonth(month.monthIndex);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDragOverMonth(null);
                }
              }}
              onDrop={(e) => handleMonthDrop(e, month.monthIndex)}
              className={`group rounded-2xl bg-white border transition-all overflow-hidden flex flex-col ${
                isOver
                  ? 'border-[#18181b] ring-2 ring-[#18181b]/20 shadow-lg -translate-y-0.5'
                  : 'border-[#e4e0d6] hover:border-stone-300 shadow-2xs hover:shadow-md'
              }`}
            >
              {/* Hidden per-month file input */}
              <input
                ref={(el) => {
                  monthInputRefs.current[month.monthIndex] = el;
                }}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onMonthUpload(month.monthIndex, e.target.files);
                    e.target.value = '';
                  }
                }}
              />

              {/* Live Collage Frame */}
              <div
                className="relative w-full bg-[#f4f3ef] overflow-hidden"
                style={{ aspectRatio: String(collageRect.aspect) }}
              >
                {mPhotos.length === 0 || !layout ? (
                  <button
                    type="button"
                    onClick={() => monthInputRefs.current[month.monthIndex]?.click()}
                    className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[#666058] hover:text-[#18181b] hover:bg-stone-100/80 transition-colors p-4"
                  >
                    <span className="font-serif font-normal text-3xl text-stone-300 leading-none">
                      {String(month.monthIndex + 1).padStart(2, '0')}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium">
                      <ImagePlus className="w-3.5 h-3.5" />
                      Add photos
                    </span>
                  </button>
                ) : (
                  layout.rects.map((rect, idx) => {
                    const photo = mPhotos[idx];
                    if (!photo) return null;
                    const eps = 0.002;
                    const half = gapPx / 2;
                    const leftInset = rect.x > eps ? half : 0;
                    const rightInset = rect.x + rect.w < 1 - eps ? half : 0;
                    const topInset = rect.y > eps ? half : 0;
                    const bottomInset = rect.y + rect.h < 1 - eps ? half : 0;
                    const slotAspect = getSlotAspect(rect, collageRect.aspect);
                    const hasFace =
                      photo.crop.source === 'face-native' || photo.crop.source === 'face-ai';

                    return (
                      <button
                        key={photo.id}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          setDraggingPhotoId(photo.id);
                          e.dataTransfer.setData('application/x-mycal-photo', photo.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragEnd={() => {
                          setDraggingPhotoId(null);
                          setDragOverMonth(null);
                        }}
                        onClick={() =>
                          onOpenCrop(
                            photo,
                            slotAspect,
                            `${MONTH_NAMES[month.monthIndex]} · Photo ${idx + 1}`
                          )
                        }
                        aria-label={`Adjust crop for ${MONTH_NAMES[month.monthIndex]} photo ${idx + 1}`}
                        style={{
                          position: 'absolute',
                          left: `calc(${rect.x * 100}% + ${leftInset}px)`,
                          top: `calc(${rect.y * 100}% + ${topInset}px)`,
                          width: `calc(${rect.w * 100}% - ${leftInset + rightInset}px)`,
                          height: `calc(${rect.h * 100}% - ${topInset + bottomInset}px)`,
                        }}
                        className="group/tile overflow-hidden bg-stone-200 focus-visible:z-10"
                      >
                        <CollageImage photo={photo} />
                        {/* Subtle hover crop affordance */}
                        <span className="absolute inset-0 bg-black/0 group-hover/tile:bg-black/30 transition-colors flex items-center justify-center pointer-events-none">
                          <span className="opacity-0 group-hover/tile:opacity-100 transition-opacity px-2 py-1 rounded-full bg-black/68 text-white text-[10px] font-medium inline-flex items-center gap-1 backdrop-blur-xs">
                            <Crop className="w-2.5 h-2.5" />
                            Crop
                          </span>
                        </span>
                        {/* Tiny face-centered indicator */}
                        {hasFace && mPhotos.length <= 4 && (
                          <span
                            title="Face auto-centered"
                            className="absolute bottom-1.5 left-1.5 w-5 h-5 rounded-full bg-black/55 text-emerald-300 flex items-center justify-center backdrop-blur-xs pointer-events-none"
                          >
                            <ScanFace className="w-3 h-3" />
                          </span>
                        )}
                      </button>
                    );
                  })
                )}

                {/* Crisp drop target overlay */}
                {isOver && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-[#18181b]/70 backdrop-blur-[2px] flex flex-col items-center justify-center gap-1.5 text-white pointer-events-none animate-fade-in"
                  >
                    <ImagePlus className="w-5 h-5" />
                    <span className="text-xs font-semibold">
                      {isMoveTarget
                        ? `Move to ${MONTH_SHORT[month.monthIndex]}`
                        : `Add to ${MONTH_SHORT[month.monthIndex]}`}
                    </span>
                  </div>
                )}
              </div>

              {/* Card footer */}
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white border-t border-[#f0ede6]">
                <button
                  type="button"
                  onClick={() => onOpenMonthEditor(month.monthIndex)}
                  className="min-w-0 flex-1 text-left hover:opacity-75 transition-opacity"
                  aria-label={`Manage ${MONTH_NAMES[month.monthIndex]}`}
                >
                  <div className="flex items-baseline gap-1.5 min-w-0">
                    <span className="font-serif font-semibold text-lg text-[#18181b] leading-none truncate">
                      {MONTH_NAMES[month.monthIndex]}
                    </span>
                    <span className="text-[11px] tabular-nums text-[#666058] shrink-0">
                      {mPhotos.length > 0 ? mPhotos.length : 'Empty'}
                    </span>
                  </div>
                  {(hasCaption || specialCount > 0) && (
                    <div className="mt-1 flex items-center gap-2 text-[10px] text-[#666058]">
                      {hasCaption && (
                        <span className="inline-flex items-center gap-0.5 truncate max-w-[110px]" title={month.caption}>
                          <MessageSquareText className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{month.caption}</span>
                        </span>
                      )}
                      {specialCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[#b84d27] font-medium shrink-0">
                          <CalendarHeart className="w-2.5 h-2.5" />
                          {specialCount}
                        </span>
                      )}
                    </div>
                  )}
                </button>

                <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                  {layoutOptions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onCycleLayout(month.monthIndex)}
                      title={`Switch layout (${layout?.label ?? 'Default'})`}
                      aria-label={`Switch collage layout for ${MONTH_NAMES[month.monthIndex]}`}
                      className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-[#524d47] hover:bg-stone-100 hover:text-[#18181b] transition-colors"
                    >
                      <LayoutGrid className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => monthInputRefs.current[month.monthIndex]?.click()}
                    title={`Add photos to ${MONTH_NAMES[month.monthIndex]}`}
                    aria-label={`Add photos to ${MONTH_NAMES[month.monthIndex]}`}
                    className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-[#524d47] hover:bg-stone-100 hover:text-[#18181b] transition-colors"
                  >
                    <ImagePlus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenMonthEditor(month.monthIndex)}
                    title={`Manage ${MONTH_NAMES[month.monthIndex]}`}
                    aria-label={`Manage ${MONTH_NAMES[month.monthIndex]}`}
                    className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-[#524d47] hover:bg-stone-100 hover:text-[#18181b] transition-colors"
                  >
                    <SlidersHorizontal className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Bottom CTA */}
      <div className="pt-4 pb-8 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={onGoToExport}
          className="min-h-12 px-8 rounded-2xl bg-[#18181b] text-white text-sm sm:text-base font-semibold hover:bg-zinc-800 active:scale-[0.98] transition-all shadow-lg inline-flex items-center gap-2.5"
        >
          <span>Preview &amp; Save {YEAR} Calendar</span>
          <ArrowRight className="w-4 h-4" />
        </button>
        <p className="text-xs text-[#666058] text-center">
          Auto-saved locally in your browser · Export PDF print book or individual phone-ready PNGs
        </p>
      </div>
    </div>
  );
};
