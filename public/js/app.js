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

    // Query params: ?mode=photo or ?templateId=1
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode');
    if (modeParam === 'photo' || modeParam === 'video') {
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

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  window.MontajApp = {
    showToast
  };

  document.addEventListener('DOMContentLoaded', () => {
    renderAuthHeader();
    initModalsAndAuth();
    initLandingPage();
    initStudioPage();
  });
})();
