/**
 * Canvas Preview Engine
 * Renders real-time live preview of video with visual filters, watermark blur mask, and text overlays.
 */

export class CanvasPreviewEngine {
  constructor(videoElement, canvasElement, maskBoxElement) {
    this.video = videoElement;
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d', { willReadFrequently: true });
    this.maskBox = maskBoxElement;

    this.animId = null;
    this.isRendering = false;

    // Filter and Edit state
    this.state = {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      sepia: 0,
      grayscale: 0,
      blur: 0,
      speed: 1.0,
      rotation: 0,
      textOverlay: '',
      textSize: 32,
      textColor: '#ffffff',
      textPosition: 'bottom-right',
      
      // Watermark mask state (in percentage of canvas dimension)
      wmEnable: false,
      wmX: 70,
      wmY: 10,
      wmW: 25,
      wmH: 15,
      wmBlurIntensity: 25,
    };

    this.initEvents();
  }

  initEvents() {
    this.video.addEventListener('play', () => this.startLoop());
    this.video.addEventListener('pause', () => this.stopLoop());
    this.video.addEventListener('seeked', () => this.renderFrame());
    this.video.addEventListener('loadedmetadata', () => {
      this.resizeCanvas();
      this.renderFrame();
    });

    // Make watermark mask box interactive (drag and resize)
    this.initMaskInteractivity();
  }

  resizeCanvas() {
    if (!this.video.videoWidth) return;
    this.canvas.width = this.video.videoWidth;
    this.canvas.height = this.video.videoHeight;
    this.updateMaskBoxPosition();
  }

  setState(key, value) {
    this.state[key] = value;
    if (key === 'speed') {
      this.video.playbackRate = value;
    }
    this.updateMaskBoxPosition();
    this.renderFrame();
  }

  startLoop() {
    if (this.isRendering) return;
    this.isRendering = true;
    const loop = () => {
      if (!this.isRendering) return;
      this.renderFrame();
      this.animId = requestAnimationFrame(loop);
    };
    loop();
  }

  stopLoop() {
    this.isRendering = false;
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    this.renderFrame();
  }

  renderFrame() {
    const { width, height } = this.canvas;
    if (!width || !height) return;

    this.ctx.save();
    this.ctx.clearRect(0, 0, width, height);

    // 1. Build CSS Filter String for standard canvas filters
    const filters = [
      `brightness(${this.state.brightness}%)`,
      `contrast(${this.state.contrast}%)`,
      `saturate(${this.state.saturation}%)`,
      `sepia(${this.state.sepia}%)`,
      `grayscale(${this.state.grayscale}%)`,
      this.state.blur > 0 ? `blur(${this.state.blur}px)` : '',
    ].filter(Boolean).join(' ');

    this.ctx.filter = filters || 'none';

    // 2. Handle Rotation Transformation
    if (this.state.rotation !== 0) {
      this.ctx.translate(width / 2, height / 2);
      this.ctx.rotate((this.state.rotation * Math.PI) / 180);
      if (this.state.rotation === 90 || this.state.rotation === 270) {
        this.ctx.drawImage(this.video, -height / 2, -width / 2, height, width);
      } else {
        this.ctx.drawImage(this.video, -width / 2, -height / 2, width, height);
      }
    } else {
      this.ctx.drawImage(this.video, 0, 0, width, height);
    }

    // Reset filter for overlays
    this.ctx.filter = 'none';

    // 3. Render Watermark Removal Blur Mask
    if (this.state.wmEnable) {
      this.renderWatermarkBlurMask();
    }

    // 4. Render Text Overlay
    if (this.state.textOverlay.trim() !== '') {
      this.renderTextOverlay();
    }

    this.ctx.restore();
  }

