import smartcrop from 'smartcrop';
import exifr from 'exifr';
import type { CropState } from '../types';
import { computeFaceFocalPoint, rotatePoint } from './cropMath';
import { extractPaletteFromDrawable } from './colorExtract';

interface NormalizedBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

// Type guard for the browser's experimental Shape Detection API
interface NativeFaceDetector {
  detect(source: HTMLCanvasElement | HTMLImageElement | ImageBitmap): Promise<
    Array<{ boundingBox: { x: number; y: number; width: number; height: number } }>
  >;
}

const MEDIAPIPE_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const MEDIAPIPE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

type MediaPipeDetector = {
  detect(image: HTMLCanvasElement): {
    detections: Array<{
      boundingBox?: { originX: number; originY: number; width: number; height: number };
    }>;
  };
};

let mediaPipePromise: Promise<MediaPipeDetector | null> | null = null;
let mediaPipeFailed = false;

async function getMediaPipeDetector(): Promise<MediaPipeDetector | null> {
  if (mediaPipeFailed) return null;
  if (mediaPipePromise) return mediaPipePromise;

  mediaPipePromise = (async () => {
    try {
      const [{ FilesetResolver, FaceDetector }] = await Promise.all([
        import('@mediapipe/tasks-vision'),
      ]);

      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
      const detector = await FaceDetector.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MEDIAPIPE_MODEL_URL,
        },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.45,
      });
      return detector as unknown as MediaPipeDetector;
    } catch {
      mediaPipeFailed = true;
      return null;
    }
  })();

  return mediaPipePromise;
}

async function detectFacesNative(canvas: HTMLCanvasElement): Promise<NormalizedBox[] | null> {
  const win = window as unknown as { FaceDetector?: new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => NativeFaceDetector };
  if (typeof win.FaceDetector !== 'function') return null;

  try {
    const detector = new win.FaceDetector({ fastMode: false, maxDetectedFaces: 12 });
    const results = await detector.detect(canvas);
    return results.map((r) => ({
      x: r.boundingBox.x / canvas.width,
      y: r.boundingBox.y / canvas.height,
      w: r.boundingBox.width / canvas.width,
      h: r.boundingBox.height / canvas.height,
    }));
  } catch {
    return null;
  }
}

async function detectFacesMediaPipe(canvas: HTMLCanvasElement): Promise<NormalizedBox[] | null> {
  try {
    const detector = await Promise.race([
      getMediaPipeDetector(),
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 5500)),
    ]);
    if (!detector) return null;
    const result = detector.detect(canvas);
    if (!result?.detections) return null;

    return result.detections
      .filter((d) => Boolean(d.boundingBox && d.boundingBox.width > 0 && d.boundingBox.height > 0))
      .map((d) => {
        const b = d.boundingBox!;
        return {
          x: Math.max(0, b.originX / canvas.width),
          y: Math.max(0, b.originY / canvas.height),
          w: Math.min(1, b.width / canvas.width),
          h: Math.min(1, b.height / canvas.height),
        };
      });
  } catch {
    return null;
  }
}

/**
 * Draws an image into a small working canvas (max side 640px) for fast face detection & smartcrop.
 */
