const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DEFAULT_DB_PATH = path.join(__dirname, 'montaj_pro.db');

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

function initDatabase(dbPath = DEFAULT_DB_PATH) {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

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
    const seedMany = db.transaction((items) => {
      for (const item of items) {
        insertStmt.run(item.title, item.category, item.aspect_ratio, item.config_json);
      }
    });
    seedMany(INITIAL_TEMPLATES);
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
  DEFAULT_DB_PATH
};
