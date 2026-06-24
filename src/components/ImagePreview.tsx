import { useEffect, useRef, useState, useCallback } from 'react';
import type { CropSettings, CropRegion, CropShape } from '../lib/types';
import { ASPECT_RATIOS } from '../lib/types';

interface ImagePreviewProps {
  image: HTMLImageElement;
  cropSettings?: CropSettings;
  onCropRegionChange?: (region: CropRegion | null) => void;
}

export function ImagePreview({ image, cropSettings, onCropRegionChange }: ImagePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [scale, setScale] = useState(1);

  // Crop interaction state
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [resizeHandle, setResizeHandle] = useState('');
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [cropBox, setCropBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawStart, setDrawStart] = useState({ x: 0, y: 0 });

  // Track the last shape so we can detect changes
  const lastShapeRef = useRef<CropShape | undefined>(undefined);

  // Draw image on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || !image) return;

    const maxW = container.clientWidth - 32;
    const maxH = 480;

    const imgW = image.naturalWidth;
    const imgH = image.naturalHeight;

    let s = Math.min(maxW / imgW, maxH / imgH, 1);
    const displayW = Math.round(imgW * s);
    const displayH = Math.round(imgH * s);

    canvas.width = displayW;
    canvas.height = displayH;
    setCanvasSize({ width: displayW, height: displayH });
    setScale(s);

    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, displayW, displayH);
    ctx.drawImage(image, 0, 0, displayW, displayH);
  }, [image]);

  // Initialize or re-initialize crop box when shape changes or crop is activated
  useEffect(() => {
    if (!cropSettings || !cropSettings.isActive) {
      setCropBox(null);
      if (onCropRegionChange) onCropRegionChange(null);
      lastShapeRef.current = undefined;
      return;
    }

    if (canvasSize.width <= 0) return;

    const shape = cropSettings.shape;
    const shapeChanged = lastShapeRef.current !== undefined && lastShapeRef.current !== shape;
    lastShapeRef.current = shape;

    // Re-initialize crop box if it's null OR the shape changed
    if (cropBox === null || shapeChanged) {
      const ratio = ASPECT_RATIOS[shape];
      let w = canvasSize.width * 0.6;
      let h = canvasSize.height * 0.6;

      if (ratio) {
        // Fit the ratio within the available space
        if (w / h > ratio) {
          w = h * ratio;
        } else {
          h = w / ratio;
        }
      }

      if (shape === 'circle') {
        const size = Math.min(w, h);
        w = size;
        h = size;
      }

      // Ensure box fits within canvas
      w = Math.min(w, canvasSize.width);
      h = Math.min(h, canvasSize.height);

      const x = (canvasSize.width - w) / 2;
      const y = (canvasSize.height - h) / 2;

      setCropBox({ x, y, w, h });

      // Notify parent of the new crop region
      if (scale > 0 && onCropRegionChange) {
        onCropRegionChange({
          x: Math.round(x / scale),
          y: Math.round(y / scale),
          width: Math.round(w / scale),
          height: Math.round(h / scale),
        });
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cropSettings?.isActive, cropSettings?.shape, canvasSize, scale]);

  const updateCropRegion = useCallback(
    (x: number, y: number, w: number, h: number) => {
      if (scale === 0) return;
      const region: CropRegion = {
        x: Math.round(x / scale),
        y: Math.round(y / scale),
        width: Math.round(w / scale),
        height: Math.round(h / scale),
      };
      if (onCropRegionChange) {
        onCropRegionChange(region);
      }
    },
    [scale, onCropRegionChange]
  );

  const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

  const getMousePos = useCallback(
    (e: React.MouseEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    },
    []
  );

  // Mouse down — start drawing or dragging
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (!cropSettings?.isActive) return;
      const pos = getMousePos(e);

      // Check if clicking on resize handle
      if (cropBox) {
        const handleSize = 12;
        const handles = [
          { name: 'top-left', x: cropBox.x, y: cropBox.y },
          { name: 'top-right', x: cropBox.x + cropBox.w, y: cropBox.y },
          { name: 'bottom-left', x: cropBox.x, y: cropBox.y + cropBox.h },
          { name: 'bottom-right', x: cropBox.x + cropBox.w, y: cropBox.y + cropBox.h },
        ];

        for (const h of handles) {
          if (Math.abs(pos.x - h.x) < handleSize && Math.abs(pos.y - h.y) < handleSize) {
            setIsResizing(true);
            setResizeHandle(h.name);
            setDragStart(pos);
            return;
          }
        }

        // Check if clicking inside crop box (drag)
        if (pos.x >= cropBox.x && pos.x <= cropBox.x + cropBox.w && pos.y >= cropBox.y && pos.y <= cropBox.y + cropBox.h) {
          setIsDragging(true);
          setDragStart({ x: pos.x - cropBox.x, y: pos.y - cropBox.y });
          return;
        }
      }

      // Start drawing new crop
      setIsDrawing(true);
      setDrawStart(pos);
      setCropBox(null);
    },
    [cropSettings?.isActive, cropBox, getMousePos]
  );

  // Mouse move
  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!cropSettings?.isActive) return;
      const pos = getMousePos(e);
      const shape = cropSettings.shape;
      const ratio = ASPECT_RATIOS[shape];

      if (isDrawing) {
        let x = Math.min(drawStart.x, pos.x);
        let y = Math.min(drawStart.y, pos.y);
        let w = Math.abs(pos.x - drawStart.x);
        let h = Math.abs(pos.y - drawStart.y);

        if (ratio) {
          h = w / ratio;
          if (pos.y < drawStart.y) y = drawStart.y - h;
        }
        if (shape === 'circle') {
          const size = Math.max(w, h);
          w = size;
          h = size;
          if (pos.x < drawStart.x) x = drawStart.x - w;
          if (pos.y < drawStart.y) y = drawStart.y - h;
        }

        // Clamp to canvas
        x = clamp(x, 0, canvasSize.width - 10);
        y = clamp(y, 0, canvasSize.height - 10);
        w = clamp(w, 10, canvasSize.width - x);
        h = clamp(h, 10, canvasSize.height - y);

        setCropBox({ x, y, w, h });
        updateCropRegion(x, y, w, h);
      } else if (isDragging && cropBox) {
        let x = clamp(pos.x - dragStart.x, 0, canvasSize.width - cropBox.w);
        let y = clamp(pos.y - dragStart.y, 0, canvasSize.height - cropBox.h);
        const newBox = { ...cropBox, x, y };
        setCropBox(newBox);
        updateCropRegion(newBox.x, newBox.y, newBox.w, newBox.h);
      } else if (isResizing && cropBox) {
        let { x, y, w, h } = cropBox;
        const dx = pos.x - dragStart.x;
        const dy = pos.y - dragStart.y;

        switch (resizeHandle) {
          case 'bottom-right':
            w = clamp(cropBox.w + dx, 20, canvasSize.width - cropBox.x);
            h = ratio ? w / ratio : clamp(cropBox.h + dy, 20, canvasSize.height - cropBox.y);
            if (shape === 'circle') h = w;
            break;
          case 'top-left':
            w = clamp(cropBox.w - dx, 20, cropBox.x + cropBox.w);
            h = ratio ? w / ratio : clamp(cropBox.h - dy, 20, cropBox.y + cropBox.h);
            if (shape === 'circle') h = w;
            x = cropBox.x + cropBox.w - w;
            y = cropBox.y + cropBox.h - h;
            break;
          case 'top-right':
            w = clamp(cropBox.w + dx, 20, canvasSize.width - cropBox.x);
            h = ratio ? w / ratio : clamp(cropBox.h - dy, 20, cropBox.y + cropBox.h);
            if (shape === 'circle') h = w;
            y = cropBox.y + cropBox.h - h;
            break;
          case 'bottom-left':
            w = clamp(cropBox.w - dx, 20, cropBox.x + cropBox.w);
            h = ratio ? w / ratio : clamp(cropBox.h + dy, 20, canvasSize.height - cropBox.y);
            if (shape === 'circle') h = w;
            x = cropBox.x + cropBox.w - w;
            break;
        }

        // Clamp position
        x = clamp(x, 0, canvasSize.width - 20);
        y = clamp(y, 0, canvasSize.height - 20);

        setCropBox({ x, y, w, h });
        setDragStart(pos);
        updateCropRegion(x, y, w, h);
      }
    },
    [cropSettings, isDrawing, isDragging, isResizing, drawStart, dragStart, cropBox, canvasSize, resizeHandle, updateCropRegion, getMousePos]
  );

  // Mouse up
  const handleMouseUp = useCallback(() => {
    setIsDrawing(false);
    setIsDragging(false);
    setIsResizing(false);
    setResizeHandle('');
  }, []);

  return (
    <div className="preview-container" ref={containerRef}>
      <div className="checkerboard" />
      <div className="preview-canvas-wrapper" style={{ position: 'relative' }}>
        <canvas ref={canvasRef} style={{ display: 'block' }} />

        {/* Crop overlay */}
        {cropSettings?.isActive && cropBox && (
          <div
            className="crop-overlay-container"
            style={{ width: canvasSize.width, height: canvasSize.height }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            {/* Dim overlay outside crop */}
            <svg width={canvasSize.width} height={canvasSize.height} style={{ position: 'absolute', top: 0, left: 0 }}>
              <defs>
                <mask id="crop-mask">
                  <rect width={canvasSize.width} height={canvasSize.height} fill="white" />
                  {cropSettings.shape === 'circle' ? (
                    <circle
                      cx={cropBox.x + cropBox.w / 2}
                      cy={cropBox.y + cropBox.h / 2}
                      r={Math.min(cropBox.w, cropBox.h) / 2}
                      fill="black"
                    />
                  ) : cropSettings.shape === 'ellipse' ? (
                    <ellipse
                      cx={cropBox.x + cropBox.w / 2}
                      cy={cropBox.y + cropBox.h / 2}
                      rx={cropBox.w / 2}
                      ry={cropBox.h / 2}
                      fill="black"
                    />
                  ) : (
                    <rect x={cropBox.x} y={cropBox.y} width={cropBox.w} height={cropBox.h} fill="black" />
                  )}
                </mask>
              </defs>
              <rect width={canvasSize.width} height={canvasSize.height} fill="rgba(0,0,0,0.55)" mask="url(#crop-mask)" />
            </svg>

            {/* Crop selection border */}
            <div
              className={`crop-selection ${cropSettings.shape === 'circle' ? 'circle' : ''}`}
              style={{
                left: cropBox.x,
                top: cropBox.y,
                width: cropBox.w,
                height: cropBox.h,
                borderRadius: cropSettings.shape === 'ellipse' ? '50%' : undefined,
                boxShadow: 'none',
              }}
            >
              {/* Resize handles */}
              <div className="crop-handle top-left" />
              <div className="crop-handle top-right" />
              <div className="crop-handle bottom-left" />
              <div className="crop-handle bottom-right" />

              {/* Dimension label */}
              <div className="crop-dimensions">
                {Math.round(cropBox.w / scale)}×{Math.round(cropBox.h / scale)}
              </div>
            </div>
          </div>
        )}

        {/* Click handler for starting crop when no box exists */}
        {cropSettings?.isActive && !cropBox && (
          <div
            className="crop-overlay-container"
            style={{
              width: canvasSize.width,
              height: canvasSize.height,
              cursor: 'crosshair',
            }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          />
        )}
      </div>

      {/* Image info chips */}
      <div className="preview-info">
        <span className="info-chip">{image.naturalWidth}×{image.naturalHeight}</span>
        <span className="info-chip">{Math.round((canvasSize.width / image.naturalWidth) * 100)}% zoom</span>
      </div>
    </div>
  );
}
