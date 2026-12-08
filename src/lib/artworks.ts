export const ARTWORK_CATEGORIES = [
  'character-design',
  'illustration',
  'animation',
  'study',
] as const;

export type ArtworkCategory = (typeof ARTWORK_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<ArtworkCategory, string> = {
  'character-design': 'Character Design',
  illustration: 'Illustration',
  animation: 'Animation',
  study: 'Studies',
};

export interface SortableArtwork {
  data: {
    date: Date;
    order?: number;
  };
}

/**
 * Sorts artworks by optional manual pin (`order` ascending),
 * then by `date` descending (newest first).
 */
export function sortArtworks<T extends SortableArtwork>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => {
    const orderA = a.data.order ?? Number.POSITIVE_INFINITY;
    const orderB = b.data.order ?? Number.POSITIVE_INFINITY;
    if (orderA !== orderB) {
      return orderA - orderB;
    }
    return b.data.date.getTime() - a.data.date.getTime();
  });
}

export function formatArtworkDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
  }).format(date);
}
