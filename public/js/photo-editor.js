(function () {
  const PHOTO_PRESETS = {
    normal: { brightness: 100, contrast: 100, saturate: 100, blur: 0, sepia: 0 },
    vintage: { brightness: 96, contrast: 112, saturate: 85, blur: 0, sepia: 42 },
    bw: { brightness: 105, contrast: 118, saturate: 0, blur: 0, sepia: 0 },
    warm: { brightness: 106, contrast: 105, saturate: 128, blur: 0, sepia: 18 },
    soft: { brightness: 108, contrast: 92, saturate: 95, blur: 1, sepia: 8 }
  };

  class PhotoEditor {
    constructor() {
      this.canvas = document.getElementById('photo-canvas');
      if (!this.canvas) return;
      this.ctx = this.canvas.getContext('2d');

      this.singleImage = null;
      this.collageImages = [];
      this.dragTarget = null;

      this.state = {
        subMode: 'single', // 'single' | 'collage'
        width: 1080,
        height: 1080,
        rotation: 0, // degrees
        flipH: false,
        flipV: false,
        collage: {
          layout: '2-vertical',
          gap: 14,
          borderRadius: 12,
          bgColor: '#0f172a'
        },
        filter: { ...PHOTO_PRESETS.normal },
        textOverlay: {
          text: '',
          fontSize: 54,
          color: '#ffffff',
          xPct: 50,
          yPct: 86
        },
        sticker: {
          type: 'none',
          color: '#3b82f6',
          size: 90,
          xPct: 50,
          yPct: 24
        }
      };

      this.bindElements();
      this.bindEvents();
      this.syncInputsFromState();
      this.render();
    }

    bindElements() {
      this.el = {
        subSingleBtn: document.getElementById('photo-sub-single'),
        subCollageBtn: document.getElementById('photo-sub-collage'),
        singleControls: document.getElementById('single-photo-controls'),
        collageControls: document.getElementById('collage-controls'),
        photoInput: document.getElementById('photo-file-input'),
        sizePreset: document.getElementById('photo-size-preset'),
        widthInput: document.getElementById('photo-width-input'),
        heightInput: document.getElementById('photo-height-input'),
        rotLeft: document.getElementById('photo-rot-left'),
        rotRight: document.getElementById('photo-rot-right'),
        flipH: document.getElementById('photo-flip-h'),
        flipV: document.getElementById('photo-flip-v'),
        collageLayout: document.getElementById('collage-layout-select'),
        collageFiles: document.getElementById('collage-files-input'),
        collageCount: document.getElementById('collage-count-label'),
        collageGap: document.getElementById('collage-gap-range'),
        collageGapVal: document.getElementById('collage-gap-val'),
        collageRadius: document.getElementById('collage-radius-range'),
        collageRadiusVal: document.getElementById('collage-radius-val'),
        collageBg: document.getElementById('collage-bg-color'),
        collageClear: document.getElementById('collage-clear-btn'),
        dimsBadge: document.getElementById('photo-dims-badge'),
        modeBadge: document.getElementById('photo-mode-badge'),
        exportFormat: document.getElementById('photo-export-format'),
        exportBtn: document.getElementById('photo-export-btn'),
        filterReset: document.getElementById('photo-filter-reset'),
        filterPresets: document.getElementById('photo-filter-presets'),
        fBright: document.getElementById('pf-bright'),
        fBrightVal: document.getElementById('pf-bright-val'),
        fContrast: document.getElementById('pf-contrast'),
        fContrastVal: document.getElementById('pf-contrast-val'),
        fSaturate: document.getElementById('pf-saturate'),
        fSaturateVal: document.getElementById('pf-saturate-val'),
        fBlur: document.getElementById('pf-blur'),
        fBlurVal: document.getElementById('pf-blur-val'),
        fSepia: document.getElementById('pf-sepia'),
        fSepiaVal: document.getElementById('pf-sepia-val'),
        tInput: document.getElementById('ptext-input'),
        tSize: document.getElementById('ptext-size'),
        tColor: document.getElementById('ptext-color'),
        sSelect: document.getElementById('psticker-select'),
        sColor: document.getElementById('psticker-color'),
        sSize: document.getElementById('psticker-size')
      };
    }

    bindEvents() {
      this.el.subSingleBtn.addEventListener('click', () => this.setSubMode('single'));
      this.el.subCollageBtn.addEventListener('click', () => this.setSubMode('collage'));

      this.el.photoInput.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        this.loadImageFile(file).then((img) => {
          this.singleImage = img;
          this.render();
          window.MontajApp?.showToast('Rasm yuklandi.', 'success');
        });
        this.el.photoInput.value = '';
      });

      this.el.sizePreset.addEventListener('change', () => {
        const val = this.el.sizePreset.value;
        if (val !== 'custom') {
          const [w, h] = val.split('x').map(Number);
          this.setDimensions(w, h);
        }
      });

      const onCustomDims = () => {
        this.el.sizePreset.value = 'custom';
        const w = Math.max(100, Math.min(4096, Number(this.el.widthInput.value) || 1080));
        const h = Math.max(100, Math.min(4096, Number(this.el.heightInput.value) || 1080));
        this.setDimensions(w, h);
      };
      this.el.widthInput.addEventListener('change', onCustomDims);
      this.el.heightInput.addEventListener('change', onCustomDims);

      this.el.rotLeft.addEventListener('click', () => {
        this.state.rotation = (this.state.rotation - 90 + 360) % 360;
        this.render();
      });
      this.el.rotRight.addEventListener('click', () => {
        this.state.rotation = (this.state.rotation + 90) % 360;
        this.render();
      });
      this.el.flipH.addEventListener('click', () => {
        this.state.flipH = !this.state.flipH;
        this.el.flipH.classList.toggle('active', this.state.flipH);
        this.render();
      });
      this.el.flipV.addEventListener('click', () => {
        this.state.flipV = !this.state.flipV;
        this.el.flipV.classList.toggle('active', this.state.flipV);
        this.render();
      });

      // Collage controls
      this.el.collageLayout.addEventListener('change', () => {
        this.state.collage.layout = this.el.collageLayout.value;
        this.render();
      });
      this.el.collageFiles.addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []).slice(0, 4);
        if (!files.length) return;
        const loaded = await Promise.all(files.map((f) => this.loadImageFile(f)));
        this.collageImages = loaded;
        this.el.collageCount.textContent = `${loaded.length} ta rasm yuklangan`;
        if (loaded.length >= 4) {
          this.state.collage.layout = '4-grid';
          this.el.collageLayout.value = '4-grid';
        } else if (loaded.length === 3 && !this.state.collage.layout.startsWith('3-')) {
          this.state.collage.layout = '3-hero-top';
          this.el.collageLayout.value = '3-hero-top';
        }
        this.render();
        this.el.collageFiles.value = '';
        window.MontajApp?.showToast(`${loaded.length} ta rasm kollajga joylashtirildi.`, 'success');
      });
      this.el.collageGap.addEventListener('input', () => {
        this.state.collage.gap = Number(this.el.collageGap.value);
        this.el.collageGapVal.textContent = `${this.state.collage.gap}px`;
        this.render();
      });
      this.el.collageRadius.addEventListener('input', () => {
        this.state.collage.borderRadius = Number(this.el.collageRadius.value);
        this.el.collageRadiusVal.textContent = `${this.state.collage.borderRadius}px`;
        this.render();
      });
      this.el.collageBg.addEventListener('input', () => {
        this.state.collage.bgColor = this.el.collageBg.value;
        this.render();
      });
      this.el.collageClear.addEventListener('click', () => {
        this.collageImages = [];
        this.el.collageCount.textContent = '0 ta rasm yuklangan';
        this.render();
      });

      // Filters
      this.el.filterPresets.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-ppreset]');
        if (!btn) return;
        const preset = PHOTO_PRESETS[btn.dataset.ppreset];
        if (!preset) return;
        this.state.filter = { ...preset };
        this.el.filterPresets.querySelectorAll('.preset-tile').forEach((c) => c.classList.remove('active'));
        btn.classList.add('active');
        this.syncFilterInputs();
        this.render();
      });

      this.el.filterReset.addEventListener('click', () => {
        this.state.filter = { ...PHOTO_PRESETS.normal };
        this.el.filterPresets.querySelectorAll('.preset-tile').forEach((c) => {
          c.classList.toggle('active', c.dataset.ppreset === 'normal');
        });
        this.syncFilterInputs();
        this.render();
      });

      const bindFilter = (el, key, label, unit) => {
        el.addEventListener('input', () => {
          this.state.filter[key] = Number(el.value);
          label.textContent = `${el.value}${unit}`;
          this.render();
        });
      };
      bindFilter(this.el.fBright, 'brightness', this.el.fBrightVal, '%');
      bindFilter(this.el.fContrast, 'contrast', this.el.fContrastVal, '%');
      bindFilter(this.el.fSaturate, 'saturate', this.el.fSaturateVal, '%');
      bindFilter(this.el.fBlur, 'blur', this.el.fBlurVal, 'px');
      bindFilter(this.el.fSepia, 'sepia', this.el.fSepiaVal, '%');

      // Text & Stickers
      this.el.tInput.addEventListener('input', () => {
        this.state.textOverlay.text = this.el.tInput.value;
        this.render();
      });
      this.el.tSize.addEventListener('input', () => {
        this.state.textOverlay.fontSize = Math.max(16, Number(this.el.tSize.value) || 54);
        this.render();
      });
      this.el.tColor.addEventListener('input', () => {
        this.state.textOverlay.color = this.el.tColor.value;
        this.render();
      });
      this.el.sSelect.addEventListener('change', () => {
        this.state.sticker.type = this.el.sSelect.value;
        this.render();
      });
      this.el.sColor.addEventListener('input', () => {
        this.state.sticker.color = this.el.sColor.value;
        this.render();
      });
      this.el.sSize.addEventListener('input', () => {
        this.state.sticker.size = Number(this.el.sSize.value);
        this.render();
      });

      // Drag text or sticker directly on canvas
      const getPctCoords = (clientX, clientY) => {
        const rect = this.canvas.getBoundingClientRect();
        return {
          xPct: Math.round(Math.min(95, Math.max(5, ((clientX - rect.left) / rect.width) * 100))),
          yPct: Math.round(Math.min(95, Math.max(5, ((clientY - rect.top) / rect.height) * 100)))
        };
      };

      this.canvas.addEventListener('pointerdown', (e) => {
        const hasText = Boolean(this.state.textOverlay.text.trim());
        const hasSticker = this.state.sticker.type !== 'none' && this.state.sticker.type !== 'frame';
        if (!hasText && !hasSticker) return;

        const { xPct, yPct } = getPctCoords(e.clientX, e.clientY);
        if (hasText && hasSticker) {
          const distText = Math.hypot(xPct - this.state.textOverlay.xPct, yPct - this.state.textOverlay.yPct);
          const distSticker = Math.hypot(xPct - this.state.sticker.xPct, yPct - this.state.sticker.yPct);
          this.dragTarget = distSticker < distText ? 'sticker' : 'text';
        } else {
          this.dragTarget = hasText ? 'text' : 'sticker';
        }
        this.canvas.setPointerCapture(e.pointerId);
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.dragTarget) return;
        const { xPct, yPct } = getPctCoords(e.clientX, e.clientY);
        if (this.dragTarget === 'text') {
          this.state.textOverlay.xPct = xPct;
          this.state.textOverlay.yPct = yPct;
        } else {
          this.state.sticker.xPct = xPct;
          this.state.sticker.yPct = yPct;
        }
        this.render();
      });

      this.canvas.addEventListener('pointerup', () => {
        this.dragTarget = null;
      });

      this.el.exportBtn.addEventListener('click', () => this.exportImage());
    }

    loadImageFile(file) {
      return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          resolve(img);
        };
        img.onerror = (err) => {
          URL.revokeObjectURL(url);
          reject(err);
        };
        img.src = url;
      });
    }

    setSubMode(mode) {
      this.state.subMode = mode === 'collage' ? 'collage' : 'single';
      const isCollage = this.state.subMode === 'collage';
      this.el.subSingleBtn.classList.toggle('active', !isCollage);
      this.el.subCollageBtn.classList.toggle('active', isCollage);
      this.el.singleControls.classList.toggle('hidden', isCollage);
      this.el.collageControls.classList.toggle('hidden', !isCollage);
      this.el.modeBadge.textContent = isCollage ? 'Kollaj Maker' : 'Bitta Rasm';
      this.render();
    }

    setDimensions(width, height) {
      this.state.width = width;
      this.state.height = height;
      this.canvas.width = width;
      this.canvas.height = height;
      this.el.widthInput.value = width;
      this.el.heightInput.value = height;
      this.el.dimsBadge.textContent = `${width} × ${height} px`;
      this.render();
    }

    getCollageSlots() {
      const { width, height, collage } = this.state;
      const g = collage.gap;
      const layout = collage.layout;

      if (layout === '2-vertical') {
        const w = (width - g * 3) / 2;
        const h = height - g * 2;
        return [
          { x: g, y: g, w, h },
          { x: g * 2 + w, y: g, w, h }
        ];
      }
      if (layout === '2-horizontal') {
        const w = width - g * 2;
        const h = (height - g * 3) / 2;
        return [
          { x: g, y: g, w, h },
          { x: g, y: g * 2 + h, w, h }
        ];
      }
      if (layout === '3-hero-top') {
        const topH = (height - g * 3) * 0.56;
        const botH = height - g * 3 - topH;
        const halfW = (width - g * 3) / 2;
        return [
          { x: g, y: g, w: width - g * 2, h: topH },
          { x: g, y: g * 2 + topH, w: halfW, h: botH },
          { x: g * 2 + halfW, y: g * 2 + topH, w: halfW, h: botH }
        ];
      }
      if (layout === '3-columns') {
        const w = (width - g * 4) / 3;
        const h = height - g * 2;
        return [
          { x: g, y: g, w, h },
          { x: g * 2 + w, y: g, w, h },
          { x: g * 3 + w * 2, y: g, w, h }
        ];
      }

      // 4-grid
      const w = (width - g * 3) / 2;
      const h = (height - g * 3) / 2;
      return [
        { x: g, y: g, w, h },
        { x: g * 2 + w, y: g, w, h },
        { x: g, y: g * 2 + h, w, h },
        { x: g * 2 + w, y: g * 2 + h, w, h }
      ];
    }

    render() {
      const { width, height, filter, subMode, collage } = this.state;
      const ctx = this.ctx;
      ctx.save();
      ctx.clearRect(0, 0, width, height);

      ctx.fillStyle = subMode === 'collage' ? collage.bgColor : '#ffffff';
      ctx.fillRect(0, 0, width, height);

      const filterCss = `brightness(${filter.brightness}%) contrast(${filter.contrast}%) saturate(${filter.saturate}%) blur(${filter.blur}px) sepia(${filter.sepia}%)`;

      if (subMode === 'single') {
        if (this.singleImage) {
          ctx.save();
          ctx.filter = filterCss;
          ctx.translate(width / 2, height / 2);
          ctx.rotate((this.state.rotation * Math.PI) / 180);
          ctx.scale(this.state.flipH ? -1 : 1, this.state.flipV ? -1 : 1);

          const isQuarter = this.state.rotation % 180 !== 0;
          const targetW = isQuarter ? height : width;
          const targetH = isQuarter ? width : height;
          const scale = Math.min(targetW / this.singleImage.width, targetH / this.singleImage.height);
          const dw = this.singleImage.width * scale;
          const dh = this.singleImage.height * scale;
          ctx.drawImage(this.singleImage, -dw / 2, -dh / 2, dw, dh);
          ctx.restore();
        } else {
          this.drawPlaceholder(ctx, width, height, 'Rasm Tahrirlash Kanvasi', 'Chap paneldan rasm yuklang (.jpg, .png, .webp)');
        }
      } else {
        const slots = this.getCollageSlots();
        slots.forEach((slot, i) => {
          const img = this.collageImages[i];
          ctx.save();
          this.roundRect(ctx, slot.x, slot.y, slot.w, slot.h, collage.borderRadius);
          ctx.clip();

          if (img) {
            ctx.filter = filterCss;
            this.drawImageCover(ctx, img, slot.x, slot.y, slot.w, slot.h);
          } else {
            ctx.fillStyle = '#fef2f2';
            ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
            ctx.fillStyle = '#dc2626';
            ctx.font = '600 28px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${i + 1}-rasm`, slot.x + slot.w / 2, slot.y + slot.h / 2);
          }
          ctx.restore();
        });
      }

      // Draw sticker/shape
      this.drawSticker(ctx, width, height);

      // Draw text overlay
      this.drawTextOverlay(ctx, width, height);
      ctx.restore();
    }

    drawPlaceholder(ctx, width, height, title, sub) {
      ctx.save();
      ctx.fillStyle = '#fef2f2';
      ctx.fillRect(28, 28, width - 56, height - 56);
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 3;
      ctx.strokeRect(28, 28, width - 56, height - 56);
      ctx.fillStyle = '#dc2626';
      ctx.font = '700 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, width / 2, height / 2 - 20);
      ctx.fillStyle = '#4b5563';
      ctx.font = '400 20px sans-serif';
      ctx.fillText(sub, width / 2, height / 2 + 24);
      ctx.restore();
    }

    drawImageCover(ctx, img, x, y, w, h) {
      const scale = Math.max(w / img.width, h / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = x + (w - dw) / 2;
      const dy = y + (h - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
    }

    drawSticker(ctx, width, height) {
      const st = this.state.sticker;
      if (!st || st.type === 'none') return;

      ctx.save();
      ctx.fillStyle = st.color;
      ctx.strokeStyle = st.color;

      if (st.type === 'frame') {
        const pad = Math.max(18, Math.round(st.size * 0.35));
        ctx.lineWidth = Math.max(6, Math.round(st.size * 0.14));
        ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
        ctx.restore();
        return;
      }

      const cx = (st.xPct / 100) * width;
      const cy = (st.yPct / 100) * height;
      const r = st.size;

      if (st.type === 'circle') {
        ctx.beginPath();
        ctx.arc(cx, cy, r / 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (st.type === 'rect') {
        this.roundRect(ctx, cx - r * 1.1, cy - r * 0.35, r * 2.2, r * 0.7, 14);
        ctx.fill();
      } else if (st.type === 'star') {
        this.drawStar(ctx, cx, cy, 5, r * 0.6, r * 0.28);
        ctx.fill();
      }
      ctx.restore();
    }

    drawStar(ctx, cx, cy, spikes, outerR, innerR) {
      let rot = (Math.PI / 2) * 3;
      const step = Math.PI / spikes;
      ctx.beginPath();
      ctx.moveTo(cx, cy - outerR);
      for (let i = 0; i < spikes; i++) {
        ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
        rot += step;
        ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
        rot += step;
      }
      ctx.lineTo(cx, cy - outerR);
      ctx.closePath();
    }

    drawTextOverlay(ctx, width, height) {
      const t = this.state.textOverlay;
      const txt = (t.text || '').trim();
      if (!txt) return;

      ctx.save();
      const scaleSize = Math.round((t.fontSize || 54) * (width / 1080));
      ctx.font = `700 ${Math.max(16, scaleSize)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = t.color || '#ffffff';
      ctx.fillText(txt, (t.xPct / 100) * width, (t.yPct / 100) * height);
      ctx.restore();
    }

    roundRect(ctx, x, y, w, h, r) {
      const rad = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }

    exportImage() {
      const mime = this.el.exportFormat.value;
      const ext = mime === 'image/png' ? 'png' : 'jpg';
      const dataUrl = mime === 'image/jpeg'
        ? this.canvas.toDataURL('image/jpeg', 0.9)
        : this.canvas.toDataURL('image/png');

      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `montaj-pro-${this.state.subMode}-${Date.now()}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.MontajApp?.showToast(`Rasm yuklab olindi (.${ext})!`, 'success');
    }

    syncFilterInputs() {
      const f = this.state.filter;
      this.el.fBright.value = f.brightness;
      this.el.fBrightVal.textContent = `${f.brightness}%`;
      this.el.fContrast.value = f.contrast;
      this.el.fContrastVal.textContent = `${f.contrast}%`;
      this.el.fSaturate.value = f.saturate;
      this.el.fSaturateVal.textContent = `${f.saturate}%`;
      this.el.fBlur.value = f.blur;
      this.el.fBlurVal.textContent = `${f.blur}px`;
      this.el.fSepia.value = f.sepia;
      this.el.fSepiaVal.textContent = `${f.sepia}%`;
    }

    syncInputsFromState() {
      this.canvas.width = this.state.width;
      this.canvas.height = this.state.height;
      this.el.widthInput.value = this.state.width;
      this.el.heightInput.value = this.state.height;
      this.el.dimsBadge.textContent = `${this.state.width} × ${this.state.height} px`;

      const key = `${this.state.width}x${this.state.height}`;
      const hasPreset = Array.from(this.el.sizePreset.options).some((o) => o.value === key);
      this.el.sizePreset.value = hasPreset ? key : 'custom';

      this.el.collageLayout.value = this.state.collage.layout;
      this.el.collageGap.value = this.state.collage.gap;
      this.el.collageGapVal.textContent = `${this.state.collage.gap}px`;
      this.el.collageRadius.value = this.state.collage.borderRadius;
      this.el.collageRadiusVal.textContent = `${this.state.collage.borderRadius}px`;
      this.el.collageBg.value = this.state.collage.bgColor;

      this.el.flipH.classList.toggle('active', this.state.flipH);
      this.el.flipV.classList.toggle('active', this.state.flipV);

      this.syncFilterInputs();
      this.el.tInput.value = this.state.textOverlay.text || '';
      this.el.tSize.value = this.state.textOverlay.fontSize || 54;
      this.el.tColor.value = this.state.textOverlay.color || '#ffffff';

      this.el.sSelect.value = this.state.sticker.type || 'none';
      this.el.sColor.value = this.state.sticker.color || '#3b82f6';
      this.el.sSize.value = this.state.sticker.size || 90;
    }

    applyTemplate(template) {
      const cfg = template.config || JSON.parse(template.config_json || '{}');
      const isCollage = template.category === 'collage';
      this.setSubMode(isCollage ? 'collage' : 'single');

      const w = cfg.width || 1080;
      const h = cfg.height || 1080;
      this.state.width = w;
      this.state.height = h;

      if (isCollage) {
        this.state.collage = {
          layout: cfg.layout || '4-grid',
          gap: cfg.gap ?? 14,
          borderRadius: cfg.borderRadius ?? 12,
          bgColor: cfg.bgColor || '#0f172a'
        };
      }
      if (cfg.filter) {
        this.state.filter = { ...PHOTO_PRESETS.normal, ...cfg.filter };
      }
      if (cfg.textOverlay) {
        this.state.textOverlay = {
          text: cfg.textOverlay.text || '',
          fontSize: cfg.textOverlay.fontSize || 54,
          color: cfg.textOverlay.color || '#ffffff',
          xPct: cfg.textOverlay.x ? Math.round((cfg.textOverlay.x / w) * 100) : 50,
          yPct: cfg.textOverlay.y ? Math.round((cfg.textOverlay.y / h) * 100) : 86
        };
      }

      this.syncInputsFromState();
      this.render();
    }

    getSettings() {
      return {
        subMode: this.state.subMode,
        width: this.state.width,
        height: this.state.height,
        rotation: this.state.rotation,
        flipH: this.state.flipH,
        flipV: this.state.flipV,
        collage: { ...this.state.collage },
        filter: { ...this.state.filter },
        textOverlay: { ...this.state.textOverlay },
        sticker: { ...this.state.sticker }
      };
    }

    applySettings(settings) {
      if (!settings) return;
      this.setSubMode(settings.subMode || 'single');
      this.state.width = settings.width || 1080;
      this.state.height = settings.height || 1080;
      this.state.rotation = settings.rotation || 0;
      this.state.flipH = Boolean(settings.flipH);
      this.state.flipV = Boolean(settings.flipV);
      if (settings.collage) this.state.collage = { ...this.state.collage, ...settings.collage };
      if (settings.filter) this.state.filter = { ...PHOTO_PRESETS.normal, ...settings.filter };
      if (settings.textOverlay) this.state.textOverlay = { ...this.state.textOverlay, ...settings.textOverlay };
      if (settings.sticker) this.state.sticker = { ...this.state.sticker, ...settings.sticker };

      this.syncInputsFromState();
      this.render();
    }
  }

  window.PhotoEditor = PhotoEditor;
})();
