import React, { useState } from 'react';
import {
  ArrowLeft,
  Brush,
  ChevronDown,
  Download,
  Droplets,
  Leaf,
  FileText,
  FolderArchive,
  Maximize2,
  Minimize2,
  Pencil,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  BackdropStyle,
  CalendarSettings,
  LandscapeFrameRatio,
  MonthData,
  PageFormatId,
  PaperThemeId,
  PhotoFitMode,
  PhotoItem,
} from '../types';
import {
  MONTH_NAMES,
  MONTH_SHORT,
  PAGE_FORMATS,
  PAPER_THEMES,
  YEAR,
} from '../lib/calendar2027';
import { CalendarPagePreview, CoverPagePreview } from './CalendarPagePreview';

interface ExportViewProps {
  months: MonthData[];
  photosByMonth: PhotoItem[][];
  settings: CalendarSettings;
  onUpdateSettings: (patch: Partial<CalendarSettings>) => void;
  onPhotoFitChange: (fit: PhotoFitMode) => void;
  onOpenMonthEditor: (monthIndex: number) => void;
  onInspectPage: (pageIndex: number) => void;
  onDownloadPdf: () => Promise<void>;
  onDownloadZip: () => Promise<void>;
  onDownloadMonthPng: (monthIndex: number) => Promise<void>;
  onBackToCurate: () => void;
  onLoadNature: () => void;
  isLoadingNature: boolean;
  exportStatus: { label: string; progress: number } | null;
}

function FormatMiniShape({ formatId, active }: { formatId: PageFormatId; active: boolean }) {
  const sizeClass =
    formatId === 'mobile'
      ? 'w-3 h-5'
      : formatId === 'digital'
      ? 'w-4 h-5'
      : formatId === 'portrait'
      ? 'w-3.5 h-5'
      : 'w-5 h-3.5';

  return (
    <span className="w-6 h-5 flex items-center justify-center shrink-0" aria-hidden="true">
      <span
        className={`${sizeClass} rounded-[2px] border-[1.5px] transition-colors ${
          active ? 'border-white bg-white/20' : 'border-stone-400 bg-stone-100'
        }`}
      />
    </span>
  );
}

function ToggleChip({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`min-h-10 sm:min-h-8 px-3 sm:px-2.5 rounded-full border text-xs font-medium inline-flex items-center gap-2 transition-all ${
        checked
          ? 'border-[#18181b] bg-[#18181b] text-white'
          : 'border-[#e4e0d6] bg-[#faf9f6] text-[#524d47] hover:border-stone-300 hover:text-[#18181b]'
      }`}
    >
      <span
        aria-hidden="true"
        className={`relative w-6 h-3.5 rounded-full transition-colors ${
          checked ? 'bg-white/30' : 'bg-stone-300'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-2.5 h-2.5 rounded-full bg-white shadow-2xs transition-transform ${
            checked ? 'translate-x-2.5' : 'translate-x-0'
          }`}
        />
      </span>
      <span>{label}</span>
    </button>
  );
}

