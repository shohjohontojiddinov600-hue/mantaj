const path = require('path');
const fs = require('fs');
const os = require('os');

const IS_VERCEL = Boolean(process.env.VERCEL);
const DEFAULT_DB_PATH = IS_VERCEL
  ? path.join(os.tmpdir(), 'montaj_pro.db')
  : path.join(__dirname, 'montaj_pro.db');

const INITIAL_TEMPLATES = [
  {
    title: 'Instagram Reels 9:16',
    category: 'video',
    aspect_ratio: '9:16',
    config_json: JSON.stringify({
      width: 1080,
      height: 1920,
      fps: 30,
      filter: { brightness: 105, contrast: 110, saturate: 115, grayscale: 0, sepia: 0 },
      textOverlay: {
        text: 'Yangi Reels Video',
        x: 540,
        y: 320,
        fontSize: 64,
        color: '#ffffff',
        bgColor: 'rgba(15, 23, 42, 0.55)',
        fontWeight: '700'
      },
      description: 'Vertikal qisqa videolar va Stories uchun tezkor shablon'
    })
  },
  {
    title: 'YouTube 16:9',
    category: 'video',
    aspect_ratio: '16:9',
    config_json: JSON.stringify({
      width: 1920,
      height: 1080,
      fps: 30,
      filter: { brightness: 102, contrast: 108, saturate: 108, grayscale: 0, sepia: 0 },
      textOverlay: {
        text: 'YouTube Kanal Sarlavhasi',
        x: 960,
        y: 920,
        fontSize: 56,
        color: '#f8fafc',
        bgColor: 'rgba(59, 130, 246, 0.75)',
        fontWeight: '700'
      },
      description: 'Keng ekranli YouTube va taqdimot videolari uchun'
    })
  },
  {
    title: 'Retro Kino 16:9',
    category: 'video',
    aspect_ratio: '16:9',
    config_json: JSON.stringify({
      width: 1280,
      height: 720,
      fps: 30,
      filter: { brightness: 96, contrast: 118, saturate: 85, grayscale: 0, sepia: 35 },
      textOverlay: {
        text: 'Retro Xotiralar',
        x: 640,
        y: 620,
        fontSize: 48,
        color: '#fde68a',
        bgColor: 'rgba(0, 0, 0, 0.5)',
        fontWeight: '600'
      },
      description: 'Trafikni tejovchi HD (720p) vintaj rangli video shabloni'
    })
  },
  {
    title: 'Instagram Post 1:1',
    category: 'photo',
    aspect_ratio: '1:1',
    config_json: JSON.stringify({
      width: 1080,
      height: 1080,
      filter: { brightness: 104, contrast: 106, saturate: 112, blur: 0, sepia: 0, grayscale: 0 },
      textOverlay: {
        text: 'Maxsus Taklif',
        x: 540,
        y: 920,
        fontSize: 58,
        color: '#ffffff',
        fontWeight: '700'
      },
      description: 'Kvadrat formatdagi postlar va avatarlar uchun'
    })
  },
  {
    title: 'Instagram Portret 4:5',
    category: 'photo',
    aspect_ratio: '4:5',
    config_json: JSON.stringify({
      width: 1080,
      height: 1350,
      filter: { brightness: 106, contrast: 104, saturate: 105, blur: 0, sepia: 10, grayscale: 0 },
      textOverlay: {
        text: 'Kun Kadri',
        x: 540,
        y: 1200,
        fontSize: 54,
        color: '#f8fafc',
        fontWeight: '700'
      },
      description: 'Ijtimoiy tarmoq lentasida katta ko‘rinadigan 4:5 rasm'
    })
  },
  {
    title: '2-talik Yonma-yon Kollaj',
    category: 'collage',
    aspect_ratio: '1:1',
    config_json: JSON.stringify({
      width: 1080,
      height: 1080,
      layout: '2-vertical',
      slots: 2,
      gap: 16,
      bgColor: '#0f172a',
      borderRadius: 12,
      textOverlay: {
        text: 'Oldin va Keyin',
        x: 540,
        y: 80,
        fontSize: 48,
        color: '#ffffff'
      },
      description: '2 ta rasmni yonma-yon taqqoslash uchun ideal panjara'
    })
  },
  {
    title: '3-talik Kollaj',
    category: 'collage',
    aspect_ratio: '4:5',
    config_json: JSON.stringify({
      width: 1080,
      height: 1350,
      layout: '3-hero-top',
      slots: 3,
      gap: 14,
      bgColor: '#1e293b',
      borderRadius: 14,
      textOverlay: {
        text: 'Sayohat Xotiralari',
        x: 540,
        y: 1280,
        fontSize: 46,
        color: '#e2e8f0'
      },
      description: 'Yuqorida 1 ta katta va pastda 2 ta rasm joylashgan kollaj'
    })
  },
  {
    title: '4-talik To‘rtburchak Kollaj',
    category: 'collage',
    aspect_ratio: '1:1',
    config_json: JSON.stringify({
      width: 1080,
      height: 1080,
      layout: '4-grid',
      slots: 4,
      gap: 12,
      bgColor: '#0f172a',
      borderRadius: 10,
      textOverlay: {
        text: '2026 Albom',
        x: 540,
        y: 540,
        fontSize: 52,
        color: '#ffffff'
      },
      description: '2x2 panjara ko‘rinishidagi 4 rasmli albom shabloni'
    })
  }
];

