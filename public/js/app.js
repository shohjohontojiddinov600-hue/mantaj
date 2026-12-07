(function () {
  const TOKEN_KEY = 'montaj_pro_token';
  const USER_KEY = 'montaj_pro_user';

  let authMode = 'login';
  let activeStudioMode = 'video';
  let cachedTemplates = [];
  let videoEditor = null;
  let photoEditor = null;

  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || '';
  }

  function getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setAuthSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    renderAuthHeader();
  }

  function clearAuthSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    renderAuthHeader();
  }

  async function apiFetch(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Server bilan bog‘lanishda xatolik yuz berdi.');
    }
    return data;
  }

  function renderAuthHeader() {
    const user = getUser();
    const openBtn = document.getElementById('auth-open-btn');
    const regOpenBtn = document.getElementById('register-open-btn');
    const badge = document.getElementById('user-badge');
    const nameLabel = document.getElementById('user-name-label');
    const registerSection = document.getElementById('register-section');

    if (user && getToken()) {
      openBtn?.classList.add('hidden');
      regOpenBtn?.classList.add('hidden');
      registerSection?.classList.add('hidden');
      badge?.classList.remove('hidden');
      if (nameLabel) nameLabel.textContent = `@${user.username}`;
    } else {
      openBtn?.classList.remove('hidden');
      regOpenBtn?.classList.remove('hidden');
      registerSection?.classList.remove('hidden');
      badge?.classList.add('hidden');
    }
  }

  function setAuthTab(mode) {
    authMode = mode === 'register' ? 'register' : 'login';
    document.querySelectorAll('[data-auth-tab]').forEach((t) => {
      t.classList.toggle('active', t.dataset.authTab === authMode);
    });
    const confirmWrap = document.getElementById('auth-confirm-wrap');
    const confirmInput = document.getElementById('auth-password-confirm');
    if (confirmWrap) confirmWrap.classList.toggle('hidden', authMode !== 'register');
    if (confirmInput) confirmInput.required = authMode === 'register';

    const submitBtn = document.getElementById('auth-submit-btn');
    if (submitBtn) {
      submitBtn.textContent = authMode === 'login' ? 'Kirish' : "Ro'yxatdan o'tish";
    }
  }

  function openModal(id) {
    document.getElementById(id)?.classList.add('open');
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.remove('open');
  }

  function initModalsAndAuth() {
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.remove('open');
      });
    });

    document.getElementById('auth-open-btn')?.addEventListener('click', () => {
      setAuthTab('login');
      openModal('auth-modal');
    });
    document.getElementById('register-open-btn')?.addEventListener('click', () => {
      setAuthTab('register');
      openModal('auth-modal');
    });
    document.getElementById('landing-switch-login')?.addEventListener('click', () => {
      setAuthTab('login');
      openModal('auth-modal');
    });
    document.getElementById('logout-btn')?.addEventListener('click', () => {
      clearAuthSession();
      showToast('Tizimdan chiqdingiz.', 'info');
    });

    document.querySelectorAll('[data-auth-tab]').forEach((tab) => {
      tab.addEventListener('click', () => setAuthTab(tab.dataset.authTab));
    });

    document.getElementById('auth-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('auth-username').value.trim();
      const password = document.getElementById('auth-password').value;

      if (authMode === 'register') {
        const confirm = document.getElementById('auth-password-confirm')?.value || '';
        if (password !== confirm) {
          showToast('Parollar bir-biriga mos emas.', 'error');
          return;
        }
      }

      try {
        const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
        const data = await apiFetch(endpoint, {
          method: 'POST',
          body: JSON.stringify({ username, password })
        });
        setAuthSession(data.token, data.user);
        closeModal('auth-modal');
        e.target.reset();
        showToast(
          authMode === 'register'
            ? `Hisob yaratildi! Xush kelibsiz, ${data.user.username}!`
            : `Xush kelibsiz, ${data.user.username}!`,
          'success'
        );
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('landing-register-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('landing-reg-username').value.trim();
      const password = document.getElementById('landing-reg-password').value;
      const confirm = document.getElementById('landing-reg-confirm').value;

      if (password !== confirm) {
        showToast('Parollar bir-biriga mos emas.', 'error');
        return;
      }

      try {
        const data = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ username, password })
        });
        setAuthSession(data.token, data.user);
        e.target.reset();
        showToast(`Ro'yxatdan o'tish muvaffaqiyatli! Xush kelibsiz, ${data.user.username}!`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  async function loadTemplates() {
    if (cachedTemplates.length) return cachedTemplates;
    const data = await apiFetch('/api/templates');
    cachedTemplates = data.templates || [];
    return cachedTemplates;
  }

  function categoryLabel(cat) {
    if (cat === 'video') return 'Video';
    if (cat === 'collage') return 'Kollaj';
    return 'Rasm';
  }

  // Landing page logic
  async function initLandingPage() {
    const grid = document.getElementById('landing-templates-grid');
    if (!grid) return;

    const renderGrid = (items) => {
      if (!items.length) {
        grid.innerHTML = '<div class="muted-note">Shablonlar topilmadi.</div>';
        return;
      }
      grid.innerHTML = '';
      items.forEach((tpl) => {
        const card = document.createElement('article');
        card.className = 'template-card';
        const desc = tpl.config?.description || `${tpl.aspect_ratio} formatdagi tayyor shablon`;
        card.innerHTML = `
          <div>
            <div class="template-meta">
              <span class="tag tag-blue">${categoryLabel(tpl.category)}</span>
              <span class="tag">${tpl.aspect_ratio}</span>
            </div>
            <h3>${escapeHtml(tpl.title)}</h3>
            <p>${escapeHtml(desc)}</p>
          </div>
          <a class="btn btn-secondary btn-sm" href="/studio.html?templateId=${tpl.id}">
            Shablonni ochish →
          </a>
        `;
        grid.appendChild(card);
      });
    };

    try {
      const templates = await loadTemplates();
      renderGrid(templates);

      document.getElementById('landing-template-filters')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cat]');
        if (!btn) return;
        const cat = btn.dataset.cat;
        document.querySelectorAll('#landing-template-filters .chip').forEach((c) => c.classList.remove('active'));
        btn.classList.add('active');
        renderGrid(cat === 'all' ? templates : templates.filter((t) => t.category === cat));
      });
    } catch (err) {
      grid.innerHTML = `<div class="muted-note">Xatolik: ${escapeHtml(err.message)}</div>`;
    }
  }

  // Studio page logic
  function switchStudioMode(mode) {
    activeStudioMode = mode === 'photo' ? 'photo' : 'video';
    const isVideo = activeStudioMode === 'video';

    document.getElementById('tab-video')?.classList.toggle('active', isVideo);
    document.getElementById('tab-photo')?.classList.toggle('active', !isVideo);
    document.getElementById('video-workspace')?.classList.toggle('hidden', !isVideo);
    document.getElementById('photo-workspace')?.classList.toggle('hidden', isVideo);
  }

  function applyTemplateToStudio(tpl) {
    if (!tpl) return;
    if (tpl.category === 'video') {
      switchStudioMode('video');
      videoEditor?.applyTemplate(tpl);
    } else {
      switchStudioMode('photo');
      photoEditor?.applyTemplate(tpl);
    }
    showToast(`"${tpl.title}" shabloni qo'llandi.`, 'success');
  }

  async function initStudioPage() {
    if (!document.getElementById('video-workspace')) return;

    videoEditor = new window.VideoEditor();
    photoEditor = new window.PhotoEditor();

    document.getElementById('tab-video')?.addEventListener('click', () => switchStudioMode('video'));
    document.getElementById('tab-photo')?.addEventListener('click', () => switchStudioMode('photo'));
    document.getElementById('topbar-export-btn')?.addEventListener('click', () => {
      if (activeStudioMode === 'video') {
        videoEditor?.exportVideo();
      } else {
        photoEditor?.exportImage();
      }
    });

    // Templates modal
    document.getElementById('open-templates-btn')?.addEventListener('click', async () => {
      openModal('templates-modal');
      const list = document.getElementById('studio-templates-list');
      list.innerHTML = '<div class="muted-note">Yuklanmoqda...</div>';
      try {
        const templates = await loadTemplates();
        list.innerHTML = '';
        templates.forEach((tpl) => {
          const row = document.createElement('div');
          row.className = 'list-card';
          row.innerHTML = `
            <div>
              <strong>${escapeHtml(tpl.title)}</strong>
              <div class="muted-note">${categoryLabel(tpl.category)} • ${tpl.aspect_ratio}</div>
            </div>
            <button type="button" class="btn btn-primary btn-sm">Qo'llash</button>
          `;
          row.querySelector('button').addEventListener('click', () => {
            applyTemplateToStudio(tpl);
            closeModal('templates-modal');
          });
          list.appendChild(row);
        });
      } catch (err) {
        list.innerHTML = `<div class="muted-note">${escapeHtml(err.message)}</div>`;
      }
    });

    // Save Project modal
    document.getElementById('save-project-btn')?.addEventListener('click', () => {
      if (!getToken()) {
        showToast('Loyihani saqlash uchun avval tizimga kiring.', 'info');
        openModal('auth-modal');
        return;
      }
      openModal('save-modal');
    });

    document.getElementById('save-project-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const projectName = document.getElementById('project-name-input').value.trim();
      if (!projectName) return;

      let projectType = activeStudioMode;
      let settings = {};
      if (activeStudioMode === 'video') {
        projectType = 'video';
        settings = videoEditor.getSettings();
      } else {
        settings = photoEditor.getSettings();
        projectType = settings.subMode === 'collage' ? 'collage' : 'photo';
      }

      try {
        await apiFetch('/api/projects', {
          method: 'POST',
          body: JSON.stringify({
            project_name: projectName,
            project_type: projectType,
            settings_json: settings
          })
        });
        closeModal('save-modal');
        e.target.reset();
        showToast('Loyiha sozlamalari bazaga saqlandi!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Saved Projects modal
    document.getElementById('open-projects-btn')?.addEventListener('click', async () => {
      if (!getToken()) {
        showToast('Saqlangan loyihalarni ko‘rish uchun tizimga kiring.', 'info');
        openModal('auth-modal');
        return;
      }
      openModal('projects-modal');
      await refreshSavedProjectsList();
    });

    // Query params: ?mode=photo|collage|video, ?templateId=1, or ?capcutId=cc-1
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode');
    if (modeParam === 'collage') {
      switchStudioMode('photo');
      photoEditor?.setSubMode('collage');
    } else if (modeParam === 'photo' || modeParam === 'video') {
      switchStudioMode(modeParam);
    }

    const templateId = Number(params.get('templateId'));
    if (templateId) {
      try {
        const templates = await loadTemplates();
        const found = templates.find((t) => t.id === templateId);
        if (found) applyTemplateToStudio(found);
      } catch {
        // Ignore if template load fails
      }
    }

    const capcutId = params.get('capcutId');
    const handoff = window.CapCutTemplates ? await window.CapCutTemplates.consumePendingHandoff() : null;
    const effectiveCcId = capcutId || handoff?.templateId;
    if (effectiveCcId && window.CapCutTemplates) {
      const ccTpl = window.CapCutTemplates.getById(effectiveCcId);
      if (ccTpl) {
        switchStudioMode('video');
        videoEditor?.applyCapCutPreset(ccTpl, handoff?.customText);
        if (handoff?.audioFile) {
          videoEditor?.handleAudioFile(handoff.audioFile);
        }
        if (handoff?.mediaFiles?.length) {
          await videoEditor?.handleVideoFiles(handoff.mediaFiles);
          showToast(`"${ccTpl.title}" tayyor! Ijro eting yoki Eksport tugmasini bosing.`, 'success');
        } else {
          showToast(`"${ccTpl.title}" shabloni ochildi. Endi rasm yoki video qo‘shing.`, 'info');
        }
      }
    }
  }

  async function refreshSavedProjectsList() {
    const list = document.getElementById('studio-projects-list');
    if (!list) return;
    list.innerHTML = '<div class="muted-note">Yuklanmoqda...</div>';

    try {
      const data = await apiFetch('/api/projects');
      const projects = data.projects || [];
      if (!projects.length) {
        list.innerHTML = '<div class="muted-note">Hali saqlangan loyihalar yo‘q.</div>';
        return;
      }

      list.innerHTML = '';
      projects.forEach((proj) => {
        const row = document.createElement('div');
        row.className = 'list-card';
        row.innerHTML = `
          <div>
            <strong>${escapeHtml(proj.project_name)}</strong>
            <div class="muted-note">${categoryLabel(proj.project_type)} • ${escapeHtml(proj.updated_at || '')}</div>
          </div>
          <div class="nav-actions">
            <button type="button" class="btn btn-primary btn-sm" data-load>Ochish</button>
            <button type="button" class="btn btn-danger btn-sm" data-del>O'chirish</button>
          </div>
        `;
        row.querySelector('[data-load]').addEventListener('click', () => {
          const settings = proj.settings || JSON.parse(proj.settings_json || '{}');
          if (proj.project_type === 'video') {
            switchStudioMode('video');
            videoEditor?.applySettings(settings);
          } else {
            switchStudioMode('photo');
            photoEditor?.applySettings(settings);
          }
          closeModal('projects-modal');
          showToast(`"${proj.project_name}" sozlamalari yuklandi.`, 'success');
        });
        row.querySelector('[data-del]').addEventListener('click', async () => {
          try {
            await apiFetch(`/api/projects/${proj.id}`, { method: 'DELETE' });
            showToast("Loyiha o'chirildi.", 'info');
            await refreshSavedProjectsList();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
        list.appendChild(row);
      });
    } catch (err) {
      list.innerHTML = `<div class="muted-note">${escapeHtml(err.message)}</div>`;
    }
  }

  async function openProfileModal() {
    const body = document.getElementById('profile-modal-body');
    if (!body) return;
    openModal('profile-modal');

    const user = getUser();
    const token = getToken();
    if (!user || !token) {
      body.innerHTML = `
        <div class="profile-header">
          <div class="profile-avatar">?</div>
          <div>
            <strong>Mehmon foydalanuvchi</strong>
            <div class="muted-note">Loyihalaringizni saqlash uchun hisobingizga kiring yoki ro'yxatdan o'ting.</div>
          </div>
        </div>
        <div class="nav-actions" style="justify-content: flex-end;">
          <button type="button" class="btn btn-secondary" id="profile-login-btn">Kirish</button>
          <button type="button" class="btn btn-primary" id="profile-register-btn">Ro'yxatdan o'tish</button>
        </div>
      `;
      body.querySelector('#profile-login-btn')?.addEventListener('click', () => {
        closeModal('profile-modal');
        setAuthTab('login');
        openModal('auth-modal');
      });
      body.querySelector('#profile-register-btn')?.addEventListener('click', () => {
        closeModal('profile-modal');
        setAuthTab('register');
        openModal('auth-modal');
      });
      return;
    }

    const initial = (user.username || 'U').slice(0, 1).toUpperCase();
    body.innerHTML = `
      <div class="profile-header">
        <div class="profile-avatar">${escapeHtml(initial)}</div>
        <div>
          <strong>@${escapeHtml(user.username)}</strong>
          <div class="muted-note">Faol Montaj Pro hisobi</div>
        </div>
      </div>
      <div class="profile-stats">
        <div class="profile-stat-box">
          <strong id="profile-projects-count">...</strong>
          <span class="muted-note">Saqlangan loyihalar</span>
        </div>
        <div class="profile-stat-box">
          <strong>0 MB</strong>
          <span class="muted-note">Server trafik sarfi</span>
        </div>
      </div>
      <div class="nav-actions" style="justify-content: space-between;">
        <button type="button" class="btn btn-secondary" id="profile-open-projects">Loyihalarim</button>
        <div class="nav-actions">
          <button type="button" class="btn btn-primary" id="profile-new-create">+ Yangi montaj</button>
          <button type="button" class="btn btn-danger" id="profile-logout-btn">Chiqish</button>
        </div>
      </div>
    `;

    try {
      const data = await apiFetch('/api/projects');
      const countEl = body.querySelector('#profile-projects-count');
      if (countEl) countEl.textContent = String((data.projects || []).length);
    } catch {
      const countEl = body.querySelector('#profile-projects-count');
      if (countEl) countEl.textContent = '0';
    }

    body.querySelector('#profile-open-projects')?.addEventListener('click', () => {
      closeModal('profile-modal');
      if (document.getElementById('projects-modal')) {
        document.getElementById('open-projects-btn')?.click();
      } else {
        window.location.href = '/studio.html';
      }
    });

    body.querySelector('#profile-new-create')?.addEventListener('click', () => {
      closeModal('profile-modal');
      openModal('plus-create-modal');
    });

    body.querySelector('#profile-logout-btn')?.addEventListener('click', () => {
      clearAuthSession();
      closeModal('profile-modal');
      showToast('Hisobdan chiqdingiz.', 'info');
    });
  }

  function initBottomNavigation() {
    document.getElementById('nav-plus-btn')?.addEventListener('click', () => {
      openModal('plus-create-modal');
    });

    document.getElementById('nav-profile-btn')?.addEventListener('click', () => {
      openProfileModal();
    });

    document.getElementById('nav-templates-btn')?.addEventListener('click', () => {
      document.getElementById('open-templates-btn')?.click();
    });

    document.getElementById('nav-projects-btn')?.addEventListener('click', () => {
      document.getElementById('open-projects-btn')?.click();
    });

    document.querySelectorAll('[data-create-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.createAction;
        closeModal('plus-create-modal');
        const inStudio = Boolean(document.getElementById('video-workspace'));

        if (!inStudio) {
          if (action === 'templates') {
            document.getElementById('landing-templates-grid')?.scrollIntoView({ behavior: 'smooth' });
          } else {
            window.location.href = `/studio.html?mode=${action}`;
          }
          return;
        }

        if (action === 'video') {
          switchStudioMode('video');
          document.getElementById('video-file-input')?.click();
        } else if (action === 'photo') {
          switchStudioMode('photo');
          photoEditor?.setSubMode('single');
          document.getElementById('photo-file-input')?.click();
        } else if (action === 'collage') {
          switchStudioMode('photo');
          photoEditor?.setSubMode('collage');
          document.getElementById('collage-files-input')?.click();
        } else if (action === 'templates') {
          document.getElementById('open-templates-btn')?.click();
        }
      });
    });
  }

  function initCapCut250Gallery() {
    const grid = document.getElementById('capcut-250-grid');
    if (!grid || !window.CapCutTemplates) return;

    const all = window.CapCutTemplates.ALL;
    let activeCat = 'all';
    let searchQuery = '';
    let visibleLimit = 24;
    let activeModalTemplate = null;
    let chosenMediaFiles = [];
    let chosenAudioFile = null;

    const showingLabel = document.getElementById('capcut-showing-label');
    const loadMoreBtn = document.getElementById('capcut-load-more-btn');
    const showAllBtn = document.getElementById('capcut-show-all-btn');
    const searchInput = document.getElementById('capcut-search-input');

    const getFiltered = () => {
      const q = searchQuery.trim().toLowerCase();
      return all.filter((t) => {
        const matchCat = activeCat === 'all' || t.category === activeCat;
        const matchQuery = !q || t.title.toLowerCase().includes(q) || t.categoryLabel.toLowerCase().includes(q) || t.text.toLowerCase().includes(q);
        return matchCat && matchQuery;
      });
    };

    const openUseModal = (tpl) => {
      activeModalTemplate = tpl;
      chosenMediaFiles = [];
      chosenAudioFile = null;
      document.getElementById('cc-use-title').textContent = tpl.title;
      document.getElementById('cc-use-meta').textContent = `${tpl.aspect_ratio} • ${tpl.duration}s • ${tpl.categoryLabel}`;
      document.getElementById('cc-use-slots').textContent = `Tavsiya: ${tpl.slots} ta rasm/video`;
      document.getElementById('cc-use-text').value = tpl.text;
      document.getElementById('cc-use-files-list').innerHTML = '<span class="muted-note">Hali fayl tanlanmagan (xohlasangiz studiyada ham qo‘shishingiz mumkin).</span>';
      document.getElementById('cc-use-audio-label').textContent = 'Tanlanmagan';
      document.getElementById('cc-use-media-input').value = '';
      document.getElementById('cc-use-audio-input').value = '';
      openModal('capcut-use-modal');
    };

    const render = () => {
      const filtered = getFiltered();
      const slice = filtered.slice(0, visibleLimit);

      if (showingLabel) {
        showingLabel.textContent = `${slice.length} / ${filtered.length} ko'rsatilmoqda`;
      }
      if (loadMoreBtn) {
        loadMoreBtn.classList.toggle('hidden', slice.length >= filtered.length);
      }
      if (showAllBtn) {
        showAllBtn.classList.toggle('hidden', slice.length >= filtered.length);
      }

      if (!slice.length) {
        grid.innerHTML = '<div class="muted-note">Mos shablon topilmadi.</div>';
        return;
      }

      grid.innerHTML = '';
      const frag = document.createDocumentFragment();
      slice.forEach((tpl) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'cc-card';
        card.innerHTML = `
          <div class="cc-poster" style="background: linear-gradient(135deg, ${tpl.palette[0]}, ${tpl.palette[1]});">
            <div class="cc-poster-top">
              <span class="cc-pill">#${tpl.number} • ${tpl.aspect_ratio}</span>
              <span class="cc-pill">${tpl.duration}s</span>
            </div>
            <div class="cc-play-circle" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="7 4 20 12 7 20 7 4"></polygon>
              </svg>
            </div>
            <div class="cc-poster-bottom">
              <span class="cc-sample-text">${escapeHtml(tpl.text)}</span>
              <span class="cc-pill">${tpl.slots} fayl</span>
            </div>
          </div>
          <div class="cc-body">
            <h3>${escapeHtml(tpl.title)}</h3>
            <div class="cc-meta">
              <span>${escapeHtml(tpl.categoryLabel)}</span>
              <span>${tpl.transition}</span>
            </div>
            <div class="cc-cta-bar">+ Rasm / Video qo'yib yasash →</div>
          </div>
        `;
        card.addEventListener('click', () => openUseModal(tpl));
        frag.appendChild(card);
      });
      grid.appendChild(frag);
    };

    document.getElementById('capcut-cat-filters')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cc-cat]');
      if (!btn) return;
      activeCat = btn.dataset.ccCat;
      visibleLimit = 24;
      document.querySelectorAll('#capcut-cat-filters .chip').forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
      render();
    });

    searchInput?.addEventListener('input', () => {
      searchQuery = searchInput.value;
      visibleLimit = 24;
      render();
    });

    loadMoreBtn?.addEventListener('click', () => {
      visibleLimit += 24;
      render();
    });

    showAllBtn?.addEventListener('click', () => {
      visibleLimit = all.length;
      render();
    });

    document.getElementById('cc-use-media-input')?.addEventListener('change', (e) => {
      chosenMediaFiles = Array.from(e.target.files || []);
      const listEl = document.getElementById('cc-use-files-list');
      if (!chosenMediaFiles.length) {
        listEl.innerHTML = '<span class="muted-note">Hali fayl tanlanmagan.</span>';
        return;
      }
      listEl.innerHTML = '';
      chosenMediaFiles.forEach((f, idx) => {
        const tag = document.createElement('span');
        tag.className = 'tag tag-blue';
        tag.textContent = `${idx + 1}. ${f.name}`;
        listEl.appendChild(tag);
      });
    });

    document.getElementById('cc-use-audio-input')?.addEventListener('change', (e) => {
      chosenAudioFile = e.target.files?.[0] || null;
      document.getElementById('cc-use-audio-label').textContent = chosenAudioFile ? chosenAudioFile.name : 'Tanlanmagan';
    });

    document.getElementById('cc-use-submit-btn')?.addEventListener('click', async () => {
      if (!activeModalTemplate) return;
      const submitBtn = document.getElementById('cc-use-submit-btn');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Tayyorlanmoqda...';
      try {
        const customText = document.getElementById('cc-use-text').value;
        await window.CapCutTemplates.savePendingHandoff({
          templateId: activeModalTemplate.id,
          customText,
          mediaFiles: chosenMediaFiles,
          audioFile: chosenAudioFile
        });
        window.location.href = `/studio.html?capcutId=${encodeURIComponent(activeModalTemplate.id)}`;
      } catch {
        window.location.href = `/studio.html?capcutId=${encodeURIComponent(activeModalTemplate.id)}`;
      }
    });

    render();
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  window.MontajApp = {
    showToast
  };

  document.addEventListener('DOMContentLoaded', () => {
    renderAuthHeader();
    initModalsAndAuth();
    initBottomNavigation();
    initCapCut250Gallery();
    initLandingPage();
    initStudioPage();
  });
})();