export const ExportView: React.FC<ExportViewProps> = ({
  months,
  photosByMonth,
  settings,
  onUpdateSettings,
  onPhotoFitChange,
  onOpenMonthEditor,
  onInspectPage,
  onDownloadPdf,
  onDownloadZip,
  onDownloadMonthPng,
  onBackToCurate,
  onLoadNature,
  isLoadingNature,
  exportStatus,
}) => {
  const [savingMonth, setSavingMonth] = useState<number | null>(null);
  const [controlsOpen, setControlsOpen] = useState(false);
  const busy = Boolean(exportStatus);
  const currentTheme = PAPER_THEMES[settings.theme];
  const currentFormat = PAGE_FORMATS[settings.format];
  const totalPhotos = photosByMonth.reduce((sum, arr) => sum + arr.length, 0);
  const emptyMonths = months
    .filter((m) => photosByMonth[m.monthIndex].length === 0)
    .map((m) => m.monthIndex);

  const handleSaveOne = async (monthIndex: number) => {
    setSavingMonth(monthIndex);
    try {
      await onDownloadMonthPng(monthIndex);
    } finally {
      setSavingMonth(null);
    }
  };

  const gridColsClass =
    settings.format === 'landscape'
      ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';

  const pageCount = 12 + (settings.includeCover ? 1 : 0);

  return (
    <div className="animate-step-in space-y-6 sm:space-y-8 pb-20">
      {/* Top heading & download bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pt-2 sm:pt-4">
        <div>
          <button
            type="button"
            onClick={onBackToCurate}
            className="mb-1 sm:mb-2 min-h-10 sm:min-h-0 -ml-2 px-2 sm:ml-0 sm:px-0 inline-flex items-center gap-1.5 text-xs font-medium text-[#524d47] hover:text-[#18181b] transition-colors rounded-lg"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Curate
          </button>
          <h1 className="font-serif font-bold text-3xl sm:text-4xl text-[#18181b] tracking-[-0.025em] leading-tight">
            Preview &amp; Save {YEAR}
          </h1>
          <p className="mt-1 text-sm text-[#524d47]">
            {totalPhotos === 0
              ? 'No photos added yet — minimalist typographic calendar pages are ready to print.'
              : `${totalPhotos} ${totalPhotos === 1 ? 'photo' : 'photos'} across ${pageCount} ${pageCount === 1 ? 'page' : 'pages'} · Tap any page to inspect full size.`}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
          {totalPhotos === 0 && (
            <button
              type="button"
              disabled={busy || isLoadingNature}
              onClick={onLoadNature}
              className="justify-center min-h-11 px-4 rounded-xl border border-emerald-200 bg-emerald-50/80 text-sm font-medium text-emerald-900 hover:bg-emerald-100/80 transition-colors inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
            >
              <Leaf className="w-4 h-4 text-emerald-700 shrink-0" />
              {isLoadingNature ? 'Painting…' : 'Try Nature 2027'}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={onDownloadZip}
            className="justify-center min-h-11 px-4 rounded-xl border border-[#d6d1c7] bg-white text-sm font-semibold text-[#18181b] hover:bg-stone-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
          >
            <FolderArchive className="w-4 h-4 shrink-0" />
            Save PNGs (ZIP)
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onDownloadPdf}
            className="justify-center min-h-12 sm:min-h-11 px-6 rounded-xl bg-[#18181b] text-white text-sm font-semibold hover:bg-zinc-800 active:scale-[0.98] transition-all shadow-md inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
          >
            <FileText className="w-4 h-4 shrink-0" />
            Download {YEAR} PDF
          </button>
        </div>
      </div>

      {/* Export progress indicator */}
      {exportStatus && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl bg-white border border-[#e4e0d6] p-4 shadow-sm space-y-2"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#18181b]">
            <span>{exportStatus.label}</span>
            <span className="tabular-nums">{Math.round(exportStatus.progress * 100)}%</span>
          </div>
          <div className="h-2 rounded-full bg-stone-200 overflow-hidden">
            <div
              className="h-full bg-[#18181b] rounded-full transition-all duration-200"
              style={{ width: `${Math.round(exportStatus.progress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Minimal print & layout controls (collapsible on mobile so previews appear above the fold) */}
      <section
        aria-label="Calendar styling options"
        className="rounded-3xl bg-white border border-[#e4e0d6] p-4 sm:p-6 shadow-2xs"
      >
        <button
          type="button"
          onClick={() => setControlsOpen((v) => !v)}
          aria-expanded={controlsOpen}
          className="lg:hidden w-full min-h-11 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-stone-100 text-[#18181b] flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <span className="block text-sm font-semibold text-[#18181b]">
                Style &amp; Layout Options
              </span>
              <span className="block text-[11px] text-[#666058] truncate">
                {currentTheme.name} · {currentFormat.name} ·{' '}
                {(settings.photoFit ?? 'cover') === 'contain' ? 'Fit photo' : 'Fill frame'}
              </span>
            </div>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-[#524d47] shrink-0 transition-transform duration-200 ${
              controlsOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <div
          className={`${
            controlsOpen ? 'grid pt-5 mt-3 border-t border-[#f0ede6]' : 'hidden'
          } lg:grid lg:pt-0 lg:mt-0 lg:border-t-0 grid-cols-1 lg:grid-cols-12 gap-6`}
        >
        {/* Paper Theme */}
        <div className="lg:col-span-4 space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#666058]">
            Paper Style
          </p>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(PAPER_THEMES) as PaperThemeId[]).map((themeId) => {
              const t = PAPER_THEMES[themeId];
              const active = settings.theme === themeId;
              return (
                <button
                  key={themeId}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdateSettings({ theme: themeId })}
                  className={`flex items-center gap-2.5 min-h-11 p-2.5 rounded-xl border text-left transition-all ${
                    active
                      ? 'border-[#18181b] bg-stone-50 ring-1 ring-[#18181b]'
                      : 'border-[#e4e0d6] bg-white hover:border-stone-300'
                  }`}
                >
                  <span
                    className="w-7 h-7 rounded-lg border border-black/12 overflow-hidden shrink-0 flex flex-col shadow-2xs"
                    aria-hidden="true"
                  >
                    <span className="flex-1" style={{ backgroundColor: t.swatchTop }} />
                    <span className="h-2" style={{ backgroundColor: t.swatchBottom }} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[#18181b] truncate">
                      {t.name}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-2 space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#666058]">
              Color Wash
            </p>
            <div
              role="group"
              aria-label="Color wash backdrop style"
              className="grid grid-cols-3 p-1 rounded-xl bg-stone-100 border border-[#e4e0d6] text-xs"
            >
              {([
                { id: 'none', label: 'Clean' },
                { id: 'splash', label: 'Splash' },
                { id: 'brush', label: 'Brush' },
              ] as Array<{ id: BackdropStyle; label: string }>).map((opt) => {
                const active = settings.backdropStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateSettings({ backdropStyle: opt.id })}
                    className={`min-h-10 sm:min-h-8 rounded-lg font-medium inline-flex items-center justify-center gap-1 transition-all ${
                      active
                        ? 'bg-[#18181b] text-white shadow-2xs'
                        : 'text-[#524d47] hover:text-[#18181b]'
                    }`}
                  >
                    {opt.id === 'brush' && <Brush className="w-3 h-3" />}
                    {opt.id === 'splash' && <Droplets className="w-3 h-3" />}
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Format */}
        <div className="lg:col-span-4 space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#666058]">
            Page Format
          </p>
          <div className="space-y-1.5">
            {(Object.keys(PAGE_FORMATS) as PageFormatId[]).map((formatId) => {
              const f = PAGE_FORMATS[formatId];
              const active = settings.format === formatId;
              return (
                <div key={formatId} className="space-y-1.5">
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateSettings({ format: formatId })}
                    className={`w-full min-h-11 sm:min-h-0 flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-[#18181b] bg-[#18181b] text-white'
                        : 'border-[#e4e0d6] bg-white text-[#18181b] hover:border-stone-300'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <FormatMiniShape formatId={formatId} active={active} />
                      <span className="text-xs font-semibold truncate">{f.name}</span>
                    </span>
                    <span
                      className={`text-[11px] shrink-0 hidden sm:inline ${
                        active ? 'text-white/75' : 'text-[#666058]'
                      }`}
                    >
                      {f.id === 'mobile'
                        ? '1440×2560'
                        : f.id === 'digital'
                        ? '1600×2000'
                        : f.id === 'portrait'
                        ? 'A4 Tall'
                        : 'A4 Wide'}
                    </span>
                  </button>

                  {formatId === 'landscape' && active && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 sm:px-2 sm:py-1.5 rounded-xl bg-stone-50 border border-[#e4e0d6]">
                      <span className="text-[11px] font-medium text-[#524d47] pl-0.5 sm:pl-1">
                        Photo frame
                      </span>
                      <div
                        role="group"
                        aria-label="Landscape photo frame aspect ratio"
                        className="grid grid-cols-2 sm:inline-flex p-0.5 rounded-lg bg-stone-200/70 text-xs sm:text-[11px]"
                      >
                        {([
                          { id: '9:16', label: '9:16 Tall' },
                          { id: '4:5', label: '4:5 Portrait' },
                        ] as Array<{ id: LandscapeFrameRatio; label: string }>).map((opt) => {
                          const selected = (settings.landscapeFrame ?? '9:16') === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => onUpdateSettings({ landscapeFrame: opt.id })}
                              className={`min-h-10 sm:min-h-0 px-2.5 py-1.5 sm:py-1 rounded-md font-medium transition-all whitespace-nowrap ${
                                selected
                                  ? 'bg-[#18181b] text-white shadow-2xs'
                                  : 'text-[#524d47] hover:text-[#18181b]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-2 space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#666058]">
              Photo Framing
            </p>
            <div
              role="group"
              aria-label="Global photo framing mode"
              className="grid grid-cols-2 p-1 rounded-xl bg-stone-100 border border-[#e4e0d6] text-[11px] sm:text-xs"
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
                    className={`min-h-10 sm:min-h-8 px-1.5 sm:px-2 rounded-lg font-medium inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-all whitespace-nowrap ${
                      active
                        ? 'bg-[#18181b] text-white shadow-2xs'
                        : 'text-[#524d47] hover:text-[#18181b]'
                    }`}
                  >
                    {opt.id === 'cover' ? (
                      <Maximize2 className="w-3 h-3 shrink-0" />
                    ) : (
                      <Minimize2 className="w-3 h-3 shrink-0" />
                    )}
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Cover text & toggles */}
        <div className="lg:col-span-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#666058]">
            Cover &amp; Details
          </p>
          <div className="space-y-2">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="cover-title-input" className="text-[11px] font-medium text-[#524d47]">
                  Title
                </label>
                <span className="text-[10px] tabular-nums text-[#666058]">
                  {settings.title.length}/40
                </span>
              </div>
              <input
                id="cover-title-input"
                type="text"
                value={settings.title}
                maxLength={40}
                placeholder="Our 2027"
                onChange={(e) => onUpdateSettings({ title: e.target.value })}
                className="w-full min-h-11 sm:min-h-9 px-3 rounded-xl border border-[#e4e0d6] bg-[#faf9f6] text-base sm:text-xs font-medium text-[#18181b] focus:bg-white focus:border-[#18181b] transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="cover-subtitle-input" className="text-[11px] font-medium text-[#524d47]">
                  Subtitle
                </label>
                <span className="text-[10px] tabular-nums text-[#666058]">
                  {settings.subtitle.length}/60
                </span>
              </div>
              <input
                id="cover-subtitle-input"
                type="text"
                value={settings.subtitle}
                maxLength={60}
                placeholder="Twelve months of favorite moments"
                onChange={(e) => onUpdateSettings({ subtitle: e.target.value })}
                className="w-full min-h-11 sm:min-h-9 px-3 rounded-xl border border-[#e4e0d6] bg-[#faf9f6] text-base sm:text-xs text-[#18181b] focus:bg-white focus:border-[#18181b] transition-colors"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <label className="inline-flex items-center gap-1.5 text-xs text-[#524d47] mr-1">
              <span className="text-[#666058]">Week:</span>
              <select
                value={settings.weekStart}
                onChange={(e) =>
                  onUpdateSettings({ weekStart: Number(e.target.value) as 0 | 1 })
                }
                aria-label="Week start day"
                className="h-10 sm:h-8 px-3 sm:px-2 rounded-lg border border-[#e4e0d6] bg-[#faf9f6] text-base sm:text-xs font-medium text-[#18181b]"
              >
                <option value={0}>Sun</option>
                <option value={1}>Mon</option>
              </select>
            </label>

            <ToggleChip
              checked={settings.includeCover}
              label="Cover"
              onChange={(v) => onUpdateSettings({ includeCover: v })}
            />
            <ToggleChip
              checked={settings.showGapBorders}
              label="Gaps"
              onChange={(v) => onUpdateSettings({ showGapBorders: v })}
            />
            <ToggleChip
              checked={settings.showWeekNumbers}
              label="Week #"
              onChange={(v) => onUpdateSettings({ showWeekNumbers: v })}
            />
          </div>
        </div>
        </div>
      </section>

      {/* Calm empty-months heads-up when partially filled */}
      {totalPhotos > 0 && emptyMonths.length > 0 && (
        <div className="rounded-2xl bg-amber-50/75 border border-amber-200/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
          <span>
            <strong>
              {emptyMonths.length} {emptyMonths.length === 1 ? 'month is' : 'months are'} empty
            </strong>{' '}
            ({emptyMonths.map((m) => MONTH_SHORT[m]).join(', ')}) — they&apos;ll export as clean minimalist typographic pages.
          </span>
          <button
            type="button"
            onClick={() => onOpenMonthEditor(emptyMonths[0])}
            className="min-h-9 sm:min-h-0 px-2 -mx-2 sm:px-0 sm:mx-0 inline-flex items-center font-semibold text-[#b84d27] hover:underline shrink-0"
          >
            Fill {MONTH_SHORT[emptyMonths[0]]} →
          </button>
        </div>
      )}

      {/* Gallery Grid */}
      <div className={`grid ${gridColsClass} gap-6`}>
        {settings.includeCover && (
          <figure className="space-y-2.5 group">
            <button
              type="button"
              onClick={() => onInspectPage(-1)}
              aria-label={`Inspect ${YEAR} cover page full size`}
              className="relative block w-full text-left rounded-xl overflow-hidden focus-visible:outline-offset-4 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <CoverPagePreview
                photosByMonth={photosByMonth}
                settings={settings}
                className="rounded-xl"
              />
              <span className="absolute inset-0 bg-black/0 group-hover:bg-black/18 transition-colors flex items-center justify-center pointer-events-none">
                <span className="opacity-0 group-hover:opacity-100 transition-opacity px-3 py-1.5 rounded-full bg-black/70 text-white text-xs font-medium inline-flex items-center gap-1.5 backdrop-blur-xs">
                  <Maximize2 className="w-3.5 h-3.5" />
                  Preview
                </span>
              </span>
            </button>
            <figcaption className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-[#18181b]">Cover Page</span>
              <span className="text-[11px] text-[#666058]">Included in PDF &amp; ZIP</span>
            </figcaption>
          </figure>
        )}

        {months.map((month) => (
          <figure key={month.monthIndex} className="space-y-2.5 group">
            <button
              type="button"
              onClick={() => onInspectPage(month.monthIndex)}
              className="relative block w-full text-left rounded-xl overflow-hidden focus-visible:outline-offset-4 transition-transform duration-200 hover:-translate-y-0.5"
              aria-label={`Inspect ${MONTH_NAMES[month.monthIndex]} ${YEAR} full size`}
            >
              <CalendarPagePreview
                month={month}
                photos={photosByMonth[month.monthIndex]}
                settings={settings}
                className="rounded-xl"
              />
              <span className="absolute inset-0 bg-black/0 group-hover:bg-black/18 transition-colors flex items-center justify-center pointer-events-none">
                <span className="opacity-0 group-hover:opacity-100 transition-opacity px-3 py-1.5 rounded-full bg-black/70 text-white text-xs font-medium inline-flex items-center gap-1.5 backdrop-blur-xs">
                  <Maximize2 className="w-3.5 h-3.5" />
                  Preview{settings.format === 'mobile' ? ' & Lock Screen' : ''}
                </span>
              </span>
            </button>
            <figcaption className="flex items-center justify-between px-1 gap-2">
              <div className="min-w-0 flex items-baseline gap-1.5">
                <span className="text-xs font-semibold text-[#18181b] truncate">
                  {MONTH_NAMES[month.monthIndex]}
                </span>
                <span className="text-[11px] tabular-nums text-[#666058] shrink-0 whitespace-nowrap">
                  {photosByMonth[month.monthIndex].length}{' '}
                  {photosByMonth[month.monthIndex].length === 1 ? 'photo' : 'photos'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenMonthEditor(month.monthIndex)}
                  className="min-h-10 sm:min-h-0 sm:h-7 px-3 sm:px-2 rounded-lg text-xs sm:text-[11px] font-medium text-[#524d47] hover:bg-white hover:text-[#18181b] border border-transparent hover:border-[#e4e0d6] inline-flex items-center gap-1 transition-colors"
                >
                  <Pencil className="w-3 h-3" />
                  Edit
                </button>
                <button
                  type="button"
                  disabled={savingMonth === month.monthIndex || busy}
                  onClick={() => handleSaveOne(month.monthIndex)}
                  className="min-h-10 sm:min-h-0 sm:h-7 px-3 sm:px-2 rounded-lg text-xs sm:text-[11px] font-medium text-[#18181b] bg-white border border-[#e4e0d6] hover:bg-stone-50 inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                >
                  <Download className="w-3 h-3" />
                  {savingMonth === month.monthIndex ? 'Saving…' : 'PNG'}
                </button>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
};
