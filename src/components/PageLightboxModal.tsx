import React, { useEffect, useId, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Smartphone,
  X,
} from 'lucide-react';
import type { CalendarSettings, MonthData, PhotoItem } from '../types';
import { MONTH_NAMES, YEAR } from '../lib/calendar2027';
import { CalendarPagePreview, CoverPagePreview } from './CalendarPagePreview';

interface PageLightboxModalProps {
  /** -1 = cover page, 0..11 = month index, null = closed */
  pageIndex: number | null;
  months: MonthData[];
  photosByMonth: PhotoItem[][];
  settings: CalendarSettings;
  onChangePage: (nextIndex: number) => void;
  onEditMonth: (monthIndex: number) => void;
  onDownloadMonthPng: (monthIndex: number) => void;
  isDownloadingPng: boolean;
  onClose: () => void;
}

export const PageLightboxModal: React.FC<PageLightboxModalProps> = ({
  pageIndex,
  months,
  photosByMonth,
  settings,
  onChangePage,
  onEditMonth,
  onDownloadMonthPng,
  isDownloadingPng,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [showPhoneOverlay, setShowPhoneOverlay] = useState(false);

  const open = pageIndex !== null;
  const minIndex = settings.includeCover ? -1 : 0;
  const maxIndex = 11;
  const isCover = pageIndex === -1;
  const isMobileFormat = settings.format === 'mobile';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open || pageIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onChangePage(pageIndex <= minIndex ? maxIndex : pageIndex - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onChangePage(pageIndex >= maxIndex ? minIndex : pageIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, pageIndex, minIndex, maxIndex, onChangePage]);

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

  if (!open || pageIndex === null) {
    return (
      <dialog ref={dialogRef} {...({ closedby: 'any' } as Record<string, string>)} aria-label="Page preview" />
    );
  }

  const label = isCover ? `Cover · ${YEAR}` : `${MONTH_NAMES[pageIndex]} ${YEAR}`;
  const activeMonth = isCover ? null : months[pageIndex];
  const prevIndex = pageIndex <= minIndex ? maxIndex : pageIndex - 1;
  const nextIndex = pageIndex >= maxIndex ? minIndex : pageIndex + 1;
  const prevLabel = prevIndex === -1 ? 'Cover' : MONTH_NAMES[prevIndex];
  const nextLabel = nextIndex === -1 ? 'Cover' : MONTH_NAMES[nextIndex];

  const previewWidthClass =
    settings.format === 'landscape'
      ? 'w-full max-w-[780px]'
      : settings.format === 'mobile'
      ? 'w-full max-w-[330px] sm:max-w-[360px]'
      : 'w-full max-w-[440px] sm:max-w-[480px]';

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={onClose}
      className="w-full max-w-4xl"
    >
      <div className="bg-[#18181b]/95 text-white rounded-3xl border border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[93dvh]">
        {/* Top bar */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 id={titleId} className="font-serif font-bold text-lg sm:text-xl tracking-tight truncate">
              {label}
            </h2>
            {!isCover && (
              <span className="hidden sm:inline text-xs text-white/60 tabular-nums">
                · {photosByMonth[pageIndex].length}{' '}
                {photosByMonth[pageIndex].length === 1 ? 'photo' : 'photos'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isMobileFormat && (
              <button
                type="button"
                aria-pressed={showPhoneOverlay}
                onClick={() => setShowPhoneOverlay((v) => !v)}
                className={`min-h-9 px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 border transition-colors ${
                  showPhoneOverlay
                    ? 'bg-white text-[#18181b] border-white'
                    : 'bg-white/10 text-white border-white/15 hover:bg-white/20'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Lock screen</span>
              </button>
            )}

            {!isCover && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditMonth(pageIndex);
                  }}
                  className="min-h-9 px-3 rounded-xl bg-white/10 border border-white/15 text-xs font-medium text-white hover:bg-white/20 inline-flex items-center gap-1.5 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Edit</span>
                </button>
                <button
                  type="button"
                  disabled={isDownloadingPng}
                  onClick={() => onDownloadMonthPng(pageIndex)}
                  className="min-h-9 px-3 rounded-xl bg-white text-[#18181b] text-xs font-semibold hover:bg-stone-100 inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {isDownloadingPng ? 'Saving…' : 'Save PNG'}
                  </span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close page preview"
              className="w-9 h-9 rounded-full flex items-center justify-center text-white/75 hover:bg-white/15 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Canvas area */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-5 flex items-center justify-center gap-3 sm:gap-6 min-h-0">
          <button
            type="button"
            onClick={() => onChangePage(prevIndex)}
            aria-label={`Previous page: ${prevLabel}`}
            className="hidden sm:flex w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center shrink-0 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className={`relative ${previewWidthClass} mx-auto`}>
            <div className="relative rounded-2xl overflow-hidden shadow-2xl ring-1 ring-white/15">
              {isCover ? (
                <CoverPagePreview photosByMonth={photosByMonth} settings={settings} />
              ) : (
                activeMonth && (
                  <CalendarPagePreview
                    month={activeMonth}
                    photos={photosByMonth[pageIndex]}
                    settings={settings}
                  />
                )
              )}

              {/* Optional phone lock-screen clock mockup for Mobile 9:16 */}
              {isMobileFormat && showPhoneOverlay && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex flex-col justify-between p-[6%]"
                >
                  <div className="flex flex-col items-center pt-[6%] drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
                    <span className="text-[11px] font-medium text-white/95 tracking-wide">
                      {isCover ? `Friday, Jan 1, ${YEAR}` : `${MONTH_NAMES[pageIndex]} ${YEAR}`}
                    </span>
                    <span className="text-5xl sm:text-6xl font-semibold tracking-tight leading-none text-white/95 mt-0.5 tabular-nums">
                      9:41
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-2 pb-1">
                    <div className="w-28 h-1 rounded-full bg-white/70 shadow-sm" />
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onChangePage(nextIndex)}
            aria-label={`Next page: ${nextLabel}`}
            className="hidden sm:flex w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center shrink-0 transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Bottom mobile navigation & caption */}
        <div className="px-4 sm:px-6 py-3 border-t border-white/10 flex items-center justify-between gap-3 text-xs text-white/70">
          <button
            type="button"
            onClick={() => onChangePage(prevIndex)}
            className="min-h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white inline-flex items-center gap-1 transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>{prevLabel}</span>
          </button>

          <span className="hidden sm:inline text-white/55">
            Use arrow keys ← → to browse · Esc to close
          </span>

          <button
            type="button"
            onClick={() => onChangePage(nextIndex)}
            className="min-h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white inline-flex items-center gap-1 transition-colors"
          >
            <span>{nextLabel}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </dialog>
  );
};
