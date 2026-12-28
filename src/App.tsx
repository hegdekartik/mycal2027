import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Undo2, X } from 'lucide-react';
import type { BackdropStyle, CalendarSettings, CropState, LandscapeFrameRatio, MonthData, PageFormatId, PhotoFitMode, PhotoItem } from './types';
import {
  DEFAULT_SETTINGS,
  getCollageContainerRect,
  getDefaultMonths,
  MONTH_NAMES,
  PAGE_FORMATS,
} from './lib/calendar2027';
import { getNextLayoutId } from './lib/collageLayouts';
import { analyzeAutoCrop, processUploadedImage } from './lib/smartCrop';
import { extractPaletteFromPhoto } from './lib/colorExtract';
import { generateNatureCalendar, mergeNatureCaptions } from './lib/natureCollection';
import {
  clearAllFromDB,
  deletePhotoFromDB,
  loadSavedState,
  savePhotos,
  saveProjectMeta,
} from './lib/storage';
import {
  downloadAllMonthsZip,
  downloadCalendarPdf,
  downloadSingleMonthPng,
} from './lib/renderExport';
import { Header, type ActiveTab } from './components/Header';
import { CurateView } from './components/CurateView';
import { ExportView } from './components/ExportView';
import { CropModal } from './components/CropModal';
import { MonthEditorModal } from './components/MonthEditorModal';
import { PageLightboxModal } from './components/PageLightboxModal';
import { ConfirmDialog } from './components/ConfirmDialog';

