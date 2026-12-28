import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  RotateCcw,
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

function cropsDiffer(a: CropState, b: CropState): boolean {
  return (
    Math.abs(a.cx - b.cx) > 0.002 ||
    Math.abs(a.cy - b.cy) > 0.002 ||
    Math.abs(a.zoom - b.zoom) > 0.005 ||
    a.rotation !== b.rotation ||
    (a.fit ?? 'cover') !== (b.fit ?? 'cover') ||
    Math.abs((a.pad ?? 0) - (b.pad ?? 0)) > 0.002
  );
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

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startCx: number;
    startCy: number;
    viewW: number;
    viewH: number;
  } | null>(null);
  const pinchRef = useRef<{
    startDist: number;
    startZoom: number;
  } | null>(null);

  const safeAspect = Math.max(0.35, Math.min(3.5, slotAspect));

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (photo) {
      setDraft({ ...photo.crop });
      setShowFaces(true);
      pointersRef.current.clear();
      dragRef.current = null;
      pinchRef.current = null;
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

  const hasDraft = Boolean(draft);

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
  }, [photo, hasDraft, draft?.rotation]);

  // Native non-passive wheel listener so zooming never scrolls the page/modal
  useEffect(() => {
    const el = frameRef.current;
    if (!el || !photo) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = -e.deltaY * 0.0018;
      setDraft((prev) => {
        if (!prev) return prev;
        const nextZoom = Math.max(1, Math.min(3.5, prev.zoom + delta));
        const clamped = computeCropWindow(
          photo.width,
          photo.height,
          { ...prev, zoom: nextZoom },
          safeAspect
        );
        return {
          ...prev,
          zoom: clamped.zoom,
          cx: clamped.cx,
          cy: clamped.cy,
          source: 'manual',
        };
      });
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [photo, hasDraft, safeAspect]);

  const handleClose = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    setDraft(null);
    onClose();
  }, [onClose]);

  const handleSave = useCallback(() => {
    if (!photo || !draft) return;
    const win = computeCropWindow(photo.width, photo.height, draft, safeAspect);
    onSave(photo.id, {
      ...draft,
      cx: win.cx,
      cy: win.cy,
      zoom: win.zoom,
    });
    handleClose();
  }, [photo, draft, safeAspect, onSave, handleClose]);

  const handleRotate = useCallback(() => {
    setDraft((prev) => {
      if (!prev) return prev;
      const nextRotation = ((prev.rotation + 90) % 360) as 0 | 90 | 180 | 270;
      const p = rotatePoint(prev.cx, prev.cy, 90);
      return {
        ...prev,
        rotation: nextRotation,
        cx: p.x,
        cy: p.y,
        source: 'manual',
      };
    });
  }, []);

  const handleResetCenter = useCallback(() => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            cx: 0.5,
            cy: 0.5,
            zoom: 1,
            source: 'manual',
          }
        : prev
    );
  }, []);

  const applyZoomDelta = useCallback(
    (delta: number) => {
      if (!photo) return;
      setDraft((prev) => {
        if (!prev) return prev;
        const z = Math.max(1, Math.min(3.5, Number((prev.zoom + delta).toFixed(2))));
        const c = computeCropWindow(photo.width, photo.height, { ...prev, zoom: z }, safeAspect);
        return { ...prev, zoom: c.zoom, cx: c.cx, cy: c.cy, source: 'manual' };
      });
    },
    [photo, safeAspect]
  );

  // Keyboard shortcuts for fine framing control
  useEffect(() => {
    if (!photo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const step = e.shiftKey ? 0.05 : 0.015;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        setDraft((prev) => {
          if (!prev) return prev;
          const dx = e.key === 'ArrowLeft' ? step : e.key === 'ArrowRight' ? -step : 0;
          const dy = e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0;
          const c = computeCropWindow(
            photo.width,
            photo.height,
            { ...prev, cx: prev.cx + dx, cy: prev.cy + dy },
            safeAspect
          );
          return { ...prev, cx: c.cx, cy: c.cy, source: 'manual' };
        });
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        applyZoomDelta(0.15);
      } else if (e.key === '-') {
        e.preventDefault();
        applyZoomDelta(-0.15);
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleRotate();
      } else if (e.key === '0') {
        e.preventDefault();
        handleResetCenter();
      } else if (e.key === 'Enter' && target?.tagName !== 'BUTTON') {
        e.preventDefault();
        handleSave();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photo, safeAspect, applyZoomDelta, handleRotate, handleResetCenter, handleSave]);

  if (!photo || !draft) {
    return (
      <dialog ref={dialogRef} {...({ closedby: 'any' } as Record<string, string>)} aria-label="Crop photo" />
    );
  }

  const isContain = draft.fit === 'contain';
  const padValue = draft.pad ?? 0;
  const win = computeCropWindow(photo.width, photo.height, draft, safeAspect);
  const geom =
    frameSize.w > 0 && frameSize.h > 0
      ? getImageDrawTransform(photo.width, photo.height, draft, frameSize.w, frameSize.h)
      : null;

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

  const isDirty = cropsDiffer(draft, photo.crop);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (frameSize.w <= 0 || frameSize.h <= 0) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      pinchRef.current = { startDist: Math.max(10, dist), startZoom: draft.zoom };
      dragRef.current = null;
      setIsDragging(false);
    } else if (pointersRef.current.size === 1) {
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
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Pinch-to-zoom with two pointers
    if (pointersRef.current.size === 2 && pinchRef.current) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const scale = dist / pinchRef.current.startDist;
      const nextZoom = Math.max(1, Math.min(3.5, pinchRef.current.startZoom * scale));
      setDraft((prev) => {
        if (!prev) return prev;
        const c = computeCropWindow(
          photo.width,
          photo.height,
          { ...prev, zoom: nextZoom },
          safeAspect
        );
        return { ...prev, zoom: c.zoom, cx: c.cx, cy: c.cy, source: 'manual' };
      });
      return;
    }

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
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
      setIsDragging(false);
    }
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

  const statusLabel = isContain
    ? 'Whole photo (Fit)'
    : draft.source === 'face-native' || draft.source === 'face-ai'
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
      className="w-[calc(100vw-1rem)] sm:w-[calc(100vw-2rem)] max-w-3xl"
    >
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#e4e0d6] shadow-2xl overflow-hidden flex flex-col max-h-[94dvh] sm:max-h-[92dvh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-[#e4e0d6] flex items-center justify-between gap-2.5 sm:gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 id={titleId} className="text-base sm:text-lg font-semibold text-[#18181b] truncate">
                Frame &amp; Crop Photo
              </h2>
              {isDirty && (
                <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 text-[10px] font-semibold shrink-0">
                  Unsaved
                </span>
              )}
            </div>
            <div className="mt-0.5 flex items-center flex-wrap gap-2 text-xs text-[#524d47]">
              <span>{slotLabel}</span>
              <span className="text-stone-300">·</span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${
                  draft.source === 'face-native' || draft.source === 'face-ai'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                    : draft.source === 'smart'
                    ? 'bg-amber-50 text-amber-800 border border-amber-200/70'
                    : 'bg-stone-100 text-[#524d47]'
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
            className="w-10 h-10 rounded-full flex items-center justify-center text-[#524d47] hover:bg-stone-100 hover:text-[#18181b] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive crop viewport */}
        <div className="bg-[#18181b]/95 px-3 sm:px-6 py-3 sm:py-6 flex flex-col items-center justify-center overflow-hidden flex-1 min-h-[180px] sm:min-h-[260px]">
          <div
            ref={frameRef}
            tabIndex={0}
            role="application"
            aria-label="Interactive photo crop frame. Drag or use arrow keys to reposition, scroll or press plus and minus to zoom."
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              aspectRatio: String(safeAspect),
              width: `min(100%, 560px, calc(var(--crop-max-h) * ${safeAspect}))`,
              touchAction: 'none',
            }}
            className={`[--crop-max-h:min(36dvh,340px)] sm:[--crop-max-h:min(48dvh,460px)] relative overflow-hidden rounded-xl shadow-2xl ring-2 ring-white/85 select-none focus-visible:ring-[#2563eb] focus-visible:outline-none ${
              isContain ? 'bg-[#f4f3ef]' : ''
            } ${
              isDragging ? 'cursor-grabbing' : isContain && draft.zoom <= 1.001 ? 'cursor-default' : 'cursor-grab'
            }`}
          >
            {geom && isContain && (
              <div
                style={{
                  position: 'absolute',
                  left: `${geom.boxX}px`,
                  top: `${geom.boxY}px`,
                  width: `${geom.boxW}px`,
                  height: `${geom.boxH}px`,
                  overflow: 'hidden',
                  borderRadius: '6px',
                  boxShadow: padValue > 0 ? '0 8px 24px rgba(0,0,0,0.12)' : undefined,
                }}
              >
                <img
                  src={photo.url || photo.thumbUrl}
                  alt={photo.fileName}
                  draggable={false}
                  style={{
                    position: 'absolute',
                    left: `${geom.left - geom.boxX}px`,
                    top: `${geom.top - geom.boxY}px`,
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
              </div>
            )}
            {geom && !isContain && (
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

            {/* Subtle rule-of-thirds overlay (Fill mode only) */}
            {!isContain && (
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute inset-y-0 left-1/3 w-px bg-white/28" />
                <div className="absolute inset-y-0 left-2/3 w-px bg-white/28" />
                <div className="absolute inset-x-0 top-1/3 h-px bg-white/28" />
                <div className="absolute inset-x-0 top-2/3 h-px bg-white/28" />
              </div>
            )}

            {/* Detected face boxes overlay (Fill mode only) */}
            {!isContain &&
              showFaces &&
              rotatedFaces.length > 0 &&
              frameSize.w > 0 &&
              frameSize.h > 0 &&
              rotatedFaces.map((f, idx) => {
                const leftPct = ((f.x - win.left) / win.viewW) * 100;
                const topPct = ((f.y - win.top) / win.viewH) * 100;
                const widthPct = (f.w / win.viewW) * 100;
                const heightPct = (f.h / win.viewH) * 100;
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
          <p className="mt-2.5 sm:mt-3 text-[11px] text-white/70 text-center">
            {isContain ? (
              <>
                <span className="sm:hidden">Whole photo visible · Adjust Padding for a gallery mat</span>
                <span className="hidden sm:inline">Whole photo visible · Adjust Padding for a clean gallery mat around your picture</span>
              </>
            ) : (
              <>
                <span className="sm:hidden">Drag to pan · Pinch to zoom</span>
                <span className="hidden sm:inline">Drag to pan · Pinch or scroll to zoom · Arrows / R / 0 shortcuts · Output matches this frame</span>
              </>
            )}
          </p>
        </div>

        {/* Controls footer */}
        <div className="px-4 sm:px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:py-4 bg-white border-t border-[#e4e0d6] space-y-2.5 sm:space-y-3.5 shrink-0 overflow-y-auto overscroll-contain max-h-[55dvh] sm:max-h-none sm:overflow-visible">
          {/* Fill vs Fit mode toggle + Mat padding slider */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
            <div
              role="group"
              aria-label="Photo framing mode"
              className="grid grid-cols-2 sm:inline-flex items-center p-1 rounded-xl bg-stone-100 border border-[#e4e0d6] text-xs shrink-0 w-full sm:w-auto sm:self-start"
            >
              <button
                type="button"
                aria-pressed={!isContain}
                onClick={() =>
                  setDraft({
                    ...draft,
                    fit: 'cover',
                    pad: 0,
                    source: 'manual',
                  })
                }
                className={`min-h-10 sm:min-h-8 px-3 rounded-lg font-medium inline-flex items-center justify-center gap-1.5 transition-all ${
                  !isContain
                    ? 'bg-[#18181b] text-white shadow-2xs'
                    : 'text-[#524d47] hover:text-[#18181b]'
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                Fill frame
              </button>
              <button
                type="button"
                aria-pressed={isContain}
                onClick={() =>
                  setDraft({
                    ...draft,
                    fit: 'contain',
                    zoom: 1,
                    cx: 0.5,
                    cy: 0.5,
                    pad: draft.fit === 'contain' ? draft.pad ?? 0.06 : 0.06,
                    source: 'manual',
                  })
                }
                className={`min-h-10 sm:min-h-8 px-3 rounded-lg font-medium inline-flex items-center justify-center gap-1.5 transition-all ${
                  isContain
                    ? 'bg-[#18181b] text-white shadow-2xs'
                    : 'text-[#524d47] hover:text-[#18181b]'
                }`}
              >
                <Minimize2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                Fit whole photo
              </button>
            </div>

            {isContain && (
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <label htmlFor="mat-padding-slider" className="text-xs font-medium text-[#524d47] shrink-0">
                  Padding
                </label>
                <input
                  id="mat-padding-slider"
                  type="range"
                  min={0}
                  max={0.2}
                  step={0.01}
                  value={padValue}
                  aria-label="Mat padding around photo"
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      pad: Number(e.target.value),
                      source: 'manual',
                    })
                  }
                  className="flex-1 h-8 sm:h-5 min-w-0 appearance-none bg-transparent cursor-pointer touch-none [&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-stone-200 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-6 sm:[&::-webkit-slider-thumb]:h-4 sm:[&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:-mt-[9px] sm:[&::-webkit-slider-thumb]:-mt-[5px] [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#18181b] [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-sm [&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-stone-200 [&::-moz-range-thumb]:h-6 [&::-moz-range-thumb]:w-6 sm:[&::-moz-range-thumb]:h-4 sm:[&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-[#18181b] [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:shadow-sm"
                />
                <span className="text-xs font-medium tabular-nums text-[#524d47] w-9 text-right shrink-0">
                  {Math.round(padValue * 100)}%
                </span>
              </div>
            )}
          </div>

          {/* Zoom slider + tools */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => applyZoomDelta(-0.15)}
                className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-[#e4e0d6] flex items-center justify-center text-[#524d47] hover:bg-stone-50 shrink-0"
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
                className="flex-1 h-8 sm:h-5 min-w-0 appearance-none bg-transparent cursor-pointer touch-none [&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-stone-200 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-6 sm:[&::-webkit-slider-thumb]:h-4 sm:[&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:-mt-[9px] sm:[&::-webkit-slider-thumb]:-mt-[5px] [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#18181b] [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-sm [&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-stone-200 [&::-moz-range-thumb]:h-6 [&::-moz-range-thumb]:w-6 sm:[&::-moz-range-thumb]:h-4 sm:[&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-[#18181b] [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:shadow-sm"
              />
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => applyZoomDelta(0.15)}
                className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-[#e4e0d6] flex items-center justify-center text-[#524d47] hover:bg-stone-50 shrink-0"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <span className="text-xs font-medium tabular-nums text-[#524d47] w-11 text-right shrink-0">
                {Math.round(draft.zoom * 100)}%
              </span>
            </div>

            <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={handleAutoFrame}
                disabled={isAutoFraming}
                className="min-h-10 sm:min-h-9 px-2.5 sm:px-3 rounded-lg border border-[#e4e0d6] bg-white text-xs font-medium text-[#18181b] hover:bg-stone-50 inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <ScanFace className="w-3.5 h-3.5 text-emerald-700" />
                {isAutoFraming ? 'Detecting…' : 'Auto-frame'}
              </button>
              <button
                type="button"
                onClick={handleRotate}
                className="min-h-10 sm:min-h-9 px-2.5 sm:px-3 rounded-lg border border-[#e4e0d6] bg-white text-xs font-medium text-[#18181b] hover:bg-stone-50 inline-flex items-center gap-1.5"
              >
                <RotateCw className="w-3.5 h-3.5" />
                Rotate
              </button>
              <button
                type="button"
                onClick={handleResetCenter}
                className="min-h-10 sm:min-h-9 px-2.5 sm:px-3 rounded-lg border border-[#e4e0d6] bg-white text-xs font-medium text-[#524d47] hover:text-[#18181b] hover:bg-stone-50 inline-flex items-center gap-1.5"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Center
              </button>
              {isDirty && (
                <button
                  type="button"
                  onClick={() => setDraft({ ...photo.crop })}
                  className="min-h-10 sm:min-h-9 px-2.5 sm:px-3 rounded-lg border border-[#e4e0d6] bg-stone-50 text-xs font-medium text-[#524d47] hover:text-[#18181b] hover:bg-stone-100 inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Revert
                </button>
              )}
            </div>
          </div>

          {/* Save / Cancel row */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 pt-1">
            {rotatedFaces.length > 0 ? (
              <button
                type="button"
                role="switch"
                aria-checked={showFaces}
                onClick={() => setShowFaces((v) => !v)}
                className="min-h-9 sm:min-h-0 inline-flex items-center gap-2 text-xs text-[#524d47] hover:text-[#18181b] self-start sm:self-auto"
              >
                <span
                  className={`relative w-8 h-5 rounded-full transition-colors shrink-0 ${
                    showFaces ? 'bg-emerald-600' : 'bg-stone-300'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                      showFaces ? 'translate-x-3' : 'translate-x-0'
                    }`}
                  />
                </span>
                Face guide
              </button>
            ) : (
              <span className="hidden sm:inline text-xs text-[#666058]">
                Tip: Rotate if portrait is sideways
              </span>
            )}

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 sm:flex-none min-h-11 sm:min-h-10 px-4 rounded-xl border border-[#e4e0d6] bg-white text-sm font-medium text-[#524d47] hover:text-[#18181b] hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="flex-[1.35] sm:flex-none min-h-11 sm:min-h-10 px-5 rounded-xl bg-[#18181b] text-white text-sm font-semibold hover:bg-zinc-800 active:scale-[0.98] transition-all"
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
