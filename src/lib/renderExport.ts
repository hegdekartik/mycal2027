import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import type { CalendarSettings, MonthData, PhotoItem } from '../types';
import {
  getCollageContainerRect,
  getLandscapeCalendarRect,
  getMonthGrid,
  MONTH_SHORT,
  PAGE_FORMATS,
  PAPER_THEMES,
  YEAR,
} from './calendar2027';
import { computePixelSlots, resolveLayout } from './collageLayouts';
import { drawCroppedImageToCanvas, roundedRectPath } from './cropMath';
import { loadImageFromBlob } from './smartCrop';
import { getMonthPalette, hexToRgba } from './colorExtract';
import type { BackdropStyle } from '../types';

async function ensureFontsLoaded(): Promise<void> {
  if ('fonts' in document) {
    try {
      await Promise.all([
        document.fonts.load('700 64px "Fraunces"'),
        document.fonts.load('600 48px "Fraunces"'),
        document.fonts.load('400 48px "Fraunces"'),
        document.fonts.load('italic 400 32px "Fraunces"'),
        document.fonts.load('400 32px "DM Sans"'),
        document.fonts.load('500 32px "DM Sans"'),
        document.fonts.load('600 32px "DM Sans"'),
      ]);
      await document.fonts.ready;
    } catch {
      // Fallback fonts will still render cleanly
    }
  }
}

