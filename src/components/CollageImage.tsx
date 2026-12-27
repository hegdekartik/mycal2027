import React, { useEffect, useRef, useState } from 'react';
import type { PhotoItem } from '../types';
import { getImageDrawTransform } from '../lib/cropMath';

interface CollageImageProps {
  photo: PhotoItem;
  useFullRes?: boolean;
  className?: string;
  alt?: string;
}

/**
 * Renders a photo inside a positioned container using the exact same normalized
 * crop, zoom, pan, and rotation math used by the Canvas PDF/PNG exporter.
 */
export const CollageImage: React.FC<CollageImageProps> = React.memo(({
  photo,
  useFullRes = false,
  className = '',
  alt,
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
  const geom =
    size.w > 0 && size.h > 0
      ? getImageDrawTransform(photo.width, photo.height, photo.crop, size.w, size.h)
      : null;

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden bg-stone-100 ${className}`}
    >
      {src && geom ? (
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
          className="w-full h-full object-cover select-none pointer-events-none"
        />
      ) : null}
    </div>
  );
});

CollageImage.displayName = 'CollageImage';
