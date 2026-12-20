import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Crop,
  ImagePlus,
  LayoutGrid,
  ScanFace,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CalendarSettings, MonthData, PhotoItem } from '../types';
import {
  getCollageContainerRect,
  MONTH_NAMES,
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
  uploadStatus: { label: string; progress: number } | null;
  totalPhotos: number;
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
  uploadStatus,
  totalPhotos,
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
  const [dragOverMonth, setDragOverMonth] = useState<number | null>(null);
  const [draggingPhotoId, setDraggingPhotoId] = useState<string | null>(null);

  const format = PAGE_FORMATS[settings.format];
  const collageRect = getCollageContainerRect(format);
  const gapPx = settings.showGapBorders ? 4 : 0;

  const handleBatchDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setBatchDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onBatchUpload(e.dataTransfer.files);
    }
  };

  const handleMonthDrop = (e: React.DragEvent, monthIndex: number) => {
    e.preventDefault();
    setDragOverMonth(null);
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

  return (
    <div className="animate-step-in space-y-8">
      {/* Calm editorial header */}
      <div className="text-center max-w-2xl mx-auto pt-2 sm:pt-4">
        <h1 className="font-serif font-bold text-4xl sm:text-5xl text-[#18181b] tracking-[-0.025em] leading-[1.06]">
          Your {YEAR}, in print &amp; pixels
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#4a4641] leading-relaxed">
          Upload 12 or more photos to build clean monthly collages. Faces are automatically kept in frame, and nothing ever leaves your device.
        </p>
      </div>

      {/* Batch Upload Dropzone */}
      <div className="max-w-3xl mx-auto">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setBatchDragOver(true);
          }}
          onDragLeave={() => setBatchDragOver(false)}
          onDrop={handleBatchDrop}
          className={`relative rounded-3xl border-2 border-dashed transition-all p-6 sm:p-8 text-center ${
            batchDragOver
              ? 'border-[#18181b] bg-white shadow-lg scale-[1.01]'
              : 'border-[#d6d1c7] bg-white/75 hover:border-[#18181b]/45 hover:bg-white'
          }`}
        >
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

          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#18181b] text-[#faf9f6] flex items-center justify-center shadow-sm">
              <Upload className="w-5 h-5" strokeWidth={1.8} />
            </div>

            <div>
              <p className="text-base sm:text-lg font-semibold text-[#18181b]">
                {totalPhotos === 0
                  ? 'Drop 12 or more photos here'
                  : 'Add more photos to your collage'}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#4a4641]">
                Multiple photos per month automatically arrange into balanced collages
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
                className="inline-flex items-center p-1 rounded-xl bg-stone-100 border border-[#e5e2da] text-xs"
              >
                <button
                  type="button"
                  onClick={() => onAssignModeChange('even')}
                  className={`min-h-9 px-3 rounded-lg font-medium transition-colors ${
                    assignMode === 'even'
                      ? 'bg-white text-[#18181b] shadow-2xs'
                      : 'text-[#4a4641] hover:text-[#18181b]'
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
                      : 'text-[#4a4641] hover:text-[#18181b]'
                  }`}
                >
                  By month taken
                </button>
              </div>
            </div>

            {uploadStatus && (
              <div className="w-full max-w-md pt-2 space-y-1.5" role="status" aria-live="polite">
                <div className="flex items-center justify-between text-xs text-[#4a4641]">
                  <span>{uploadStatus.label}</span>
                  <span className="tabular-nums font-medium">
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
      </div>

      {/* Section divider */}
      <div className="flex items-center justify-between gap-4 border-b border-[#e5e2da] pb-3">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold text-[#18181b]">
            Monthly Collages
          </h2>
          <span className="text-xs text-[#666058] hidden sm:inline">
            Click any photo to crop · Drag between months to move
          </span>
        </div>

        {totalPhotos > 0 && (
          <button
            type="button"
            onClick={onRequestClearAll}
            className="text-xs font-medium text-[#666058] hover:text-red-600 inline-flex items-center gap-1.5 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear all
          </button>
        )}
      </div>

      {/* 12 Month Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {months.map((month) => {
          const mPhotos = photosByMonth[month.monthIndex];
          const layout = resolveLayout(mPhotos.length, month.layoutId, collageRect.aspect);
          const layoutOptions = getLayoutsForCount(mPhotos.length, collageRect.aspect);
          const isOver = dragOverMonth === month.monthIndex;

          return (
            <article
              key={month.monthIndex}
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
                  ? 'border-[#18181b] ring-2 ring-[#18181b]/15 shadow-lg -translate-y-0.5'
                  : 'border-[#e5e2da] hover:border-stone-300 shadow-2xs hover:shadow-md'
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
                          <span className="opacity-0 group-hover/tile:opacity-100 transition-opacity px-2 py-1 rounded-full bg-black/65 text-white text-[10px] font-medium inline-flex items-center gap-1 backdrop-blur-xs">
                            <Crop className="w-2.5 h-2.5" />
                            Crop
                          </span>
                        </span>
                        {/* Tiny face-centered indicator */}
                        {hasFace && mPhotos.length <= 4 && (
                          <span
                            title="Face auto-centered"
                            className="absolute bottom-1.5 left-1.5 w-5 h-5 rounded-full bg-black/50 text-emerald-300 flex items-center justify-center backdrop-blur-xs pointer-events-none"
                          >
                            <ScanFace className="w-3 h-3" />
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              {/* Card footer */}
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white border-t border-[#f0ede6]">
                <button
                  type="button"
                  onClick={() => onOpenMonthEditor(month.monthIndex)}
                  className="min-w-0 text-left flex items-baseline gap-1.5 hover:opacity-75 transition-opacity"
                >
                  <span className="font-serif font-semibold text-lg text-[#18181b] leading-none truncate">
                    {MONTH_NAMES[month.monthIndex]}
                  </span>
                  <span className="text-[11px] tabular-nums text-[#666058] shrink-0">
                    {mPhotos.length > 0 ? mPhotos.length : 'Empty'}
                  </span>
                </button>

                <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                  {layoutOptions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onCycleLayout(month.monthIndex)}
                      title={`Switch layout (${layout?.label ?? 'Default'})`}
                      aria-label={`Switch collage layout for ${MONTH_NAMES[month.monthIndex]}`}
                      className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-[#4a4641] hover:bg-stone-100 hover:text-[#18181b] transition-colors"
                    >
                      <LayoutGrid className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => monthInputRefs.current[month.monthIndex]?.click()}
                    title={`Add photos to ${MONTH_NAMES[month.monthIndex]}`}
                    aria-label={`Add photos to ${MONTH_NAMES[month.monthIndex]}`}
                    className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-[#4a4641] hover:bg-stone-100 hover:text-[#18181b] transition-colors"
                  >
                    <ImagePlus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenMonthEditor(month.monthIndex)}
                    title={`Manage ${MONTH_NAMES[month.monthIndex]}`}
                    aria-label={`Manage ${MONTH_NAMES[month.monthIndex]}`}
                    className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-[#4a4641] hover:bg-stone-100 hover:text-[#18181b] transition-colors"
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
        <p className="text-xs text-[#666058]">
          Auto-saved locally in your browser · Download PDF or individual PNG memory cards
        </p>
      </div>
    </div>
  );
};
