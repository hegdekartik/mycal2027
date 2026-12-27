import type { PaperTheme, PhotoItem } from '../types';

export type PaletteTriplet = [string, string, string];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [184, 77, 39];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = l * 255;
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [hue2rgb(h + 1 / 3) * 255, hue2rgb(h) * 255, hue2rgb(h - 1 / 3) * 255];
}

/**
 * Refines an extracted color so soft color splashes and brush strokes always look
 * harmonious and editorial (never muddy gray, never neon).
 */
function refineTone(r: number, g: number, b: number, targetMinSat = 0.22, targetMaxSat = 0.62, minL = 0.34, maxL = 0.68): string {
  const [h, s, l] = rgbToHsl(r, g, b);
  const sat = s < 0.06 ? s : clamp(s, targetMinSat, targetMaxSat);
  const lig = clamp(l, minL, maxL);
  const [rr, gg, bb] = hslToRgb(h, sat, lig);
  return rgbToHex(rr, gg, bb);
}

/**
 * Extracts a 3-color atmospheric palette from an image/canvas (similar to Instagram Stories'
 * photo-adaptive background gradients):
 *   [0] Primary / top ambient average
 *   [1] Secondary / lower ambient average
 *   [2] Vibrant accent pigment for brush strokes & highlights
 */
export function extractPaletteFromDrawable(
  source: CanvasImageSource,
  _width?: number,
  _height?: number
): PaletteTriplet {
  const SIZE = 32;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return ['#B84D27', '#D6B89C', '#6B8299'];

  try {
    ctx.drawImage(source, 0, 0, SIZE, SIZE);
    const { data } = ctx.getImageData(0, 0, SIZE, SIZE);

    let topR = 0, topG = 0, topB = 0, topW = 0;
    let botR = 0, botG = 0, botB = 0, botW = 0;
    let vibR = 0, vibG = 0, vibB = 0, vibW = 0;
    let allR = 0, allG = 0, allB = 0, allW = 0;

    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const i = (y * SIZE + x) * 4;
        const a = data[i + 3];
        if (a < 180) continue;

        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const [, s, l] = rgbToHsl(r, g, b);

        // Down-weight pure white / pure black pixels so they don't wash out the tone
        const lumWeight = l > 0.08 && l < 0.94 ? 1 : 0.15;
        const w = lumWeight * (0.4 + s * 1.2);

        allR += r * lumWeight;
        allG += g * lumWeight;
        allB += b * lumWeight;
        allW += lumWeight;

        if (y < SIZE * 0.5) {
          topR += r * w;
          topG += g * w;
          topB += b * w;
          topW += w;
        } else {
          botR += r * w;
          botG += g * w;
          botB += b * w;
          botW += w;
        }

        // Strongly prefer rich mid-luminance saturated pixels for accent
        if (s > 0.16 && l > 0.18 && l < 0.82) {
          const vw = s * s * (1 - Math.abs(l - 0.5));
          vibR += r * vw;
          vibG += g * vw;
          vibB += b * vw;
          vibW += vw;
        }
      }
    }

    if (allW === 0) return ['#B84D27', '#D6B89C', '#6B8299'];

    const avgR = allR / allW;
    const avgG = allG / allW;
    const avgB = allB / allW;

    const pR = topW > 0 ? topR / topW : avgR;
    const pG = topW > 0 ? topG / topW : avgG;
    const pB = topW > 0 ? topB / topW : avgB;

    const sR = botW > 0 ? botR / botW : avgR;
    const sG = botW > 0 ? botG / botW : avgG;
    const sB = botW > 0 ? botB / botW : avgB;

    const aR = vibW > 0.01 ? vibR / vibW : avgR;
    const aG = vibW > 0.01 ? vibG / vibW : avgG;
    const aB = vibW > 0.01 ? vibB / vibW : avgB;

    const primary = refineTone(pR, pG, pB, 0.2, 0.55, 0.42, 0.72);
    const secondary = refineTone(sR, sG, sB, 0.2, 0.52, 0.38, 0.68);
    const accent = refineTone(aR, aG, aB, 0.32, 0.65, 0.34, 0.56);

    return [primary, secondary, accent];
  } catch {
    return ['#B84D27', '#D6B89C', '#6B8299'];
  }
}

const paletteCache = new Map<string, PaletteTriplet>();

/**
 * Extracts and caches a photo's palette from its Blob/URL asynchronously
 * (used lazily for photos stored before palette extraction existed).
 */
export async function extractPaletteFromPhoto(photo: PhotoItem): Promise<PaletteTriplet> {
  if (photo.palette && photo.palette.length === 3) return photo.palette;
  const cached = paletteCache.get(photo.id);
  if (cached) return cached;

  const src = photo.thumbBlob ?? photo.blob;
  const url = URL.createObjectURL(src);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = url;
    });
    const palette = extractPaletteFromDrawable(img);
    paletteCache.set(photo.id, palette);
    return palette;
  } catch {
    return ['#B84D27', '#D6B89C', '#6B8299'];
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Harmonizes a month's 3-color wash triplet from its photos (or falls back to the paper theme).
 */
export function getMonthPalette(photos: PhotoItem[], theme: PaperTheme): PaletteTriplet {
  if (photos.length === 0) {
    return [theme.accent, theme.rule, theme.subtle];
  }
  const withPal = photos.filter((p) => p.palette && p.palette.length === 3);
  if (withPal.length === 1) {
    return withPal[0].palette!;
  }
  if (withPal.length >= 2) {
    // Combine dominant hues across up to 3 photos in a collage for a true collage average
    const p1 = withPal[0].palette!;
    const p2 = withPal[1].palette!;
    const p3 = withPal[2]?.palette ?? p1;
    return [p1[0], p2[1], p3[2]];
  }
  return [theme.accent, theme.subtle, theme.muted];
}

/**
 * Computes a single gentle average color string from a palette triplet.
 */
export function getAverageColor(palette: PaletteTriplet): string {
  const [r1, g1, b1] = hexToRgb(palette[0]);
  const [r2, g2, b2] = hexToRgb(palette[1]);
  const [r3, g3, b3] = hexToRgb(palette[2]);
  return rgbToHex((r1 + r2 + r3) / 3, (g1 + g2 + g3) / 3, (b1 + b2 + b3) / 3);
}