interface ToastState {
  id: number;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `p-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('curate');
  const [hydrated, setHydrated] = useState(false);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [months, setMonths] = useState<MonthData[]>(() => getDefaultMonths());
  const [settings, setSettings] = useState<CalendarSettings>(DEFAULT_SETTINGS);
  const [assignMode, setAssignMode] = useState<'even' | 'exif'>('even');

  const [uploadStatus, setUploadStatus] = useState<{ label: string; progress: number } | null>(null);
  const [exportStatus, setExportStatus] = useState<{ label: string; progress: number } | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [editingMonth, setEditingMonth] = useState<number | null>(null);
  const [inspectPage, setInspectPage] = useState<number | null>(null);
  const [cropTarget, setCropTarget] = useState<{
    photo: PhotoItem;
    slotAspect: number;
    slotLabel: string;
  } | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmNatureOpen, setConfirmNatureOpen] = useState(false);
  const [downloadingMonthPng, setDownloadingMonthPng] = useState(false);
  const [isLoadingNature, setIsLoadingNature] = useState(false);

  const pendingRevokeRef = useRef<Array<{ url?: string; thumbUrl?: string }>>([]);
  const toastSeqRef = useRef(0);

  const flushPendingRevokes = useCallback(() => {
    for (const entry of pendingRevokeRef.current) {
      if (entry.url) URL.revokeObjectURL(entry.url);
      if (entry.thumbUrl && entry.thumbUrl !== entry.url) URL.revokeObjectURL(entry.thumbUrl);
    }
    pendingRevokeRef.current = [];
  }, []);

  const showToast = useCallback(
    (message: string, opts?: { undoLabel?: string; onUndo?: () => void }) => {
      toastSeqRef.current++;
      setToast({
        id: toastSeqRef.current,
        message,
        undoLabel: opts?.undoLabel,
        onUndo: opts?.onUndo,
      });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const duration = toast.onUndo ? 5500 : 3600;
    const t = window.setTimeout(() => {
      setToast(null);
      flushPendingRevokes();
    }, duration);
    return () => window.clearTimeout(t);
  }, [toast, flushPendingRevokes]);

  useEffect(() => {
    return () => {
      flushPendingRevokes();
    };
  }, [flushPendingRevokes]);

  // Restore saved project from IndexedDB on load
  useEffect(() => {
    let cancelled = false;
    loadSavedState().then(({ photos: savedPhotos, project }) => {
      if (cancelled) return;
      if (savedPhotos.length > 0) setPhotos(savedPhotos);
      if (project) {
        if (project.months?.length === 12) setMonths(project.months);
        if (project.settings) setSettings({ ...DEFAULT_SETTINGS, ...project.settings });
      }
      setHydrated(true);

      // Backfill color palettes lazily for any previously saved photos missing one
      const missing = savedPhotos.filter((p) => !p.palette || p.palette.length !== 3);
      if (missing.length > 0) {
        Promise.all(
          missing.map(async (p) => ({ id: p.id, palette: await extractPaletteFromPhoto(p) }))
        ).then((results) => {
          if (cancelled) return;
          const map = new Map(results.map((r) => [r.id, r.palette]));
          setPhotos((prev) => {
            const next = prev.map((p) =>
              map.has(p.id) ? { ...p, palette: map.get(p.id) } : p
            );
            savePhotos(next.filter((p) => map.has(p.id)));
            return next;
          });
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist project metadata whenever months or settings change (after hydration)
  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => {
      saveProjectMeta(months, settings);
    }, 200);
    return () => window.clearTimeout(t);
  }, [months, settings, hydrated]);

  const photosByMonth = useMemo(() => {
    const grouped: PhotoItem[][] = Array.from({ length: 12 }, () => []);
    for (const p of photos) {
      if (p.monthIndex >= 0 && p.monthIndex < 12) {
        grouped[p.monthIndex].push(p);
      }
    }
    for (const arr of grouped) {
      arr.sort((a, b) => a.order - b.order);
    }
    return grouped;
  }, [photos]);

  const photoCountsByMonth = useMemo(
    () => photosByMonth.map((arr) => arr.length),
    [photosByMonth]
  );

  const monthsFilled = useMemo(
    () => photoCountsByMonth.filter((count) => count > 0).length,
    [photoCountsByMonth]
  );

  const ingestFiles = useCallback(
    async (fileList: FileList, targetMonth?: number) => {
      const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (files.length === 0) {
        showToast('Please select image files (JPEG, PNG, WebP, or AVIF).');
        return;
      }

      const format = PAGE_FORMATS[settings.format];
      const containerAspect = getCollageContainerRect(format, settings.landscapeFrame).aspect;

      // Track current counts per month for smart even distribution
      const runningCounts = photosByMonth.map((arr) => arr.length);
      const created: PhotoItem[] = [];
      let facesFoundTotal = 0;
      let exifMatchedCount = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadStatus({
          label: `Framing photo ${i + 1} of ${files.length} · ${file.name}`,
          progress: i / files.length,
        });

        try {
          const processed = await processUploadedImage(file);

          // Choose target month
          let mIdx: number;
          if (typeof targetMonth === 'number') {
            mIdx = targetMonth;
          } else if (assignMode === 'exif' && typeof processed.exifMonth === 'number') {
            mIdx = processed.exifMonth;
            exifMatchedCount++;
          } else {
            // Fill the least-populated month first (ties go Jan -> Dec)
            let bestMonth = 0;
            let bestCount = runningCounts[0];
            for (let m = 1; m < 12; m++) {
              if (runningCounts[m] < bestCount) {
                bestCount = runningCounts[m];
                bestMonth = m;
              }
            }
            mIdx = bestMonth;
          }

          const autoCrop = await analyzeAutoCrop(processed.img, 0, containerAspect);
          const crop: CropState =
            settings.photoFit === 'contain'
              ? { ...autoCrop, fit: 'contain', zoom: 1, cx: 0.5, cy: 0.5, pad: 0.06 }
              : autoCrop;
          if (crop.faceCount > 0) facesFoundTotal += crop.faceCount;

          const item: PhotoItem = {
            id: uid(),
            monthIndex: mIdx,
            order: runningCounts[mIdx],
            fileName: file.name,
            mimeType: 'image/jpeg',
            width: processed.width,
            height: processed.height,
            blob: processed.blob,
            thumbBlob: processed.thumbBlob,
            url: URL.createObjectURL(processed.blob),
            thumbUrl: URL.createObjectURL(processed.thumbBlob),
            exifMonth: processed.exifMonth,
            exifYear: processed.exifYear,
            crop,
            palette: processed.palette,
            createdAt: Date.now() + i,
          };

          runningCounts[mIdx]++;
          created.push(item);
        } catch {
          showToast(`Skipped "${file.name}" (could not read image).`);
        }
      }

      setUploadStatus(null);

      if (created.length > 0) {
        setPhotos((prev) => [...prev, ...created]);
        savePhotos(created);
        const faceMsg =
          facesFoundTotal > 0
            ? ` · ${facesFoundTotal} face${facesFoundTotal === 1 ? '' : 's'} framed`
            : '';
        const exifMsg =
          typeof targetMonth !== 'number' && assignMode === 'exif'
            ? exifMatchedCount > 0
              ? ` · ${exifMatchedCount} by date`
              : ' · no EXIF dates, spread evenly'
            : '';
        const whereMsg =
          typeof targetMonth === 'number' ? ` to ${MONTH_NAMES[targetMonth]}` : '';
        showToast(
          `Added ${created.length} photo${created.length === 1 ? '' : 's'}${whereMsg}${exifMsg}${faceMsg}`
        );
      }
    },
    [assignMode, photosByMonth, settings.format, settings.landscapeFrame, settings.photoFit, showToast]
  );

  const handleUpdateMonth = useCallback((monthIndex: number, patch: Partial<MonthData>) => {
    setMonths((prev) =>
      prev.map((m) => (m.monthIndex === monthIndex ? { ...m, ...patch } : m))
    );
  }, []);

  const handleFormatChange = useCallback((format: PageFormatId) => {
    setSettings((prev) => ({ ...prev, format }));
  }, []);

  const handleBackdropChange = useCallback((backdropStyle: BackdropStyle) => {
    setSettings((prev) => ({ ...prev, backdropStyle }));
  }, []);

  const handlePhotoFitChange = useCallback((photoFit: PhotoFitMode) => {
    setSettings((prev) => ({ ...prev, photoFit }));
    setPhotos((prev) => {
      if (prev.length === 0) return prev;
      const next = prev.map((p) => {
        if (photoFit === 'contain') {
          return {
            ...p,
            crop: {
              ...p.crop,
              fit: 'contain' as const,
              zoom: 1,
              cx: 0.5,
              cy: 0.5,
              pad: p.crop.fit === 'contain' ? p.crop.pad ?? 0.06 : 0.06,
            },
          };
        }
        return {
          ...p,
          crop: {
            ...p.crop,
            fit: 'cover' as const,
            pad: 0,
          },
        };
      });
      savePhotos(next);
      return next;
    });
  }, []);

  const handleLoadNature = useCallback(async () => {
    setIsLoadingNature(true);
    try {
      const { photos: naturePhotos, monthCaptions } = await generateNatureCalendar();
      flushPendingRevokes();
      setPhotos((prev) => {
        for (const p of prev) {
          if (p.url) URL.revokeObjectURL(p.url);
          if (p.thumbUrl && p.thumbUrl !== p.url) URL.revokeObjectURL(p.thumbUrl);
        }
        return naturePhotos;
      });
      const nextMonths = mergeNatureCaptions(months, monthCaptions);
      setMonths(nextMonths);
      await clearAllFromDB();
      await Promise.all([savePhotos(naturePhotos), saveProjectMeta(nextMonths, settings)]);
      showToast('Loaded Nature 2027 collection · Replace any month with your own photos anytime.');
    } catch {
      showToast('Could not generate Nature preview. Please try again.');
    } finally {
      setIsLoadingNature(false);
    }
  }, [flushPendingRevokes, months, settings, showToast]);

  const handleRequestLoadNature = useCallback(() => {
    const hasPersonalPhotos = photos.some((p) => !p.isPreset);
    if (hasPersonalPhotos) {
      setConfirmNatureOpen(true);
    } else {
      handleLoadNature();
    }
  }, [photos, handleLoadNature]);

  const handleCycleLayout = useCallback(
    (monthIndex: number) => {
      const count = photosByMonth[monthIndex].length;
      const aspect = getCollageContainerRect(PAGE_FORMATS[settings.format], settings.landscapeFrame).aspect;
      setMonths((prev) =>
        prev.map((m) => {
          if (m.monthIndex !== monthIndex) return m;
          return { ...m, layoutId: getNextLayoutId(count, m.layoutId, aspect) };
        })
      );
    },
    [photosByMonth, settings.format, settings.landscapeFrame]
  );

  const handleSaveCrop = useCallback((photoId: string, crop: CropState) => {
    setPhotos((prev) => {
      const next = prev.map((p) => (p.id === photoId ? { ...p, crop } : p));
      const updated = next.find((p) => p.id === photoId);
      if (updated) savePhotos([updated]);
      return next;
    });
  }, []);

  const handleMovePhotoOrder = useCallback(
    (monthIndex: number, photoId: string, direction: -1 | 1) => {
      setPhotos((prev) => {
        const list = prev
          .filter((p) => p.monthIndex === monthIndex)
          .sort((a, b) => a.order - b.order);
        const idx = list.findIndex((p) => p.id === photoId);
        const swapIdx = idx + direction;
        if (idx === -1 || swapIdx < 0 || swapIdx >= list.length) return prev;

        const reordered = [...list];
        [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
        const updatedMap = new Map<string, number>();
        reordered.forEach((p, order) => updatedMap.set(p.id, order));

        const next = prev.map((p) =>
          updatedMap.has(p.id) ? { ...p, order: updatedMap.get(p.id)! } : p
        );
        savePhotos(next.filter((p) => updatedMap.has(p.id)));
        return next;
      });
    },
    []
  );

  const handleReorderPhoto = useCallback(
    (monthIndex: number, photoId: string, targetIndex: number) => {
      setPhotos((prev) => {
        const list = prev
          .filter((p) => p.monthIndex === monthIndex)
          .sort((a, b) => a.order - b.order);
        const fromIdx = list.findIndex((p) => p.id === photoId);
        if (fromIdx === -1) return prev;
        const boundedTarget = Math.max(0, Math.min(list.length - 1, targetIndex));
        if (fromIdx === boundedTarget) return prev;

        const reordered = [...list];
        const [moved] = reordered.splice(fromIdx, 1);
        reordered.splice(boundedTarget, 0, moved);

        const updatedMap = new Map<string, number>();
        reordered.forEach((p, order) => updatedMap.set(p.id, order));

        const next = prev.map((p) =>
          updatedMap.has(p.id) ? { ...p, order: updatedMap.get(p.id)! } : p
        );
        savePhotos(next.filter((p) => updatedMap.has(p.id)));
        return next;
      });
    },
    []
  );

  const handleMovePhotoToMonth = useCallback(
    (photoId: string, targetMonth: number) => {
      setPhotos((prev) => {
        const targetPhoto = prev.find((p) => p.id === photoId);
        if (!targetPhoto || targetPhoto.monthIndex === targetMonth) return prev;

        const maxOrder = prev
          .filter((p) => p.monthIndex === targetMonth)
          .reduce((max, p) => Math.max(max, p.order), -1);

        const next = prev.map((p) =>
          p.id === photoId ? { ...p, monthIndex: targetMonth, order: maxOrder + 1 } : p
        );
        const updated = next.find((p) => p.id === photoId);
        if (updated) savePhotos([updated]);
        showToast(`Moved photo to ${MONTH_NAMES[targetMonth]}`);
        return next;
      });
    },
    [showToast]
  );

  const handleDeletePhoto = useCallback(
    (photoId: string) => {
      const target = photos.find((p) => p.id === photoId);
      if (!target) return;

      // Delay revoking object URLs until the Undo window closes
      pendingRevokeRef.current.push({ url: target.url, thumbUrl: target.thumbUrl });
      setPhotos((prev) => prev.filter((p) => p.id !== photoId));
      deletePhotoFromDB(photoId);

      showToast(`Removed photo from ${MONTH_NAMES[target.monthIndex]}`, {
        undoLabel: 'Undo',
        onUndo: () => {
          pendingRevokeRef.current = pendingRevokeRef.current.filter(
            (e) => e.url !== target.url
          );
          setPhotos((prev) => {
            if (prev.some((p) => p.id === target.id)) return prev;
            return [...prev, target];
          });
          savePhotos([target]);
          setToast(null);
        },
      });
    },
    [photos, showToast]
  );

  const handleClearAll = useCallback(async () => {
    flushPendingRevokes();
    setPhotos((prev) => {
      for (const p of prev) {
        if (p.url) URL.revokeObjectURL(p.url);
        if (p.thumbUrl && p.thumbUrl !== p.url) URL.revokeObjectURL(p.thumbUrl);
      }
      return [];
    });
    setMonths(getDefaultMonths());
    await clearAllFromDB();
    showToast('Cleared all photos.');
  }, [flushPendingRevokes, showToast]);

  const handleDownloadPdf = useCallback(async () => {
    try {
      await downloadCalendarPdf(months, photosByMonth, settings, (label, progress) =>
        setExportStatus({ label, progress })
      );
      const count = 12 + (settings.includeCover ? 1 : 0);
      showToast(`Downloaded 2027 PDF · ${count} pages.`);
    } catch {
      showToast('Could not generate PDF. Please try again.');
    } finally {
      window.setTimeout(() => setExportStatus(null), 500);
    }
  }, [months, photosByMonth, settings, showToast]);

  const handleDownloadZip = useCallback(async () => {
    try {
      await downloadAllMonthsZip(months, photosByMonth, settings, (label, progress) =>
        setExportStatus({ label, progress })
      );
      showToast('Saved all 2027 PNG cards as a ZIP.');
    } catch {
      showToast('Could not generate ZIP archive.');
    } finally {
      window.setTimeout(() => setExportStatus(null), 500);
    }
  }, [months, photosByMonth, settings, showToast]);

  const handleDownloadMonthPng = useCallback(
    async (monthIndex: number) => {
      setDownloadingMonthPng(true);
      try {
        await downloadSingleMonthPng(months[monthIndex], photosByMonth[monthIndex], settings);
        showToast(`Saved ${MONTH_NAMES[monthIndex]} 2027 PNG.`);
      } catch {
        showToast('Could not save month image.');
      } finally {
        setDownloadingMonthPng(false);
      }
    },
    [months, photosByMonth, settings, showToast]
  );

  const activeEditMonth = editingMonth !== null ? months[editingMonth] : null;

  return (
    <div className="min-h-dvh flex flex-col">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        totalPhotos={photos.length}
        monthsFilled={monthsFilled}
      />

      <div className="flex-1 flex flex-col px-safe">
        <main
          id="main-content"
          className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8"
        >
        {activeTab === 'curate' ? (
          <CurateView
            months={months}
            photosByMonth={photosByMonth}
            settings={settings}
            assignMode={assignMode}
            onAssignModeChange={setAssignMode}
            onFormatChange={handleFormatChange}
            onLandscapeFrameChange={(landscapeFrame: LandscapeFrameRatio) =>
              setSettings((prev) => ({ ...prev, landscapeFrame }))
            }
            onPhotoFitChange={handlePhotoFitChange}
            onBackdropChange={handleBackdropChange}
            onLoadNature={handleRequestLoadNature}
            isLoadingNature={isLoadingNature}
            uploadStatus={uploadStatus}
            totalPhotos={photos.length}
            monthsFilled={monthsFilled}
            onBatchUpload={(files) => ingestFiles(files)}
            onMonthUpload={(monthIndex, files) => ingestFiles(files, monthIndex)}
            onOpenMonthEditor={(monthIndex) => setEditingMonth(monthIndex)}
            onOpenCrop={(photo, slotAspect, slotLabel) =>
              setCropTarget({ photo, slotAspect, slotLabel })
            }
            onCycleLayout={handleCycleLayout}
            onMovePhotoToMonth={handleMovePhotoToMonth}
            onRequestClearAll={() => setConfirmClearOpen(true)}
            onGoToExport={() => {
              setActiveTab('export');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : (
          <ExportView
            months={months}
            photosByMonth={photosByMonth}
            settings={settings}
            onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
            onPhotoFitChange={handlePhotoFitChange}
            onOpenMonthEditor={(monthIndex) => setEditingMonth(monthIndex)}
            onInspectPage={(pageIndex) => setInspectPage(pageIndex)}
            onDownloadPdf={handleDownloadPdf}
            onDownloadZip={handleDownloadZip}
            onDownloadMonthPng={handleDownloadMonthPng}
            onBackToCurate={() => {
              setActiveTab('curate');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onLoadNature={handleRequestLoadNature}
            isLoadingNature={isLoadingNature}
            exportStatus={exportStatus}
          />
        )}
        </main>
      </div>

      <footer className="border-t border-[#e4e0d6]/75 pt-5 pb-safe px-4 text-center text-xs text-[#666058]">
        <div className="px-safe">
          myCal 2027 · 100% private, browser-based photo calendar &amp; digital memory keeper
        </div>
      </footer>

      {/* Month Collage Editor Modal */}
      <MonthEditorModal
        open={editingMonth !== null}
        month={activeEditMonth}
        photos={editingMonth !== null ? photosByMonth[editingMonth] : []}
        photoCountsByMonth={photoCountsByMonth}
        settings={settings}
        onClose={() => setEditingMonth(null)}
        onNavigateMonth={(nextIdx) => setEditingMonth(nextIdx)}
        onAddPhotos={(monthIndex, files) => ingestFiles(files, monthIndex)}
        onUpdateMonth={handleUpdateMonth}
        onOpenCrop={(photo, slotAspect, slotLabel) =>
          setCropTarget({ photo, slotAspect, slotLabel })
        }
        onMovePhotoOrder={handleMovePhotoOrder}
        onReorderPhoto={handleReorderPhoto}
        onMovePhotoToMonth={handleMovePhotoToMonth}
        onDeletePhoto={handleDeletePhoto}
        onDownloadMonthPng={handleDownloadMonthPng}
        isDownloadingPng={downloadingMonthPng}
      />

      {/* Full-size Page Preview Lightbox (with Phone Lock Screen mockup) */}
      <PageLightboxModal
        pageIndex={inspectPage}
        months={months}
        photosByMonth={photosByMonth}
        settings={settings}
        onChangePage={(idx) => setInspectPage(idx)}
        onEditMonth={(monthIndex) => setEditingMonth(monthIndex)}
        onDownloadMonthPng={handleDownloadMonthPng}
        isDownloadingPng={downloadingMonthPng}
        onClose={() => setInspectPage(null)}
      />

      {/* Interactive Crop Modal */}
      <CropModal
        photo={cropTarget?.photo ?? null}
        slotAspect={cropTarget?.slotAspect ?? 1.4}
        slotLabel={cropTarget?.slotLabel ?? ''}
        onSave={handleSaveCrop}
        onClose={() => setCropTarget(null)}
      />

      {/* Confirm replacing personal photos with Nature 2027 */}
      <ConfirmDialog
        open={confirmNatureOpen}
        title="Replace photos with Nature 2027?"
        description="This swaps your current photos for the 12 seasonal Nature 2027 illustrations. Your highlighted personal dates are kept."
        confirmLabel="Load Nature 2027"
        onConfirm={handleLoadNature}
        onClose={() => setConfirmNatureOpen(false)}
      />

      {/* Destructive confirmation */}
      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear all 2027 photos?"
        description="This removes every uploaded photo, caption, and custom crop saved in this browser. Downloaded PDFs and PNGs are unaffected."
        confirmLabel="Clear all"
        destructive
        onConfirm={handleClearAll}
        onClose={() => setConfirmClearOpen(false)}
      />

      {/* Toast notification (polite live region, interactive when Undo is available) */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="fixed bottom-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.75rem))] left-1/2 -translate-x-1/2 z-50 pl-4 pr-1.5 sm:pr-2.5 py-2 rounded-2xl sm:rounded-full bg-[#18181b] text-white text-xs sm:text-sm font-medium shadow-2xl border border-white/10 flex items-center gap-2 sm:gap-2.5 w-max max-w-[min(calc(100vw-1.5rem-env(safe-area-inset-left)-env(safe-area-inset-right)),36rem)] sm:max-w-[94vw] animate-toast-in"
        >
          <span className="leading-snug min-w-0 sm:truncate">{toast.message}</span>
          {toast.onUndo && (
            <button
              type="button"
              onClick={toast.onUndo}
              className="min-h-10 sm:min-h-0 px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-full bg-white text-[#18181b] text-xs font-semibold hover:bg-stone-100 inline-flex items-center gap-1 shrink-0 transition-colors"
            >
              <Undo2 className="w-3 h-3" />
              {toast.undoLabel ?? 'Undo'}
            </button>
          )}
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => {
              setToast(null);
              flushPendingRevokes();
            }}
            className="w-10 h-10 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/15 shrink-0 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
