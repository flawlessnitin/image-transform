import type { OutputFormat, CropRegion, CropShape } from './types';
import { FORMAT_MIME } from './types';

/**
 * Load an image from a File object
 */
export function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = URL.createObjectURL(file);
  });
}

/**
 * Convert image to specified format and quality
 */
export function convertImage(
  image: HTMLImageElement,
  format: OutputFormat,
  quality: number = 0.92
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d')!;

    // For JPEG, fill white background (no alpha support)
    if (format === 'jpeg' || format === 'bmp') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.drawImage(image, 0, 0);

    const mime = FORMAT_MIME[format];
    const q = format === 'png' || format === 'bmp' ? undefined : quality;

    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to convert image'));
      },
      mime,
      q
    );
  });
}

/**
 * Crop image to specified region and shape
 */
export function cropImage(
  image: HTMLImageElement,
  region: CropRegion,
  shape: CropShape
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = region.width;
    canvas.height = region.height;
    const ctx = canvas.getContext('2d')!;

    // For circle/ellipse, apply clip mask
    if (shape === 'circle' || shape === 'ellipse') {
      ctx.beginPath();
      if (shape === 'circle') {
        const radius = Math.min(region.width, region.height) / 2;
        ctx.arc(region.width / 2, region.height / 2, radius, 0, Math.PI * 2);
      } else {
        ctx.ellipse(
          region.width / 2,
          region.height / 2,
          region.width / 2,
          region.height / 2,
          0,
          0,
          Math.PI * 2
        );
      }
      ctx.closePath();
      ctx.clip();
    }

    ctx.drawImage(
      image,
      region.x,
      region.y,
      region.width,
      region.height,
      0,
      0,
      region.width,
      region.height
    );

    // Use PNG for shapes with transparency
    const format = shape === 'circle' || shape === 'ellipse' ? 'image/png' : 'image/png';

    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to crop image'));
      },
      format
    );
  });
}

/**
 * Compress and optionally resize image
 */
export function compressImage(
  image: HTMLImageElement,
  quality: number,
  scalePercent: number = 100,
  maxWidth: number | null = null,
  maxHeight: number | null = null
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    let width = image.naturalWidth;
    let height = image.naturalHeight;

    // Apply scale
    if (scalePercent < 100) {
      width = Math.round(width * (scalePercent / 100));
      height = Math.round(height * (scalePercent / 100));
    }

    // Apply max dimensions (maintain aspect ratio)
    if (maxWidth && width > maxWidth) {
      const ratio = maxWidth / width;
      width = maxWidth;
      height = Math.round(height * ratio);
    }
    if (maxHeight && height > maxHeight) {
      const ratio = maxHeight / height;
      height = maxHeight;
      width = Math.round(width * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    // Use better image smoothing for downscaling
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(image, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to compress image'));
      },
      'image/webp',
      quality
    );
  });
}

/**
 * Process image with all settings combined (convert + compress + optional crop)
 */
export function processImage(
  image: HTMLImageElement,
  format: OutputFormat,
  quality: number,
  scalePercent: number = 100,
  maxWidth: number | null = null,
  maxHeight: number | null = null,
  cropRegion: CropRegion | null = null,
  cropShape: CropShape = 'free'
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    let srcX = 0,
      srcY = 0,
      srcW = image.naturalWidth,
      srcH = image.naturalHeight;

    if (cropRegion) {
      srcX = cropRegion.x;
      srcY = cropRegion.y;
      srcW = cropRegion.width;
      srcH = cropRegion.height;
    }

    let dstW = srcW;
    let dstH = srcH;

    // Apply scale
    if (scalePercent < 100) {
      dstW = Math.round(dstW * (scalePercent / 100));
      dstH = Math.round(dstH * (scalePercent / 100));
    }

    // Apply max dimensions
    if (maxWidth && dstW > maxWidth) {
      const ratio = maxWidth / dstW;
      dstW = maxWidth;
      dstH = Math.round(dstH * ratio);
    }
    if (maxHeight && dstH > maxHeight) {
      const ratio = maxHeight / dstH;
      dstH = maxHeight;
      dstW = Math.round(dstW * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = dstW;
    canvas.height = dstH;
    const ctx = canvas.getContext('2d')!;

    // Apply shape mask for circle/ellipse
    if (cropRegion && (cropShape === 'circle' || cropShape === 'ellipse')) {
      ctx.beginPath();
      if (cropShape === 'circle') {
        const radius = Math.min(dstW, dstH) / 2;
        ctx.arc(dstW / 2, dstH / 2, radius, 0, Math.PI * 2);
      } else {
        ctx.ellipse(dstW / 2, dstH / 2, dstW / 2, dstH / 2, 0, 0, Math.PI * 2);
      }
      ctx.closePath();
      ctx.clip();
    }

    // Fill background for non-transparent formats
    if (format === 'jpeg' || format === 'bmp') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, dstW, dstH);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, srcX, srcY, srcW, srcH, 0, 0, dstW, dstH);

    const mime = FORMAT_MIME[format];
    const q = format === 'png' || format === 'bmp' ? undefined : quality;

    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to process image'));
      },
      mime,
      q
    );
  });
}

/**
 * Format file size for display
 */
export function formatSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

/**
 * Generate download filename
 */
export function getDownloadFilename(originalName: string, format: OutputFormat): string {
  const baseName = originalName.replace(/\.[^.]+$/, '');
  const ext = format === 'jpeg' ? 'jpg' : format;
  return `${baseName}-transformed.${ext}`;
}

/**
 * Trigger file download from blob
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Estimate output size without generating the full blob (rough heuristic)
 */
export function estimateSize(
  width: number,
  height: number,
  format: OutputFormat,
  quality: number
): number {
  const pixels = width * height;
  const bytesPerPixel: Record<OutputFormat, number> = {
    png: 3.5,
    jpeg: 0.5 + quality * 2,
    webp: 0.3 + quality * 1.5,
    bmp: 4,
    ico: 4,
  };
  return Math.round(pixels * (bytesPerPixel[format] || 1));
}