function makeDetectionCanvas(
  img: HTMLImageElement,
  rotation: 0 | 90 | 180 | 270 = 0,
  maxSide = 640
): HTMLCanvasElement {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  const rotated = rotation === 90 || rotation === 270;
  const effW = rotated ? natH : natW;
  const effH = rotated ? natW : natH;
  const scale = Math.min(1, maxSide / Math.max(effW, effH));
  const w = Math.max(1, Math.round(effW * scale));
  const h = Math.max(1, Math.round(effH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.translate(w / 2, h / 2);
  if (rotation !== 0) {
    ctx.rotate((rotation * Math.PI) / 180);
  }
  const drawW = natW * scale;
  const drawH = natH * scale;
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  return canvas;
}

/**
 * Runs multi-tier auto-framing for an image:
 * 1. Native FaceDetector API (instant, local)
 * 2. MediaPipe BlazeFace neural face detector (on-device WASM)
 * 3. smartcrop.js saliency + skin tone + rule-of-thirds fallback
 * 4. Slightly upper-center fallback
 */
export async function analyzeAutoCrop(
  img: HTMLImageElement,
  rotation: 0 | 90 | 180 | 270 = 0,
  targetAspect = 1.4,
  knownFaces?: NormalizedBox[]
): Promise<CropState> {
  // Reuse already-detected unrotated face boxes when re-framing after rotation or layout change
  if (knownFaces && knownFaces.length > 0) {
    const rotatedFaces = knownFaces.map((f) => {
      const p1 = rotatePoint(f.x, f.y, rotation);
      const p2 = rotatePoint(f.x + f.w, f.y + f.h, rotation);
      return {
        x: Math.min(p1.x, p2.x),
        y: Math.min(p1.y, p2.y),
        w: Math.abs(p2.x - p1.x),
        h: Math.abs(p2.y - p1.y),
      };
    });
    const focal = computeFaceFocalPoint(rotatedFaces);
    return {
      cx: focal.cx,
      cy: focal.cy,
      zoom: 1,
      rotation,
      source: 'face-ai',
      faceCount: knownFaces.length,
      detectedFaces: knownFaces,
    };
  }

  const canvas = makeDetectionCanvas(img, rotation, 640);

  // Tier 1: Native browser FaceDetector
  const nativeFaces = await detectFacesNative(canvas);
  if (nativeFaces && nativeFaces.length > 0) {
    const unrotated =
      rotation === 0
        ? nativeFaces
        : nativeFaces.map((f) => unrotateBox(f, rotation));
    const focal = computeFaceFocalPoint(nativeFaces);
    return {
      cx: focal.cx,
      cy: focal.cy,
      zoom: 1,
      rotation,
      source: 'face-native',
      faceCount: nativeFaces.length,
      detectedFaces: unrotated,
    };
  }

  // Tier 2: MediaPipe on-device BlazeFace
  const mpFaces = await detectFacesMediaPipe(canvas);
  if (mpFaces && mpFaces.length > 0) {
    const unrotated =
      rotation === 0 ? mpFaces : mpFaces.map((f) => unrotateBox(f, rotation));
    const focal = computeFaceFocalPoint(mpFaces);
    return {
      cx: focal.cx,
      cy: focal.cy,
      zoom: 1,
      rotation,
      source: 'face-ai',
      faceCount: mpFaces.length,
      detectedFaces: unrotated,
    };
  }

  // Tier 3: smartcrop.js saliency + skin-tone heuristic
  try {
    const cropW = targetAspect >= 1 ? 300 : Math.round(300 * targetAspect);
    const cropH = targetAspect >= 1 ? Math.round(300 / targetAspect) : 300;
    const res = await smartcrop.crop(canvas, {
      width: Math.max(80, cropW),
      height: Math.max(80, cropH),
      minScale: 0.72,
      ruleOfThirds: true,
    });
    const tc = res.topCrop;
    const cx = (tc.x + tc.width / 2) / canvas.width;
    const cy = (tc.y + tc.height / 2) / canvas.height;
    return {
      cx: Math.max(0.05, Math.min(0.95, cx)),
      cy: Math.max(0.05, Math.min(0.95, cy)),
      zoom: 1,
      rotation,
      source: 'smart',
      faceCount: 0,
      detectedFaces: [],
    };
  } catch {
    return {
      cx: 0.5,
      cy: 0.44,
      zoom: 1,
      rotation,
      source: 'center',
      faceCount: 0,
      detectedFaces: [],
    };
  }
}

function unrotateBox(box: NormalizedBox, rotation: 0 | 90 | 180 | 270): NormalizedBox {
  const inverse = ((360 - rotation) % 360) as 0 | 90 | 180 | 270;
  const p1 = rotatePoint(box.x, box.y, inverse);
  const p2 = rotatePoint(box.x + box.w, box.y + box.h, inverse);
  return {
    x: Math.min(p1.x, p2.x),
    y: Math.min(p1.y, p2.y),
    w: Math.abs(p2.x - p1.x),
    h: Math.abs(p2.y - p1.y),
  };
}

export async function extractExifDate(
  file: File
): Promise<{ month?: number; year?: number }> {
  try {
    const data = await exifr.parse(file, {
      pick: ['DateTimeOriginal', 'CreateDate', 'ModifyDate'],
    });
    const raw = data?.DateTimeOriginal ?? data?.CreateDate ?? data?.ModifyDate;
    if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
      return { month: raw.getMonth(), year: raw.getFullYear() };
    }
  } catch {
    // Non-JPEG or stripped metadata — safely ignore
  }
  return {};
}

export function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode image file.'));
    };
    img.src = url;
  });
}

