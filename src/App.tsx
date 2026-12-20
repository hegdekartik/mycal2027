import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CalendarSettings, CropState, MonthData, PhotoItem } from './types';
import {
  DEFAULT_SETTINGS,
  getCollageContainerRect,
  getDefaultMonths,
  MONTH_NAMES,
  PAGE_FORMATS,
} from './lib/calendar2027';
import { getNextLayoutId } from './lib/collageLayouts';
import { analyzeAutoCrop, processUploadedImage } from './lib/smartCrop';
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
import { ConfirmDialog } from './components/ConfirmDialog';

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
  const [toast, setToast] = useState<string | null>(null);

  const [editingMonth, setEditingMonth] = useState<number | null>(null);
  const [cropTarget, setCropTarget] = useState<{
    photo: PhotoItem;
    slotAspect: number;
    slotLabel: string;
  } | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [downloadingMonthPng, setDownloadingMonthPng] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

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

  const monthsFilled = useMemo(
    () => photosByMonth.filter((arr) => arr.length > 0).length,
    [photosByMonth]
  );

  const ingestFiles = useCallback(
    async (fileList: FileList, targetMonth?: number) => {
      const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (files.length === 0) {
        showToast('Please select image files (JPEG, PNG, WebP, or AVIF).');
        return;
      }

      const format = PAGE_FORMATS[settings.format];
      const containerAspect = getCollageContainerRect(format).aspect;

      // Track current counts per month for smart even distribution
      const runningCounts = photosByMonth.map((arr) => arr.length);
      const created: PhotoItem[] = [];
      let facesFoundTotal = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadStatus({
          label: `Framing photo ${i + 1} of ${files.length} (auto-detecting faces)…`,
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

          const crop = await analyzeAutoCrop(processed.img, 0, containerAspect);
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
          facesFoundTotal > 0 ? ` · ${facesFoundTotal} face${facesFoundTotal === 1 ? '' : 's'} framed` : '';
        const whereMsg =
          typeof targetMonth === 'number' ? ` to ${MONTH_NAMES[targetMonth]}` : '';
        showToast(
          `Added ${created.length} photo${created.length === 1 ? '' : 's'}${whereMsg}${faceMsg}`
        );
      }
    },
    [assignMode, photosByMonth, settings.format, showToast]
  );

  const handleUpdateMonth = useCallback((monthIndex: number, patch: Partial<MonthData>) => {
    setMonths((prev) =>
      prev.map((m) => (m.monthIndex === monthIndex ? { ...m, ...patch } : m))
    );
  }, []);

  const handleCycleLayout = useCallback(
    (monthIndex: number) => {
      const count = photosByMonth[monthIndex].length;
      const aspect = getCollageContainerRect(PAGE_FORMATS[settings.format]).aspect;
      setMonths((prev) =>
        prev.map((m) => {
          if (m.monthIndex !== monthIndex) return m;
          return { ...m, layoutId: getNextLayoutId(count, m.layoutId, aspect) };
        })
      );
    },
    [photosByMonth, settings.format]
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

  const handleDeletePhoto = useCallback((photoId: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (target?.url) URL.revokeObjectURL(target.url);
      if (target?.thumbUrl && target.thumbUrl !== target.url) URL.revokeObjectURL(target.thumbUrl);
      return prev.filter((p) => p.id !== photoId);
    });
    deletePhotoFromDB(photoId);
  }, []);

  const handleClearAll = useCallback(async () => {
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
  }, [showToast]);

  const handleDownloadPdf = useCallback(async () => {
    try {
      await downloadCalendarPdf(months, photosByMonth, settings, (label, progress) =>
        setExportStatus({ label, progress })
      );
      showToast('2027 PDF calendar downloaded.');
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
      showToast('All 2027 digital PNG cards downloaded.');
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

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'curate' ? (
          <CurateView
            months={months}
            photosByMonth={photosByMonth}
            settings={settings}
            assignMode={assignMode}
            onAssignModeChange={setAssignMode}
            uploadStatus={uploadStatus}
            totalPhotos={photos.length}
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
            onOpenMonthEditor={(monthIndex) => setEditingMonth(monthIndex)}
            onDownloadPdf={handleDownloadPdf}
            onDownloadZip={handleDownloadZip}
            onDownloadMonthPng={handleDownloadMonthPng}
            onBackToCurate={() => {
              setActiveTab('curate');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            exportStatus={exportStatus}
          />
        )}
      </main>

      <footer className="border-t border-[#e5e2da]/70 py-5 px-4 text-center text-xs text-[#666058]">
        myCal 2027 · 100% private, browser-based photo calendar &amp; digital memory keeper
      </footer>

      {/* Month Collage Editor Modal */}
      <MonthEditorModal
        open={editingMonth !== null}
        month={activeEditMonth}
        photos={editingMonth !== null ? photosByMonth[editingMonth] : []}
        settings={settings}
        onClose={() => setEditingMonth(null)}
        onAddPhotos={(monthIndex, files) => ingestFiles(files, monthIndex)}
        onUpdateMonth={handleUpdateMonth}
        onOpenCrop={(photo, slotAspect, slotLabel) =>
          setCropTarget({ photo, slotAspect, slotLabel })
        }
        onMovePhotoOrder={handleMovePhotoOrder}
        onMovePhotoToMonth={handleMovePhotoToMonth}
        onDeletePhoto={handleDeletePhoto}
        onDownloadMonthPng={handleDownloadMonthPng}
        isDownloadingPng={downloadingMonthPng}
      />

      {/* Interactive Crop Modal */}
      <CropModal
        photo={cropTarget?.photo ?? null}
        slotAspect={cropTarget?.slotAspect ?? 1.4}
        slotLabel={cropTarget?.slotLabel ?? ''}
        onSave={handleSaveCrop}
        onClose={() => setCropTarget(null)}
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

      {/* Toast notification (polite live region, does not steal focus) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#18181b] text-white text-xs sm:text-sm font-medium shadow-xl pointer-events-none max-w-[92vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
