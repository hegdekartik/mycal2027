import React, { useEffect, useRef, useState } from 'react';
import type { PhotoItem } from '../types';
import { getImageDrawTransform } from '../lib/cropMath';

interface CollageImageProps {
  photo: PhotoItem;
  useFullRes?: boolean;
  className?: string;
  alt?: string;
  /** Optional mat background when photo uses fit='contain' */
  matBg?: string;
  /** Optional subtle border radius for the visible photo in fit='contain' mode */
  photoRadius?: string;
}

/**
 * Renders a photo inside a positioned container using the exact same normalized
 * crop, zoom, pan, fit/pad, and rotation math used by the Canvas PDF/PNG exporter.
 */
export const CollageImage: React.FC<CollageImageProps> = React.memo(({
  photo,
  useFullRes = false,
  className = '',
  alt,
  matBg,
  photoRadius,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize((prev) =>
          Math.abs(prev.w - rect.width) > 0.5 || Math.abs(prev.h - rect.height) > 0.5
            ? { w: rect.width, h: rect.height }
            : prev
        );
      }
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const src = useFullRes ? photo.url || photo.thumbUrl : photo.thumbUrl || photo.url;
  const isContain = photo.crop.fit === 'contain';
  const geom =
    size.w > 0 && size.h > 0
      ? getImageDrawTransform(photo.width, photo.height, photo.crop, size.w, size.h)
      : null;

  return (
    <div
      ref={containerRef}
      style={{ backgroundColor: isContain ? matBg ?? 'transparent' : undefined }}
      className={`relative w-full h-full overflow-hidden ${
        isContain ? '' : 'bg-stone-100'
      } ${className}`}
    >
      {src && geom && isContain ? (
        <div
          style={{
            position: 'absolute',
            left: `${geom.boxX}px`,
            top: `${geom.boxY}px`,
            width: `${geom.boxW}px`,
            height: `${geom.boxH}px`,
            overflow: 'hidden',
            borderRadius: photoRadius,
          }}
        >
          <img
            src={src}
            alt={alt ?? photo.fileName}
            draggable={false}
            decoding="async"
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
              userSelect: 'none',
              pointerEvents: 'none',
            }}
          />
        </div>
      ) : src && geom ? (
        <img
          src={src}
          alt={alt ?? photo.fileName}
          draggable={false}
          decoding="async"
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
            userSelect: 'none',
            pointerEvents: 'none',
          }}
        />
      ) : src ? (
        <img
          src={src}
          alt={alt ?? photo.fileName}
          draggable={false}
          decoding="async"
          className={`w-full h-full ${
            isContain ? 'object-contain' : 'object-cover'
          } select-none pointer-events-none`}
        />
      ) : null}
    </div>
  );
});

CollageImage.displayName = 'CollageImage';
