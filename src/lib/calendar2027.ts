import type {
  CalendarSettings,
  LandscapeFrameRatio,
  PageFormatSpec,
  PaperTheme,
  WeekStart,
} from '../types';

export const YEAR = 2027;

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const WEEKDAYS_SUN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const WEEKDAYS_MON = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export const PAPER_THEMES: Record<PaperTheme['id'], PaperTheme> = {
  gallery: {
    id: 'gallery',
    name: 'Gallery White',
    description: 'Crisp white mat, charcoal serif',
    pageBg: '#FFFFFF',
    frameBg: '#F4F3EF',
    ink: '#141416',
    muted: '#4A4641',
    subtle: '#736D66',
    accent: '#B84D27',
    rule: '#E4E1DA',
    weekend: '#5E5852',
    emptySlotBg: '#F3F2EE',
    swatchTop: '#FFFFFF',
    swatchBottom: '#141416',
  },
  linen: {
    id: 'linen',
    name: 'Warm Linen',
    description: 'Soft ivory paper, espresso ink',
    pageBg: '#F7F2E8',
    frameBg: '#EDE5D6',
    ink: '#241C16',
    muted: '#594B3F',
    subtle: '#7A6858',
    accent: '#A4480B',
    rule: '#D8CCBA',
    weekend: '#6E5540',
    emptySlotBg: '#ECE3D3',
    swatchTop: '#F7F2E8',
    swatchBottom: '#241C16',
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight Ink',
    description: 'Deep charcoal mat, ivory type',
    pageBg: '#15171C',
    frameBg: '#22262E',
    ink: '#F7F5F0',
    muted: '#C8C3B9',
    subtle: '#9397A1',
    accent: '#E8AD5C',
    rule: '#30343E',
    weekend: '#B2B8C4',
    emptySlotBg: '#1F232B',
    swatchTop: '#15171C',
    swatchBottom: '#E8AD5C',
  },
  sage: {
    id: 'sage',
    name: 'Soft Sage',
    description: 'Botanical tint, forest ink',
    pageBg: '#EFF3EE',
    frameBg: '#E1E8DF',
    ink: '#18241C',
    muted: '#445549',
    subtle: '#5E7263',
    accent: '#2F5D43',
    rule: '#CCD7C9',
    weekend: '#4E6554',
    emptySlotBg: '#E1E8DE',
    swatchTop: '#EFF3EE',
    swatchBottom: '#2F5D43',
  },
};

export const PAGE_FORMATS: Record<PageFormatSpec['id'], PageFormatSpec> = {
  mobile: {
    id: 'mobile',
    name: 'Mobile 9:16',
    description: 'Default · Phones, Stories & wallpaper',
    width: 1440,
    height: 2560,
    pdfWidthMm: 144,
    pdfHeightMm: 256,
    cssAspect: '9 / 16',
    marginRatio: 0.056,
    collageHeightRatio: 0.48,
  },
  digital: {
    id: 'digital',
    name: 'Social 4:5',
    description: 'Feeds, tablets & 8×10 frame',
    width: 1600,
    height: 2000,
    pdfWidthMm: 160,
    pdfHeightMm: 200,
    cssAspect: '4 / 5',
    marginRatio: 0.048,
    collageHeightRatio: 0.52,
  },
  portrait: {
    id: 'portrait',
    name: 'Portrait A4',
    description: 'Classic tall wall print',
    width: 1754,
    height: 2480,
    pdfWidthMm: 210,
    pdfHeightMm: 297,
    cssAspect: '210 / 297',
    marginRatio: 0.048,
    collageHeightRatio: 0.5,
  },
  landscape: {
    id: 'landscape',
    name: 'Landscape A4',
    description: 'Desk or wide wall print',
    width: 2480,
    height: 1754,
    pdfWidthMm: 297,
    pdfHeightMm: 210,
    cssAspect: '297 / 210',
    marginRatio: 0.058,
    collageHeightRatio: 1,
  },
};

export const DEFAULT_SETTINGS: CalendarSettings = {
  title: 'Our 2027',
  subtitle: 'Twelve months of favorite moments',
  theme: 'gallery',
  format: 'mobile',
  landscapeFrame: '9:16',
  photoFit: 'cover',
  weekStart: 0,
  includeCover: true,
  showWeekNumbers: false,
  showGapBorders: true,
  backdropStyle: 'splash',
};

export interface CalendarCell {
  day: number | null;
  isWeekend: boolean;
  colIndex: number;
}

