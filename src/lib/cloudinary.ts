export const CLOUDINARY_WIDTHS = [400, 800, 1200, 1600] as const;

export type CloudinaryWidth = (typeof CLOUDINARY_WIDTHS)[number];

const PLACEHOLDER_CLOUD_NAME = 'your_cloud_name';

export function getCloudinaryCloudName(): string {
  const configured = import.meta.env.PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();
  return configured && configured.length > 0 ? configured : PLACEHOLDER_CLOUD_NAME;
}

export function isCloudinaryConfigured(): boolean {
  const configured = import.meta.env.PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();
  return Boolean(configured && configured !== PLACEHOLDER_CLOUD_NAME);
}

function normalizePublicId(publicId: string): string {
  return publicId.trim().replace(/^\/+/, '');
}

/**
 * Builds a Cloudinary delivery URL using the fixed quota-safe width ladder.
 * Allowed widths ONLY: 400, 800, 1200, 1600.
 */
export function buildCloudinaryUrl(
  publicId: string,
  width: CloudinaryWidth = 1200,
): string {
  const cloudName = getCloudinaryCloudName();
  const normalizedId = normalizePublicId(publicId);
  return `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_auto,c_limit,w_${width}/${normalizedId}`;
}

/**
 * Builds a responsive srcset strictly from the fixed 400/800/1200/1600 ladder.
 */
export function buildCloudinarySrcSet(
  publicId: string,
  widths: readonly CloudinaryWidth[] = CLOUDINARY_WIDTHS,
): string {
  return widths
    .map((width) => `${buildCloudinaryUrl(publicId, width)} ${width}w`)
    .join(', ');
}

/**
 * Builds a 1200x630 cropped Open Graph / social preview card URL.
 */
export function buildCloudinaryOgUrl(publicId: string): string {
  const cloudName = getCloudinaryCloudName();
  const normalizedId = normalizePublicId(publicId);
  return `https://res.cloudinary.com/${cloudName}/image/upload/c_fill,g_auto,w_1200,h_630,f_auto,q_auto/${normalizedId}`;
}
