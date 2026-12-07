(function () {
  const ASPECT_DIMS = {
    '16:9': { width: 1280, height: 720 },
    '9:16': { width: 720, height: 1280 },
    '1:1': { width: 720, height: 720 },
    '4:5': { width: 720, height: 900 }
  };

  const FILTER_PRESETS = {
    normal: { brightness: 100, contrast: 100, saturate: 100, sepia: 0, grayscale: 0 },
    bw: { brightness: 105, contrast: 115, saturate: 0, sepia: 0, grayscale: 100 },
    sepia: { brightness: 102, contrast: 105, saturate: 95, sepia: 85, grayscale: 0 },
    retro: { brightness: 95, contrast: 118, saturate: 82, sepia: 38, grayscale: 0 },
    vivid: { brightness: 106, contrast: 114, saturate: 145, sepia: 0, grayscale: 0 }
  };

  class VideoEditor {
    constructor() {
      this.canvas = document.getElementById('video-canvas');
      if (!this.canvas) return;
      this.ctx = this.canvas.getContext('2d');

      this.videoEl = document.createElement('video');
      this.videoEl.playsInline = true;
      this.videoEl.crossOrigin = 'anonymous';

      this.audioEl = document.createElement('audio');
      this.audioEl.loop = true;
      this.audioEl.crossOrigin = 'anonymous';

      this.audioCtx = null;
      this.origGain = null;
      this.musicGain = null;
      this.audioDest = null;

      this.clips = [];
      this.activeClipIndex = -1;
      this.musicUrl = null;
      this.musicName = '';

      this.isPlaying = false;
      this.isExporting = false;
      this.rafId = null;
      this.isDraggingText = false;

      this.state = {
        aspectRatio: '16:9',
        width: 1280,
        height: 720,
        muteOrig: false,
        origVol: 100,
        musicVol: 75,
        filter: { ...FILTER_PRESETS.normal },
        textOverlay: {
          text: '',
          fontSize: 48,
          color: '#ffffff',
          bgEnabled: true,
          bgColor: 'rgba(15, 23, 42, 0.65)',
          xPct: 50,
          yPct: 82
        }
      };

      this.bindElements();
      this.bindEvents();
      this.syncInputsFromState();
      this.renderFrame();
    }

    bindElements() {
      this.el = {
        videoInput: document.getElementById('video-file-input'),
        audioInput: document.getElementById('audio-file-input'),
        audioLabel: document.getElementById('audio-file-label'),
        clearAudioBtn: document.getElementById('clear-audio-btn'),
        clipList: document.getElementById('video-clip-list'),
        trimLabel: document.getElementById('trim-active-label'),
        trimStartRange: document.getElementById('trim-start-range'),
        trimStartNum: document.getElementById('trim-start-num'),
        trimStartVal: document.getElementById('trim-start-val'),
        trimEndRange: document.getElementById('trim-end-range'),
        trimEndNum: document.getElementById('trim-end-num'),
        trimEndVal: document.getElementById('trim-end-val'),
        muteOrig: document.getElementById('video-mute-orig'),
        origVol: document.getElementById('video-orig-vol'),
        origVolVal: document.getElementById('orig-vol-val'),
        musicVol: document.getElementById('video-music-vol'),
        musicVolVal: document.getElementById('music-vol-val'),
        aspectSelect: document.getElementById('video-aspect-select'),
        resBadge: document.getElementById('video-res-badge'),
        playBtn: document.getElementById('video-play-btn'),
        stopBtn: document.getElementById('video-stop-btn'),
        timeReadout: document.getElementById('video-time-readout'),
        seekBar: document.getElementById('video-seek-bar'),
        exportFormat: document.getElementById('video-export-format'),
        exportBtn: document.getElementById('video-export-btn'),
        exportProgress: document.getElementById('video-export-progress'),
        filterReset: document.getElementById('video-filter-reset'),
        filterPresets: document.getElementById('video-filter-presets'),
        fBright: document.getElementById('vf-bright'),
        fBrightVal: document.getElementById('vf-bright-val'),
        fContrast: document.getElementById('vf-contrast'),
        fContrastVal: document.getElementById('vf-contrast-val'),
        fSaturate: document.getElementById('vf-saturate'),
        fSaturateVal: document.getElementById('vf-saturate-val'),
        fSepia: document.getElementById('vf-sepia'),
        fSepiaVal: document.getElementById('vf-sepia-val'),
        fGray: document.getElementById('vf-gray'),
        fGrayVal: document.getElementById('vf-gray-val'),
        tInput: document.getElementById('vtext-input'),
        tSize: document.getElementById('vtext-size'),
        tColor: document.getElementById('vtext-color'),
        tX: document.getElementById('vtext-x'),
        tY: document.getElementById('vtext-y'),
        tBgToggle: document.getElementById('vtext-bg-toggle')
      };
    }

    bindEvents() {
      this.el.videoInput.addEventListener('change', (e) => this.handleVideoFiles(e.target.files));
      this.el.audioInput.addEventListener('change', (e) => this.handleAudioFile(e.target.files[0]));
      this.el.clearAudioBtn.addEventListener('click', () => this.clearAudio());

      this.el.aspectSelect.addEventListener('change', () => {
        const dims = ASPECT_DIMS[this.el.aspectSelect.value] || ASPECT_DIMS['16:9'];
        this.state.aspectRatio = this.el.aspectSelect.value;
        this.state.width = dims.width;
        this.state.height = dims.height;
        this.canvas.width = dims.width;
        this.canvas.height = dims.height;
        this.el.resBadge.textContent = `${dims.width} × ${dims.height}`;
        this.renderFrame();
      });

      const onTrimStartChange = (val) => this.updateActiveTrim('start', parseFloat(val));
      const onTrimEndChange = (val) => this.updateActiveTrim('end', parseFloat(val));
      this.el.trimStartRange.addEventListener('input', (e) => onTrimStartChange(e.target.value));
      this.el.trimStartNum.addEventListener('change', (e) => onTrimStartChange(e.target.value));
      this.el.trimEndRange.addEventListener('input', (e) => onTrimEndChange(e.target.value));
      this.el.trimEndNum.addEventListener('change', (e) => onTrimEndChange(e.target.value));

      this.el.muteOrig.addEventListener('change', () => {
        this.state.muteOrig = this.el.muteOrig.checked;
        this.updateAudioGains();
      });
      this.el.origVol.addEventListener('input', () => {
        this.state.origVol = Number(this.el.origVol.value);
        this.el.origVolVal.textContent = `${this.state.origVol}%`;
        this.updateAudioGains();
      });
      this.el.musicVol.addEventListener('input', () => {
        this.state.musicVol = Number(this.el.musicVol.value);
        this.el.musicVolVal.textContent = `${this.state.musicVol}%`;
        this.updateAudioGains();
      });

      this.el.playBtn.addEventListener('click', () => {
        if (this.isPlaying) {
          this.pause();
        } else {
          this.playSequence();
        }
      });
      this.el.stopBtn.addEventListener('click', () => this.stop());
      this.el.seekBar.addEventListener('input', () => this.seekGlobal(parseFloat(this.el.seekBar.value)));

      this.el.exportBtn.addEventListener('click', () => this.exportVideo());

      // Filter presets & sliders
      this.el.filterPresets.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-vpreset]');
        if (!btn) return;
        const preset = FILTER_PRESETS[btn.dataset.vpreset];
        if (!preset) return;
        this.state.filter = { ...preset };
        this.el.filterPresets.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
        btn.classList.add('active');
        this.syncFilterInputs();
        this.renderFrame();
      });

      this.el.filterReset.addEventListener('click', () => {
        this.state.filter = { ...FILTER_PRESETS.normal };
        this.el.filterPresets.querySelectorAll('.chip').forEach((c) => {
          c.classList.toggle('active', c.dataset.vpreset === 'normal');
        });
        this.syncFilterInputs();
        this.renderFrame();
      });

      const bindFilterSlider = (inputEl, key, labelEl) => {
        inputEl.addEventListener('input', () => {
          this.state.filter[key] = Number(inputEl.value);
          labelEl.textContent = `${inputEl.value}%`;
          this.renderFrame();
        });
      };
      bindFilterSlider(this.el.fBright, 'brightness', this.el.fBrightVal);
      bindFilterSlider(this.el.fContrast, 'contrast', this.el.fContrastVal);
      bindFilterSlider(this.el.fSaturate, 'saturate', this.el.fSaturateVal);
      bindFilterSlider(this.el.fSepia, 'sepia', this.el.fSepiaVal);
      bindFilterSlider(this.el.fGray, 'grayscale', this.el.fGrayVal);

      // Text overlay controls
      this.el.tInput.addEventListener('input', () => {
        this.state.textOverlay.text = this.el.tInput.value;
        this.renderFrame();
      });
      this.el.tSize.addEventListener('input', () => {
        this.state.textOverlay.fontSize = Math.max(14, Number(this.el.tSize.value) || 48);
        this.renderFrame();
      });
      this.el.tColor.addEventListener('input', () => {
        this.state.textOverlay.color = this.el.tColor.value;
        this.renderFrame();
      });
      this.el.tX.addEventListener('input', () => {
        this.state.textOverlay.xPct = Number(this.el.tX.value);
        this.renderFrame();
      });
      this.el.tY.addEventListener('input', () => {
        this.state.textOverlay.yPct = Number(this.el.tY.value);
        this.renderFrame();
      });
      this.el.tBgToggle.addEventListener('change', () => {
        this.state.textOverlay.bgEnabled = this.el.tBgToggle.checked;
        this.renderFrame();
      });

      // Drag text directly on canvas
      const updatePosFromPointer = (clientX, clientY) => {
        const rect = this.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const xPct = Math.min(95, Math.max(5, ((clientX - rect.left) / rect.width) * 100));
        const yPct = Math.min(95, Math.max(5, ((clientY - rect.top) / rect.height) * 100));
        this.state.textOverlay.xPct = Math.round(xPct);
        this.state.textOverlay.yPct = Math.round(yPct);
        this.el.tX.value = this.state.textOverlay.xPct;
        this.el.tY.value = this.state.textOverlay.yPct;
        this.renderFrame();
      };

      this.canvas.addEventListener('pointerdown', (e) => {
        if (!this.state.textOverlay.text.trim()) return;
        this.isDraggingText = true;
        this.canvas.setPointerCapture(e.pointerId);
        updatePosFromPointer(e.clientX, e.clientY);
      });
      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.isDraggingText) return;
        updatePosFromPointer(e.clientX, e.clientY);
      });
      this.canvas.addEventListener('pointerup', () => {
        this.isDraggingText = false;
      });
    }

    ensureAudioGraph() {
      if (!this.audioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.audioCtx = new AudioCtx();
        const videoSource = this.audioCtx.createMediaElementSource(this.videoEl);
        const musicSource = this.audioCtx.createMediaElementSource(this.audioEl);

        this.origGain = this.audioCtx.createGain();
        this.musicGain = this.audioCtx.createGain();
        this.audioDest = this.audioCtx.createMediaStreamDestination();

        videoSource.connect(this.origGain);
        musicSource.connect(this.musicGain);

        this.origGain.connect(this.audioCtx.destination);
        this.origGain.connect(this.audioDest);

        this.musicGain.connect(this.audioCtx.destination);
        this.musicGain.connect(this.audioDest);
      }

      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
      this.updateAudioGains();
    }

    updateAudioGains() {
      if (!this.origGain || !this.musicGain) return;
      this.origGain.gain.value = this.state.muteOrig ? 0 : this.state.origVol / 100;
      this.musicGain.gain.value = this.musicUrl ? this.state.musicVol / 100 : 0;
    }

    async handleVideoFiles(fileList) {
      const files = Array.from(fileList || []);
      if (!files.length) return;

      for (const file of files) {
        const url = URL.createObjectURL(file);
        const duration = await this.probeVideoDuration(url);
        this.clips.push({
          id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
          name: file.name,
          url,
          duration: duration || 5,
          startTime: 0,
          endTime: duration || 5
        });
      }

      if (this.activeClipIndex === -1 && this.clips.length > 0) {
        await this.selectClip(0);
      } else {
        this.renderClipList();
        this.updateTimelineReadout();
      }
      this.el.videoInput.value = '';
      window.MontajApp?.showToast(`${files.length} ta video brauzer xotirasiga yuklandi.`, 'success');
    }

    probeVideoDuration(url) {
      return new Promise((resolve) => {
        const temp = document.createElement('video');
        temp.preload = 'metadata';
        temp.onloadedmetadata = () => {
          const dur = Number.isFinite(temp.duration) ? Number(temp.duration.toFixed(1)) : 5;
          resolve(dur);
        };
        temp.onerror = () => resolve(5);
        temp.src = url;
      });
    }

    handleAudioFile(file) {
      if (!file) return;
      if (this.musicUrl) URL.revokeObjectURL(this.musicUrl);
      this.musicUrl = URL.createObjectURL(file);
      this.musicName = file.name;
      this.audioEl.src = this.musicUrl;
      this.el.audioLabel.textContent = file.name;
      this.el.clearAudioBtn.classList.remove('hidden');
      this.updateAudioGains();
      window.MontajApp?.showToast('Fon musiqasi ulandi.', 'success');
    }

    clearAudio() {
      this.audioEl.pause();
      if (this.musicUrl) URL.revokeObjectURL(this.musicUrl);
      this.musicUrl = null;
      this.musicName = '';
      this.audioEl.removeAttribute('src');
      this.el.audioLabel.textContent = 'Tanlanmagan';
      this.el.clearAudioBtn.classList.add('hidden');
      this.updateAudioGains();
    }

    async selectClip(index) {
      if (index < 0 || index >= this.clips.length) return;
      this.activeClipIndex = index;
      const clip = this.clips[index];
      await this.loadClipIntoPlayer(clip, clip.startTime);
      this.syncTrimControls();
      this.renderClipList();
      this.updateTimelineReadout();
    }

    loadClipIntoPlayer(clip, seekTo) {
      return new Promise((resolve) => {
        const onSeeked = () => {
          this.videoEl.removeEventListener('seeked', onSeeked);
          this.renderFrame();
          resolve();
        };

        if (this.videoEl.src !== clip.url) {
          this.videoEl.src = clip.url;
          this.videoEl.onloadeddata = () => {
            this.videoEl.addEventListener('seeked', onSeeked);
            this.videoEl.currentTime = Math.min(seekTo, clip.duration);
          };
        } else {
          this.videoEl.addEventListener('seeked', onSeeked);
          this.videoEl.currentTime = Math.min(seekTo, clip.duration);
        }
      });
    }

    renderClipList() {
      if (!this.clips.length) {
        this.el.clipList.innerHTML = '<div class="muted-note">Hali video yuklanmadi.</div>';
        return;
      }

      this.el.clipList.innerHTML = '';
      this.clips.forEach((clip, idx) => {
        const item = document.createElement('div');
        item.className = `clip-item ${idx === this.activeClipIndex ? 'active' : ''}`;
        const len = Math.max(0.1, clip.endTime - clip.startTime).toFixed(1);
        item.innerHTML = `
          <div class="clip-info">
            <div class="clip-name">${idx + 1}. ${this.escapeHtml(clip.name)}</div>
            <div class="clip-sub">${clip.startTime.toFixed(1)}s – ${clip.endTime.toFixed(1)}s (${len}s)</div>
          </div>
          <div class="clip-actions">
            <button type="button" class="btn btn-ghost btn-sm" data-act="up" title="Yuqoriga">↑</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="down" title="Pastga">↓</button>
            <button type="button" class="btn btn-danger btn-sm" data-act="del" title="O'chirish">×</button>
          </div>
        `;
        item.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-act]');
          if (!btn) {
            this.selectClip(idx);
            return;
          }
          e.stopPropagation();
          const act = btn.dataset.act;
          if (act === 'up' && idx > 0) {
            [this.clips[idx - 1], this.clips[idx]] = [this.clips[idx], this.clips[idx - 1]];
            if (this.activeClipIndex === idx) this.activeClipIndex = idx - 1;
            else if (this.activeClipIndex === idx - 1) this.activeClipIndex = idx;
            this.renderClipList();
          } else if (act === 'down' && idx < this.clips.length - 1) {
            [this.clips[idx + 1], this.clips[idx]] = [this.clips[idx], this.clips[idx + 1]];
            if (this.activeClipIndex === idx) this.activeClipIndex = idx + 1;
            else if (this.activeClipIndex === idx + 1) this.activeClipIndex = idx;
            this.renderClipList();
          } else if (act === 'del') {
            URL.revokeObjectURL(clip.url);
            this.clips.splice(idx, 1);
            if (!this.clips.length) {
              this.stop();
              this.activeClipIndex = -1;
              this.videoEl.removeAttribute('src');
              this.renderFrame();
            } else {
              this.selectClip(Math.min(idx, this.clips.length - 1));
            }
            this.renderClipList();
            this.syncTrimControls();
            this.updateTimelineReadout();
          }
        });
        this.el.clipList.appendChild(item);
      });
    }

    syncTrimControls() {
      const clip = this.clips[this.activeClipIndex];
      if (!clip) {
        this.el.trimLabel.textContent = 'Klip tanlanmagan';
        this.el.trimStartRange.disabled = true;
        this.el.trimEndRange.disabled = true;
        return;
      }

      this.el.trimStartRange.disabled = false;
      this.el.trimEndRange.disabled = false;
      this.el.trimLabel.textContent = clip.name.slice(0, 18);

      this.el.trimStartRange.max = clip.duration;
      this.el.trimEndRange.max = clip.duration;
      this.el.trimStartRange.value = clip.startTime;
      this.el.trimStartNum.value = clip.startTime;
      this.el.trimStartVal.textContent = `${clip.startTime.toFixed(1)}s`;

      this.el.trimEndRange.value = clip.endTime;
      this.el.trimEndNum.value = clip.endTime;
      this.el.trimEndVal.textContent = `${clip.endTime.toFixed(1)}s`;
    }

    updateActiveTrim(which, rawVal) {
      const clip = this.clips[this.activeClipIndex];
      if (!clip || Number.isNaN(rawVal)) return;

      if (which === 'start') {
        clip.startTime = Math.max(0, Math.min(rawVal, clip.endTime - 0.2));
        if (!this.isPlaying) {
          this.videoEl.currentTime = clip.startTime;
        }
      } else {
        clip.endTime = Math.min(clip.duration, Math.max(rawVal, clip.startTime + 0.2));
      }
      this.syncTrimControls();
      this.renderClipList();
      this.updateTimelineReadout();
    }

    getTotalDuration() {
      return this.clips.reduce((acc, c) => acc + Math.max(0.1, c.endTime - c.startTime), 0);
    }

    getCurrentGlobalTime() {
      if (this.activeClipIndex < 0 || !this.clips.length) return 0;
      let elapsed = 0;
      for (let i = 0; i < this.activeClipIndex; i++) {
        elapsed += Math.max(0.1, this.clips[i].endTime - this.clips[i].startTime);
      }
      const cur = this.clips[this.activeClipIndex];
      const local = Math.max(0, (this.videoEl.currentTime || cur.startTime) - cur.startTime);
      return elapsed + local;
    }

    updateTimelineReadout() {
      const total = this.getTotalDuration();
      const current = Math.min(total, this.getCurrentGlobalTime());
      this.el.timeReadout.textContent = `${this.formatTime(current)} / ${this.formatTime(total)}`;
      this.el.seekBar.max = total || 100;
      this.el.seekBar.value = total ? current : 0;
    }

    async seekGlobal(targetSec) {
      if (!this.clips.length) return;
      let acc = 0;
      for (let i = 0; i < this.clips.length; i++) {
        const clip = this.clips[i];
        const segLen = Math.max(0.1, clip.endTime - clip.startTime);
        if (targetSec <= acc + segLen || i === this.clips.length - 1) {
          const offset = Math.max(0, Math.min(segLen, targetSec - acc));
          this.activeClipIndex = i;
          await this.loadClipIntoPlayer(clip, clip.startTime + offset);
          this.syncTrimControls();
          this.renderClipList();
          this.updateTimelineReadout();
          break;
        }
        acc += segLen;
      }
    }

    async playSequence(fromStart = false, onFinished = null) {
      if (!this.clips.length) {
        window.MontajApp?.showToast('Avval kamida bitta video yuklang.', 'error');
        return;
      }
      this.ensureAudioGraph();

      if (fromStart || this.activeClipIndex < 0) {
        this.activeClipIndex = 0;
        await this.loadClipIntoPlayer(this.clips[0], this.clips[0].startTime);
        this.syncTrimControls();
        this.renderClipList();
      } else {
        const cur = this.clips[this.activeClipIndex];
        if (this.videoEl.currentTime < cur.startTime || this.videoEl.currentTime >= cur.endTime - 0.05) {
          await this.loadClipIntoPlayer(cur, cur.startTime);
        }
      }

      this.isPlaying = true;
      this.el.playBtn.textContent = 'Pauza';

      if (this.musicUrl) {
        this.audioEl.currentTime = Math.min(this.getCurrentGlobalTime(), this.audioEl.duration || 0);
        this.audioEl.play().catch(() => {});
      }

      await this.videoEl.play().catch(() => {});

      const step = async () => {
        if (!this.isPlaying) return;
        const clip = this.clips[this.activeClipIndex];
        if (!clip) {
          this.stop();
          if (onFinished) onFinished();
          return;
        }

        this.renderFrame();
        this.updateTimelineReadout();

        if (this.videoEl.currentTime >= clip.endTime - 0.03 || this.videoEl.ended) {
          if (this.activeClipIndex < this.clips.length - 1) {
            this.activeClipIndex += 1;
            const nextClip = this.clips[this.activeClipIndex];
            this.videoEl.pause();
            await this.loadClipIntoPlayer(nextClip, nextClip.startTime);
            this.syncTrimControls();
            this.renderClipList();
            if (this.isPlaying) {
              await this.videoEl.play().catch(() => {});
            }
          } else {
            this.stop();
            if (onFinished) onFinished();
            return;
          }
        }

        if (this.isExporting) {
          const total = this.getTotalDuration() || 1;
          const pct = Math.min(100, (this.getCurrentGlobalTime() / total) * 100);
          this.el.exportProgress.style.width = `${pct.toFixed(1)}%`;
        }

        this.rafId = requestAnimationFrame(step);
      };

      this.rafId = requestAnimationFrame(step);
    }

    pause() {
      this.isPlaying = false;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.videoEl.pause();
      this.audioEl.pause();
      this.el.playBtn.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
          <polygon points="5 3 19 12 5 21 5 3"></polygon>
        </svg>
        Ijro etish (Birlashtirilgan)
      `;
    }

    stop() {
      this.pause();
      if (this.clips.length) {
        this.selectClip(0);
      } else {
        this.updateTimelineReadout();
      }
    }

    renderFrame() {
      const { width, height, filter, textOverlay } = this.state;
      const ctx = this.ctx;
      ctx.save();
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, 0, width, height);

      ctx.filter = `brightness(${filter.brightness}%) contrast(${filter.contrast}%) saturate(${filter.saturate}%) sepia(${filter.sepia}%) grayscale(${filter.grayscale}%)`;

      if (this.videoEl.readyState >= 2 && this.videoEl.videoWidth > 0) {
        const vw = this.videoEl.videoWidth;
        const vh = this.videoEl.videoHeight;
        const scale = Math.min(width / vw, height / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        const dx = (width - dw) / 2;
        const dy = (height - dh) / 2;
        ctx.drawImage(this.videoEl, dx, dy, dw, dh);
      } else {
        ctx.filter = 'none';
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(24, 24, width - 48, height - 48);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Video Montaj Kanvasi', width / 2, height / 2 - 18);
        ctx.font = '400 18px sans-serif';
        ctx.fillText('Chap paneldan .mp4 yoki .webm video yuklang', width / 2, height / 2 + 20);
      }
      ctx.restore();

      // Draw text overlay on top without video color filter
      const text = (textOverlay.text || '').trim();
      if (text) {
        ctx.save();
        const fontSize = Math.round((textOverlay.fontSize || 48) * (width / 1280));
        ctx.font = `700 ${Math.max(16, fontSize)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const x = (textOverlay.xPct / 100) * width;
        const y = (textOverlay.yPct / 100) * height;
        const metrics = ctx.measureText(text);
        const padX = 22;
        const padY = 14;
        const boxW = metrics.width + padX * 2;
        const boxH = Math.max(16, fontSize) + padY * 2;

        if (textOverlay.bgEnabled) {
          ctx.fillStyle = textOverlay.bgColor || 'rgba(15, 23, 42, 0.65)';
          this.roundRect(ctx, x - boxW / 2, y - boxH / 2, boxW, boxH, 10);
          ctx.fill();
        }

        ctx.fillStyle = textOverlay.color || '#ffffff';
        ctx.fillText(text, x, y);
        ctx.restore();
      }
    }

    roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    async exportVideo() {
      if (!this.clips.length) {
        window.MontajApp?.showToast('Eksport qilish uchun video yuklang.', 'error');
        return;
      }
      if (this.isExporting) return;

      this.ensureAudioGraph();
      this.pause();

      const requestedFormat = this.el.exportFormat.value;
      const candidates =
        requestedFormat === 'mp4'
          ? ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
          : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];

      const mimeType = candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
      if (!mimeType) {
        window.MontajApp?.showToast('Brauzeringiz MediaRecorder eksportini qo‘llab-quvvatlamaydi.', 'error');
        return;
      }

      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
      if (requestedFormat === 'mp4' && ext !== 'mp4') {
        window.MontajApp?.showToast('Brauzer MP4 muxerni qo‘llamadi, WebM formatida eksport qilinmoqda.', 'info');
      }

      const canvasStream = this.canvas.captureStream(30);
      const audioTracks = this.audioDest ? this.audioDest.stream.getAudioTracks() : [];
      const combinedStream = new MediaStream([...canvasStream.getVideoTracks(), ...audioTracks]);

      const chunks = [];
      const recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: 3500000
      });

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `montaj-pro-${Date.now()}.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);

        this.isExporting = false;
        this.el.exportBtn.disabled = false;
        this.el.exportBtn.textContent = 'Videoni Eksport Qilish';
        this.el.exportProgress.style.width = '100%';
        window.MontajApp?.showToast(`Video muvaffaqiyatli yuklab olindi (.${ext})!`, 'success');
      };

      this.isExporting = true;
      this.el.exportBtn.disabled = true;
      this.el.exportBtn.textContent = 'Eksport qilinmoqda...';
      this.el.exportProgress.style.width = '0%';

      recorder.start(250);
      await this.playSequence(true, () => {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      });
    }

    syncFilterInputs() {
      const f = this.state.filter;
      this.el.fBright.value = f.brightness;
      this.el.fBrightVal.textContent = `${f.brightness}%`;
      this.el.fContrast.value = f.contrast;
      this.el.fContrastVal.textContent = `${f.contrast}%`;
      this.el.fSaturate.value = f.saturate;
      this.el.fSaturateVal.textContent = `${f.saturate}%`;
      this.el.fSepia.value = f.sepia;
      this.el.fSepiaVal.textContent = `${f.sepia}%`;
      this.el.fGray.value = f.grayscale;
      this.el.fGrayVal.textContent = `${f.grayscale}%`;
    }

    syncInputsFromState() {
      this.el.aspectSelect.value = this.state.aspectRatio;
      this.canvas.width = this.state.width;
      this.canvas.height = this.state.height;
      this.el.resBadge.textContent = `${this.state.width} × ${this.state.height}`;
      this.el.muteOrig.checked = this.state.muteOrig;
      this.el.origVol.value = this.state.origVol;
      this.el.origVolVal.textContent = `${this.state.origVol}%`;
      this.el.musicVol.value = this.state.musicVol;
      this.el.musicVolVal.textContent = `${this.state.musicVol}%`;
      this.syncFilterInputs();

      const t = this.state.textOverlay;
      this.el.tInput.value = t.text || '';
      this.el.tSize.value = t.fontSize || 48;
      this.el.tColor.value = t.color || '#ffffff';
      this.el.tX.value = t.xPct ?? 50;
      this.el.tY.value = t.yPct ?? 82;
      this.el.tBgToggle.checked = t.bgEnabled !== false;
    }

    applyTemplate(template) {
      const cfg = template.config || JSON.parse(template.config_json || '{}');
      const aspect = template.aspect_ratio || '16:9';
      const dims = ASPECT_DIMS[aspect] || { width: cfg.width || 1280, height: cfg.height || 720 };

      this.state.aspectRatio = aspect;
      this.state.width = dims.width;
      this.state.height = dims.height;

      if (cfg.filter) {
        this.state.filter = { ...FILTER_PRESETS.normal, ...cfg.filter };
      }
      if (cfg.textOverlay) {
        const w = cfg.width || dims.width;
        const h = cfg.height || dims.height;
        this.state.textOverlay = {
          text: cfg.textOverlay.text || '',
          fontSize: cfg.textOverlay.fontSize || 48,
          color: cfg.textOverlay.color || '#ffffff',
          bgEnabled: true,
          bgColor: cfg.textOverlay.bgColor || 'rgba(15, 23, 42, 0.65)',
          xPct: cfg.textOverlay.x ? Math.round((cfg.textOverlay.x / w) * 100) : 50,
          yPct: cfg.textOverlay.y ? Math.round((cfg.textOverlay.y / h) * 100) : 82
        };
      }
      this.syncInputsFromState();
      this.renderFrame();
    }

    getSettings() {
      return {
        aspectRatio: this.state.aspectRatio,
        width: this.state.width,
        height: this.state.height,
        muteOrig: this.state.muteOrig,
        origVol: this.state.origVol,
        musicVol: this.state.musicVol,
        filter: { ...this.state.filter },
        textOverlay: { ...this.state.textOverlay },
        clipsMeta: this.clips.map((c) => ({
          name: c.name,
          startTime: c.startTime,
          endTime: c.endTime
        })),
        musicName: this.musicName
      };
    }

    applySettings(settings) {
      if (!settings) return;
      this.state.aspectRatio = settings.aspectRatio || '16:9';
      const dims = ASPECT_DIMS[this.state.aspectRatio] || { width: 1280, height: 720 };
      this.state.width = settings.width || dims.width;
      this.state.height = settings.height || dims.height;
      this.state.muteOrig = Boolean(settings.muteOrig);
      this.state.origVol = settings.origVol ?? 100;
      this.state.musicVol = settings.musicVol ?? 75;
      if (settings.filter) this.state.filter = { ...FILTER_PRESETS.normal, ...settings.filter };
      if (settings.textOverlay) this.state.textOverlay = { ...this.state.textOverlay, ...settings.textOverlay };

      this.syncInputsFromState();
      this.updateAudioGains();
      this.renderFrame();
    }

    formatTime(sec) {
      const s = Math.max(0, Math.floor(sec));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    }

    escapeHtml(str) {
      return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    }
  }

  window.VideoEditor = VideoEditor;
})();