/**
 * Normalizes an uploaded photo into a crisp print-ready Blob (max 2200px long edge)
 * and a fast UI thumbnail Blob (max 560px long edge), baking in browser EXIF orientation.
 */
export async function processUploadedImage(file: File): Promise<{
  blob: Blob;
  thumbBlob: Blob;
  width: number;
  height: number;
  img: HTMLImageElement;
  exifMonth?: number;
  exifYear?: number;
  palette: [string, string, string];
}> {
  const exif = await extractExifDate(file);

  // Use createImageBitmap with imageOrientation: 'from-image' when available for reliable EXIF handling
  let width = 0;
  let height = 0;
  let sourceDrawable: CanvasImageSource;
  let cleanup: () => void = () => {};

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      width = bitmap.width;
      height = bitmap.height;
      sourceDrawable = bitmap;
      cleanup = () => bitmap.close();
    } catch {
      const img = await loadImageFromBlob(file);
      width = img.naturalWidth;
      height = img.naturalHeight;
      sourceDrawable = img;
    }
  } else {
    const img = await loadImageFromBlob(file);
    width = img.naturalWidth;
    height = img.naturalHeight;
    sourceDrawable = img;
  }

  // Print-ready copy capped at 2200px longest side to stay fast in browser memory & IndexedDB
  const MAX_MAIN = 2200;
  const mainScale = Math.min(1, MAX_MAIN / Math.max(width, height));
  const mainW = Math.max(1, Math.round(width * mainScale));
  const mainH = Math.max(1, Math.round(height * mainScale));

  const mainCanvas = document.createElement('canvas');
  mainCanvas.width = mainW;
  mainCanvas.height = mainH;
  const mainCtx = mainCanvas.getContext('2d');
  if (!mainCtx) {
    cleanup();
    throw new Error('Canvas unavailable.');
  }
  mainCtx.imageSmoothingEnabled = true;
  mainCtx.imageSmoothingQuality = 'high';
  mainCtx.drawImage(sourceDrawable, 0, 0, mainW, mainH);

  // Thumbnail copy for snappy collage editing UI
  const MAX_THUMB = 560;
  const thumbScale = Math.min(1, MAX_THUMB / Math.max(mainW, mainH));
  const thumbW = Math.max(1, Math.round(mainW * thumbScale));
  const thumbH = Math.max(1, Math.round(mainH * thumbScale));

  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = thumbW;
  thumbCanvas.height = thumbH;
  const thumbCtx = thumbCanvas.getContext('2d');
  if (thumbCtx) {
    thumbCtx.imageSmoothingEnabled = true;
    thumbCtx.imageSmoothingQuality = 'high';
    thumbCtx.drawImage(mainCanvas, 0, 0, thumbW, thumbH);
  }

  const palette = extractPaletteFromDrawable(thumbCtx ? thumbCanvas : mainCanvas);

  cleanup();

  const [blob, thumbBlob] = await Promise.all([
    canvasToBlob(mainCanvas, 'image/jpeg', 0.9),
    canvasToBlob(thumbCanvas, 'image/jpeg', 0.8),
  ]);

  const img = await loadImageFromBlob(blob);

  return {
    blob,
    thumbBlob,
    width: mainW,
    height: mainH,
    img,
    exifMonth: exif.month,
    exifYear: exif.year,
    palette,
  };
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to encode image.'));
      },
      type,
      quality
    );
  });
}
