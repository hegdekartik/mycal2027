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
import { MONTH_NAMES, MONTH_SHORT, PAGE_FORMATS, YEAR } from '../lib/calendar2027';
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
  const swipeRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    locked: 'horizontal' | 'vertical' | null;
  } | null>(null);
  const titleId = useId();
  const [showPhoneOverlay, setShowPhoneOverlay] = useState(false);
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);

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

  useEffect(() => {
    setSwipeOffsetX(0);
    setIsSwiping(false);
    swipeRef.current = null;
  }, [pageIndex, open]);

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
  const prevShortLabel = prevIndex === -1 ? 'Cover' : MONTH_SHORT[prevIndex];
  const nextShortLabel = nextIndex === -1 ? 'Cover' : MONTH_SHORT[nextIndex];

  const format = PAGE_FORMATS[settings.format];
  const formatAspect = format.width / format.height;
  const maxDesktopWidthPx =
    settings.format === 'landscape' ? 780 : settings.format === 'mobile' ? 380 : 480;

  const handleSwipeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') return;
    swipeRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: Date.now(),
      locked: null,
    };
  };

  const handleSwipeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = swipeRef.current;
    if (!s || s.pointerId !== e.pointerId) return;
    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;

    if (!s.locked) {
      if (Math.hypot(dx, dy) < 10) return;
      s.locked = Math.abs(dx) > Math.abs(dy) * 1.25 ? 'horizontal' : 'vertical';
      if (s.locked === 'horizontal') {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore if capture is unsupported/released
        }
      }
    }

    if (s.locked !== 'horizontal') return;
    setIsSwiping(true);
    // Gentle rubber-band translation while dragging horizontally
    setSwipeOffsetX(Math.max(-96, Math.min(96, dx * 0.55)));
  };

  const handleSwipeEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = swipeRef.current;
    if (!s || s.pointerId !== e.pointerId) return;
    swipeRef.current = null;

    if (s.locked === 'horizontal') {
      const dx = e.clientX - s.startX;
      const dt = Math.max(1, Date.now() - s.startTime);
      const velocity = Math.abs(dx) / dt;
      if (Math.abs(dx) >= 50 || (velocity >= 0.35 && Math.abs(dx) >= 28)) {
        onChangePage(dx < 0 ? nextIndex : prevIndex);
      }
    }
    setIsSwiping(false);
    setSwipeOffsetX(0);
  };

  const handleSwipeCancel = () => {
    swipeRef.current = null;
    setIsSwiping(false);
    setSwipeOffsetX(0);
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={onClose}
      className="w-[calc(100vw-1rem)] sm:w-[calc(100vw-2rem)] max-w-4xl"
    >
      <div className="bg-[#18181b]/95 text-white rounded-2xl sm:rounded-3xl border border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[94dvh]">
        {/* Top bar */}
        <div className="px-3 sm:px-6 py-2.5 sm:py-3.5 border-b border-white/10 flex items-center justify-between gap-1.5 sm:gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 id={titleId} className="font-serif font-bold text-base sm:text-xl tracking-tight truncate">
              {label}
            </h2>
            {!isCover && (
              <span className="hidden sm:inline text-xs text-white/60 tabular-nums shrink-0">
                · {photosByMonth[pageIndex].length}{' '}
                {photosByMonth[pageIndex].length === 1 ? 'photo' : 'photos'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {isMobileFormat && (
              <button
                type="button"
                aria-pressed={showPhoneOverlay}
                aria-label="Toggle lock screen preview"
                title="Lock screen preview"
                onClick={() => setShowPhoneOverlay((v) => !v)}
                className={`w-10 h-10 sm:w-auto sm:min-h-9 sm:px-3 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 border transition-colors ${
                  showPhoneOverlay
                    ? 'bg-white text-[#18181b] border-white'
                    : 'bg-white/10 text-white border-white/15 hover:bg-white/20'
                }`}
              >
                <Smartphone className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">Lock screen</span>
              </button>
            )}

            {!isCover && (
              <>
                <button
                  type="button"
                  aria-label={`Edit ${MONTH_NAMES[pageIndex]}`}
                  title="Edit month"
                  onClick={() => {
                    onClose();
                    onEditMonth(pageIndex);
                  }}
                  className="w-10 h-10 sm:w-auto sm:min-h-9 sm:px-3 rounded-xl bg-white/10 border border-white/15 text-xs font-medium text-white hover:bg-white/20 inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Pencil className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  <span className="hidden sm:inline">Edit</span>
                </button>
                <button
                  type="button"
                  disabled={isDownloadingPng}
                  aria-label={isDownloadingPng ? 'Saving PNG' : 'Save PNG'}
                  title="Save PNG"
                  onClick={() => onDownloadMonthPng(pageIndex)}
                  className="w-10 h-10 sm:w-auto sm:min-h-9 sm:px-3 rounded-xl bg-white text-[#18181b] text-xs font-semibold hover:bg-stone-100 inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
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
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-white/75 hover:bg-white/15 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Canvas area with horizontal swipe support on touch devices */}
        <div
          onPointerDown={handleSwipeStart}
          onPointerMove={handleSwipeMove}
          onPointerUp={handleSwipeEnd}
          onPointerCancel={handleSwipeCancel}
          style={{ touchAction: 'pan-y' }}
          className="[--lb-max-h:calc(94dvh-156px-env(safe-area-inset-bottom))] sm:[--lb-max-h:calc(min(94dvh,940px)-192px)] flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 sm:px-8 py-3 sm:py-5 flex items-center justify-center gap-3 sm:gap-6 min-h-0 select-none sm:select-auto"
        >
          <button
            type="button"
            onClick={() => onChangePage(prevIndex)}
            aria-label={`Previous page: ${prevLabel}`}
            className="hidden sm:flex w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center shrink-0 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div
            style={{
              width: `min(100%, ${maxDesktopWidthPx}px, calc(var(--lb-max-h) * ${formatAspect}))`,
              transform: swipeOffsetX ? `translateX(${swipeOffsetX}px)` : undefined,
              opacity: isSwiping ? Math.max(0.72, 1 - Math.abs(swipeOffsetX) / 260) : 1,
            }}
            className={`relative mx-auto shrink-0 ${
              isSwiping ? '' : 'transition-[transform,opacity] duration-150 ease-out'
            }`}
          >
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
        <div className="px-3 sm:px-6 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:py-3 border-t border-white/10 flex items-center justify-between gap-2 sm:gap-3 text-xs text-white/70 shrink-0">
          <button
            type="button"
            onClick={() => onChangePage(prevIndex)}
            aria-label={`Previous page: ${prevLabel}`}
            className="min-h-11 sm:min-h-9 px-3.5 sm:px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white inline-flex items-center gap-1 transition-colors shrink-0"
          >
            <ChevronLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="sm:hidden">{prevShortLabel}</span>
            <span className="hidden sm:inline">{prevLabel}</span>
          </button>

          <span className="sm:hidden text-[11px] text-white/50 whitespace-nowrap">
            Swipe ← →
          </span>
          <span className="hidden sm:inline text-white/55">
            Use arrow keys ← → to browse · Esc to close
          </span>

          <button
            type="button"
            onClick={() => onChangePage(nextIndex)}
            aria-label={`Next page: ${nextLabel}`}
            className="min-h-11 sm:min-h-9 px-3.5 sm:px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white inline-flex items-center gap-1 transition-colors shrink-0"
          >
            <span className="sm:hidden">{nextShortLabel}</span>
            <span className="hidden sm:inline">{nextLabel}</span>
            <ChevronRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>
      </div>
    </dialog>
  );
};
