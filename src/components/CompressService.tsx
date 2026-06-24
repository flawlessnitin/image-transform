import { useState, useCallback, useRef } from 'react';
import type { OutputFormat } from '../lib/types';
import { FORMAT_LABELS } from '../lib/types';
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

export function CompressService() {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [originalSize, setOriginalSize] = useState(0);
  const [processedSize, setProcessedSize] = useState(0);
  const [processedBlob, setProcessedBlob] = useState<Blob | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Compress-specific state
  const [quality, setQuality] = useState(0.7);
  const [scalePercent, setScalePercent] = useState(100);
  const [maxWidth, setMaxWidth] = useState<number | null>(null);
  const [maxHeight, setMaxHeight] = useState<number | null>(null);

  // Output format (independent)
  const [format, setFormat] = useState<OutputFormat>('webp');

  const processTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerProcess = useCallback(
    (img: HTMLImageElement, fmt: OutputFormat, q: number, scale: number, mw: number | null, mh: number | null) => {
      if (processTimeoutRef.current) clearTimeout(processTimeoutRef.current);
      processTimeoutRef.current = setTimeout(async () => {
        setIsProcessing(true);
        try {
          const blob = await processImage(img, fmt, q, scale, mw, mh);
          setProcessedBlob(blob);
          setProcessedSize(blob.size);
        } catch (err) {
          console.error('Compress failed:', err);
        }
        setIsProcessing(false);
      }, 150);
    },
    []
  );

  const handleFileLoad = useCallback(
    async (file: File) => {
      try {
        const img = await loadImage(file);
        setImage(img);
        setFileName(file.name);
        setOriginalSize(file.size);
        setFormat('webp');
        setQuality(0.7);
        setScalePercent(100);
        setMaxWidth(null);
        setMaxHeight(null);
        triggerProcess(img, 'webp', 0.7, 100, null, null);
      } catch (err) {
        console.error('Failed to load image:', err);
      }
    },
    [triggerProcess]
  );

  const handleFormatChange = useCallback(
    (fmt: OutputFormat) => {
      setFormat(fmt);
      if (image) triggerProcess(image, fmt, quality, scalePercent, maxWidth, maxHeight);
    },
    [image, quality, scalePercent, maxWidth, maxHeight, triggerProcess]
  );

  const handleQualityChange = useCallback(
    (q: number) => {
      setQuality(q);
      if (image) triggerProcess(image, format, q, scalePercent, maxWidth, maxHeight);
    },
    [image, format, scalePercent, maxWidth, maxHeight, triggerProcess]
  );

  const handleScaleChange = useCallback(
    (s: number) => {
      setScalePercent(s);
      if (image) triggerProcess(image, format, quality, s, maxWidth, maxHeight);
    },
    [image, format, quality, maxWidth, maxHeight, triggerProcess]
  );

  const handleMaxDimensionChange = useCallback(
    (mw: number | null, mh: number | null) => {
      setMaxWidth(mw);
      setMaxHeight(mh);
      if (image) triggerProcess(image, format, quality, scalePercent, mw, mh);
    },
    [image, format, quality, scalePercent, triggerProcess]
  );

  const handleDownload = useCallback(() => {
    if (processedBlob) {
      const baseName = fileName.replace(/\.[^.]+$/, '');
      const ext = format === 'jpeg' ? 'jpg' : format;
      downloadBlob(processedBlob, `${baseName}-compressed.${ext}`);
    }
  }, [processedBlob, fileName, format]);

  const handleNewImage = useCallback(() => {
    setImage(null);
    setFileName('');
    setOriginalSize(0);
    setProcessedSize(0);
    setProcessedBlob(null);
    setQuality(0.7);
    setScalePercent(100);
    setMaxWidth(null);
    setMaxHeight(null);
  }, []);

  const showQuality = format === 'jpeg' || format === 'webp';

  if (!image) {
    return (
      <UploadZone
        onFileLoad={handleFileLoad}
        accentClass="compress"
        title="Drop an image to compress"
        subtitle="Reduce file size with quality control, resizing, and format optimization"
      />
    );
  }

  const savedPercent = originalSize > 0 && processedSize > 0
    ? Math.round(((originalSize - processedSize) / originalSize) * 100)
    : 0;

  return (
    <div className="service-compress">
      {/* File info */}
      <div className="file-info-bar">
        <div className="file-details">
          <div className="file-icon compress">📦</div>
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
        <ImagePreview image={image} />

        <div className="controls-panel">
          {/* Output Format */}
          <div className="control-card">
            <div className="control-card-title">Output Format</div>
            <div className="format-grid">
              {(Object.keys(FORMAT_LABELS) as OutputFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  className={`format-card ${format === fmt ? 'selected' : ''}`}
                  onClick={() => handleFormatChange(fmt)}
                  id={`compress-format-${fmt}`}
                >
                  <div className="format-ext">.{fmt === 'jpeg' ? 'JPG' : fmt.toUpperCase()}</div>
                  <div className="format-desc">{FORMAT_DESCRIPTIONS[fmt]}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Quality */}
          {showQuality && (
            <div className="control-card">
              <div className="control-card-title">Compression Quality</div>
              <div className="range-group">
                <div className="range-header">
                  <span className="range-label">Quality</span>
                  <span className="range-value">{Math.round(quality * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="1"
                  step="0.01"
                  value={quality}
                  onChange={(e) => handleQualityChange(parseFloat(e.target.value))}
                  id="compress-quality-slider"
                />
              </div>
              <div className="preset-group">
                {[
                  { label: 'Low (30%)', value: 0.3 },
                  { label: 'Medium (60%)', value: 0.6 },
                  { label: 'High (80%)', value: 0.8 },
                  { label: 'Max (100%)', value: 1 },
                ].map(({ label, value }) => (
                  <button
                    key={value}
                    className={`preset-btn ${quality === value ? 'active' : ''}`}
                    onClick={() => handleQualityChange(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Scale */}
          <div className="control-card">
            <div className="control-card-title">Resize</div>
            <div className="range-group">
              <div className="range-header">
                <span className="range-label">Scale</span>
                <span className="range-value">{scalePercent}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="100"
                step="1"
                value={scalePercent}
                onChange={(e) => handleScaleChange(parseInt(e.target.value))}
                id="compress-scale-slider"
              />
            </div>
            <div className="preset-group">
              {[25, 50, 75, 100].map((s) => (
                <button
                  key={s}
                  className={`preset-btn ${scalePercent === s ? 'active' : ''}`}
                  onClick={() => handleScaleChange(s)}
                >
                  {s}%
                </button>
              ))}
            </div>
          </div>

          {/* Max Dimensions */}
          <div className="control-card">
            <div className="control-card-title">Max Dimensions</div>
            <div className="number-input-group">
              <label>Max Width</label>
              <input
                type="number"
                className="number-input"
                placeholder="Auto"
                value={maxWidth ?? ''}
                onChange={(e) => handleMaxDimensionChange(e.target.value ? parseInt(e.target.value) : null, maxHeight)}
                min="1"
                id="compress-max-width"
              />
            </div>
            <div className="number-input-group">
              <label>Max Height</label>
              <input
                type="number"
                className="number-input"
                placeholder="Auto"
                value={maxHeight ?? ''}
                onChange={(e) => handleMaxDimensionChange(maxWidth, e.target.value ? parseInt(e.target.value) : null)}
                min="1"
                id="compress-max-height"
              />
            </div>
            <div className="preset-group">
              {[
                { label: 'Thumb 150px', w: 150, h: 150 },
                { label: 'Social 1080px', w: 1080, h: 1080 },
                { label: 'HD 1920px', w: 1920, h: 1080 },
                { label: '4K 3840px', w: 3840, h: 2160 },
              ].map(({ label, w, h }) => (
                <button key={label} className="preset-btn" onClick={() => handleMaxDimensionChange(w, h)}>
                  {label}
                </button>
              ))}
              <button className="preset-btn" onClick={() => handleMaxDimensionChange(null, null)}>
                Clear
              </button>
            </div>
          </div>

          {/* Size Comparison */}
          <div className="size-comparison">
            <div className="size-row">
              <span className="size-label">Original</span>
              <span className="size-value original">{formatSize(originalSize)}</span>
            </div>
            <div className="size-row">
              <span className="size-label">Compressed</span>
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
            {savedPercent > 0 && (
              <div className="size-saved">
                Saved <span className="percentage">{savedPercent}%</span> smaller
              </div>
            )}
          </div>

          {/* Download */}
          <div className="action-bar">
            <button
              className="btn btn-primary"
              onClick={handleDownload}
              disabled={isProcessing || !processedBlob}
              id="compress-download-btn"
            >
              {isProcessing ? (
                <><span className="spinner" /> Compressing...</>
              ) : (
                <>⬇ Download Compressed ({formatSize(processedSize)})</>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
