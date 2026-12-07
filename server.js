const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { initDatabase } = require('./database/init');

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'montaj-pro-uz-secret-key-2026';

const app = express();
const db = initDatabase();

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// JWT tekshiruvchi middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Tizimga kirish talab qilinadi (token topilmadi).' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token yaroqsiz yoki muddati tugagan.' });
  }
}

function createToken(user) {
  return jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, {
    expiresIn: '7d'
  });
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'Montaj Pro API' });
});

// Ro'yxatdan o'tish
app.post('/api/auth/register', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  if (username.length < 3 || username.length > 32) {
    return res.status(400).json({
      error: "Foydalanuvchi nomi 3 tadan 32 tagacha belgidan iborat bo'lishi kerak."
    });
  }
  if (password.length < 4) {
    return res.status(400).json({
      error: "Parol kamida 4 ta belgidan iborat bo'lishi kerak."
    });
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    return res.status(409).json({ error: 'Bu foydalanuvchi nomi allaqachon band.' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)')
    .run(username, passwordHash);

  const user = { id: result.lastInsertRowid, username };
  const token = createToken(user);

  res.status(201).json({ token, user });
});

// Tizimga kirish
app.post('/api/auth/login', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  if (!username || !password) {
    return res.status(400).json({ error: 'Foydalanuvchi nomi va parolni kiriting.' });
  }

  const userRow = db
    .prepare('SELECT id, username, password_hash FROM users WHERE username = ?')
    .get(username);

  if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
    return res.status(401).json({ error: "Foydalanuvchi nomi yoki parol noto'g'ri." });
  }

  const user = { id: userRow.id, username: userRow.username };
  const token = createToken(user);

  res.json({ token, user });
});

// Tayyor shablonlarni olish
app.get('/api/templates', (req, res) => {
  const category = req.query.category;
  let rows;

  if (category && ['video', 'photo', 'collage'].includes(category)) {
    rows = db
      .prepare('SELECT id, title, category, aspect_ratio, config_json FROM templates WHERE category = ? ORDER BY id ASC')
      .all(category);
  } else {
    rows = db
      .prepare('SELECT id, title, category, aspect_ratio, config_json FROM templates ORDER BY id ASC')
      .all();
  }

  const templates = rows.map((row) => ({
    ...row,
    config: JSON.parse(row.config_json)
  }));

  res.json({ templates });
});

// Foydalanuvchining saqlangan loyihalarini olish
app.get('/api/projects', authenticateToken, (req, res) => {
  const rows = db
    .prepare(
      `SELECT id, user_id, project_name, project_type, settings_json, updated_at
       FROM saved_projects
       WHERE user_id = ?
       ORDER BY datetime(updated_at) DESC, id DESC`
    )
    .all(req.user.id);

  const projects = rows.map((row) => ({
    ...row,
    settings: JSON.parse(row.settings_json)
  }));

  res.json({ projects });
});

// Joriy montaj sozlamalarini saqlash (media faylsiz yengil JSON)
app.post('/api/projects', authenticateToken, (req, res) => {
  const projectId = req.body?.id ? Number(req.body.id) : null;
  const projectName = String(req.body?.project_name || '').trim();
  const projectType = String(req.body?.project_type || '').trim();
  const rawSettings = req.body?.settings_json ?? req.body?.settings;

  if (!projectName) {
    return res.status(400).json({ error: 'Loyiha nomini kiriting.' });
  }
  if (!['video', 'photo', 'collage'].includes(projectType)) {
    return res.status(400).json({ error: "Loyiha turi 'video', 'photo' yoki 'collage' bo'lishi kerak." });
  }
  if (!rawSettings) {
    return res.status(400).json({ error: 'Sozlamalar (settings_json) yuborilmadi.' });
  }

  let settingsString;
  try {
    settingsString = typeof rawSettings === 'string' ? rawSettings : JSON.stringify(rawSettings);
    JSON.parse(settingsString);
  } catch (err) {
    return res.status(400).json({ error: "Sozlamalar JSON formati noto'g'ri." });
  }

  if (projectId) {
    const existing = db
      .prepare('SELECT id FROM saved_projects WHERE id = ? AND user_id = ?')
      .get(projectId, req.user.id);
    if (!existing) {
      return res.status(404).json({ error: 'Yangilanadigan loyiha topilmadi.' });
    }

    db.prepare(
      `UPDATE saved_projects
       SET project_name = ?, project_type = ?, settings_json = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND user_id = ?`
    ).run(projectName, projectType, settingsString, projectId, req.user.id);

    const updated = db
      .prepare('SELECT id, user_id, project_name, project_type, settings_json, updated_at FROM saved_projects WHERE id = ?')
      .get(projectId);

    return res.json({
      project: { ...updated, settings: JSON.parse(updated.settings_json) }
    });
  }

  const result = db
    .prepare(
      `INSERT INTO saved_projects (user_id, project_name, project_type, settings_json, updated_at)
       VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`
    )
    .run(req.user.id, projectName, projectType, settingsString);

  const created = db
    .prepare('SELECT id, user_id, project_name, project_type, settings_json, updated_at FROM saved_projects WHERE id = ?')
    .get(result.lastInsertRowid);

  res.status(201).json({
    project: { ...created, settings: JSON.parse(created.settings_json) }
  });
});

// Saqlangan loyihani o'chirish
app.delete('/api/projects/:id', authenticateToken, (req, res) => {
  const projectId = Number(req.params.id);
  const result = db
    .prepare('DELETE FROM saved_projects WHERE id = ? AND user_id = ?')
    .run(projectId, req.user.id);

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Loyiha topilmadi.' });
  }

  res.json({ ok: true });
});

// Asosiy sahifalar (Vercel va lokal static fallback)
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/studio.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'studio.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Montaj Pro serveri ishga tushdi: http://localhost:${PORT}`);
  });
}

module.exports = app;
