import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Brush,
  Crop,
  Droplets,
  ImagePlus,
  LayoutGrid,
  Leaf,
  Pencil,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  BackdropStyle,
  CalendarSettings,
  LandscapeFrameRatio,
  MonthData,
  PageFormatId,
  PhotoFitMode,
  PhotoItem,
} from '../types';
import {
  getCollageContainerRect,
  MONTH_NAMES,
  MONTH_SHORT,
  PAGE_FORMATS,
  PAPER_THEMES,
  YEAR,
} from '../lib/calendar2027';
import { getMonthPalette, hexToRgba } from '../lib/colorExtract';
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
  onLandscapeFrameChange: (ratio: LandscapeFrameRatio) => void;
  onPhotoFitChange: (fit: PhotoFitMode) => void;
  onBackdropChange: (style: BackdropStyle) => void;
  onLoadNature: () => void;
  isLoadingNature: boolean;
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

const BACKDROP_OPTIONS: Array<{ id: BackdropStyle; label: string }> = [
  { id: 'none', label: 'Clean' },
  { id: 'splash', label: 'Splash' },
  { id: 'brush', label: 'Brush' },
];

export const CurateView: React.FC<CurateViewProps> = ({
  months,
  photosByMonth,
  settings,
  assignMode,
  onAssignModeChange,
  onFormatChange,
  onLandscapeFrameChange,
  onPhotoFitChange,
  onBackdropChange,
  onLoadNature,
  isLoadingNature,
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
  const optionsRef = useRef<HTMLDivElement>(null);

  const [optionsOpen, setOptionsOpen] = useState(false);
  const [windowFileDrag, setWindowFileDrag] = useState(false);
  const [dragOverMonth, setDragOverMonth] = useState<number | null>(null);
  const [draggingPhotoId, setDraggingPhotoId] = useState<string | null>(null);

  const format = PAGE_FORMATS[settings.format];
  const theme = PAPER_THEMES[settings.theme];
  const collageRect = getCollageContainerRect(format, settings.landscapeFrame);
  const gapPx = settings.showGapBorders ? 3 : 0;
  const gridColsClass =
    settings.format === 'landscape'
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-7'
      : 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-7';

  // Close options popover on outside click / Escape
  useEffect(() => {
    if (!optionsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (optionsRef.current && !optionsRef.current.contains(e.target as Node)) {
        setOptionsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOptionsOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [optionsOpen]);

  // Ambient full-viewport file drag-and-drop overlay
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

  return (
    <div className="animate-step-in space-y-6 sm:space-y-8 pb-10">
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
      {windowFileDrag && dragOverMonth === null && (
        <div
          aria-hidden="true"
          className="fixed inset-4 z-50 pointer-events-none rounded-3xl border-2 border-dashed border-[#18181b] bg-[#f7f6f2]/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3 animate-fade-in shadow-2xl"
        >
          <div className="w-14 h-14 rounded-2xl bg-[#18181b] text-white flex items-center justify-center shadow-lg">
            <Upload className="w-6 h-6" />
          </div>
          <p className="font-serif font-bold text-2xl text-[#18181b]">
            Drop photos anywhere
          </p>
          <p className="text-sm text-[#524d47]">
            {assignMode === 'exif'
              ? 'Matched to the month each photo was taken'
              : 'Spread evenly across January to December'}
          </p>
        </div>
      )}

      {/* Calm, uncluttered gallery header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pt-2 sm:pt-4">
        <div className="space-y-1.5 max-w-xl">
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <h1 className="font-serif font-bold text-3xl sm:text-[42px] text-[#18181b] tracking-[-0.025em] leading-[1.04]">
              Your {YEAR}
            </h1>
            {totalPhotos > 0 && (
              <span className="text-xs font-medium tabular-nums text-[#666058]">
                {monthsFilled}/12 months · {totalPhotos} {totalPhotos === 1 ? 'photo' : 'photos'}
              </span>
            )}
          </div>
          <p className="text-sm text-[#524d47] leading-relaxed">
            {totalPhotos === 0
              ? 'Drop your favorite photos anywhere on this page—or explore our Nature 2027 edition.'
              : 'Tap any month to edit, crop, or add captions. Everything stays private on your device.'}
          </p>
        </div>

        {/* Single calm action row + progressive-disclosure Options popover */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <button
            type="button"
            onClick={() => batchInputRef.current?.click()}
            disabled={Boolean(uploadStatus) || isLoadingNature}
            className="flex-auto sm:flex-none justify-center min-h-11 px-3 sm:px-5 rounded-full bg-[#18181b] text-white text-[13px] sm:text-sm font-semibold hover:bg-zinc-800 active:scale-[0.98] transition-all inline-flex items-center gap-1.5 sm:gap-2 shadow-sm disabled:opacity-60 whitespace-nowrap"
          >
            <ImagePlus className="w-4 h-4 shrink-0" />
            Add photos
          </button>

          {totalPhotos === 0 ? (
            <button
              type="button"
              onClick={onLoadNature}
              disabled={isLoadingNature || Boolean(uploadStatus)}
              className="flex-auto sm:flex-none justify-center min-h-11 px-3 sm:px-4 rounded-full border border-[#d6d1c7] bg-white/90 text-[13px] sm:text-sm font-medium text-[#18181b] hover:bg-white hover:border-[#18181b]/40 transition-all inline-flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
            >
              <Leaf className="w-4 h-4 text-emerald-700 shrink-0" />
              {isLoadingNature ? 'Painting…' : 'Nature 2027'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToExport}
              className="flex-auto sm:flex-none justify-center min-h-11 px-3 sm:px-4 rounded-full border border-[#d6d1c7] bg-white/90 text-[13px] sm:text-sm font-medium text-[#18181b] hover:bg-white hover:border-[#18181b]/40 transition-all inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Preview &amp; Save</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}

          {/* Options popover (progressive disclosure keeps the canvas serene) */}
          <div ref={optionsRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setOptionsOpen((v) => !v)}
              aria-expanded={optionsOpen}
              aria-haspopup="menu"
              aria-label="Calendar options"
              title="Format, placement & more options"
              className={`w-11 h-11 rounded-full border transition-all flex items-center justify-center ${
                optionsOpen
                  ? 'border-[#18181b] bg-[#18181b] text-white'
                  : 'border-[#e4e0d6] bg-white/90 text-[#524d47] hover:text-[#18181b] hover:border-stone-300'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            {optionsOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-[min(18.5rem,calc(100vw-2rem))] max-h-[min(75dvh,34rem)] overflow-y-auto overscroll-contain rounded-2xl bg-white border border-[#e4e0d6] shadow-xl p-4 space-y-4 z-30 animate-fade-in"
              >
                {/* Page format */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#666058]">
                    Page Format
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(PAGE_FORMATS) as PageFormatId[]).map((id) => {
                      const active = settings.format === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onFormatChange(id)}
                          className={`min-h-10 sm:min-h-8 px-2.5 rounded-lg border text-xs font-medium text-left transition-colors ${
                            active
                              ? 'border-[#18181b] bg-[#18181b] text-white'
                              : 'border-[#e4e0d6] bg-[#faf9f6] text-[#524d47] hover:text-[#18181b]'
                          }`}
                        >
                          {PAGE_FORMATS[id].name}
                        </button>
                      );
                    })}
                  </div>
                  {settings.format === 'landscape' && (
                    <div className="pt-1.5 space-y-1">
                      <p className="text-[10px] font-medium uppercase tracking-wider text-[#666058]">
                        Photo Frame Ratio
                      </p>
                      <div className="grid grid-cols-2 p-1 rounded-xl bg-stone-100 text-xs">
                        {(['9:16', '4:5'] as LandscapeFrameRatio[]).map((ratio) => {
                          const selected = (settings.landscapeFrame ?? '9:16') === ratio;
                          return (
                            <button
                              key={ratio}
                              type="button"
                              onClick={() => onLandscapeFrameChange(ratio)}
                              className={`min-h-10 sm:min-h-7 rounded-lg font-medium transition-colors whitespace-nowrap ${
                                selected
                                  ? 'bg-white text-[#18181b] shadow-2xs'
                                  : 'text-[#524d47]'
                              }`}
                            >
                              {ratio === '9:16' ? '9:16 Tall' : '4:5 Portrait'}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Photo framing */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#666058]">
                    Photo Framing
                  </p>
                  <div
                    role="group"
                    aria-label="Global photo framing mode"
                    className="grid grid-cols-2 p-1 rounded-xl bg-stone-100 text-[11px] sm:text-xs"
                  >
                    {([
                      { id: 'cover', label: 'Fill frame' },
                      { id: 'contain', label: 'Fit whole photo' },
                    ] as Array<{ id: PhotoFitMode; label: string }>).map((opt) => {
                      const active = (settings.photoFit ?? 'cover') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onPhotoFitChange(opt.id)}
                          className={`min-h-10 sm:min-h-8 px-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-white text-[#18181b] shadow-2xs'
                              : 'text-[#524d47]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Upload placement */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#666058]">
                    Auto-Placement
                  </p>
                  <div className="grid grid-cols-2 p-1 rounded-xl bg-stone-100 text-xs">
                    <button
                      type="button"
                      onClick={() => onAssignModeChange('even')}
                      className={`min-h-10 sm:min-h-8 rounded-lg font-medium transition-colors whitespace-nowrap ${
                        assignMode === 'even'
                          ? 'bg-white text-[#18181b] shadow-2xs'
                          : 'text-[#524d47]'
                      }`}
                    >
                      Spread evenly
                    </button>
                    <button
                      type="button"
                      onClick={() => onAssignModeChange('exif')}
                      className={`min-h-10 sm:min-h-8 rounded-lg font-medium transition-colors whitespace-nowrap ${
                        assignMode === 'exif'
                          ? 'bg-white text-[#18181b] shadow-2xs'
                          : 'text-[#524d47]'
                      }`}
                    >
                      By date taken
                    </button>
                  </div>
                </div>

                {/* Load Nature preset */}
                <div className="pt-2 border-t border-[#f0ede6] space-y-1">
                  <button
                    type="button"
                    disabled={isLoadingNature}
                    onClick={() => {
                      setOptionsOpen(false);
                      onLoadNature();
                    }}
                    className="w-full min-h-11 sm:min-h-9 px-3 rounded-xl text-xs font-medium text-emerald-800 bg-emerald-50/70 hover:bg-emerald-50 inline-flex items-center gap-2 transition-colors disabled:opacity-60"
                  >
                    <Leaf className="w-3.5 h-3.5 shrink-0" />
                    {totalPhotos > 0 ? 'Switch to Nature 2027 art' : 'Preview Nature 2027 art'}
                  </button>

                  {totalPhotos > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setOptionsOpen(false);
                        onRequestClearAll();
                      }}
                      className="w-full min-h-11 sm:min-h-9 px-3 rounded-xl text-xs font-medium text-red-600 hover:bg-red-50 inline-flex items-center gap-2 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      Clear all photos
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Upload progress (shown only while actively processing) */}
      {uploadStatus && (
        <div
          className="rounded-2xl bg-white/90 border border-[#e4e0d6] px-4 py-3 space-y-1.5 shadow-2xs"
          role="status"
          aria-live="polite"
        >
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

      {/* Whisper-quiet bar for the signature Color Splash / Brush Stroke toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div
          role="group"
          aria-label="Color wash style"
          className="flex w-full sm:w-auto sm:inline-flex items-center p-1 rounded-full bg-white/85 border border-[#e4e0d6] shadow-2xs text-xs"
        >
          <span className="hidden sm:inline-flex items-center gap-1 pl-2.5 pr-1.5 text-[11px] font-medium text-[#666058]">
            {settings.backdropStyle === 'brush' ? (
              <Brush className="w-3 h-3" />
            ) : (
              <Droplets className="w-3 h-3" />
            )}
            Wash
          </span>
          {BACKDROP_OPTIONS.map((opt) => {
            const active = settings.backdropStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onBackdropChange(opt.id)}
                className={`flex-1 sm:flex-none min-h-10 sm:min-h-8 px-3 rounded-full font-medium transition-all ${
                  active
                    ? 'bg-[#18181b] text-white shadow-2xs'
                    : 'text-[#524d47] hover:text-[#18181b]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <span className="text-[11px] text-[#666058] hidden sm:inline">
          {format.name} · Auto-colors adapt to each photo
        </span>
      </div>

      {/* Serene, airy 12-Month Gallery Grid */}
      <div className={`grid ${gridColsClass}`}>
        {months.map((month) => {
          const mPhotos = photosByMonth[month.monthIndex];
          const layout = resolveLayout(mPhotos.length, month.layoutId, collageRect.aspect);
          const layoutOptions = getLayoutsForCount(mPhotos.length, collageRect.aspect);
          const isOver = dragOverMonth === month.monthIndex;
          const isMoveTarget = isOver && Boolean(draggingPhotoId);
          const hasNotes = month.caption.trim().length > 0 || month.specialDates.length > 0;
          const palette = getMonthPalette(mPhotos, theme);
          const hasWash = mPhotos.length > 0 && settings.backdropStyle !== 'none';

          // Subtle ambient card wash inspired by photo average colors
          const cardBgStyle: React.CSSProperties | undefined = !hasWash
            ? undefined
            : settings.backdropStyle === 'splash'
            ? {
                backgroundImage: [
                  `radial-gradient(ellipse 95% 75% at 15% 100%, ${hexToRgba(palette[0], 0.16)} 0%, transparent 70%)`,
                  `radial-gradient(ellipse 80% 65% at 90% 95%, ${hexToRgba(palette[1], 0.14)} 0%, transparent 72%)`,
                ].join(', '),
                boxShadow: `0 10px 28px -18px ${hexToRgba(palette[0], 0.55)}`,
              }
            : {
                backgroundImage: `linear-gradient(12deg, ${hexToRgba(palette[2], 0.14)} 0%, ${hexToRgba(palette[0], 0.08)} 48%, rgba(255,255,255,0) 78%)`,
                boxShadow: `0 10px 28px -18px ${hexToRgba(palette[2], 0.48)}`,
              };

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
              style={cardBgStyle}
              className={`group relative rounded-[18px] sm:rounded-[22px] bg-white border transition-all duration-200 overflow-hidden flex flex-col ${
                isOver
                  ? 'border-[#18181b] ring-2 ring-[#18181b]/20 shadow-xl -translate-y-1'
                  : 'border-[#e4e0d6]/90 hover:border-stone-300 shadow-[0_2px_10px_rgba(24,24,27,0.03)] hover:shadow-[0_14px_34px_-16px_rgba(24,24,27,0.18)] hover:-translate-y-0.5'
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

              {/* Subtle brush ribbon behind footer when Brush style is on */}
              {hasWash && settings.backdropStyle === 'brush' && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 320 40"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-11 w-full opacity-90"
                >
                  <path
                    d="M -10 22 C 65 8, 155 34, 240 16 C 275 9, 305 15, 330 8 L 330 42 L -10 42 Z"
                    fill={hexToRgba(palette[0], 0.16)}
                  />
                </svg>
              )}

              {/* Live Collage Frame */}
              <div
                className="relative w-full bg-[#f4f3ef] overflow-hidden"
                style={{ aspectRatio: String(collageRect.aspect) }}
              >
                {mPhotos.length === 0 || !layout ? (
                  <button
                    type="button"
                    onClick={() => monthInputRefs.current[month.monthIndex]?.click()}
                    aria-label={`Add photos to ${MONTH_NAMES[month.monthIndex]}`}
                    className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#666058] hover:text-[#18181b] hover:bg-[#efede7] transition-colors p-4"
                  >
                    <span className="font-serif font-normal text-3xl sm:text-4xl text-stone-300/90 leading-none tracking-tight">
                      {String(month.monthIndex + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[11px] font-medium opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity inline-flex items-center gap-1">
                      <ImagePlus className="w-3.5 h-3.5" />
                      Add photo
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
                        <span className="absolute inset-0 bg-black/0 group-hover/tile:bg-black/26 transition-colors flex items-center justify-center pointer-events-none">
                          <span className="opacity-0 group-hover/tile:opacity-100 transition-opacity px-2.5 py-1 rounded-full bg-black/68 text-white text-[10px] font-medium inline-flex items-center gap-1 backdrop-blur-xs">
                            <Crop className="w-2.5 h-2.5" />
                            Crop
                          </span>
                        </span>
                      </button>
                    );
                  })
                )}

                {/* Quick add / layout buttons on populated cards (visible on touch, hover-revealed on desktop) */}
                {mPhotos.length > 0 && (
                  <div className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 flex items-center gap-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    {layoutOptions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onCycleLayout(month.monthIndex)}
                        title={`Switch layout (${layout?.label ?? 'Default'})`}
                        aria-label={`Switch collage layout for ${MONTH_NAMES[month.monthIndex]}`}
                        className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-black/52 text-white hover:bg-black/78 active:bg-black/80 backdrop-blur-xs flex items-center justify-center transition-colors shadow-xs"
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => monthInputRefs.current[month.monthIndex]?.click()}
                      title={`Add more photos to ${MONTH_NAMES[month.monthIndex]}`}
                      aria-label={`Add photos to ${MONTH_NAMES[month.monthIndex]}`}
                      className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-black/52 text-white hover:bg-black/78 active:bg-black/80 backdrop-blur-xs flex items-center justify-center transition-colors shadow-xs"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                    </button>
                  </div>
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

              {/* Whisper-minimal gallery footer */}
              <div className="relative z-10 px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => onOpenMonthEditor(month.monthIndex)}
                  className="min-w-0 flex-1 min-h-9 sm:min-h-0 text-left flex items-center gap-1.5 sm:gap-2 hover:opacity-70 transition-opacity"
                  aria-label={`Edit ${MONTH_NAMES[month.monthIndex]}`}
                >
                  <span className="font-serif font-semibold text-[15px] sm:text-[19px] text-[#18181b] leading-none truncate">
                    {MONTH_NAMES[month.monthIndex]}
                  </span>
                  {mPhotos.length > 1 && (
                    <span className="text-[11px] tabular-nums text-[#666058] shrink-0">
                      {mPhotos.length}
                    </span>
                  )}
                  {hasNotes && (
                    <span
                      title="Has caption or highlighted dates"
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: hasWash ? palette[2] : '#b84d27',
                      }}
                    />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onOpenMonthEditor(month.monthIndex)}
                  aria-label={`Edit ${MONTH_NAMES[month.monthIndex]}`}
                  className="w-9 h-9 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[#524d47] hover:bg-black/6 hover:text-[#18181b] transition-colors shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Single calm bottom CTA */}
      <div className="pt-6 pb-4 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={onGoToExport}
          className="w-full sm:w-auto justify-center min-h-12 px-8 rounded-full bg-[#18181b] text-white text-sm sm:text-base font-semibold hover:bg-zinc-800 active:scale-[0.98] transition-all shadow-lg inline-flex items-center gap-2.5"
        >
          <span>Preview &amp; Save {YEAR}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