function drawBackdropArtwork(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: BackdropStyle,
  palette: [string, string, string],
  isDarkTheme: boolean,
  isCover = false
): void {
  if (style === 'none') return;
  const [primary, secondary, accent] = palette;

  ctx.save();
  if (style === 'splash') {
    const drawBlob = (cx: number, cy: number, rx: number, ry: number, color: string, alpha: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      grad.addColorStop(0, hexToRgba(color, alpha));
      grad.addColorStop(0.72, hexToRgba(color, alpha * 0.25));
      grad.addColorStop(1, hexToRgba(color, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawBlob(w * 0.14, h * (isCover ? 0.1 : 0.08), w * 0.78, h * 0.48, primary, isDarkTheme ? 0.34 : 0.28);
    drawBlob(w * 0.88, h * (isCover ? 0.22 : 0.46), w * 0.72, h * 0.46, secondary, isDarkTheme ? 0.28 : 0.24);
    drawBlob(w * 0.22, h * (isCover ? 0.86 : 0.82), w * 0.68, h * 0.42, accent, isDarkTheme ? 0.22 : 0.18);
    ctx.restore();
    return;
  }

  // Artisanal painterly brush strokes matching CalendarPagePreview SVG
  const sx = w / 1000;
  const sy = h / 1000;

  ctx.fillStyle = hexToRgba(primary, isDarkTheme ? 0.26 : 0.2);
  ctx.beginPath();
  ctx.moveTo(-60 * sx, 110 * sy);
  ctx.bezierCurveTo(180 * sx, 40 * sy, 420 * sx, 190 * sy, 740 * sx, 85 * sy);
  ctx.bezierCurveTo(860 * sx, 45 * sy, 960 * sx, 70 * sy, 1060 * sx, 30 * sy);
  ctx.lineTo(1060 * sx, 210 * sy);
  ctx.bezierCurveTo(890 * sx, 250 * sy, 740 * sx, 190 * sy, 520 * sx, 260 * sy);
  ctx.bezierCurveTo(290 * sx, 330 * sy, 110 * sx, 210 * sy, -60 * sx, 265 * sy);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = hexToRgba(secondary, isDarkTheme ? 0.2 : 0.16);
  ctx.beginPath();
  if (isCover) {
    ctx.moveTo(-50 * sx, 280 * sy);
    ctx.bezierCurveTo(170 * sx, 235 * sy, 360 * sx, 330 * sy, 630 * sx, 255 * sy);
    ctx.bezierCurveTo(810 * sx, 205 * sy, 930 * sx, 260 * sy, 1050 * sx, 230 * sy);
    ctx.lineTo(1050 * sx, 318 * sy);
    ctx.bezierCurveTo(860 * sx, 355 * sy, 690 * sx, 290 * sy, 470 * sx, 350 * sy);
    ctx.bezierCurveTo(260 * sx, 405 * sy, 110 * sx, 340 * sy, -50 * sx, 375 * sy);
  } else {
    ctx.moveTo(-40 * sx, 535 * sy);
    ctx.bezierCurveTo(180 * sx, 485 * sy, 380 * sx, 570 * sy, 640 * sx, 508 * sy);
    ctx.bezierCurveTo(820 * sx, 465 * sy, 930 * sx, 515 * sy, 1050 * sx, 485 * sy);
    ctx.lineTo(1050 * sx, 615 * sy);
    ctx.bezierCurveTo(870 * sx, 648 * sy, 700 * sx, 582 * sy, 480 * sx, 638 * sy);
    ctx.bezierCurveTo(250 * sx, 692 * sy, 95 * sx, 620 * sy, -40 * sx, 652 * sy);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = hexToRgba(accent, isDarkTheme ? 0.16 : 0.12);
  ctx.beginPath();
  ctx.moveTo(420 * sx, 905 * sy);
  ctx.bezierCurveTo(600 * sx, 845 * sy, 790 * sx, 925 * sy, 1060 * sx, 850 * sy);
  ctx.lineTo(1060 * sx, 955 * sy);
  ctx.bezierCurveTo(850 * sx, 1005 * sy, 650 * sx, 935 * sy, 430 * sx, 980 * sy);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export async function renderMonthCanvas(
  month: MonthData,
  photos: PhotoItem[],
  settings: CalendarSettings
): Promise<HTMLCanvasElement> {
  await ensureFontsLoaded();

  const format = PAGE_FORMATS[settings.format];
  const theme = PAPER_THEMES[settings.theme];
  const grid = getMonthGrid(month.monthIndex, settings.weekStart);

  const isLandscape = format.id === 'landscape';
  const landscapeFrame = settings.landscapeFrame ?? '9:16';
  const isLandscape4x5 = isLandscape && landscapeFrame === '4:5';
  const isMobile = format.id === 'mobile';

  const canvas = document.createElement('canvas');
  canvas.width = format.width;
  canvas.height = format.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize canvas context.');

  const isDarkTheme = settings.theme === 'midnight';
  const palette = getMonthPalette(photos, theme);
  const dynamicAccent =
    settings.backdropStyle !== 'none' && photos.length > 0 ? palette[2] : theme.accent;

  // Background paper
  ctx.fillStyle = theme.pageBg;
  ctx.fillRect(0, 0, format.width, format.height);

  // Photo-average Color Splash or Brush Stroke wash
  drawBackdropArtwork(
    ctx,
    format.width,
    format.height,
    settings.backdropStyle,
    palette,
    isDarkTheme,
    false
  );

  const collage = getCollageContainerRect(format, landscapeFrame);
  const isSingleContain = photos.length === 1 && photos[0]?.crop.fit === 'contain';
  const gapPx = settings.showGapBorders
    ? Math.round(Math.min(format.width, format.height) * 0.009)
    : 0;
  const tileRadius = settings.showGapBorders
    ? Math.round(format.width * (isMobile ? 0.014 : 0.008))
    : 0;

  // Collage section
  const layout = resolveLayout(photos.length, month.layoutId, collage.aspect);
  if (photos.length === 0 || !layout) {
    ctx.save();
    roundedRectPath(
      ctx,
      collage.x,
      collage.y,
      collage.w,
      collage.h,
      Math.round(format.width * (isMobile ? 0.018 : 0.01))
    );
    ctx.fillStyle = theme.emptySlotBg;
    ctx.fill();
    ctx.strokeStyle = theme.rule;
    ctx.lineWidth = Math.max(2, Math.round(format.width * 0.0014));
    ctx.stroke();

    // Minimalist month number watermark inside empty frame
    ctx.fillStyle = theme.subtle;
    ctx.globalAlpha = 0.65;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const bigNumSize = Math.round(format.width * (isMobile ? 0.22 : isLandscape ? 0.115 : 0.16));
    ctx.font = `400 ${bigNumSize}px "Fraunces", Georgia, serif`;
    ctx.fillText(
      String(month.monthIndex + 1).padStart(2, '0'),
      collage.x + collage.w / 2,
      collage.y + collage.h * 0.46
    );
    ctx.globalAlpha = 1;

    ctx.fillStyle = theme.muted;
    const subSize = Math.round(format.width * (isMobile ? 0.028 : isLandscape ? 0.0165 : 0.023));
    ctx.font = `500 ${subSize}px "DM Sans", system-ui, sans-serif`;
    ctx.fillText(
      `${grid.name.toUpperCase()}  ${YEAR}`,
      collage.x + collage.w / 2,
      collage.y + collage.h * (isLandscape ? 0.545 : 0.6)
    );
    ctx.restore();
  } else {
    if (settings.backdropStyle !== 'none' && !isSingleContain) {
      ctx.save();
      ctx.shadowColor = hexToRgba(palette[0], isDarkTheme ? 0.36 : 0.22);
      ctx.shadowBlur = Math.round(format.width * 0.036);
      ctx.shadowOffsetY = Math.round(format.width * 0.014);
      roundedRectPath(
        ctx,
        collage.x,
        collage.y,
        collage.w,
        collage.h,
        Math.round(format.width * (isMobile ? 0.018 : 0.01))
      );
      ctx.fillStyle = hexToRgba(palette[0], 0.02);
      ctx.fill();
      ctx.restore();
    }

    const slots = computePixelSlots(layout.rects, collage.w, collage.h, gapPx);
    const loadedImgs = await Promise.all(photos.map((p) => loadImageFromBlob(p.blob)));

    slots.forEach((slot, idx) => {
      const photo = photos[idx];
      const img = loadedImgs[idx];
      if (!photo || !img) return;
      drawCroppedImageToCanvas(
        ctx,
        img,
        photo.width,
        photo.height,
        photo.crop,
        collage.x + slot.x,
        collage.y + slot.y,
        slot.w,
        slot.h,
        tileRadius
      );
    });
  }

  // Calendar area (right side for landscape, below collage otherwise)
  const landscapeCal = isLandscape ? getLandscapeCalendarRect(format, landscapeFrame) : null;
  const calLeft = landscapeCal ? landscapeCal.x : collage.x;
  const calW = landscapeCal ? landscapeCal.w : collage.w;
  const bottomMargin = landscapeCal
    ? landscapeCal.margin
    : Math.round(collage.x * (isMobile ? 1.85 : 1.6));
  const calTop = landscapeCal
    ? landscapeCal.y + Math.round(format.width * 0.012)
    : collage.y + collage.h + Math.round(format.width * (isMobile ? 0.048 : 0.032));
  const calBottom = format.height - bottomMargin;

  // Month title row
  const titleFontSize = Math.round(
    format.width * (isMobile ? 0.084 : isLandscape4x5 ? 0.046 : isLandscape ? 0.053 : 0.066)
  );
  ctx.fillStyle = theme.ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 ${titleFontSize}px "Fraunces", Georgia, serif`;
  const titleBaselineY = calTop + Math.round(titleFontSize * 0.85);
  ctx.fillText(grid.name, calLeft, titleBaselineY);

  // Year label right-aligned
  const yearSize = Math.round(
    format.width * (isMobile ? 0.033 : isLandscape4x5 ? 0.0195 : isLandscape ? 0.0215 : 0.027)
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = dynamicAccent;
  ctx.font = `500 ${yearSize}px "DM Sans", system-ui, sans-serif`;
  ctx.fillText(String(YEAR), calLeft + calW, titleBaselineY - Math.round(titleFontSize * 0.06));

  // Optional caption
  let headerBottomY = titleBaselineY;
  if (month.caption.trim()) {
    const capSize = Math.round(
      format.width * (isMobile ? 0.028 : isLandscape4x5 ? 0.0165 : isLandscape ? 0.018 : 0.022)
    );
    ctx.font = `italic 400 ${capSize}px "Fraunces", Georgia, serif`;
    ctx.fillStyle = theme.muted;
    ctx.textAlign = 'left';
    const capY = titleBaselineY + Math.round(capSize * 1.4);
    ctx.fillText(truncateText(ctx, month.caption.trim(), calW), calLeft, capY);
    headerBottomY = capY;
  }

  // Hairline rule + accent bar
  const ruleY =
    headerBottomY + Math.round(format.width * (isMobile ? 0.026 : isLandscape ? 0.016 : 0.018));
  ctx.strokeStyle = theme.rule;
  ctx.lineWidth = Math.max(2, Math.round(format.width * 0.001));
  ctx.beginPath();
  ctx.moveTo(calLeft, ruleY);
  ctx.lineTo(calLeft + calW, ruleY);
  ctx.stroke();

  ctx.strokeStyle = dynamicAccent;
  ctx.lineWidth = Math.max(3, Math.round(format.width * 0.0022));
  ctx.beginPath();
  ctx.moveTo(calLeft, ruleY);
  ctx.lineTo(calLeft + Math.round(calW * (isMobile ? 0.12 : 0.08)), ruleY);
  ctx.stroke();

  // Grid geometry
  const weekdayAreaTop =
    ruleY + Math.round(format.width * (isMobile ? 0.044 : isLandscape ? 0.026 : 0.03));
  const weekdayFontSize = Math.round(
    format.width * (isMobile ? 0.023 : isLandscape4x5 ? 0.0125 : isLandscape ? 0.0142 : 0.019)
  );
  const weekColW = settings.showWeekNumbers ? Math.round(calW * 0.062) : 0;
  const gridLeft = calLeft + weekColW;
  const gridW = calW - weekColW;
  const colW = gridW / 7;

  // Weekday headers (centered for effortless readability)
  ctx.font = `500 ${weekdayFontSize}px "DM Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  grid.weekdays.forEach((wd, col) => {
    const weekdayNum = (col + settings.weekStart) % 7;
    const isWeekend = weekdayNum === 0 || weekdayNum === 6;
    ctx.fillStyle = isWeekend ? dynamicAccent : theme.muted;
    const label = isMobile ? wd.slice(0, 1).toUpperCase() : wd.toUpperCase();
    ctx.fillText(label, gridLeft + col * colW + colW / 2, weekdayAreaTop);
  });

  // Dates grid (reserve space below if highlighted dates legend is present)
  const specialDates = [...month.specialDates]
    .filter((sd) => sd.label.trim().length > 0)
    .sort((a, b) => a.day - b.day);
  const specialMap = new Map<number, string>();
  for (const sd of specialDates) {
    specialMap.set(sd.day, sd.label.trim());
  }

  const totalLegendChars = specialDates.reduce((sum, sd) => sum + sd.label.trim().length + 4, 0);
  const legendScale = totalLegendChars > 180 ? 0.8 : totalLegendChars > 90 ? 0.9 : 1;
  const baseLegendRatio = isMobile ? 0.025 : isLandscape4x5 ? 0.0125 : isLandscape ? 0.014 : 0.0175;
  const legendFontSize = Math.round(format.width * baseLegendRatio * legendScale);
  const legendPadTop = Math.round(
    format.width * (isMobile ? 0.024 : isLandscape ? 0.011 : 0.015)
  );
  const legendColGap = Math.round(
    format.width * (isMobile ? 0.032 : isLandscape ? 0.016 : 0.022)
  );
  const legendRowGap = Math.round(
    format.width * (isMobile ? 0.012 : isLandscape ? 0.006 : 0.008)
  );
  const legendLineH = Math.round(legendFontSize * 1.32);
  const dotSize = Math.round(legendFontSize * 0.46);
  const dotGap = Math.round(legendFontSize * 0.4);
  const labelGap = Math.round(legendFontSize * 0.28);

  type LegendToken =
    | { kind: 'prefix'; text: string; day: number }
    | { kind: 'word'; text: string };
  type LegendRun = { x: number; y: number; text: string; bold?: boolean; dot?: boolean };

  const legendLines: LegendRun[][] = [];

  if (specialDates.length > 0) {
    // Flow items inline across lines; if a long item doesn't fit on the current line, wrap word-by-word
    let cursorX = 0;
    let lineIdx = 0;
    const ensureLine = (idx: number) => {
      while (legendLines.length <= idx) legendLines.push([]);
      return legendLines[idx];
    };

    for (const sd of specialDates) {
      const dayText = `${sd.day}:`;
      const words = sd.label.trim().split(/\s+/).filter(Boolean);
      ctx.font = `600 ${legendFontSize}px "DM Sans", system-ui, sans-serif`;
      const dayW = ctx.measureText(dayText).width;
      const prefixW = dotSize + dotGap + dayW + labelGap;

      ctx.font = `400 ${legendFontSize}px "DM Sans", system-ui, sans-serif`;
      const spaceW = ctx.measureText(' ').width;
      const fullLabelW = ctx.measureText(words.join(' ')).width;
      const fullItemW = prefixW + fullLabelW;

      // Start on a new line if this whole item won't fit after the previous one
      if (cursorX > 0 && cursorX + legendColGap + fullItemW > calW) {
        lineIdx++;
        cursorX = 0;
      } else if (cursorX > 0) {
        cursorX += legendColGap;
      }

      const tokens: LegendToken[] = [
        { kind: 'prefix', text: dayText, day: sd.day },
        ...words.map((w) => ({ kind: 'word' as const, text: w })),
      ];

      let placedWord = false;
      for (const tok of tokens) {
        if (tok.kind === 'prefix') {
          const line = ensureLine(lineIdx);
          line.push({ x: cursorX, y: lineIdx, text: '', dot: true });
          cursorX += dotSize + dotGap;
          line.push({ x: cursorX, y: lineIdx, text: tok.text, bold: true });
          cursorX += dayW + labelGap;
        } else {
          ctx.font = `400 ${legendFontSize}px "DM Sans", system-ui, sans-serif`;
          const wordW = ctx.measureText(tok.text).width;
          const needSpace = placedWord ? spaceW : 0;
          if (placedWord && cursorX + needSpace + wordW > calW) {
            lineIdx++;
            cursorX = 0;
          } else {
            cursorX += needSpace;
          }
          ensureLine(lineIdx).push({ x: cursorX, y: lineIdx, text: tok.text });
          cursorX += wordW;
          placedWord = true;
        }
      }
    }
  }

  const legendBlockH =
    legendLines.length > 0
      ? legendPadTop +
        legendLines.length * legendLineH +
        (legendLines.length - 1) * legendRowGap
      : 0;

  const rowsTop =
    weekdayAreaTop + Math.round(format.width * (isMobile ? 0.032 : isLandscape ? 0.018 : 0.022));
  const availCalH = Math.max(120, calBottom - rowsTop);
  const clampedLegendH = Math.min(legendBlockH, Math.round(availCalH * 0.42));
  const rowsH = Math.max(100, availCalH - clampedLegendH);
  const rowCount = grid.weeks.length;
  const rowH = rowsH / rowCount;
  const dayFontSize = Math.round(
    format.width *
      (isMobile
        ? rowCount === 6
          ? 0.039
          : 0.042
        : isLandscape4x5
        ? rowCount === 6
          ? 0.0205
          : 0.0225
        : isLandscape
        ? rowCount === 6
          ? 0.023
          : 0.025
        : rowCount === 6
        ? 0.029
        : 0.032)
  );

  grid.weeks.forEach((week, rowIdx) => {
    const rowY = rowsTop + rowIdx * rowH;

    // Crisp, clearly visible light horizontal row divider
    ctx.save();
    ctx.strokeStyle = theme.ink;
    ctx.globalAlpha = rowIdx === 0 ? 0.2 : 0.13;
    ctx.lineWidth = Math.max(1.5, Math.round(format.width * 0.00085));
    ctx.beginPath();
    ctx.moveTo(calLeft, rowY);
    ctx.lineTo(calLeft + calW, rowY);
    ctx.stroke();
    if (rowIdx === grid.weeks.length - 1) {
      ctx.globalAlpha = 0.13;
      ctx.beginPath();
      ctx.moveTo(calLeft, rowY + rowH);
      ctx.lineTo(calLeft + calW, rowY + rowH);
      ctx.stroke();
    }
    ctx.restore();

    // Optional ISO week number
    if (settings.showWeekNumbers && grid.weekNumbers[rowIdx]) {
      ctx.font = `500 ${Math.round(dayFontSize * 0.45)}px "DM Sans", system-ui, sans-serif`;
      ctx.fillStyle = theme.subtle;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `W${String(grid.weekNumbers[rowIdx]).padStart(2, '0')}`,
        calLeft,
        rowY + rowH * 0.5
      );
    }

    week.forEach((cell, colIdx) => {
      if (cell.day === null) return;
      const cellCenterX = gridLeft + colIdx * colW + colW / 2;
      const specialLabel = specialMap.get(cell.day);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (specialLabel) {
        const badgeR = Math.round(dayFontSize * 0.78);
        const badgeY = rowY + rowH * 0.5;

        ctx.fillStyle = theme.accent;
        ctx.beginPath();
        ctx.arc(cellCenterX, badgeY, badgeR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = theme.pageBg;
        ctx.font = `600 ${dayFontSize}px "DM Sans", system-ui, sans-serif`;
        ctx.fillText(String(cell.day), cellCenterX, badgeY + Math.round(dayFontSize * 0.03));
      } else {
        ctx.fillStyle = cell.isWeekend ? theme.weekend : theme.ink;
        ctx.font = `400 ${dayFontSize}px "DM Sans", system-ui, sans-serif`;
        ctx.fillText(String(cell.day), cellCenterX, rowY + rowH * 0.5);
      }
    });
  });

  // Render highlighted dates legend cleanly below the calendar grid (multi-line word wrap, zero truncation)
  if (legendLines.length > 0) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    for (let li = 0; li < legendLines.length; li++) {
      const lineY = rowsTop + rowsH + legendPadTop + li * (legendLineH + legendRowGap) + legendLineH * 0.5;
      if (lineY - legendLineH * 0.4 > calBottom) break;
      for (const run of legendLines[li]) {
        if (run.dot) {
          ctx.fillStyle = theme.accent;
          ctx.beginPath();
          ctx.arc(calLeft + run.x + dotSize / 2, lineY, dotSize / 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (run.bold) {
          ctx.font = `600 ${legendFontSize}px "DM Sans", system-ui, sans-serif`;
          ctx.fillStyle = theme.accent;
          ctx.fillText(run.text, calLeft + run.x, lineY);
        } else {
          ctx.font = `400 ${legendFontSize}px "DM Sans", system-ui, sans-serif`;
          ctx.fillStyle = theme.ink;
          ctx.fillText(run.text, calLeft + run.x, lineY);
        }
      }
    }
  }

  return canvas;
}

export async function renderCoverCanvas(
  photosByMonth: PhotoItem[][],
  settings: CalendarSettings
): Promise<HTMLCanvasElement> {
  await ensureFontsLoaded();

  const format = PAGE_FORMATS[settings.format];
  const theme = PAPER_THEMES[settings.theme];
  const isLandscape = format.width > format.height;
  const isMobile = format.id === 'mobile';

  const canvas = document.createElement('canvas');
  canvas.width = format.width;
  canvas.height = format.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize canvas context.');

  const coverPhotos = photosByMonth.map((arr) => arr[0]).filter(Boolean);
  const coverPalette = getMonthPalette(coverPhotos, theme);

  ctx.fillStyle = theme.pageBg;
  ctx.fillRect(0, 0, format.width, format.height);

  drawBackdropArtwork(
    ctx,
    format.width,
    format.height,
    settings.backdropStyle,
    coverPalette,
    settings.theme === 'midnight',
    true
  );

  const margin = Math.round(format.width * 0.065);
  const innerW = format.width - margin * 2;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const yearFontSize = Math.round(
    format.width * (isMobile ? 0.22 : isLandscape ? 0.105 : 0.14)
  );
  const titleSize = Math.round(format.width * (isMobile ? 0.04 : 0.025));
  const subtitleSize = Math.round(format.width * (isMobile ? 0.029 : 0.018));

  const topPad = Math.round(format.width * (isMobile ? 0.06 : 0.02));
  const yearY = margin + topPad + Math.round(yearFontSize * 0.82);
  ctx.fillStyle = theme.ink;
  ctx.font = `700 ${yearFontSize}px "Fraunces", Georgia, serif`;
  ctx.fillText(String(YEAR), format.width / 2, yearY);

  const titleY = yearY + Math.round(titleSize * 1.45);
  ctx.font = `600 ${titleSize}px "DM Sans", system-ui, sans-serif`;
  ctx.fillStyle = theme.ink;
  ctx.fillText(truncateText(ctx, settings.title.trim() || `Our ${YEAR}`, innerW), format.width / 2, titleY);

  let headerBottomY = titleY;
  if (settings.subtitle.trim()) {
    const subY = titleY + Math.round(subtitleSize * 1.5);
    ctx.font = `italic 400 ${subtitleSize}px "Fraunces", Georgia, serif`;
    ctx.fillStyle = theme.muted;
    ctx.fillText(truncateText(ctx, settings.subtitle.trim(), innerW), format.width / 2, subY);
    headerBottomY = subY;
  }

  // Contact sheet of 12 months below title
  const gridTop = headerBottomY + Math.round(format.width * (isMobile ? 0.065 : 0.036));
  const gridBottom = format.height - margin;
  const gridH = Math.max(200, gridBottom - gridTop);
  const cols = isLandscape ? 6 : isMobile ? 3 : 4;
  const rows = isLandscape ? 2 : isMobile ? 4 : 3;
  const gap = Math.round(format.width * (isMobile ? 0.022 : 0.015));
  const tileW = (innerW - gap * (cols - 1)) / cols;
  const tileH = (gridH - gap * (rows - 1)) / rows;
  const tileRadius = Math.round(format.width * (isMobile ? 0.016 : 0.008));

  const firstPhotos = photosByMonth.map((list) => list[0] ?? null);
  const loadedImgs = await Promise.all(
    firstPhotos.map((p) => (p ? loadImageFromBlob(p.blob) : Promise.resolve(null)))
  );

  for (let m = 0; m < 12; m++) {
    const col = m % cols;
    const row = Math.floor(m / cols);
    const x = margin + col * (tileW + gap);
    const y = gridTop + row * (tileH + gap);
    const photo = firstPhotos[m];
    const img = loadedImgs[m];

    if (photo && img) {
      drawCroppedImageToCanvas(
        ctx,
        img,
        photo.width,
        photo.height,
        photo.crop,
        x,
        y,
        tileW,
        tileH,
        tileRadius
      );
    } else {
      ctx.save();
      roundedRectPath(ctx, x, y, tileW, tileH, tileRadius);
      ctx.fillStyle = theme.emptySlotBg;
      ctx.fill();
      ctx.strokeStyle = theme.rule;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = theme.subtle;
      ctx.globalAlpha = 0.65;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `400 ${Math.round(format.width * (isMobile ? 0.065 : 0.034))}px "Fraunces", Georgia, serif`;
      ctx.fillText(String(m + 1).padStart(2, '0'), x + tileW / 2, y + tileH / 2);
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    // Small month label overlay on bottom-left
    const labelH = Math.round(Math.min(tileW, tileH) * 0.22);
    ctx.save();
    roundedRectPath(ctx, x, y, tileW, tileH, tileRadius);
    ctx.clip();
    const grad = ctx.createLinearGradient(0, y + tileH - labelH * 1.9, 0, y + tileH);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, photo ? 'rgba(0,0,0,0.62)' : 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y + tileH - labelH * 1.9, tileW, labelH * 1.9);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = photo ? '#FFFFFF' : theme.muted;
    ctx.font = `600 ${Math.round(format.width * (isMobile ? 0.021 : 0.013))}px "DM Sans", system-ui, sans-serif`;
    ctx.fillText(
      MONTH_SHORT[m].toUpperCase(),
      x + Math.round(tileW * 0.08),
      y + tileH - Math.round(tileH * 0.06)
    );
  }

  return canvas;
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped.trimEnd()}…`;
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to render image.'));
      },
      mime,
      quality
    );
  });
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function slugify(str: string): string {
  return (
    str
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'mycal-2027'
  );
}

export async function downloadSingleMonthPng(
  month: MonthData,
  photos: PhotoItem[],
  settings: CalendarSettings
): Promise<void> {
  const canvas = await renderMonthCanvas(month, photos, settings);
  const blob = await canvasToBlob(canvas, 'image/png', 1);
  const num = String(month.monthIndex + 1).padStart(2, '0');
  const grid = getMonthGrid(month.monthIndex, settings.weekStart);
  triggerDownload(blob, `${YEAR}-${num}-${grid.name.toLowerCase()}.png`);
}

export async function downloadAllMonthsZip(
  months: MonthData[],
  photosByMonth: PhotoItem[][],
  settings: CalendarSettings,
  onProgress?: (label: string, progress: number) => void
): Promise<void> {
  const zip = new JSZip();
  const total = months.length + (settings.includeCover ? 1 : 0);
  let done = 0;

  if (settings.includeCover) {
    onProgress?.('Rendering cover page…', 0);
    const coverCanvas = await renderCoverCanvas(photosByMonth, settings);
    const coverBlob = await canvasToBlob(coverCanvas, 'image/png', 1);
    zip.file(`00-${YEAR}-cover.png`, coverBlob);
    done++;
    onProgress?.('Cover page ready', done / total);
  }

  for (let i = 0; i < months.length; i++) {
    const grid = getMonthGrid(i, settings.weekStart);
    onProgress?.(`Rendering ${grid.name} ${YEAR} (${i + 1}/12)…`, done / total);
    const canvas = await renderMonthCanvas(months[i], photosByMonth[i], settings);
    const blob = await canvasToBlob(canvas, 'image/png', 1);
    const num = String(i + 1).padStart(2, '0');
    zip.file(`${num}-${YEAR}-${grid.name.toLowerCase()}.png`, blob);
    done++;
    onProgress?.(`Rendered ${grid.name} ${YEAR}`, done / total);
  }

  onProgress?.('Packaging ZIP archive…', 0.96);
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, `${slugify(settings.title)}-images.zip`);
  onProgress?.('Download complete', 1);
}

export async function downloadCalendarPdf(
  months: MonthData[],
  photosByMonth: PhotoItem[][],
  settings: CalendarSettings,
  onProgress?: (label: string, progress: number) => void
): Promise<void> {
  const format = PAGE_FORMATS[settings.format];
  const orientation = format.pdfWidthMm >= format.pdfHeightMm ? 'landscape' : 'portrait';

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: [format.pdfWidthMm, format.pdfHeightMm],
    compress: true,
  });

  const total = months.length + (settings.includeCover ? 1 : 0);
  let pageCount = 0;

  if (settings.includeCover) {
    onProgress?.('Rendering cover page…', 0);
    const coverCanvas = await renderCoverCanvas(photosByMonth, settings);
    const dataUrl = coverCanvas.toDataURL('image/jpeg', 0.92);
    pdf.addImage(dataUrl, 'JPEG', 0, 0, format.pdfWidthMm, format.pdfHeightMm, undefined, 'FAST');
    pageCount++;
    onProgress?.('Cover page added', pageCount / total);
  }

  for (let i = 0; i < months.length; i++) {
    const grid = getMonthGrid(i, settings.weekStart);
    onProgress?.(`Rendering ${grid.name} ${YEAR} (${i + 1}/12)…`, pageCount / total);
    const canvas = await renderMonthCanvas(months[i], photosByMonth[i], settings);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    if (pageCount > 0) {
      pdf.addPage([format.pdfWidthMm, format.pdfHeightMm], orientation);
    }
    pdf.addImage(dataUrl, 'JPEG', 0, 0, format.pdfWidthMm, format.pdfHeightMm, undefined, 'FAST');
    pageCount++;
    onProgress?.(`Added ${grid.name} ${YEAR}`, pageCount / total);
  }

  onProgress?.('Saving PDF file…', 0.98);
  pdf.save(`${slugify(settings.title)}.pdf`);
  onProgress?.('Download complete', 1);
}
