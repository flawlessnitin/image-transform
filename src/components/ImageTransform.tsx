import { useState, useCallback } from 'react';
import type { ActiveTab } from '../lib/types';
import { loadImage } from '../lib/image-processor';
import { ConvertService } from './ConvertService';
import { CropService } from './CropService';
import { CompressService } from './CompressService';

type ServiceTab = 'convert' | 'crop' | 'compress';

export function ImageTransform() {
  const [activeService, setActiveService] = useState<ServiceTab>('convert');

  return (
    <div>
      {/* Service Navigation */}
      <nav className="service-nav" role="tablist" aria-label="Image tools">
        <button
          className={`service-nav-btn ${activeService === 'convert' ? 'active convert-active' : ''}`}
          onClick={() => setActiveService('convert')}
          role="tab"
          aria-selected={activeService === 'convert'}
          id="nav-convert"
        >
          <span className="nav-icon">🔄</span>
          <span className="nav-label-full">Convert</span>
          <span className="nav-label-short">Conv</span>
        </button>
        <button
          className={`service-nav-btn ${activeService === 'crop' ? 'active crop-active' : ''}`}
          onClick={() => setActiveService('crop')}
          role="tab"
          aria-selected={activeService === 'crop'}
          id="nav-crop"
        >
          <span className="nav-icon">✂️</span>
          <span className="nav-label-full">Crop</span>
          <span className="nav-label-short">Crop</span>
        </button>
        <button
          className={`service-nav-btn ${activeService === 'compress' ? 'active compress-active' : ''}`}
          onClick={() => setActiveService('compress')}
          role="tab"
          aria-selected={activeService === 'compress'}
          id="nav-compress"
        >
          <span className="nav-icon">📦</span>
          <span className="nav-label-full">Compress</span>
          <span className="nav-label-short">Comp</span>
        </button>
      </nav>

      {/* Independent Services */}
      <div className="service-workspace">
        {activeService === 'convert' && <ConvertService />}
        {activeService === 'crop' && <CropService />}
        {activeService === 'compress' && <CompressService />}
      </div>
    </div>
  );
}
