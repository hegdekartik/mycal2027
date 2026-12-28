import React, { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Crop,
  Download,
  GripVertical,
  ImagePlus,
  Plus,
  ScanFace,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { CalendarSettings, MonthData, PhotoItem } from '../types';
import {
  getCollageContainerRect,
  MONTH_NAMES,
  MONTH_SHORT,
  PAGE_FORMATS,
  YEAR,
} from '../lib/calendar2027';
import { getLayoutsForCount, getSlotAspect, resolveLayout } from '../lib/collageLayouts';
import { CalendarPagePreview } from './CalendarPagePreview';
import { CollageImage } from './CollageImage';

interface MonthEditorModalProps {
  open: boolean;
  month: MonthData | null;
  photos: PhotoItem[];
  photoCountsByMonth: number[];
  settings: CalendarSettings;
  onClose: () => void;
  onNavigateMonth: (nextMonthIndex: number) => void;
  onAddPhotos: (monthIndex: number, files: FileList) => void;
  onUpdateMonth: (monthIndex: number, patch: Partial<MonthData>) => void;
  onOpenCrop: (photo: PhotoItem, slotAspect: number, slotLabel: string) => void;
  onMovePhotoOrder: (monthIndex: number, photoId: string, direction: -1 | 1) => void;
  onReorderPhoto: (monthIndex: number, photoId: string, targetIndex: number) => void;
  onMovePhotoToMonth: (photoId: string, targetMonth: number) => void;
  onDeletePhoto: (photoId: string) => void;
  onDownloadMonthPng: (monthIndex: number) => void;
  isDownloadingPng: boolean;
}

export const MonthEditorModal: React.FC<MonthEditorModalProps> = ({
  open,
  month,
  photos,
  photoCountsByMonth,
  settings,
  onClose,
  onNavigateMonth,
  onAddPhotos,
  onUpdateMonth,
  onOpenCrop,
  onMovePhotoOrder,
  onReorderPhoto,
  onMovePhotoToMonth,
  onDeletePhoto,
  onDownloadMonthPng,
  isDownloadingPng,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pillsContainerRef = useRef<HTMLDivElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);
  const titleId = useId();

  const [mobilePane, setMobilePane] = useState<'manage' | 'preview'>('manage');
  const [newDay, setNewDay] = useState('1');
  const [newLabel, setNewLabel] = useState('');
  const [dateError, setDateError] = useState('');
  const [announce, setAnnounce] = useState('');
  const [dragPhotoId, setDragPhotoId] = useState<string | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && month && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, month]);

  // Reset inline form errors when switching months
  useEffect(() => {
    setDateError('');
    setNewDay('1');
    setNewLabel('');
    setDragPhotoId(null);
    setDragOverIndex(null);
  }, [month?.monthIndex]);

  // Keep active month pill visible inside horizontal strip on mobile
  useEffect(() => {
    if (!open || !month) {
      wasOpenRef.current = false;
      return;
    }
    const container = pillsContainerRef.current;
    const activePill = container?.querySelector<HTMLButtonElement>('[aria-current="true"]');
    if (activePill) {
      activePill.scrollIntoView({
        behavior: wasOpenRef.current ? 'smooth' : 'auto',
        block: 'nearest',
        inline: 'center',
      });
    }
    wasOpenRef.current = true;
  }, [open, month?.monthIndex]);

  // Scroll modal body back to top when switching mobile tabs
  useEffect(() => {
    if (bodyScrollRef.current) {
      bodyScrollRef.current.scrollTop = 0;
    }
  }, [mobilePane]);

  // Keyboard navigation between months when not typing
  useEffect(() => {
    if (!open || !month) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      // Don't intercept arrow keys if another modal (like CropModal) is open on top
      const openDialogs = document.querySelectorAll('dialog[open]');
      if (openDialogs.length > 1) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onNavigateMonth((month.monthIndex + 11) % 12);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNavigateMonth((month.monthIndex + 1) % 12);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, month, onNavigateMonth]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) dialog.close();
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      return () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }
  }, []);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    onClose();
  };

  if (!open || !month) {
    return (
      <dialog ref={dialogRef} {...({ closedby: 'any' } as Record<string, string>)} aria-label="Edit month" />
    );
  }

  const format = PAGE_FORMATS[settings.format];
  const collageRect = getCollageContainerRect(format, settings.landscapeFrame);
  const layoutOptions = getLayoutsForCount(photos.length, collageRect.aspect);
  const activeLayout = resolveLayout(photos.length, month.layoutId, collageRect.aspect);
  const daysInMonth = new Date(YEAR, month.monthIndex + 1, 0).getDate();

  // Check if slot 0 is noticeably larger than slot 1 (a hero layout)
  const isHeroLayout =
    Boolean(activeLayout && activeLayout.rects.length >= 2) &&
    activeLayout!.rects[0].w * activeLayout!.rects[0].h >
      activeLayout!.rects[1].w * activeLayout!.rects[1].h * 1.18;

  const prevMonth = (month.monthIndex + 11) % 12;
  const nextMonth = (month.monthIndex + 1) % 12;

  const handleAddSpecialDate = (e: React.FormEvent) => {
    e.preventDefault();
    const dayNum = Math.max(1, Math.min(daysInMonth, Number(newDay) || 1));
    const trimmed = newLabel.trim();
    if (!trimmed) {
      setDateError('Enter a short label (e.g., Birthday, Trip).');
      return;
    }
    setDateError('');
    const filtered = month.specialDates.filter((sd) => sd.day !== dayNum);
    onUpdateMonth(month.monthIndex, {
      specialDates: [...filtered, { day: dayNum, label: trimmed }].sort((a, b) => a.day - b.day),
    });
    setNewLabel('');
    setAnnounce(`Added special date on ${MONTH_SHORT[month.monthIndex]} ${dayNum}: ${trimmed}`);
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={handleClose}
      className="w-[calc(100vw-1rem)] sm:w-[calc(100vw-2rem)] max-w-5xl"
    >
      <div className="bg-[#faf9f6] rounded-2xl sm:rounded-3xl border border-[#e4e0d6] shadow-2xl overflow-hidden flex flex-col max-h-[94dvh] sm:max-h-[92dvh]">
        {/* Header with Prev / Next Month navigation */}
        <div className="bg-white border-b border-[#e4e0d6] shrink-0">
          <div className="px-3 sm:px-6 py-2.5 sm:py-3.5 flex items-center justify-between gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1 sm:gap-2 min-w-0">
              <button
                type="button"
                onClick={() => onNavigateMonth(prevMonth)}
                aria-label={`Previous month: ${MONTH_NAMES[prevMonth]}`}
                title={`${MONTH_NAMES[prevMonth]} (←)`}
                className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl border border-[#e4e0d6] bg-white flex items-center justify-center text-[#524d47] hover:bg-stone-50 hover:text-[#18181b] transition-colors shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-baseline gap-1.5 sm:gap-2 min-w-0 px-0.5 sm:px-1">
                <h2 id={titleId} className="font-serif font-bold text-lg sm:text-2xl text-[#18181b] leading-none tracking-[-0.02em] truncate">
                  {MONTH_NAMES[month.monthIndex]}
                </h2>
                <span className="cal-num text-[11px] sm:text-sm font-medium tracking-[0.04em] text-[#b84d27] shrink-0">
                  {YEAR}
                </span>
                <span className="hidden md:inline text-xs text-[#666058] tabular-nums shrink-0">
                  · {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onNavigateMonth(nextMonth)}
                aria-label={`Next month: ${MONTH_NAMES[nextMonth]}`}
                title={`${MONTH_NAMES[nextMonth]} (→)`}
                className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl border border-[#e4e0d6] bg-white flex items-center justify-center text-[#524d47] hover:bg-stone-50 hover:text-[#18181b] transition-colors shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onDownloadMonthPng(month.monthIndex)}
                disabled={isDownloadingPng}
                aria-label={isDownloadingPng ? 'Saving PNG' : 'Save PNG'}
                title="Save PNG"
                className="w-10 h-10 sm:w-auto sm:min-h-9 sm:px-3.5 rounded-xl border border-[#e4e0d6] bg-white text-xs font-medium text-[#18181b] hover:bg-stone-50 inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">
                  {isDownloadingPng ? 'Saving…' : 'Save PNG'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close month editor"
                className="w-10 h-10 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-[#524d47] hover:bg-stone-100 hover:text-[#18181b] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Quick 12-month pill strip */}
          <div
            ref={pillsContainerRef}
            className="px-3 sm:px-6 pb-3 sm:pb-2.5 flex items-center gap-1.5 sm:gap-1 overflow-x-auto no-scrollbar scroll-px-3"
          >
            {MONTH_SHORT.map((short, idx) => {
              const active = idx === month.monthIndex;
              const count = photoCountsByMonth[idx] ?? 0;
              return (
                <button
                  key={short}
                  type="button"
                  onClick={() => onNavigateMonth(idx)}
                  aria-current={active ? 'true' : undefined}
                  aria-label={`${MONTH_NAMES[idx]}${count > 0 ? `, ${count} ${count === 1 ? 'photo' : 'photos'}` : ''}`}
                  className={`min-h-8 sm:min-h-7 px-3 sm:px-2.5 rounded-full text-xs sm:text-[11px] font-medium whitespace-nowrap shrink-0 transition-all inline-flex items-center gap-1 ${
                    active
                      ? 'bg-[#18181b] text-white'
                      : count > 0
                      ? 'bg-stone-100 text-[#18181b] hover:bg-stone-200/80'
                      : 'text-[#666058] hover:bg-stone-100 hover:text-[#18181b]'
                  }`}
                >
                  <span>{short}</span>
                  {count > 0 && (
                    <span
                      className={`text-[10px] tabular-nums leading-none ${
                        active ? 'text-white/75' : 'text-[#666058]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile pane switcher (< lg) */}
        <div className="lg:hidden px-3 sm:px-4 pt-2.5 pb-1 bg-[#faf9f6] shrink-0">
          <div className="grid grid-cols-2 p-1 rounded-xl bg-stone-200/70 text-xs font-medium">
            <button
              type="button"
              onClick={() => setMobilePane('manage')}
              className={`min-h-10 rounded-lg transition-all ${
                mobilePane === 'manage'
                  ? 'bg-white text-[#18181b] shadow-2xs'
                  : 'text-[#524d47]'
              }`}
            >
              Photos &amp; Details ({photos.length})
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('preview')}
              className={`min-h-10 rounded-lg transition-all ${
                mobilePane === 'preview'
                  ? 'bg-white text-[#18181b] shadow-2xs'
                  : 'text-[#524d47]'
              }`}
            >
              Live Preview
            </button>
          </div>
        </div>

        {/* Body */}
        <div
          ref={bodyScrollRef}
          className="flex-1 overflow-y-auto overscroll-contain px-3 sm:px-6 pt-3 sm:pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-6 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 lg:gap-6"
        >
          {/* Left: Live calendar preview + caption & layout */}
          <div
            className={`lg:col-span-6 xl:col-span-7 space-y-4 ${
              mobilePane === 'manage' ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="lg:sticky lg:top-0 space-y-4">
              <div className={settings.format === 'mobile' ? 'max-w-[320px] mx-auto' : undefined}>
                <CalendarPagePreview
                  month={month}
                  photos={photos}
                  settings={settings}
                  className="rounded-xl"
                  onPhotoClick={onOpenCrop}
                />
              </div>
              {photos.length > 0 && (
                <p className="text-[11px] text-center text-[#666058]">
                  <span className="sm:hidden">Tap</span>
                  <span className="hidden sm:inline">Click</span> any photo above to crop or rotate
                </p>
              )}

              {/* Collage layout picker (when 2-6 photos) */}
              {layoutOptions.length > 1 && (
                <div className="bg-white rounded-2xl border border-[#e4e0d6] p-4">
                  <p className="text-xs font-semibold text-[#18181b] mb-2.5">
                    Collage Layout
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {layoutOptions.map((opt) => {
                      const active = activeLayout?.id === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateMonth(month.monthIndex, { layoutId: opt.id })}
                          className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-all ${
                            active
                              ? 'border-[#18181b] bg-[#18181b] text-white'
                              : 'border-[#e4e0d6] bg-white text-[#524d47] hover:border-stone-400 hover:text-[#18181b]'
                          }`}
                        >
                          <span
                            className="relative w-7 h-5 block rounded-[3px] overflow-hidden shrink-0"
                            aria-hidden="true"
                          >
                            {opt.rects.map((r, idx) => (
                              <span
                                key={idx}
                                style={{
                                  position: 'absolute',
                                  left: `${r.x * 100}%`,
                                  top: `${r.y * 100}%`,
                                  width: `${r.w * 100}%`,
                                  height: `${r.h * 100}%`,
                                  padding: '1px',
                                }}
                              >
                                <span
                                  className={`block w-full h-full rounded-[1px] ${
                                    active ? 'bg-white/85' : 'bg-stone-300'
                                  }`}
                                />
                              </span>
                            ))}
                          </span>
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Photo queue manager + Caption & Special dates */}
          <div
            className={`lg:col-span-6 xl:col-span-5 flex flex-col gap-4 ${
              mobilePane === 'preview' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            {/* Mobile compact layout picker when on manage tab */}
            {layoutOptions.length > 1 && (
              <div className="lg:hidden bg-white rounded-2xl border border-[#e4e0d6] p-3.5">
                <p className="text-xs font-semibold text-[#18181b] mb-2">Collage Layout</p>
                <div className="flex flex-wrap gap-1.5">
                  {layoutOptions.map((opt) => {
                    const active = activeLayout?.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateMonth(month.monthIndex, { layoutId: opt.id })}
                        className={`min-h-10 px-2.5 rounded-xl border text-xs font-medium transition-all inline-flex items-center gap-1.5 ${
                          active
                            ? 'border-[#18181b] bg-[#18181b] text-white'
                            : 'border-[#e4e0d6] bg-white text-[#524d47]'
                        }`}
                      >
                        <span
                          className="relative w-6 h-4 block rounded-[2px] overflow-hidden shrink-0"
                          aria-hidden="true"
                        >
                          {opt.rects.map((r, idx) => (
                            <span
                              key={idx}
                              style={{
                                position: 'absolute',
                                left: `${r.x * 100}%`,
                                top: `${r.y * 100}%`,
                                width: `${r.w * 100}%`,
                                height: `${r.h * 100}%`,
                                padding: '0.5px',
                              }}
                            >
                              <span
                                className={`block w-full h-full rounded-[1px] ${
                                  active ? 'bg-white/85' : 'bg-stone-300'
                                }`}
                              />
                            </span>
                          ))}
                        </span>
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Photo queue */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#18181b]">
                  Photos in {MONTH_NAMES[month.monthIndex]}
                </h3>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-10 sm:min-h-9 px-3.5 sm:px-3 rounded-xl bg-[#18181b] text-white text-xs font-semibold hover:bg-zinc-800 inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Add photos
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      onAddPhotos(month.monthIndex, e.target.files);
                      e.target.value = '';
                    }
                  }}
                />
              </div>

              <div aria-live="polite" className="sr-only">
                {announce}
              </div>

              {photos.length === 0 ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[168px] rounded-2xl border-2 border-dashed border-[#d8d4ca] bg-white hover:border-[#18181b]/40 hover:bg-stone-50/60 transition-colors flex flex-col items-center justify-center p-6 text-center"
                >
                  <ImagePlus className="w-7 h-7 text-[#666058] mb-2" strokeWidth={1.6} />
                  <p className="text-sm font-medium text-[#18181b]">No photos yet</p>
                  <p className="mt-1 text-xs text-[#666058]">
                    Upload 1 photo for a hero print or several for a collage
                  </p>
                </button>
              ) : (
                <ul className="space-y-2 thin-scroll">
                  {photos.map((photo, idx) => {
                    const slotRect = activeLayout?.rects[idx];
                    const slotAspect = slotRect
                      ? getSlotAspect(slotRect, collageRect.aspect)
                      : collageRect.aspect;
                    const isFace =
                      photo.crop.source === 'face-native' || photo.crop.source === 'face-ai';
                    const isHero = isHeroLayout && idx === 0;
                    const hasExifMismatch =
                      typeof photo.exifMonth === 'number' && photo.exifMonth !== month.monthIndex;
                    const isDraggedOver = dragOverIndex === idx && dragPhotoId !== photo.id;

                    return (
                      <li
                        key={photo.id}
                        draggable
                        onDragStart={(e) => {
                          setDragPhotoId(photo.id);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', photo.id);
                        }}
                        onDragOver={(e) => {
                          if (!dragPhotoId) return;
                          e.preventDefault();
                          setDragOverIndex(idx);
                        }}
                        onDragLeave={() => {
                          setDragOverIndex((curr) => (curr === idx ? null : curr));
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (dragPhotoId && dragPhotoId !== photo.id) {
                            onReorderPhoto(month.monthIndex, dragPhotoId, idx);
                            setAnnounce(`Reordered photo to position ${idx + 1}`);
                          }
                          setDragPhotoId(null);
                          setDragOverIndex(null);
                        }}
                        onDragEnd={() => {
                          setDragPhotoId(null);
                          setDragOverIndex(null);
                        }}
                        className={`bg-white rounded-2xl border p-2.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-2.5 shadow-2xs transition-all ${
                          isDraggedOver
                            ? 'border-[#18181b] ring-2 ring-[#18181b]/15 -translate-y-0.5'
                            : dragPhotoId === photo.id
                            ? 'opacity-55 border-stone-300'
                            : 'border-[#e4e0d6]'
                        }`}
                      >
                        {/* Top row on mobile / full row on sm+ */}
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          {/* Drag handle */}
                          {photos.length > 1 && (
                            <span
                              aria-hidden="true"
                              className="hidden sm:flex items-center justify-center text-stone-400 hover:text-stone-600 drag-handle shrink-0"
                              title="Drag to reorder"
                            >
                              <GripVertical className="w-4 h-4" />
                            </span>
                          )}

                          {/* Cropped thumbnail matching live preview */}
                          <button
                            type="button"
                            onClick={() =>
                              onOpenCrop(
                                photo,
                                slotAspect,
                                `${MONTH_NAMES[month.monthIndex]} · Photo ${idx + 1}`
                              )
                            }
                            style={{ aspectRatio: String(Math.max(0.75, Math.min(1.4, slotAspect))) }}
                            className="relative w-14 sm:w-16 rounded-xl overflow-hidden bg-stone-100 shrink-0 group ring-1 ring-black/6"
                            aria-label={`Crop photo ${idx + 1}`}
                          >
                            <CollageImage photo={photo} />
                            <span className="hidden sm:flex absolute inset-0 bg-black/0 group-hover:bg-black/38 transition-colors items-center justify-center">
                              <Crop className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                            </span>
                            <span
                              aria-hidden="true"
                              className="sm:hidden absolute bottom-1 right-1 w-5 h-5 rounded-md bg-black/55 text-white flex items-center justify-center backdrop-blur-[2px]"
                            >
                              <Crop className="w-2.5 h-2.5" />
                            </span>
                          </button>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center flex-wrap gap-1">
                              <span className="text-xs font-semibold text-[#18181b]">
                                Photo {idx + 1}
                              </span>
                              {isHero && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 text-[10px] font-semibold">
                                  <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-600" />
                                  Hero
                                </span>
                              )}
                              {isFace && (
                                <span
                                  title={`Face detected (${photo.crop.faceCount})`}
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-medium"
                                >
                                  <ScanFace className="w-2.5 h-2.5" />
                                  Face
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#666058] truncate">{photo.fileName}</p>

                            {/* Desktop inline actions */}
                            <div className="hidden sm:flex mt-1.5 items-center flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenCrop(
                                    photo,
                                    slotAspect,
                                    `${MONTH_NAMES[month.monthIndex]} · Photo ${idx + 1}`
                                  )
                                }
                                className="h-7 px-2 rounded-lg border border-[#e4e0d6] text-[11px] font-medium text-[#18181b] hover:bg-stone-50 inline-flex items-center gap-1"
                              >
                                <Crop className="w-3 h-3" />
                                Crop
                              </button>

                              <select
                                aria-label={`Move photo ${idx + 1} to another month`}
                                value={photo.monthIndex}
                                onChange={(e) => {
                                  const nextM = Number(e.target.value);
                                  if (nextM !== photo.monthIndex) {
                                    onMovePhotoToMonth(photo.id, nextM);
                                    setAnnounce(`Moved photo to ${MONTH_NAMES[nextM]}`);
                                  }
                                }}
                                className="h-7 pl-2 pr-1 rounded-lg border border-[#e4e0d6] bg-white text-[11px] font-medium text-[#524d47] hover:text-[#18181b]"
                              >
                                {MONTH_SHORT.map((short, mIdx) => (
                                  <option key={short} value={mIdx}>
                                    {short}
                                  </option>
                                ))}
                              </select>

                              {isHeroLayout && idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onReorderPhoto(month.monthIndex, photo.id, 0);
                                    setAnnounce(`Set photo ${idx + 1} as hero`);
                                  }}
                                  title="Promote to hero slot"
                                  className="h-7 px-2 rounded-lg border border-amber-200 bg-amber-50/70 text-[11px] font-medium text-amber-900 hover:bg-amber-100 inline-flex items-center gap-1"
                                >
                                  <Star className="w-2.5 h-2.5" />
                                  Hero
                                </button>
                              )}

                              {hasExifMismatch && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onMovePhotoToMonth(photo.id, photo.exifMonth!);
                                    setAnnounce(`Moved photo to ${MONTH_NAMES[photo.exifMonth!]}`);
                                  }}
                                  className="h-7 px-2 rounded-lg bg-stone-100 hover:bg-stone-200/80 text-[10px] font-medium text-[#524d47] transition-colors"
                                >
                                  Taken {MONTH_SHORT[photo.exifMonth!]} → Move
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Accessible reorder & delete controls */}
                          <div className="flex sm:flex-col items-center gap-1 sm:gap-0.5 shrink-0">
                            {photos.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  aria-label={`Move photo ${idx + 1} earlier`}
                                  onClick={() => {
                                    onMovePhotoOrder(month.monthIndex, photo.id, -1);
                                    setAnnounce(`Moved photo ${idx + 1} to position ${idx}`);
                                  }}
                                  className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-[#524d47] hover:bg-stone-100 disabled:opacity-25"
                                >
                                  <ArrowUp className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === photos.length - 1}
                                  aria-label={`Move photo ${idx + 1} later`}
                                  onClick={() => {
                                    onMovePhotoOrder(month.monthIndex, photo.id, 1);
                                    setAnnounce(`Moved photo ${idx + 1} to position ${idx + 2}`);
                                  }}
                                  className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-[#524d47] hover:bg-stone-100 disabled:opacity-25"
                                >
                                  <ArrowDown className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              aria-label={`Remove photo ${idx + 1}`}
                              onClick={() => onDeletePhoto(photo.id)}
                              className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-[#666058] hover:bg-red-50 hover:text-red-600 transition-colors"
                            >
                              <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Mobile full-width action row for comfortable tap targets */}
                        <div className="flex sm:hidden items-center flex-wrap gap-1.5 pt-2 border-t border-[#f0ede6]">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenCrop(
                                photo,
                                slotAspect,
                                `${MONTH_NAMES[month.monthIndex]} · Photo ${idx + 1}`
                              )
                            }
                            className="min-h-9 px-3 rounded-lg border border-[#e4e0d6] bg-[#faf9f6] text-xs font-medium text-[#18181b] hover:bg-stone-100 inline-flex items-center gap-1.5"
                          >
                            <Crop className="w-3.5 h-3.5" />
                            Crop
                          </button>

                          <select
                            aria-label={`Move photo ${idx + 1} to another month`}
                            value={photo.monthIndex}
                            onChange={(e) => {
                              const nextM = Number(e.target.value);
                              if (nextM !== photo.monthIndex) {
                                onMovePhotoToMonth(photo.id, nextM);
                                setAnnounce(`Moved photo to ${MONTH_NAMES[nextM]}`);
                              }
                            }}
                            className="min-h-9 pl-2.5 pr-1.5 rounded-lg border border-[#e4e0d6] bg-[#faf9f6] text-base font-medium text-[#524d47]"
                          >
                            {MONTH_SHORT.map((short, mIdx) => (
                              <option key={short} value={mIdx}>
                                {short}
                              </option>
                            ))}
                          </select>

                          {isHeroLayout && idx > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                onReorderPhoto(month.monthIndex, photo.id, 0);
                                setAnnounce(`Set photo ${idx + 1} as hero`);
                              }}
                              title="Promote to hero slot"
                              className="min-h-9 px-2.5 rounded-lg border border-amber-200 bg-amber-50/70 text-xs font-medium text-amber-900 hover:bg-amber-100 inline-flex items-center gap-1"
                            >
                              <Star className="w-3 h-3" />
                              Set Hero
                            </button>
                          )}

                          {hasExifMismatch && (
                            <button
                              type="button"
                              onClick={() => {
                                onMovePhotoToMonth(photo.id, photo.exifMonth!);
                                setAnnounce(`Moved photo to ${MONTH_NAMES[photo.exifMonth!]}`);
                              }}
                              className="min-h-9 px-2.5 rounded-lg bg-stone-100 hover:bg-stone-200/80 text-xs font-medium text-[#524d47] transition-colors"
                            >
                              Taken {MONTH_SHORT[photo.exifMonth!]} → Move
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Caption + Special dates */}
            <div className="bg-white rounded-2xl border border-[#e4e0d6] p-4 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="month-caption-input"
                    className="text-xs font-semibold text-[#18181b]"
                  >
                    Memory Caption <span className="font-normal text-[#666058]">(optional)</span>
                  </label>
                  <span className="text-[11px] tabular-nums text-[#666058]">
                    {month.caption.length}/60
                  </span>
                </div>
                <input
                  id="month-caption-input"
                  type="text"
                  maxLength={60}
                  value={month.caption}
                  placeholder="e.g., Summer road trip or Family reunion"
                  onChange={(e) => onUpdateMonth(month.monthIndex, { caption: e.target.value })}
                  className="w-full min-h-11 sm:min-h-10 px-3 rounded-xl border border-[#e4e0d6] bg-[#faf9f6] text-base sm:text-sm text-[#18181b] focus:border-[#18181b] focus:bg-white transition-colors"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-xs font-semibold text-[#18181b] inline-flex items-center gap-1.5">
                    <CalendarPlus className="w-3.5 h-3.5 text-[#b84d27]" />
                    Highlight Personal Dates
                  </p>
                </div>
                <form
                  onSubmit={handleAddSpecialDate}
                  className="flex flex-wrap sm:flex-nowrap items-center gap-2"
                  noValidate
                >
                  <select
                    value={newDay}
                    onChange={(e) => setNewDay(e.target.value)}
                    aria-label="Day of month"
                    className="w-[74px] min-h-11 sm:min-h-10 px-2 rounded-xl border border-[#e4e0d6] bg-[#faf9f6] text-base sm:text-sm tabular-nums text-[#18181b] font-medium shrink-0"
                  >
                    {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => {
                      setNewLabel(e.target.value);
                      if (dateError) setDateError('');
                    }}
                    placeholder="Birthday, anniversary, trip note…"
                    aria-label="Date label"
                    aria-invalid={Boolean(dateError)}
                    className="flex-1 min-w-[160px] min-h-11 sm:min-h-10 px-3 rounded-xl border border-[#e4e0d6] bg-[#faf9f6] text-base sm:text-sm text-[#18181b] focus:border-[#18181b] focus:bg-white transition-colors"
                  />
                  <button
                    type="submit"
                    className="w-full sm:w-auto min-h-11 sm:min-h-10 px-3.5 rounded-xl bg-[#18181b] text-white text-sm sm:text-xs font-semibold hover:bg-zinc-800 inline-flex items-center justify-center gap-1.5 sm:gap-1 shrink-0"
                  >
                    <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    <span className="sm:hidden">Add date</span>
                    <span className="hidden sm:inline">Add</span>
                  </button>
                </form>

                {dateError && (
                  <p role="alert" className="mt-1.5 text-xs text-red-600 font-medium">
                    {dateError}
                  </p>
                )}

                {month.specialDates.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {month.specialDates.map((sd) => (
                      <span
                        key={sd.day}
                        className="inline-flex items-start gap-1.5 pl-2.5 pr-1.5 py-1.5 rounded-2xl bg-amber-50 border border-amber-200/80 text-xs text-amber-950 max-w-full"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setNewDay(String(sd.day));
                            setNewLabel(sd.label);
                          }}
                          title="Click to edit this date"
                          className="text-left hover:underline leading-snug break-words min-w-0 py-0.5 sm:py-0"
                        >
                          <strong className="tabular-nums mr-1">
                            {MONTH_SHORT[month.monthIndex]} {sd.day}:
                          </strong>
                          <span>{sd.label}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${sd.label}`}
                          onClick={() =>
                            onUpdateMonth(month.monthIndex, {
                              specialDates: month.specialDates.filter((x) => x.day !== sd.day),
                            })
                          }
                          className="w-7 h-7 sm:w-5 sm:h-5 rounded-full flex items-center justify-center shrink-0 text-amber-700 hover:bg-amber-200/60 hover:text-red-700 transition-colors"
                        >
                          <X className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <p className="hidden lg:block text-[11px] text-[#666058] text-center">
              Tip: Use ← → keys to browse all 12 months · Photos auto-save locally
            </p>
          </div>
        </div>
      </div>
    </dialog>
  );
};
