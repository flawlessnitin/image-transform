export interface ImageState {
  file: File | null;
  originalImage: HTMLImageElement | null;
  processedCanvas: HTMLCanvasElement | null;
  width: number;
  height: number;
  originalSize: number;
  processedSize: number;
  fileName: string;
}

export type OutputFormat = 'png' | 'jpeg' | 'webp' | 'bmp' | 'ico';

export type CropShape = 'free' | 'square' | 'circle' | 'ellipse' | '16:9' | '4:3' | '3:2' | '2:2.5';

export interface CropRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ConvertSettings {
  format: OutputFormat;
  quality: number;
}

export interface CropSettings {
  shape: CropShape;
  region: CropRegion | null;
  isActive: boolean;
}

export interface CompressSettings {
  quality: number;
  scalePercent: number;
  maxWidth: number | null;
  maxHeight: number | null;
}

export type ActiveTab = 'convert' | 'crop' | 'compress';

export const FORMAT_LABELS: Record<OutputFormat, string> = {
  png: 'PNG',
  jpeg: 'JPEG',
  webp: 'WebP',
  bmp: 'BMP',
  ico: 'ICO',
};

export const FORMAT_MIME: Record<OutputFormat, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
};

export const SHAPE_LABELS: Record<CropShape, { label: string; icon: string }> = {
  free: { label: 'Freeform', icon: '✂️' },
  square: { label: 'Square', icon: '⬛' },
  circle: { label: 'Circle', icon: '⭕' },
  ellipse: { label: 'Ellipse', icon: '🥚' },
  '16:9': { label: '16:9', icon: '📱' },
  '4:3': { label: '4:3', icon: '📷' },
  '3:2': { label: '3:2', icon: '📸' },
  '2:2.5': { label: 'Passport', icon: '🆔' },
};

export const ASPECT_RATIOS: Partial<Record<CropShape, number>> = {
  square: 1,
  '16:9': 16 / 9,
  '4:3': 4 / 3,
  '3:2': 3 / 2,
  '2:2.5': 2 / 2.5,
};
