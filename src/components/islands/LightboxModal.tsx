import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type TouchEvent as ReactTouchEvent,
} from 'react';
import { CATEGORY_LABELS, type ArtworkCategory } from '../../lib/artworks';
import {
  buildCloudinarySrcSet,
  buildCloudinaryUrl,
} from '../../lib/cloudinary';

export interface GalleryArtwork {
  slug: string;
  title: string;
  dateISO: string;
  formattedDate: string;
  year: number;
  category: ArtworkCategory;
  tags: string[];
  cloudinaryId: string;
  width: number;
  height: number;
  alt: string;
  featured: boolean;
  tools: string[];
  order?: number;
}

interface LightboxModalProps {
  artworks: GalleryArtwork[];
  activeIndex: number;
  onClose: () => void;
  onSelectIndex: (index: number) => void;
}

const SWIPE_THRESHOLD_PX = 48;

export default function LightboxModal({
  artworks,
  activeIndex,
  onClose,
  onSelectIndex,
}: LightboxModalProps) {
  const artwork = artworks[activeIndex];
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const [isZoomed, setIsZoomed] = useState(false);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const dragOriginRef = useRef<{
    pointerX: number;
    pointerY: number;
    panX: number;
    panY: number;
    moved: boolean;
  } | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const total = artworks.length;
  const hasMultiple = total > 1;

  const goPrev = useCallback(() => {
    if (!hasMultiple) return;
    onSelectIndex((activeIndex - 1 + total) % total);
  }, [activeIndex, hasMultiple, onSelectIndex, total]);

  const goNext = useCallback(() => {
    if (!hasMultiple) return;
    onSelectIndex((activeIndex + 1) % total);
  }, [activeIndex, hasMultiple, onSelectIndex, total]);

  const toggleZoom = useCallback(() => {
    setIsZoomed((prev) => {
      if (prev) {
        setPan({ x: 0, y: 0 });
      }
      return !prev;
    });
  }, []);

  // Reset zoom and pan whenever the active artwork changes.
  useEffect(() => {
    setIsZoomed(false);
    setPan({ x: 0, y: 0 });
    setIsDragging(false);
    dragOriginRef.current = null;
  }, [activeIndex]);

  // Lock body scroll and manage initial focus.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  // Global keyboard shortcuts + focus trap inside modal.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrev();
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        goNext();
        return;
      }

      if (event.key === '+' || event.key === '=' || event.key.toLowerCase() === 'z') {
        event.preventDefault();
        toggleZoom();
        return;
      }

      if (event.key === '-' && isZoomed) {
        event.preventDefault();
        setIsZoomed(false);
        setPan({ x: 0, y: 0 });
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goNext, goPrev, isZoomed, onClose, toggleZoom]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isZoomed || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDragging(true);
    dragOriginRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!isZoomed || !origin) return;

    const dx = event.clientX - origin.pointerX;
    const dy = event.clientY - origin.pointerY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      origin.moved = true;
    }

    const maxPan = 420;
    const nextX = Math.max(-maxPan, Math.min(maxPan, origin.panX + dx));
    const nextY = Math.max(-maxPan, Math.min(maxPan, origin.panY + dy));
    setPan({ x: nextX, y: nextY });
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragOriginRef.current) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      setIsDragging(false);
    }
  };

  const handleImageClick = () => {
    if (dragOriginRef.current?.moved) {
      dragOriginRef.current = null;
      return;
    }
    dragOriginRef.current = null;
    toggleZoom();
  };

  const handleTouchStart = (event: ReactTouchEvent<HTMLDivElement>) => {
    if (isZoomed || event.touches.length !== 1) return;
    const touch = event.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: ReactTouchEvent<HTMLDivElement>) => {
    if (isZoomed || !touchStartRef.current || event.changedTouches.length !== 1) {
      touchStartRef.current = null;
      return;
    }

    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy) * 1.25) {
      if (dx > 0) {
        goPrev();
      } else {
        goNext();
      }
    }
  };

  if (!artwork) return null;

  const categoryLabel = CATEGORY_LABELS[artwork.category];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Artwork preview: ${artwork.title}`}
      className="fixed inset-0 z-50 flex flex-col bg-ink/95 text-surface"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4 border-b border-surface/15 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-surface">
            {artwork.title}
          </p>
          <p className="text-xs text-surface/70">
            {categoryLabel} &middot; {artwork.formattedDate}
            {hasMultiple && ` · ${activeIndex + 1} / ${total}`}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleZoom}
            aria-pressed={isZoomed}
            aria-label={isZoomed ? 'Zoom out to fit' : 'Zoom in to inspect detail'}
            className="inline-flex items-center gap-1.5 rounded-md border border-surface/20 bg-surface/10 px-3 py-1.5 text-xs font-medium text-surface transition-colors hover:bg-surface/20"
          >
            {isZoomed ? (
              <>
                <ZoomOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Fit</span>
              </>
            ) : (
              <>
                <ZoomIn className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Zoom</span>
              </>
            )}
          </button>

          <a
            href={`/work/${artwork.slug}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-surface/20 bg-surface/10 px-3 py-1.5 text-xs font-medium text-surface transition-colors hover:bg-surface/20"
          >
            <span>Details</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close lightbox"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-surface/20 bg-surface/10 text-surface transition-colors hover:bg-surface/20"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Stage */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-4 sm:px-14"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
      >
        {hasMultiple && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous artwork"
            className="absolute left-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-surface/20 bg-ink/80 text-surface transition-colors hover:bg-surface/20 sm:left-4"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        )}

        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onClick={handleImageClick}
          className={`flex max-h-full max-w-full items-center justify-center select-none ${
            isZoomed
              ? isDragging
                ? 'cursor-grabbing'
                : 'cursor-grab'
              : 'cursor-zoom-in'
          }`}
          style={{ touchAction: isZoomed ? 'none' : 'pan-y' }}
        >
          <img
            src={buildCloudinaryUrl(artwork.cloudinaryId, 1600)}
            srcSet={buildCloudinarySrcSet(artwork.cloudinaryId)}
            sizes="100vw"
            width={artwork.width}
            height={artwork.height}
            alt={artwork.alt}
            loading="eager"
            decoding="sync"
            draggable={false}
            className="max-h-[calc(100dvh-10rem)] max-w-full rounded-sm object-contain transition-transform duration-200 ease-out"
            style={{
              aspectRatio: `${artwork.width} / ${artwork.height}`,
              transform: isZoomed
                ? `translate3d(${pan.x}px, ${pan.y}px, 0) scale(2)`
                : 'translate3d(0, 0, 0) scale(1)',
              transitionDuration: isDragging ? '0ms' : '200ms',
            }}
          />
        </div>

        {hasMultiple && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Next artwork"
            className="absolute right-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-surface/20 bg-ink/80 text-surface transition-colors hover:bg-surface/20 sm:right-4"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Bottom Metadata Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface/15 px-4 py-2.5 text-xs text-surface/75 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span>Tools: {artwork.tools.join(', ')}</span>
        </div>
        <div className="hidden items-center gap-3 sm:flex">
          <span>Click image or press Z to {isZoomed ? 'reset zoom' : 'zoom'}</span>
          {hasMultiple && <span>&larr; / &rarr; to navigate</span>}
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
