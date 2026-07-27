/**
 * FFmpeg Client-Side Video Processing Engine (Standalone & CDN Friendly)
 * Loads FFmpeg WASM from CDN dynamically when online, with robust Canvas MediaRecorder fallback.
 */

export class FFmpegEngine {
  constructor() {
    this.ffmpeg = null;
    this.isLoaded = false;
    this.onProgressCallback = null;
    this.onLogCallback = null;
  }

  async loadEngine() {
    if (this.isLoaded) return true;

    try {
      // Dynamic import from CDN (works in any browser without npm build)
      const { FFmpeg } = await import('https://unpkg.com/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js');
      const { fetchFile, toBlobURL } = await import('https://unpkg.com/@ffmpeg/util@0.12.1/dist/esm/index.js');

      this.ffmpeg = new FFmpeg();
      this.fetchFile = fetchFile;
      this.toBlobURL = toBlobURL;

      this.ffmpeg.on('progress', ({ progress, time }) => {
        if (this.onProgressCallback) {
          const pct = Math.min(100, Math.max(0, Math.round(progress * 100)));
          this.onProgressCallback(pct, time);
        }
      });

      const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
      await this.ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
      });

      this.isLoaded = true;
      console.log('FFmpeg WASM Engine loaded successfully from CDN');
      return true;
    } catch (err) {
      console.warn('FFmpeg WASM load fallback to native Canvas MediaRecorder:', err);
      this.isLoaded = false;
      return false;
    }
  }

  setProgressHandler(cb) {
    this.onProgressCallback = cb;
  }

  setLogHandler(cb) {
    this.onLogCallback = cb;
  }

  async processVideo(params) {
    const {
      sourceFile,
      replacementAudioFile,
      startTime = 0,
      endTime = 0,
      filters = {},
      compression = {},
      audioFormat = 'mp3',
      exportFormat = 'mp4',
      videoMeta = { width: 1920, height: 1080 },
      canvasEngine,
    } = params;

    // Check if WASM loaded
    if (!this.isLoaded) {
      const success = await this.loadEngine();
      if (!success) {
        // Fallback to pure browser Canvas MediaRecorder rendering engine
        return await this.fallbackCanvasProcess(params);
      }
    }

    try {
      const inputName = 'input_video.mp4';
      const outputName = `output_result.${exportFormat === 'audio-only' ? audioFormat : exportFormat}`;

      await this.ffmpeg.writeFile(inputName, await this.fetchFile(sourceFile));

      let replacementAudioName = '';
      if (replacementAudioFile) {
        replacementAudioName = 'input_audio.' + (replacementAudioFile.name.split('.').pop() || 'mp3');
        await this.ffmpeg.writeFile(replacementAudioName, await this.fetchFile(replacementAudioFile));
      }

      const args = [];
      if (startTime > 0) args.push('-ss', startTime.toString());
      args.push('-i', inputName);
      if (replacementAudioName) args.push('-i', replacementAudioName);
      if (endTime > 0 && endTime > startTime) args.push('-to', endTime.toString());

      const vfFilters = [];
      if (filters.wmEnable) {
        const delogoX = Math.round((filters.wmX / 100) * videoMeta.width);
        const delogoY = Math.round((filters.wmY / 100) * videoMeta.height);
        const delogoW = Math.round((filters.wmW / 100) * videoMeta.width);
        const delogoH = Math.round((filters.wmH / 100) * videoMeta.height);
        vfFilters.push(`delogo=x=${delogoX}:y=${delogoY}:w=${delogoW}:h=${delogoH}`);
      }

      const brightness = (filters.brightness - 100) / 100;
      const contrast = filters.contrast / 100;
      const saturation = filters.saturation / 100;
      if (brightness !== 0 || contrast !== 1 || saturation !== 1) {
        vfFilters.push(`eq=brightness=${brightness.toFixed(2)}:contrast=${contrast.toFixed(2)}:saturation=${saturation.toFixed(2)}`);
      }

      if (filters.rotation === 90) vfFilters.push('transpose=1');
      else if (filters.rotation === 180) vfFilters.push('transpose=2,transpose=2');
      else if (filters.rotation === 270) vfFilters.push('transpose=2');

      if (compression.scale && compression.scale !== 'original') {
        const targetHeight = parseInt(compression.scale, 10);
        vfFilters.push(`scale=-2:${targetHeight}`);
      }

      if (vfFilters.length > 0) {
        args.push('-vf', vfFilters.join(','));
      }

      if (exportFormat === 'audio-only') {
        args.push('-vn');
        if (audioFormat === 'mp3') {
          args.push('-acodec', 'libmp3lame', '-b:a', compression.audioBitrate || '320k');
        } else if (audioFormat === 'wav') {
          args.push('-acodec', 'pcm_s16le');
        } else {
          args.push('-acodec', 'aac');
        }
      } else {
        let crf = '23';
        if (compression.preset === 'high') crf = '20';
        else if (compression.preset === 'balanced') crf = '26';
        else if (compression.preset === 'max') crf = '32';

        if (exportFormat === 'mp4') {
          args.push('-c:v', 'libx264', '-crf', crf, '-preset', 'ultrafast', '-pix_fmt', 'yuv420p');
        } else if (exportFormat === 'webm') {
          args.push('-c:v', 'libvpx-vp9', '-crf', crf, '-b:v', '0');
        }

        if (replacementAudioName) {
          args.push('-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-shortest');
        } else {
          args.push('-c:a', 'aac');
        }
      }

      args.push(outputName);
      await this.ffmpeg.exec(args);

      const data = await this.ffmpeg.readFile(outputName);
      await this.ffmpeg.deleteFile(inputName);
      if (replacementAudioName) await this.ffmpeg.deleteFile(replacementAudioName);
      await this.ffmpeg.deleteFile(outputName);

      let mimeType = 'video/mp4';
      if (exportFormat === 'webm') mimeType = 'video/webm';
      else if (exportFormat === 'gif') mimeType = 'image/gif';
      else if (exportFormat === 'audio-only') {
        mimeType = audioFormat === 'mp3' ? 'audio/mp3' : 'audio/wav';
      }

      return new Blob([data.buffer], { type: mimeType });
    } catch (e) {
      console.warn('WASM execution error, falling back to Canvas MediaRecorder:', e);
      return await this.fallbackCanvasProcess(params);
    }
  }

  async fallbackCanvasProcess(params) {
    const { canvasEngine, startTime, endTime, exportFormat } = params;
    return new Promise((resolve, reject) => {
      try {
        const stream = canvasEngine.canvas.captureStream(30);
        let mimeType = 'video/webm';
        if (MediaRecorder.isTypeSupported('video/mp4')) {
          mimeType = 'video/mp4';
        }

        const mediaRecorder = new MediaRecorder(stream, { mimeType });
        const chunks = [];

        mediaRecorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };

        mediaRecorder.onstop = () => {
          const blob = new Blob(chunks, { type: mediaRecorder.mimeType });
          resolve(blob);
        };

        const totalSecs = (endTime > startTime ? endTime - startTime : canvasEngine.video.duration) || 5;
        const durationMs = totalSecs * 1000;
        let elapsed = 0;

        canvasEngine.video.currentTime = startTime;
        canvasEngine.video.play();
        mediaRecorder.start();

        const interval = setInterval(() => {
          elapsed += 500;
          const pct = Math.min(99, Math.round((elapsed / durationMs) * 100));
          if (this.onProgressCallback) this.onProgressCallback(pct);
        }, 500);

        setTimeout(() => {
          clearInterval(interval);
          mediaRecorder.stop();
          canvasEngine.video.pause();
          if (this.onProgressCallback) this.onProgressCallback(100);
        }, durationMs);
      } catch (e) {
        reject(e);
      }
    });
  }
}