function createMemoryDatabase() {
  const state = {
    users: [],
    templates: [],
    saved_projects: [],
    seq: { users: 0, templates: 0, saved_projects: 0 }
  };

  return {
    isMemoryFallback: true,
    exec() {},
    pragma() {},
    close() {},
    prepare(sql) {
      const normalized = sql.replace(/\s+/g, ' ').trim();
      return {
        get(...params) {
          if (normalized.startsWith('SELECT COUNT(*) AS count FROM templates')) {
            return { count: state.templates.length };
          }
          if (normalized.startsWith('SELECT id FROM users WHERE username = ?')) {
            const row = state.users.find((u) => u.username === params[0]);
            return row ? { id: row.id } : undefined;
          }
          if (normalized.startsWith('SELECT id, username, password_hash FROM users WHERE username = ?')) {
            return state.users.find((u) => u.username === params[0]);
          }
          if (normalized.startsWith('SELECT id FROM saved_projects WHERE id = ? AND user_id = ?')) {
            const row = state.saved_projects.find((p) => p.id === params[0] && p.user_id === params[1]);
            return row ? { id: row.id } : undefined;
          }
          if (normalized.startsWith('SELECT id, user_id, project_name, project_type, settings_json, updated_at FROM saved_projects WHERE id = ?')) {
            return state.saved_projects.find((p) => p.id === params[0]);
          }
          return undefined;
        },
        all(...params) {
          if (normalized.includes('FROM templates WHERE category = ?')) {
            return state.templates.filter((t) => t.category === params[0]);
          }
          if (normalized.includes('FROM templates ORDER BY id ASC')) {
            return [...state.templates];
          }
          if (normalized.includes('FROM saved_projects WHERE user_id = ?')) {
            return state.saved_projects
              .filter((p) => p.user_id === params[0])
              .slice()
              .sort((a, b) => b.id - a.id);
          }
          return [];
        },
        run(...params) {
          if (normalized.startsWith('INSERT INTO users')) {
            const id = ++state.seq.users;
            state.users.push({
              id,
              username: params[0],
              password_hash: params[1],
              created_at: new Date().toISOString()
            });
            return { lastInsertRowid: id, changes: 1 };
          }
          if (normalized.startsWith('INSERT INTO templates')) {
            const id = ++state.seq.templates;
            state.templates.push({
              id,
              title: params[0],
              category: params[1],
              aspect_ratio: params[2],
              config_json: params[3]
            });
            return { lastInsertRowid: id, changes: 1 };
          }
          if (normalized.startsWith('INSERT INTO saved_projects')) {
            const id = ++state.seq.saved_projects;
            state.saved_projects.push({
              id,
              user_id: params[0],
              project_name: params[1],
              project_type: params[2],
              settings_json: params[3],
              updated_at: new Date().toISOString()
            });
            return { lastInsertRowid: id, changes: 1 };
          }
          if (normalized.startsWith('UPDATE saved_projects')) {
            const row = state.saved_projects.find((p) => p.id === params[3] && p.user_id === params[4]);
            if (!row) return { changes: 0 };
            row.project_name = params[0];
            row.project_type = params[1];
            row.settings_json = params[2];
            row.updated_at = new Date().toISOString();
            return { changes: 1 };
          }
          if (normalized.startsWith('DELETE FROM saved_projects')) {
            const idx = state.saved_projects.findIndex((p) => p.id === params[0] && p.user_id === params[1]);
            if (idx === -1) return { changes: 0 };
            state.saved_projects.splice(idx, 1);
            return { changes: 1 };
          }
          return { changes: 0 };
        }
      };
    }
  };
}

function openSqliteDriver(dbPath) {
  try {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const BetterSqlite3 = require('better-sqlite3');
    const db = new BetterSqlite3(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    return db;
  } catch (err) {
    try {
      const { DatabaseSync } = require('node:sqlite');
      const db = new DatabaseSync(dbPath);
      db.exec('PRAGMA foreign_keys = ON;');
      return db;
    } catch {
      console.warn('SQLite driver yuklanmadi, xotira rejimiga o‘tildi:', err.message);
      return createMemoryDatabase();
    }
  }
}

function initDatabase(dbPath = DEFAULT_DB_PATH) {
  const db = openSqliteDriver(dbPath);

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('video', 'photo', 'collage')),
      aspect_ratio TEXT NOT NULL CHECK(aspect_ratio IN ('9:16', '16:9', '1:1', '4:5')),
      config_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      project_name TEXT NOT NULL,
      project_type TEXT NOT NULL CHECK(project_type IN ('video', 'photo', 'collage')),
      settings_json TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM templates').get();
  if (countRow.count === 0) {
    const insertStmt = db.prepare(
      'INSERT INTO templates (title, category, aspect_ratio, config_json) VALUES (?, ?, ?, ?)'
    );
    for (const item of INITIAL_TEMPLATES) {
      insertStmt.run(item.title, item.category, item.aspect_ratio, item.config_json);
    }
  }

  return db;
}

if (require.main === module) {
  const db = initDatabase();
  const count = db.prepare('SELECT COUNT(*) AS count FROM templates').get().count;
  console.log(`SQLite ma'lumotlar bazasi tayyor. Shablonlar soni: ${count}`);
  db.close();
}

module.exports = {
  initDatabase,
  DEFAULT_DB_PATH,
  INITIAL_TEMPLATES
};
