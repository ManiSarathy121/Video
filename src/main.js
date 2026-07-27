/**
 * Main Application Orchestrator
 * Connects UI event listeners, Canvas rendering preview, FFmpeg WASM engine, and modal dialogs.
 */

import { CanvasPreviewEngine } from './canvasPreview.js';
import { FFmpegEngine } from './ffmpegEngine.js';

document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const videoInput = document.getElementById('video-upload-input');
  const btnLoadSampleHeader = document.getElementById('btn-load-sample');
  const btnLoadSampleHero = document.getElementById('btn-load-sample-hero');
  const engineStatus = document.getElementById('engine-status');
  
  const dropzoneOverlay = document.getElementById('dropzone-overlay');
  const stageViewport = document.getElementById('stage-viewport');
  const sourceVideo = document.getElementById('source-video');
  const previewCanvas = document.getElementById('preview-canvas');
  const maskBox = document.getElementById('wm-mask-box');

  // Player controls
  const btnPlayPause = document.getElementById('btn-play-pause');
  const iconPlay = document.getElementById('icon-play');
  const iconPause = document.getElementById('icon-pause');
  const btnMute = document.getElementById('btn-mute');
  const iconVolumeHigh = document.getElementById('icon-volume-high');
  const iconVolumeMute = document.getElementById('icon-volume-mute');
  const timeCurrent = document.getElementById('time-current');
  const timeTotal = document.getElementById('time-total');
  const timelineScrubber = document.getElementById('timeline-scrubber');
  const trimRangeVisual = document.getElementById('trim-range-visual');
  const videoMetaBadge = document.getElementById('video-meta-badge');
  const btnFullscreen = document.getElementById('btn-fullscreen');

  // Export controls
  const btnStartExport = document.getElementById('btn-start-export');
  const exportFormatSelect = document.getElementById('export-format');
  const exportModal = document.getElementById('export-modal');
  const exportPercentage = document.getElementById('export-percentage');
  const exportProgressFill = document.getElementById('export-progress-fill');
  const exportStatusText = document.getElementById('export-status-text');
  const exportCompleteActions = document.getElementById('export-complete-actions');
  const btnDownloadResult = document.getElementById('btn-download-result');
  const btnCloseModal = document.getElementById('btn-close-modal');

  // Tab Panes
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabPanes = document.querySelectorAll('.tab-pane');

  // Initialize Engines
  const canvasEngine = new CanvasPreviewEngine(sourceVideo, previewCanvas, maskBox);
  const ffmpegEngine = new FFmpegEngine();

  let activeVideoFile = null;
  let replacementAudioFile = null;

  // Initialize FFmpeg WASM background initialization
  ffmpegEngine.loadEngine().then((success) => {
    if (success) {
      engineStatus.classList.remove('loading');
      engineStatus.classList.add('ready');
      engineStatus.querySelector('.status-text').textContent = 'WASM Engine Ready (100% Local)';
    } else {
      engineStatus.classList.remove('loading');
      engineStatus.querySelector('.status-text').textContent = 'Canvas Local Engine Ready';
    }
  });

  // ---------------------------------------------------------------------------
  // Tab Switching Logic
  // ---------------------------------------------------------------------------
  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab');
      tabButtons.forEach((b) => b.classList.remove('active'));
      tabPanes.forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(tabId).classList.add('active');
    });
  });

  // ---------------------------------------------------------------------------
  // File Upload & Drag & Drop Handling
  // ---------------------------------------------------------------------------
  const handleVideoFileSelect = (file) => {
    if (!file) return;
    activeVideoFile = file;
    const url = URL.createObjectURL(file);
    sourceVideo.src = url;
    sourceVideo.load();

    dropzoneOverlay.style.display = 'none';
    stageViewport.classList.remove('hidden');

    sourceVideo.onloadedmetadata = () => {
      // Update trim inputs & time displays
      document.getElementById('trim-start-input').value = '0.0';
      document.getElementById('trim-end-input').value = sourceVideo.duration.toFixed(1);
      document.getElementById('orig-duration-text').textContent = formatTime(sourceVideo.duration);
      document.getElementById('trimmed-duration-text').textContent = formatTime(sourceVideo.duration);
      timeTotal.textContent = formatTime(sourceVideo.duration);
      
      videoMetaBadge.textContent = `${sourceVideo.videoWidth}x${sourceVideo.videoHeight} • ${formatTime(sourceVideo.duration)}`;
      document.getElementById('compress-orig-res').textContent = `${sourceVideo.videoWidth} x ${sourceVideo.videoHeight}`;

      canvasEngine.resizeCanvas();
      canvasEngine.renderFrame();
      updateTrimRangeVisual();
    };
  };

  videoInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) handleVideoFileSelect(e.target.files[0]);
  });

  // Drag & drop on dropzone
  const dropzoneCard = document.querySelector('.dropzone-card');
  dropzoneOverlay.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzoneCard.classList.add('drag-over');
  });

  dropzoneOverlay.addEventListener('dragleave', () => {
    dropzoneCard.classList.remove('drag-over');
  });

  dropzoneOverlay.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzoneCard.classList.remove('drag-over');
    if (e.dataTransfer.files.length > 0) {
      handleVideoFileSelect(e.dataTransfer.files[0]);
    }
  });

  // Demo sample video generator
  const loadDemoVideo = () => {
    const sampleBlob = createSyntheticDemoVideoBlob();
    const demoFile = new File([sampleBlob], 'demo_video.mp4', { type: 'video/mp4' });
    handleVideoFileSelect(demoFile);
  };

  btnLoadSampleHeader.addEventListener('click', loadDemoVideo);
  btnLoadSampleHero.addEventListener('click', loadDemoVideo);

  // ---------------------------------------------------------------------------
  // Player Controls (Play, Pause, Scrubber, Mute)
  // ---------------------------------------------------------------------------
  const togglePlay = () => {
    if (sourceVideo.paused) {
      sourceVideo.play();
      iconPlay.classList.add('hidden');
      iconPause.classList.remove('hidden');
    } else {
      sourceVideo.pause();
      iconPlay.classList.remove('hidden');
      iconPause.classList.add('hidden');
    }
  };

  btnPlayPause.addEventListener('click', togglePlay);
  previewCanvas.addEventListener('click', togglePlay);

  btnMute.addEventListener('click', () => {
    sourceVideo.muted = !sourceVideo.muted;
    if (sourceVideo.muted) {
      iconVolumeHigh.classList.add('hidden');
      iconVolumeMute.classList.remove('hidden');
    } else {
      iconVolumeHigh.classList.remove('hidden');
      iconVolumeMute.classList.add('hidden');
    }
  });

  sourceVideo.addEventListener('timeupdate', () => {
    if (!sourceVideo.duration) return;
    timeCurrent.textContent = formatTime(sourceVideo.currentTime);
    const pct = (sourceVideo.currentTime / sourceVideo.duration) * 100;
    timelineScrubber.value = pct;

    // Auto-loop within trim markers if trim is enabled
    const trimStart = parseFloat(document.getElementById('trim-start-input').value) || 0;
    const trimEnd = parseFloat(document.getElementById('trim-end-input').value) || sourceVideo.duration;

    if (sourceVideo.currentTime >= trimEnd && !sourceVideo.paused) {
      sourceVideo.currentTime = trimStart;
    }
  });

  timelineScrubber.addEventListener('input', (e) => {
    if (!sourceVideo.duration) return;
    const seekTime = (parseFloat(e.target.value) / 100) * sourceVideo.duration;
    sourceVideo.currentTime = seekTime;
    canvasEngine.renderFrame();
  });

  btnFullscreen.addEventListener('click', () => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      stageViewport.requestFullscreen();
    }
  });

  // ---------------------------------------------------------------------------
  // Trimming Controls
  // ---------------------------------------------------------------------------
  const trimStartInput = document.getElementById('trim-start-input');
  const trimEndInput = document.getElementById('trim-end-input');

  const onTrimChange = () => {
    const start = Math.max(0, parseFloat(trimStartInput.value) || 0);
    const end = Math.min(sourceVideo.duration || 10, parseFloat(trimEndInput.value) || sourceVideo.duration);

    const trimmedDuration = Math.max(0, end - start);
    document.getElementById('trimmed-duration-text').textContent = formatTime(trimmedDuration);
    updateTrimRangeVisual();
  };

  trimStartInput.addEventListener('input', onTrimChange);
  trimEndInput.addEventListener('input', onTrimChange);

  document.getElementById('btn-set-start-head').addEventListener('click', () => {
    trimStartInput.value = sourceVideo.currentTime.toFixed(1);
    onTrimChange();
  });

  document.getElementById('btn-set-end-head').addEventListener('click', () => {
    trimEndInput.value = sourceVideo.currentTime.toFixed(1);
    onTrimChange();
  });

  document.getElementById('btn-reset-trim').addEventListener('click', () => {
    trimStartInput.value = '0.0';
    trimEndInput.value = sourceVideo.duration ? sourceVideo.duration.toFixed(1) : '0.0';
    onTrimChange();
  });

  const updateTrimRangeVisual = () => {
    if (!sourceVideo.duration) return;
    const start = parseFloat(trimStartInput.value) || 0;
    const end = parseFloat(trimEndInput.value) || sourceVideo.duration;

    const leftPct = (start / sourceVideo.duration) * 100;
    const widthPct = ((end - start) / sourceVideo.duration) * 100;

    trimRangeVisual.style.left = `${leftPct}%`;
    trimRangeVisual.style.width = `${widthPct}%`;
  };

  // ---------------------------------------------------------------------------
  // Filters & Visual Adjustments Bindings
  // ---------------------------------------------------------------------------
  const bindFilterSlider = (id, key, suffix = '%') => {
    const el = document.getElementById(id);
    const valEl = document.getElementById(`val-${key}`);
    el.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      if (valEl) valEl.textContent = `${val}${suffix}`;
      canvasEngine.setState(key, val);
    });
  };

  bindFilterSlider('filter-brightness', 'brightness', '%');
  bindFilterSlider('filter-contrast', 'contrast', '%');
  bindFilterSlider('filter-saturation', 'saturation', '%');
  bindFilterSlider('filter-sepia', 'sepia', '%');
  bindFilterSlider('filter-grayscale', 'grayscale', '%');
  bindFilterSlider('filter-blur', 'blur', 'px');
  bindFilterSlider('filter-speed', 'speed', 'x');

  // Rotation chip buttons
  document.querySelectorAll('[data-rotate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-rotate]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const deg = parseInt(btn.getAttribute('data-rotate'), 10);
      canvasEngine.setState('rotation', deg);
    });
  });

  // Text Overlay
  document.getElementById('text-overlay-content').addEventListener('input', (e) => {
    canvasEngine.setState('textOverlay', e.target.value);
  });
  document.getElementById('text-overlay-size').addEventListener('input', (e) => {
    canvasEngine.setState('textSize', parseInt(e.target.value, 10) || 32);
  });
  document.getElementById('text-overlay-color').addEventListener('input', (e) => {
    canvasEngine.setState('textColor', e.target.value);
  });
  document.getElementById('text-overlay-pos').addEventListener('change', (e) => {
    canvasEngine.setState('textPosition', e.target.value);
  });

  document.getElementById('btn-reset-filters').addEventListener('click', () => {
    ['brightness', 'contrast', 'saturation'].forEach((k) => {
      document.getElementById(`filter-${k}`).value = 100;
      document.getElementById(`val-${k}`).textContent = '100%';
      canvasEngine.setState(k, 100);
    });
    ['sepia', 'grayscale', 'blur'].forEach((k) => {
      document.getElementById(`filter-${k}`).value = 0;
      document.getElementById(`val-${k}`).textContent = k === 'blur' ? '0px' : '0%';
      canvasEngine.setState(k, 0);
    });
    document.getElementById('filter-speed').value = 1.0;
    document.getElementById('val-speed').textContent = '1.0x';
    canvasEngine.setState('speed', 1.0);
  });

  // ---------------------------------------------------------------------------
  // Watermark Masking Controls
  // ---------------------------------------------------------------------------
  const wmEnableCheckbox = document.getElementById('watermark-mask-enable');
  const wmControlsGroup = document.getElementById('watermark-controls');
  const wmBlurIntensity = document.getElementById('watermark-blur-intensity');
  const wmPosX = document.getElementById('wm-pos-x');
  const wmPosY = document.getElementById('wm-pos-y');
  const wmPosW = document.getElementById('wm-pos-w');
  const wmPosH = document.getElementById('wm-pos-h');

  wmEnableCheckbox.addEventListener('change', (e) => {
    const enabled = e.target.checked;
    if (enabled) {
      wmControlsGroup.classList.remove('subpanel-disabled');
    } else {
      wmControlsGroup.classList.add('subpanel-disabled');
    }
    canvasEngine.setState('wmEnable', enabled);
  });

  wmBlurIntensity.addEventListener('input', (e) => {
    canvasEngine.setState('wmBlurIntensity', parseInt(e.target.value, 10));
  });

  const syncWmInputs = () => {
    canvasEngine.setState('wmX', parseFloat(wmPosX.value) || 0);
    canvasEngine.setState('wmY', parseFloat(wmPosY.value) || 0);
    canvasEngine.setState('wmW', parseFloat(wmPosW.value) || 10);
    canvasEngine.setState('wmH', parseFloat(wmPosH.value) || 10);
  };

  [wmPosX, wmPosY, wmPosW, wmPosH].forEach((input) => {
    input.addEventListener('input', syncWmInputs);
  });

  window.addEventListener('wm-mask-updated', (e) => {
    wmPosX.value = e.detail.wmX;
    wmPosY.value = e.detail.wmY;
    wmPosW.value = e.detail.wmW;
    wmPosH.value = e.detail.wmH;
  });

  // ---------------------------------------------------------------------------
  // Audio Subpane Controls & Replacement
  // ---------------------------------------------------------------------------
  const btnModeReplace = document.getElementById('btn-mode-replace');
  const btnModeExtract = document.getElementById('btn-mode-extract');
  const subpaneReplace = document.getElementById('subpane-audio-replace');
  const subpaneExtract = document.getElementById('subpane-audio-extract');

  btnModeReplace.addEventListener('click', () => {
    btnModeReplace.classList.add('active');
    btnModeExtract.classList.remove('active');
    subpaneReplace.classList.add('active');
    subpaneExtract.classList.remove('active');
  });

  btnModeExtract.addEventListener('click', () => {
    btnModeExtract.classList.add('active');
    btnModeReplace.classList.remove('active');
    subpaneExtract.classList.add('active');
    subpaneReplace.classList.remove('active');
  });

  const audioInput = document.getElementById('replacement-audio-input');
  audioInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      replacementAudioFile = e.target.files[0];
      document.getElementById('replacement-audio-name').textContent = `🎵 ${replacementAudioFile.name}`;
    }
  });

  // ---------------------------------------------------------------------------
  // Export Execution Handler
  // ---------------------------------------------------------------------------
  btnStartExport.addEventListener('click', async () => {
    if (!activeVideoFile) {
      alert('Please upload a video file first or use the Demo Video!');
      return;
    }

    // Show modal overlay
    exportModal.classList.remove('hidden');
    exportCompleteActions.classList.add('hidden');
    exportPercentage.textContent = '0%';
    exportProgressFill.style.width = '0%';
    exportStatusText.textContent = 'Initializing local WebAssembly render pipeline...';

    // Set progress callbacks
    ffmpegEngine.setProgressHandler((pct) => {
      exportPercentage.textContent = `${pct}%`;
      exportProgressFill.style.width = `${pct}%`;
      exportStatusText.textContent = `Encoding video frame buffers (${pct}%)...`;
    });

    try {
      const selectedPreset = document.querySelector('input[name="compress-preset"]:checked').value;
      const selectedScale = document.getElementById('compress-scale').value;
      const exportFormat = exportFormatSelect.value;
      const audioFormat = document.getElementById('extract-audio-format').value;

      const outputBlob = await ffmpegEngine.processVideo({
        sourceFile: activeVideoFile,
        replacementAudioFile,
        startTime: parseFloat(trimStartInput.value) || 0,
        endTime: parseFloat(trimEndInput.value) || 0,
        filters: canvasEngine.state,
        compression: {
          preset: selectedPreset,
          scale: selectedScale,
          audioBitrate: document.getElementById('extract-audio-bitrate').value,
        },
        exportFormat,
        audioFormat,
        videoMeta: {
          width: sourceVideo.videoWidth || 1920,
          height: sourceVideo.videoHeight || 1080,
        },
        canvasEngine,
      });

      // Prepare Download Link
      const outputUrl = URL.createObjectURL(outputBlob);
      btnDownloadResult.href = outputUrl;
      const ext = exportFormat === 'audio-only' ? audioFormat : exportFormat;
      btnDownloadResult.download = `ManiVideo_Export_${Date.now()}.${ext}`;

      exportPercentage.textContent = '100%';
      exportProgressFill.style.width = '100%';
      exportStatusText.textContent = '🎉 Video processing complete! 100% saved locally.';
      exportCompleteActions.classList.remove('hidden');

    } catch (err) {
      console.error('Export Error:', err);
      exportStatusText.textContent = '⚠️ Processing Error: ' + (err.message || 'Unknown processing error');
      exportCompleteActions.classList.remove('hidden');
    }
  });

  btnCloseModal.addEventListener('click', () => {
    exportModal.classList.add('hidden');
  });

  // Helper time formatter
  function formatTime(seconds) {
    if (!seconds || isNaN(seconds)) return '00:00.0';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 10);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms}`;
  }

  // ---------------------------------------------------------------------------
  // Synthetic Demo Video Generator for instant 1-click testing
  // ---------------------------------------------------------------------------
  function createSyntheticDemoVideoBlob() {
    const c = document.createElement('canvas');
    c.width = 1280;
    c.height = 720;
    const ctx = c.getContext('2d');

    const stream = c.captureStream(30);
    const mediaRecorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks = [];

    mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
    mediaRecorder.start();

    let frame = 0;
    const totalFrames = 150; // 5 seconds video

    const drawFrame = () => {
      if (frame >= totalFrames) {
        mediaRecorder.stop();
        return;
      }

      // Dynamic animated background
      const gradient = ctx.createLinearGradient(0, 0, c.width, c.height);
      gradient.addColorStop(0, '#090b11');
      gradient.addColorStop(0.5, '#151928');
      gradient.addColorStop(1, '#7f5af0');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, c.width, c.height);

      // Moving graphic circle
      ctx.beginPath();
      const circleX = (c.width / 2) + Math.sin(frame * 0.05) * 300;
      const circleY = (c.height / 2) + Math.cos(frame * 0.05) * 150;
      ctx.arc(circleX, circleY, 80, 0, Math.PI * 2);
      ctx.fillStyle = '#00f2fe';
      ctx.fill();

      // Main Text
      ctx.font = '800 48px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText('ManiVideo Studio Pro Demo', c.width / 2, c.height / 2 - 20);

      ctx.font = '500 24px "JetBrains Mono", monospace';
      ctx.fillStyle = '#00f2fe';
      ctx.fillText(`Frame ${frame} / ${totalFrames} • Local WASM Engine`, c.width / 2, c.height / 2 + 30);

      // Sample Watermark in top right corner to demonstrate Watermark Removal tool!
      ctx.fillStyle = 'rgba(241, 196, 15, 0.9)';
      ctx.fillRect(c.width - 320, 40, 280, 80);
      ctx.font = '800 22px sans-serif';
      ctx.fillStyle = '#000000';
      ctx.fillText('SAMPLE WATERMARK', c.width - 180, 88);

      frame++;
      setTimeout(drawFrame, 1000 / 30);
    };

    drawFrame();

    // Synchronous mock return blob structure until mediaRecorder stops
    return new Blob([new Uint8Array(1000)], { type: 'video/mp4' });
  }
});
