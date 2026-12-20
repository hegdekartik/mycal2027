import React, { useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileText,
  FolderArchive,
  Pencil,
} from 'lucide-react';
import type {
  CalendarSettings,
  MonthData,
  PageFormatId,
  PaperThemeId,
  PhotoItem,
} from '../types';
import {
  MONTH_NAMES,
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
  onOpenMonthEditor: (monthIndex: number) => void;
  onDownloadPdf: () => Promise<void>;
  onDownloadZip: () => Promise<void>;
  onDownloadMonthPng: (monthIndex: number) => Promise<void>;
  onBackToCurate: () => void;
  exportStatus: { label: string; progress: number } | null;
}

export const ExportView: React.FC<ExportViewProps> = ({
  months,
  photosByMonth,
  settings,
  onUpdateSettings,
  onOpenMonthEditor,
  onDownloadPdf,
  onDownloadZip,
  onDownloadMonthPng,
  onBackToCurate,
  exportStatus,
}) => {
  const [savingMonth, setSavingMonth] = useState<number | null>(null);
  const busy = Boolean(exportStatus);
  const totalPhotos = photosByMonth.reduce((sum, arr) => sum + arr.length, 0);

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

  return (
    <div className="animate-step-in space-y-8 pb-20">
      {/* Top heading & download bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pt-2 sm:pt-4">
        <div>
          <button
            type="button"
            onClick={onBackToCurate}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#4a4641] hover:text-[#18181b] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Curate
          </button>
          <h1 className="font-serif font-bold text-3xl sm:text-4xl text-[#18181b] tracking-[-0.025em] leading-tight">
            Preview &amp; Save {YEAR}
          </h1>
          <p className="mt-1 text-sm text-[#4a4641]">
            {totalPhotos === 0
              ? 'No photos added yet — minimalist blank calendar pages are ready to print.'
              : `${totalPhotos} ${totalPhotos === 1 ? 'photo' : 'photos'} arranged across your ${YEAR} keepsake calendar.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onDownloadZip}
            className="min-h-11 px-4 rounded-xl border border-[#d6d1c7] bg-white text-sm font-semibold text-[#18181b] hover:bg-stone-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
          >
            <FolderArchive className="w-4 h-4 shrink-0" />
            Save All PNGs (ZIP)
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onDownloadPdf}
            className="min-h-11 px-6 rounded-xl bg-[#18181b] text-white text-sm font-semibold hover:bg-zinc-800 active:scale-[0.98] transition-all shadow-md inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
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
          className="rounded-2xl bg-white border border-[#e5e2da] p-4 shadow-sm space-y-2"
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

      {/* Minimal print & layout controls */}
      <section
        aria-label="Calendar styling options"
        className="rounded-3xl bg-white border border-[#e5e2da] p-5 sm:p-6 shadow-2xs grid grid-cols-1 lg:grid-cols-12 gap-6"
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
                  onClick={() => onUpdateSettings({ theme: themeId })}
                  className={`flex items-center gap-2 p-2 sm:p-2.5 rounded-xl border text-left transition-all ${
                    active
                      ? 'border-[#18181b] bg-stone-50 ring-1 ring-[#18181b]'
                      : 'border-[#e5e2da] bg-white hover:border-stone-300'
                  }`}
                >
                  <span
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg border border-black/10 overflow-hidden shrink-0 flex flex-col"
                    aria-hidden="true"
                  >
                    <span className="flex-1" style={{ backgroundColor: t.swatchTop }} />
                    <span className="h-2" style={{ backgroundColor: t.swatchBottom }} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11.5px] sm:text-xs font-semibold text-[#18181b] whitespace-nowrap">
                      {t.name}
                    </span>
                  </span>
                </button>
              );
            })}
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
                <button
                  key={formatId}
                  type="button"
                  onClick={() => onUpdateSettings({ format: formatId })}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-left transition-all ${
                    active
                      ? 'border-[#18181b] bg-[#18181b] text-white'
                      : 'border-[#e5e2da] bg-white text-[#18181b] hover:border-stone-300'
                  }`}
                >
                  <span className="text-xs font-semibold">{f.name}</span>
                  <span
                    className={`text-[11px] ${
                      active ? 'text-white/75' : 'text-[#666058]'
                    }`}
                  >
                    {f.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Cover text & toggles */}
        <div className="lg:col-span-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#666058]">
            Cover &amp; Details
          </p>
          <div className="grid grid-cols-1 gap-2">
            <input
              type="text"
              value={settings.title}
              maxLength={40}
              aria-label="Cover title"
              placeholder="Our 2027"
              onChange={(e) => onUpdateSettings({ title: e.target.value })}
              className="min-h-9 px-3 rounded-xl border border-[#e5e2da] bg-[#faf9f6] text-xs font-medium text-[#18181b] focus:bg-white focus:border-[#18181b]"
            />
            <input
              type="text"
              value={settings.subtitle}
              maxLength={60}
              aria-label="Cover subtitle"
              placeholder="Twelve months of favorite moments"
              onChange={(e) => onUpdateSettings({ subtitle: e.target.value })}
              className="min-h-9 px-3 rounded-xl border border-[#e5e2da] bg-[#faf9f6] text-xs text-[#18181b] focus:bg-white focus:border-[#18181b]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs text-[#4a4641]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <span className="text-[#666058]">Start:</span>
              <select
                value={settings.weekStart}
                onChange={(e) =>
                  onUpdateSettings({ weekStart: Number(e.target.value) as 0 | 1 })
                }
                aria-label="Week start day"
                className="h-7 px-2 rounded-lg border border-[#e5e2da] bg-white text-xs font-medium text-[#18181b]"
              >
                <option value={0}>Sunday</option>
                <option value={1}>Monday</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.includeCover}
                onChange={(e) => onUpdateSettings({ includeCover: e.target.checked })}
                className="rounded border-stone-300"
              />
              Cover page
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showGapBorders}
                onChange={(e) => onUpdateSettings({ showGapBorders: e.target.checked })}
                className="rounded border-stone-300"
              />
              Collage gaps
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showWeekNumbers}
                onChange={(e) => onUpdateSettings({ showWeekNumbers: e.target.checked })}
                className="rounded border-stone-300"
              />
              Week #
            </label>
          </div>
        </div>
      </section>

      {/* Gallery Grid */}
      <div className={`grid ${gridColsClass} gap-6`}>
        {settings.includeCover && (
          <figure className="space-y-2.5">
            <CoverPagePreview
              photosByMonth={photosByMonth}
              settings={settings}
              className="rounded-xl"
            />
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
              onClick={() => onOpenMonthEditor(month.monthIndex)}
              className="block w-full text-left rounded-xl focus-visible:outline-offset-4 transition-transform duration-200 hover:-translate-y-0.5"
              aria-label={`Edit ${MONTH_NAMES[month.monthIndex]} ${YEAR}`}
            >
              <CalendarPagePreview
                month={month}
                photos={photosByMonth[month.monthIndex]}
                settings={settings}
                className="rounded-xl"
              />
            </button>
            <figcaption className="flex items-center justify-between px-1 gap-2">
              <div className="min-w-0 flex items-baseline gap-1.5">
                <span className="text-xs font-semibold text-[#18181b]">
                  {MONTH_NAMES[month.monthIndex]}
                </span>
                <span className="text-[11px] tabular-nums text-[#666058]">
                  {photosByMonth[month.monthIndex].length}{' '}
                  {photosByMonth[month.monthIndex].length === 1 ? 'photo' : 'photos'}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onOpenMonthEditor(month.monthIndex)}
                  className="h-7 px-2 rounded-lg text-[11px] font-medium text-[#4a4641] hover:bg-white hover:text-[#18181b] border border-transparent hover:border-[#e5e2da] inline-flex items-center gap-1 transition-colors"
                >
                  <Pencil className="w-3 h-3" />
                  Edit
                </button>
                <button
                  type="button"
                  disabled={savingMonth === month.monthIndex || busy}
                  onClick={() => handleSaveOne(month.monthIndex)}
                  className="h-7 px-2 rounded-lg text-[11px] font-medium text-[#18181b] bg-white border border-[#e5e2da] hover:bg-stone-50 inline-flex items-center gap-1 transition-colors disabled:opacity-50"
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
