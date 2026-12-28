import React from 'react';
import { Crop } from 'lucide-react';
import type { CalendarSettings, MonthData, PhotoItem } from '../types';
import {
  getCollageContainerRect,
  getLandscapeCalendarRect,
  getMonthGrid,
  MONTH_NAMES,
  MONTH_SHORT,
  PAGE_FORMATS,
  PAPER_THEMES,
  YEAR,
} from '../lib/calendar2027';
import { getSlotAspect, resolveLayout } from '../lib/collageLayouts';
import { getMonthPalette, hexToRgba } from '../lib/colorExtract';
import { CollageImage } from './CollageImage';

interface CalendarPagePreviewProps {
  month: MonthData;
  photos: PhotoItem[];
  settings: CalendarSettings;
  className?: string;
  onPhotoClick?: (photo: PhotoItem, slotAspect: number, slotLabel: string) => void;
}

/**
 * Shared atmospheric color wash layer (Instagram-style soft radial blobs OR artisanal
 * painterly brush strokes) derived from the month's extracted photo palette.
 */
const BackdropArtwork: React.FC<{
  style: CalendarSettings['backdropStyle'];
  palette: [string, string, string];
  isDarkTheme: boolean;
  isCover?: boolean;
}> = ({ style, palette, isDarkTheme, isCover = false }) => {
  if (style === 'none') return null;

  const [primary, secondary, accent] = palette;

  if (style === 'splash') {
    const a1 = isDarkTheme ? 0.34 : 0.28;
    const a2 = isDarkTheme ? 0.28 : 0.24;
    const a3 = isDarkTheme ? 0.22 : 0.18;

    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          background: [
            `radial-gradient(ellipse 78% 48% at 14% ${isCover ? '10%' : '8%'}, ${hexToRgba(primary, a1)} 0%, transparent 72%)`,
            `radial-gradient(ellipse 72% 46% at 88% ${isCover ? '22%' : '46%'}, ${hexToRgba(secondary, a2)} 0%, transparent 72%)`,
            `radial-gradient(ellipse 68% 42% at 22% ${isCover ? '86%' : '82%'}, ${hexToRgba(accent, a3)} 0%, transparent 70%)`,
          ].join(', '),
        }}
      />
    );
  }

  // Artisanal painterly brush strokes
  const strokeA1 = isDarkTheme ? 0.26 : 0.2;
  const strokeA2 = isDarkTheme ? 0.2 : 0.16;
  const strokeA3 = isDarkTheme ? 0.16 : 0.12;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 w-full h-full"
    >
      {/* Sweeping upper diagonal watercolor stroke behind collage top-left */}
      <path
        d="M -60 110 C 180 40, 420 190, 740 85 C 860 45, 960 70, 1060 30 L 1060 210 C 890 250, 740 190, 520 260 C 290 330, 110 210, -60 265 Z"
        fill={hexToRgba(primary, strokeA1)}
      />
      {/* Organic mid brush swipe anchoring the month header zone */}
      <path
        d={
          isCover
            ? 'M -50 280 C 170 235, 360 330, 630 255 C 810 205, 930 260, 1050 230 L 1050 318 C 860 355, 690 290, 470 350 C 260 405, 110 340, -50 375 Z'
            : 'M -40 535 C 180 485, 380 570, 640 508 C 820 465, 930 515, 1050 485 L 1050 615 C 870 648, 700 582, 480 638 C 250 692, 95 620, -40 652 Z'
        }
        fill={hexToRgba(secondary, strokeA2)}
      />
      {/* Delicate dry-brush accent dab along bottom corner */}
      <path
        d="M 420 905 C 600 845, 790 925, 1060 850 L 1060 955 C 850 1005, 650 935, 430 980 Z"
        fill={hexToRgba(accent, strokeA3)}
      />
    </svg>
  );
};

