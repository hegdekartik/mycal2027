export type CropSource = 'face-native' | 'face-ai' | 'smart' | 'center' | 'manual';

export interface CropState {
  /** Normalized horizontal center [0..1] in the rotated image */
  cx: number;
  /** Normalized vertical center [0..1] in the rotated image */
  cy: number;
  /** Zoom multiplier >= 1 (1 = exact cover fill or full contain fit) */
  zoom: number;
  /** Clockwise rotation in degrees (0 | 90 | 180 | 270) */
  rotation: 0 | 90 | 180 | 270;
  /** How this crop was computed */
  source: CropSource;
  /** Number of faces detected, when available */
  faceCount: number;
  /** Optional normalized face bounding boxes [0..1] in unrotated image coordinates */
  detectedFaces?: Array<{ x: number; y: number; w: number; h: number }>;
  /** 'cover' fills edge-to-edge (default); 'contain' fits the entire photo with mat padding */
  fit?: 'cover' | 'contain';
  /** Extra inner mat padding [0..0.2] as a fraction of the slot's shorter side (contain mode) */
  pad?: number;
}

export interface PhotoItem {
  id: string;
  monthIndex: number; // 0 = Jan, 11 = Dec
  order: number;
  fileName: string;
  mimeType: string;
  /** Natural image pixel width (unrotated) */
  width: number;
  /** Natural image pixel height (unrotated) */
  height: number;
  /** Stored resized blob (persisted in IndexedDB) */
  blob: Blob;
  /** Cached object URL (created at runtime, not persisted) */
  url?: string;
  /** Small thumbnail blob for fast grid UI */
  thumbBlob?: Blob;
  thumbUrl?: string;
  /** Capture month from EXIF (0..11) if detected */
  exifMonth?: number;
  /** Capture year from EXIF if detected */
  exifYear?: number;
  /** Normalized crop / focal framing state */
  crop: CropState;
  /** Optional per-photo date added */
  createdAt: number;
  /** Extracted dominant/average/accent hex palette for color splash & brush strokes */
  palette?: [string, string, string];
  /** True when photo comes from the built-in Nature collection */
  isPreset?: boolean;
  /** Identifier for built-in preset art */
  presetId?: string;
}

export interface SpecialDate {
  day: number;
  label: string;
}

export interface MonthData {
  monthIndex: number;
  /** Optional memory caption printed on the calendar page */
  caption: string;
  /** Optional collage template ID (falls back to default for photo count) */
  layoutId?: string;
  /** Optional highlighted personal dates */
  specialDates: SpecialDate[];
}

export type PaperThemeId = 'gallery' | 'linen' | 'midnight' | 'sage';
export type PageFormatId = 'mobile' | 'digital' | 'portrait' | 'landscape';
export type LandscapeFrameRatio = '9:16' | '4:5';
export type PhotoFitMode = 'cover' | 'contain';
export type WeekStart = 0 | 1; // 0 = Sunday, 1 = Monday
export type BackdropStyle = 'none' | 'splash' | 'brush';

export interface CalendarSettings {
  title: string;
  subtitle: string;
  theme: PaperThemeId;
  format: PageFormatId;
  landscapeFrame?: LandscapeFrameRatio;
  photoFit?: PhotoFitMode;
  weekStart: WeekStart;
  includeCover: boolean;
  showWeekNumbers: boolean;
  showGapBorders: boolean;
  backdropStyle: BackdropStyle;
}

export interface PersistedProject {
  version: 1;
  months: MonthData[];
  settings: CalendarSettings;
  updatedAt: number;
}

export interface PaperTheme {
  id: PaperThemeId;
  name: string;
  description: string;
  pageBg: string;
  frameBg: string;
  ink: string;
  muted: string;
  subtle: string;
  accent: string;
  rule: string;
  weekend: string;
  emptySlotBg: string;
  swatchTop: string;
  swatchBottom: string;
}

export interface PageFormatSpec {
  id: PageFormatId;
  name: string;
  description: string;
  /** Export canvas width in pixels */
  width: number;
  /** Export canvas height in pixels */
  height: number;
  /** mm width for jsPDF */
  pdfWidthMm: number;
  /** mm height for jsPDF */
  pdfHeightMm: number;
  /** CSS aspect-ratio string */
  cssAspect: string;
  /** Outer margin ratio relative to min(width, height) */
  marginRatio: number;
  /** Fraction of inner height allocated to photo collage */
  collageHeightRatio: number;
}

export interface LayoutRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CollageLayoutDef {
  id: string;
  label: string;
  count: number;
  rects: LayoutRect[];
}
