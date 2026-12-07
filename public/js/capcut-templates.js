(function () {
  const CATEGORIES = [
    {
      key: 'reels',
      label: 'Reels & TikTok',
      aspect: '9:16',
      titles: ['Trend Beat Sync', 'Tezkor Reels', 'Urban Ritm', 'Street Style', 'Viral Flash', 'Dinamik Kadr', 'Kundalik Vlog', 'Top Transition', 'Night Vibe', 'Neon Beat'],
      texts: ['Yangi Trend 🔥', 'Kuzatib boring', 'Eng yaxshi lahza', 'Bugungi kayfiyat', 'Top Video'],
      filters: ['vivid', 'cinema', 'normal', 'retro'],
      transitions: ['flash', 'zoom', 'fade'],
      styles: ['neon', 'subtitle', 'classic']
    },
    {
      key: 'love',
      label: 'Sevgi & Xotira',
      aspect: '9:16',
      titles: ['Baxtli Kunlar', 'Muhabbat Tarixi', 'Issiq Xotira', 'Qalbimda', 'Birga O‘tgan Vaqt', 'Sokin Oqshom', 'Shirin Lahzalar', 'Cheksiz Sevgi'],
      texts: ['Abadiy Xotira ❤️', 'Eng go‘zal kun', 'Siz bilan baxtliman', 'Unutilmas lahza'],
      filters: ['retro', 'sepia', 'normal'],
      transitions: ['fade', 'zoom'],
      styles: ['clean', 'classic']
    },
    {
      key: 'travel',
      label: 'Sayohat & Vlog',
      aspect: '9:16',
      titles: ['Samarqand Safari', 'Tog‘lar Bag‘rida', 'Sayohat Kundaligi', 'Yangi Shahar', 'Yo‘l Taassurotlari', 'Quyosh Botishi', 'Buxoro Ko‘chalari', 'Tabiat Mo‘jizasi'],
      texts: ['Sayohat Vaqti ✈️', 'Go‘zal Manzaralar', 'Yangi Sarguzasht', 'O‘zbekiston Bo‘ylab'],
      filters: ['vivid', 'cinema', 'normal'],
      transitions: ['fade', 'zoom', 'flash'],
      styles: ['classic', 'clean', 'subtitle']
    },
    {
      key: 'business',
      label: 'Biznes & Reklama',
      aspect: '9:16',
      titles: ['Chegirma Promo', 'Yangi Kolleksiya', 'Do‘kon Reklamasi', 'Maxsus Taklif', 'Brend Taqdimoti', 'Tezkor Xizmat', 'Premium Mahsulot', 'Aksiya 50%'],
      texts: ['MAXSUS TAKLIF!', 'Hoziroq buyurtma bering', 'Yangi kolleksiya', 'Sifat kafolati'],
      filters: ['vivid', 'normal', 'cinema'],
      transitions: ['flash', 'zoom'],
      styles: ['classic', 'neon']
    },
    {
      key: 'wedding',
      label: "To'y & Bayram",
      aspect: '9:16',
      titles: ['To‘y Marosimi', 'Baxtli Juftlik', 'Bayram Shodiyonasi', 'Tug‘ilgan Kun', 'Navro‘z Sayli', 'Oila Davrasida', 'Shohona Kechalar', 'Tabrik Video'],
      texts: ['Baxtli bo‘ling! 💍', 'Bayramingiz muborak!', 'Eng yaxshi tilaklar', 'Tug‘ilgan kun muborak'],
      filters: ['normal', 'vivid', 'retro'],
      transitions: ['fade', 'flash'],
      styles: ['clean', 'classic']
    },
    {
      key: 'sport',
      label: 'Sport & Motivatsiya',
      aspect: '9:16',
      titles: ['Gym Motivatsiya', 'Futbol Gollar', 'Tonggi Yugurish', 'Chempion Ruhi', 'Kuch va Iroda', 'Extreme Drive', 'Mashg‘ulot Kuni', 'Rekord Sari'],
      texts: ['HECH QACHON TO‘XTAMA 💪', 'Maqsad sari olg‘a!', 'Yangi rekord', 'Kuchli bo‘l'],
      filters: ['cinema', 'bw', 'vivid'],
      transitions: ['flash', 'zoom'],
      styles: ['subtitle', 'neon']
    },
    {
      key: 'retro',
      label: 'Retro & Kino',
      aspect: '16:9',
      titles: ['90-yillar Kinosi', 'VHS Xotira', 'Oq-qora Klassika', 'Kino Treyler', 'Vintaj Kamera', 'Eski Albom', 'Dramatik Sahna', 'Sokin Film'],
      texts: ['Retro Xotira 🎞️', 'Klassik Kadr', 'Kino Lahza', 'Vaqt Mashinasi'],
      filters: ['retro', 'sepia', 'bw', 'cinema'],
      transitions: ['fade', 'none'],
      styles: ['subtitle', 'clean']
    },
    {
      key: 'youtube',
      label: "YouTube & Ta'lim",
      aspect: '16:9',
      titles: ['YouTube Intro', 'Video Darslik', 'Podkast Highlights', 'Texno Sharh', 'Top 5 Fakt', 'Intervyu Kadr', 'Loyiha Taqdimoti', 'Yangiliklar'],
      texts: ['Obuna bo‘ling 🔔', 'Yangi Video Dars', 'Muhim Ma’lumot', 'Kanalga xush kelibsiz'],
      filters: ['normal', 'vivid', 'cinema'],
      transitions: ['fade', 'zoom'],
      styles: ['classic', 'subtitle']
    }
  ];

  const PALETTES = [
    ['#dc2626', '#991b1b'],
    ['#ef4444', '#7f1d1d'],
    ['#e11d48', '#881337'],
    ['#b91c1c', '#450a0a'],
    ['#f43f5e', '#9f1239'],
    ['#dc2626', '#1f2937']
  ];

  const FILTER_MAP = {
    normal: { brightness: 100, contrast: 100, saturate: 100, sepia: 0, grayscale: 0 },
    cinema: { brightness: 96, contrast: 122, saturate: 112, sepia: 12, grayscale: 0 },
    vivid: { brightness: 106, contrast: 115, saturate: 145, sepia: 0, grayscale: 0 },
    retro: { brightness: 95, contrast: 118, saturate: 82, sepia: 38, grayscale: 0 },
    sepia: { brightness: 102, contrast: 105, saturate: 95, sepia: 85, grayscale: 0 },
    bw: { brightness: 105, contrast: 118, saturate: 0, sepia: 0, grayscale: 100 }
  };

  function generate250Templates() {
    const list = [];
    for (let i = 0; i < 250; i++) {
      const cat = CATEGORIES[i % CATEGORIES.length];
      const titleBase = cat.titles[Math.floor(i / CATEGORIES.length) % cat.titles.length];
      const text = cat.texts[i % cat.texts.length];
      const filterKey = cat.filters[i % cat.filters.length];
      const transition = cat.transitions[i % cat.transitions.length];
      const textStyle = cat.styles[i % cat.styles.length];
      const palette = PALETTES[i % PALETTES.length];
      const aspect = i % 9 === 8 ? '1:1' : i % 7 === 6 ? '4:5' : cat.aspect;
      const slots = (i % 4) + 1;
      const duration = 6 + (i % 5) * 3;
      const speed = i % 6 === 0 ? 1.5 : 1;

      list.push({
        id: `cc-${i + 1}`,
        number: i + 1,
        title: `${titleBase} #${i + 1}`,
        category: cat.key,
        categoryLabel: cat.label,
        aspect_ratio: aspect,
        duration,
        slots,
        speed,
        transition,
        filterKey,
        filter: { ...FILTER_MAP[filterKey] },
        textStyle,
        text,
        palette
      });
    }
    return list;
  }

  // Lightweight IndexedDB helper for transferring user's chosen local Files from index.html -> studio.html (0 MB server upload)
  const DB_NAME = 'montaj_pro_handoff';
  const STORE_NAME = 'pending_media';

  function openHandoffDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE_NAME)) {
          req.result.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function savePendingHandoff(payload) {
    const db = await openHandoffDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(payload, 'latest');
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  }

  async function consumePendingHandoff() {
    try {
      const db = await openHandoffDB();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const getReq = store.get('latest');
        getReq.onsuccess = () => {
          const data = getReq.result || null;
          if (data) store.delete('latest');
          tx.oncomplete = () => {
            db.close();
            resolve(data);
          };
        };
        getReq.onerror = () => {
          db.close();
          resolve(null);
        };
      });
    } catch {
      return null;
    }
  }

  window.CapCutTemplates = {
    CATEGORIES,
    ALL: generate250Templates(),
    getById(id) {
      return this.ALL.find((t) => t.id === id) || null;
    },
    savePendingHandoff,
    consumePendingHandoff
  };
})();
