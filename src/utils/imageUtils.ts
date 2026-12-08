import React from 'react';

const PLACEHOLDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ecfdf5"/><stop offset="100%" stop-color="#d1fae5"/></linearGradient></defs><rect width="160" height="160" rx="24" fill="url(#bg)"/><rect x="34" y="64" width="92" height="54" rx="12" fill="#16a34a" fill-opacity="0.14" stroke="#16a34a" stroke-width="3"/><path d="M52 64c0-16 12-26 28-26s28 10 28 26" fill="none" stroke="#16a34a" stroke-width="3" stroke-linecap="round"/><path d="M62 84c10-12 24-12 36 0-12 10-26 10-36 0z" fill="#16a34a" fill-opacity="0.75"/><circle cx="80" cy="54" r="7" fill="#22c55e"/></svg>`;

export const DEFAULT_PRODUCT_IMAGE = `data:image/svg+xml;utf8,${encodeURIComponent(PLACEHOLDER_SVG)}`;

export const LEGACY_DEFAULT_BASKET_PATH = '/images/fresh_vegetables_basket_1793434096925.jpg';

export const PRESET_IMAGE_OPTIONS = [
  { label: 'Placeholder (زیرو اسپیس پلیس ہولڈر)', path: '' },
  { label: 'Tomatoes (ٹماٹر)', path: '/images/fresh_lahore_tomatoes_1793434098553.jpg' },
  { label: 'Spinach (پالک)', path: '/images/farm_leafy_spinach_1793434098872.jpg' },
  { label: 'Potato & Onion (آلو پیاز)', path: '/images/fresh_potatoes_onions_1793434099256.jpg' },
];

export interface ProductImageSource {
  imageUrl?: string;
  uploadedImage?: string;
  fallbackImage?: string;
  image?: string;
}

/**
 * Returns true if the image path represents an empty/default placeholder (no custom upload or link).
 */
export function isPlaceholderImage(src?: string | null): boolean {
  if (!src || typeof src !== 'string') return true;
  const trimmed = src.trim();
  if (!trimmed) return true;
  return (
    trimmed === DEFAULT_PRODUCT_IMAGE ||
    trimmed.includes('fresh_vegetables_basket_1793434096925.jpg')
  );
}

const DEFAULT_STOCK_IMAGES = new Set([
  DEFAULT_PRODUCT_IMAGE,
  '/images/fresh_vegetables_basket_1793434096925.jpg',
  '/images/fresh_lahore_tomatoes_1793434098553.jpg',
  '/images/farm_leafy_spinach_1793434098872.jpg',
  '/images/fresh_potatoes_onions_1793434099256.jpg'
]);

export function isCustomUploadedProductImage(img?: string): boolean {
  if (isPlaceholderImage(img)) return false;
  const trimmed = img!.trim();
  return !DEFAULT_STOCK_IMAGES.has(trimmed);
}

/**
 * Returns true if the string holds an embedded raster Base64 data URI (uploaded gallery photo).
 */
export function isBase64DataImage(src?: string | null): boolean {
  if (!src || typeof src !== 'string') return false;
  const trimmed = src.trim();
  return trimmed.startsWith('data:image/') && !trimmed.startsWith('data:image/svg+xml');
}

/**
 * Extracts only an explicitly stored gallery/preset image (returns '' when placeholder-only).
 */
export function getStoredGalleryImage(source?: ProductImageSource | null): string {
  if (!source) return '';
  const candidates = [source.uploadedImage, source.fallbackImage, source.image];
  for (const cand of candidates) {
    if (typeof cand === 'string' && cand.trim() && !isPlaceholderImage(cand)) {
      return getProductImageUrl(cand);
    }
  }
  return '';
}

/**
 * Normalizes any image URL or legacy path (e.g. /src/assets/images/...)
 * into a valid production URL path or lightweight SVG placeholder.
 */
export function getProductImageUrl(src?: string): string {
  if (isPlaceholderImage(src)) {
    return DEFAULT_PRODUCT_IMAGE;
  }

  const trimmed = src!.trim();

  // Data URLs (e.g. base64 uploaded custom images)
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }

  // Full external URLs
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  // Legacy paths starting with /src/assets/images/
  if (trimmed.startsWith('/src/assets/images/')) {
    const filename = trimmed.replace('/src/assets/images/', '');
    return `/images/${filename}`;
  }

  // Paths starting with /assets/images/
  if (trimmed.startsWith('/assets/images/')) {
    const filename = trimmed.replace('/assets/images/', '');
    return `/images/${filename}`;
  }

  return trimmed;
}

