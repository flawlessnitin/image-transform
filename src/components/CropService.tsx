import { useState, useCallback, useRef } from 'react';
import type { OutputFormat, CropShape, CropRegion } from '../lib/types';
import { FORMAT_LABELS, SHAPE_LABELS, ASPECT_RATIOS } from '../lib/types';
import { loadImage, processImage, formatSize, downloadBlob } from '../lib/image-processor';
import { UploadZone } from './UploadZone';
import { ImagePreview } from './ImagePreview';

const FORMAT_DESCRIPTIONS: Record<OutputFormat, string> = {
  png: 'Lossless',
  jpeg: 'Lossy • Small',
  webp: 'Modern • Best',
  bmp: 'Uncompressed',
  ico: 'Icon format',
};

export function CropService() {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [originalSize, setOriginalSize] = useState(0);
  const [processedSize, setProcessedSize] = useState(0);
  const [processedBlob, setProcessedBlob] = useState<Blob | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Crop-specific state
  const [cropShape, setCropShape] = useState<CropShape>('free');
  const [cropRegion, setCropRegion] = useState<CropRegion | null>(null);
  const [isCropActive, setIsCropActive] = useState(true);

  // Output format (independent from Convert service)
  const [format, setFormat] = useState<OutputFormat>('png');

  const handleFileLoad = useCallback(async (file: File) => {
    try {
      const img = await loadImage(file);
      setImage(img);
      setFileName(file.name);
      setOriginalSize(file.size);
      setCropRegion(null);
      setIsCropActive(true);

      // Default to PNG for crop (preserves transparency for circle/ellipse)
      setFormat('png');

      // Generate initial output (uncropped)
      const blob = await processImage(img, 'png', 0.92);
      setProcessedBlob(blob);
      setProcessedSize(blob.size);
    } catch (err) {
      console.error('Failed to load image:', err);
    }
  }, []);

  const handleCropShapeChange = useCallback((shape: CropShape) => {
    setCropShape(shape);
    setCropRegion(null);
    setIsCropActive(true);
  }, []);

  const handleCropRegionChange = useCallback((region: CropRegion | null) => {
    setCropRegion(region);
  }, []);

  const handleApplyCrop = useCallback(async () => {
    if (!image || !cropRegion) return;
    setIsProcessing(true);
    try {
      // For circle/ellipse, force PNG to preserve transparency
      const outputFormat = (cropShape === 'circle' || cropShape === 'ellipse') ? 'png' : format;
      if (outputFormat !== format) setFormat(outputFormat);

      const blob = await processImage(image, outputFormat, 0.92, 100, null, null, cropRegion, cropShape);
      setProcessedBlob(blob);
      setProcessedSize(blob.size);
    } catch (err) {
      console.error('Crop failed:', err);
    }
    setIsProcessing(false);
  }, [image, cropRegion, cropShape, format]);

  const handleResetCrop = useCallback(async () => {
    setCropRegion(null);
    setCropShape('free');
    setIsCropActive(true);
    if (image) {
      const blob = await processImage(image, format, 0.92);
      setProcessedBlob(blob);
      setProcessedSize(blob.size);
    }
  }, [image, format]);

  const handleFormatChange = useCallback(async (fmt: OutputFormat) => {
    setFormat(fmt);
    if (image) {
      const blob = await processImage(image, fmt, 0.92, 100, null, null, cropRegion, cropShape);
      setProcessedBlob(blob);
      setProcessedSize(blob.size);
    }
  }, [image, cropRegion, cropShape]);

  const handleDownload = useCallback(() => {
    if (processedBlob) {
      const baseName = fileName.replace(/\.[^.]+$/, '');
      const ext = format === 'jpeg' ? 'jpg' : format;
      downloadBlob(processedBlob, `${baseName}-cropped.${ext}`);
    }
  }, [processedBlob, fileName, format]);

  const handleNewImage = useCallback(() => {
    setImage(null);
    setFileName('');
    setOriginalSize(0);
    setProcessedSize(0);
    setProcessedBlob(null);
    setCropRegion(null);
    setCropShape('free');
  }, []);

  if (!image) {
    return (
      <UploadZone
        onFileLoad={handleFileLoad}
        accentClass="crop"
        title="Drop an image to crop"
        subtitle="Freestyle crop or use shape presets like circle, square, and more"
      />
    );
  }

  return (
    <div className="service-crop">
      {/* File info */}
      <div className="file-info-bar">
        <div className="file-details">
          <div className="file-icon crop">✂️</div>
          <div>
            <div className="file-name">{fileName}</div>
            <div className="file-meta">
              {image.naturalWidth}×{image.naturalHeight} • {formatSize(originalSize)}
            </div>
          </div>
        </div>
        <button className="btn btn-secondary" onClick={handleNewImage}>✕ New Image</button>
      </div>

      {/* Workspace */}
      <div className="workspace-layout">
        <ImagePreview
          image={image}
          cropSettings={{ shape: cropShape, region: cropRegion, isActive: isCropActive }}
          onCropRegionChange={handleCropRegionChange}
        />

        <div className="controls-panel">
          {/* Crop Shape */}
          <div className="control-card">
            <div className="control-card-title">Crop Shape</div>
            <div className="shape-grid">
              {(Object.keys(SHAPE_LABELS) as CropShape[]).map((shape) => (
                <button
                  key={shape}
                  className={`shape-card ${cropShape === shape ? 'selected' : ''}`}
                  onClick={() => handleCropShapeChange(shape)}
                  id={`crop-shape-${shape}`}
                >
                  <div className="shape-icon">{SHAPE_LABELS[shape].icon}</div>
                  <div className="shape-label">{SHAPE_LABELS[shape].label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Instructions */}
          <div className="control-card">
            <div className="control-card-title">Instructions</div>
            <p className="instructions-text">
              {cropRegion
                ? 'Drag to reposition. Use corner handles to resize. Click "Apply Crop" when ready.'
                : 'Select a shape above, then drag on the image to define your crop area.'}
            </p>
            {cropRegion && (
              <div className="crop-info">
                {cropRegion.width}×{cropRegion.height}px at ({cropRegion.x}, {cropRegion.y})
              </div>
            )}
          </div>

          {/* Apply / Reset */}
          <div className="crop-actions">
            <button
              className="btn btn-primary"
              onClick={handleApplyCrop}
              disabled={!cropRegion || isProcessing}
              id="apply-crop-btn"
            >
              {isProcessing ? <><span className="spinner" /> Cropping...</> : '✂️ Apply Crop'}
            </button>
            <button className="btn btn-outline-danger" onClick={handleResetCrop} id="reset-crop-btn">
              ↺ Reset
            </button>
          </div>

          {/* Output Format */}
          <div className="control-card">
            <div className="control-card-title">Download Format</div>
            <div className="format-grid">
              {(Object.keys(FORMAT_LABELS) as OutputFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  className={`format-card ${format === fmt ? 'selected' : ''}`}
                  onClick={() => handleFormatChange(fmt)}
                  id={`crop-format-${fmt}`}
                >
                  <div className="format-ext">.{fmt === 'jpeg' ? 'JPG' : fmt.toUpperCase()}</div>
                  <div className="format-desc">{FORMAT_DESCRIPTIONS[fmt]}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Size Comparison */}
          <div className="size-comparison">
            <div className="size-row">
              <span className="size-label">Original</span>
              <span className="size-value original">{formatSize(originalSize)}</span>
            </div>
            <div className="size-row">
              <span className="size-label">Cropped</span>
              <span className="size-value compressed">{formatSize(processedSize)}</span>
            </div>
            <div className="size-bar">
              <div
                className="size-bar-fill"
                style={{
                  width: originalSize > 0 ? `${Math.min(100, (processedSize / originalSize) * 100)}%` : '0%',
                }}
              />
            </div>
          </div>

          {/* Download */}
          <div className="action-bar">
            <button
              className="btn btn-primary"
              onClick={handleDownload}
              disabled={isProcessing || !processedBlob}
              id="crop-download-btn"
            >
              ⬇ Download Cropped Image
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