  renderWatermarkBlurMask() {
    const { width, height } = this.canvas;
    const x = (this.state.wmX / 100) * width;
    const y = (this.state.wmY / 100) * height;
    const w = (this.state.wmW / 100) * width;
    const h = (this.state.wmH / 100) * height;

    if (w <= 0 || h <= 0) return;

    this.ctx.save();
    // Copy the area inside bounding box
    try {
      const imageData = this.ctx.getImageData(x, y, w, h);
      
      // Fast canvas pixelation / blur simulation for local masking
      const tempCanvas = document.createElement('canvas');
      const tempCtx = tempCanvas.getContext('2d');
      const scaleFactor = Math.max(0.05, 1 - (this.state.wmBlurIntensity / 55));

      tempCanvas.width = Math.max(2, Math.floor(w * scaleFactor));
      tempCanvas.height = Math.max(2, Math.floor(h * scaleFactor));

      // Draw downscaled snippet
      tempCtx.putImageData(imageData, 0, 0);
      tempCtx.drawImage(this.canvas, x, y, w, h, 0, 0, tempCanvas.width, tempCanvas.height);

      // Draw upscaled blurred snippet back onto main canvas
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = 'high';
      this.ctx.filter = `blur(${Math.max(4, this.state.wmBlurIntensity / 2)}px)`;
      this.ctx.drawImage(tempCanvas, 0, 0, tempCanvas.width, tempCanvas.height, x, y, w, h);
    } catch (e) {
      // Fallback if cross-origin image data restricted
      this.ctx.fillStyle = 'rgba(30, 30, 30, 0.9)';
      this.ctx.fillRect(x, y, w, h);
    }
    this.ctx.restore();
  }

  renderTextOverlay() {
    const { width, height } = this.canvas;
    this.ctx.save();
    
    // Scale font relative to canvas height
    const fontSize = Math.max(16, Math.floor((this.state.textSize / 500) * height));
    this.ctx.font = `700 ${fontSize}px 'Plus Jakarta Sans', sans-serif`;
    this.ctx.fillStyle = this.state.textColor;
    this.ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    this.ctx.shadowBlur = 8;
    this.ctx.shadowOffsetX = 2;
    this.ctx.shadowOffsetY = 2;

    const text = this.state.textOverlay;
    const metrics = this.ctx.measureText(text);
    const padding = 20;

    let textX = padding;
    let textY = height - padding;

    switch (this.state.textPosition) {
      case 'bottom-right':
        textX = width - metrics.width - padding;
        textY = height - padding;
        break;
      case 'bottom-left':
        textX = padding;
        textY = height - padding;
        break;
      case 'top-center':
        textX = (width - metrics.width) / 2;
        textY = fontSize + padding;
        break;
      case 'center':
        textX = (width - metrics.width) / 2;
        textY = height / 2;
        break;
    }

    this.ctx.fillText(text, textX, textY);
    this.ctx.restore();
  }

  // Position DOM Mask box on top of canvas for interactive dragging
  updateMaskBoxPosition() {
    if (!this.state.wmEnable) {
      this.maskBox.classList.add('hidden');
      return;
    }

    this.maskBox.classList.remove('hidden');

    const rect = this.canvas.getBoundingClientRect();
    const wrapperRect = this.canvas.parentElement.getBoundingClientRect();

    const scaleX = rect.width / 100;
    const scaleY = rect.height / 100;

    const offsetX = rect.left - wrapperRect.left;
    const offsetY = rect.top - wrapperRect.top;

    this.maskBox.style.left = `${offsetX + (this.state.wmX * scaleX)}px`;
    this.maskBox.style.top = `${offsetY + (this.state.wmY * scaleY)}px`;
    this.maskBox.style.width = `${this.state.wmW * scaleX}px`;
    this.maskBox.style.height = `${this.state.wmH * scaleY}px`;
  }

  initMaskInteractivity() {
    let isDragging = false;
    let startX = 0, startY = 0;
    let initialWmX = 0, initialWmY = 0;

    this.maskBox.addEventListener('mousedown', (e) => {
      if (e.target.classList.contains('wm-handle')) return; // handled separately if resizing
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      initialWmX = this.state.wmX;
      initialWmY = this.state.wmY;
      e.preventDefault();
    });

    window.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const deltaXPct = ((e.clientX - startX) / rect.width) * 100;
      const deltaYPct = ((e.clientY - startY) / rect.height) * 100;

      const newX = Math.max(0, Math.min(100 - this.state.wmW, initialWmX + deltaXPct));
      const newY = Math.max(0, Math.min(100 - this.state.wmH, initialWmY + deltaYPct));

      this.state.wmX = Math.round(newX);
      this.state.wmY = Math.round(newY);

      // Trigger update event to synchronize input fields
      window.dispatchEvent(new CustomEvent('wm-mask-updated', { detail: this.state }));
      this.updateMaskBoxPosition();
      this.renderFrame();
    });

    window.addEventListener('mouseup', () => {
      isDragging = false;
    });
  }
}
