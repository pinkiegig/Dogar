import React from 'react';

export const DEFAULT_PRODUCT_IMAGE = '/images/fresh_vegetables_basket_1793434096925.jpg';

export const PRESET_IMAGE_OPTIONS = [
  { label: 'Basket (سبزی ٹوکری)', path: '/images/fresh_vegetables_basket_1793434096925.jpg' },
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
 * Normalizes any image URL or legacy path (e.g. /src/assets/images/...)
 * into a valid production URL path.
 */
export function getProductImageUrl(src?: string): string {
  if (!src || typeof src !== 'string' || !src.trim()) {
    return DEFAULT_PRODUCT_IMAGE;
  }

  const trimmed = src.trim();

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
 * 2) `uploadedImage` / `fallbackImage` / `image` (uploaded photo)
 * 3) DEFAULT_PRODUCT_IMAGE
 */
export function resolveProductImage(source?: ProductImageSource | string | null): string {
  if (!source) return DEFAULT_PRODUCT_IMAGE;
  if (typeof source === 'string') return getProductImageUrl(source);

  const link = typeof source.imageUrl === 'string' ? source.imageUrl.trim() : '';
  if (link) {
    return getProductImageUrl(link);
  }
  return getProductImageUrl(source.uploadedImage || source.fallbackImage || source.image);
}

/**
 * Returns the backup uploaded/local image path for when a primary `imageUrl` link fails or is unavailable.
 */
export function resolveProductFallbackImage(source?: ProductImageSource | null): string {
  if (!source) return DEFAULT_PRODUCT_IMAGE;
  return getProductImageUrl(source.uploadedImage || source.fallbackImage || source.image);
}

/**
 * Safe image error handler:
 * 1) If a primary `imageUrl` failed and a distinct uploaded `fallbackSrc` exists, falls back to the uploaded image first.
 * 2) Otherwise falls back cleanly to DEFAULT_PRODUCT_IMAGE without looping infinitely.
 */
export function handleImageFallback(
  e: React.SyntheticEvent<HTMLImageElement, Event>,
  fallbackSrc?: string
) {
  const target = e.currentTarget;
  if (!target) return;

  const normalizedFallback = fallbackSrc ? getProductImageUrl(fallbackSrc) : '';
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

  if (!target.src.includes('fresh_vegetables_basket_1793434096925.jpg')) {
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