/**
 * First-priority URL resolver:
 * 1) `imageUrl` (external link provided by user)
 * 2) `uploadedImage` / `fallbackImage` / `image` (explicitly uploaded gallery photo)
 * 3) Lightweight inline SVG DEFAULT_PRODUCT_IMAGE placeholder (0 DB weight)
 */
export function resolveProductImage(source?: ProductImageSource | string | null): string {
  if (!source) return DEFAULT_PRODUCT_IMAGE;
  if (typeof source === 'string') return getProductImageUrl(source);

  const link = typeof source.imageUrl === 'string' ? source.imageUrl.trim() : '';
  if (link) {
    return getProductImageUrl(link);
  }
  const gallery = getStoredGalleryImage(source);
  return gallery || DEFAULT_PRODUCT_IMAGE;
}

/**
 * Returns the backup uploaded/local image path for when a primary `imageUrl` link fails or is unavailable.
 * Falls back to lightweight SVG placeholder when no gallery image exists.
 */
export function resolveProductFallbackImage(source?: ProductImageSource | null): string {
  if (!source) return DEFAULT_PRODUCT_IMAGE;
  return getStoredGalleryImage(source) || DEFAULT_PRODUCT_IMAGE;
}

/**
 * Safe image error handler:
 * 1) If a primary `imageUrl` failed and a distinct uploaded `fallbackSrc` exists, falls back to the uploaded image first.
 * 2) Otherwise falls back cleanly to lightweight inline SVG DEFAULT_PRODUCT_IMAGE without looping infinitely.
 */
export function handleImageFallback(
  e: React.SyntheticEvent<HTMLImageElement, Event>,
  fallbackSrc?: string
) {
  const target = e.currentTarget;
  if (!target) return;

  const normalizedFallback = fallbackSrc && !isPlaceholderImage(fallbackSrc)
    ? getProductImageUrl(fallbackSrc)
    : '';
  const currentSrc = target.getAttribute('src') || target.src || '';

  if (
    target.dataset.triedFallback !== '1' &&
    normalizedFallback &&
    normalizedFallback !== DEFAULT_PRODUCT_IMAGE &&
    currentSrc !== normalizedFallback &&
    !target.src.endsWith(normalizedFallback)
  ) {
    target.dataset.triedFallback = '1';
    target.src = normalizedFallback;
    return;
  }

  if (target.dataset.triedPlaceholder !== '1') {
    target.dataset.triedPlaceholder = '1';
    target.src = DEFAULT_PRODUCT_IMAGE;
  }
}

/**
 * Compresses and resizes a user-selected image file to fit seamlessly
 * in Firestore (<1MB limit) and render fast on mobile devices.
 */
export function compressImageFile(file: File, maxDimension: number = 640, quality: number = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to load image for compression'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        // Convert to high-quality JPEG data URL
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads a Base64 image data URI to /api/upload-image so it is stored as a static
 * lightweight file path (/uploads/...) instead of bloating Firestore documents.
 * Returns null if the upload endpoint is unreachable.
 */
export async function uploadBase64ToServer(dataUrl: string, filenameHint = 'product'): Promise<string | null> {
  if (!isBase64DataImage(dataUrl)) return null;
  try {
    const res = await fetch('/api/upload-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl, filenameHint })
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (json?.success && typeof json.url === 'string' && json.url.startsWith('/uploads/')) {
      return json.url;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Compresses a user-selected File, uploads it to /api/upload-image so Firestore
 * only stores a tiny ~30 byte path, and gracefully falls back to an ultra-compact
 * thumbnail only when offline.
 */
export async function uploadImageToServerOrCompress(file: File, filenameHint = 'product'): Promise<string> {
  const compressed = await compressImageFile(file, 640, 0.80);
  const uploadedUrl = await uploadBase64ToServer(compressed, filenameHint);
  if (uploadedUrl) {
    return uploadedUrl;
  }
  return compressImageFile(file, 300, 0.60);
}

