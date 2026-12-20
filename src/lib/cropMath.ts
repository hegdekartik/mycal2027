import type { CropState } from '../types';

export interface RotatedDims {
  width: number;
  height: number;
}

export function getRotatedDims(
  width: number,
  height: number,
  rotation: 0 | 90 | 180 | 270
): RotatedDims {
  if (rotation === 90 || rotation === 270) {
    return { width: height, height: width };
  }
  return { width, height };
}

/**
 * Transforms a normalized point (x, y) in unrotated image coordinates [0..1]
 * into clockwise-rotated image coordinates [0..1].
 */
export function rotatePoint(
  x: number,
  y: number,
  rotation: 0 | 90 | 180 | 270
): { x: number; y: number } {
  switch (rotation) {
    case 90:
      return { x: 1 - y, y: x };
    case 180:
      return { x: 1 - x, y: 1 - y };
    case 270:
      return { x: y, y: 1 - x };
    default:
      return { x, y };
  }
}

export interface CropWindow {
  /** Width of visible crop window in normalized rotated-image coords [0..1] */
  viewW: number;
  /** Height of visible crop window in normalized rotated-image coords [0..1] */
  viewH: number;
  /** Clamped top-left X in normalized rotated-image coords [0..1 - viewW] */
  left: number;
  /** Clamped top-left Y in normalized rotated-image coords [0..1 - viewH] */
  top: number;
  /** Clamped center X */
  cx: number;
  /** Clamped center Y */
  cy: number;
  /** Zoom clamped >= 1 */
  zoom: number;
}

/**
 * Computes the exact normalized crop rectangle inside the rotated image for a target slot aspect ratio.
 * Guarantees the photo always fully covers the slot with zero letterbox gaps.
 */
export function computeCropWindow(
  naturalW: number,
  naturalH: number,
  crop: CropState,
  targetAspect: number
): CropWindow {
  const { width: rotW, height: rotH } = getRotatedDims(naturalW, naturalH, crop.rotation);
  const imgAspect = Math.max(0.01, rotW / Math.max(1, rotH));
  const safeTarget = Math.max(0.01, targetAspect);
  const zoom = Math.max(1, Math.min(4, Number.isFinite(crop.zoom) ? crop.zoom : 1));

  // Base cover window (at zoom = 1)
  let baseW = 1;
  let baseH = 1;
  if (imgAspect > safeTarget) {
    baseW = safeTarget / imgAspect;
    baseH = 1;
  } else {
    baseW = 1;
    baseH = imgAspect / safeTarget;
  }

  const viewW = Math.min(1, baseW / zoom);
  const viewH = Math.min(1, baseH / zoom);

  const halfW = viewW / 2;
  const halfH = viewH / 2;

  const cx = Math.min(1 - halfW, Math.max(halfW, Number.isFinite(crop.cx) ? crop.cx : 0.5));
  const cy = Math.min(1 - halfH, Math.max(halfH, Number.isFinite(crop.cy) ? crop.cy : 0.5));

  return {
    viewW,
    viewH,
    left: cx - halfW,
    top: cy - halfH,
    cx,
    cy,
    zoom,
  };
}

/**
 * Computes CSS transform style to display an unrotated <img> inside an overflow-hidden slot
 * matching `computeCropWindow` pixel-for-pixel across rotation, pan, and zoom.
 */
export function getImageDrawTransform(
  naturalW: number,
  naturalH: number,
  crop: CropState,
  slotW: number,
  slotH: number
): {
  left: number;
  top: number;
  width: number;
  height: number;
  rotation: number;
} {
  const targetAspect = slotW / Math.max(1, slotH);
  const win = computeCropWindow(naturalW, naturalH, crop, targetAspect);
  const { width: rotW, height: rotH } = getRotatedDims(naturalW, naturalH, crop.rotation);

  // Dimensions of the rotated image scaled to fill the crop window
  const drawRotW = slotW / win.viewW;
  const drawRotH = slotH / win.viewH;

  // Offset of the rotated image's top-left relative to the slot's top-left
  const rotLeft = -win.left * drawRotW;
  const rotTop = -win.top * drawRotH;

  // The center of the rotated image inside the slot
  const centerX = rotLeft + drawRotW / 2;
  const centerY = rotTop + drawRotH / 2;

  // Unrotated element dimensions placed around that exact center
  const scale = drawRotW / Math.max(1, rotW);
  const elW = naturalW * scale;
  const elH = naturalH * scale;
  void rotH;

  return {
    left: centerX - elW / 2,
    top: centerY - elH / 2,
    width: elW,
    height: elH,
    rotation: crop.rotation,
  };
}

/**
 * Draws a photo into a destination rectangle on a 2D Canvas context using the exact same
 * crop, zoom, pan, and rotation math as the live UI preview.
 */
export function drawCroppedImageToCanvas(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | ImageBitmap,
  naturalW: number,
  naturalH: number,
  crop: CropState,
  destX: number,
  destY: number,
  destW: number,
  destH: number,
  borderRadius = 0
): void {
  const geom = getImageDrawTransform(naturalW, naturalH, crop, destW, destH);

  ctx.save();
  if (borderRadius > 0) {
    roundedRectPath(ctx, destX, destY, destW, destH, borderRadius);
    ctx.clip();
  } else {
    ctx.beginPath();
    ctx.rect(destX, destY, destW, destH);
    ctx.clip();
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const cx = destX + geom.left + geom.width / 2;
  const cy = destY + geom.top + geom.height / 2;

  ctx.translate(cx, cy);
  if (geom.rotation !== 0) {
    ctx.rotate((geom.rotation * Math.PI) / 180);
  }
  ctx.drawImage(img, -geom.width / 2, -geom.height / 2, geom.width, geom.height);
  ctx.restore();
}

export function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Computes a face-safe normalized focal point from normalized face boxes [0..1].
 * Includes generous headroom so foreheads and hair aren't clipped off.
 */
export function computeFaceFocalPoint(
  faces: Array<{ x: number; y: number; w: number; h: number }>
): { cx: number; cy: number; zoom: number } {
  if (faces.length === 0) {
    return { cx: 0.5, cy: 0.42, zoom: 1 };
  }

  // Union box across all detected faces (with slight padding for headroom and shoulders)
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;

  for (const f of faces) {
    const headroom = f.h * 0.42;
    const chinRoom = f.h * 0.25;
    const sidePad = f.w * 0.2;
    minX = Math.min(minX, Math.max(0, f.x - sidePad));
    maxX = Math.max(maxX, Math.min(1, f.x + f.w + sidePad));
    minY = Math.min(minY, Math.max(0, f.y - headroom));
    maxY = Math.max(maxY, Math.min(1, f.y + f.h + chinRoom));
  }

  // Keep slightly higher center bias so faces sit near upper third in portraits
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return {
    cx: Math.max(0.05, Math.min(0.95, cx)),
    cy: Math.max(0.05, Math.min(0.95, cy)),
    zoom: 1,
  };
}
