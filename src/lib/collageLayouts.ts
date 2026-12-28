import type { CollageLayoutDef, LayoutRect } from '../types';

const CURATED_LAYOUTS: Record<number, CollageLayoutDef[]> = {
  1: [
    {
      id: 'full',
      label: 'Full frame',
      count: 1,
      rects: [{ x: 0, y: 0, w: 1, h: 1 }],
    },
  ],
  2: [
    {
      id: 'split-v',
      label: 'Side by side',
      count: 2,
      rects: [
        { x: 0, y: 0, w: 0.5, h: 1 },
        { x: 0.5, y: 0, w: 0.5, h: 1 },
      ],
    },
    {
      id: 'feature-2',
      label: 'Feature left',
      count: 2,
      rects: [
        { x: 0, y: 0, w: 0.64, h: 1 },
        { x: 0.64, y: 0, w: 0.36, h: 1 },
      ],
    },
    {
      id: 'split-h',
      label: 'Stacked',
      count: 2,
      rects: [
        { x: 0, y: 0, w: 1, h: 0.5 },
        { x: 0, y: 0.5, w: 1, h: 0.5 },
      ],
    },
  ],
  3: [
    {
      id: 'editorial-3',
      label: 'Editorial',
      count: 3,
      rects: [
        { x: 0, y: 0, w: 0.6, h: 1 },
        { x: 0.6, y: 0, w: 0.4, h: 0.5 },
        { x: 0.6, y: 0.5, w: 0.4, h: 0.5 },
      ],
    },
    {
      id: 'top-heavy-3',
      label: 'Hero top',
      count: 3,
      rects: [
        { x: 0, y: 0, w: 1, h: 0.58 },
        { x: 0, y: 0.58, w: 0.5, h: 0.42 },
        { x: 0.5, y: 0.58, w: 0.5, h: 0.42 },
      ],
    },
    {
      id: 'triptych',
      label: 'Triptych',
      count: 3,
      rects: [
        { x: 0, y: 0, w: 1 / 3, h: 1 },
        { x: 1 / 3, y: 0, w: 1 / 3, h: 1 },
        { x: 2 / 3, y: 0, w: 1 / 3, h: 1 },
      ],
    },
  ],
  4: [
    {
      id: 'grid-4',
      label: '2 × 2 Grid',
      count: 4,
      rects: [
        { x: 0, y: 0, w: 0.5, h: 0.5 },
        { x: 0.5, y: 0, w: 0.5, h: 0.5 },
        { x: 0, y: 0.5, w: 0.5, h: 0.5 },
        { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
      ],
    },
    {
      id: 'editorial-4',
      label: 'Feature + 3',
      count: 4,
      rects: [
        { x: 0, y: 0, w: 0.56, h: 1 },
        { x: 0.56, y: 0, w: 0.44, h: 0.5 },
        { x: 0.56, y: 0.5, w: 0.22, h: 0.5 },
        { x: 0.78, y: 0.5, w: 0.22, h: 0.5 },
      ],
    },
    {
      id: 'strip-4',
      label: 'Hero + strip',
      count: 4,
      rects: [
        { x: 0, y: 0, w: 1, h: 0.58 },
        { x: 0, y: 0.58, w: 1 / 3, h: 0.42 },
        { x: 1 / 3, y: 0.58, w: 1 / 3, h: 0.42 },
        { x: 2 / 3, y: 0.58, w: 1 / 3, h: 0.42 },
      ],
    },
  ],
  5: [
    {
      id: 'bento-5',
      label: '2 + 3 Bento',
      count: 5,
      rects: [
        { x: 0, y: 0, w: 0.5, h: 0.54 },
        { x: 0.5, y: 0, w: 0.5, h: 0.54 },
        { x: 0, y: 0.54, w: 1 / 3, h: 0.46 },
        { x: 1 / 3, y: 0.54, w: 1 / 3, h: 0.46 },
        { x: 2 / 3, y: 0.54, w: 1 / 3, h: 0.46 },
      ],
    },
    {
      id: 'feature-5',
      label: 'Hero + 2×2',
      count: 5,
      rects: [
        { x: 0, y: 0, w: 0.48, h: 1 },
        { x: 0.48, y: 0, w: 0.26, h: 0.5 },
        { x: 0.74, y: 0, w: 0.26, h: 0.5 },
        { x: 0.48, y: 0.5, w: 0.26, h: 0.5 },
        { x: 0.74, y: 0.5, w: 0.26, h: 0.5 },
      ],
    },
  ],
  6: [
    {
      id: 'grid-6',
      label: '3 × 2 Grid',
      count: 6,
      rects: [
        { x: 0, y: 0, w: 1 / 3, h: 0.5 },
        { x: 1 / 3, y: 0, w: 1 / 3, h: 0.5 },
        { x: 2 / 3, y: 0, w: 1 / 3, h: 0.5 },
        { x: 0, y: 0.5, w: 1 / 3, h: 0.5 },
        { x: 1 / 3, y: 0.5, w: 1 / 3, h: 0.5 },
        { x: 2 / 3, y: 0.5, w: 1 / 3, h: 0.5 },
      ],
    },
    {
      id: 'grid-6-tall',
      label: '2 × 3 Grid',
      count: 6,
      rects: [
        { x: 0, y: 0, w: 0.5, h: 1 / 3 },
        { x: 0.5, y: 0, w: 0.5, h: 1 / 3 },
        { x: 0, y: 1 / 3, w: 0.5, h: 1 / 3 },
        { x: 0.5, y: 1 / 3, w: 0.5, h: 1 / 3 },
        { x: 0, y: 2 / 3, w: 0.5, h: 1 / 3 },
        { x: 0.5, y: 2 / 3, w: 0.5, h: 1 / 3 },
      ],
    },
    {
      id: 'mosaic-6',
      label: 'Hero + 5',
      count: 6,
      rects: [
        { x: 0, y: 0, w: 0.5, h: 0.58 },
        { x: 0.5, y: 0, w: 0.25, h: 0.58 },
        { x: 0.75, y: 0, w: 0.25, h: 0.58 },
        { x: 0, y: 0.58, w: 1 / 3, h: 0.42 },
        { x: 1 / 3, y: 0.58, w: 1 / 3, h: 0.42 },
        { x: 2 / 3, y: 0.58, w: 1 / 3, h: 0.42 },
      ],
    },
  ],
};

/**
 * Generates balanced rows with zero awkward single-item orphans for 7+ photos.
 * Adjusts row count to suit the container aspect ratio so tiles stay near-square/4:3.
 */
function buildAutoGridRects(count: number, containerAspect: number): LayoutRect[] {
  if (count <= 0) return [];
  // Pick row count such that tile aspect (containerAspect * rows / cols) is closest to ~1.25
  let bestRows = 2;
  let bestScore = Infinity;
  const maxRows = Math.min(count, 6);
  for (let rows = 2; rows <= maxRows; rows++) {
    const avgCols = count / rows;
    const tileAspect = (containerAspect * rows) / avgCols;
    const score = Math.abs(Math.log(tileAspect / 1.2));
    if (score < bestScore) {
      bestScore = score;
      bestRows = rows;
    }
  }

  const basePerRow = Math.floor(count / bestRows);
  const remainder = count % bestRows;
  const rowCounts: number[] = [];
  for (let r = 0; r < bestRows; r++) {
    rowCounts.push(basePerRow + (r < remainder ? 1 : 0));
  }

  const rects: LayoutRect[] = [];
  const rowH = 1 / bestRows;
  rowCounts.forEach((cols, r) => {
    const colW = 1 / cols;
    for (let c = 0; c < cols; c++) {
      rects.push({ x: c * colW, y: r * rowH, w: colW, h: rowH });
    }
  });
  return rects;
}

export function getLayoutsForCount(count: number, containerAspect = 1.6): CollageLayoutDef[] {
  if (count <= 0) return [];
  if (CURATED_LAYOUTS[count]) {
    return CURATED_LAYOUTS[count];
  }
  return [
    {
      id: `auto-${count}`,
      label: `Auto mosaic (${count})`,
      count,
      rects: buildAutoGridRects(count, containerAspect),
    },
  ];
}

const TALL_DEFAULT_LAYOUT: Record<number, string> = {
  2: 'split-h',
  3: 'top-heavy-3',
  4: 'grid-4',
  5: 'bento-5',
  6: 'grid-6-tall',
};

export function resolveLayout(
  count: number,
  layoutId: string | undefined,
  containerAspect = 1.6
): CollageLayoutDef | null {
  if (count <= 0) return null;
  const options = getLayoutsForCount(count, containerAspect);
  const match = layoutId ? options.find((o) => o.id === layoutId) : undefined;
  if (match) return match;
  if (containerAspect < 0.75) {
    const preferredId = TALL_DEFAULT_LAYOUT[count];
    const tallMatch = preferredId ? options.find((o) => o.id === preferredId) : undefined;
    if (tallMatch) return tallMatch;
  }
  return options[0];
}

export function getNextLayoutId(
  count: number,
  currentLayoutId: string | undefined,
  containerAspect = 1.6
): string | undefined {
  const options = getLayoutsForCount(count, containerAspect);
  if (options.length <= 1) return options[0]?.id;
  const idx = options.findIndex((o) => o.id === currentLayoutId);
  const next = options[(idx + 1) % options.length];
  return next.id;
}

/**
 * Converts normalized rects [0..1] into pixel rects inset by half-gap along internal edges,
 * ensuring outer edges align flush with the matte container.
 */
export function computePixelSlots(
  rects: LayoutRect[],
  containerW: number,
  containerH: number,
  gapPx: number
): Array<{ x: number; y: number; w: number; h: number }> {
  const EPS = 0.002;
  const half = gapPx / 2;
  return rects.map((r) => {
    const leftInset = r.x > EPS ? half : 0;
    const rightInset = r.x + r.w < 1 - EPS ? half : 0;
    const topInset = r.y > EPS ? half : 0;
    const bottomInset = r.y + r.h < 1 - EPS ? half : 0;

    const x = r.x * containerW + leftInset;
    const y = r.y * containerH + topInset;
    const w = Math.max(1, r.w * containerW - leftInset - rightInset);
    const h = Math.max(1, r.h * containerH - topInset - bottomInset);
    return { x, y, w, h };
  });
}

/**
 * Computes the effective aspect ratio of a collage slot inside the given page container.
 */
export function getSlotAspect(rect: LayoutRect, containerAspect: number): number {
  return (rect.w * containerAspect) / rect.h;
}