export const CalendarPagePreview: React.FC<CalendarPagePreviewProps> = React.memo(({
  month,
  photos,
  settings,
  className = '',
  onPhotoClick,
}) => {
  const format = PAGE_FORMATS[settings.format];
  const theme = PAPER_THEMES[settings.theme];
  const isDarkTheme = settings.theme === 'midnight';
  const palette = getMonthPalette(photos, theme);
  const grid = getMonthGrid(month.monthIndex, settings.weekStart);
  const landscapeFrame = settings.landscapeFrame ?? '9:16';
  const collageRect = getCollageContainerRect(format, landscapeFrame);
  const layout = resolveLayout(photos.length, month.layoutId, collageRect.aspect);

  const isLandscape = format.id === 'landscape';
  const isLandscape4x5 = isLandscape && landscapeFrame === '4:5';
  const isMobile = format.id === 'mobile';
  const landscapeCalRect = isLandscape ? getLandscapeCalendarRect(format, landscapeFrame) : null;
  const isSingleContain = photos.length === 1 && photos[0]?.crop.fit === 'contain';

  const marginPctX = (collageRect.x / format.width) * 100;
  const marginPctY = ((landscapeCalRect ? landscapeCalRect.margin : collageRect.y) / format.height) * 100;
  const bottomMarginPctY = isLandscape
    ? marginPctY
    : marginPctY * (isMobile ? 1.85 : 1.6);
  const innerWidthPx = format.width - collageRect.x * 2;
  const innerHeightPx = format.height - (landscapeCalRect ? landscapeCalRect.margin * 2 : collageRect.y * 2);
  const collageWidthPct = (collageRect.w / innerWidthPx) * 100;
  const collageHeightPct = isLandscape
    ? (collageRect.h / innerHeightPx) * 100
    : format.collageHeightRatio * 100;
  const landscapeGapCqw = landscapeCalRect
    ? (landscapeCalRect.gap / format.width) * 100
    : 0;
  const gapPx = settings.showGapBorders ? 3 : 0;

  const specialDates = [...month.specialDates]
    .filter((sd) => sd.label.trim().length > 0)
    .sort((a, b) => a.day - b.day);
  const specialMap = new Map<number, string>();
  for (const sd of specialDates) {
    specialMap.set(sd.day, sd.label.trim());
  }

  // Responsive container-query typography tuned for effortless legibility
  const titleSize = isMobile
    ? '8.4cqw'
    : isLandscape4x5
    ? '4.6cqw'
    : isLandscape
    ? '5.3cqw'
    : '6.6cqw';
  const yearSize = isMobile ? '3.3cqw' : isLandscape4x5 ? '1.95cqw' : isLandscape ? '2.15cqw' : '2.7cqw';
  const captionSize = isMobile ? '2.8cqw' : isLandscape4x5 ? '1.65cqw' : isLandscape ? '1.8cqw' : '2.2cqw';
  const weekdaySize = isMobile ? '2.3cqw' : isLandscape4x5 ? '1.25cqw' : isLandscape ? '1.42cqw' : '1.9cqw';
  const daySize = isMobile
    ? grid.weeks.length === 6
      ? '3.9cqw'
      : '4.2cqw'
    : isLandscape4x5
    ? grid.weeks.length === 6
      ? '2.05cqw'
      : '2.25cqw'
    : isLandscape
    ? grid.weeks.length === 6
      ? '2.3cqw'
      : '2.5cqw'
    : grid.weeks.length === 6
    ? '2.9cqw'
    : '3.2cqw';
  const totalLegendChars = specialDates.reduce((sum, sd) => sum + sd.label.trim().length + 4, 0);
  const legendScale = totalLegendChars > 180 ? 0.8 : totalLegendChars > 90 ? 0.9 : 1;
  const baseLegendCqw = isMobile ? 2.5 : isLandscape4x5 ? 1.25 : isLandscape ? 1.4 : 1.75;
  const legendSize = `${(baseLegendCqw * legendScale).toFixed(2)}cqw`;

  return (
    <div
      className={`relative w-full overflow-hidden select-none shadow-sm border border-black/8 ${className}`}
      style={{
        aspectRatio: format.cssAspect,
        backgroundColor: theme.pageBg,
        color: theme.ink,
        containerType: 'inline-size',
      }}
    >
      {/* Photo-average Color Splash or Brush Stroke layer */}
      <BackdropArtwork
        style={settings.backdropStyle}
        palette={palette}
        isDarkTheme={isDarkTheme}
      />

      <div
        className={`absolute flex ${isLandscape ? 'flex-row items-stretch' : 'flex-col'}`}
        style={{
          left: `${marginPctX}%`,
          right: `${marginPctX}%`,
          top: `${marginPctY}%`,
          bottom: `${bottomMarginPctY}%`,
          gap: isLandscape ? `${landscapeGapCqw}cqw` : undefined,
        }}
      >
        {/* Collage zone */}
        <div
          className="relative shrink-0 overflow-hidden"
          style={{
            width: isLandscape ? `${collageWidthPct}%` : '100%',
            height: `${collageHeightPct}%`,
            alignSelf: isLandscape ? 'center' : undefined,
            borderRadius: settings.showGapBorders && !isSingleContain ? '1.6cqw' : '0px',
            backgroundColor: photos.length === 0 ? theme.emptySlotBg : 'transparent',
            border: photos.length === 0 ? `1px solid ${theme.rule}` : 'none',
            boxShadow:
              photos.length > 0 && !isSingleContain && settings.backdropStyle !== 'none'
                ? `0 1.6cqw 3.4cqw ${hexToRgba(palette[0], isDarkTheme ? 0.35 : 0.22)}`
                : undefined,
          }}
        >
          {photos.length === 0 || !layout ? (
            <div className="w-full h-full flex flex-col items-center justify-center px-[2cqw] text-center">
              <span
                className="font-serif font-normal leading-none tracking-[-0.03em]"
                style={{
                  fontSize: isMobile ? '22cqw' : isLandscape ? '11.5cqw' : '16cqw',
                  color: theme.subtle,
                  opacity: 0.65,
                }}
              >
                {String(month.monthIndex + 1).padStart(2, '0')}
              </span>
              <span
                className="mt-[1.2cqw] font-medium uppercase tracking-[0.22em]"
                style={{
                  fontSize: isMobile ? '2.8cqw' : isLandscape ? '1.65cqw' : '2.3cqw',
                  color: theme.muted,
                }}
              >
                {grid.name} {YEAR}
              </span>
            </div>
          ) : (
            layout.rects.map((rect, idx) => {
              const photo = photos[idx];
              if (!photo) return null;
              const eps = 0.002;
              const half = gapPx / 2;
              const leftInset = rect.x > eps ? half : 0;
              const rightInset = rect.x + rect.w < 1 - eps ? half : 0;
              const topInset = rect.y > eps ? half : 0;
              const bottomInset = rect.y + rect.h < 1 - eps ? half : 0;
              const tileStyle: React.CSSProperties = {
                position: 'absolute',
                left: `calc(${rect.x * 100}% + ${leftInset}px)`,
                top: `calc(${rect.y * 100}% + ${topInset}px)`,
                width: `calc(${rect.w * 100}% - ${leftInset + rightInset}px)`,
                height: `calc(${rect.h * 100}% - ${topInset + bottomInset}px)`,
                borderRadius: settings.showGapBorders ? '1cqw' : '0px',
                overflow: 'hidden',
              };

              if (onPhotoClick) {
                const slotAspect = getSlotAspect(rect, collageRect.aspect);
                return (
                  <button
                    key={photo.id}
                    type="button"
                    style={tileStyle}
                    onClick={() =>
                      onPhotoClick(
                        photo,
                        slotAspect,
                        `${MONTH_NAMES[month.monthIndex]} · Photo ${idx + 1}`
                      )
                    }
                    aria-label={`Adjust crop for ${MONTH_NAMES[month.monthIndex]} photo ${idx + 1}`}
                    className="group/prevtile focus-visible:z-10"
                  >
                    <CollageImage
                      photo={photo}
                      photoRadius={settings.showGapBorders ? '1cqw' : undefined}
                    />
                    <span className="absolute inset-0 bg-black/0 group-hover/prevtile:bg-black/30 transition-colors flex items-center justify-center pointer-events-none">
                      <span className="opacity-0 group-hover/prevtile:opacity-100 transition-opacity px-2.5 py-1 rounded-full bg-black/70 text-white text-[10px] font-medium inline-flex items-center gap-1 backdrop-blur-xs">
                        <Crop className="w-2.5 h-2.5" />
                        Crop
                      </span>
                    </span>
                  </button>
                );
              }

              return (
                <div key={photo.id} style={tileStyle}>
                  <CollageImage
                    photo={photo}
                    photoRadius={settings.showGapBorders ? '1cqw' : undefined}
                  />
                </div>
              );
            })
          )}
        </div>

        {/* Calendar zone */}
        <div
          className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden"
          style={{ paddingTop: isMobile ? '4.8cqw' : isLandscape ? '1.2cqw' : '3.2cqw' }}
        >
          {/* Month Title Row */}
          <div className="flex items-baseline justify-between gap-2 shrink-0">
            <div className="flex items-baseline gap-[1.8cqw] min-w-0">
              <span
                className="font-serif font-bold leading-[0.98] tracking-[-0.025em] shrink-0"
                style={{ fontSize: titleSize, color: theme.ink }}
              >
                {grid.name}
              </span>
            </div>
            <span
              className="cal-num font-medium tracking-[0.12em] shrink-0 leading-none"
              style={{
                fontSize: yearSize,
                color: settings.backdropStyle !== 'none' && photos.length > 0 ? palette[2] : theme.accent,
              }}
            >
              {YEAR}
            </span>
          </div>

          {/* Caption on its own delicate line */}
          {month.caption.trim() && (
            <p
              className="font-serif font-normal italic truncate shrink-0 leading-tight"
              style={{
                fontSize: captionSize,
                color: theme.muted,
                marginTop: isLandscape ? '0.7cqw' : '0.9cqw',
              }}
            >
              {month.caption.trim()}
            </p>
          )}

          {/* Accent hairline divider */}
          <div
            className="relative w-full shrink-0"
            style={{
              height: '1px',
              backgroundColor: theme.rule,
              marginTop: isMobile ? '2.4cqw' : isLandscape ? '1.5cqw' : '1.6cqw',
              marginBottom: isMobile ? '3cqw' : isLandscape ? '1.8cqw' : '1.8cqw',
            }}
          >
            <div
              className="absolute left-0 top-0"
              style={{
                width: isMobile ? '12%' : '8%',
                height: '2px',
                backgroundColor:
                  settings.backdropStyle !== 'none' && photos.length > 0 ? palette[2] : theme.accent,
              }}
            />
          </div>

          {/* Weekday headers */}
          <div
            className="grid shrink-0 items-center"
            style={{
              gridTemplateColumns: settings.showWeekNumbers
                ? '0.46fr repeat(7, 1fr)'
                : 'repeat(7, 1fr)',
              marginBottom: isMobile ? '1.6cqw' : isLandscape ? '1cqw' : '1cqw',
            }}
          >
            {settings.showWeekNumbers && <span />}
            {grid.weekdays.map((wd, col) => {
              const weekdayNum = (col + settings.weekStart) % 7;
              const isWeekend = weekdayNum === 0 || weekdayNum === 6;
              return (
                <span
                  key={wd}
                  className="font-medium uppercase text-center leading-none tracking-[0.14em]"
                  style={{
                    fontSize: weekdaySize,
                    color: isWeekend
                      ? settings.backdropStyle !== 'none' && photos.length > 0
                        ? palette[2]
                        : theme.accent
                      : theme.muted,
                  }}
                >
                  {isMobile ? wd.slice(0, 1) : wd}
                </span>
              );
            })}
          </div>

          {/* Weeks */}
          <div
            className="flex-1 grid min-h-0"
            style={{
              gridTemplateRows: `repeat(${grid.weeks.length}, minmax(0, 1fr))`,
            }}
          >
            {grid.weeks.map((week, rowIdx) => (
              <div
                key={rowIdx}
                className="grid items-center min-h-0 overflow-hidden"
                style={{
                  gridTemplateColumns: settings.showWeekNumbers
                    ? '0.46fr repeat(7, 1fr)'
                    : 'repeat(7, 1fr)',
                  borderTop: `1px solid color-mix(in srgb, ${theme.ink} ${
                    rowIdx === 0 ? '20%' : '13%'
                  }, transparent)`,
                  borderBottom:
                    rowIdx === grid.weeks.length - 1
                      ? `1px solid color-mix(in srgb, ${theme.ink} 13%, transparent)`
                      : 'none',
                }}
              >
                {settings.showWeekNumbers && (
                  <span
                    className="cal-num font-medium leading-none text-left"
                    style={{
                      fontSize: isMobile ? '1.75cqw' : isLandscape ? '1.05cqw' : '1.35cqw',
                      color: theme.subtle,
                    }}
                  >
                    W{String(grid.weekNumbers[rowIdx]).padStart(2, '0')}
                  </span>
                )}
                {week.map((cell, colIdx) => {
                  const special = cell.day ? specialMap.get(cell.day) : undefined;
                  return (
                    <div
                      key={colIdx}
                      className="min-w-0 h-full flex items-center justify-center px-[0.3cqw] py-[0.5cqw]"
                    >
                      {cell.day !== null && (
                        <span
                          className="cal-num leading-none inline-flex items-center justify-center shrink-0"
                          style={{
                            fontSize: daySize,
                            fontWeight: special ? 600 : 400,
                            color: special
                              ? theme.pageBg
                              : cell.isWeekend
                              ? theme.weekend
                              : theme.ink,
                            backgroundColor: special ? theme.accent : 'transparent',
                            minWidth: special
                              ? isMobile
                                ? '5.9cqw'
                                : isLandscape4x5
                                ? '3.3cqw'
                                : isLandscape
                                ? '3.6cqw'
                                : '4.4cqw'
                              : undefined,
                            height: special
                              ? isMobile
                                ? '5.9cqw'
                                : isLandscape4x5
                                ? '3.3cqw'
                                : isLandscape
                                ? '3.6cqw'
                                : '4.4cqw'
                              : undefined,
                            borderRadius: special ? '9999px' : undefined,
                          }}
                        >
                          {cell.day}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Highlighted dates legend */}
          {specialDates.length > 0 && (
            <div
              className="shrink-0 flex flex-wrap items-baseline"
              style={{
                paddingTop: isMobile ? '2.4cqw' : isLandscape ? '1.1cqw' : '1.5cqw',
                columnGap: isMobile ? '3.2cqw' : isLandscape ? '1.6cqw' : '2.2cqw',
                rowGap: isMobile ? '1.2cqw' : isLandscape ? '0.6cqw' : '0.8cqw',
              }}
            >
              {specialDates.map((sd) => (
                <span
                  key={sd.day}
                  className="leading-[1.32] break-words max-w-full"
                  style={{ fontSize: legendSize }}
                >
                  <span
                    aria-hidden="true"
                    className="inline-block rounded-full align-middle"
                    style={{
                      width: '0.46em',
                      height: '0.46em',
                      marginRight: '0.4em',
                      marginBottom: '0.12em',
                      backgroundColor: theme.accent,
                    }}
                  />
                  <span className="cal-num font-semibold" style={{ color: theme.accent }}>
                    {sd.day}:
                  </span>{' '}
                  <span className="font-normal" style={{ color: theme.ink }}>
                    {sd.label.trim()}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

CalendarPagePreview.displayName = 'CalendarPagePreview';

interface CoverPagePreviewProps {
  photosByMonth: PhotoItem[][];
  settings: CalendarSettings;
  className?: string;
}

export const CoverPagePreview: React.FC<CoverPagePreviewProps> = React.memo(({
  photosByMonth,
  settings,
  className = '',
}) => {
  const format = PAGE_FORMATS[settings.format];
  const theme = PAPER_THEMES[settings.theme];
  const isDarkTheme = settings.theme === 'midnight';
  const coverPhotos = photosByMonth.map((arr) => arr[0]).filter(Boolean);
  const coverPalette = getMonthPalette(coverPhotos, theme);
  const isLandscape = format.width > format.height;
  const isMobile = format.id === 'mobile';
  const cols = isLandscape ? 6 : isMobile ? 3 : 4;
  const rows = isLandscape ? 2 : isMobile ? 4 : 3;

  return (
    <div
      className={`relative w-full overflow-hidden select-none shadow-sm border border-black/8 ${className}`}
      style={{
        aspectRatio: format.cssAspect,
        backgroundColor: theme.pageBg,
        color: theme.ink,
        containerType: 'inline-size',
      }}
    >
      <BackdropArtwork
        style={settings.backdropStyle}
        palette={coverPalette}
        isDarkTheme={isDarkTheme}
        isCover
      />

      <div className="absolute inset-[6.5%] flex flex-col">
        <div
          className="text-center shrink-0 min-w-0"
          style={{
            paddingTop: isMobile ? '6cqw' : '2cqw',
            paddingBottom: isMobile ? '6.5cqw' : '3.5cqw',
          }}
        >
          <p
            className="font-serif font-bold leading-[0.94] tracking-[-0.03em]"
            style={{
              fontSize: isMobile ? '22cqw' : isLandscape ? '10.5cqw' : '14cqw',
              color: theme.ink,
            }}
          >
            {YEAR}
          </p>
          <p
            className="font-semibold tracking-[-0.01em] mt-[1.6cqw] truncate"
            style={{
              fontSize: isMobile ? '4cqw' : '2.5cqw',
              color: theme.ink,
            }}
          >
            {settings.title.trim() || `Our ${YEAR}`}
          </p>
          {settings.subtitle.trim() && (
            <p
              className="font-serif italic mt-[0.8cqw] truncate"
              style={{
                fontSize: isMobile ? '2.9cqw' : '1.8cqw',
                color: theme.muted,
              }}
            >
              {settings.subtitle.trim()}
            </p>
          )}
        </div>

        <div
          className="flex-1 grid min-h-0"
          style={{
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gridTemplateRows: `repeat(${rows}, 1fr)`,
            gap: isMobile ? '2.2cqw' : '1.5cqw',
          }}
        >
          {MONTH_SHORT.map((short, m) => {
            const first = photosByMonth[m]?.[0];
            return (
              <div
                key={short}
                className="relative overflow-hidden"
                style={{
                  borderRadius: isMobile ? '1.6cqw' : '0.8cqw',
                  backgroundColor: first ? 'transparent' : theme.emptySlotBg,
                  border: first ? 'none' : `1px solid ${theme.rule}`,
                }}
              >
                {first ? (
                  <CollageImage photo={first} />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <span
                      className="font-serif font-normal tracking-[-0.02em]"
                      style={{
                        fontSize: isMobile ? '6.5cqw' : '3.4cqw',
                        color: theme.subtle,
                        opacity: 0.65,
                      }}
                    >
                      {String(m + 1).padStart(2, '0')}
                    </span>
                  </div>
                )}
                <div
                  className="absolute inset-x-0 bottom-0 px-[1.4cqw] pb-[1cqw] pt-[3cqw]"
                  style={{
                    background: first
                      ? 'linear-gradient(to top, rgba(0,0,0,0.62), transparent)'
                      : 'none',
                  }}
                >
                  <span
                    className="uppercase font-semibold tracking-[0.14em]"
                    style={{
                      fontSize: isMobile ? '2.1cqw' : '1.3cqw',
                      color: first ? '#FFFFFF' : theme.muted,
                    }}
                  >
                    {short}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});

CoverPagePreview.displayName = 'CoverPagePreview';
