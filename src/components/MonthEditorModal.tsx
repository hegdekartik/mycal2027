import React, { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarPlus,
  Crop,
  Download,
  ImagePlus,
  Plus,
  ScanFace,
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

interface MonthEditorModalProps {
  open: boolean;
  month: MonthData | null;
  photos: PhotoItem[];
  settings: CalendarSettings;
  onClose: () => void;
  onAddPhotos: (monthIndex: number, files: FileList) => void;
  onUpdateMonth: (monthIndex: number, patch: Partial<MonthData>) => void;
  onOpenCrop: (photo: PhotoItem, slotAspect: number, slotLabel: string) => void;
  onMovePhotoOrder: (monthIndex: number, photoId: string, direction: -1 | 1) => void;
  onMovePhotoToMonth: (photoId: string, targetMonth: number) => void;
  onDeletePhoto: (photoId: string) => void;
  onDownloadMonthPng: (monthIndex: number) => void;
  isDownloadingPng: boolean;
}

export const MonthEditorModal: React.FC<MonthEditorModalProps> = ({
  open,
  month,
  photos,
  settings,
  onClose,
  onAddPhotos,
  onUpdateMonth,
  onOpenCrop,
  onMovePhotoOrder,
  onMovePhotoToMonth,
  onDeletePhoto,
  onDownloadMonthPng,
  isDownloadingPng,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();

  const [newDay, setNewDay] = useState('1');
  const [newLabel, setNewLabel] = useState('');
  const [announce, setAnnounce] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && month && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, month]);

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
  const collageRect = getCollageContainerRect(format);
  const layoutOptions = getLayoutsForCount(photos.length, collageRect.aspect);
  const activeLayout = resolveLayout(photos.length, month.layoutId, collageRect.aspect);
  const daysInMonth = new Date(YEAR, month.monthIndex + 1, 0).getDate();

  const handleAddSpecialDate = (e: React.FormEvent) => {
    e.preventDefault();
    const dayNum = Math.max(1, Math.min(daysInMonth, Number(newDay) || 1));
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    const filtered = month.specialDates.filter((sd) => sd.day !== dayNum);
    onUpdateMonth(month.monthIndex, {
      specialDates: [...filtered, { day: dayNum, label: trimmed }].sort((a, b) => a.day - b.day),
    });
    setNewLabel('');
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={handleClose}
      className="w-full max-w-5xl"
    >
      <div className="bg-[#faf9f6] rounded-3xl border border-[#e5e2da] shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#e5e2da] flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 id={titleId} className="font-serif font-bold text-2xl text-[#18181b] leading-none tracking-[-0.02em]">
              {MONTH_NAMES[month.monthIndex]}
            </h1>
            <span className="cal-num text-sm font-medium tracking-[0.04em] text-[#b84d27]">{YEAR}</span>
            <span className="hidden sm:inline text-xs text-[#666058] tabular-nums">
              · {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onDownloadMonthPng(month.monthIndex)}
              disabled={isDownloadingPng}
              className="min-h-9 px-3.5 rounded-xl border border-[#e5e2da] bg-white text-xs font-medium text-[#18181b] hover:bg-stone-50 inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {isDownloadingPng ? 'Saving…' : 'Save PNG'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close month editor"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#4a4641] hover:bg-stone-100 hover:text-[#18181b]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Live calendar preview + caption & layout */}
          <div className="lg:col-span-7 space-y-4">
            <div className={settings.format === 'mobile' ? 'max-w-[340px] mx-auto' : undefined}>
              <CalendarPagePreview
                month={month}
                photos={photos}
                settings={settings}
                className="rounded-xl"
              />
            </div>

            {/* Collage layout picker (when 2-6 photos) */}
            {layoutOptions.length > 1 && (
              <div className="bg-white rounded-2xl border border-[#e5e2da] p-4">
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
                            : 'border-[#e5e2da] bg-white text-[#4a4641] hover:border-stone-400 hover:text-[#18181b]'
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

            {/* Caption + Special dates */}
            <div className="bg-white rounded-2xl border border-[#e5e2da] p-4 space-y-4">
              <div>
                <label
                  htmlFor="month-caption-input"
                  className="block text-xs font-semibold text-[#18181b] mb-1.5"
                >
                  Memory Caption <span className="font-normal text-[#666058]">(optional)</span>
                </label>
                <input
                  id="month-caption-input"
                  type="text"
                  maxLength={60}
                  value={month.caption}
                  placeholder={`e.g., Summer road trip or Family reunion`}
                  onChange={(e) => onUpdateMonth(month.monthIndex, { caption: e.target.value })}
                  className="w-full min-h-10 px-3 rounded-xl border border-[#e5e2da] bg-[#faf9f6] text-sm text-[#18181b] placeholder:text-[#a8a29e] focus:border-[#18181b] focus:bg-white transition-colors"
                />
              </div>

              <div>
                <p className="text-xs font-semibold text-[#18181b] mb-1.5 inline-flex items-center gap-1.5">
                  <CalendarPlus className="w-3.5 h-3.5 text-[#b84d27]" />
                  Highlight Personal Dates
                </p>
                <form onSubmit={handleAddSpecialDate} className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={daysInMonth}
                    value={newDay}
                    onChange={(e) => setNewDay(e.target.value)}
                    aria-label="Day of month"
                    className="w-16 min-h-10 px-2.5 rounded-xl border border-[#e5e2da] bg-[#faf9f6] text-sm tabular-nums text-center"
                  />
                  <input
                    type="text"
                    maxLength={24}
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="Birthday, anniversary, trip…"
                    aria-label="Date label"
                    className="flex-1 min-w-0 min-h-10 px-3 rounded-xl border border-[#e5e2da] bg-[#faf9f6] text-sm placeholder:text-[#a8a29e]"
                  />
                  <button
                    type="submit"
                    className="min-h-10 px-3.5 rounded-xl bg-[#18181b] text-white text-xs font-semibold hover:bg-zinc-800 inline-flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </form>

                {month.specialDates.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {month.specialDates.map((sd) => (
                      <span
                        key={sd.day}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200/70 text-xs text-amber-900"
                      >
                        <strong className="tabular-nums">
                          {MONTH_SHORT[month.monthIndex]} {sd.day}
                        </strong>
                        <span>{sd.label}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${sd.label}`}
                          onClick={() =>
                            onUpdateMonth(month.monthIndex, {
                              specialDates: month.specialDates.filter((x) => x.day !== sd.day),
                            })
                          }
                          className="ml-0.5 text-amber-700 hover:text-red-600"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: Photo queue manager */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#18181b]">
                Photos in {MONTH_NAMES[month.monthIndex]}
              </h2>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-9 px-3 rounded-xl bg-[#18181b] text-white text-xs font-semibold hover:bg-zinc-800 inline-flex items-center gap-1.5"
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
                className="flex-1 min-h-[200px] rounded-2xl border-2 border-dashed border-[#d8d4ca] bg-white hover:border-[#18181b]/40 hover:bg-stone-50/60 transition-colors flex flex-col items-center justify-center p-6 text-center"
              >
                <ImagePlus className="w-7 h-7 text-[#666058] mb-2" strokeWidth={1.6} />
                <p className="text-sm font-medium text-[#18181b]">No photos yet</p>
                <p className="mt-1 text-xs text-[#666058]">
                  Upload 1 photo for a hero print or several for a collage
                </p>
              </button>
            ) : (
              <ul className="space-y-2.5 thin-scroll">
                {photos.map((photo, idx) => {
                  const slotRect = activeLayout?.rects[idx];
                  const slotAspect = slotRect
                    ? getSlotAspect(slotRect, collageRect.aspect)
                    : collageRect.aspect;
                  const isFace =
                    photo.crop.source === 'face-native' || photo.crop.source === 'face-ai';

                  return (
                    <li
                      key={photo.id}
                      className="bg-white rounded-2xl border border-[#e5e2da] p-2.5 flex items-center gap-3 shadow-2xs"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onOpenCrop(
                            photo,
                            slotAspect,
                            `${MONTH_NAMES[month.monthIndex]} · Photo ${idx + 1}`
                          )
                        }
                        className="relative w-16 h-16 rounded-xl overflow-hidden bg-stone-100 shrink-0 group"
                        aria-label={`Crop photo ${idx + 1}`}
                      >
                        <img
                          src={photo.thumbUrl || photo.url}
                          alt={photo.fileName}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                          <Crop className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </span>
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#18181b] truncate">
                            Photo {idx + 1}
                          </span>
                          {isFace && (
                            <span
                              title={`Face detected (${photo.crop.faceCount})`}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-medium shrink-0"
                            >
                              <ScanFace className="w-2.5 h-2.5" />
                              Face
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#666058] truncate">{photo.fileName}</p>

                        <div className="mt-1.5 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenCrop(
                                photo,
                                slotAspect,
                                `${MONTH_NAMES[month.monthIndex]} · Photo ${idx + 1}`
                              )
                            }
                            className="h-7 px-2 rounded-lg border border-[#e5e2da] text-[11px] font-medium text-[#18181b] hover:bg-stone-50 inline-flex items-center gap-1"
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
                            className="h-7 pl-2 pr-1 rounded-lg border border-[#e5e2da] bg-white text-[11px] font-medium text-[#4a4641] hover:text-[#18181b]"
                          >
                            {MONTH_SHORT.map((short, mIdx) => (
                              <option key={short} value={mIdx}>
                                {short}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Accessible reorder & delete controls */}
                      <div className="flex flex-col items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label={`Move photo ${idx + 1} earlier`}
                          onClick={() => {
                            onMovePhotoOrder(month.monthIndex, photo.id, -1);
                            setAnnounce(`Moved photo ${idx + 1} to position ${idx}`);
                          }}
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#4a4641] hover:bg-stone-100 disabled:opacity-25"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === photos.length - 1}
                          aria-label={`Move photo ${idx + 1} later`}
                          onClick={() => {
                            onMovePhotoOrder(month.monthIndex, photo.id, 1);
                            setAnnounce(`Moved photo ${idx + 1} to position ${idx + 2}`);
                          }}
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#4a4641] hover:bg-stone-100 disabled:opacity-25"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove photo ${idx + 1}`}
                          onClick={() => onDeletePhoto(photo.id)}
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#666058] hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <p className="text-[11px] text-[#666058] leading-relaxed pt-1">
              Every photo is automatically cropped around detected faces when added. Click any photo or <strong>Crop</strong> to fine-tune.
            </p>
          </div>
        </div>
      </div>
    </dialog>
  );
};
