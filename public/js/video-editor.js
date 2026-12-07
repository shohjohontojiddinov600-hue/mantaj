(function () {
  const ASPECT_DIMS = {
    '16:9': { width: 1280, height: 720 },
    '9:16': { width: 720, height: 1280 },
    '1:1': { width: 720, height: 720 },
    '4:5': { width: 720, height: 900 }
  };

  const FILTER_PRESETS = {
    normal: { brightness: 100, contrast: 100, saturate: 100, sepia: 0, grayscale: 0 },
    cinema: { brightness: 96, contrast: 122, saturate: 112, sepia: 12, grayscale: 0 },
    vivid: { brightness: 106, contrast: 115, saturate: 145, sepia: 0, grayscale: 0 },
    retro: { brightness: 95, contrast: 118, saturate: 82, sepia: 38, grayscale: 0 },
    sepia: { brightness: 102, contrast: 105, saturate: 95, sepia: 85, grayscale: 0 },
    bw: { brightness: 105, contrast: 118, saturate: 0, sepia: 0, grayscale: 100 }
  };

  const TEXT_STYLES = {
    classic: { color: '#ffffff', bgEnabled: true, bgColor: 'rgba(10, 12, 18, 0.72)', stroke: false, glow: false },
    subtitle: { color: '#fde047', bgEnabled: false, bgColor: 'rgba(0,0,0,0)', stroke: true, glow: false },
    neon: { color: '#fee2e2', bgEnabled: false, bgColor: 'rgba(0,0,0,0)', stroke: false, glow: true },
    clean: { color: '#ffffff', bgEnabled: false, bgColor: 'rgba(0,0,0,0)', stroke: true, glow: false }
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
      this.pxPerSec = 55;
      this.imageCurrentTime = 0;

      this.state = {
        aspectRatio: '16:9',
        width: 1280,
        height: 720,
        muteOrig: false,
        origVol: 100,
        musicVol: 75,
        transition: 'none', // 'none' | 'fade' | 'flash' | 'zoom'
        filter: { ...FILTER_PRESETS.normal },
        textOverlay: {
          text: '',
          style: 'classic',
          fontSize: 48,
          color: '#ffffff',
          bgEnabled: true,
          bgColor: 'rgba(10, 12, 18, 0.72)',
          stroke: false,
          glow: false,
          xPct: 50,
          yPct: 82
        }
      };

      this.bindElements();
      this.bindEvents();
      this.syncInputsFromState();
      this.renderTimeline();
      this.renderFrame();
    }

    bindElements() {
      this.el = {
        railBtns: document.querySelectorAll('[data-vtool]'),
        drawerPanes: document.querySelectorAll('[data-vpane]'),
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
        speedPresets: document.getElementById('clip-speed-presets'),
        speedVal: document.getElementById('clip-speed-val'),
        scaleRange: document.getElementById('clip-scale-range'),
        scaleVal: document.getElementById('clip-scale-val'),
        dupBtn: document.getElementById('clip-dup-btn'),
        delBtn: document.getElementById('clip-del-btn'),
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
        exportFormat: document.getElementById('video-export-format'),
        exportBtn: document.getElementById('video-export-btn'),
        exportProgress: document.getElementById('video-export-progress'),
        stageProgress: document.getElementById('video-stage-progress'),
        filterReset: document.getElementById('video-filter-reset'),
        filterPresets: document.getElementById('video-filter-presets'),
        transPresets: document.getElementById('video-transition-presets'),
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
        tStylePresets: document.getElementById('vtext-style-presets'),
        tSize: document.getElementById('vtext-size'),
        tColor: document.getElementById('vtext-color'),
        tX: document.getElementById('vtext-x'),
        tY: document.getElementById('vtext-y'),
        tBgToggle: document.getElementById('vtext-bg-toggle'),
        tlSplitBtn: document.getElementById('tl-split-btn'),
        tlLeftBtn: document.getElementById('tl-left-btn'),
        tlRightBtn: document.getElementById('tl-right-btn'),
        tlDelBtn: document.getElementById('tl-del-btn'),
        tlZoomRange: document.getElementById('tl-zoom-range'),
        tlScroll: document.getElementById('timeline-scroll'),
        tlWrap: document.getElementById('timeline-canvas-wrap'),
        tlRuler: document.getElementById('timeline-ruler'),
        tlVideoLane: document.getElementById('tl-video-lane'),
        tlTextLane: document.getElementById('tl-text-lane'),
        tlAudioLane: document.getElementById('tl-audio-lane'),
        tlPlayhead: document.getElementById('tl-playhead')
      };
    }

    bindEvents() {
      // CapCut left rail drawer switcher
      this.el.railBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = btn.dataset.vtool;
          this.el.railBtns.forEach((b) => b.classList.toggle('active', b.dataset.vtool === target));
          this.el.drawerPanes.forEach((p) => p.classList.toggle('hidden', p.dataset.vpane !== target));
        });
      });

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

      // Speed presets
      this.el.speedPresets?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-speed]');
        const clip = this.clips[this.activeClipIndex];
        if (!btn || !clip) return;
        clip.speed = Number(btn.dataset.speed) || 1;
        this.videoEl.playbackRate = clip.speed;
        this.syncInspectorControls();
        this.renderClipList();
        this.renderTimeline();
        this.updateTimelineReadout();
      });

      // Scale / Zoom per clip
      this.el.scaleRange?.addEventListener('input', () => {
        const clip = this.clips[this.activeClipIndex];
        if (!clip) return;
        clip.scale = Number(this.el.scaleRange.value) || 100;
        this.el.scaleVal.textContent = `${clip.scale}%`;
        this.renderFrame();
      });

      this.el.dupBtn?.addEventListener('click', () => this.duplicateActiveClip());
      this.el.delBtn?.addEventListener('click', () => this.deleteClip(this.activeClipIndex));

      // Timeline toolbar actions
      this.el.tlSplitBtn?.addEventListener('click', () => this.splitAtPlayhead());
      this.el.tlLeftBtn?.addEventListener('click', () => this.moveClip(this.activeClipIndex, -1));
      this.el.tlRightBtn?.addEventListener('click', () => this.moveClip(this.activeClipIndex, 1));
      this.el.tlDelBtn?.addEventListener('click', () => this.deleteClip(this.activeClipIndex));
      this.el.tlZoomRange?.addEventListener('input', () => {
        this.pxPerSec = Number(this.el.tlZoomRange.value) || 55;
        this.renderTimeline();
        this.updatePlayheadPosition();
      });

      // Timeline ruler scrub
      let isScrubbing = false;
      const scrubAtClientX = (clientX) => {
        const rect = this.el.tlWrap.getBoundingClientRect();
        const x = Math.max(0, clientX - rect.left);
        const sec = x / this.pxPerSec;
        this.seekGlobal(sec);
      };
      this.el.tlRuler?.addEventListener('pointerdown', (e) => {
        isScrubbing = true;
        this.el.tlRuler.setPointerCapture(e.pointerId);
        scrubAtClientX(e.clientX);
      });
      this.el.tlRuler?.addEventListener('pointermove', (e) => {
        if (isScrubbing) scrubAtClientX(e.clientX);
      });
      this.el.tlRuler?.addEventListener('pointerup', () => {
        isScrubbing = false;
      });

      // Audio controls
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
      this.el.exportBtn.addEventListener('click', () => this.exportVideo());

      // Transitions
      this.el.transPresets?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-vtrans]');
        if (!btn) return;
        this.state.transition = btn.dataset.vtrans;
        this.el.transPresets.querySelectorAll('.preset-tile').forEach((c) => c.classList.remove('active'));
        btn.classList.add('active');
        this.renderFrame();
      });

      // Filter presets & sliders
      this.el.filterPresets.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-vpreset]');
        if (!btn) return;
        const preset = FILTER_PRESETS[btn.dataset.vpreset];
        if (!preset) return;
        this.state.filter = { ...preset };
        this.el.filterPresets.querySelectorAll('.preset-tile').forEach((c) => c.classList.remove('active'));
        btn.classList.add('active');
        this.syncFilterInputs();
        this.renderFrame();
      });

      this.el.filterReset.addEventListener('click', () => {
        this.state.filter = { ...FILTER_PRESETS.normal };
        this.el.filterPresets.querySelectorAll('.preset-tile').forEach((c) => {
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

      // Text overlay & style presets
      this.el.tStylePresets?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-tstyle]');
        if (!btn) return;
        const key = btn.dataset.tstyle;
        const styleObj = TEXT_STYLES[key];
        if (!styleObj) return;
        this.state.textOverlay.style = key;
        this.state.textOverlay.color = styleObj.color;
        this.state.textOverlay.bgEnabled = styleObj.bgEnabled;
        this.state.textOverlay.bgColor = styleObj.bgColor;
        this.state.textOverlay.stroke = styleObj.stroke;
        this.state.textOverlay.glow = styleObj.glow;

        this.el.tStylePresets.querySelectorAll('.preset-tile').forEach((t) => t.classList.remove('active'));
        btn.classList.add('active');
        this.el.tColor.value = styleObj.color;
        this.el.tBgToggle.checked = styleObj.bgEnabled;
        this.renderFrame();
      });

      this.el.tInput.addEventListener('input', () => {
        this.state.textOverlay.text = this.el.tInput.value;
        this.renderTimeline();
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
        if (file.type && file.type.startsWith('image/')) {
          const imageEl = await this.loadImageElement(url);
          if (imageEl) {
            this.clips.push({
              id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
              type: 'image',
              name: file.name,
              url,
              imageEl,
              duration: 10,
              startTime: 0,
              endTime: 3.5,
              speed: 1,
              scale: 100
            });
          } else {
            URL.revokeObjectURL(url);
          }
        } else {
          const duration = await this.probeVideoDuration(url);
          this.clips.push({
            id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
            type: 'video',
            name: file.name,
            url,
            duration: duration || 5,
            startTime: 0,
            endTime: duration || 5,
            speed: 1,
            scale: 100
          });
        }
      }

      if (this.activeClipIndex === -1 && this.clips.length > 0) {
        await this.selectClip(0);
      } else {
        this.renderClipList();
        this.renderTimeline();
        this.updateTimelineReadout();
      }
      if (this.el.videoInput) this.el.videoInput.value = '';
      window.MontajApp?.showToast(`${files.length} ta media fayl timeline'ga qo'shildi.`, 'success');
    }

    loadImageElement(url) {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      });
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
      this.renderTimeline();
      window.MontajApp?.showToast('Audio trek timeline’ga qo‘shildi.', 'success');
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
      this.renderTimeline();
    }

    async selectClip(index) {
      if (index < 0 || index >= this.clips.length) return;
      this.activeClipIndex = index;
      const clip = this.clips[index];
      await this.loadClipIntoPlayer(clip, clip.startTime);
      this.syncInspectorControls();
      this.renderClipList();
      this.renderTimeline();
      this.updateTimelineReadout();
    }

    loadClipIntoPlayer(clip, seekTo) {
      if (clip.type === 'image') {
        this.videoEl.pause();
        this.imageCurrentTime = Math.max(clip.startTime, Math.min(seekTo, clip.endTime));
        this.renderFrame();
        return Promise.resolve();
      }

      return new Promise((resolve) => {
        const onSeeked = () => {
          this.videoEl.removeEventListener('seeked', onSeeked);
          this.renderFrame();
          resolve();
        };

        this.videoEl.playbackRate = clip.speed || 1;
        if (this.videoEl.src !== clip.url) {
          this.videoEl.src = clip.url;
          this.videoEl.onloadeddata = () => {
            this.videoEl.playbackRate = clip.speed || 1;
            this.videoEl.addEventListener('seeked', onSeeked);
            this.videoEl.currentTime = Math.min(seekTo, clip.duration);
          };
        } else {
          this.videoEl.addEventListener('seeked', onSeeked);
          this.videoEl.currentTime = Math.min(seekTo, clip.duration);
        }
      });
    }

    getClipPlayDuration(clip) {
      return Math.max(0.1, (clip.endTime - clip.startTime) / (clip.speed || 1));
    }

    splitAtPlayhead() {
      const clip = this.clips[this.activeClipIndex];
      if (!clip) {
        window.MontajApp?.showToast('Bo‘lish uchun klip tanlang.', 'info');
        return;
      }
      const rawTime = clip.type === 'image' ? this.imageCurrentTime : this.videoEl.currentTime;
      const splitPoint = Number((rawTime || 0).toFixed(2));
      if (splitPoint <= clip.startTime + 0.25 || splitPoint >= clip.endTime - 0.25) {
        window.MontajApp?.showToast('Playhead klip o‘rtasida turishi kerak (chekkadan kamida 0.3s).', 'info');
        return;
      }

      const rightClip = {
        ...clip,
        id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
        startTime: splitPoint
      };
      clip.endTime = splitPoint;

      this.clips.splice(this.activeClipIndex + 1, 0, rightClip);
      this.syncInspectorControls();
      this.renderClipList();
      this.renderTimeline();
      this.updateTimelineReadout();
      window.MontajApp?.showToast(`Klip ${splitPoint.toFixed(1)}s nuqtasidan ikkiga bo‘lindi!`, 'success');
    }

    duplicateActiveClip() {
      const clip = this.clips[this.activeClipIndex];
      if (!clip) return;
      const copy = {
        ...clip,
        id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`
      };
      this.clips.splice(this.activeClipIndex + 1, 0, copy);
      this.selectClip(this.activeClipIndex + 1);
      window.MontajApp?.showToast('Klip nusxalandi.', 'success');
    }

    moveClip(idx, delta) {
      const target = idx + delta;
      if (idx < 0 || target < 0 || target >= this.clips.length) return;
      [this.clips[idx], this.clips[target]] = [this.clips[target], this.clips[idx]];
      this.activeClipIndex = target;
      this.renderClipList();
      this.renderTimeline();
      this.updateTimelineReadout();
    }

    deleteClip(idx) {
      if (idx < 0 || idx >= this.clips.length) return;
      const removed = this.clips.splice(idx, 1)[0];
      const stillUsed = this.clips.some((c) => c.url === removed.url);
      if (!stillUsed) URL.revokeObjectURL(removed.url);

      if (!this.clips.length) {
        this.stop();
        this.activeClipIndex = -1;
        this.videoEl.removeAttribute('src');
        this.renderFrame();
      } else {
        this.selectClip(Math.min(idx, this.clips.length - 1));
      }
      this.renderClipList();
      this.renderTimeline();
      this.syncInspectorControls();
      this.updateTimelineReadout();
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
        const len = this.getClipPlayDuration(clip).toFixed(1);
        item.innerHTML = `
          <div class="clip-info">
            <div class="clip-name">${idx + 1}. ${this.escapeHtml(clip.name)}</div>
            <div class="clip-sub">${len}s • ${clip.speed || 1}x • ${clip.scale || 100}%</div>
          </div>
          <div class="clip-actions">
            <button type="button" class="btn btn-danger btn-sm" data-act="del" title="O'chirish">×</button>
          </div>
        `;
        item.addEventListener('click', (e) => {
          if (e.target.closest('[data-act="del"]')) {
            e.stopPropagation();
            this.deleteClip(idx);
            return;
          }
          this.selectClip(idx);
        });
        this.el.clipList.appendChild(item);
      });
    }

    renderTimeline() {
      const total = Math.max(8, this.getTotalDuration());
      const pxPerSec = this.pxPerSec;
      const totalPx = Math.ceil(total * pxPerSec) + 120;
      this.el.tlWrap.style.width = `${totalPx}px`;

      // Ruler ticks
      this.el.tlRuler.innerHTML = '';
      const stepSec = pxPerSec < 40 ? 2 : 1;
      for (let s = 0; s <= Math.ceil(total) + 2; s += stepSec) {
        const tick = document.createElement('div');
        tick.className = 'ruler-tick';
        tick.style.left = `${s * pxPerSec}px`;
        tick.textContent = `${s}s`;
        this.el.tlRuler.appendChild(tick);
      }

      // Video Lane
      this.el.tlVideoLane.innerHTML = '';
      let cursorSec = 0;
      this.clips.forEach((clip, idx) => {
        const playDur = this.getClipPlayDuration(clip);
        const block = document.createElement('div');
        block.className = `tl-clip ${idx === this.activeClipIndex ? 'active' : ''}`;
        block.style.left = `${cursorSec * pxPerSec}px`;
        block.style.width = `${Math.max(26, playDur * pxPerSec - 2)}px`;
        block.innerHTML = `
          <div class="tl-clip-title">${this.escapeHtml(clip.name)}</div>
          <div class="tl-clip-meta">${playDur.toFixed(1)}s (${clip.speed || 1}x)</div>
        `;
        block.addEventListener('click', () => this.selectClip(idx));
        this.el.tlVideoLane.appendChild(block);
        cursorSec += playDur;
      });

      // Text Lane
      this.el.tlTextLane.innerHTML = '';
      const txt = (this.state.textOverlay.text || '').trim();
      const seqDur = this.getTotalDuration();
      if (txt) {
        const tb = document.createElement('div');
        tb.className = 'tl-text-block';
        tb.style.left = '0px';
        tb.style.width = `${Math.max(120, (seqDur || 4) * pxPerSec)}px`;
        tb.textContent = `T  ${txt}`;
        this.el.tlTextLane.appendChild(tb);
      }

      // Audio Lane
      this.el.tlAudioLane.innerHTML = '';
      if (this.musicUrl) {
        const ab = document.createElement('div');
        ab.className = 'tl-audio-block';
        ab.style.left = '0px';
        ab.style.width = `${Math.max(140, (seqDur || 6) * pxPerSec)}px`;
        ab.textContent = `♪  ${this.musicName}`;
        this.el.tlAudioLane.appendChild(ab);
      }

      this.updatePlayheadPosition();
    }

    updatePlayheadPosition() {
      const current = this.getCurrentGlobalTime();
      this.el.tlPlayhead.style.left = `${current * this.pxPerSec}px`;
    }

    syncInspectorControls() {
      const clip = this.clips[this.activeClipIndex];
      const hasClip = Boolean(clip);

      this.el.trimStartRange.disabled = !hasClip;
      this.el.trimEndRange.disabled = !hasClip;
      this.el.tlSplitBtn.disabled = !hasClip;
      this.el.tlLeftBtn.disabled = !hasClip || this.activeClipIndex === 0;
      this.el.tlRightBtn.disabled = !hasClip || this.activeClipIndex >= this.clips.length - 1;
      this.el.tlDelBtn.disabled = !hasClip;

      if (!clip) {
        this.el.trimLabel.textContent = 'Tanlanmagan';
        return;
      }

      this.el.trimLabel.textContent = clip.name.slice(0, 16);
      this.el.trimStartRange.max = clip.duration;
      this.el.trimEndRange.max = clip.duration;
      this.el.trimStartRange.value = clip.startTime;
      this.el.trimStartNum.value = clip.startTime;
      this.el.trimStartVal.textContent = `${clip.startTime.toFixed(1)}s`;

      this.el.trimEndRange.value = clip.endTime;
      this.el.trimEndNum.value = clip.endTime;
      this.el.trimEndVal.textContent = `${clip.endTime.toFixed(1)}s`;

      const spd = clip.speed || 1;
      this.el.speedVal.textContent = `${spd}x`;
      this.el.speedPresets?.querySelectorAll('[data-speed]').forEach((b) => {
        b.classList.toggle('active', Number(b.dataset.speed) === spd);
      });

      const scl = clip.scale || 100;
      this.el.scaleRange.value = scl;
      this.el.scaleVal.textContent = `${scl}%`;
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
      this.syncInspectorControls();
      this.renderClipList();
      this.renderTimeline();
      this.updateTimelineReadout();
    }

    getTotalDuration() {
      return this.clips.reduce((acc, c) => acc + this.getClipPlayDuration(c), 0);
    }

    getCurrentGlobalTime() {
      if (this.activeClipIndex < 0 || !this.clips.length) return 0;
      let elapsed = 0;
      for (let i = 0; i < this.activeClipIndex; i++) {
        elapsed += this.getClipPlayDuration(this.clips[i]);
      }
      const cur = this.clips[this.activeClipIndex];
      const rawPos = cur.type === 'image' ? this.imageCurrentTime : (this.videoEl.currentTime || cur.startTime);
      const local = Math.max(0, rawPos - cur.startTime) / (cur.speed || 1);
      return elapsed + local;
    }

    updateTimelineReadout() {
      const total = this.getTotalDuration();
      const current = Math.min(total, this.getCurrentGlobalTime());
      this.el.timeReadout.textContent = `${this.formatTime(current)} / ${this.formatTime(total)}`;
      this.updatePlayheadPosition();
    }

    async seekGlobal(targetSec) {
      if (!this.clips.length) return;
      let acc = 0;
      for (let i = 0; i < this.clips.length; i++) {
        const clip = this.clips[i];
        const segLen = this.getClipPlayDuration(clip);
        if (targetSec <= acc + segLen || i === this.clips.length - 1) {
          const offsetPlay = Math.max(0, Math.min(segLen, targetSec - acc));
          const sourceOffset = offsetPlay * (clip.speed || 1);
          this.activeClipIndex = i;
          await this.loadClipIntoPlayer(clip, clip.startTime + sourceOffset);
          this.syncInspectorControls();
          this.renderClipList();
          this.renderTimeline();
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
        this.syncInspectorControls();
        this.renderClipList();
        this.renderTimeline();
      } else {
        const cur = this.clips[this.activeClipIndex];
        const curPos = cur.type === 'image' ? this.imageCurrentTime : this.videoEl.currentTime;
        if (curPos < cur.startTime || curPos >= cur.endTime - 0.05) {
          await this.loadClipIntoPlayer(cur, cur.startTime);
        }
      }

      this.isPlaying = true;
      this.el.playBtn.innerHTML = `
        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
          <rect x="6" y="4" width="4" height="16"></rect>
          <rect x="14" y="4" width="4" height="16"></rect>
        </svg>
      `;

      if (this.musicUrl) {
        this.audioEl.currentTime = Math.min(this.getCurrentGlobalTime(), this.audioEl.duration || 0);
        this.audioEl.play().catch(() => {});
      }

      const startClip = this.clips[this.activeClipIndex];
      if (startClip?.type !== 'image') {
        this.videoEl.playbackRate = startClip?.speed || 1;
        await this.videoEl.play().catch(() => {});
      }

      let lastTick = performance.now();
      const step = async (now) => {
        if (!this.isPlaying) return;
        const dt = Math.min(0.1, Math.max(0, (now - lastTick) / 1000));
        lastTick = now;

        const clip = this.clips[this.activeClipIndex];
        if (!clip) {
          this.stop();
          if (onFinished) onFinished();
          return;
        }

        if (clip.type === 'image') {
          this.imageCurrentTime += dt * (clip.speed || 1);
        }

        this.renderFrame();
        this.updateTimelineReadout();

        const curPos = clip.type === 'image' ? this.imageCurrentTime : this.videoEl.currentTime;
        const isClipDone = curPos >= clip.endTime - 0.03 || (clip.type !== 'image' && this.videoEl.ended);

        if (isClipDone) {
          if (this.activeClipIndex < this.clips.length - 1) {
            this.activeClipIndex += 1;
            const nextClip = this.clips[this.activeClipIndex];
            this.videoEl.pause();
            await this.loadClipIntoPlayer(nextClip, nextClip.startTime);
            this.syncInspectorControls();
            this.renderClipList();
            this.renderTimeline();
            lastTick = performance.now();
            if (this.isPlaying && nextClip.type !== 'image') {
              this.videoEl.playbackRate = nextClip.speed || 1;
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
          const w = `${pct.toFixed(1)}%`;
          if (this.el.exportProgress) this.el.exportProgress.style.width = w;
          if (this.el.stageProgress) this.el.stageProgress.style.width = w;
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
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
          <polygon points="6 4 20 12 6 20 6 4"></polygon>
        </svg>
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
      const { width, height, filter, textOverlay, transition } = this.state;
      const ctx = this.ctx;
      const clip = this.clips[this.activeClipIndex];

      ctx.save();
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);

      ctx.filter = `brightness(${filter.brightness}%) contrast(${filter.contrast}%) saturate(${filter.saturate}%) sepia(${filter.sepia}%) grayscale(${filter.grayscale}%)`;

      const hasMedia = clip && (clip.type === 'image' ? Boolean(clip.imageEl) : (this.videoEl.readyState >= 2 && this.videoEl.videoWidth > 0));

      if (hasMedia) {
        const isImg = clip.type === 'image';
        const sourceEl = isImg ? clip.imageEl : this.videoEl;
        const vw = isImg ? clip.imageEl.naturalWidth : this.videoEl.videoWidth;
        const vh = isImg ? clip.imageEl.naturalHeight : this.videoEl.videoHeight;
        const curPos = isImg ? this.imageCurrentTime : this.videoEl.currentTime;
        const clipElapsed = Math.max(0, curPos - clip.startTime);
        const clipDur = Math.max(0.2, clip.endTime - clip.startTime);
        const transDur = 0.4;
        const tNorm = Math.min(1, clipElapsed / transDur);

        let extraScale = (clip.scale || 100) / 100;
        if (isImg) {
          extraScale *= 1 + 0.07 * Math.min(1, clipElapsed / clipDur);
        }
        let alpha = 1;
        if (transition === 'fade' && clipElapsed < transDur) {
          alpha = tNorm;
        } else if (transition === 'zoom' && clipElapsed < transDur) {
          extraScale *= 1 + (1 - tNorm) * 0.14;
        }

        ctx.globalAlpha = alpha;
        const baseScale = Math.min(width / vw, height / vh) * extraScale;
        const dw = vw * baseScale;
        const dh = vh * baseScale;
        const dx = (width - dw) / 2;
        const dy = (height - dh) / 2;
        ctx.drawImage(sourceEl, dx, dy, dw, dh);

        if (transition === 'flash' && clipElapsed < 0.25) {
          ctx.filter = 'none';
          ctx.globalAlpha = (1 - clipElapsed / 0.25) * 0.85;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
        }
      } else {
        ctx.filter = 'none';
        ctx.fillStyle = '#fef2f2';
        ctx.fillRect(24, 24, width - 48, height - 48);
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 2;
        ctx.strokeRect(24, 24, width - 48, height - 48);
        ctx.fillStyle = '#dc2626';
        ctx.font = '700 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Montaj Pro Studio', width / 2, height / 2 - 18);
        ctx.fillStyle = '#4b5563';
        ctx.font = '400 18px sans-serif';
        ctx.fillText('Chapdan + Video qo‘shish tugmasini bosing', width / 2, height / 2 + 20);
      }
      ctx.restore();

      // Draw text overlay on top without video color filter
      const text = (textOverlay.text || '').trim();
      if (text) {
        ctx.save();
        const fontSize = Math.round((textOverlay.fontSize || 48) * (width / 1280));
        const pxSize = Math.max(16, fontSize);
        ctx.font = `700 ${pxSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const x = (textOverlay.xPct / 100) * width;
        const y = (textOverlay.yPct / 100) * height;
        const metrics = ctx.measureText(text);
        const padX = 22;
        const padY = 12;
        const boxW = metrics.width + padX * 2;
        const boxH = pxSize + padY * 2;

        if (textOverlay.bgEnabled) {
          ctx.fillStyle = textOverlay.bgColor || 'rgba(10, 12, 18, 0.72)';
          this.roundRect(ctx, x - boxW / 2, y - boxH / 2, boxW, boxH, 10);
          ctx.fill();
        }

        if (textOverlay.glow) {
          ctx.shadowColor = '#dc2626';
          ctx.shadowBlur = 18;
        }
        if (textOverlay.stroke) {
          ctx.lineWidth = Math.max(4, Math.round(pxSize * 0.14));
          ctx.strokeStyle = '#000000';
          ctx.strokeText(text, x, y);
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
        window.MontajApp?.showToast('Eksport qilish uchun avval video yuklang.', 'error');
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
        if (this.el.exportProgress) this.el.exportProgress.style.width = '100%';
        if (this.el.stageProgress) this.el.stageProgress.style.width = '100%';
        window.MontajApp?.showToast(`Video muvaffaqiyatli eksport qilindi (.${ext})!`, 'success');
      };

      this.isExporting = true;
      this.el.exportBtn.disabled = true;
      this.el.exportBtn.textContent = 'Eksport qilinmoqda...';
      if (this.el.exportProgress) this.el.exportProgress.style.width = '0%';
      if (this.el.stageProgress) this.el.stageProgress.style.width = '0%';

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
      this.syncInspectorControls();

      const t = this.state.textOverlay;
      this.el.tInput.value = t.text || '';
      this.el.tSize.value = t.fontSize || 48;
      this.el.tColor.value = t.color || '#ffffff';
      this.el.tX.value = t.xPct ?? 50;
      this.el.tY.value = t.yPct ?? 82;
      this.el.tBgToggle.checked = t.bgEnabled !== false;
    }

    applyCapCutPreset(ccTpl, customText) {
      if (!ccTpl) return;
      const aspect = ccTpl.aspect_ratio || '9:16';
      const dims = ASPECT_DIMS[aspect] || ASPECT_DIMS['9:16'];
      this.state.aspectRatio = aspect;
      this.state.width = dims.width;
      this.state.height = dims.height;
      this.state.transition = ccTpl.transition || 'fade';

      if (ccTpl.filter) {
        this.state.filter = { ...FILTER_PRESETS.normal, ...ccTpl.filter };
      }

      const styleObj = TEXT_STYLES[ccTpl.textStyle] || TEXT_STYLES.classic;
      this.state.textOverlay = {
        ...this.state.textOverlay,
        text: customText !== undefined ? customText : (ccTpl.text || ''),
        style: ccTpl.textStyle || 'classic',
        color: styleObj.color,
        bgEnabled: styleObj.bgEnabled,
        bgColor: styleObj.bgColor,
        stroke: styleObj.stroke,
        glow: styleObj.glow,
        xPct: 50,
        yPct: 82
      };

      this.el.transPresets?.querySelectorAll('.preset-tile').forEach((c) => {
        c.classList.toggle('active', c.dataset.vtrans === this.state.transition);
      });
      this.el.tStylePresets?.querySelectorAll('.preset-tile').forEach((t) => {
        t.classList.toggle('active', t.dataset.tstyle === this.state.textOverlay.style);
      });

      this.syncInputsFromState();
      this.renderTimeline();
      this.renderFrame();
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
          ...this.state.textOverlay,
          text: cfg.textOverlay.text || '',
          fontSize: cfg.textOverlay.fontSize || 48,
          color: cfg.textOverlay.color || '#ffffff',
          bgEnabled: true,
          bgColor: cfg.textOverlay.bgColor || 'rgba(10, 12, 18, 0.72)',
          xPct: cfg.textOverlay.x ? Math.round((cfg.textOverlay.x / w) * 100) : 50,
          yPct: cfg.textOverlay.y ? Math.round((cfg.textOverlay.y / h) * 100) : 82
        };
      }
      this.syncInputsFromState();
      this.renderTimeline();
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
        transition: this.state.transition,
        filter: { ...this.state.filter },
        textOverlay: { ...this.state.textOverlay },
        clipsMeta: this.clips.map((c) => ({
          name: c.name,
          startTime: c.startTime,
          endTime: c.endTime,
          speed: c.speed,
          scale: c.scale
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
      this.state.transition = settings.transition || 'none';
      if (settings.filter) this.state.filter = { ...FILTER_PRESETS.normal, ...settings.filter };
      if (settings.textOverlay) this.state.textOverlay = { ...this.state.textOverlay, ...settings.textOverlay };

      this.syncInputsFromState();
      this.updateAudioGains();
      this.renderTimeline();
      this.renderFrame();
    }

    formatTime(sec) {
      const safe = Math.max(0, sec);
      const mins = Math.floor(safe / 60);
      const secs = Math.floor(safe % 60);
      const tenths = Math.floor((safe % 1) * 10);
      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
    }

    escapeHtml(str) {
      return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    }
  }

  window.VideoEditor = VideoEditor;
})();
