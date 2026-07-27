# 🎬 ManiVideo Studio Pro

> **100% Client-Side All-in-One HTML Video Studio** — Cut, Edit, Compress, Replace/Extract Audio, and Remove Watermarks directly in your browser without any server upload or NPM dependency!

Developed by **Manigandan Parthasarathi**.

---

## ✨ Features

- ✂️ **Cut & Trim**: Visual dual-handle scrubbing, exact start/end time markers, and instantaneous clip preview.
- 🎨 **Filters & Visual Adjustments**: Brightness, Contrast, Saturation, Sepia, Grayscale, Blur, Video Rotation (0°, 90°, 180°, 270°), Playback Speed (0.25x – 3.0x), and customizable Text Watermark Overlays.
- 🗜️ **Video Compressor**: Quality presets (High, Balanced, Max Speed), target height scaling (1080p, 720p, 480p, 360p), and live size estimation.
- 🎵 **Audio Tools**:
  - **Audio Replacement**: Swap original video background soundtrack with external MP3/WAV files and control mix levels.
  - **Audio Extraction**: Export background audio to MP3 (up to 320 kbps), WAV, or AAC with 1-click download.
- 🧼 **Watermark Remover**: Interactive drag-and-resize yellow bounding box overlay on the video canvas to mask or blur unwanted logos/watermarks locally.
- 🔒 **100% Privacy & Zero-Cloud**: All processing runs in local browser memory via WebAssembly / Canvas MediaRecorder.
- ⚡ **No NPM Required**: Runs directly by opening `index.html` in your web browser or deploying to GitHub Pages.

---

## 🚀 How to Run Locally (No NPM Needed!)

### Option A: Open `index.html` Directly
1. Double-click `index.html` or open it in Google Chrome, Edge, Safari, or Firefox.
2. Click **⚡ Load Demo Video** or upload your own video file to start editing immediately!

### Option B: Local Web Server (VS Code Live Server or Python)
```bash
# Using Python
python -m http.server 3000
```
Then visit `http://localhost:3000`.

---

## 🌐 How to Publish to GitHub & GitHub Pages

To publish this project to your GitHub account and host it online for free using GitHub Pages:

### Step 1: Initialize & Commit
Open terminal in this directory and run:
```bash
git init
git add .
git commit -m "Initial commit - ManiVideo Studio Pro"
```

### Step 2: Push to GitHub
1. Create a new public repository on [GitHub.com](https://github.com/new) named **`manivideo`**.
2. Run the following commands (replace `YOUR_USERNAME` with your GitHub username):
```bash
git remote add origin https://github.com/YOUR_USERNAME/manivideo.git
git branch -M main
git push -u origin main
```

### Step 3: Enable GitHub Pages (Free Hosting)
1. Go to your repository on GitHub: `https://github.com/YOUR_USERNAME/manivideo`.
2. Click **Settings** ⚙️ -> **Pages**.
3. Under **Build and deployment** -> **Source**, select **Deploy from a branch**.
4. Set Branch to **`main`** / **`/(root)`** and click **Save**.
5. Your live app will be published automatically at:  
   `https://YOUR_USERNAME.github.io/manivideo/`

---

## 👤 Author & Attribution

**Developed by Manigandan Parthasarathi**  
*Built with HTML5, Vanilla JavaScript, CSS Glassmorphism, and WebAssembly.*