export interface MonthGridData {
  monthIndex: number;
  name: string;
  shortName: string;
  year: number;
  daysInMonth: number;
  weekdays: readonly string[];
  /** Always returns 5 or 6 week rows of 7 cells */
  weeks: CalendarCell[][];
  /** Optional ISO week numbers per row */
  weekNumbers: number[];
}

function getIsoWeekNumber(date: Date): number {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  return Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function getMonthGrid(monthIndex: number, weekStart: WeekStart = 0): MonthGridData {
  const firstDay = new Date(YEAR, monthIndex, 1);
  const daysInMonth = new Date(YEAR, monthIndex + 1, 0).getDate();
  const rawStartWeekday = firstDay.getDay(); // 0 = Sun ... 6 = Sat
  const leadingBlanks = (rawStartWeekday - weekStart + 7) % 7;

  const weekdays = weekStart === 0 ? WEEKDAYS_SUN : WEEKDAYS_MON;
  const cells: CalendarCell[] = [];

  for (let i = 0; i < leadingBlanks; i++) {
    const colIndex = i % 7;
    const weekday = (colIndex + weekStart) % 7;
    cells.push({ day: null, isWeekend: weekday === 0 || weekday === 6, colIndex });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const colIndex = (leadingBlanks + day - 1) % 7;
    const weekday = (colIndex + weekStart) % 7;
    cells.push({ day, isWeekend: weekday === 0 || weekday === 6, colIndex });
  }

  while (cells.length % 7 !== 0) {
    const colIndex = cells.length % 7;
    const weekday = (colIndex + weekStart) % 7;
    cells.push({ day: null, isWeekend: weekday === 0 || weekday === 6, colIndex });
  }

  const weeks: CalendarCell[][] = [];
  const weekNumbers: number[] = [];
  for (let i = 0; i < cells.length; i += 7) {
    const row = cells.slice(i, i + 7);
    weeks.push(row);
    const firstValid = row.find((c) => c.day !== null);
    weekNumbers.push(
      firstValid?.day ? getIsoWeekNumber(new Date(YEAR, monthIndex, firstValid.day)) : 0
    );
  }

  return {
    monthIndex,
    name: MONTH_NAMES[monthIndex],
    shortName: MONTH_SHORT[monthIndex],
    year: YEAR,
    daysInMonth,
    weekdays,
    weeks,
    weekNumbers,
  };
}

/**
 * Returns the inner collage frame aspect ratio (width / height) for a given page format.
 * Kept identical between live DOM preview and Canvas high-res export.
 */
export function getCollageContainerRect(
  format: PageFormatSpec,
  landscapeFrame: LandscapeFrameRatio = '9:16'
): {
  x: number;
  y: number;
  w: number;
  h: number;
  aspect: number;
} {
  const margin = Math.round(Math.min(format.width, format.height) * format.marginRatio);
  const x = margin;
  const y = margin;
  if (format.id === 'landscape') {
    const innerW = format.width - margin * 2;
    const innerH = format.height - margin * 2;
    if (landscapeFrame === '4:5') {
      const w = Math.min(Math.round((innerH * 4) / 5), Math.round(innerW * 0.49));
      const h = Math.round((w * 5) / 4);
      const centeredY = margin + Math.round((innerH - h) / 2);
      return { x, y: centeredY, w, h, aspect: w / h };
    }
    const h = innerH;
    const w = Math.round((h * 9) / 16);
    return { x, y, w, h, aspect: w / h };
  }
  const w = format.width - margin * 2;
  const h = Math.round((format.height - margin * 2) * format.collageHeightRatio);
  return { x, y, w, h, aspect: w / h };
}

/**
 * Returns the right-hand calendar column geometry for side-by-side landscape pages.
 * Shared between live DOM preview and Canvas high-res export.
 */
export function getLandscapeCalendarRect(
  format: PageFormatSpec,
  landscapeFrame: LandscapeFrameRatio = '9:16'
): {
  x: number;
  y: number;
  w: number;
  h: number;
  gap: number;
  margin: number;
} {
  const margin = Math.round(Math.min(format.width, format.height) * format.marginRatio);
  const collage = getCollageContainerRect(format, landscapeFrame);
  const gap = Math.round(Math.min(format.width, format.height) * 0.056);
  const x = collage.x + collage.w + gap;
  const y = margin;
  const w = Math.max(1, format.width - margin - x);
  const h = format.height - margin * 2;
  return { x, y, w, h, gap, margin };
}

export function getDefaultMonths() {
  return MONTH_NAMES.map((_, monthIndex) => ({
    monthIndex,
    caption: '',
    layoutId: undefined as string | undefined,
    specialDates: [] as Array<{ day: number; label: string }>,
  }));
}
