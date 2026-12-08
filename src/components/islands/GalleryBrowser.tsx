import { ArrowUpRight, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ARTWORK_CATEGORIES,
  CATEGORY_LABELS,
  type ArtworkCategory,
} from '../../lib/artworks';
import {
  buildCloudinarySrcSet,
  buildCloudinaryUrl,
} from '../../lib/cloudinary';
import type { GalleryArtwork } from './LightboxModal';

const LightboxModal = lazy(() => import('./LightboxModal'));

type CategoryFilter = 'all' | ArtworkCategory;
type SortOption = 'curated' | 'newest' | 'oldest';

interface GalleryBrowserProps {
  artworks: GalleryArtwork[];
}

function isValidCategory(value: string | null): value is ArtworkCategory {
  return (
    value !== null &&
    (ARTWORK_CATEGORIES as readonly string[]).includes(value)
  );
}

function isValidSort(value: string | null): value is SortOption {
  return value === 'curated' || value === 'newest' || value === 'oldest';
}

export default function GalleryBrowser({ artworks }: GalleryBrowserProps) {
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>('all');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('curated');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [hasInitializedUrl, setHasInitializedUrl] = useState(false);

  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of artworks) {
      for (const tag of item.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag);
  }, [artworks]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: artworks.length,
      'character-design': 0,
      illustration: 0,
      animation: 0,
      study: 0,
    };
    for (const item of artworks) {
      counts[item.category] += 1;
    }
    return counts;
  }, [artworks]);

  const readStateFromUrl = useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    const catParam = params.get('category');
    const tagParam = params.get('tag');
    const sortParam = params.get('sort');

    setSelectedCategory(isValidCategory(catParam) ? catParam : 'all');
    setSelectedTag(tagParam && allTags.includes(tagParam) ? tagParam : null);
    setSortBy(isValidSort(sortParam) ? sortParam : 'curated');
  }, [allTags]);

  // Sync from URL on mount, browser navigation, and Astro ClientRouter page loads.
  useEffect(() => {
    readStateFromUrl();
    setHasInitializedUrl(true);

    const handleLocationSync = () => {
      readStateFromUrl();
    };

    window.addEventListener('popstate', handleLocationSync);
    document.addEventListener('astro:page-load', handleLocationSync);
    return () => {
      window.removeEventListener('popstate', handleLocationSync);
      document.removeEventListener('astro:page-load', handleLocationSync);
    };
  }, [readStateFromUrl]);

  // Write filter/sort state back to URL query params so views are shareable.
  useEffect(() => {
    if (!hasInitializedUrl) return;

    const params = new URLSearchParams();
    if (selectedCategory !== 'all') {
      params.set('category', selectedCategory);
    }
    if (selectedTag) {
      params.set('tag', selectedTag);
    }
    if (sortBy !== 'curated') {
      params.set('sort', sortBy);
    }

    const query = params.toString();
    const nextUrl = query
      ? `${window.location.pathname}?${query}${window.location.hash}`
      : `${window.location.pathname}${window.location.hash}`;

    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [hasInitializedUrl, selectedCategory, selectedTag, sortBy]);

  const filteredArtworks = useMemo(() => {
    const matches = artworks.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (selectedTag && !item.tags.includes(selectedTag)) {
        return false;
      }
      return true;
    });

    if (sortBy === 'newest') {
      return [...matches].sort(
        (a, b) => Date.parse(b.dateISO) - Date.parse(a.dateISO),
      );
    }

    if (sortBy === 'oldest') {
      return [...matches].sort(
        (a, b) => Date.parse(a.dateISO) - Date.parse(b.dateISO),
      );
    }

    return matches;
  }, [artworks, selectedCategory, selectedTag, sortBy]);

  // Clamp or close lightbox if filters change.
  useEffect(() => {
    if (lightboxIndex !== null && lightboxIndex >= filteredArtworks.length) {
      setLightboxIndex(null);
    }
  }, [filteredArtworks.length, lightboxIndex]);

  const hasActiveFilters =
    selectedCategory !== 'all' || selectedTag !== null || sortBy !== 'curated';

  const resetFilters = () => {
    setSelectedCategory('all');
    setSelectedTag(null);
    setSortBy('curated');
  };

  const openLightbox = (index: number, trigger: HTMLButtonElement) => {
    lastTriggerRef.current = trigger;
    setLightboxIndex(index);
  };

  const closeLightbox = useCallback(() => {
    setLightboxIndex(null);
    requestAnimationFrame(() => {
      lastTriggerRef.current?.focus();
    });
  }, []);

  return (
    <section
      id="gallery"
      aria-labelledby="gallery-heading"
      className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8"
    >
      {/* Header & Sort Bar */}
      <div className="flex flex-col gap-4 border-b border-border pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2
              id="gallery-heading"
              className="text-xl font-semibold tracking-tight text-ink sm:text-2xl"
            >
              Selected Works
            </h2>
            <p className="mt-1 text-sm text-ink-muted" aria-live="polite">
              Showing {filteredArtworks.length} of {artworks.length}{' '}
              {artworks.length === 1 ? 'piece' : 'pieces'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-ink-muted hover:text-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}

            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only">Sort artworks</span>
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value as SortOption)}
                className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink-muted"
              >
                <option value="curated">Sort: Curated</option>
                <option value="newest">Sort: Newest</option>
                <option value="oldest">Sort: Oldest</option>
              </select>
            </label>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div
          role="group"
          aria-label="Filter artworks by category"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={selectedCategory === 'all'}
            onClick={() => setSelectedCategory('all')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
              selectedCategory === 'all'
                ? 'bg-accent text-accent-foreground'
                : 'border border-border bg-surface text-ink-muted hover:border-ink-muted hover:text-ink'
            }`}
          >
            All <span className="ml-1 opacity-70">{categoryCounts.all}</span>
          </button>

          {ARTWORK_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(category)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                  active
                    ? 'bg-accent text-accent-foreground'
                    : 'border border-border bg-surface text-ink-muted hover:border-ink-muted hover:text-ink'
                }`}
              >
                {CATEGORY_LABELS[category]}{' '}
                <span className="ml-1 opacity-70">
                  {categoryCounts[category]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tag Filter Pills */}
        {allTags.length > 0 && (
          <div
            role="group"
            aria-label="Filter artworks by tag"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="mr-1 text-xs font-medium text-ink-muted">
              Tags:
            </span>
            {allTags.map((tag) => {
              const active = selectedTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedTag(active ? null : tag)}
                  className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
                    active
                      ? 'bg-accent text-accent-foreground'
                      : 'border border-border bg-surface text-ink-muted hover:border-ink-muted hover:text-ink'
                  }`}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Responsive Artwork Grid (1 col mobile / 2 col tablet / 3 col desktop) */}
      {filteredArtworks.length === 0 ? (
        <div className="mt-10 rounded-lg border border-border bg-surface px-6 py-12 text-center">
          <p className="text-sm font-medium text-ink">
            No artworks match the current filter combination.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Show all artworks</span>
          </button>
        </div>
      ) : (
        <ul className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredArtworks.map((artwork, index) => {
            const categoryLabel = CATEGORY_LABELS[artwork.category];
            const primaryTool = artwork.tools[0] ?? categoryLabel;

            return (
              <li
                key={artwork.slug}
                className="group relative overflow-hidden rounded-lg border border-border bg-surface"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface">
                  <button
                    type="button"
                    onClick={(event) =>
                      openLightbox(index, event.currentTarget)
                    }
                    aria-label={`Inspect ${artwork.title} in lightbox`}
                    className="block h-full w-full text-left focus-visible:outline-offset-[-2px]"
                  >
                    <img
                      src={buildCloudinaryUrl(artwork.cloudinaryId, 800)}
                      srcSet={buildCloudinarySrcSet(artwork.cloudinaryId)}
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      width={artwork.width}
                      height={artwork.height}
                      alt={artwork.alt}
                      loading="lazy"
                      decoding="async"
                      style={{ viewTransitionName: `artwork-${artwork.slug}` }}
                      className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.015] group-focus-within:scale-[1.015]"
                    />

                    {/* Crisp hover/focus bottom caption reveal (no layout shift) */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col justify-end bg-gradient-to-t from-ink/85 via-ink/50 to-transparent px-4 pt-10 pb-3.5 text-surface opacity-0 transition-opacity duration-200 ease-out group-hover:opacity-100 group-focus-within:opacity-100">
                      <p className="truncate text-sm font-medium text-surface">
                        {artwork.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-surface/80">
                        {artwork.year} &middot; {categoryLabel} &middot;{' '}
                        {primaryTool}
                      </p>
                    </div>
                  </button>

                  <a
                    href={`/work/${artwork.slug}`}
                    aria-label={`Open detail page for ${artwork.title}`}
                    className="absolute top-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full border border-border/80 bg-surface/90 text-ink opacity-0 transition-opacity duration-150 ease-out hover:bg-surface group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
                  >
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Lazy-loaded Lightbox Modal (only modal in application) */}
      {lightboxIndex !== null && (
        <Suspense fallback={null}>
          <LightboxModal
            artworks={filteredArtworks}
            activeIndex={lightboxIndex}
            onClose={closeLightbox}
            onSelectIndex={setLightboxIndex}
          />
        </Suspense>
      )}
    </section>
  );
}
