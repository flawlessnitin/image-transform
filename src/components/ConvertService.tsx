import { useState, useCallback, useRef } from 'react';
import type { OutputFormat } from '../lib/types';
import { FORMAT_LABELS } from '../lib/types';
import { loadImage, processImage, formatSize, getDownloadFilename, downloadBlob } from '../lib/image-processor';
import { UploadZone } from './UploadZone';
import { ImagePreview } from './ImagePreview';

const FORMAT_DESCRIPTIONS: Record<OutputFormat, string> = {
  png: 'Lossless',
  jpeg: 'Lossy • Small',
  webp: 'Modern • Best',
  bmp: 'Uncompressed',
  ico: 'Icon format',
};

export function ConvertService() {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [originalSize, setOriginalSize] = useState(0);
  const [processedSize, setProcessedSize] = useState(0);
  const [processedBlob, setProcessedBlob] = useState<Blob | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [format, setFormat] = useState<OutputFormat>('png');
  const [quality, setQuality] = useState(0.92);

  const processTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerProcess = useCallback(
    (img: HTMLImageElement, fmt: OutputFormat, q: number) => {
      if (processTimeoutRef.current) clearTimeout(processTimeoutRef.current);
      processTimeoutRef.current = setTimeout(async () => {
        setIsProcessing(true);
        try {
          const blob = await processImage(img, fmt, q);
          setProcessedBlob(blob);
          setProcessedSize(blob.size);
        } catch (err) {
          console.error('Convert failed:', err);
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

        const ext = file.name.split('.').pop()?.toLowerCase();
        let fmt: OutputFormat = 'png';
        if (ext === 'jpg' || ext === 'jpeg') fmt = 'jpeg';
        else if (ext === 'webp') fmt = 'webp';
        else if (ext === 'bmp') fmt = 'bmp';
        setFormat(fmt);
        triggerProcess(img, fmt, quality);
      } catch (err) {
        console.error('Failed to load image:', err);
      }
    },
    [quality, triggerProcess]
  );

  const handleFormatChange = useCallback(
    (fmt: OutputFormat) => {
      setFormat(fmt);
      if (image) triggerProcess(image, fmt, quality);
    },
    [image, quality, triggerProcess]
  );

  const handleQualityChange = useCallback(
    (q: number) => {
      setQuality(q);
      if (image) triggerProcess(image, format, q);
    },
    [image, format, triggerProcess]
  );

  const handleDownload = useCallback(() => {
    if (processedBlob) {
      downloadBlob(processedBlob, getDownloadFilename(fileName, format));
    }
  }, [processedBlob, fileName, format]);

  const handleNewImage = useCallback(() => {
    setImage(null);
    setFileName('');
    setOriginalSize(0);
    setProcessedSize(0);
    setProcessedBlob(null);
  }, []);

  const showQuality = format === 'jpeg' || format === 'webp';

  if (!image) {
    return (
      <UploadZone
        onFileLoad={handleFileLoad}
        accentClass="convert"
        title="Drop an image to convert"
        subtitle="Change format between PNG, JPEG, WebP, BMP, ICO"
      />
    );
  }

  return (
    <div className="service-convert">
      {/* File info bar */}
      <div className="file-info-bar">
        <div className="file-details">
          <div className="file-icon convert">🔄</div>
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
          {/* Format Selection */}
          <div className="control-card">
            <div className="control-card-title">Output Format</div>
            <div className="format-grid">
              {(Object.keys(FORMAT_LABELS) as OutputFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  className={`format-card ${format === fmt ? 'selected' : ''}`}
                  onClick={() => handleFormatChange(fmt)}
                  id={`convert-format-${fmt}`}
                >
                  <div className="format-ext">.{fmt === 'jpeg' ? 'JPG' : fmt.toUpperCase()}</div>
                  <div className="format-desc">{FORMAT_DESCRIPTIONS[fmt]}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Quality (for lossy formats) */}
          {showQuality && (
            <div className="control-card">
              <div className="control-card-title">Quality</div>
              <div className="range-group">
                <div className="range-header">
                  <span className="range-label">Encoding quality</span>
                  <span className="range-value">{Math.round(quality * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1"
                  step="0.01"
                  value={quality}
                  onChange={(e) => handleQualityChange(parseFloat(e.target.value))}
                  id="convert-quality-slider"
                />
              </div>
              <div className="preset-group">
                {[
                  { label: 'Low (50%)', value: 0.5 },
                  { label: 'Medium (75%)', value: 0.75 },
                  { label: 'High (92%)', value: 0.92 },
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

          {/* Size Comparison */}
          <div className="size-comparison">
            <div className="size-row">
              <span className="size-label">Original</span>
              <span className="size-value original">{formatSize(originalSize)}</span>
            </div>
            <div className="size-row">
              <span className="size-label">Converted</span>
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
            {originalSize > 0 && processedSize > 0 && processedSize < originalSize && (
              <div className="size-saved">
                Saved <span className="percentage">{Math.round(((originalSize - processedSize) / originalSize) * 100)}%</span> smaller
              </div>
            )}
          </div>

          {/* Download */}
          <div className="action-bar">
            <button
              className="btn btn-primary"
              onClick={handleDownload}
              disabled={isProcessing || !processedBlob}
              id="convert-download-btn"
            >
              {isProcessing ? (
                <><span className="spinner" /> Converting...</>
              ) : (
                <>⬇ Download as {FORMAT_LABELS[format]}</>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
