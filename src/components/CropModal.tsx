import React, { useEffect, useId, useRef, useState } from 'react';
import {
  RotateCw,
  ScanFace,
  Sparkles,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CropState, PhotoItem } from '../types';
import {
  computeCropWindow,
  getImageDrawTransform,
  getRotatedDims,
  rotatePoint,
} from '../lib/cropMath';
import { analyzeAutoCrop, loadImageFromBlob } from '../lib/smartCrop';

interface CropModalProps {
  photo: PhotoItem | null;
  slotAspect: number;
  slotLabel: string;
  onSave: (photoId: string, crop: CropState) => void;
  onClose: () => void;
}

export const CropModal: React.FC<CropModalProps> = ({
  photo,
  slotAspect,
  slotLabel,
  onSave,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const [draft, setDraft] = useState<CropState | null>(null);
  const [frameSize, setFrameSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [isAutoFraming, setIsAutoFraming] = useState(false);
  const [showFaces, setShowFaces] = useState(true);
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startCx: number;
    startCy: number;
    viewW: number;
    viewH: number;
  } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (photo) {
      setDraft({ ...photo.crop });
      setShowFaces(true);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [photo]);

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
    if (!photo) return;
    const el = frameRef.current;
    if (!el) return;

    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setFrameSize({ w: r.width, h: r.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [photo, draft?.rotation]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    setDraft(null);
    onClose();
  };

  if (!photo || !draft) {
    return (
      <dialog ref={dialogRef} {...({ closedby: 'any' } as Record<string, string>)} aria-label="Crop photo" />
    );
  }

  const safeAspect = Math.max(0.35, Math.min(3.5, slotAspect));
  const win = computeCropWindow(photo.width, photo.height, draft, safeAspect);
  const geom =
    frameSize.w > 0 && frameSize.h > 0
      ? getImageDrawTransform(photo.width, photo.height, draft, frameSize.w, frameSize.h)
      : null;

  const { width: rotW, height: rotH } = getRotatedDims(photo.width, photo.height, draft.rotation);
  const rotatedFaces = (draft.detectedFaces ?? []).map((f) => {
    const p1 = rotatePoint(f.x, f.y, draft.rotation);
    const p2 = rotatePoint(f.x + f.w, f.y + f.h, draft.rotation);
    return {
      x: Math.min(p1.x, p2.x),
      y: Math.min(p1.y, p2.y),
      w: Math.abs(p2.x - p1.x),
      h: Math.abs(p2.y - p1.y),
    };
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || frameSize.w <= 0 || frameSize.h <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startCx: win.cx,
      startCy: win.cy,
      viewW: win.viewW,
      viewH: win.viewH,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId || frameSize.w <= 0 || frameSize.h <= 0) return;
    const dxPx = e.clientX - d.startX;
    const dyPx = e.clientY - d.startY;
    const nextCx = d.startCx - (dxPx / frameSize.w) * d.viewW;
    const nextCy = d.startCy - (dyPx / frameSize.h) * d.viewH;
    const clamped = computeCropWindow(
      photo.width,
      photo.height,
      { ...draft, cx: nextCx, cy: nextCy },
      safeAspect
    );
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            cx: clamped.cx,
            cy: clamped.cy,
            source: 'manual',
          }
        : prev
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
      setIsDragging(false);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = -e.deltaY * 0.0018;
    const nextZoom = Math.max(1, Math.min(3.5, draft.zoom + delta));
    const clamped = computeCropWindow(
      photo.width,
      photo.height,
      { ...draft, zoom: nextZoom },
      safeAspect
    );
    setDraft({
      ...draft,
      zoom: clamped.zoom,
      cx: clamped.cx,
      cy: clamped.cy,
      source: 'manual',
    });
  };

  const handleRotate = () => {
    const nextRotation = ((draft.rotation + 90) % 360) as 0 | 90 | 180 | 270;
    // Rotate current center point along with the image so framing stays intuitive
    const p = rotatePoint(draft.cx, draft.cy, 90);
    setDraft({
      ...draft,
      rotation: nextRotation,
      cx: p.x,
      cy: p.y,
      source: 'manual',
    });
  };

  const handleResetCenter = () => {
    setDraft({
      ...draft,
      cx: 0.5,
      cy: 0.5,
      zoom: 1,
      source: 'manual',
    });
  };

  const handleAutoFrame = async () => {
    setIsAutoFraming(true);
    try {
      const img = await loadImageFromBlob(photo.blob);
      const nextCrop = await analyzeAutoCrop(img, draft.rotation, safeAspect);
      setDraft(nextCrop);
      setShowFaces(true);
    } finally {
      setIsAutoFraming(false);
    }
  };

  const statusLabel =
    draft.source === 'face-native' || draft.source === 'face-ai'
      ? `Face centered (${draft.faceCount})`
      : draft.source === 'smart'
      ? 'Smart framed'
      : draft.source === 'manual'
      ? 'Manual crop'
      : 'Centered';

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={handleClose}
      className="w-full max-w-3xl"
    >
      <div className="bg-white rounded-3xl border border-[#e5e2da] shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#e5e2da] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 id={titleId} className="text-base sm:text-lg font-semibold text-[#18181b] truncate">
              Frame &amp; Crop Photo
            </h1>
            <div className="mt-0.5 flex items-center flex-wrap gap-2 text-xs text-[#4a4641]">
              <span>{slotLabel}</span>
              <span className="text-stone-300">·</span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${
                  draft.source === 'face-native' || draft.source === 'face-ai'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                    : draft.source === 'smart'
                    ? 'bg-amber-50 text-amber-800 border border-amber-200/70'
                    : 'bg-stone-100 text-[#4a4641]'
                }`}
              >
                {draft.source === 'face-native' || draft.source === 'face-ai' ? (
                  <ScanFace className="w-3 h-3" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                {statusLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close crop editor"
            className="w-10 h-10 rounded-full flex items-center justify-center text-[#4a4641] hover:bg-stone-100 hover:text-[#18181b] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive crop viewport */}
        <div className="bg-[#18181b]/95 p-4 sm:p-6 flex flex-col items-center justify-center overflow-hidden flex-1 min-h-[260px]">
          <div
            ref={frameRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            style={{
              aspectRatio: String(safeAspect),
              maxHeight: '50dvh',
              maxWidth: '100%',
              width: safeAspect >= 1 ? 'min(100%, 560px)' : 'auto',
              height: safeAspect < 1 ? 'min(48dvh, 460px)' : 'auto',
              touchAction: 'none',
            }}
            className={`relative overflow-hidden rounded-xl shadow-2xl ring-2 ring-white/80 select-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            {geom && (
              <img
                src={photo.url || photo.thumbUrl}
                alt={photo.fileName}
                draggable={false}
                style={{
                  position: 'absolute',
                  left: `${geom.left}px`,
                  top: `${geom.top}px`,
                  width: `${geom.width}px`,
                  height: `${geom.height}px`,
                  maxWidth: 'none',
                  maxHeight: 'none',
                  transform: geom.rotation ? `rotate(${geom.rotation}deg)` : undefined,
                  transformOrigin: 'center center',
                  pointerEvents: 'none',
                  userSelect: 'none',
                }}
              />
            )}

            {/* Subtle rule-of-thirds overlay */}
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
            </div>

            {/* Detected face boxes overlay */}
            {showFaces &&
              rotatedFaces.length > 0 &&
              frameSize.w > 0 &&
              frameSize.h > 0 &&
              rotatedFaces.map((f, idx) => {
                const leftPct = ((f.x - win.left) / win.viewW) * 100;
                const topPct = ((f.y - win.top) / win.viewH) * 100;
                const widthPct = (f.w / win.viewW) * 100;
                const heightPct = (f.h / win.viewH) * 100;
                void rotW;
                void rotH;
                return (
                  <div
                    key={idx}
                    style={{
                      position: 'absolute',
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      width: `${widthPct}%`,
                      height: `${heightPct}%`,
                    }}
                    className="pointer-events-none border-2 border-emerald-400/90 rounded-lg shadow-[0_0_0_1px_rgba(0,0,0,0.3)]"
                  />
                );
              })}
          </div>
          <p className="mt-3 text-[11px] text-white/65">
            Drag to reposition · Scroll or slide to zoom · Output matches this exact frame
          </p>
        </div>

        {/* Controls footer */}
        <div className="px-5 sm:px-6 py-4 bg-white border-t border-[#e5e2da] space-y-4">
          {/* Zoom slider + tools */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => {
                  const z = Math.max(1, Number((draft.zoom - 0.15).toFixed(2)));
                  const c = computeCropWindow(photo.width, photo.height, { ...draft, zoom: z }, safeAspect);
                  setDraft({ ...draft, zoom: c.zoom, cx: c.cx, cy: c.cy, source: 'manual' });
                }}
                className="w-9 h-9 rounded-lg border border-[#e5e2da] flex items-center justify-center text-[#4a4641] hover:bg-stone-50"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <input
                type="range"
                min={1}
                max={3.5}
                step={0.02}
                value={draft.zoom}
                aria-label="Zoom level"
                onChange={(e) => {
                  const z = Number(e.target.value);
                  const c = computeCropWindow(photo.width, photo.height, { ...draft, zoom: z }, safeAspect);
                  setDraft({ ...draft, zoom: c.zoom, cx: c.cx, cy: c.cy, source: 'manual' });
                }}
                className="flex-1 h-2"
              />
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => {
                  const z = Math.min(3.5, Number((draft.zoom + 0.15).toFixed(2)));
                  const c = computeCropWindow(photo.width, photo.height, { ...draft, zoom: z }, safeAspect);
                  setDraft({ ...draft, zoom: c.zoom, cx: c.cx, cy: c.cy, source: 'manual' });
                }}
                className="w-9 h-9 rounded-lg border border-[#e5e2da] flex items-center justify-center text-[#4a4641] hover:bg-stone-50"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <span className="text-xs font-medium tabular-nums text-[#4a4641] w-10 text-right">
                {Math.round(draft.zoom * 100)}%
              </span>
            </div>

            <div className="flex items-center flex-wrap gap-2">
              <button
                type="button"
                onClick={handleAutoFrame}
                disabled={isAutoFraming}
                className="min-h-9 px-3 rounded-lg border border-[#e5e2da] bg-white text-xs font-medium text-[#18181b] hover:bg-stone-50 inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <ScanFace className="w-3.5 h-3.5 text-emerald-700" />
                {isAutoFraming ? 'Detecting…' : 'Auto-frame faces'}
              </button>
              <button
                type="button"
                onClick={handleRotate}
                className="min-h-9 px-3 rounded-lg border border-[#e5e2da] bg-white text-xs font-medium text-[#18181b] hover:bg-stone-50 inline-flex items-center gap-1.5"
              >
                <RotateCw className="w-3.5 h-3.5" />
                Rotate
              </button>
              <button
                type="button"
                onClick={handleResetCenter}
                className="min-h-9 px-3 rounded-lg border border-[#e5e2da] bg-white text-xs font-medium text-[#4a4641] hover:text-[#18181b] hover:bg-stone-50 inline-flex items-center gap-1.5"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>

          {/* Save / Cancel row */}
          <div className="flex items-center justify-between gap-3 pt-1">
            {rotatedFaces.length > 0 ? (
              <label className="inline-flex items-center gap-2 text-xs text-[#4a4641] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showFaces}
                  onChange={(e) => setShowFaces(e.target.checked)}
                  className="rounded border-stone-300"
                />
                Show face guide
              </label>
            ) : (
              <span className="text-xs text-[#666058]">
                Tip: Rotate if portrait is sideways
              </span>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-10 px-4 rounded-xl border border-[#e5e2da] bg-white text-sm font-medium text-[#4a4641] hover:text-[#18181b] hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSave(photo.id, {
                    ...draft,
                    cx: win.cx,
                    cy: win.cy,
                    zoom: win.zoom,
                  });
                  handleClose();
                }}
                className="min-h-10 px-5 rounded-xl bg-[#18181b] text-white text-sm font-semibold hover:bg-zinc-800 transition-colors"
              >
                Save Crop
              </button>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
};
