import { useState, useCallback, useRef } from 'react';

interface UploadZoneProps {
  onFileLoad: (file: File) => void;
  accentClass?: string;
  title?: string;
  subtitle?: string;
}

export function UploadZone({ onFileLoad, accentClass, title, subtitle }: UploadZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);

      const files = e.dataTransfer.files;
      if (files.length > 0 && files[0].type.startsWith('image/')) {
        onFileLoad(files[0]);
      }
    },
    [onFileLoad]
  );

  const handleClick = useCallback(() => {
    inputRef.current?.click();
  }, []);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (files && files.length > 0) {
        onFileLoad(files[0]);
      }
    },
    [onFileLoad]
  );

  return (
    <div
      className={`upload-zone ${accentClass ? accentClass : ''} ${isDragOver ? 'drag-over' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleClick}
      id="upload-zone"
      role="button"
      tabIndex={0}
      aria-label="Upload an image file"
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleChange}
        style={{ display: 'none' }}
        id="file-input"
      />
      <div className="upload-icon">🖼️</div>
      <div className="upload-title">
        {isDragOver ? 'Drop your image here!' : (title || 'Drop an image or click to browse')}
      </div>
      <div className="upload-subtitle">
        {subtitle || 'Supports PNG, JPEG, WebP, BMP, GIF, SVG and more'}
      </div>
      <div className="upload-formats">
        <span className="format-badge">PNG</span>
        <span className="format-badge">JPG</span>
        <span className="format-badge">WebP</span>
        <span className="format-badge">BMP</span>
        <span className="format-badge">GIF</span>
        <span className="format-badge">SVG</span>
      </div>
    </div>
  );
}
