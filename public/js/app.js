// ================== AYARLAR / KATEGORI TANIMLARI ==================

const MONTHS_TR = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];

// Organizasyon semasinda kullanilan sabit unvan hiyerarsisi (yukaridan asagiya)
const UNVAN_LIST = [
  'Bölüm Sorumlusu',
  'Kalite Kontrol Uzmanı / Vardiya Sorumlusu',
  'Kalite Kontrol Kıdemli Analisti',
  'Kalite Kontrol Uzman Analisti',
  'Kalite Kontrol Analisti',
  'Kalite Kontrol Uzman Teknisyeni',
  'Kalite Kontrol Teknisyeni'
];

// Kalibrasyonlar: Ayarlar > Ekipman Ekle / Cikar ile tanimlanan her ekipman
// icin bir alan uretilir (anahtar: 'e_' + ekipman id). Hic ekipman tanimlanmamissa
// (veya eski kayitlari gostermek icin) onceki sabit liste kullanilir; eski gun
// kayitlari boylece kaybolmaz.
const KAL_ESKI_ALANLAR = [
  { key: 'terazi1', label: 'Terazi 1' },
  { key: 'terazi2', label: 'Terazi 2' },
  { key: 'terazi3', label: 'Terazi 3' },
  { key: 'karlFischer', label: 'Karl Fischer' },
  { key: 'phMetre', label: 'pH Metre' },
  { key: 'ftir', label: 'FT-IR' },
  { key: 'turbidimetre', label: 'Türbidimetre' }
];

// Kalibrasyonu takip edilecek ekipmanlar. Alani hic olmayan eski ekipmanlar
// (bu ozellikten once eklenenler) onceki davranisi korumak icin takipli sayilir.
function kalibrasyonTakipliEkipmanlar() {
  return ((typeof state !== 'undefined' && state.ekipmanlar) || []).filter(e => e.kalibrasyonTakip !== false);
}

function kalibrasyonAlanlari() {
  const liste = (typeof state !== 'undefined' && state.ekipmanlar) || [];
  if (liste.length === 0) {
    return KAL_ESKI_ALANLAR.map(f => ({ key: f.key, label: f.label, type: 'triState' }));
  }
  return kalibrasyonTakipliEkipmanlar().map(e => ({ key: 'e_' + e.id, label: `${e.ad} (${e.numara})`, type: 'triState' }));
}

// Gun duzenleme penceresi icin yapilandirma. Kalibrasyonda, ekipmanlar
// tanimliyken o gunde eski (sabit liste) anahtarlarla girilmis bir deger varsa
// o alan da "(eski kayıt)" olarak gosterilir; boylece kayit sessizce gizlenmez.
function getCfgForDay(category, dayData) {
  const cfg = CONFIG[category];
  if (category !== 'kalibrasyon') return cfg;
  const fields = kalibrasyonAlanlari().slice();
  if (((state.ekipmanlar || []).length) > 0) {
    KAL_ESKI_ALANLAR.forEach(f => {
      if (dayData && dayData[f.key]) {
        fields.push({ key: f.key, label: `${f.label} (eski kayıt)`, type: 'triState' });
      }
    });
  }
  return { ...cfg, fields };
}

// Verimlilik gunu icin toplam arizali/eksik ekipman adedi: ekipman secilerek
// girilenler + (varsa) ekipman belirtilmeden girilmis eski adet.
function arizaliEkipmanAdedi(day) {
  if (day && Array.isArray(day.arizaliEkipmanList)) {
    return len(day.arizaliEkipmanList) + (Number(day.arizaliEkipmanEski) || 0);
  }
  return Number(day && day.arizaliEkipman) || 0;
}

const CONFIG = {
  guvenlik: {
    label: 'Güvenlik (G)',
    hedef: 'Hedef: Minör/Majör Kaza = 0, Ramak Kala = 0 (See Card ayrıca personel bazında takip edilir)',
    letter: 'guvenlik',
    fields: [
      { key: 'minor', label: 'Minör Kaza', type: 'personList' },
      { key: 'majör', label: 'Majör Kaza', type: 'personList' },
      { key: 'ramakKala', label: 'Ramak Kala', type: 'personList' },
      { key: 'seeCard', label: 'See Card', type: 'personList' }
    ],
    status(day) {
      if (!day || !day.reviewed) return 'neutral';
      const kotu = len(day.minor) > 0 || len(day.majör) > 0 || len(day.ramakKala) > 0;
      return kotu ? 'red' : 'green';
    }
  },
  kalite: {
    label: 'Kalite (K)',
    hedef: 'Hedef: Açılan ASD = 0/günlük, Açılan Sapma = 0/günlük',
    letter: 'kalite',
    fields: [
      { key: 'asd', label: 'Açılan ASD', type: 'personList' },
      { key: 'sapma', label: 'Açılan Sapma', type: 'personList' }
    ],
    status(day) {
      if (!day || !day.reviewed) return 'neutral';
      const kotu = len(day.asd) > 0 || len(day.sapma) > 0;
      return kotu ? 'red' : 'green';
    }
  },
  teslimat: {
    label: 'Teslimat (T)',
    hedef: 'Hedef: Teslimat % = 100',
    letter: 'teslimat',
    fields: [
      { key: 'istenenParti', label: 'İstenen Parti', type: 'number' },
      { key: 'onaylananParti', label: 'Onaylanan Parti', type: 'number' }
    ],
    compute(day) {
      const istenen = Number(day.istenenParti || 0);
      const onaylanan = Number(day.onaylananParti || 0);
      if (!istenen) return null;
      return Math.round((onaylanan / istenen) * 1000) / 10;
    },
    status(day) {
      if (!day || !day.reviewed) return 'neutral';
      const istenen = Number(day.istenenParti || 0);
      const onaylanan = Number(day.onaylananParti || 0);
      return onaylanan >= istenen ? 'green' : 'red';
    }
  },
  verimlilik: {
    label: 'Verimlilik (V)',
    hedef: 'Hedef: Fazla Mesai = 0 saat, Eksik/İzinli Personel = 0, Arızalı/Eksik Ekipman = 0',
    letter: 'verimlilik',
    fields: [
      { key: 'fazlaMesai', label: 'Fazla Mesai', type: 'personHours' },
      { key: 'izinliPersonel', label: 'Eksik/İzinli Personel (teslimatı etkileyen)', type: 'personList' },
      { key: 'arizaliEkipmanList', label: 'Arızalı/Eksik Ekipman', type: 'ekipmanAriza' }
    ],
    status(day) {
      if (!day || !day.reviewed) return 'neutral';
      const kotu = len(day.fazlaMesai) > 0 || len(day.izinliPersonel) > 0 || arizaliEkipmanAdedi(day) > 0;
      return kotu ? 'red' : 'green';
    }
  },
  kalibrasyon: {
    label: 'Kalibrasyonlar',
    hedef: 'Hedef: Planlanan tüm kalibrasyonların zamanında yapılması',
    get fields() { return kalibrasyonAlanlari(); },
    status(day) {
      if (!day || !day.reviewed) return 'neutral';
      // Hem ekipman bazli ('e_...') hem eski sabit anahtarlar kontrol edilir;
      // silinmis bir ekipmanin gecmis "yapılmadı" kaydi da renkte korunur.
      const eskiAnahtarlar = KAL_ESKI_ALANLAR.map(f => f.key);
      const kotu = Object.keys(day).some(k =>
        (k.startsWith('e_') || eskiAnahtarlar.includes(k)) && day[k] === 'yapilmadi'
      );
      return kotu ? 'red' : 'green';
    }
  }
};

function len(arr) { return Array.isArray(arr) ? arr.length : 0; }

// ================== HARF SEKLI YERLESIM HARITALARI ==================

const LETTER_LAYOUTS = {
  guvenlik: {
    cols: 4, rows: 9,
    cells: [
      { day: 1, row: 0, col: 0 }, { day: 2, row: 0, col: 1 }, { day: 3, row: 0, col: 2 }, { day: 4, row: 0, col: 3 },
      { day: 5, row: 1, col: 0 }, { day: 6, row: 1, col: 1 }, { day: 7, row: 1, col: 2 }, { day: 8, row: 1, col: 3 },
      { day: 9, row: 2, col: 0 }, { day: 10, row: 2, col: 1 }, { day: 11, row: 2, col: 2 }, { day: 12, row: 2, col: 3 },
      { day: 13, row: 3, col: 0 }, { day: 14, row: 3, col: 1 },
      { day: 15, row: 4, col: 0 }, { day: 16, row: 4, col: 1 },
      { day: 17, row: 5, col: 0 }, { day: 18, row: 5, col: 1 }, { day: 19, row: 5, col: 2 }, { day: 20, row: 5, col: 3 },
      { day: 21, row: 6, col: 0 }, { day: 22, row: 6, col: 1 }, { day: 23, row: 6, col: 2 }, { day: 24, row: 6, col: 3 },
      { day: 25, row: 7, col: 0 }, { day: 26, row: 7, col: 1 }, { day: 27, row: 7, col: 2 }, { day: 28, row: 7, col: 3 },
      { day: 29, row: 8, col: 0, span: 2 }, { day: 30, row: 8, col: 2 }, { day: 31, row: 8, col: 3 }
    ]
  },
  kalite: {
    cols: 5, rows: 7,
    cells: [
      { day: 1, row: 0, col: 0 }, { day: 2, row: 0, col: 1 }, { day: 3, row: 0, col: 2 }, { day: 4, row: 0, col: 3 }, { day: 5, row: 0, col: 4 },
      { day: 6, row: 1, col: 0 }, { day: 7, row: 1, col: 1 }, { day: 8, row: 1, col: 2 }, { day: 9, row: 1, col: 3 }, { day: 10, row: 1, col: 4 },
      { day: 11, row: 2, col: 0 }, { day: 12, row: 2, col: 1 }, { day: 13, row: 2, col: 2 }, { day: 14, row: 2, col: 3 },
      { day: 15, row: 3, col: 0 }, { day: 16, row: 3, col: 1 }, { day: 17, row: 3, col: 2 }, { day: 18, row: 3, col: 3 },
      { day: 19, row: 4, col: 0 }, { day: 20, row: 4, col: 1 }, { day: 21, row: 4, col: 2 }, { day: 22, row: 4, col: 3 }, { day: 23, row: 4, col: 4 },
      { day: 24, row: 5, col: 0 }, { day: 25, row: 5, col: 1 }, { day: 26, row: 5, col: 2 }, { day: 27, row: 5, col: 3 }, { day: 28, row: 5, col: 4 },
      { day: 29, row: 6, col: 0 }, { day: 30, row: 6, col: 1 }, { day: 31, row: 6, col: 2 }
    ]
  },
  teslimat: {
    cols: 7, rows: 9,
    cells: [
      { day: 1, row: 0, col: 0 }, { day: 2, row: 0, col: 1 }, { day: 3, row: 0, col: 2 }, { day: 4, row: 0, col: 3 }, { day: 5, row: 0, col: 4 }, { day: 6, row: 0, col: 5 }, { day: 7, row: 0, col: 6 },
      { day: 8, row: 1, col: 2 }, { day: 9, row: 1, col: 3 }, { day: 10, row: 1, col: 4 },
      { day: 11, row: 2, col: 2 }, { day: 12, row: 2, col: 3 }, { day: 13, row: 2, col: 4 },
      { day: 14, row: 3, col: 2 }, { day: 15, row: 3, col: 3 }, { day: 16, row: 3, col: 4 },
      { day: 17, row: 4, col: 2 }, { day: 18, row: 4, col: 3 }, { day: 19, row: 4, col: 4 },
      { day: 20, row: 5, col: 2 }, { day: 21, row: 5, col: 3 }, { day: 22, row: 5, col: 4 },
      { day: 23, row: 6, col: 2 }, { day: 24, row: 6, col: 3 }, { day: 25, row: 6, col: 4 },
      { day: 26, row: 7, col: 2 }, { day: 27, row: 7, col: 3 }, { day: 28, row: 7, col: 4 },
      { day: 29, row: 8, col: 2 }, { day: 30, row: 8, col: 3 }, { day: 31, row: 8, col: 4 }
    ]
  },
  verimlilik: {
    cols: 4, rows: 8,
    cells: [
      { day: 1, row: 0, col: 0 }, { day: 2, row: 0, col: 1 }, { day: 3, row: 0, col: 2 }, { day: 4, row: 0, col: 3 },
      { day: 5, row: 1, col: 0 }, { day: 6, row: 1, col: 1 }, { day: 7, row: 1, col: 2 }, { day: 8, row: 1, col: 3 },
      { day: 9, row: 2, col: 0 }, { day: 10, row: 2, col: 1 }, { day: 11, row: 2, col: 2 }, { day: 12, row: 2, col: 3 },
      { day: 13, row: 3, col: 0 }, { day: 14, row: 3, col: 1 }, { day: 15, row: 3, col: 2 }, { day: 16, row: 3, col: 3 },
      { day: 17, row: 4, col: 0 }, { day: 18, row: 4, col: 1 }, { day: 19, row: 4, col: 2 }, { day: 20, row: 4, col: 3 },
      { day: 21, row: 5, col: 0 }, { day: 22, row: 5, col: 1 }, { day: 23, row: 5, col: 2 }, { day: 24, row: 5, col: 3 },
      { day: 25, row: 6, col: 0 }, { day: 26, row: 6, col: 1 }, { day: 27, row: 6, col: 2 }, { day: 28, row: 6, col: 3 },
      { day: 29, row: 7, col: 0 }, { day: 30, row: 7, col: 1 }, { day: 31, row: 7, col: 2 }
    ]
  }
};

// Kalibrasyon icin duz takvim gorunumu (harf referansi verilmedi)
function buildCalendarLayout(totalDays) {
  const cols = 7;
  const cells = [];
  for (let d = 1; d <= totalDays; d++) {
    const idx = d - 1;
    cells.push({ day: d, row: Math.floor(idx / cols), col: idx % cols });
  }
  return { cols, rows: Math.ceil(totalDays / cols), cells };
}

// ================== DURUM ==================

const today = new Date();
let state = {
  year: today.getFullYear(),
  month: today.getMonth() + 1,
  category: 'ozet',
  categoryData: { guvenlik: {}, kalite: {}, teslimat: {}, verimlilik: {}, kalibrasyon: {} },
  katilimData: {},
  katilimExtraData: {},
  katilimGun: today.getDate(),
  actions: [],
  notlar: [],
  personelList: [],
  duyurular: {},
  sktList: [],
  ayarlar: { bolumAdi: '' },
  editingActionId: null,
  editingPersonId: null,
  personMonthlyBreakdown: {},
  allCategoryDataRaw: { guvenlik: {}, kalite: {}, verimlilik: {} },
  asdSapmaKayitlari: [],
  // Ayarlar > Ekipman Ekle / Cikar ile tanimlanan ekipmanlar ve Verimlilik'te
  // acilan arizali/eksik ekipman kayitlari (Ozet sayfasi).
  ekipmanlar: [],
  ekipmanArizaKayitlari: [],
  kalibrasyonListeAcik: false,
  personelOzetFiltre: { donem: 'ay', bolum: '', arama: '' },
  ozetPersonelAy: [],
  kapaliFiltre: { arama: '', durum: '', sahibi: '', baslangic: '', bitis: '' },
  pdfOnizlemeCache: {},
  ekipmanArizaFiltre: { durum: { acik: true, kapali: true }, baslangic: '', bitis: '', arama: '' },
  editingEkipmanId: null,
  // Ozet sayfasindaki ASD/Sapma Kayitlari bolumunun filtre durumu.
  // tur/durum: ilgili secenek isaretliyse listede kalir (hepsi kapaliysa hicbir sey gosterilmez degil, hepsi gosterilir).
  asdSapmaFiltre: {
    tur: { asd: true, sapma: true },
    durum: { acik: true, kapali: true },
    baslangic: '',
    bitis: '',
    numara: '',
    hammaddeAdi: '',
    partiNo: ''
  }
};

// ================== BASLANGIC ==================

let currentUser = null;

document.addEventListener('DOMContentLoaded', async () => {
  initLoginForm();
  const user = await checkAuthStatus();
  if (user) {
    showAppAfterLogin(user);
  } else {
    showLoginScreen();
  }
});

async function checkAuthStatus() {
  try {
    const res = await fetch('/api/auth/me');
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    return null;
  }
}

function showLoginScreen() {
  document.getElementById('loginOverlay').style.display = 'flex';
  document.getElementById('appRoot').style.display = 'none';
}

function showAppAfterLogin(user) {
  currentUser = user;
  document.getElementById('loginOverlay').style.display = 'none';
  document.getElementById('appRoot').style.display = 'block';
  applyRolBasedUI();
  initAppAfterLogin();
}

function initLoginForm() {
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      try { await fetch('/api/auth/logout', { method: 'POST' }); } catch (err) { /* yine de devam */ }
      location.reload();
    });
  }
  loadBolumSecenekleri();
  const form = document.getElementById('loginForm');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bolumId = document.getElementById('loginBolumId').value;
    const kullaniciAdi = document.getElementById('loginKullaniciAdi').value.trim();
    const sifre = document.getElementById('loginSifre').value;
    const beniHatirla = document.getElementById('loginBeniHatirla').checked;
    const hataBox = document.getElementById('loginHata');
    const btn = document.getElementById('loginBtn');
    hataBox.style.display = 'none';
    if (!bolumId) {
      hataBox.textContent = '⚠ Lütfen bir bölüm seçin.';
      hataBox.style.display = 'block';
      return;
    }
    btn.disabled = true;
    btn.textContent = 'Giriş yapılıyor…';
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bolumId, kullaniciAdi, sifre, beniHatirla })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Giriş başarısız.');
      showAppAfterLogin(data.user);
    } catch (err) {
      hataBox.textContent = '⚠ ' + err.message;
      hataBox.style.display = 'block';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Giriş Yap';
    }
  });

  initSifreYenileAkisi();
}

function sifreEkraniniDegistir(gosterilecekFormId) {
  ['loginForm', 'sifreYenileForm'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = id === gosterilecekFormId ? 'flex' : 'none';
  });
}

function initSifreYenileAkisi() {
  const tetikleBtn = document.getElementById('sifreYenileTetikleBtn');
  if (tetikleBtn) {
    tetikleBtn.addEventListener('click', () => {
      const bolumSelect = document.getElementById('sifreYenileBolumId');
      if (bolumSelect) bolumSelect.value = document.getElementById('loginBolumId').value;
      document.getElementById('sifreYenileKullaniciAdi').value = document.getElementById('loginKullaniciAdi').value;
      document.getElementById('sifreYenileMevcutSifre').value = '';
      document.getElementById('sifreYenileYeniSifre').value = '';
      document.getElementById('sifreYenileHata').style.display = 'none';
      document.getElementById('sifreYenileBasari').style.display = 'none';
      sifreEkraniniDegistir('sifreYenileForm');
    });
  }

  const geriBtn = document.getElementById('sifreYenileGeriBtn');
  if (geriBtn) geriBtn.addEventListener('click', () => sifreEkraniniDegistir('loginForm'));

  const form = document.getElementById('sifreYenileForm');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const bolumId = document.getElementById('sifreYenileBolumId').value;
      const kullaniciAdi = document.getElementById('sifreYenileKullaniciAdi').value.trim();
      const mevcutSifre = document.getElementById('sifreYenileMevcutSifre').value;
      const yeniSifre = document.getElementById('sifreYenileYeniSifre').value;
      const hataBox = document.getElementById('sifreYenileHata');
      const basariBox = document.getElementById('sifreYenileBasari');
      const btn = document.getElementById('sifreYenileBtn');
      hataBox.style.display = 'none';
      basariBox.style.display = 'none';
      if (!bolumId || !kullaniciAdi || !mevcutSifre) {
        hataBox.textContent = '⚠ Lütfen bölüm, kullanıcı adı ve mevcut şifrenizi girin.';
        hataBox.style.display = 'block';
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Yenileniyor…';
      try {
        const res = await fetch('/api/auth/sifre-yenile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bolumId, kullaniciAdi, mevcutSifre, yeniSifre })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Şifre yenilenemedi.');
        basariBox.textContent = '✓ Şifreniz güncellendi. Şimdi yeni şifrenizle giriş yapabilirsiniz.';
        basariBox.style.display = 'block';
        document.getElementById('loginBolumId').value = bolumId;
        document.getElementById('loginKullaniciAdi').value = kullaniciAdi;
        document.getElementById('loginSifre').value = '';
        setTimeout(() => sifreEkraniniDegistir('loginForm'), 1500);
      } catch (err) {
        hataBox.textContent = '⚠ ' + err.message;
        hataBox.style.display = 'block';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Şifreyi Yenile';
      }
    });
  }
}

async function loadBolumSecenekleri() {
  const selectler = [
    document.getElementById('loginBolumId'),
    document.getElementById('sifreYenileBolumId')
  ].filter(Boolean);
  if (selectler.length === 0) return;
  try {
    const res = await fetch('/api/bolumler');
    const bolumler = await res.json();
    selectler.forEach(select => {
      const oncekiDeger = select.value;
      select.innerHTML = '<option value="">Bölüm seçiniz…</option>' +
        bolumler.map(b => `<option value="${b.id}">${escapeHtml(b.ad)}</option>`).join('');
      if (oncekiDeger) select.value = oncekiDeger;
    });
  } catch (err) {
    console.error('[loadBolumSecenekleri] Bölümler alınamadı:', err);
  }
}

// Eski (4 seviyeli) rol isimleriyle gelen bir oturum varsa (tarayici onbellegi
// vb.) yeni 3 seviyeli sisteme cevirir. Sunucu zaten bu donusumu kalici olarak
// yapiyor; burasi sadece arayuzde gecici bir uyumsuzluk olmamasi icindir.
const ESKI_ROL_HARITASI = { izleyici: 'kullanici', yazici: 'kontrolcu', kidemli: 'kontrolcu' };
function normalizeRolClient(rol) {
  return ESKI_ROL_HARITASI[rol] || rol || 'kullanici';
}

function isAdmin() {
  return !!currentUser && normalizeRolClient(currentUser.rol) === 'admin';
}

function applyRolBasedUI() {
  const rol = normalizeRolClient(currentUser ? currentUser.rol : 'kullanici');
  document.body.dataset.userRole = rol;
  // kullanici (sadece goruntuleme) rolundeki kisiler hicbir yazma arayuzunu,
  // kontrolcu rolundeki kisiler ise sadece SILME arayuzunu gormemeli; CSS bu
  // data-user-role ozniteligine gore ilgili butonlari/formlari gizler (bkz. style.css)
  const userNameEl = document.getElementById('currentUserName');
  const bolumAdi = currentUser && currentUser.bolum ? currentUser.bolum.ad : '';
  if (userNameEl) {
    userNameEl.textContent = currentUser
      ? `${currentUser.ad} (${ROL_ETIKET[rol] || rol})${bolumAdi ? ' — ' + bolumAdi : ''}`
      : '';
  }

  // "Kullanıcı Yönetimi" ve "Bölüm Yönetimi" sekmeleri sadece admin'e gorunur.
  const kullaniciTab = document.querySelector('.tab-btn[data-tab="kullanicilar"]');
  if (kullaniciTab) kullaniciTab.style.display = rol === 'admin' ? '' : 'none';
  const bolumTab = document.querySelector('.tab-btn[data-tab="bolumler"]');
  if (bolumTab) bolumTab.style.display = rol === 'admin' ? '' : 'none';

  // Ayarlar > "Ekipman Ekle / Çıkar" bolumu sadece admin'e gorunur
  // (sunucu da yazma islemlerini admin ile sinirlar).
  const ekipmanGrup = document.getElementById('ekipmanGroup');
  if (ekipmanGrup) ekipmanGrup.style.display = rol === 'admin' ? '' : 'none';
}

const ROL_ETIKET = { admin: 'Yönetici', kontrolcu: 'Kontrolcü', kullanici: 'Kullanıcı' };

async function initAppAfterLogin() {
  // KRITIK: her init fonksiyonu ayri try/catch icinde cagrilir. Eskiden bu
  // cagrilar sirayla, korumasiz yapiliyordu; herhangi biri hata firlatirsa
  // (orn. bir elemani bulamazsa) kendisinden SONRAKI TUM init cagrilari hic
  // calismiyordu. Bu, "Ayarlar sayfasi hicbir sekilde kaydetmiyor" sikayetinin
  // kok nedeniydi: initAyarlarForm() cagrisi hic yapilamadigi icin "Kaydet"
  // butonunun tikla olayi hic baglanmiyordu. Artik her adim izole; biri
  // patlasa bile digerleri calismaya devam eder ve hata konsola yazilir.
  const steps = [
    ['initPeriodPickers', initPeriodPickers],
    ['initTabs', initTabs],
    ['initActionForm', initActionForm],
    ['initNotForm', initNotForm],
    ['initDuyuruUploads', initDuyuruUploads],
    ['initSktForm', initSktForm],
    ['initPersonelForm', initPersonelForm],
    ['initAyarlarForm', initAyarlarForm],
    ['initBolumOlusturForm', initBolumOlusturForm],
    ['initEkipmanForm', initEkipmanForm],
    ['initKapaliAksiyonFiltre', initKapaliAksiyonFiltre],
    ['initAksiyonRapor', initAksiyonRapor]
  ];
  steps.forEach(([name, fn]) => {
    try {
      fn();
    } catch (err) {
      console.error(`[BASLANGIC HATASI] ${name} calisirken hata olustu:`, err);
    }
  });

  try { fillUnvanSelect(document.getElementById('pUnvan')); } catch (err) { console.error('[BASLANGIC HATASI] fillUnvanSelect:', err); }
  // ONEMLI: initBildirimUI, personel listesi YUKLENDIKTEN SONRA cagrilmali;
  // aksi halde "Bildirimler" sekmesindeki personel secim kutusu bos kalir
  // (personel eklenmis olsa bile dropdown'da gorunmez). Daha once bu fonksiyon
  // steps[] icinde (personel listesi yuklenmeden once) cagriliyordu — bu hataya
  // sebep oluyordu.
  try { await loadPersonelList(); } catch (err) { console.error('[BASLANGIC HATASI] loadPersonelList:', err); }
  try { initBildirimUI(); } catch (err) { console.error('[BASLANGIC HATASI] initBildirimUI:', err); }
  try { await loadAyarlar(); renderSiralamaListleri(); } catch (err) { console.error('[BASLANGIC HATASI] loadAyarlar:', err); }
  try { await loadEkipmanlar(); } catch (err) { console.error('[BASLANGIC HATASI] loadEkipmanlar:', err); }
  try { await loadDuyurular(); } catch (err) { console.error('[BASLANGIC HATASI] loadDuyurular:', err); }
  try { await loadSktList(); } catch (err) { console.error('[BASLANGIC HATASI] loadSktList:', err); }
  try { showVersion(); } catch (err) { console.error('[BASLANGIC HATASI] showVersion:', err); }
  try { renderOzet(); } catch (err) { console.error('[BASLANGIC HATASI] renderOzet:', err); }
  try { checkSktWarningsAndPopup(); } catch (err) { console.error('[BASLANGIC HATASI] checkSktWarningsAndPopup:', err); }
  try { startSktGunlukKontrol(); } catch (err) { console.error('[BASLANGIC HATASI] startSktGunlukKontrol:', err); }
  try { startTerminGunlukKontrol(); } catch (err) { console.error('[BASLANGIC HATASI] startTerminGunlukKontrol:', err); }
  try { await checkGorevlerimVeUyar(); } catch (err) { console.error('[BASLANGIC HATASI] checkGorevlerimVeUyar:', err); }
}

async function showVersion() {
  try {
    const res = await fetch('/api/version');
    const data = await res.json();
    document.getElementById('versionFooter').textContent = `Sürüm: ${data.version} — bu numara güncel dosyaların yüklendiğini doğrular`;
  } catch (err) {
    document.getElementById('versionFooter').textContent = 'Sürüm bilgisi alınamadı (sunucu bağlantısı yok)';
  }
}

function initPeriodPickers() {
  const monthSelect = document.getElementById('monthSelect');
  MONTHS_TR.forEach((m, i) => {
    const opt = document.createElement('option');
    opt.value = i + 1;
    opt.textContent = m;
    if (i + 1 === state.month) opt.selected = true;
    monthSelect.appendChild(opt);
  });

  const yearSelect = document.getElementById('yearSelect');
  const currentYear = today.getFullYear();
  for (let y = currentYear - 2; y <= currentYear + 1; y++) {
    const opt = document.createElement('option');
    opt.value = y;
    opt.textContent = y;
    if (y === state.year) opt.selected = true;
    yearSelect.appendChild(opt);
  }

  monthSelect.addEventListener('change', () => {
    state.month = Number(monthSelect.value);
    reloadCurrentTab();
  });
  yearSelect.addEventListener('change', () => {
    state.year = Number(yearSelect.value);
    reloadCurrentTab();
  });
}

function reloadCurrentTab() {
  if (state.category === 'aksiyonlar') { loadActions(); loadNotlar(); return; }
  if (state.category === 'personel') { return; }
  if (state.category === 'organizasyon') { return; }
  if (state.category === 'ayarlar') { return; }
  if (state.category === 'kullanicilar') { return; }
  if (state.category === 'bolumler') { return; }
  if (state.category === 'ozet') { renderOzet(); return; }
  if (state.category === 'gunluk') { loadAllCategoriesAndRender(); return; }
}

function initTabs() {
  const tabButtons = document.querySelectorAll('.tab-btn');
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      // "Kullanıcı Yönetimi" ve "Bölüm Yönetimi" sekmeleri yalnizca admin
      // icindir; sunucu zaten API seviyesinde bunu zorunlu kilar, bu
      // sadece arayuz guvencesidir.
      if ((btn.dataset.tab === 'kullanicilar' || btn.dataset.tab === 'bolumler') && !isAdmin()) return;

      tabButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      const target = document.getElementById('grid-' + btn.dataset.tab);
      target.classList.add('active');

      state.category = btn.dataset.tab;
      if (state.category === 'aksiyonlar') {
        loadActions();
        loadNotlar();
        fillDuyuruPreviews();
        loadSktList().then(() => checkSktWarningsAndPopup());
      } else if (state.category === 'personel') {
        renderPersonelTable();
      } else if (state.category === 'organizasyon') {
        renderOrganizasyon();
      } else if (state.category === 'ayarlar') {
        fillAyarlarForm();
        renderSiralamaListleri();
        const bildirimSelect = document.getElementById('bildirimPersonelSelect');
        if (bildirimSelect) fillPersonelSelect(bildirimSelect, localStorage.getItem(MY_PERSONEL_ID_KEY) || '');
        if (isAdmin()) loadEkipmanlar().then(renderEkipmanTable);
      } else if (state.category === 'kullanicilar') {
        renderKullaniciYonetimiTable();
      } else if (state.category === 'bolumler') {
        renderBolumYonetimi();
      } else if (state.category === 'ozet') {
        renderOzet();
      } else if (state.category === 'gunluk') {
        loadAllCategoriesAndRender();
      }
    });
  });
}

// ================== PERSONEL ==================

async function loadPersonelList() {
  const res = await fetch('/api/personel');
  state.personelList = await res.json();
  fillPersonelSelect(document.getElementById('actSahibi'));
}

function getPersonName(id) {
  const p = state.personelList.find(p => p.id === id);
  return p ? p.ad : '(silinmiş personel)';
}

function fillPersonelSelect(selectEl, selectedId) {
  if (!selectEl) return;
  selectEl.innerHTML = '<option value="">— Personel seçin —</option>' +
    state.personelList.map(p => `<option value="${p.id}" ${p.id === selectedId ? 'selected' : ''}>${escapeHtml(p.ad)}${p.departman ? ' · ' + escapeHtml(p.departman) : ''}</option>`).join('');
}

function initPersonelForm() {
  const form = document.getElementById('personelForm');
  if (!form) { console.error('[initPersonelForm] #personelForm bulunamadi'); return; }
  let pendingFoto; // undefined = degistirilmedi, string = yeni foto secildi
  let sorumluluklarDraft = []; // form uzerinde duzenlenen sorumluluk listesi

  function setCurrentBolumAdi() {
    const departmanEl = document.getElementById('pDepartman');
    if (!departmanEl) return;

    const bolumAdi =
      currentUser && currentUser.bolum
        ? String(currentUser.bolum.ad || '').trim()
        : '';

    departmanEl.value = bolumAdi;
  }

  const pFotoEl = document.getElementById('pFoto');
  const pFotoSilBtn = document.getElementById('pFotoSilBtn');

  if (pFotoEl) {
    pFotoEl.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      pendingFoto = await fileToBase64(file);
      const preview = document.getElementById('pFotoPreview');
      preview.src = pendingFoto;
      preview.style.display = 'inline-block';
      if (pFotoSilBtn) pFotoSilBtn.style.display = 'inline-block';
    });
  }

  if (pFotoSilBtn) {
    pFotoSilBtn.addEventListener('click', () => {
      pendingFoto = '';
      if (pFotoEl) pFotoEl.value = '';
      const preview = document.getElementById('pFotoPreview');
      preview.src = '';
      preview.style.display = 'none';
      pFotoSilBtn.style.display = 'none';
    });
  }

  function renderSorumlulukChips() {
    const list = document.getElementById('pSorumlulukChipList');
    if (!list) return;
    if (sorumluluklarDraft.length === 0) {
      list.innerHTML = `<div class="person-chip-empty">Henüz sorumluluk eklenmedi</div>`;
      return;
    }
    list.innerHTML = sorumluluklarDraft.map((s, idx) => `
      <div class="person-chip">
        <span>${escapeHtml(s)}</span>
        <button type="button" class="chip-remove" data-remove-sorumluluk="${idx}">✕</button>
      </div>
    `).join('');
    list.querySelectorAll('[data-remove-sorumluluk]').forEach(btn => {
      btn.addEventListener('click', () => {
        sorumluluklarDraft.splice(Number(btn.dataset.removeSorumluluk), 1);
        renderSorumlulukChips();
      });
    });
  }

  const sorumlulukAddBtn = document.getElementById('pSorumlulukAddBtn');
  const sorumlulukInput = document.getElementById('pSorumlulukInput');
  if (sorumlulukAddBtn && sorumlulukInput) {
    const addSorumluluk = () => {
      const val = sorumlulukInput.value.trim();
      if (!val) return;
      sorumluluklarDraft.push(val);
      sorumlulukInput.value = '';
      renderSorumlulukChips();
      sorumlulukInput.focus();
    };
    sorumlulukAddBtn.addEventListener('click', addSorumluluk);
    sorumlulukInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); addSorumluluk(); }
    });
  }

  const cancelBtn = document.getElementById('pCancelEditBtn');
  if (cancelBtn) {
    cancelBtn.addEventListener('click', () => {
      state.editingPersonId = null;
      pendingFoto = undefined;
      sorumluluklarDraft = [];
      renderSorumlulukChips();
      form.reset();
      setCurrentBolumAdi();
      document.getElementById('pFotoPreview').src = '';
      document.getElementById('pFotoPreview').style.display = 'none';
      if (pFotoSilBtn) pFotoSilBtn.style.display = 'none';
      fillUnvanSelect(document.getElementById('pUnvan'));
      form.querySelector('button[type="submit"]').textContent = 'Personel Ekle';
      cancelBtn.style.display = 'none';
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ad = document.getElementById('pAd').value.trim();
    const departman = document.getElementById('pDepartman').value.trim();
    const unvan = document.getElementById('pUnvan').value;
    if (!ad) return;

    const payload = { ad, departman, unvan, sorumluluklar: sorumluluklarDraft.slice() };
    if (pendingFoto !== undefined) payload.fotoBase64 = pendingFoto;

    if (state.editingPersonId) {
      if (pendingFoto === undefined) {
        // duzenlerken yeni foto secilmediyse mevcut fotografi koru
        const mevcut = state.personelList.find(p => p.id === state.editingPersonId);
        payload.fotoBase64 = mevcut ? (mevcut.fotoBase64 || '') : '';
      }
      const res = await fetch(`/api/personel/${state.editingPersonId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) { alert('Personel güncellenemedi.'); return; }
      state.editingPersonId = null;
      const cancelBtnEl = document.getElementById('pCancelEditBtn');
      if (cancelBtnEl) cancelBtnEl.style.display = 'none';
      form.querySelector('button[type="submit"]').textContent = 'Personel Ekle';
      showToast('Personel bilgileri güncellendi.');
    } else {
      if (payload.fotoBase64 === undefined) payload.fotoBase64 = '';
      await fetch('/api/personel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    }

    form.reset();
    setCurrentBolumAdi();
    pendingFoto = undefined;
    sorumluluklarDraft = [];
    renderSorumlulukChips();
    document.getElementById('pFotoPreview').src = '';
    document.getElementById('pFotoPreview').style.display = 'none';
    if (pFotoSilBtn) pFotoSilBtn.style.display = 'none';
    await loadPersonelList();
    renderPersonelTable();
  });

  // startEditPerson tarafindan cagrilabilmesi icin disariya acilan yardimci
  state.personelFormHelpers = {
    setSorumluluklar(list) { sorumluluklarDraft = Array.isArray(list) ? list.slice() : []; renderSorumlulukChips(); }
  };
  renderSorumlulukChips();
  setCurrentBolumAdi();
}

function startEditPerson(id) {
  const p = state.personelList.find(x => x.id === id);
  if (!p) return;
  state.editingPersonId = id;
  document.getElementById('pAd').value = p.ad || '';
  document.getElementById('pDepartman').value = currentUser && currentUser.bolum ? currentUser.bolum.ad : '';
  fillUnvanSelect(document.getElementById('pUnvan'), p.unvan || '');
  if (state.personelFormHelpers) state.personelFormHelpers.setSorumluluklar(p.sorumluluklar || []);
  const preview = document.getElementById('pFotoPreview');
  if (p.fotoBase64) {
    preview.src = p.fotoBase64;
    preview.style.display = 'inline-block';
    if (pFotoSilBtn) pFotoSilBtn.style.display = 'inline-block';
  } else {
    preview.src = '';
    preview.style.display = 'none';
    if (pFotoSilBtn) pFotoSilBtn.style.display = 'none';
  }
  const form = document.getElementById('personelForm');
  form.querySelector('button[type="submit"]').textContent = 'Personeli Güncelle';
  const cancelBtn = document.getElementById('pCancelEditBtn');
  if (cancelBtn) cancelBtn.style.display = 'inline-block';
  form.scrollIntoView({ behavior: 'smooth' });
}

function fillUnvanSelect(selectEl, selected) {
  if (!selectEl) return;
  selectEl.innerHTML = '<option value="">— Unvan seçin (opsiyonel) —</option>' +
    UNVAN_LIST.map(u => `<option value="${u}" ${u === selected ? 'selected' : ''}>${u}</option>`).join('');
}

// Guvenlik/Kalite/Verimlilik kategorilerinin TUM aylara ait ham verisinden
// (server /api/all/:category ile alinir) her personel + her ay icin
// { kaza, ramakKala, seeCard, asd, sapma, fazlaMesaiSaat, izinliGun } kirilimi
// cikarir. Hem "tum zamanlar" kisi detayi hem de "yillik" bolum ozeti bu tek
// yapidan turetilir (ayni mantigin iki yerde tekrarlanmasini onler).
function buildPersonMonthlyBreakdown(allCategoryData) {
  const map = {}; // personId -> { yearMonth -> {...} }

  function ensure(personId, ym) {
    if (!personId) return null;
    if (!map[personId]) map[personId] = {};
    if (!map[personId][ym]) {
      map[personId][ym] = { kaza: 0, ramakKala: 0, seeCard: 0, asd: 0, sapma: 0, fazlaMesaiSaat: 0, izinliGun: 0 };
    }
    return map[personId][ym];
  }

  Object.entries(allCategoryData.guvenlik || {}).forEach(([ym, days]) => {
    Object.values(days || {}).forEach(day => {
      (day.minor || []).forEach(it => { const t = ensure(it.personelId, ym); if (t) t.kaza++; });
      (day.majör || []).forEach(it => { const t = ensure(it.personelId, ym); if (t) t.kaza++; });
      (day.ramakKala || []).forEach(it => { const t = ensure(it.personelId, ym); if (t) t.ramakKala++; });
      (day.seeCard || []).forEach(it => { const t = ensure(it.personelId, ym); if (t) t.seeCard++; });
    });
  });

  Object.entries(allCategoryData.kalite || {}).forEach(([ym, days]) => {
    Object.values(days || {}).forEach(day => {
      (day.asd || []).forEach(it => { const t = ensure(it.personelId, ym); if (t) t.asd++; });
      (day.sapma || []).forEach(it => { const t = ensure(it.personelId, ym); if (t) t.sapma++; });
    });
  });

  Object.entries(allCategoryData.verimlilik || {}).forEach(([ym, days]) => {
    Object.values(days || {}).forEach(day => {
      (day.fazlaMesai || []).forEach(it => { const t = ensure(it.personelId, ym); if (t) t.fazlaMesaiSaat += Number(it.saat || 0); });
      (day.izinliPersonel || []).forEach(it => { const t = ensure(it.personelId, ym); if (t) t.izinliGun++; });
    });
  });

  return map;
}

// Bir personelin ASD / Sapma / Fazla Mesai kayitlarini, girildikleri gun ve
// (varsa) aciklamalariyla ("Not" alani) birlikte, en yeniden en eskiye dogru
// sirali olarak dondurur. state.allCategoryDataRaw (renderOzet icinde
// doldurulur) uzerinden calisir; her gunun tum ay verisini tarar.
function buildPersonKayitDetaylari(personId) {
  const raw = state.allCategoryDataRaw || {};
  const asdList = [];
  const sapmaList = [];
  const mesaiList = [];
  const kazaList = [];
  const ramakKalaList = [];
  const seeCardList = [];
  const izinliList = [];

  Object.entries(raw.guvenlik || {}).forEach(([ym, days]) => {
    Object.entries(days || {}).forEach(([day, dayData]) => {
      const tarih = `${ym}-${String(day).padStart(2, '0')}`;
      (dayData.minor || []).forEach(it => {
        if (it.personelId === personId) kazaList.push({ tarih, not: it.not || '', tur: 'Minör' });
      });
      (dayData.majör || []).forEach(it => {
        if (it.personelId === personId) kazaList.push({ tarih, not: it.not || '', tur: 'Majör' });
      });
      (dayData.ramakKala || []).forEach(it => {
        if (it.personelId === personId) ramakKalaList.push({ tarih, not: it.not || '' });
      });
      (dayData.seeCard || []).forEach(it => {
        if (it.personelId === personId) seeCardList.push({ tarih, not: it.not || '' });
      });
    });
  });

  Object.entries(raw.kalite || {}).forEach(([ym, days]) => {
    Object.entries(days || {}).forEach(([day, dayData]) => {
      const tarih = `${ym}-${String(day).padStart(2, '0')}`;
      (dayData.asd || []).forEach(it => {
        if (it.personelId === personId) asdList.push({ tarih, not: it.not || '' });
      });
      (dayData.sapma || []).forEach(it => {
        if (it.personelId === personId) sapmaList.push({ tarih, not: it.not || '' });
      });
    });
  });

  Object.entries(raw.verimlilik || {}).forEach(([ym, days]) => {
    Object.entries(days || {}).forEach(([day, dayData]) => {
      const tarih = `${ym}-${String(day).padStart(2, '0')}`;
      (dayData.fazlaMesai || []).forEach(it => {
        if (it.personelId === personId) mesaiList.push({ tarih, not: it.not || '', saat: Number(it.saat || 0) });
      });
      (dayData.izinliPersonel || []).forEach(it => {
        if (it.personelId === personId) izinliList.push({ tarih, not: it.not || '' });
      });
    });
  });

  const tarihAzalan = (a, b) => b.tarih.localeCompare(a.tarih);
  [asdList, sapmaList, mesaiList, kazaList, ramakKalaList, seeCardList, izinliList].forEach(l => l.sort(tarihAzalan));

  return { asdList, sapmaList, mesaiList, kazaList, ramakKalaList, seeCardList, izinliList };
}

// buildPersonKayitDetaylari sonucundaki bir listeyi aciklamali kayit
// satirlari halinde HTML'e cevirir.
function kayitDetayListesiHtml(list, opts) {
  opts = opts || {};
  if (!list || list.length === 0) {
    return `<p style="color:#6b7280;font-size:12.5px;margin:4px 0;">Kayıt yok.</p>`;
  }
  return `<ul class="person-kayit-list">
    ${list.map(r => `
      <li class="person-kayit-item">
        <span class="person-kayit-tarih">${formatDateSimpleTR(r.tarih)}</span>
        ${opts.withTur ? `<span class="person-kayit-tur">${escapeHtml(r.tur || '')}</span>` : ''}
        ${opts.withSaat ? `<span class="person-kayit-saat">${r.saat || 0} saat</span>` : ''}
        <span class="person-kayit-not">${r.not ? escapeHtml(r.not) : '<em style="color:#9ca3af;">Açıklama girilmemiş</em>'}</span>
      </li>
    `).join('')}
  </ul>`;
}


// personMonthlyBreakdown map'inden bir personelin belirli bir yila (yearFilter)
// veya tum zamanlara (yearFilter=null) ait toplamini ve ay bazli kirilimini dondurur.
function summarizePersonBreakdown(personId, yearFilter) {
  const monthsMap = (state.personMonthlyBreakdown && state.personMonthlyBreakdown[personId]) || {};
  const totals = { kaza: 0, ramakKala: 0, seeCard: 0, asd: 0, sapma: 0, fazlaMesaiSaat: 0, izinliGun: 0 };
  const monthlyRows = [];
  Object.entries(monthsMap)
    .filter(([ym]) => !yearFilter || ym.startsWith(yearFilter + '-'))
    .sort(([a], [b]) => a.localeCompare(b))
    .forEach(([ym, vals]) => {
      totals.kaza += vals.kaza; totals.ramakKala += vals.ramakKala; totals.seeCard += vals.seeCard;
      totals.asd += vals.asd; totals.sapma += vals.sapma;
      totals.fazlaMesaiSaat += vals.fazlaMesaiSaat; totals.izinliGun += vals.izinliGun;
      monthlyRows.push({ ym, ...vals });
    });
  return { totals, monthlyRows };
}

// Katilim verisinden (tum aylar) her personelin izinli/raporlu oldugu gunlerde
// girilen izinGun/raporGun sayilarinin ay bazli kirilimini cikarir.
function buildKatilimMonthlyBreakdown(allKatilimData) {
  const map = {}; // personId -> { yearMonth -> {izinGun, raporGun} }
  Object.entries(allKatilimData || {}).forEach(([ym, days]) => {
    Object.values(days || {}).forEach(dayEntry => {
      Object.entries(dayEntry || {}).forEach(([personId, val]) => {
        if (getKatilimDurum(val) !== 'izinli') return;
        const extra = getKatilimExtra(val);
        if (!map[personId]) map[personId] = {};
        if (!map[personId][ym]) map[personId][ym] = { izinGun: 0, raporGun: 0 };
        map[personId][ym].izinGun += extra.izinGun;
        map[personId][ym].raporGun += extra.raporGun;
      });
    });
  });
  return map;
}

// yearFilter=null ise tum zamanlar, aksi halde sadece o yila ait toplam
function summarizeKatilimBreakdown(personId, yearFilter) {
  const monthsMap = (state.katilimMonthlyBreakdown && state.katilimMonthlyBreakdown[personId]) || {};
  const totals = { izinGun: 0, raporGun: 0 };
  Object.entries(monthsMap)
    .filter(([ym]) => !yearFilter || ym.startsWith(yearFilter + '-'))
    .forEach(([, vals]) => { totals.izinGun += vals.izinGun; totals.raporGun += vals.raporGun; });
  return totals;
}

// Sadece TEK bir aya (yearMonth) ait izin/rapor toplami (Personel Bazli Ozet - secili ay icin)
function getKatilimForMonth(personId, yearMonth) {
  const monthsMap = (state.katilimMonthlyBreakdown && state.katilimMonthlyBreakdown[personId]) || {};
  return monthsMap[yearMonth] || { izinGun: 0, raporGun: 0 };
}

function personAvatarHtml(p, size) {
  size = size || 32;
  if (p && p.fotoBase64) {
    return `<img src="${p.fotoBase64}" class="person-avatar" style="width:${size}px;height:${size}px;">`;
  }
  const initials = p && p.ad ? p.ad.split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase() : '?';
  return `<div class="person-avatar person-avatar-fallback" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.4)}px;">${initials}</div>`;
}

function sorumlulukBadgesHtml(sorumluluklar) {
  if (!sorumluluklar || sorumluluklar.length === 0) {
    return `<span style="color:#9ca3af;font-size:12px;">-</span>`;
  }
  return sorumluluklar.map(s => `<span class="badge badge-sorumluluk">${escapeHtml(s)}</span>`).join(' ');
}

function renderPersonelTable() {
  const tbody = document.getElementById('personelTableBody');
  if (state.personelList.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#6b7280;">Henüz personel eklenmedi.</td></tr>`;
    return;
  }
  tbody.innerHTML = state.personelList.map(p => `
    <tr>
      <td>${personAvatarHtml(p, 40)}</td>
      <td>${escapeHtml(p.ad)}</td>
      <td>${escapeHtml(p.departman || '')}</td>
      <td>${escapeHtml(p.unvan || '-')}</td>
      <td>${sorumlulukBadgesHtml(p.sorumluluklar)}</td>
      <td>
        <button class="icon-btn" data-edit-person="${p.id}">Düzenle</button>
        <button class="icon-btn danger" data-del-person="${p.id}">Sil</button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-edit-person]').forEach(btn => {
    btn.addEventListener('click', () => startEditPerson(btn.dataset.editPerson));
  });

  tbody.querySelectorAll('[data-del-person]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Bu personeli silmek istediğinize emin misiniz? (Geçmiş kayıtlardaki ismi "silinmiş personel" olarak görünecektir.)')) return;
      await fetch(`/api/personel/${btn.dataset.delPerson}`, { method: 'DELETE' });
      await loadPersonelList();
      renderPersonelTable();
    });
  });
}

// ================== KULLANICI YONETIMI (sadece admin) ==================
// Personel kayitlarina giris bilgisi (kullanici adi/sifre) ve yetki rolu
// atamak icin admin'e ozel panel. Rol seviyeleri:
//   admin      -> tum yetkiler (silme dahil)
//   kontrolcu  -> ekleyebilir/duzenleyebilir, SILEMEZ
//   kullanici  -> sadece goruntuleme

const ROL_SECENEKLERI = [
  { value: 'kullanici', label: 'Kullanıcı (sadece görüntüleme)' },
  { value: 'kontrolcu', label: 'Kontrolcü (kullanır, silemez)' },
  { value: 'admin', label: 'Admin (tüm yetkiler)' }
];

function renderKullaniciYonetimiTable() {
  const tbody = document.getElementById('kullaniciYonetimiTableBody');
  if (!tbody) return;

  if (state.personelList.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:#6b7280;">Henüz personel eklenmedi. Önce "Personel" sekmesinden personel ekleyin.</td></tr>`;
    return;
  }

  tbody.innerHTML = state.personelList.map(p => {
    const rol = normalizeRolClient(p.rol);
    return `
    <tr data-user-row="${p.id}">
      <td>${personAvatarHtml(p, 32)} ${escapeHtml(p.ad)}</td>
      <td><input type="text" class="ku-username" data-ku-username="${p.id}" value="${escapeHtml(p.kullaniciAdi || '')}" placeholder="kullanıcı adı (opsiyonel)"></td>
      <td>
        <select data-ku-rol="${p.id}">
          ${ROL_SECENEKLERI.map(r => `<option value="${r.value}" ${r.value === rol ? 'selected' : ''}>${r.label}</option>`).join('')}
        </select>
      </td>
      <td><button type="button" class="icon-btn" data-ku-save="${p.id}">Kaydet</button></td>
    </tr>
  `;
  }).join('');

  tbody.querySelectorAll('[data-ku-save]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.kuSave;
      const usernameEl = tbody.querySelector(`[data-ku-username="${id}"]`);
      const rolEl = tbody.querySelector(`[data-ku-rol="${id}"]`);

      const kullaniciAdi = usernameEl.value.trim();
      const rol = rolEl.value;
      const mevcut = state.personelList.find(p => p.id === id);
      const ilkKezAtaniyor = kullaniciAdi && (!mevcut || !mevcut.kullaniciAdi);

      if (ilkKezAtaniyor && !confirm(`"${kullaniciAdi}" kullanıcı adıyla ilk giriş yetkisi tanımlanacak. İlk şifresi otomatik olarak kullanıcı adıyla aynı ("${kullaniciAdi}") olacak; kişiye bunu iletin ve giriş ekranındaki "Şifre Yenile" ile kendi şifresini belirlemesini söyleyin. Devam edilsin mi?`)) {
        return;
      }

      const payload = { kullaniciAdi, rol };

      btn.disabled = true;
      btn.textContent = 'Kaydediliyor…';
      try {
        const res = await fetch(`/api/personel/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Kaydedilemedi.');
        await loadPersonelList();
        showToast(ilkKezAtaniyor ? `Kullanıcı oluşturuldu. İlk şifre: "${kullaniciAdi}"` : 'Kullanıcı bilgileri güncellendi.');
        renderKullaniciYonetimiTable();
      } catch (err) {
        alert('⚠ ' + err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Kaydet';
      }
    });
  });
}

// ================== BOLUM YONETIMI (sadece admin) ==================
// Yeni bolum (departman/tesis) olusturma ve mevcut bolumleri listeleme.
// Her bolum kendi izole verisine (personel, gunluk takip, vb.) sahiptir;
// giris ekranindaki bolum secimi buradaki listeden beslenir.

async function renderBolumYonetimi() {
  const container = document.getElementById('bolumYonetimiListe');
  if (!container) return;
  container.innerHTML = '<p style="color:#6b7280;font-size:13px;">Yükleniyor…</p>';
  try {
    const res = await fetch('/api/bolumler');
    const bolumler = await res.json();
    if (bolumler.length === 0) {
      container.innerHTML = '<p style="color:#6b7280;font-size:13px;">Henüz bölüm yok.</p>';
      return;
    }
    container.innerHTML = `
      <table class="actions-table">
        <thead><tr><th>Bölüm Adı</th></tr></thead>
        <tbody>
          ${bolumler.map(b => `<tr><td>${escapeHtml(b.ad)}${b.id === (currentUser && currentUser.bolum && currentUser.bolum.id) ? ' <span class="badge" style="background:#dbeafe;color:#1e40af;">Şu an buradasınız</span>' : ''}</td></tr>`).join('')}
        </tbody>
      </table>
    `;
  } catch (err) {
    container.innerHTML = '<p style="color:#b91c1c;font-size:13px;">Bölümler yüklenemedi.</p>';
  }
}

function initBolumOlusturForm() {
  const form = document.getElementById('bolumOlusturForm');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ad = document.getElementById('yeniBolumAdi').value.trim();
    const yoneticiKullaniciAdi = document.getElementById('yeniBolumYoneticiKullaniciAdi').value.trim();
    const yoneticiSifre = document.getElementById('yeniBolumYoneticiSifre').value;
    const hataBox = document.getElementById('bolumOlusturHata');
    const btn = document.getElementById('bolumOlusturBtn');
    hataBox.style.display = 'none';
    btn.disabled = true;
    btn.textContent = 'Oluşturuluyor…';
    try {
      const res = await fetch('/api/bolumler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ad, yoneticiKullaniciAdi, yoneticiSifre })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bölüm oluşturulamadı.');
      form.reset();
      showToast(`"${ad}" bölümü oluşturuldu.`);
      renderBolumYonetimi();
    } catch (err) {
      hataBox.textContent = '⚠ ' + err.message;
      hataBox.style.display = 'block';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Bölüm Oluştur';
    }
  });
}



function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

// Her kategori artik ayni sayfada gosterildigi icin veriler kategoriye gore ayri tutulur
async function loadOneCategory(category) {
  const yearMonth = `${state.year}-${String(state.month).padStart(2, '0')}`;
  const res = await fetch(`/api/data/${category}/${yearMonth}`);
  const data = await res.json();
  state.categoryData[category] = data;
  return data;
}

async function loadAllCategoriesAndRender() {
  const categories = ['guvenlik', 'kalite', 'teslimat', 'verimlilik', 'kalibrasyon'];
  await Promise.all([...categories.map(c => loadOneCategory(c)), loadEkipmanlar()]);
  renderGunlukTakip();
}

async function saveDay(category, day, patch) {
  const yearMonth = `${state.year}-${String(state.month).padStart(2, '0')}`;
  const res = await fetch(`/api/data/${category}/${yearMonth}/${day}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch)
  });
  if (!res.ok) {
    // fetch HTTP hata kodlarinda (400/500) exception FIRLATMAZ; bunu biz
    // firlatiyoruz ki cagiran kod (Kaydet butonu) hatayi fark edebilsin.
    // Onemli: basarisiz bir kayitta yerel state'i (state.categoryData) HIC
    // degistirmiyoruz — aksi halde ornegin kilitli bir gune yapilan
    // basarisiz bir kaydetme denemesi, sayfa yenilenene kadar sanki
    // kaydedilmis gibi gorunurdu.
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Sunucu kaydetmeyi reddetti (HTTP ${res.status}).`);
  }
  // Yerel taslagi (patch) degil, sunucunun donduryu GERCEK kaydi kullaniyoruz:
  // sunucu ASD/Sapma ogelerine "kayitId" gibi kendi ekledigi alanlari
  // dondurur; taslagi kullansaydik bu isaretler kaybolur ve ayni gun tekrar
  // kaydedildiginde ayni ASD/Sapma numarasi icin ikinci kez otomatik aksiyon
  // acilirdi.
  const kaydedilen = await res.json().catch(() => null);
  state.categoryData[category][day] = kaydedilen || { ...(state.categoryData[category][day] || {}), ...patch };
  console.log(`[saveDay] ${category} gun ${day} kaydedildi:`, state.categoryData[category][day]);
}

async function clearDay(category, day) {
  delete state.categoryData[category][day];
  const yearMonth = `${state.year}-${String(state.month).padStart(2, '0')}`;
  const res = await fetch(`/api/data/${category}/${yearMonth}/${day}`, { method: 'DELETE' });
  if (!res.ok) {
    throw new Error(`Sunucu silmeyi reddetti (HTTP ${res.status})`);
  }
}

function renderOneCategoryGrid(category, container) {
  const totalDays = daysInMonth(state.year, state.month);
  // Kullanicinin talebi uzerine tum kategoriler (Guvenlik, Kalite, Teslimat,
  // Verimlilik, Kalibrasyon) artik harf seklinde degil, Kalibrasyon
  // tablosuyla ayni sade takvim (7 sutunluk) duzeninde gosteriliyor.
  const layout = buildCalendarLayout(totalDays);
  renderDayGrid(category, container, layout, totalDays);
}

// ---------- Gunluk Takip sayfasi: 5 kategori + Katilim Listesi tek sayfada ----------

function renderGunlukTakip() {
  const categories = ['guvenlik', 'kalite', 'teslimat', 'verimlilik', 'kalibrasyon'];
  categories.forEach(c => {
    renderOneCategoryGrid(c, document.getElementById('subgrid-' + c));
  });
  applyGunlukSiralama();
  renderKatilimSection();
}

async function renderKatilimSection() {
  const container = document.getElementById('katilimSection');
  const totalDays = daysInMonth(state.year, state.month);
  if (state.katilimGun > totalDays) state.katilimGun = totalDays;

  let dayOptionsHtml = '';
  for (let d = 1; d <= totalDays; d++) {
    dayOptionsHtml += `<option value="${d}" ${d === state.katilimGun ? 'selected' : ''}>${String(d).padStart(2, '0')} ${MONTHS_TR[state.month - 1]}</option>`;
  }

  container.innerHTML = `
    <div class="category-hedef" style="margin-top:0;">Seçilen güne ait WCT toplantısına katılım durumu. Her gün ayrı ayrı kaydedilir.</div>
    <div class="katilim-toolbar">
      <label>Gün: <select id="katilimGunSelect">${dayOptionsHtml}</select></label>
      <span class="modal-save-status" id="katilimSaveStatus"></span>
    </div>
    <div class="katilim-toolbar katilim-rapor-toolbar">
      <strong style="font-size:13px;color:var(--navy);">📄 Katılım Raporu:</strong>
      <label>Kapsam:
        <select id="katilimRaporKapsam">
          <option value="gun">Günlük Liste (seçili gün)</option>
          <option value="ay">Aylık Rapor (${MONTHS_TR[state.month - 1]} ${state.year})</option>
        </select>
      </label>
      <label>Bölüm / Görev Yeri:
        <select id="katilimRaporBolum">
          <option value="">Tümü</option>
          ${[...new Set((state.personelList || []).map(p => p.departman || 'Belirtilmemiş'))].sort((x, y) => x.localeCompare(y, 'tr')).map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('')}
        </select>
      </label>
      <button type="button" class="btn-small" id="katilimRaporExcelBtn">⬇ Excel İndir</button>
      <button type="button" class="btn-small" id="katilimRaporPdfBtn">🖨 PDF / Yazdır</button>
    </div>
    <div id="katilimTableWrap"><p style="color:#6b7280;">Yükleniyor…</p></div>
    <button type="button" class="btn-primary" id="katilimKaydetBtn" style="margin-top:14px;">Katılımı Kaydet</button>
  `;

  document.getElementById('katilimGunSelect').addEventListener('change', async (e) => {
    state.katilimGun = Number(e.target.value);
    await loadAndRenderKatilimTable();
  });

  document.getElementById('katilimKaydetBtn').addEventListener('click', saveKatilim);
  document.getElementById('katilimRaporExcelBtn').addEventListener('click', () => katilimRaporuCikar('excel'));
  document.getElementById('katilimRaporPdfBtn').addEventListener('click', () => katilimRaporuCikar('pdf'));

  await loadAndRenderKatilimTable();
}

// ================== KATILIM RAPORU (Excel / PDF) ==================
// "Gunluk Liste": secili gunun katilim listesi. "Aylik Rapor": her personel icin
// aylik ozet + gun-gun katilim cizelgesi. Izin/rapor suresi icindeki (kilitli)
// gunler de ekrandaki mantikla ayni sekilde "izinli" sayilir.

// Bir personelin belirli gundeki etkin katilim durumu (kayit yoksa null)
function katilimEtkinGunDurumu(personId, monthData, gun) {
  const kilit = computeKatilimKilit(personId, monthData, gun);
  if (kilit) {
    return {
      durum: 'izinli',
      extra: { izinGun: kilit.izinGun, raporGun: kilit.raporGun, izinTuru: kilit.izinTuru, aciklama: kilit.aciklama },
      devam: true,
      anchorDay: kilit.anchorDay
    };
  }
  const entry = (monthData[gun] || {})[personId];
  const durum = getKatilimDurum(entry);
  if (!durum) return null;
  return { durum, extra: getKatilimExtra(entry), devam: false, anchorDay: gun };
}

function katilimDurumKodu(d) {
  if (!d) return '';
  if (d.durum === 'katildi') return 'K';
  if (d.durum === 'katilmadi') return 'Y';
  if (d.durum === 'izinli') {
    const iz = d.extra.izinGun > 0, rp = d.extra.raporGun > 0;
    if (iz && rp) return 'İ/R';
    if (rp) return 'R';
    return 'İ';
  }
  return '';
}

function katilimDurumMetni(d) {
  if (!d) return 'Kayıt yok';
  if (d.durum === 'katildi') return 'Katıldı';
  if (d.durum === 'katilmadi') return 'Katılmadı';
  const kod = katilimDurumKodu(d);
  return kod === 'R' ? 'Raporlu' : (kod === 'İ/R' ? 'İzinli + Raporlu' : 'İzinli');
}

const KATILIM_KOD_RENK = { 'K': '#d1fae5', 'Y': '#fee2e2', 'İ': '#fef3c7', 'R': '#fde68a', 'İ/R': '#fde68a' };

async function katilimRaporuVerisiOlustur() {
  const kapsam = document.getElementById('katilimRaporKapsam').value;
  const bolum = document.getElementById('katilimRaporBolum').value;
  const yearMonth = `${state.year}-${String(state.month).padStart(2, '0')}`;
  const res = await fetch(`/api/katilim/${yearMonth}`);
  if (!res.ok) throw new Error('Katılım verisi alınamadı.');
  const monthData = await res.json();
  const personel = (state.personelList || []).filter(p => !bolum || (p.departman || 'Belirtilmemiş') === bolum);
  const toplamGun = daysInMonth(state.year, state.month);
  const ayAdi = `${MONTHS_TR[state.month - 1]} ${state.year}`;
  const bolumNotu = bolum ? ` — ${bolum}` : '';
  const tablolar = [];
  let baslik, dosyaAdi;

  if (kapsam === 'gun') {
    const gun = state.katilimGun;
    const gunMetni = `${String(gun).padStart(2, '0')} ${ayAdi}`;
    baslik = `WCT Katılım Listesi — ${gunMetni}${bolumNotu}`;
    dosyaAdi = `katilim-listesi-${yearMonth}-${String(gun).padStart(2, '0')}`;
    const sayac = { katildi: 0, katilmadi: 0, izinli: 0, yok: 0 };
    const satirlar = personel.map(p => {
      const d = katilimEtkinGunDurumu(p.id, monthData, gun);
      sayac[d ? d.durum : 'yok']++;
      const ek = d ? d.extra : null;
      const izinTuru = d && d.durum === 'izinli' ? (KATILIM_IZIN_TURU_ETIKET[ek.izinTuru] || 'Tam Gün') : '';
      const aciklama = d && d.durum === 'izinli'
        ? [ek.aciklama, d.devam ? `${String(d.anchorDay).padStart(2, '0')}. günden devam eden izin/rapor` : ''].filter(Boolean).join(' — ')
        : '';
      return [p.ad, p.departman || 'Belirtilmemiş', katilimDurumMetni(d), izinTuru,
              d && d.durum === 'izinli' ? ek.izinGun : '', d && d.durum === 'izinli' ? ek.raporGun : '', aciklama,
              katilimDurumKodu(d)];
    });
    tablolar.push({
      baslik: 'Katılım Listesi',
      kolonlar: ['Personel', 'Bölüm / Görev Yeri', 'Durum', 'İzin Türü', 'İzin (gün)', 'Rapor (gün)', 'Açıklama'],
      satirlar: satirlar.map(s => s.slice(0, 7)),
      renkKolonu: 2,
      renkler: satirlar.map(s => KATILIM_KOD_RENK[s[7]] || ''),
      toplam: null
    });
    return { baslik, dosyaAdi, tablolar, altNot: `Özet: ${sayac.katildi} katıldı · ${sayac.katilmadi} katılmadı · ${sayac.izinli} izinli/raporlu · ${sayac.yok} kayıt yok (toplam ${personel.length} personel).` };
  }

  baslik = `WCT Katılım Aylık Raporu — ${ayAdi}${bolumNotu}`;
  dosyaAdi = `katilim-raporu-${yearMonth}`;
  const ozetSatirlari = [];
  const cizelge = [];
  const genel = { katildi: 0, katilmadi: 0, izinli: 0, izin: 0, rapor: 0, kayit: 0 };
  personel.forEach(p => {
    const s = { katildi: 0, katilmadi: 0, izinli: 0, izin: 0, rapor: 0 };
    const kodlar = [];
    for (let g = 1; g <= toplamGun; g++) {
      const d = katilimEtkinGunDurumu(p.id, monthData, g);
      kodlar.push(katilimDurumKodu(d));
      if (!d) continue;
      if (d.durum === 'katildi') s.katildi++;
      else if (d.durum === 'katilmadi') s.katilmadi++;
      else if (d.durum === 'izinli') {
        s.izinli++;
        if (!d.devam) { s.izin += d.extra.izinGun; s.rapor += d.extra.raporGun; } // Ozet sayfasiyla ayni toplama yontemi
      }
    }
    const kayit = s.katildi + s.katilmadi + s.izinli;
    const oran = (s.katildi + s.katilmadi) > 0 ? Math.round((s.katildi / (s.katildi + s.katilmadi)) * 100) : null;
    ozetSatirlari.push([p.ad, p.departman || 'Belirtilmemiş', s.katildi, s.katilmadi, s.izinli, s.izin, s.rapor, kayit, oran === null ? '-' : '%' + oran]);
    cizelge.push({ ad: p.ad, kodlar });
    genel.katildi += s.katildi; genel.katilmadi += s.katilmadi; genel.izinli += s.izinli;
    genel.izin += s.izin; genel.rapor += s.rapor; genel.kayit += kayit;
  });
  const genelOran = (genel.katildi + genel.katilmadi) > 0 ? '%' + Math.round((genel.katildi / (genel.katildi + genel.katilmadi)) * 100) : '-';
  tablolar.push({
    baslik: 'Personel Bazlı Aylık Özet',
    kolonlar: ['Personel', 'Bölüm / Görev Yeri', 'Katıldı (gün)', 'Katılmadı (gün)', 'İzinli/Raporlu (gün)', 'İzin (gün)', 'Rapor (gün)', 'Kayıt Girilen Gün', 'Katılım Oranı'],
    satirlar: ozetSatirlari,
    toplam: ['TOPLAM', '', genel.katildi, genel.katilmadi, genel.izinli, genel.izin, genel.rapor, genel.kayit, genelOran]
  });
  const gunKolonlari = Array.from({ length: toplamGun }, (_, i) => String(i + 1));
  tablolar.push({
    baslik: 'Gün Gün Katılım Çizelgesi',
    kolonlar: ['Personel', ...gunKolonlari],
    satirlar: cizelge.map(c => [c.ad, ...c.kodlar]),
    hucreRenkleri: true,
    dar: true,
    toplam: null
  });
  // Detay: izin/rapor kayitlari (gun, sure, tur, aciklama) ve katilmadigi gunler
  const izinDetay = [];
  const katilmadiDetay = [];
  personel.forEach(p => {
    const katilmadiGunler = [];
    for (let g = 1; g <= toplamGun; g++) {
      const entry = (monthData[g] || {})[p.id];
      const durum = getKatilimDurum(entry);
      if (durum === 'katilmadi') katilmadiGunler.push(String(g).padStart(2, '0'));
      if (durum === 'izinli') {
        const ex = getKatilimExtra(entry);
        const toplam = ex.izinGun + ex.raporGun;
        const tarih = `${yearMonth}-${String(g).padStart(2, '0')}`;
        const donemMetni = (ex.izinTuru === 'tam_gun' && toplam > 1)
          ? `${formatDateSimpleTR(tarih)} → ${formatDateSimpleTR(isoGunEkle(tarih, toplam - 1))}` : formatDateSimpleTR(tarih);
        izinDetay.push([p.ad, p.departman || 'Belirtilmemiş', formatDateSimpleTR(tarih), donemMetni, ex.izinGun, ex.raporGun,
                        KATILIM_IZIN_TURU_ETIKET[ex.izinTuru] || 'Tam Gün', ex.aciklama]);
      }
    }
    if (katilmadiGunler.length) katilmadiDetay.push([p.ad, p.departman || 'Belirtilmemiş', katilmadiGunler.length, katilmadiGunler.map(g => `${g} ${MONTHS_TR[state.month - 1]}`).join(', ')]);
  });
  tablolar.push({
    baslik: 'İzin / Rapor Detayı (kayıt günü, kapsadığı dönem, tür ve açıklama)',
    kolonlar: ['Personel', 'Bölüm / Görev Yeri', 'Kayıt Günü', 'Kapsadığı Dönem', 'İzin (gün)', 'Rapor (gün)', 'İzin Türü', 'Açıklama'],
    satirlar: izinDetay,
    toplam: izinDetay.length ? ['TOPLAM', '', '', '', izinDetay.reduce((s, r) => s + r[4], 0), izinDetay.reduce((s, r) => s + r[5], 0), '', ''] : null
  });
  tablolar.push({
    baslik: 'Katılmadığı Günler',
    kolonlar: ['Personel', 'Bölüm / Görev Yeri', 'Katılmadığı Gün Sayısı', 'Günler'],
    satirlar: katilmadiDetay,
    toplam: null
  });
  return {
    baslik, dosyaAdi, tablolar,
    altNot: 'Çizelge: K = Katıldı · Y = Katılmadı · İ = İzinli · R = Raporlu · İ/R = İzinli + Raporlu · boş = kayıt girilmemiş. Katılım oranı = Katıldı / (Katıldı + Katılmadı); izinli günler orana dahil değildir. İzin/Rapor (gün) toplamları Özet sayfasıyla aynı yöntemle (girilen gün sayısı) hesaplanır.'
  };
}

function katilimRaporTabloHtml(t) {
  const hucre = (deger, i, satirIdx, satir) => {
    let stil = '';
    if (t.hucreRenkleri && i > 0) stil = KATILIM_KOD_RENK[deger] ? ` style="background:${KATILIM_KOD_RENK[deger]};text-align:center;"` : ' style="text-align:center;"';
    if (t.renkKolonu === i && t.renkler && t.renkler[satirIdx]) stil = ` style="background:${t.renkler[satirIdx]};"`;
    return `<td${stil}>${escapeHtml(String(deger))}</td>`;
  };
  return `
    <h2 style="font-size:14px;margin:18px 0 6px 0;">${escapeHtml(t.baslik)}</h2>
    <table class="${t.dar ? 'dar' : ''}" border="1" cellspacing="0" cellpadding="4">
      <thead><tr>${t.kolonlar.map(k => `<th>${escapeHtml(k)}</th>`).join('')}</tr></thead>
      <tbody>
        ${t.satirlar.length === 0 ? `<tr><td colspan="${t.kolonlar.length}">Kayıt yok</td></tr>` : t.satirlar.map((s, si) => `<tr>${s.map((d, i) => hucre(d, i, si, s)).join('')}</tr>`).join('')}
        ${t.toplam && t.satirlar.length ? `<tr>${t.toplam.map(d => `<td><b>${escapeHtml(String(d))}</b></td>`).join('')}</tr>` : ''}
      </tbody>
    </table>`;
}

async function katilimRaporuCikar(format) {
  const excelBtn = document.getElementById('katilimRaporExcelBtn');
  const pdfBtn = document.getElementById('katilimRaporPdfBtn');
  let rapor;
  [excelBtn, pdfBtn].forEach(b => { if (b) b.disabled = true; });
  try {
    rapor = await katilimRaporuVerisiOlustur();
  } catch (err) {
    alert('⚠ ' + err.message);
    return;
  } finally {
    [excelBtn, pdfBtn].forEach(b => { if (b) b.disabled = false; });
  }
  const govde = rapor.tablolar.map(katilimRaporTabloHtml).join('');
  const olusturma = new Date().toLocaleString('tr-TR');

  if (format === 'excel') {
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="UTF-8"></head>
      <body>
        ${raporExcelFirmaHtml()}<h1 style="font-size:16px;">${escapeHtml(rapor.baslik)}</h1>
        <p>Oluşturulma: ${olusturma}</p>
        ${govde}
        <p>${escapeHtml(rapor.altNot)}</p>
      </body></html>`;
    const blob = new Blob(['\ufeff' + html], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${rapor.dosyaAdi}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return;
  }

  const win = window.open('', '_blank');
  if (!win) { alert('PDF için yeni pencere açılamadı. Tarayıcınızın açılır pencere engelleyicisini kontrol edin.'); return; }
  win.document.write(`<html>
    <head>
      <meta charset="UTF-8">
      <title>${escapeHtml(rapor.baslik)}</title>
      <style>
        @page { size: A4 landscape; margin: 10mm; }
        body { font-family: Arial, sans-serif; color: #1b2a4a; }
        h1 { font-size: 18px; margin: 0 0 4px 0; }
        p { font-size: 12px; color: #6b7280; margin: 0 0 8px 0; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #d1d5db; padding: 5px 7px; font-size: 12px; text-align: left; }
        th { background: #f3f4f6; }
        table.dar th, table.dar td { padding: 3px 2px; font-size: 9.5px; }
        table.dar th:first-child, table.dar td:first-child { white-space: nowrap; padding: 3px 6px; }
        tr { page-break-inside: avoid; }
      </style>
    </head>
    <body>
      ${raporLogoHtml()}<h1>${escapeHtml(rapor.baslik)}</h1>
      <p>Oluşturulma: ${olusturma}</p>
      ${govde}
      <p style="margin-top:12px;">${escapeHtml(rapor.altNot)}</p>
    </body>
    </html>`);
  win.document.close();
  win.focus();
  raporYazdirResimleriBekle(win);
}

// Katilim verisi eski surumde duz string ('katildi'/'katilmadi'/'izinli') idi.
// Yeni surumde 'izinli' secildiginde ek bilgi (izinGun, raporGun, izinTuru,
// aciklama) tutulabilmesi icin deger bir obje de olabiliyor:
// { durum: 'izinli', izinGun, raporGun, izinTuru, aciklama }
function getKatilimDurum(entry) {
  if (!entry) return '';
  return typeof entry === 'object' ? (entry.durum || '') : entry;
}
const KATILIM_IZIN_TURU_ETIKET = {
  tam_gun: 'Tam Gün',
  ogleden_once: 'Öğleden Önce',
  ogleden_sonra: 'Öğleden Sonra'
};
function getKatilimExtra(entry) {
  if (entry && typeof entry === 'object') {
    return {
      izinGun: Number(entry.izinGun) || 0,
      raporGun: Number(entry.raporGun) || 0,
      // Eski kayitlarda izinTuru alani yoktu; hepsi tam gun kabul edilir.
      izinTuru: entry.izinTuru || 'tam_gun',
      aciklama: entry.aciklama || ''
    };
  }
  return { izinGun: 0, raporGun: 0, izinTuru: 'tam_gun', aciklama: '' };
}

// Katilim "ipucu" metnini (izin turu / gun sayisi / aciklama) tek yerden
// uretir; hem ilk tablo cizimi hem de anlik hint guncellemesi bunu kullanir.
function formatKatilimExtraHint(extra) {
  if (!extra) return '';
  const parcalar = [];
  if (extra.izinTuru && extra.izinTuru !== 'tam_gun') {
    parcalar.push(KATILIM_IZIN_TURU_ETIKET[extra.izinTuru] || '');
  }
  if (extra.izinGun) parcalar.push(extra.izinGun + ' gün izin');
  if (extra.raporGun) parcalar.push(extra.raporGun + ' gün rapor');
  let metin = parcalar.filter(Boolean).join(' · ');
  if (extra.aciklama) {
    metin = metin ? `${metin} — ${extra.aciklama}` : extra.aciklama;
  }
  return metin;
}

// Bir personelin, secili gunden ONCEKI bir gunde girilmis izin/rapor kaydinin
// suresi icinde olup olmadigini hesaplar. Varsa o gun icin satir kilitlenir.
// NOT: sadece "Tam Gün" turundeki izinler sonraki gunleri kilitler; yarim
// gunluk (ogleden once/sonra) izinler tek gunluktur, ileri gune tasinmaz.
function computeKatilimKilit(personId, monthData, currentDay) {
  let bulunan = null;
  for (let d = 1; d < currentDay; d++) {
    const dayEntry = monthData[d];
    if (!dayEntry || !dayEntry[personId]) continue;
    if (getKatilimDurum(dayEntry[personId]) !== 'izinli') continue;
    const extra = getKatilimExtra(dayEntry[personId]);
    if (extra.izinTuru && extra.izinTuru !== 'tam_gun') continue;
    const toplamGun = (extra.izinGun || 0) + (extra.raporGun || 0);
    if (toplamGun <= 0) continue;
    const bitisGunu = d + toplamGun - 1;
    if (currentDay <= bitisGunu) {
      // en yakin (en son) kapsayan kaydi esas al
      bulunan = {
        anchorDay: d,
        izinGun: extra.izinGun,
        raporGun: extra.raporGun,
        izinTuru: extra.izinTuru,
        aciklama: extra.aciklama,
        toplamGun,
        bitisGunu
      };
    }
  }
  return bulunan;
}

async function loadAndRenderKatilimTable() {
  const yearMonth = `${state.year}-${String(state.month).padStart(2, '0')}`;
  const [dayRes, monthRes] = await Promise.all([
    fetch(`/api/katilim/${yearMonth}/${state.katilimGun}`),
    fetch(`/api/katilim/${yearMonth}`)
  ]);
  const data = await dayRes.json(); // { personelId: 'katildi'|'katilmadi'|{durum:'izinli',izinGun,raporGun}, _reviewed?: true }
  const monthData = await monthRes.json(); // { "1": {...}, "2": {...}, ... }
  state.katilimData = data;
  state.katilimMonthData = monthData;
  // Bu gun daha once kaydedilip kilitlendiyse (G-K-T-V-K ile ayni kural),
  // admin disindaki herkes icin tum tablo salt-okunur olur.
  const gunKilitli = data._reviewed === true && !isAdmin();
  state.katilimGunKilitli = gunKilitli;
  // her personelin o gune ait izin/rapor ek bilgisini ayri tutuyoruz (popup'ta duzenlenir)
  state.katilimExtraData = {};
  Object.keys(data).forEach(pid => {
    if (pid === '_reviewed') return;
    state.katilimExtraData[pid] = getKatilimExtra(data[pid]);
  });

  const kaydetBtn = document.getElementById('katilimKaydetBtn');
  if (kaydetBtn) kaydetBtn.style.display = gunKilitli ? 'none' : '';
  let kilitBanner = document.getElementById('katilimKilitBanner');
  if (gunKilitli) {
    if (!kilitBanner) {
      kilitBanner = document.createElement('div');
      kilitBanner.id = 'katilimKilitBanner';
      kilitBanner.className = 'modal-locked-banner';
      kilitBanner.style.marginTop = '10px';
      kilitBanner.textContent = '🔒 Bu güne ait katılım zaten kaydedilmiş ve kilitlenmiş. Değiştirmek için admin yetkisi gerekir.';
      document.getElementById('katilimTableWrap').insertAdjacentElement('beforebegin', kilitBanner);
    }
  } else if (kilitBanner) {
    kilitBanner.remove();
  }

  const wrap = document.getElementById('katilimTableWrap');
  if (state.personelList.length === 0) {
    wrap.innerHTML = `<p style="color:#6b7280;">Henüz personel eklenmemiş. "Personel" sekmesinden ekleyin.</p>`;
    return;
  }

  wrap.innerHTML = `
    <table class="actions-table katilim-table">
      <thead><tr><th>Personel</th><th>Katıldı</th><th>Katılmadı</th><th>İzinli / Raporlu</th></tr></thead>
      <tbody>
        ${state.personelList.map(p => {
          const kilit = computeKatilimKilit(p.id, monthData, state.katilimGun);
          const durum = kilit ? 'izinli' : getKatilimDurum(data[p.id]);
          const extra = kilit
            ? { izinGun: kilit.izinGun, raporGun: kilit.raporGun, izinTuru: kilit.izinTuru, aciklama: kilit.aciklama }
            : getKatilimExtra(data[p.id]);
          const extraHint = durum === 'izinli' ? formatKatilimExtraHint(extra) : '';
          const kilitliMi = !!kilit;
          const disabledAttr = (kilitliMi || gunKilitli) ? 'disabled' : '';

          let ipucuHtml = '';
          if (kilitliMi) {
            const kalanGun = kilit.bitisGunu - state.katilimGun + 1;
            ipucuHtml = `<div class="katilim-extra-hint katilim-locked-hint">🔒 ${escapeHtml(extraHint)} — ${String(kilit.anchorDay).padStart(2, '0')}. günden itibaren kilitli (${kalanGun} gün daha)
              ${gunKilitli ? '' : `<button type="button" class="katilim-edit-link" data-duzenle-personel="${p.id}" data-duzenle-anchor="${kilit.anchorDay}">Düzenle</button>`}
              ${isAdmin() ? `<button type="button" class="katilim-edit-link katilim-delete-link" data-sil-personel="${p.id}" data-sil-anchor="${kilit.anchorDay}">Sil</button>` : ''}
            </div>`;
          } else if (extraHint) {
            ipucuHtml = `<div class="katilim-extra-hint">${escapeHtml(extraHint)}${gunKilitli && isAdmin() ? ` <button type="button" class="katilim-edit-link katilim-delete-link" data-sil-personel="${p.id}" data-sil-anchor="${state.katilimGun}">Sil</button>` : ''}</div>`;
          }

          return `
          <tr class="${(kilitliMi || gunKilitli) ? 'katilim-row-locked' : ''}">
            <td>${personAvatarHtml(p, 26)}<span style="margin-left:8px;">${escapeHtml(p.ad)}</span></td>
            <td class="katilim-cell"><input type="radio" name="katilim_${p.id}" value="katildi" ${durum === 'katildi' ? 'checked' : ''} data-katilim-personel="${p.id}" class="katilim-radio katilim-green" ${disabledAttr}></td>
            <td class="katilim-cell"><input type="radio" name="katilim_${p.id}" value="katilmadi" ${durum === 'katilmadi' ? 'checked' : ''} data-katilim-personel="${p.id}" class="katilim-radio katilim-red" ${disabledAttr}></td>
            <td class="katilim-cell">
              <input type="radio" name="katilim_${p.id}" value="izinli" ${durum === 'izinli' ? 'checked' : ''} data-katilim-personel="${p.id}" class="katilim-radio katilim-yellow" ${disabledAttr}>
              ${ipucuHtml}
            </td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>
  `;

  // "Izinli/Raporlu" secildiginde kac gun izin / kac gun rapor oldugunu soran popup ac
  wrap.querySelectorAll('.katilim-radio.katilim-yellow:not(:disabled)').forEach(radio => {
    radio.addEventListener('click', () => {
      const personelId = radio.dataset.katilimPersonel;
      openIzinRaporPopup(personelId);
    });
  });

  // Kilitli satirlardaki "Duzenle" butonu: kaydin girildigi gune (anchor) atlar ve popup'i acar
  wrap.querySelectorAll('[data-duzenle-personel]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const personelId = btn.dataset.duzenlePersonel;
      const anchorDay = Number(btn.dataset.duzenleAnchor);
      state.katilimGun = anchorDay;
      const gunSelect = document.getElementById('katilimGunSelect');
      if (gunSelect) gunSelect.value = String(anchorDay);
      await loadAndRenderKatilimTable();
      openIzinRaporPopup(personelId);
    });
  });

  // Kilitli satirlardaki "Sil" butonu: kaydin girildigi gundeki (anchor) izni
  // dogrudan siler; sadece admin gorur (CSS/backend ile de korunur).
  wrap.querySelectorAll('[data-sil-personel]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const personelId = btn.dataset.silPersonel;
      const anchorDay = Number(btn.dataset.silAnchor);
      await deleteKatilimKaydi(personelId, anchorDay);
    });
  });
}

// Bir personelin, belirtilen gundeki katilim/izin kaydini kalici olarak siler
// (sadece admin cagirabilir; buton zaten sadece admin'e gosteriliyor, ayrica
// sunucu tarafinda da requireRole('admin') ile korunuyor).
async function deleteKatilimKaydi(personelId, gun) {
  const p = state.personelList.find(x => x.id === personelId);
  const adSoyad = p ? p.ad : 'bu personel';
  if (!confirm(`${adSoyad} için ${String(gun).padStart(2, '0')}. güne girilmiş izin kaydını silmek istediğinize emin misiniz?`)) return;
  const yearMonth = `${state.year}-${String(state.month).padStart(2, '0')}`;
  try {
    const res = await fetch(`/api/katilim/${yearMonth}/${gun}/${personelId}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Kayıt silinemedi.');
    }
    showToast('İzin kaydı silindi.');
    await loadAndRenderKatilimTable();
  } catch (err) {
    alert('⚠ ' + err.message);
  }
}

function openIzinRaporPopup(personelId) {
  const mevcut = state.katilimExtraData[personelId] || { izinGun: 0, raporGun: 0, izinTuru: 'tam_gun', aciklama: '' };
  const p = state.personelList.find(x => x.id === personelId);
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal-box" style="max-width:400px;">
      <div class="modal-header">
        <h3>İzinli / Raporlu — ${p ? escapeHtml(p.ad) : ''}</h3>
        <button class="modal-close" type="button">✕</button>
      </div>
      <div class="modal-body">
        <label class="modal-field">
          <span>İzin Türü</span>
          <select id="izinTuruSelect">
            <option value="tam_gun" ${mevcut.izinTuru === 'tam_gun' ? 'selected' : ''}>Tam Gün</option>
            <option value="ogleden_once" ${mevcut.izinTuru === 'ogleden_once' ? 'selected' : ''}>Öğleden Önce</option>
            <option value="ogleden_sonra" ${mevcut.izinTuru === 'ogleden_sonra' ? 'selected' : ''}>Öğleden Sonra</option>
          </select>
        </label>
        <div id="izinGunRaporGunAlanlari">
          <label class="modal-field">
            <span>Kaç gün izinli</span>
            <input type="number" min="0" id="izinGunInput" value="${mevcut.izinGun || 0}">
          </label>
          <label class="modal-field">
            <span>Kaç gün raporlu</span>
            <input type="number" min="0" id="raporGunInput" value="${mevcut.raporGun || 0}">
          </label>
        </div>
        <label class="modal-field">
          <span>Açıklama (opsiyonel)</span>
          <input type="text" id="izinAciklamaInput" value="${escapeHtml(mevcut.aciklama || '')}" placeholder="Örn. Doktor randevusu">
        </label>
      </div>
      <div class="modal-footer">
        ${isAdmin() && getKatilimDurum(state.katilimData[personelId]) === 'izinli'
          ? `<button type="button" class="btn-secondary katilim-delete-link" id="izinRaporSilBtn">Sil</button>`
          : '<span></span>'}
        <button type="button" class="btn-primary" id="izinRaporSaveBtn">Tamam</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const close = () => overlay.remove();
  overlay.querySelector('.modal-close').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

  const silBtn = overlay.querySelector('#izinRaporSilBtn');
  if (silBtn) {
    silBtn.addEventListener('click', async () => {
      close();
      await deleteKatilimKaydi(personelId, state.katilimGun);
    });
  }

  // Yarim gunluk (ogleden once/sonra) izin, ileri gunleri kilitlemez; bu
  // yuzden gun sayisi alanlari sadece "Tam Gün" secildiginde gosterilir.
  const turuSelect = overlay.querySelector('#izinTuruSelect');
  const gunAlanlari = overlay.querySelector('#izinGunRaporGunAlanlari');
  const guncelleGunAlanGorunurlugu = () => {
    gunAlanlari.style.display = turuSelect.value === 'tam_gun' ? '' : 'none';
  };
  guncelleGunAlanGorunurlugu();
  turuSelect.addEventListener('change', guncelleGunAlanGorunurlugu);

  overlay.querySelector('#izinRaporSaveBtn').addEventListener('click', () => {
    const izinTuru = turuSelect.value;
    const tamGunMu = izinTuru === 'tam_gun';
    const izinGun = tamGunMu ? (Number(document.getElementById('izinGunInput').value) || 0) : 0;
    const raporGun = tamGunMu ? (Number(document.getElementById('raporGunInput').value) || 0) : 0;
    const aciklama = document.getElementById('izinAciklamaInput').value.trim();
    state.katilimExtraData[personelId] = { izinGun, raporGun, izinTuru, aciklama };
    close();
    // hint gorselini aninda guncellemek icin tabloyu yeniden ciz
    renderKatilimRadiosState();
  });
}

// Radyo secimlerini bozmadan sadece "izinli" satirindaki ipucu metnini yeniler
function renderKatilimRadiosState() {
  document.querySelectorAll('.katilim-radio.katilim-yellow').forEach(radio => {
    const personelId = radio.dataset.katilimPersonel;
    const extra = state.katilimExtraData[personelId] || { izinGun: 0, raporGun: 0, izinTuru: 'tam_gun', aciklama: '' };
    const cell = radio.closest('td');
    let hint = cell.querySelector('.katilim-extra-hint');
    if (!hint) {
      hint = document.createElement('div');
      hint.className = 'katilim-extra-hint';
      cell.appendChild(hint);
    }
    hint.textContent = radio.checked ? formatKatilimExtraHint(extra) : '';
  });
}

async function saveKatilim() {
  const yearMonth = `${state.year}-${String(state.month).padStart(2, '0')}`;
  const wrap = document.getElementById('katilimTableWrap');
  const payload = {};
  wrap.querySelectorAll('.katilim-radio:checked').forEach(input => {
    // Kilitli (disabled) satirlar icin bu gune ozel bir kayit YAZILMAZ; kilit,
    // sadece kaynak (anchor) gunun kaydindan turetilen sanal bir durumdur.
    if (input.disabled) return;
    const personelId = input.dataset.katilimPersonel;
    if (input.value === 'izinli') {
      const extra = state.katilimExtraData[personelId] || { izinGun: 0, raporGun: 0, izinTuru: 'tam_gun', aciklama: '' };
      payload[personelId] = {
        durum: 'izinli',
        izinGun: extra.izinGun,
        raporGun: extra.raporGun,
        izinTuru: extra.izinTuru || 'tam_gun',
        aciklama: extra.aciklama || ''
      };
    } else {
      payload[personelId] = input.value;
    }
  });
  const statusEl = document.getElementById('katilimSaveStatus');
  statusEl.textContent = 'Kaydediliyor…';
  statusEl.className = 'modal-save-status saving';
  try {
    const res = await fetch(`/api/katilim/${yearMonth}/${state.katilimGun}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || `Kaydedilemedi (HTTP ${res.status}).`);
    }
    state.katilimData = payload;
    statusEl.textContent = '✓ Kaydedildi';
    statusEl.className = 'modal-save-status saved';
    await loadAndRenderKatilimTable();
  } catch (err) {
    console.error(err);
    statusEl.textContent = '⚠ ' + err.message;
    statusEl.className = 'modal-save-status error';
    // Kilitlenmis bir gune yazma denemesi basarisiz oldugunda tabloyu
    // sunucudaki gercek durumla yeniden ciz (yaniltici gorunmesin).
    await loadAndRenderKatilimTable();
  }
}

const CATEGORY_COLORS = {
  guvenlik: '#2563eb',
  kalite: '#7c3aed',
  teslimat: '#0d9488',
  verimlilik: '#ea580c',
  kalibrasyon: '#475569'
};

function renderDayGrid(category, container, layout, totalDays) {
  const cfg = CONFIG[category];
  const CELL = 40; // px - sabit hucre boyutu, sutun sayisindan bagimsiz (gun adi icin biraz buyutuldu)
  const GAP = 5;   // px
  const accent = (state.ayarlar.categoryColors && state.ayarlar.categoryColors[category]) || CATEGORY_COLORS[category] || '#1b2a4a';
  const GUN_KISALTMA = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

  let html = `<div class="category-card" style="--accent:${accent};">`;
  html += `<h2 class="category-title"><span class="category-title-dot" style="background:${accent};"></span>${cfg.label}</h2>`;
  html += `<div class="category-hedef">${cfg.hedef}</div>`;

  html += `<div class="letter-grid-wrapper">`;
  html += `<div class="letter-grid" style="grid-template-columns:repeat(${layout.cols},${CELL}px);grid-template-rows:repeat(${layout.rows},${CELL}px);gap:${GAP}px;">`;

  const role = normalizeRolClient(currentUser ? currentUser.rol : 'kullanici');
  const canEdit = role === 'kontrolcu' || role === 'admin';

  layout.cells.forEach(cell => {
    const disabled = cell.day > totalDays;
    const dayData = state.categoryData[category][cell.day] || {};
    const status = disabled ? 'disabled' : cfg.status(dayData);
    const span = cell.span ? `grid-column:${cell.col + 1} / span ${cell.span};` : `grid-column:${cell.col + 1};`;
    const gunAdi = disabled ? '' : GUN_KISALTMA[new Date(state.year, state.month - 1, cell.day).getDay()];
    html += `<div class="day-cell status-${status} ${disabled ? 'day-cell-disabled' : ''}"
                  style="grid-row:${cell.row + 1};${span}"
                  data-day="${cell.day}"
                  ${disabled || !canEdit ? '' : `data-clickable="1"`}>
                ${gunAdi ? `<span class="day-weekday">${gunAdi}</span>` : ''}
                <span class="day-number">${cell.day}</span>
              </div>`;
  });

  html += `</div></div>`;

  html += `<div class="legend">
    <div class="legend-item"><div class="legend-dot status-green"></div>Hedefe uygun</div>
    <div class="legend-item"><div class="legend-dot status-red"></div>Sapma var</div>
    <div class="legend-item"><div class="legend-dot status-neutral"></div>Veri girilmedi / henüz kaydedilmedi</div>
  </div>`;
  if (category === 'kalibrasyon') html += kalibrasyonEkipmanTablosuHtml();

  html += `</div>`;

  container.innerHTML = html;

  const kalListe = container.querySelector('#kalEkipmanListe');
  if (kalListe) kalListe.addEventListener('toggle', () => { state.kalibrasyonListeAcik = kalListe.open; });

  container.querySelectorAll('[data-clickable="1"]').forEach(cell => {
    cell.addEventListener('click', () => {
      openDayModal(category, Number(cell.dataset.day));
    });
  });
}

// Kalibrasyonlar karti altinda: Ayarlar'dan tanimlanan tum ekipmanlar ve bu
// aydaki "yapılmadı" gun sayilari.
function kalibrasyonEkipmanTablosuHtml() {
  const tumEkipman = state.ekipmanlar || [];
  const liste = kalibrasyonTakipliEkipmanlar();
  const veri = state.categoryData.kalibrasyon || {};

  // Acilir/kapanir liste (acik/kapali durumu oturum boyunca hatirlanir)
  const sar = (icerik) => `<details class="ozet-details" id="kalEkipmanListe" style="margin-top:18px;" ${state.kalibrasyonListeAcik ? 'open' : ''}>
    <summary>Kalibrasyon Takibindeki Ekipmanlar <span class="ozet-count-badge">${liste.length}</span></summary>
    <div class="ozet-details-body">${icerik}</div>
  </details>`;

  if (tumEkipman.length > 0 && liste.length === 0) {
    return sar(`<div class="category-hedef" style="margin-top:0;">Kalibrasyonu takip edilecek ekipman seçilmedi. Admin, <strong>Ayarlar → Ekipman Ekle / Çıkar</strong> bölümünde ilgili ekipmanlarda "Kalibrasyonu takip et" seçeneğini işaretleyince burada listelenir.</div>`);
  }

  let html = '';

  if (liste.length === 0) {
    html += `<div class="category-hedef" style="margin-top:6px;">Henüz ekipman tanımlanmamış; şimdilik önceki sabit liste kullanılıyor. Admin, <strong>Ayarlar → Ekipman Ekle / Çıkar</strong> bölümünden ekipman ekledikçe kalibrasyon takibi bu ekipmanlar üzerinden yapılır ve burada listelenir.</div>`;
    return sar(html);
  }

  const gunSayisi = daysInMonth(state.year, state.month);
  const satirlar = liste.map(e => {
    let yapildi = 0;
    let yapilmadi = 0;
    for (let d = 1; d <= gunSayisi; d++) {
      const gun = veri[d];
      if (!gun || !gun.reviewed) continue;
      // Kaydedilmis ve "yapilmadi" isaretlenmemis gun = yapildi
      // (gun penceresinde varsayilan secenek "Yapildi"dir).
      if (gun['e_' + e.id] === 'yapilmadi') yapilmadi++;
      else yapildi++;
    }
    const yesil = yapildi > 0
      ? `<strong style="color:#1e7d2e;">${yapildi} gün</strong>`
      : `<span style="color:#9ca3af;">0</span>`;
    const kirmizi = yapilmadi > 0
      ? `<strong style="color:#b91c1c;">${yapilmadi} gün</strong>`
      : `<span style="color:#9ca3af;">0</span>`;
    return `<tr>
      <td>${escapeHtml(e.ad)}</td>
      <td>${escapeHtml(e.numara)}</td>
      <td>${escapeHtml(e.marka)}</td>
      <td>${yesil}</td>
      <td>${kirmizi}</td>
    </tr>`;
  }).join('');

  html += `<div style="overflow-x:auto;"><table class="actions-table">
    <thead><tr><th>Ekipman Adı</th><th>Ekipman No</th><th>Marka</th><th style="color:#1e7d2e;">${MONTHS_TR[state.month - 1]} — Yapıldı</th><th style="color:#b91c1c;">${MONTHS_TR[state.month - 1]} — Yapılmadı</th></tr></thead>
    <tbody>${satirlar}</tbody>
  </table></div>`;
  return sar(html);
}

// ---------- Gun duzenleme penceresi (modal) ----------

function openDayModal(category, day) {
  const existing = state.categoryData[category][day] || {};
  const cfg = getCfgForDay(category, existing);
  // modal icinde calisilan gecici kopya (Kaydet'e basana kadar sunucuya gitmez)
  const draft = JSON.parse(JSON.stringify(existing));
  cfg.fields.forEach(f => {
    if ((f.type === 'personList' || f.type === 'personHours' || f.type === 'ekipmanAriza') && !Array.isArray(draft[f.key])) {
      draft[f.key] = [];
    }
  });
  // Verimlilik: ekipman secilmeden girilmis ESKI "adet" degeri varsa kaybolmasin;
  // ayri bir alanda saklanir ve listedeki ekipman sayisina eklenir.
  if (category === 'verimlilik' && draft.arizaliEkipmanEski === undefined && !Array.isArray(existing.arizaliEkipmanList)) {
    draft.arizaliEkipmanEski = Number(existing.arizaliEkipman) || 0;
  }

  // Bu gun daha once kaydedilip "reviewed" isaretlendiyse, admin disindaki
  // herkes icin salt-okunur acilir (sunucu zaten ayni kurali zorunlu kilar;
  // burasi sadece bunu onceden, net bir sekilde arayuzde gostermek icindir).
  const isLocked = existing.reviewed === true && !isAdmin();

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';

  const canClear = !!state.categoryData[category][day] && !isLocked;

  overlay.innerHTML = `
    <div class="modal-box">
      <div class="modal-header">
        <h3>${cfg.label} — ${String(day).padStart(2, '0')} ${MONTHS_TR[state.month - 1]} ${state.year}</h3>
        <button class="modal-close" type="button">✕</button>
      </div>
      ${isLocked
        ? `<div class="modal-locked-banner">🔒 Bu gün zaten kaydedilmiş ve kilitlenmiş. Değiştirmek için admin yetkisi gerekir — aşağıdaki bilgileri sadece görüntüleyebilirsiniz.</div>`
        : `<div class="modal-instruction">⚠️ "+ Ekle" ile personel eklemek/çıkarmak henüz KAYDETMEZ. Tüm değişiklikleri yaptıktan sonra mutlaka en alttaki <strong>"Kaydet"</strong> butonuna basmalısınız, aksi halde hiçbir şey kaydedilmez.</div>`}
      <div class="modal-body" id="modalBody"></div>
      ${cfg.compute ? `<div class="modal-computed" id="modalComputed"></div>` : ''}
      ${isLocked ? '' : `<div class="modal-verify-box" id="modalVerifyBox"></div>`}
      <div class="modal-footer">
        ${canClear ? `<button type="button" class="btn-secondary" id="modalClearBtn">Bu Günü Temizle</button>` : `<span></span>`}
        ${isLocked ? '' : `<button type="button" class="btn-primary" id="modalSaveBtn">✓ Kaydet</button>`}
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  let hasUnsavedChanges = false;
  const modalBody = overlay.querySelector('#modalBody');

  function updateVerifyBox() {
    if (isLocked) return;
    const verifyEl = overlay.querySelector('#modalVerifyBox');
    if (!verifyEl) return;
    const parts = cfg.fields.map(f => {
      if (f.type === 'personList' || f.type === 'personHours') {
        return `${f.label}: <strong>${len(draft[f.key])}</strong>`;
      }
      if (f.type === 'ekipmanAriza') {
        return `${f.label}: <strong>${len(draft[f.key]) + (Number(draft.arizaliEkipmanEski) || 0)}</strong>`;
      }
      if (f.type === 'triState') {
        return `${f.label}: <strong>${draft[f.key] === 'yapildi' ? 'Yapıldı' : draft[f.key] === 'yapilmadi' ? 'Yapılmadı' : '-'}</strong>`;
      }
      return `${f.label}: <strong>${draft[f.key] ?? '-'}</strong>`;
    });
    const willBeRed = cfg.status({ ...draft, reviewed: true }) === 'red';
    verifyEl.innerHTML = `
      <div class="verify-title">Kaydet'e bastığınızda kaydedilecekler (kontrol edin):</div>
      <div class="verify-fields">${parts.join(' &nbsp;·&nbsp; ')}</div>
      <div class="verify-result">Sonuç durumu: <span class="status-pill ${willBeRed ? 'pill-red' : 'pill-green'}">${willBeRed ? 'KIRMIZI (sapma var)' : 'YEŞİL (uygun)'}</span></div>
    `;
  }

  function renderFields() {
    let html = '';
    cfg.fields.forEach(f => {
      if (f.type === 'number') {
        const val = draft[f.key] !== undefined && draft[f.key] !== null ? draft[f.key] : 0;
        html += `<label class="modal-field">
          <span>${f.label}</span>
          <input type="number" min="0" data-key="${f.key}" data-type="number" value="${val}" ${isLocked ? 'disabled' : ''}>
        </label>`;
      } else if (f.type === 'triState') {
        const val = draft[f.key] === 'yapilmadi' ? 'yapilmadi' : 'yapildi'; // varsayilan: Yapildi
        html += `<label class="modal-field">
          <span>${f.label}</span>
          <select data-key="${f.key}" data-type="triState" ${isLocked ? 'disabled' : ''}>
            <option value="yapildi" ${val === 'yapildi' ? 'selected' : ''}>Yapıldı</option>
            <option value="yapilmadi" ${val === 'yapilmadi' ? 'selected' : ''}>Yapılmadı</option>
          </select>
        </label>`;
      } else if (f.type === 'ekipmanAriza') {
        const list = draft[f.key] || [];
        const ekipmanlar = state.ekipmanlar || [];
        const eskiAdet = Number(draft.arizaliEkipmanEski) || 0;
        html += `<div class="modal-field-group">
          <div class="modal-field-group-label">${f.label}</div>
          ${eskiAdet > 0 ? `<label class="modal-field">
            <span>Eski kayıt: ekipman belirtilmeden girilmiş adet</span>
            <input type="number" min="0" data-key="arizaliEkipmanEski" data-type="number" value="${eskiAdet}" ${isLocked ? 'disabled' : ''}>
          </label>` : ''}
          <div class="person-chip-list" data-list-for="${f.key}">
            ${list.map(item => `
              <div class="person-chip">
                <span>${escapeHtml(ekipmanEtiketi(item))} — Arıza Kodu: <strong>${escapeHtml(item.arizaKodu || '')}</strong>${item.personelId ? ` <em class="chip-note">· Sorumlu: ${escapeHtml(getPersonName(item.personelId))}</em>` : ''}${item.not ? `<em class="chip-note"> · ${escapeHtml(item.not)}</em>` : ''}${item.kayitId ? ` <em class="chip-note">· arıza kaydı açıldı</em>` : ''}</span>
                ${isLocked ? '' : `<button type="button" class="chip-remove" data-remove-item="${f.key}:${item.id}">✕</button>`}
              </div>
            `).join('') || `<div class="person-chip-empty">Kayıt yok</div>`}
          </div>
          ${isLocked ? '' : (ekipmanlar.length === 0
            ? `<div class="field-warning" style="display:block;">Henüz ekipman tanımlanmamış. Admin, Ayarlar → Ekipman Ekle / Çıkar bölümünden ekipman ekledikten sonra arızalı/eksik ekipman girilebilir.</div>`
            : `
          <div class="person-add-row">
            <select data-ariza-ekipman="${f.key}">
              <option value="">— Ekipman seçin —</option>
              ${ekipmanlar.map(e => `<option value="${e.id}">${escapeHtml(e.ad)} (${escapeHtml(e.numara)}) — ${escapeHtml(e.marka)}</option>`).join('')}
            </select>
            <input type="text" placeholder="Arıza Kodu (zorunlu)" data-ariza-kodu="${f.key}" style="flex:1;min-width:130px;">
            <select data-ariza-personel="${f.key}"></select>
            <input type="text" placeholder="Not (opsiyonel)" data-ariza-not="${f.key}" style="flex:1;min-width:110px;">
            <button type="button" class="btn-small" data-add-ariza-btn="${f.key}">+ Ekle</button>
          </div>
          <div class="field-warning" data-warning-for="${f.key}" style="display:none;">Lütfen bir ekipman seçin ve arıza kodunu girin.</div>
          <div class="category-hedef" style="margin:6px 0 0 0;padding:0;border:none;">Kaydet'e bastığınızda her yeni kayıt için otomatik olarak bir arıza kaydı ve Aksiyonlar sayfasında bağlı bir aksiyon açılır.</div>
          `)}
        </div>`;
      } else if (f.type === 'personList' || f.type === 'personHours') {
        const list = draft[f.key] || [];
        const numaraGerekli = f.key === 'asd' || f.key === 'sapma';
        html += `<div class="modal-field-group">
          <div class="modal-field-group-label">${f.label}</div>
          <div class="person-chip-list" data-list-for="${f.key}">
            ${list.map(item => `
              <div class="person-chip">
                <span>${escapeHtml(getPersonName(item.personelId))}${f.type === 'personHours' ? ` — ${item.saat || 0} saat` : ''}${item.numara ? ` <strong>#${escapeHtml(item.numara)}</strong>` : ''}${item.hammaddeAdi ? ` <em class="chip-note">· ${escapeHtml(item.hammaddeAdi)}</em>` : ''}${item.partiNo ? ` <em class="chip-note">· Parti: ${escapeHtml(item.partiNo)}</em>` : ''}${item.not ? `<em class="chip-note"> · ${escapeHtml(item.not)}</em>` : ''}</span>
                ${isLocked ? '' : `<button type="button" class="chip-remove" data-remove-item="${f.key}:${item.id}">✕</button>`}
              </div>
            `).join('') || `<div class="person-chip-empty">Kayıt yok</div>`}
          </div>
          ${isLocked ? '' : `
          <div class="person-add-row">
            <select data-add-select="${f.key}"></select>
            ${f.type === 'personHours' ? `<input type="number" min="0" step="0.5" placeholder="saat" data-add-hours="${f.key}" style="width:70px;">` : ''}
            ${numaraGerekli ? `<input type="text" placeholder="${f.key === 'asd' ? 'ASD' : 'Sapma'} Numarası (opsiyonel)" data-add-numara="${f.key}" style="flex:1;min-width:130px;">` : ''}
            ${numaraGerekli ? `<input type="text" placeholder="Hammadde Adı (opsiyonel)" data-add-hammadde="${f.key}" style="flex:1;min-width:130px;">` : ''}
            ${numaraGerekli ? `<input type="text" placeholder="Hammadde Parti No (opsiyonel)" data-add-parti="${f.key}" style="flex:1;min-width:130px;">` : ''}
            <input type="text" placeholder="${numaraGerekli ? 'Açma Nedeni (opsiyonel)' : 'Not (opsiyonel)'}" data-add-note="${f.key}" style="flex:1;min-width:110px;">
            <button type="button" class="btn-small" data-add-btn="${f.key}">+ Ekle</button>
          </div>
          <div class="field-warning" data-warning-for="${f.key}" style="display:none;">Lütfen önce bir personel seçin.</div>
          `}
        </div>`;
      }
    });
    modalBody.innerHTML = html;

    if (isLocked) return;

    // secim kutularini doldur
    cfg.fields.forEach(f => {
      if (f.type === 'personList' || f.type === 'personHours') {
        fillPersonelSelect(modalBody.querySelector(`[data-add-select="${f.key}"]`));
      }
    });

    // arizali/eksik ekipman: sorumlu personel secimi + ekle butonu (yine sadece taslak)
    modalBody.querySelectorAll('[data-ariza-personel]').forEach(sel => {
      fillPersonelSelect(sel);
      if (sel.options[0]) sel.options[0].textContent = '— Sorumlu (opsiyonel) —';
    });
    modalBody.querySelectorAll('[data-add-ariza-btn]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.addArizaBtn;
        const ekipmanId = modalBody.querySelector(`[data-ariza-ekipman="${key}"]`).value;
        const arizaKodu = modalBody.querySelector(`[data-ariza-kodu="${key}"]`).value.trim();
        const warningEl = modalBody.querySelector(`[data-warning-for="${key}"]`);
        if (!ekipmanId || !arizaKodu) {
          if (warningEl) warningEl.style.display = 'block';
          return;
        }
        if (warningEl) warningEl.style.display = 'none';
        const item = {
          id: 'i' + Date.now() + Math.random().toString(36).slice(2, 6),
          ekipmanId,
          arizaKodu
        };
        const personelId = modalBody.querySelector(`[data-ariza-personel="${key}"]`).value;
        if (personelId) item.personelId = personelId;
        const notVal = modalBody.querySelector(`[data-ariza-not="${key}"]`).value.trim();
        if (notVal) item.not = notVal;
        if (!draft[key]) draft[key] = [];
        draft[key].push(item);
        renderFields();
        updateComputed();
        updateVerifyBox();
        hasUnsavedChanges = true;
      });
    });

    // ekle butonlari (sadece taslagi/draft'i degistirir, sunucuya "Kaydet"e basinca gider)
    modalBody.querySelectorAll('[data-add-btn]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.addBtn;
        const select = modalBody.querySelector(`[data-add-select="${key}"]`);
        const personelId = select.value;
        const warningEl = modalBody.querySelector(`[data-warning-for="${key}"]`);
        if (!personelId) {
          if (warningEl) warningEl.style.display = 'block';
          return;
        }
        if (warningEl) warningEl.style.display = 'none';
        const field = cfg.fields.find(f => f.key === key);
        const item = { id: 'i' + Date.now() + Math.random().toString(36).slice(2, 6), personelId };
        if (field.type === 'personHours') {
          const hoursInput = modalBody.querySelector(`[data-add-hours="${key}"]`);
          item.saat = Number(hoursInput.value || 0);
        }
        const numaraInput = modalBody.querySelector(`[data-add-numara="${key}"]`);
        if (numaraInput && numaraInput.value.trim()) item.numara = numaraInput.value.trim();
        const hammaddeInput = modalBody.querySelector(`[data-add-hammadde="${key}"]`);
        if (hammaddeInput && hammaddeInput.value.trim()) item.hammaddeAdi = hammaddeInput.value.trim();
        const partiInput = modalBody.querySelector(`[data-add-parti="${key}"]`);
        if (partiInput && partiInput.value.trim()) item.partiNo = partiInput.value.trim();
        const noteInput = modalBody.querySelector(`[data-add-note="${key}"]`);
        if (noteInput && noteInput.value.trim()) item.not = noteInput.value.trim();
        if (!draft[key]) draft[key] = [];
        draft[key].push(item);
        renderFields();
        updateComputed();
        updateVerifyBox();
        hasUnsavedChanges = true;
      });
    });

    // sil butonlari
    modalBody.querySelectorAll('[data-remove-item]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [key, id] = btn.dataset.removeItem.split(':');
        draft[key] = (draft[key] || []).filter(it => it.id !== id);
        renderFields();
        updateComputed();
        updateVerifyBox();
        hasUnsavedChanges = true;
      });
    });

    // number / triState degisiklikleri sadece taslagi (draft) gunceller
    modalBody.querySelectorAll('[data-type="number"]').forEach(input => {
      input.addEventListener('input', () => {
        draft[input.dataset.key] = input.value === '' ? null : Number(input.value);
        updateComputed();
        updateVerifyBox();
        hasUnsavedChanges = true;
      });
    });
    modalBody.querySelectorAll('[data-type="triState"]').forEach(sel => {
      sel.addEventListener('change', () => {
        draft[sel.dataset.key] = sel.value === '' ? null : sel.value;
        updateVerifyBox();
        hasUnsavedChanges = true;
      });
    });
  }

  function updateComputed() {
    if (!cfg.compute) return;
    const el = overlay.querySelector('#modalComputed');
    const val = cfg.compute(draft);
    if (el) el.innerHTML = `Teslimat %: <strong>${val === null ? '-' : val + '%'}</strong>`;
  }

  renderFields();
  updateComputed();
  updateVerifyBox();

  const close = () => {
    if (hasUnsavedChanges) {
      if (!confirm('KAYDET\'e basmadınız! Yaptığınız değişiklikler (eklenen/çıkarılan personel, girilen sayılar) kaydedilmeyecek. Yine de kapatmak istiyor musunuz?')) {
        return;
      }
    }
    overlay.remove();
  };
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  overlay.querySelector('.modal-close').addEventListener('click', close);

  const clearBtn = overlay.querySelector('#modalClearBtn');
  if (clearBtn) {
    clearBtn.addEventListener('click', async () => {
      if (!confirm('Bu güne ait tüm veriler silinecek. Emin misiniz?')) return;
      hasUnsavedChanges = false;
      await clearDay(category, day);
      close();
      renderOneCategoryGrid(category, document.getElementById('subgrid-' + category));
    });
  }

  const saveBtn = overlay.querySelector('#modalSaveBtn');
  if (saveBtn) {
    saveBtn.addEventListener('click', async () => {
      const patch = { reviewed: true };
      cfg.fields.forEach(f => {
        if (f.type === 'personList' || f.type === 'personHours' || f.type === 'ekipmanAriza') {
          patch[f.key] = draft[f.key] || [];
        } else {
          patch[f.key] = (draft[f.key] === undefined || draft[f.key] === '') ? null : draft[f.key];
        }
      });
      if (category === 'verimlilik') {
        patch.arizaliEkipmanEski = Number(draft.arizaliEkipmanEski) || 0;
        patch.arizaliEkipman = patch.arizaliEkipmanEski + len(patch.arizaliEkipmanList);
      }
      saveBtn.textContent = 'Kaydediliyor…';
      saveBtn.disabled = true;
      try {
        await saveDay(category, day, patch);
        hasUnsavedChanges = false;
        close();
        renderOneCategoryGrid(category, document.getElementById('subgrid-' + category));
        showToast(`${cfg.label} — ${String(day).padStart(2, '0')} ${MONTHS_TR[state.month - 1]} günü başarıyla kaydedildi.`);
      } catch (err) {
        console.error('Kayıt hatası:', err);
        saveBtn.textContent = '✓ Kaydet';
        saveBtn.disabled = false;
        alert('⚠ ' + err.message);
      }
    });
  }
}

// ================== OZET (SALT OKUNUR ANA SAYFA) ==================

async function renderOzet() {
  const container = document.getElementById('grid-ozet');
  container.innerHTML = `<div class="category-card"><p>Özet yükleniyor…</p></div>`;

  const yearMonth = `${state.year}-${String(state.month).padStart(2, '0')}`;
  const categories = ['guvenlik', 'kalite', 'teslimat', 'verimlilik', 'kalibrasyon'];

  const [dataResults, actionsRes, personelRes, notlarRes, duyurularRes, sktRes, allGuvenlik, allKalite, allVerimlilik, allKatilim, asdSapmaRes, ekipmanArizaRes, ekipmanlarRes] = await Promise.all([
    Promise.all(categories.map(c => fetch(`/api/data/${c}/${yearMonth}`).then(r => r.json()))),
    fetch('/api/actions').then(r => r.json()),
    fetch('/api/personel').then(r => r.json()),
    fetch('/api/notlar').then(r => r.json()),
    fetch('/api/duyurular').then(r => r.json()),
    fetch('/api/skt').then(r => r.json()),
    fetch('/api/all/guvenlik').then(r => r.json()),
    fetch('/api/all/kalite').then(r => r.json()),
    fetch('/api/all/verimlilik').then(r => r.json()),
    fetch('/api/all-katilim').then(r => r.json()),
    fetch('/api/asd-sapma').then(r => r.json()),
    fetch('/api/ekipman-ariza').then(r => r.json()),
    fetch('/api/ekipmanlar').then(r => r.json())
  ]);

  state.personelList = personelRes;
  state.duyurular = duyurularRes;
  state.sktList = sktRes;
  state.actions = actionsRes;
  state.asdSapmaKayitlari = asdSapmaRes;
  state.ekipmanArizaKayitlari = Array.isArray(ekipmanArizaRes) ? ekipmanArizaRes : [];
  if (Array.isArray(ekipmanlarRes)) state.ekipmanlar = ekipmanlarRes;
  const monthData = {};
  categories.forEach((c, i) => { monthData[c] = dataResults[i]; });

  // Personel bazinda AY BAZLI kirilim: hem "tum zamanlar" (kisi detay popup'i)
  // hem de "yillik" (bolum bazli yillik ozet) hesaplamalari bu tek yapidan turetilir.
  const monthlyBreakdown = buildPersonMonthlyBreakdown({ guvenlik: allGuvenlik, kalite: allKalite, verimlilik: allVerimlilik });
  state.personMonthlyBreakdown = monthlyBreakdown;
  state.katilimMonthlyBreakdown = buildKatilimMonthlyBreakdown(allKatilim);
  state.allKatilimRaw = allKatilim || {}; // detayli personel raporu (izin/rapor kayitlari) icin
  // Personel detay kartinda ASD/Sapma/Fazla Mesai kayitlarini aciklamalariyla
  // birlikte listeleyebilmek icin ham (gun bazli) veriyi de sakliyoruz.
  state.allCategoryDataRaw = { guvenlik: allGuvenlik, kalite: allKalite, verimlilik: allVerimlilik };

  const totalDays = daysInMonth(state.year, state.month);

  // ---- kategori bazli yesil/kirmizi/gri sayilari (her zaman gorunur, kompakt) ----
  let statCardsHtml = '';
  let toplamRed = 0;
  categories.forEach(c => {
    const cfg = CONFIG[c];
    let green = 0, red = 0, neutral = 0;
    for (let d = 1; d <= totalDays; d++) {
      const st = cfg.status(monthData[c][d] || {});
      if (st === 'green') green++; else if (st === 'red') { red++; toplamRed++; } else neutral++;
    }
    statCardsHtml += `
      <div class="ozet-stat-card" style="--accent:${CATEGORY_COLORS[c] || '#1b2a4a'};">
        <div class="ozet-stat-title">${cfg.label}</div>
        <div class="ozet-stat-row"><span class="dot status-green"></span> ${green} uygun</div>
        <div class="ozet-stat-row"><span class="dot status-red"></span> ${red} sapma</div>
        <div class="ozet-stat-row"><span class="dot status-neutral"></span> ${neutral} veri yok</div>
      </div>`;
  });

  // 6. kart: Yillik Ozet (Bolum Bazli) - tiklaninca asagidaki gizli tabloyu acar/kapatir
  statCardsHtml += `
    <div class="ozet-stat-card ozet-stat-card-clickable" id="ozetYillikToggleCard">
      <div class="ozet-stat-title">Yıllık Özet (Bölüm Bazlı)</div>
      <div class="ozet-stat-row">📊 ${state.year} yılı toplamları</div>
      <div class="ozet-stat-row ozet-stat-card-hint">Detay için tıklayın <span id="ozetYillikArrow">▾</span></div>
    </div>`;

  // ---- personel bazli ozet ----
  const personSummary = {};
  personelRes.forEach(p => {
    personSummary[p.id] = { id: p.id, ad: p.ad, departman: p.departman || 'Belirtilmemiş', kaza: 0, ramakKala: 0, seeCard: 0, asd: 0, sapma: 0, fazlaMesaiSaat: 0, izinliGun: 0, izinGunKatilim: 0, raporGunKatilim: 0 };
    const katilimBuAy = getKatilimForMonth(p.id, yearMonth);
    personSummary[p.id].izinGunKatilim = katilimBuAy.izinGun;
    personSummary[p.id].raporGunKatilim = katilimBuAy.raporGun;
  });

  function countInto(list, field) {
    (list || []).forEach(item => {
      if (personSummary[item.personelId]) personSummary[item.personelId][field]++;
    });
  }

  const olayNotlari = [];
  let kazaToplam = 0;
  let seeCardToplam = 0;
  let asdToplam = 0;
  let sapmaToplam = 0;

  for (let d = 1; d <= totalDays; d++) {
    const g = monthData.guvenlik[d] || {};
    (g.minor || []).forEach(it => {
      if (personSummary[it.personelId]) personSummary[it.personelId].kaza++;
      olayNotlari.push({ gun: d, tur: 'Minör Kaza', personelId: it.personelId, not: it.not || '' });
      kazaToplam++;
    });
    (g.majör || []).forEach(it => {
      if (personSummary[it.personelId]) personSummary[it.personelId].kaza++;
      olayNotlari.push({ gun: d, tur: 'Majör Kaza', personelId: it.personelId, not: it.not || '' });
      kazaToplam++;
    });
    (g.ramakKala || []).forEach(it => {
      if (personSummary[it.personelId]) personSummary[it.personelId].ramakKala++;
      olayNotlari.push({ gun: d, tur: 'Ramak Kala', personelId: it.personelId, not: it.not || '' });
    });
    seeCardToplam += len(g.seeCard);
    countInto(g.seeCard, 'seeCard');

    const k = monthData.kalite[d] || {};
    asdToplam += len(k.asd);
    sapmaToplam += len(k.sapma);
    countInto(k.asd, 'asd');
    countInto(k.sapma, 'sapma');

    const v = monthData.verimlilik[d] || {};
    (v.fazlaMesai || []).forEach(it => { if (personSummary[it.personelId]) personSummary[it.personelId].fazlaMesaiSaat += Number(it.saat || 0); });
    countInto(v.izinliPersonel, 'izinliGun');
  }

  const personRows = Object.values(personSummary);
  state.ozetPersonelAy = personRows; // Personel Bazli Ozet blogunun (donem secimi / disa aktarma) "Secili Ay" verisi
  let personTableHtml = '';
  let bolumTableHtml = '';
  if (personRows.length === 0) {
    personTableHtml = `<p style="color:#6b7280;">Henüz personel eklenmemiş. "Personel" sekmesinden ekleyebilirsiniz.</p>`;
    bolumTableHtml = personTableHtml;
  } else {
    const genelToplam = personRows.reduce((acc, p) => {
      acc.kaza += p.kaza; acc.ramakKala += p.ramakKala; acc.seeCard += p.seeCard;
      acc.asd += p.asd; acc.sapma += p.sapma; acc.fazlaMesaiSaat += p.fazlaMesaiSaat; acc.izinliGun += p.izinliGun;
      acc.izinGunKatilim += p.izinGunKatilim; acc.raporGunKatilim += p.raporGunKatilim;
      return acc;
    }, { kaza: 0, ramakKala: 0, seeCard: 0, asd: 0, sapma: 0, fazlaMesaiSaat: 0, izinliGun: 0, izinGunKatilim: 0, raporGunKatilim: 0 });

    personTableHtml = `
      <table class="actions-table">
        <thead>
          <tr>
            <th>Personel</th><th>Kaza</th><th>Ramak Kala</th><th>See Card</th>
            <th>ASD</th><th>Sapma</th><th>Fazla Mesai (saat)</th><th>Eksik/İzinli (Teslimat)</th>
            <th>İzinli (gün)</th><th>Raporlu (gün)</th>
          </tr>
        </thead>
        <tbody>
          ${personRows.map(p => `
            <tr class="${p.kaza > 0 ? 'row-alert' : ''}">
              <td><button type="button" class="person-name-link" data-person-detail="${p.id}">${escapeHtml(p.ad)}</button></td>
              <td class="${p.kaza > 0 ? 'cell-alert' : ''}">${p.kaza}${p.kaza > 0 ? ' ⚠' : ''}</td>
              <td>${p.ramakKala}</td><td>${p.seeCard}</td><td>${p.asd}</td><td>${p.sapma}</td>
              <td>${p.fazlaMesaiSaat}</td><td>${p.izinliGun}</td>
              <td>${p.izinGunKatilim}</td><td>${p.raporGunKatilim}</td>
            </tr>
          `).join('')}
          <tr class="ozet-total-row">
            <td>TOPLAM</td>
            <td>${genelToplam.kaza}</td><td>${genelToplam.ramakKala}</td><td>${genelToplam.seeCard}</td>
            <td>${genelToplam.asd}</td><td>${genelToplam.sapma}</td>
            <td>${genelToplam.fazlaMesaiSaat}</td><td>${genelToplam.izinliGun}</td>
            <td>${genelToplam.izinGunKatilim}</td><td>${genelToplam.raporGunKatilim}</td>
          </tr>
        </tbody>
      </table>`;

    // ---- Bolum bazli YILLIK gruplama (secili state.year'a ait tum aylarin toplami) ----
    const bolumSummary = {};
    personRows.forEach(p => {
      if (!bolumSummary[p.departman]) {
        bolumSummary[p.departman] = { departman: p.departman, kisiSayisi: 0, kaza: 0, ramakKala: 0, seeCard: 0, asd: 0, sapma: 0, fazlaMesaiSaat: 0, izinliGun: 0, izinGunKatilim: 0, raporGunKatilim: 0 };
      }
      const b = bolumSummary[p.departman];
      const yillik = summarizePersonBreakdown(p.id, String(state.year)).totals;
      const yillikKatilim = summarizeKatilimBreakdown(p.id, String(state.year));
      b.kisiSayisi++; b.kaza += yillik.kaza; b.ramakKala += yillik.ramakKala; b.seeCard += yillik.seeCard;
      b.asd += yillik.asd; b.sapma += yillik.sapma; b.fazlaMesaiSaat += yillik.fazlaMesaiSaat; b.izinliGun += yillik.izinliGun;
      b.izinGunKatilim += yillikKatilim.izinGun; b.raporGunKatilim += yillikKatilim.raporGun;
    });
    const bolumRows = Object.values(bolumSummary);
    const yillikGenelToplam = bolumRows.reduce((acc, b) => {
      acc.kaza += b.kaza; acc.ramakKala += b.ramakKala; acc.seeCard += b.seeCard;
      acc.asd += b.asd; acc.sapma += b.sapma; acc.fazlaMesaiSaat += b.fazlaMesaiSaat; acc.izinliGun += b.izinliGun;
      acc.izinGunKatilim += b.izinGunKatilim; acc.raporGunKatilim += b.raporGunKatilim;
      return acc;
    }, { kaza: 0, ramakKala: 0, seeCard: 0, asd: 0, sapma: 0, fazlaMesaiSaat: 0, izinliGun: 0, izinGunKatilim: 0, raporGunKatilim: 0 });

    bolumTableHtml = `
      <div class="category-hedef" style="margin:0 0 10px 0;padding:0;border:none;">
        ${state.year} yılına ait, ay değiştikçe otomatik güncellenen kümülatif toplamlardır.
      </div>
      <table class="actions-table">
        <thead>
          <tr>
            <th>Bölüm / Görev Yeri</th><th>Kişi Sayısı</th><th>Kaza</th><th>Ramak Kala</th>
            <th>See Card</th><th>ASD</th><th>Sapma</th><th>Fazla Mesai (saat)</th>
            <th>Eksik/İzinli (Teslimat)</th><th>İzinli (gün)</th><th>Raporlu (gün)</th>
          </tr>
        </thead>
        <tbody>
          ${bolumRows.map(b => `
            <tr class="${b.kaza > 0 ? 'row-alert' : ''}">
              <td>${escapeHtml(b.departman)}</td><td>${b.kisiSayisi}</td>
              <td class="${b.kaza > 0 ? 'cell-alert' : ''}">${b.kaza}${b.kaza > 0 ? ' ⚠' : ''}</td>
              <td>${b.ramakKala}</td><td>${b.seeCard}</td><td>${b.asd}</td><td>${b.sapma}</td>
              <td>${b.fazlaMesaiSaat}</td><td>${b.izinliGun}</td>
              <td>${b.izinGunKatilim}</td><td>${b.raporGunKatilim}</td>
            </tr>
          `).join('')}
          <tr class="ozet-total-row">
            <td>TOPLAM</td><td>${personRows.length}</td>
            <td>${yillikGenelToplam.kaza}</td><td>${yillikGenelToplam.ramakKala}</td><td>${yillikGenelToplam.seeCard}</td>
            <td>${yillikGenelToplam.asd}</td><td>${yillikGenelToplam.sapma}</td>
            <td>${yillikGenelToplam.fazlaMesaiSaat}</td><td>${yillikGenelToplam.izinliGun}</td>
            <td>${yillikGenelToplam.izinGunKatilim}</td><td>${yillikGenelToplam.raporGunKatilim}</td>
          </tr>
        </tbody>
      </table>`;
  }

  // ---- canli uyari rozetleri: sadece ilgili sayi >0 ise gosterilir ----
  const uyariRozetleri = [];
  if (sapmaToplam > 0) uyariRozetleri.push({ label: 'Kalite Sapma', count: sapmaToplam, tone: 'red' });
  if (asdToplam > 0) uyariRozetleri.push({ label: 'Açılan ASD', count: asdToplam, tone: 'purple' });
  if (kazaToplam > 0) uyariRozetleri.push({ label: 'Minör/Majör Kaza', count: kazaToplam, tone: 'red' });
  if (seeCardToplam > 0) uyariRozetleri.push({ label: 'See Card', count: seeCardToplam, tone: 'blue' });
  const uyariRozetleriHtml = uyariRozetleri.map(r => `
    <span class="ozet-warn-badge tone-${r.tone}">${escapeHtml(r.label)}: <strong>${r.count}</strong></span>
  `).join('');

  let olayHtml = '';
  if (olayNotlari.length === 0) {
    olayHtml = `<p style="color:#6b7280;">Bu ay için kayıtlı kaza / ramak kala olayı bulunmuyor.</p>`;
  } else {
    olayHtml = `
      <table class="actions-table">
        <thead><tr><th>Gün</th><th>Tür</th><th>Personel</th><th>Not</th></tr></thead>
        <tbody>
          ${olayNotlari.sort((a, b) => a.gun - b.gun).map(o => `
            <tr class="${o.tur !== 'Ramak Kala' ? 'row-alert' : ''}">
              <td>${String(o.gun).padStart(2, '0')} ${MONTHS_TR[state.month - 1]}</td>
              <td><span class="badge ${o.tur === 'Ramak Kala' ? 'badge-devam' : 'badge-iptal'}">${o.tur}</span></td>
              <td>${escapeHtml(getPersonName(o.personelId))}</td>
              <td>${escapeHtml(o.not) || '<span style="color:#9ca3af;">-</span>'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>`;
  }

  const acikAksiyonlar = actionsRes.filter(a => a.durum === 'Devam ediyor');
  let actionsHtml = '';
  if (acikAksiyonlar.length === 0) {
    actionsHtml = `<p style="color:#6b7280;">Açık aksiyon bulunmuyor.</p>`;
  } else {
    actionsHtml = `
      <table class="actions-table">
        <thead><tr><th>Açılış Tarihi</th><th>Konu</th><th>Aksiyon / Eylem</th><th>Aksiyon Sorumlusu</th><th>Termin Tarihi</th><th>Durum</th></tr></thead>
        <tbody>
          ${acikAksiyonlar.map(a => `
            <tr>
              <td>${a.baslangic ? formatDateSimpleTR(a.baslangic) : '-'}</td>
              <td>${a.konu ? escapeHtml(a.konu) : '<span style="color:#9ca3af;">-</span>'}</td>
              <td>${aksiyonEylemHucresi(a)}</td>
              <td>${a.sahibiId ? escapeHtml(getPersonName(a.sahibiId)) : '-'}</td>
              <td>${terminHucreHtml(a)}</td>
              <td><span class="badge badge-devam">${a.durum}</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table>`;
  }

  // ---- SKT / Sure Takibi ozeti ----
  const sktInfoList = (state.sktList || [])
    .map(item => ({ item, info: computeSktInfo(item) }))
    .sort((a, b) => a.info.kalanGun - b.info.kalanGun);
  const sktKritikSayisi = sktInfoList.filter(x => x.info.durum !== 'green').length;
  let sktOzetHtml = '';
  if (sktInfoList.length === 0) {
    sktOzetHtml = `<p style="color:#6b7280;">Henüz SKT/süre takibi eklenmedi. "Aksiyonlar" sekmesinden ekleyebilirsiniz.</p>`;
  } else {
    sktOzetHtml = `
      <table class="actions-table skt-table">
        <thead><tr><th>Malzeme / Çözelti</th><th>SKT Tarihi</th><th>Durum</th></tr></thead>
        <tbody>
          ${sktInfoList.map(({ item, info }) => {
            const badgeClass = info.durum === 'red' ? 'skt-badge-red' : info.durum === 'yellow' ? 'skt-badge-yellow' : 'skt-badge-green';
            const rowClass = info.durum === 'red' ? 'skt-row-red' : info.durum === 'yellow' ? 'skt-row-yellow' : '';
            const kalanText = info.kalanGun < 0 ? `${Math.abs(info.kalanGun)} gün gecikti` : info.kalanGun === 0 ? 'Bugün doluyor' : `${info.kalanGun} gün kaldı`;
            return `
              <tr class="${rowClass}">
                <td>${escapeHtml(item.ad)}</td>
                <td>${formatDateTR(info.sktDate)}</td>
                <td><span class="skt-badge ${badgeClass}">${kalanText}</span></td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>`;
  }

  // ---- notlar / gorevler (aktif gorevler + duyurular one plana cikar) ----
  const notlarSirali = (notlarRes || []).slice().sort((a, b) => {
    const aAktif = a.tip === 'gorev' && a.durum !== 'Tamamlandı';
    const bAktif = b.tip === 'gorev' && b.durum !== 'Tamamlandı';
    if (aAktif !== bAktif) return aAktif ? -1 : 1;
    return 0; // zaten en yeni en basta (unshift ile ekleniyor)
  });
  const gosterilecekNotlar = notlarSirali.slice(0, 8);
  let notlarHtml = '';
  if (!notlarRes || notlarRes.length === 0) {
    notlarHtml = `<p style="color:#6b7280;">Henüz not/görev eklenmedi. "Aksiyonlar" sekmesinden ekleyebilirsiniz.</p>`;
  } else {
    notlarHtml = `<div class="notes-grid">${gosterilecekNotlar.map(n => notCardHtml(n, false)).join('')}</div>`;
    if (notlarRes.length > gosterilecekNotlar.length) {
      notlarHtml += `<p style="color:#6b7280;font-size:12.5px;margin-top:10px;">+ ${notlarRes.length - gosterilecekNotlar.length} kayıt daha (tümü için "Aksiyonlar" sekmesine bakın)</p>`;
    }
  }

  // ---- duyurular (OPL / See Card-Oneri / Kalibrasyon Tablosu / Diger 1-2-3) ----
  const duy = state.duyurular || {};
  const duyuruItems = [
    { key: 'opl', label: 'One Point Lesson', src: duy.opl },
    { key: 'seeCardKarekod', label: 'See Card / Öneri Karekodu', src: duy.seeCardKarekod },
    { key: 'kalibrasyonTablosu', label: 'Kalibrasyon Tablosu', src: duy.kalibrasyonTablosu },
    { key: 'diger1', label: 'Diğer 1', src: duy.diger1 },
    { key: 'diger2', label: 'Diğer 2', src: duy.diger2 },
    { key: 'diger3', label: 'Diğer 3', src: duy.diger3 }
  ];
  const duyuruHtml = duyuruItems.map(d => `
    <div class="duyuru-thumb-box" ${d.src ? `data-duyuru-view="${d.key}"` : ''}>
      <div class="duyuru-thumb-label">${d.label}</div>
      ${d.src
        ? (isPdfDataUrl(d.src)
            ? `<div data-pdf-key="${d.key}" ${(duy[d.key + 'Meta'] && duy[d.key + 'Meta'].onizleme) ? 'data-onizleme-hazir="1"' : ''}>
                 ${(duy[d.key + 'Meta'] && duy[d.key + 'Meta'].onizleme)
                    ? `<img src="${duy[d.key + 'Meta'].onizleme}" class="duyuru-thumb-img">`
                    : `<div class="duyuru-thumb-pdf">📄 PDF<br>(önizleme hazırlanıyor…)</div>`}
                 <div class="duyuru-thumb-filename" title="${escapeHtml(duyuruPdfAdi(d.key))}">📄 ${escapeHtml(duyuruPdfAdi(d.key))}</div>
               </div>`
            : `<img src="${d.src}" class="duyuru-thumb-img">`)
        : `<div class="duyuru-thumb-empty">Henüz yüklenmedi</div>`}
    </div>
  `).join('');

  // ---- ust bloklar (Notlar, Personel) ve kart bolumleri (Kaza, SKT, Aksiyonlar):
  //      kullanicinin Ayarlar sayfasindan belirledigi siraya gore diziliyor ----
  const ustBloklar = {
    notlar: `
      <details class="ozet-details ozet-details-full" open>
        <summary>Notlar / Görevler <span class="ozet-count-badge">${notlarRes ? notlarRes.length : 0}</span></summary>
        <div class="ozet-details-body">${notlarHtml}</div>
      </details>`,
    ekipmanAriza: `
      <details class="ozet-details ozet-details-full" id="ekipmanArizaDetails" ${state.ekipmanArizaKayitlari.some(k => ekipmanArizaDurum(k) === 'acik') ? 'open' : ''}>
        <summary>Arızalı/Eksik Ekipmanlar <span class="ozet-count-badge ${state.ekipmanArizaKayitlari.some(k => ekipmanArizaDurum(k) === 'acik') ? 'badge-warn' : ''}">${state.ekipmanArizaKayitlari.length}</span></summary>
        <div class="ozet-details-body">${ekipmanArizaBlokHtml()}</div>
      </details>`,
    asdSapma: `
      <details class="ozet-details ozet-details-full" id="asdSapmaKayitlariDetails">
        <summary>ASD / Sapma Kayıtları <span class="ozet-count-badge">${(state.asdSapmaKayitlari || []).length}</span></summary>
        <div class="ozet-details-body">${asdSapmaBlokHtml()}</div>
      </details>`,
    personel: `
      <details class="ozet-details ozet-details-full" open>
        <summary>Personel Bazlı Özet <span class="ozet-count-badge">${personRows.length}</span></summary>
        <div class="ozet-details-body">${personRows.length === 0 ? personTableHtml : personelOzetBlokHtml()}</div>
      </details>`
  };
  const kartBolumleri = {
    kaza: `
      <details class="ozet-details" ${olayNotlari.length > 0 ? 'open' : ''}>
        <summary>Kaza / Ramak Kala Olay Detayları <span class="ozet-count-badge ${olayNotlari.length > 0 ? 'badge-warn' : ''}">${olayNotlari.length}</span></summary>
        <div class="ozet-details-body">${olayHtml}</div>
      </details>`,
    skt: `
      <details class="ozet-details" ${sktKritikSayisi > 0 ? 'open' : ''}>
        <summary>SKT / Süre Takibi <span class="ozet-count-badge ${sktKritikSayisi > 0 ? 'badge-warn' : ''}">${sktInfoList.length}</span></summary>
        <div class="ozet-details-body">${sktOzetHtml}</div>
      </details>`,
    aksiyonlar: `
      <details class="ozet-details" ${acikAksiyonlar.length > 0 ? 'open' : ''}>
        <summary>Açık Aksiyonlar <span class="ozet-count-badge">${acikAksiyonlar.length}</span></summary>
        <div class="ozet-details-body">${actionsHtml}</div>
      </details>`
  };
  const ustSiralama = (state.ayarlar.ozetUstSiralama && state.ayarlar.ozetUstSiralama.length === 4) ? state.ayarlar.ozetUstSiralama : ['notlar', 'ekipmanAriza', 'asdSapma', 'personel'];
  const kartSiralama = (state.ayarlar.ozetKartSiralama && state.ayarlar.ozetKartSiralama.length === 3) ? state.ayarlar.ozetKartSiralama : ['kaza', 'skt', 'aksiyonlar'];
  const ustBloklarHtml = ustSiralama.map(k => ustBloklar[k] || '').join('');
  const kartBolumleriHtml = kartSiralama.map(k => kartBolumleri[k] || '').join('');

  container.innerHTML = `
    <div class="ozet-top-row">
      <div class="category-card ozet-main-card">
        <h2 class="category-title">Özet — ${MONTHS_TR[state.month - 1]} ${state.year}</h2>
        <div class="category-hedef">Bu sayfa salt okunurdur. Detay görmek için aşağıdaki kartlara tıklayın.</div>
        <div class="ozet-stat-grid">${statCardsHtml}</div>
        <div class="ozet-yillik-panel" id="ozetYillikPanel" style="display:none;">${bolumTableHtml}</div>
        ${uyariRozetleriHtml ? `<div class="ozet-warn-row">${uyariRozetleriHtml}</div>` : ''}
      </div>
      <div class="category-card ozet-duyuru-card">
        <h2 class="category-title" style="font-size:14px;">Duyurular</h2>
        <div class="duyuru-thumb-row">${duyuruHtml}</div>
        <div class="category-hedef" style="margin:10px 0 0 0;padding:0;border:none;">Görseli büyütmek için üzerine tıklayın. Yükleme/değiştirme "Aksiyonlar" sekmesinden yapılır.</div>
      </div>
    </div>

    ${ustBloklarHtml}

    <div class="ozet-card-grid">${kartBolumleriHtml}</div>
  `;

  const yillikCard = container.querySelector('#ozetYillikToggleCard');
  const yillikPanel = container.querySelector('#ozetYillikPanel');
  const yillikArrow = container.querySelector('#ozetYillikArrow');
  if (yillikCard && yillikPanel) {
    yillikCard.addEventListener('click', () => {
      const isOpen = yillikPanel.style.display !== 'none';
      yillikPanel.style.display = isOpen ? 'none' : 'block';
      yillikCard.classList.toggle('ozet-stat-card-active', !isOpen);
      if (yillikArrow) yillikArrow.textContent = isOpen ? '▾' : '▴';
    });
  }

  container.querySelectorAll('[data-duyuru-view]').forEach(box => {
    box.addEventListener('click', () => {
      const item = duyuruItems.find(d => d.key === box.dataset.duyuruView);
      if (!item || !item.src) return;
      if (isPdfDataUrl(item.src)) {
        openPdfDataUrl(item.src);
      } else {
        openImageLightbox(item.src, item.label);
      }
    });
  });

  container.querySelectorAll('[data-person-detail]').forEach(btn => {
    btn.addEventListener('click', () => {
      openPersonDetailModal(btn.dataset.personDetail);
    });
  });

  initAsdSapmaBlok();
  initEkipmanArizaBlok();
  initPersonelOzetBlok();
  duyuruPdfOnizlemeleriniDoldur(container);
  ozetTamEkranButonlariEkle(container);
}

// ================== AKSIYONLAR ==================

function updateKapatmaNedeniGorunurlugu() {
  const durum = document.getElementById('actDurum').value;
  const row = document.getElementById('actKapatmaNedeniRow');
  if (row) row.style.display = (durum === 'Tamamlandı' || durum === 'İptal') ? 'flex' : 'none';

  // Tamamlanma Tarihi sadece "Tamamlandı" durumunda doldurulur (bos ise bugun
  // otomatik yazilir, istenirse degistirilebilir); diger durumlarda temizlenir.
  const tamEl = document.getElementById('actTamamlanma');
  if (tamEl) {
    if (durum === 'Tamamlandı') {
      tamEl.disabled = false;
      if (!tamEl.value) tamEl.value = bugunAnahtari();
    } else {
      tamEl.value = '';
      tamEl.disabled = true;
    }
  }
}

// Yeni aksiyon formu varsayilani: Acilis Tarihi = bugun
function aksiyonFormuVarsayilanlariniUygula() {
  const baslangic = document.getElementById('actBaslangic');
  if (baslangic && !baslangic.value) baslangic.value = bugunAnahtari();
  updateKapatmaNedeniGorunurlugu();
}

function initActionForm() {
  const form = document.getElementById('actionForm');
  if (!form) { console.error('[initActionForm] #actionForm bulunamadi'); return; }

  const durumSelect = document.getElementById('actDurum');
  if (durumSelect) durumSelect.addEventListener('change', updateKapatmaNedeniGorunurlugu);
  updateKapatmaNedeniGorunurlugu();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    // Not: 'aciklama' gonderilmez; eski kayitlardaki aciklama metni korunur.
    const payload = {
      baslangic: document.getElementById('actBaslangic').value,
      konu: document.getElementById('actKonu').value.trim(),
      baslik: document.getElementById('actBaslik').value.trim(),
      sahibiId: document.getElementById('actSahibi').value,
      bitis: document.getElementById('actBitis').value,
      durum: document.getElementById('actDurum').value,
      tamamlanmaTarihi: document.getElementById('actTamamlanma').value,
      kapatmaNedeni: document.getElementById('actKapatmaNedeni').value.trim()
    };
    if (!payload.baslik || !payload.konu || !payload.sahibiId) {
      alert('Konu, Aksiyon / Eylem ve Aksiyon Sorumlusu alanları zorunludur.');
      return;
    }
    if (payload.bitis && payload.baslangic && payload.bitis < payload.baslangic) {
      alert('Termin tarihi, açılış tarihinden önce olamaz.');
      return;
    }

    if (state.editingActionId) {
      await fetch(`/api/actions/${state.editingActionId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      state.editingActionId = null;
      form.querySelector('.btn-primary').textContent = 'Aksiyon Ekle';
    } else {
      await fetch('/api/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    }

    form.reset();
    aksiyonFormuVarsayilanlariniUygula();
    await loadActions();
  });
  aksiyonFormuVarsayilanlariniUygula();
}

async function loadActions() {
  const res = await fetch('/api/actions');
  state.actions = await res.json();
  renderActions();
}

function badgeClass(durum) {
  if (durum === 'Tamamlandı') return 'badge-tamam';
  if (durum === 'İptal') return 'badge-iptal';
  return 'badge-devam';
}

// ---- Kapali Aksiyonlar filtresi ----
function filtreKapaliAksiyonlar(liste) {
  const f = state.kapaliFiltre;
  const q = (f.arama || '').trim().toLowerCase();
  return liste.filter(a => {
    if (f.durum && a.durum !== f.durum) return false;
    if (f.sahibi && a.sahibiId !== f.sahibi) return false;
    if (q) {
      const hay = `${a.konu || ''} ${a.baslik || ''} ${a.aciklama || ''} ${a.kapatmaNedeni || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    // Tarih: tamamlanma tarihi, yoksa termin, o da yoksa acilis tarihi
    const tarih = a.tamamlanmaTarihi || a.bitis || a.baslangic || '';
    if (f.baslangic && (!tarih || tarih < f.baslangic)) return false;
    if (f.bitis && (!tarih || tarih > f.bitis)) return false;
    return true;
  });
}

function kapaliFiltreSahibiDoldur() {
  const sel = document.getElementById('kapaliFiltreSahibi');
  if (!sel) return;
  const secili = state.kapaliFiltre.sahibi;
  const yeni = '<option value="">Tümü</option>' +
    (state.personelList || []).map(p => `<option value="${p.id}">${escapeHtml(p.ad)}</option>`).join('');
  if (sel.dataset.dolu !== String((state.personelList || []).length) || sel.options.length <= 1) {
    sel.innerHTML = yeni;
    sel.dataset.dolu = String((state.personelList || []).length);
  }
  sel.value = secili;
}

function initKapaliAksiyonFiltre() {
  const f = state.kapaliFiltre;
  const bagla = (id, olay, alan) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener(olay, () => { f[alan] = el.value; renderActions(); });
  };
  bagla('kapaliFiltreArama', 'input', 'arama');
  bagla('kapaliFiltreDurum', 'change', 'durum');
  bagla('kapaliFiltreSahibi', 'change', 'sahibi');
  bagla('kapaliFiltreBaslangic', 'change', 'baslangic');
  bagla('kapaliFiltreBitis', 'change', 'bitis');
  const temizle = document.getElementById('kapaliFiltreTemizle');
  if (temizle) temizle.addEventListener('click', () => {
    Object.assign(f, { arama: '', durum: '', sahibi: '', baslangic: '', bitis: '' });
    ['kapaliFiltreArama', 'kapaliFiltreDurum', 'kapaliFiltreSahibi', 'kapaliFiltreBaslangic', 'kapaliFiltreBitis']
      .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    renderActions();
  });
}

// ---- Termin tarihi yaklasan aksiyonlar ----
// Not: ASD/Sapma kayitlarindan otomatik acilan aksiyonlar (kaynakTur: asd/sapma)
// bu uyari sisteminin disindadir.
const TERMIN_UYARI_GUN = 3;
const TERMIN_SON_UYARI_KEY = 'wct_dashboard_termin_son_uyari';
let terminGunlukKontrolIntervalId = null;

// Uygun degilse null; aksi halde { kalan, seviye: 'gecikti' | 'yaklasti' | 'normal' }
function aksiyonTerminDurumu(a) {
  if (!a || a.durum !== 'Devam ediyor' || !a.bitis) return null;
  if (a.kaynakTur === 'asd' || a.kaynakTur === 'sapma') return null;
  const termin = new Date(a.bitis + 'T00:00:00');
  if (isNaN(termin.getTime())) return null;
  const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
  const kalan = Math.round((termin.getTime() - bugun.getTime()) / 86400000);
  return { kalan, seviye: kalan < 0 ? 'gecikti' : (kalan <= TERMIN_UYARI_GUN ? 'yaklasti' : 'normal') };
}

function terminKalanMetni(kalan) {
  if (kalan < 0) return `${Math.abs(kalan)} gün gecikti`;
  if (kalan === 0) return 'Bugün termin';
  return `${kalan} gün kaldı`;
}

// Tablo hucresi: termin tarihi + (yaklasan/geciken ise) renkli uyari rozeti
function terminHucreHtml(a) {
  if (!a.bitis) return '<span style="color:#9ca3af;">-</span>';
  const d = aksiyonTerminDurumu(a);
  let rozet = '';
  if (d && d.seviye !== 'normal') {
    rozet = `<span class="termin-rozet ${d.seviye === 'gecikti' ? 'termin-gecikti' : 'termin-yaklasti'}">${d.seviye === 'gecikti' ? '⛔' : '⏰'} ${terminKalanMetni(d.kalan)}</span>`;
  }
  return `${formatDateSimpleTR(a.bitis)}${rozet}`;
}

// Aksiyon / Eylem hucresi: eski kayitlarda ayri tutulan aciklama metni kaybolmasin diye altinda gosterilir
function aksiyonEylemHucresi(a) {
  return `${escapeHtml(a.baslik || '')}${a.aciklama ? `<span class="aksiyon-eski-aciklama">${escapeHtml(a.aciklama)}</span>` : ''}`;
}

function terminUyariPopupGoster(kritik) {
  document.querySelectorAll('.termin-warning-overlay').forEach(el => el.remove());
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay termin-warning-overlay';
  overlay.innerHTML = `
    <div class="modal-box skt-warning-box">
      <div class="modal-header" style="background:#b45309;">
        <h3>⏰ Termin Tarihi Yaklaşan Aksiyonlar</h3>
        <button class="modal-close" type="button">✕</button>
      </div>
      <div class="modal-body">
        <p style="margin:0 0 10px 0;font-size:13.5px;color:var(--text);">Termin tarihi ${TERMIN_UYARI_GUN} gün içinde olan veya geçmiş açık aksiyonlar:</p>
        ${kritik.map(({ a, d }) => `
          <div class="skt-warning-item ${d.seviye === 'gecikti' ? 'skt-warning-red' : 'skt-warning-yellow'}">
            <strong>${escapeHtml(a.konu ? a.konu + ' — ' : '')}${escapeHtml(a.baslik || '')}</strong><br>
            <span>${a.sahibiId ? 'Sorumlu: ' + escapeHtml(getPersonName(a.sahibiId)) + ' · ' : ''}${d.seviye === 'gecikti' ? '⛔' : '⏰'} ${terminKalanMetni(d.kalan)}</span>
            <span class="skt-warning-date">(Termin: ${formatDateSimpleTR(a.bitis)})</span>
          </div>
        `).join('')}
      </div>
      <div class="modal-footer">
        <button type="button" class="btn-secondary" id="terminUyariGitBtn">Aksiyonlara Git</button>
        <button type="button" class="btn-primary" id="terminUyariOkBtn">Anladım</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('.modal-close').addEventListener('click', close);
  overlay.querySelector('#terminUyariOkBtn').addEventListener('click', close);
  overlay.querySelector('#terminUyariGitBtn').addEventListener('click', () => {
    close();
    const tab = document.querySelector('.tab-btn[data-tab="aksiyonlar"]');
    if (tab) tab.click();
  });
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
}

// Gunde bir kez (sayfa yenilemeden, sekme acik oldukca) yaklasan/geciken termin
// icin uyari penceresi + (aciksa) masaustu bildirimi gosterir.
async function terminGunlukKontrol() {
  if (typeof currentUser === 'undefined' || !currentUser) return;
  try { if (localStorage.getItem(TERMIN_SON_UYARI_KEY) === bugunAnahtari()) return; } catch (e) { /* yoksay */ }

  try {
    const res = await fetch('/api/actions');
    if (!res.ok) return;
    state.actions = await res.json();
    renderActions();
  } catch (err) {
    return; // baglanti yok: sonraki kontrolde tekrar denenir
  }

  const kritik = (state.actions || [])
    .map(a => ({ a, d: aksiyonTerminDurumu(a) }))
    .filter(x => x.d && x.d.seviye !== 'normal')
    .sort((x, y) => x.d.kalan - y.d.kalan);
  if (kritik.length === 0) return;

  try { localStorage.setItem(TERMIN_SON_UYARI_KEY, bugunAnahtari()); } catch (e) { /* yoksay */ }
  terminUyariPopupGoster(kritik);

  try {
    if ('Notification' in window && Notification.permission === 'granted' && localStorage.getItem(BILDIRIM_ENABLED_KEY) === '1') {
      const govde = kritik.slice(0, 4).map(({ a, d }) =>
        `${a.konu ? a.konu + ': ' : ''}${a.baslik} — ${terminKalanMetni(d.kalan)}`).join('\n');
      new Notification('⏰ Aksiyon Termin Uyarısı', { body: govde, tag: 'termin-gunluk', requireInteraction: true });
    }
  } catch (err) { console.error('[Termin] bildirim gonderilemedi:', err); }
}

function startTerminGunlukKontrol() {
  if (terminGunlukKontrolIntervalId) return;
  terminGunlukKontrolIntervalId = setInterval(terminGunlukKontrol, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) terminGunlukKontrol(); });
  window.addEventListener('focus', terminGunlukKontrol);
  // Acilista SKT uyarisiyla ust uste binmesin diye kisa bir gecikmeyle
  setTimeout(terminGunlukKontrol, 1500);
}

// ================== AKSIYON RAPORU (Excel / PDF) ==================
function aksiyonRaporSorumluDoldur() {
  const sel = document.getElementById('aksiyonRaporSorumlu');
  if (!sel) return;
  const secili = sel.value;
  const personel = state.personelList || [];
  const imza = String(personel.length);
  if (sel.dataset.dolu !== imza || sel.options.length <= 1) {
    sel.innerHTML = '<option value="">Tümü</option>' + personel.map(p => `<option value="${p.id}">${escapeHtml(p.ad)}</option>`).join('');
    sel.dataset.dolu = imza;
    sel.value = secili;
  }
}

function initAksiyonRapor() {
  const excel = document.getElementById('aksiyonRaporExcelBtn');
  const pdf = document.getElementById('aksiyonRaporPdfBtn');
  if (!excel || !pdf) return;
  excel.addEventListener('click', () => aksiyonRaporuCikar('excel'));
  pdf.addEventListener('click', () => aksiyonRaporuCikar('pdf'));
  aksiyonRaporSorumluDoldur();
}

function aksiyonKaynakEtiketi(a) {
  if (a.kaynakTur === 'asd') return 'ASD kaydı';
  if (a.kaynakTur === 'sapma') return 'Sapma kaydı';
  if (a.kaynakTur === 'ekipmanAriza') return 'Arızalı/Eksik Ekipman';
  return 'Manuel';
}

function aksiyonRaporuCikar(format) {
  const kapsam = document.getElementById('aksiyonRaporKapsam').value;
  const sorumlu = document.getElementById('aksiyonRaporSorumlu').value;
  const bas = document.getElementById('aksiyonRaporBaslangic').value;
  const bit = document.getElementById('aksiyonRaporBitis').value;
  const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
  const gunFarki = (basIso, bitIso) => {
    const x = new Date(basIso + 'T00:00:00'), y = bitIso ? new Date(bitIso + 'T00:00:00') : bugun;
    if (isNaN(x.getTime()) || isNaN(y.getTime())) return '';
    return Math.max(0, Math.round((y.getTime() - x.getTime()) / 86400000));
  };

  const tumu = (state.actions || []).filter(a =>
    (!sorumlu || a.sahibiId === sorumlu) &&
    (!bas || (a.baslangic && a.baslangic >= bas)) &&
    (!bit || (a.baslangic && a.baslangic <= bit)));

  const acik = a => a.durum === 'Devam ediyor';
  const terminUyarili = a => { const d = aksiyonTerminDurumu(a); return !!d && d.seviye !== 'normal'; };
  const siralaAcik = (x, y) => ((x.bitis || '9999-12-31').localeCompare(y.bitis || '9999-12-31')) || (x.baslangic || '').localeCompare(y.baslangic || '');
  const siralaKapali = (x, y) => (x.baslangic || '').localeCompare(y.baslangic || '');

  const gruplar = [
    { ad: 'Açık Aksiyonlar', liste: tumu.filter(acik).sort(siralaAcik), kapali: false, goster: ['tum', 'acik'] },
    { ad: 'Termin Uyarısı Olan Açık Aksiyonlar', liste: tumu.filter(terminUyarili).sort(siralaAcik), kapali: false, goster: ['termin'] },
    { ad: 'Tamamlanan Aksiyonlar', liste: tumu.filter(a => a.durum === 'Tamamlandı').sort(siralaKapali), kapali: true, goster: ['tum', 'tamamlandi'] },
    { ad: 'İptal Edilen Aksiyonlar', liste: tumu.filter(a => a.durum === 'İptal').sort(siralaKapali), kapali: true, goster: ['tum', 'iptal'] }
  ].filter(g => g.goster.includes(kapsam));

  const kolonlar = ['Açılış Tarihi', 'Konu', 'Aksiyon / Eylem', 'Aksiyon Sorumlusu', 'Termin Tarihi', 'Tamamlanma Tarihi',
                    'Durum', 'Kapatma Nedeni', 'Termin Bilgisi', 'Açık Kalma (gün)', 'Kaynak'];
  const satirOlustur = (a, kapali) => {
    let terminBilgisi = '';
    let sure = '';
    if (!kapali) {
      if (a.bitis) {
        const d = aksiyonTerminDurumu(a);
        if (d) terminBilgisi = terminKalanMetni(d.kalan);
        else {
          const kalan = Math.round((new Date(a.bitis + 'T00:00:00').getTime() - bugun.getTime()) / 86400000);
          if (!isNaN(kalan)) terminBilgisi = terminKalanMetni(kalan);
        }
      } else terminBilgisi = 'Termin girilmemiş';
      sure = a.baslangic ? gunFarki(a.baslangic, '') : '';
    } else {
      if (a.durum === 'Tamamlandı' && a.tamamlanmaTarihi && a.bitis) {
        const fark = Math.round((new Date(a.tamamlanmaTarihi + 'T00:00:00').getTime() - new Date(a.bitis + 'T00:00:00').getTime()) / 86400000);
        terminBilgisi = fark <= 0 ? 'Zamanında' : `${fark} gün gecikmeli`;
      }
      sure = (a.baslangic && a.tamamlanmaTarihi) ? gunFarki(a.baslangic, a.tamamlanmaTarihi) : '-';
    }
    return [
      a.baslangic ? formatDateSimpleTR(a.baslangic) : '',
      a.konu || '',
      a.baslik + (a.aciklama ? ' — ' + a.aciklama : ''),
      a.sahibiId ? getPersonName(a.sahibiId) : '',
      a.bitis ? formatDateSimpleTR(a.bitis) : '',
      a.tamamlanmaTarihi ? formatDateSimpleTR(a.tamamlanmaTarihi) : '',
      a.durum,
      a.kapatmaNedeni || '',
      terminBilgisi,
      sure,
      aksiyonKaynakEtiketi(a)
    ];
  };

  const toplam = gruplar.reduce((s, g) => s + g.liste.length, 0);
  if (toplam === 0) {
    alert('Seçilen kapsam ve filtrelerde rapor için aksiyon bulunamadı.');
    return;
  }

  const tablolar = gruplar.map(g => ({
    baslik: `${g.ad} (${g.liste.length} kayıt)`,
    kolonlar,
    satirlar: g.liste.map(a => satirOlustur(a, g.kapali)),
    toplam: null
  }));
  if (kapsam === 'tum') {
    const gecikenAcik = tumu.filter(a => { const d = aksiyonTerminDurumu(a); return d && d.seviye === 'gecikti'; }).length;
    tablolar.unshift({
      baslik: 'Özet',
      kolonlar: ['Başlık', 'Adet'],
      satirlar: [...gruplar.map(g => [g.ad, g.liste.length]), ['Termini geçmiş açık aksiyon', gecikenAcik]],
      toplam: ['TOPLAM AKSİYON', toplam]
    });
  }

  const kapsamAdi = { tum: 'Tüm Aksiyonlar', acik: 'Açık Aksiyonlar', tamamlandi: 'Tamamlanan Aksiyonlar', iptal: 'İptal Edilen Aksiyonlar', termin: 'Termin Uyarısı Olan Aksiyonlar' }[kapsam];
  const filtreler = [sorumlu && `sorumlu: ${getPersonName(sorumlu)}`, bas && `açılış ≥ ${formatDateSimpleTR(bas)}`, bit && `açılış ≤ ${formatDateSimpleTR(bit)}`].filter(Boolean).join(', ');
  raporIndirVeyaYazdir({
    format,
    baslik: `Aksiyon Raporu — ${kapsamAdi}${filtreler ? ' (' + filtreler + ')' : ''}`,
    tablolar,
    altNot: 'Açık Kalma (gün): açık aksiyonlarda açılıştan bugüne; kapalı aksiyonlarda açılıştan tamamlanma tarihine kadar geçen gündür (tamamlanma tarihi bilinmeyen eski kayıtlarda "-"). Termin Bilgisi: açıklarda kalan/geciken gün; tamamlananlarda termine göre zamanında/gecikmeli durumu.',
    dosyaAdi: `aksiyon-raporu-${kapsam}-${todayStampForFile()}`
  });
}

function renderActions() {
  const acikTbody = document.getElementById('actionsTableBody');
  const kapaliTbody = document.getElementById('kapaliAksiyonlarTableBody');
  const kapaliBadge = document.getElementById('kapaliAksiyonSayisi');

  const acikAksiyonlar = state.actions.filter(a => a.durum === 'Devam ediyor');
  const kapaliAksiyonlar = state.actions.filter(a => a.durum !== 'Devam ediyor');

  const kapaliFiltreli = filtreKapaliAksiyonlar(kapaliAksiyonlar);
  kapaliFiltreSahibiDoldur();
  aksiyonRaporSorumluDoldur();

  if (kapaliBadge) {
    kapaliBadge.textContent = kapaliFiltreli.length === kapaliAksiyonlar.length
      ? kapaliAksiyonlar.length
      : `${kapaliFiltreli.length} / ${kapaliAksiyonlar.length}`;
  }

  if (acikAksiyonlar.length === 0) {
    acikTbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:#6b7280;">Açık aksiyon yok.</td></tr>`;
  } else {
    acikTbody.innerHTML = acikAksiyonlar.map(a => `
      <tr>
        <td>${a.baslangic ? formatDateSimpleTR(a.baslangic) : '-'}</td>
        <td>${a.konu ? escapeHtml(a.konu) : '<span style="color:#9ca3af;">-</span>'}</td>
        <td>${aksiyonEylemHucresi(a)}</td>
        <td>${a.sahibiId ? escapeHtml(getPersonName(a.sahibiId)) : '-'}</td>
        <td>${terminHucreHtml(a)}</td>
        <td>${a.tamamlanmaTarihi ? formatDateSimpleTR(a.tamamlanmaTarihi) : '<span style="color:#9ca3af;">-</span>'}</td>
        <td><span class="badge ${badgeClass(a.durum)}">${a.durum}</span></td>
        <td>
          <button class="icon-btn" data-edit="${a.id}">Düzenle</button>
          <button class="icon-btn danger" data-delete="${a.id}">Sil</button>
        </td>
      </tr>
    `).join('');
  }

  if (kapaliTbody) {
    if (kapaliAksiyonlar.length === 0) {
      kapaliTbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:#6b7280;">Henüz kapatılmış bir aksiyon yok.</td></tr>`;
    } else if (kapaliFiltreli.length === 0) {
      kapaliTbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:#6b7280;">Filtreye uyan kapalı aksiyon yok.</td></tr>`;
    } else {
      kapaliTbody.innerHTML = kapaliFiltreli.map(a => `
        <tr>
          <td>${a.baslangic ? formatDateSimpleTR(a.baslangic) : '-'}</td>
          <td>${a.konu ? escapeHtml(a.konu) : '<span style="color:#9ca3af;">-</span>'}</td>
          <td>${aksiyonEylemHucresi(a)}</td>
          <td>${a.sahibiId ? escapeHtml(getPersonName(a.sahibiId)) : '-'}</td>
          <td>${a.bitis ? formatDateSimpleTR(a.bitis) : '<span style="color:#9ca3af;">-</span>'}</td>
          <td>${a.tamamlanmaTarihi ? formatDateSimpleTR(a.tamamlanmaTarihi) : '<span style="color:#9ca3af;">-</span>'}</td>
          <td><span class="badge ${badgeClass(a.durum)}">${a.durum}</span></td>
          <td>${a.kapatmaNedeni ? escapeHtml(a.kapatmaNedeni) : '<em style="color:#9ca3af;">Belirtilmemiş</em>'}</td>
          <td>
            <button class="icon-btn" data-edit="${a.id}">Düzenle</button>
            <button class="icon-btn danger" data-delete="${a.id}">Sil</button>
          </td>
        </tr>
      `).join('');
    }
  }

  [acikTbody, kapaliTbody].forEach(tbody => {
    if (!tbody) return;
    tbody.querySelectorAll('[data-edit]').forEach(btn => {
      btn.addEventListener('click', () => startEditAction(btn.dataset.edit));
    });
    tbody.querySelectorAll('[data-delete]').forEach(btn => {
      btn.addEventListener('click', () => deleteAction(btn.dataset.delete));
    });
  });
}

function startEditAction(id) {
  const action = state.actions.find(a => a.id === id);
  if (!action) return;
  document.getElementById('actBaslangic').value = action.baslangic || '';
  document.getElementById('actKonu').value = action.konu || '';
  document.getElementById('actBaslik').value = action.baslik || '';
  fillPersonelSelect(document.getElementById('actSahibi'), action.sahibiId);
  document.getElementById('actBitis').value = action.bitis || '';
  document.getElementById('actDurum').value = action.durum || 'Devam ediyor';
  document.getElementById('actKapatmaNedeni').value = action.kapatmaNedeni || '';
  // Once mevcut tamamlanma tarihini yaz, sonra gorunurluk kuralini uygula
  const tamEl = document.getElementById('actTamamlanma');
  tamEl.value = action.tamamlanmaTarihi || '';
  updateKapatmaNedeniGorunurlugu();
  state.editingActionId = id;
  document.querySelector('#actionForm .btn-primary').textContent = 'Aksiyonu Güncelle';
  document.getElementById('actionForm').scrollIntoView({ behavior: 'smooth' });
}

async function deleteAction(id) {
  if (!confirm('Bu aksiyonu silmek istediğinize emin misiniz?')) return;
  await fetch(`/api/actions/${id}`, { method: 'DELETE' });
  loadActions();
}

// ================== PERSONEL BAZLI OZET: DONEM SECIMI + LISTELEME + DISA AKTARMA ==================
// Her personel icin Kaza, Ramak Kala, See Card, ASD, Sapma, Fazla Mesai, Eksik/Izinli
// (Teslimat), Izinli (gun) ve Raporlu (gun) degerlerini secilen donem icin listeler;
// gorunen liste Excel veya PDF olarak disa aktarilabilir.
const PERSONEL_OZET_KOLONLAR = [
  { key: 'kaza', baslik: 'Kaza' },
  { key: 'ramakKala', baslik: 'Ramak Kala' },
  { key: 'seeCard', baslik: 'See Card' },
  { key: 'asd', baslik: 'ASD' },
  { key: 'sapma', baslik: 'Sapma' },
  { key: 'fazlaMesaiSaat', baslik: 'Fazla Mesai (saat)' },
  { key: 'izinliGun', baslik: 'Eksik/İzinli (Teslimat)' },
  { key: 'izinGunKatilim', baslik: 'İzinli (gün)' },
  { key: 'raporGunKatilim', baslik: 'Raporlu (gün)' }
];

function personelOzetDonemEtiketi(donem) {
  if (donem === 'yil') return `${state.year} Yılı (Ocak–Aralık toplamı)`;
  if (donem === 'tum') return 'Tüm Zamanlar';
  return `${MONTHS_TR[state.month - 1]} ${state.year}`;
}

function personelOzetSatirlari() {
  const f = state.personelOzetFiltre;
  let satirlar;
  if (f.donem === 'ay') {
    satirlar = state.ozetPersonelAy || [];
  } else {
    const yil = f.donem === 'yil' ? String(state.year) : null;
    satirlar = (state.personelList || []).map(p => {
      const t = summarizePersonBreakdown(p.id, yil).totals;
      const k = summarizeKatilimBreakdown(p.id, yil);
      return { id: p.id, ad: p.ad, departman: p.departman || 'Belirtilmemiş', ...t, izinGunKatilim: k.izinGun, raporGunKatilim: k.raporGun };
    });
  }
  const q = (f.arama || '').trim().toLowerCase();
  return satirlar.filter(r => (!f.bolum || r.departman === f.bolum) && (!q || (r.ad || '').toLowerCase().includes(q)));
}

function personelOzetToplam(satirlar) {
  const t = {};
  PERSONEL_OZET_KOLONLAR.forEach(k => { t[k.key] = satirlar.reduce((s, r) => s + (Number(r[k.key]) || 0), 0); });
  return t;
}

function personelOzetTabloHtml(satirlar) {
  if (satirlar.length === 0) {
    return `<p style="color:#6b7280;">Filtreye uyan personel yok.</p>`;
  }
  const top = personelOzetToplam(satirlar);
  return `
    <div style="overflow-x:auto;">
    <table class="actions-table">
      <thead>
        <tr><th>Personel</th>${PERSONEL_OZET_KOLONLAR.map(k => `<th>${k.baslik}</th>`).join('')}</tr>
      </thead>
      <tbody>
        ${satirlar.map(r => `
          <tr class="${r.kaza > 0 ? 'row-alert' : ''}">
            <td><button type="button" class="person-name-link" data-person-detail="${r.id}">${escapeHtml(r.ad)}</button></td>
            ${PERSONEL_OZET_KOLONLAR.map(k => k.key === 'kaza'
              ? `<td class="${r.kaza > 0 ? 'cell-alert' : ''}">${r.kaza}${r.kaza > 0 ? ' ⚠' : ''}</td>`
              : `<td>${r[k.key]}</td>`).join('')}
          </tr>
        `).join('')}
        <tr class="ozet-total-row">
          <td>TOPLAM</td>${PERSONEL_OZET_KOLONLAR.map(k => `<td>${top[k.key]}</td>`).join('')}
        </tr>
      </tbody>
    </table>
    </div>`;
}

function personelOzetBlokHtml() {
  return `
    <div class="asd-sapma-filtre" style="margin-bottom:12px;">
      <div class="asd-sapma-filtre-row" style="gap:8px;">
        <button type="button" class="btn-small" id="personelOzetExcelBtn">⬇ Özet Excel</button>
        <button type="button" class="btn-small" id="personelOzetPdfBtn">🖨 Özet PDF</button>
      </div>
      <div class="asd-sapma-filtre-row" style="gap:8px;margin-top:10px;align-items:center;">
        <strong style="font-size:13px;color:var(--navy);">📋 Detaylı Rapor (gün gün, saat ve neden ile):</strong>
        <select id="personelDetayKategori">
          <option value="">Tüm başlıklar</option>
          ${PERSONEL_DETAY_KATEGORILER.map(k => `<option value="${k.key}">${k.ad}</option>`).join('')}
        </select>
        <button type="button" class="btn-small" id="personelDetayExcelBtn">⬇ Detaylı Excel</button>
        <button type="button" class="btn-small" id="personelDetayPdfBtn">🖨 Detaylı PDF</button>
      </div>
      <div class="category-hedef" style="margin:6px 0 0 0;padding:0;border:none;">Detaylı rapor, sayfanın üstündeki ay seçimine göre tüm personelin her kaydını tarihi, saati/günü ve nedeni (açıklaması) ile listeler.</div>
    </div>
    <div id="personelOzetTabloWrap">${personelOzetTabloHtml(personelOzetSatirlari())}</div>`;
}

function personelOzetTabloYenile() {
  const wrap = document.getElementById('personelOzetTabloWrap');
  if (!wrap) return;
  wrap.innerHTML = personelOzetTabloHtml(personelOzetSatirlari());
  wrap.querySelectorAll('[data-person-detail]').forEach(btn => {
    btn.addEventListener('click', () => openPersonDetailModal(btn.dataset.personDetail));
  });
}

function initPersonelOzetBlok() {
  if (!document.getElementById('personelOzetExcelBtn')) return; // blok yok (personel eklenmemis)
  // Donem / bolum / personel filtreleri kaldirildi: her zaman secili ay ve tum personel
  Object.assign(state.personelOzetFiltre, { donem: 'ay', bolum: '', arama: '' });
  document.getElementById('personelOzetExcelBtn').addEventListener('click', exportPersonelOzetExcel);
  document.getElementById('personelOzetPdfBtn').addEventListener('click', exportPersonelOzetPdf);
  document.getElementById('personelDetayExcelBtn').addEventListener('click', () => personelDetayRaporuCikar('excel'));
  document.getElementById('personelDetayPdfBtn').addEventListener('click', () => personelDetayRaporuCikar('pdf'));
}

// ================== PERSONEL DETAYLI RAPOR (gun gun / saat / neden) ==================
const PERSONEL_DETAY_KATEGORILER = [
  { key: 'kaza', ad: 'Kaza' },
  { key: 'ramakKala', ad: 'Ramak Kala' },
  { key: 'seeCard', ad: 'See Card' },
  { key: 'asd', ad: 'ASD' },
  { key: 'sapma', ad: 'Sapma' },
  { key: 'fazlaMesai', ad: 'Fazla Mesai (saat)' },
  { key: 'eksikIzinli', ad: 'Eksik/İzinli (Teslimat)' },
  { key: 'izinli', ad: 'İzinli (gün)' },
  { key: 'raporlu', ad: 'Raporlu (gün)' }
];

function isoGunEkle(iso, gun) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + gun);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Secilen donem icin her kaydi (tarih, saat/gun, tur/no, neden) ayri satir olarak toplar.
function personelDetayKayitlariTopla(donem, kategori) {
  const raw = state.allCategoryDataRaw || {};
  const katilim = state.allKatilimRaw || {};
  const ymSecili = `${state.year}-${String(state.month).padStart(2, '0')}`;
  const uygun = ym => donem === 'ay' ? ym === ymSecili : (donem === 'yil' ? ym.startsWith(state.year + '-') : true);
  const kayitlar = [];
  const ekle = (kat, personId, tarih, o) => {
    if (kategori && kategori !== kat) return;
    kayitlar.push(Object.assign({ kat, personId, tarih, saat: '', gun: '', tur: '', neden: '' }, o));
  };
  const gunleriGez = (veri, fn) => Object.entries(veri || {}).forEach(([ym, days]) => {
    if (!uygun(ym)) return;
    Object.entries(days || {}).forEach(([day, dd]) => fn(`${ym}-${String(day).padStart(2, '0')}`, dd || {}));
  });

  gunleriGez(raw.guvenlik, (tarih, dd) => {
    (dd.minor || []).forEach(it => ekle('kaza', it.personelId, tarih, { tur: 'Minör Kaza', neden: it.not || '' }));
    (dd['majör'] || []).forEach(it => ekle('kaza', it.personelId, tarih, { tur: 'Majör Kaza', neden: it.not || '' }));
    (dd.ramakKala || []).forEach(it => ekle('ramakKala', it.personelId, tarih, { neden: it.not || '' }));
    (dd.seeCard || []).forEach(it => ekle('seeCard', it.personelId, tarih, { neden: it.not || '' }));
  });
  gunleriGez(raw.kalite, (tarih, dd) => {
    (dd.asd || []).forEach(it => ekle('asd', it.personelId, tarih, { tur: it.numara ? 'No: ' + it.numara : '', neden: it.not || '' }));
    (dd.sapma || []).forEach(it => ekle('sapma', it.personelId, tarih, { tur: it.numara ? 'No: ' + it.numara : '', neden: it.not || '' }));
  });
  gunleriGez(raw.verimlilik, (tarih, dd) => {
    (dd.fazlaMesai || []).forEach(it => ekle('fazlaMesai', it.personelId, tarih, { saat: Number(it.saat) || 0, neden: it.not || '' }));
    (dd.izinliPersonel || []).forEach(it => ekle('eksikIzinli', it.personelId, tarih, { neden: it.not || '' }));
  });
  gunleriGez(katilim, (tarih, dd) => {
    Object.entries(dd).forEach(([pid, entry]) => {
      if (getKatilimDurum(entry) !== 'izinli') return;
      const ex = getKatilimExtra(entry);
      const toplam = ex.izinGun + ex.raporGun;
      const tur = KATILIM_IZIN_TURU_ETIKET[ex.izinTuru] || 'Tam Gün';
      const surec = (ex.izinTuru === 'tam_gun' && toplam > 1)
        ? ` · ${formatDateSimpleTR(tarih)} → ${formatDateSimpleTR(isoGunEkle(tarih, toplam - 1))}` : '';
      if (ex.izinGun > 0) ekle('izinli', pid, tarih, { gun: ex.izinGun, tur: tur + surec, neden: ex.aciklama });
      if (ex.raporGun > 0) ekle('raporlu', pid, tarih, { gun: ex.raporGun, tur: tur + surec, neden: ex.aciklama });
    });
  });
  return kayitlar;
}

async function personelDetayRaporuCikar(format) {
  const f = state.personelOzetFiltre;
  const kategori = document.getElementById('personelDetayKategori').value;
  const kategoriAdi = kategori ? PERSONEL_DETAY_KATEGORILER.find(k => k.key === kategori).ad : '';
  const gorunenIdler = new Set(personelOzetSatirlari().map(r => r.id));
  const personelSirasi = (state.personelList || []).filter(p => gorunenIdler.has(p.id));
  const siraNo = {}; personelSirasi.forEach((p, i) => { siraNo[p.id] = i; });
  const katSira = {}; PERSONEL_DETAY_KATEGORILER.forEach((k, i) => { katSira[k.key] = i; });
  const katAd = {}; PERSONEL_DETAY_KATEGORILER.forEach(k => { katAd[k.key] = k.ad; });

  const kayitlar = personelDetayKayitlariTopla(f.donem, kategori)
    .filter(k => siraNo[k.personId] !== undefined)
    .sort((x, y) => (siraNo[x.personId] - siraNo[y.personId]) || (katSira[x.kat] - katSira[y.kat]) || x.tarih.localeCompare(y.tarih));

  if (kayitlar.length === 0) {
    alert('Seçilen dönem ve filtrelerde detaylı rapor için kayıt bulunamadı.');
    return;
  }

  const etiket = personelOzetDonemEtiketi(f.donem);
  const baslik = `Personel Detaylı Raporu — ${etiket}${kategoriAdi ? ' — ' + kategoriAdi : ''}${f.bolum ? ' — ' + f.bolum : ''}`;
  const kolonlar = ['Kategori', 'Tarih', 'Saat', 'Gün', 'Tür / No / Süre', 'Nedeni / Açıklama'];
  const satir = k => [katAd[k.kat], formatDateSimpleTR(k.tarih), k.saat === '' ? '' : k.saat, k.gun === '' ? '' : k.gun, k.tur, k.neden];

  // Kisi bazli toplamlar (sayi; fazla mesai saat; izin/rapor gun)
  const toplamKolonlari = PERSONEL_DETAY_KATEGORILER.filter(k => !kategori || k.key === kategori);
  const toplamSatirlari = personelSirasi.map(p => {
    const kendi = kayitlar.filter(k => k.personId === p.id);
    if (kendi.length === 0) return null;
    return [p.ad, p.departman || 'Belirtilmemiş', ...toplamKolonlari.map(k => {
      const l = kendi.filter(x => x.kat === k.key);
      if (k.key === 'fazlaMesai') return l.reduce((s, x) => s + (Number(x.saat) || 0), 0);
      if (k.key === 'izinli' || k.key === 'raporlu') return l.reduce((s, x) => s + (Number(x.gun) || 0), 0);
      return l.length;
    })];
  }).filter(Boolean);
  const toplamTablosu = {
    baslik: 'Kişi Bazlı Toplamlar (adet; Fazla Mesai = saat; İzinli/Raporlu = gün)',
    kolonlar: ['Personel', 'Bölüm / Görev Yeri', ...toplamKolonlari.map(k => k.ad)],
    satirlar: toplamSatirlari,
    toplam: ['TOPLAM', '', ...toplamKolonlari.map((_, i) => toplamSatirlari.reduce((s, r) => s + (Number(r[i + 2]) || 0), 0))]
  };

  let tablolar;
  if (format === 'excel') {
    // Excel: filtrelenebilir tek duz liste
    tablolar = [{
      baslik: 'Detaylı Kayıt Listesi',
      kolonlar: ['Personel', 'Bölüm / Görev Yeri', ...kolonlar],
      satirlar: kayitlar.map(k => {
        const p = personelSirasi[siraNo[k.personId]];
        return [p.ad, p.departman || 'Belirtilmemiş', ...satir(k)];
      }),
      toplam: null
    }, toplamTablosu];
  } else {
    // PDF: her personel icin ayri baslik + tablo
    tablolar = personelSirasi.map(p => {
      const kendi = kayitlar.filter(k => k.personId === p.id);
      if (kendi.length === 0) return null;
      const mesai = kendi.filter(k => k.kat === 'fazlaMesai').reduce((s, k) => s + (Number(k.saat) || 0), 0);
      return {
        baslik: `${p.ad} — ${p.departman || 'Belirtilmemiş'} (${kendi.length} kayıt${mesai ? `, toplam ${mesai} saat fazla mesai` : ''})`,
        kolonlar,
        satirlar: kendi.map(satir),
        toplam: null
      };
    }).filter(Boolean);
    tablolar.push(toplamTablosu);
  }

  raporIndirVeyaYazdir({
    format, baslik, tablolar,
    altNot: 'Her satır, ilgili günde girilen tek bir kayıttır. Nedeni / Açıklama, kayıt girilirken yazılan nottur; not girilmemişse boş görünür.',
    dosyaAdi: `personel-detay-${f.donem}-${kategori || 'tum'}-${todayStampForFile()}`
  });
}

// ---- Rapor ust bilgisi: Ayarlar > Kurumsal Kimlik > Firma Logosu ----
// PDF/yazdirma sayfalarinin sol ustunde firma logosu gosterilir. Excel (.xls) dosyalari
// resim tasiyamadigi icin ayni yerde (sol ust) firma adi yazilir.
function raporLogoHtml() {
  const logo = (state.ayarlar && state.ayarlar.logoBase64) || '';
  if (!logo) return '';
  return `<img src="${logo}" alt="Firma Logosu" style="display:block;max-height:60px;max-width:240px;margin:0 0 10px 0;">`;
}

function raporExcelFirmaHtml() {
  const ad = ((state.ayarlar && state.ayarlar.firmaAdi) || '').trim();
  return ad ? `<p style="font-size:14px;"><b>${escapeHtml(ad)}</b></p>` : '';
}

// Logo gibi resimler yuklenmeden yazdirma penceresi acilmasin
function raporYazdirResimleriBekle(win) {
  const bekle = Array.from(win.document.images).map(img =>
    img.complete ? Promise.resolve() : new Promise(res => { img.onload = img.onerror = res; }));
  Promise.all(bekle).then(() => setTimeout(() => { win.print(); }, 200));
}

// Detay tablolarini Excel (.xls) olarak indirir veya yazdirma (PDF) penceresinde acar
function raporIndirVeyaYazdir({ format, baslik, tablolar, altNot, dosyaAdi }) {
  const govde = tablolar.map(katilimRaporTabloHtml).join('');
  const olusturma = new Date().toLocaleString('tr-TR');
  if (format === 'excel') {
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="UTF-8"></head>
      <body>
        ${raporExcelFirmaHtml()}<h1 style="font-size:16px;">${escapeHtml(baslik)}</h1>
        <p>Oluşturulma: ${olusturma}</p>
        ${govde}
        <p>${escapeHtml(altNot || '')}</p>
      </body></html>`;
    const blob = new Blob(['\ufeff' + html], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${dosyaAdi}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return;
  }
  const win = window.open('', '_blank');
  if (!win) { alert('PDF için yeni pencere açılamadı. Tarayıcınızın açılır pencere engelleyicisini kontrol edin.'); return; }
  win.document.write(`<html>
    <head>
      <meta charset="UTF-8">
      <title>${escapeHtml(baslik)}</title>
      <style>
        @page { size: A4 landscape; margin: 10mm; }
        body { font-family: Arial, sans-serif; color: #1b2a4a; }
        h1 { font-size: 18px; margin: 0 0 4px 0; }
        h2 { page-break-after: avoid; }
        p { font-size: 12px; color: #6b7280; margin: 0 0 8px 0; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 6px; }
        th, td { border: 1px solid #d1d5db; padding: 5px 7px; font-size: 12px; text-align: left; vertical-align: top; }
        th { background: #f3f4f6; }
        tr { page-break-inside: avoid; }
      </style>
    </head>
    <body>
      ${raporLogoHtml()}<h1>${escapeHtml(baslik)}</h1>
      <p>Oluşturulma: ${olusturma}</p>
      ${govde}
      <p style="margin-top:12px;">${escapeHtml(altNot || '')}</p>
    </body>
    </html>`);
  win.document.close();
  win.focus();
  raporYazdirResimleriBekle(win);
}

// Disa aktarilan tablo: ekrandaki liste + Bolum/Gorev Yeri sutunu + TOPLAM satiri
function personelOzetDisaAktarmaTablosu() {
  const satirlar = personelOzetSatirlari();
  const top = personelOzetToplam(satirlar);
  const baslik = `<tr><th>Personel</th><th>Bölüm / Görev Yeri</th>${PERSONEL_OZET_KOLONLAR.map(k => `<th>${k.baslik}</th>`).join('')}</tr>`;
  const govde = satirlar.map(r => `<tr><td>${escapeHtml(r.ad)}</td><td>${escapeHtml(r.departman || '')}</td>${PERSONEL_OZET_KOLONLAR.map(k => `<td>${r[k.key]}</td>`).join('')}</tr>`).join('');
  const toplam = `<tr><td><b>TOPLAM</b></td><td></td>${PERSONEL_OZET_KOLONLAR.map(k => `<td><b>${top[k.key]}</b></td>`).join('')}</tr>`;
  return { satirSayisi: satirlar.length, kolonSayisi: PERSONEL_OZET_KOLONLAR.length + 2, baslik, govde, toplam };
}

function exportPersonelOzetExcel() {
  const t = personelOzetDisaAktarmaTablosu();
  const etiket = personelOzetDonemEtiketi(state.personelOzetFiltre.donem);
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="UTF-8"></head>
    <body>
      ${raporExcelFirmaHtml()}
      <table border="1">
        <thead>
          <tr><th colspan="${t.kolonSayisi}">Personel Bazlı Özet — ${escapeHtml(etiket)}</th></tr>
          ${t.baslik}
        </thead>
        <tbody>${t.govde || `<tr><td colspan="${t.kolonSayisi}">Kayıt yok</td></tr>`}${t.satirSayisi ? t.toplam : ''}</tbody>
      </table>
    </body>
    </html>`;
  const blob = new Blob(['\ufeff' + html], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `personel-ozet-${state.personelOzetFiltre.donem}-${todayStampForFile()}.xls`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function exportPersonelOzetPdf() {
  const t = personelOzetDisaAktarmaTablosu();
  const etiket = personelOzetDonemEtiketi(state.personelOzetFiltre.donem);
  const win = window.open('', '_blank');
  if (!win) { alert('PDF için yeni pencere açılamadı. Tarayıcınızın açılır pencere engelleyicisini kontrol edin.'); return; }
  win.document.write(`<html>
    <head>
      <meta charset="UTF-8">
      <title>Personel Bazlı Özet</title>
      <style>
        @page { size: A4 landscape; margin: 12mm; }
        body { font-family: Arial, sans-serif; color: #1b2a4a; }
        h1 { font-size: 18px; margin: 0 0 4px 0; }
        p { font-size: 12px; color: #6b7280; margin: 0 0 12px 0; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #d1d5db; padding: 6px 8px; font-size: 12px; text-align: left; }
        th { background: #f3f4f6; }
        td:not(:first-child):not(:nth-child(2)), th:not(:first-child):not(:nth-child(2)) { text-align: center; }
      </style>
    </head>
    <body>
      ${raporLogoHtml()}<h1>Personel Bazlı Özet — ${escapeHtml(etiket)}</h1>
      <p>Oluşturulma: ${new Date().toLocaleString('tr-TR')} — ${t.satirSayisi} personel</p>
      <table>
        <thead>${t.baslik}</thead>
        <tbody>${t.govde || `<tr><td colspan="${t.kolonSayisi}" style="text-align:center;">Kayıt yok</td></tr>`}${t.satirSayisi ? t.toplam : ''}</tbody>
      </table>
    </body>
    </html>`);
  win.document.close();
  win.focus();
  raporYazdirResimleriBekle(win);
}

// ================== ASD / SAPMA KAYITLARI (Ozet sayfasi: filtre + disa aktarma) ==================
// Bu kayitlar Gunluk Takip > Kalite bolumunde bir ASD/Sapma'ya numara
// girildiginde sunucu tarafinda otomatik olusturulur (bkz. server.js,
// /api/data/kalite/.../:day POST route'u). Veri renderOzet() icinde
// /api/asd-sapma'dan cekilir; burada sadece Ozet sayfasindaki filtrelenebilir/
// disa aktarilabilir blogun HTML'i ve etkilesimleri var.

function asdSapmaDurum(kayit) {
  const baglı = (state.actions || []).find(a => a.id === kayit.aksiyonId);
  if (!baglı) return 'acik';
  return baglı.durum === 'Devam ediyor' ? 'acik' : 'kapali';
}

function getFilteredAsdSapmaKayitlari(turDurumOverride) {
  // turDurumOverride verilirse (detayli rapor) tur/durum secimi onun yerine gecer; tarih/numara/hammadde/parti filtreleri aynen uygulanir
  const f = turDurumOverride ? Object.assign({}, state.asdSapmaFiltre, turDurumOverride) : state.asdSapmaFiltre;
  return (state.asdSapmaKayitlari || []).filter(k => {
    const tur = k.tur === 'sapma' ? 'sapma' : 'asd';
    if (!f.tur[tur]) return false;
    if (!f.durum[asdSapmaDurum(k)]) return false;
    if (f.baslangic && (!k.tarih || k.tarih < f.baslangic)) return false;
    if (f.bitis && (!k.tarih || k.tarih > f.bitis)) return false;
    if (f.numara && f.numara.trim()) {
      const q = f.numara.trim().toLowerCase();
      if (!(k.numara || '').toLowerCase().includes(q)) return false;
    }
    if (f.hammaddeAdi && f.hammaddeAdi.trim()) {
      const q = f.hammaddeAdi.trim().toLowerCase();
      if (!(k.hammaddeAdi || '').toLowerCase().includes(q)) return false;
    }
    if (f.partiNo && f.partiNo.trim()) {
      const q = f.partiNo.trim().toLowerCase();
      if (!(k.partiNo || '').toLowerCase().includes(q)) return false;
    }
    return true;
  }).slice().sort((a, b) => (b.tarih || '').localeCompare(a.tarih || ''));
}

function asdSapmaRowsHtml(kayitlar) {
  if (kayitlar.length === 0) {
    return `<tr><td colspan="10" style="text-align:center;color:#6b7280;">Filtreye uyan bir ASD/Sapma kaydı yok.</td></tr>`;
  }
  return kayitlar.map(k => {
    const baglıAksiyon = (state.actions || []).find(a => a.id === k.aksiyonId);
    return `
    <tr>
      <td><button type="button" class="asd-sapma-numara-link" data-asd-sapma-detay="${k.id}">${escapeHtml(k.numara || '(numarasız)')}</button></td>
      <td>${k.tur === 'sapma' ? 'Sapma' : 'ASD'}</td>
      <td>${k.personelId ? escapeHtml(getPersonName(k.personelId)) : '-'}</td>
      <td>${k.tarih ? formatDateSimpleTR(k.tarih) : ''}</td>
      <td>${k.hammaddeAdi ? escapeHtml(k.hammaddeAdi) : '<em style="color:#9ca3af;">Belirtilmemiş</em>'}</td>
      <td>${k.partiNo ? escapeHtml(k.partiNo) : '<em style="color:#9ca3af;">Belirtilmemiş</em>'}</td>
      <td>${k.neden ? escapeHtml(k.neden) : '<em style="color:#9ca3af;">Belirtilmemiş</em>'}</td>
      <td>${k.kapatmaNedeni ? escapeHtml(k.kapatmaNedeni) : '<em style="color:#9ca3af;">-</em>'}</td>
      <td>${baglıAksiyon ? `<span class="badge ${badgeClass(baglıAksiyon.durum)}">${baglıAksiyon.durum}</span>` : '<span style="color:#9ca3af;">-</span>'}</td>
      <td><button type="button" class="icon-btn danger" data-del-asd-sapma="${k.id}">Sil</button></td>
    </tr>
  `;
  }).join('');
}

function asdSapmaBlokHtml() {
  const f = state.asdSapmaFiltre;
  return `
    <div class="category-hedef" style="margin-top:0;">
      Günlük Takip → Kalite bölümünde bir ASD veya Sapma eklenirken bir numara
      girilirse, buraya otomatik olarak bir kayıt düşer ve Aksiyonlar listesine
      bağlı bir aksiyon açılır. Numaraya tıklayarak tüm detayları (bağlı
      aksiyonun güncel durumu dahil) görebilir, hammadde parti no bilgisini
      sonradan girebilir/güncelleyebilirsiniz.
    </div>
    <details class="ozet-details" style="margin-bottom:14px;">
      <summary>Filtrele ve Dışa Aktar</summary>
      <div class="asd-sapma-filtre">
        <div class="asd-sapma-filtre-row">
          <label class="asd-sapma-check"><input type="checkbox" id="asdSapmaFiltreAsd" ${f.tur.asd ? 'checked' : ''}> ASD</label>
          <label class="asd-sapma-check"><input type="checkbox" id="asdSapmaFiltreSapma" ${f.tur.sapma ? 'checked' : ''}> Sapma</label>
          <label class="asd-sapma-check"><input type="checkbox" id="asdSapmaFiltreAcik" ${f.durum.acik ? 'checked' : ''}> Açık</label>
          <label class="asd-sapma-check"><input type="checkbox" id="asdSapmaFiltreKapali" ${f.durum.kapali ? 'checked' : ''}> Kapalı</label>
        </div>
        <div class="form-row">
          <label>Tarih Aralığı (Başlangıç)
            <input type="date" id="asdSapmaFiltreBaslangic" value="${f.baslangic || ''}">
          </label>
          <label>Tarih Aralığı (Bitiş)
            <input type="date" id="asdSapmaFiltreBitis" value="${f.bitis || ''}">
          </label>
          <label>Numara Ara
            <input type="text" id="asdSapmaFiltreNumara" placeholder="örn. 2026-014" value="${escapeHtml(f.numara || '')}">
          </label>
        </div>
        <div class="form-row">
          <label>Hammadde Adı Ara
            <input type="text" id="asdSapmaFiltreHammadde" placeholder="örn. Laktoz" value="${escapeHtml(f.hammaddeAdi || '')}">
          </label>
          <label>Hammadde Parti No Ara
            <input type="text" id="asdSapmaFiltreParti" placeholder="örn. PN-2026-0456" value="${escapeHtml(f.partiNo || '')}">
          </label>
        </div>
        <div class="asd-sapma-export-row">
          <button type="button" class="btn-small" id="asdSapmaExcelBtn">⬇ Excel İndir</button>
          <button type="button" class="btn-small" id="asdSapmaPdfBtn">⬇ PDF İndir</button>
          <button type="button" class="icon-btn danger" id="asdSapmaYetimTemizleBtn" title="Kayıt defterinden silinmiş ama Personel Bazlı Özet'te sayılmaya devam eden eski ASD/Sapma öğelerini temizler.">🧹 Yetim Kayıtları Temizle</button>
        </div>
        <div class="asd-sapma-export-row" style="margin-top:10px;align-items:center;">
          <strong style="font-size:13px;color:var(--navy);">📋 Detaylı Rapor:</strong>
          <select id="asdSapmaDetayKategori">
            <option value="tumu">Tüm başlıklar (Açık/Kapalı ASD + Açık/Kapalı Sapma)</option>
            <option value="acikAsd">Açık ASD'ler</option>
            <option value="kapaliAsd">Kapalı ASD'ler</option>
            <option value="acikSapma">Açık Sapmalar</option>
            <option value="kapaliSapma">Kapalı Sapmalar</option>
          </select>
          <button type="button" class="btn-small" id="asdSapmaDetayExcelBtn">⬇ Detaylı Excel</button>
          <button type="button" class="btn-small" id="asdSapmaDetayPdfBtn">🖨 Detaylı PDF</button>
        </div>
        <div class="category-hedef" style="margin:6px 0 0 0;padding:0;border:none;">Detaylı rapor her kaydı açıklamaları, aksiyon sorumlusu, termin, kapatma nedeni ve süre bilgisiyle listeler. Yukarıdaki Tarih Aralığı, Numara, Hammadde ve Parti No filtrelerini uygular; ASD/Sapma ve Açık/Kapalı seçimi yerine buradaki başlık seçimi kullanılır.</div>
      </div>
    </details>
    <table class="actions-table">
      <thead>
        <tr>
          <th>Numara</th>
          <th>Tür</th>
          <th>Açan</th>
          <th>Tarih</th>
          <th>Hammadde Adı</th>
          <th>Hammadde Parti No</th>
          <th>Açma Nedeni</th>
          <th>Kapatma Nedeni</th>
          <th>Bağlı Aksiyon Durumu</th>
          <th>İşlem</th>
        </tr>
      </thead>
      <tbody id="asdSapmaKayitlariTableBody">${asdSapmaRowsHtml(getFilteredAsdSapmaKayitlari())}</tbody>
    </table>
  `;
}

function renderAsdSapmaTableBodyOnly() {
  const tbody = document.getElementById('asdSapmaKayitlariTableBody');
  if (!tbody) return;
  const filtreli = getFilteredAsdSapmaKayitlari();
  tbody.innerHTML = asdSapmaRowsHtml(filtreli);
  const badge = document.querySelector('#asdSapmaKayitlariDetails summary .ozet-count-badge');
  if (badge) badge.textContent = filtreli.length;
}

function initAsdSapmaBlok() {
  const f = state.asdSapmaFiltre;
  const asdChk = document.getElementById('asdSapmaFiltreAsd');
  if (!asdChk) return; // blok DOM'da yoksa (baska sayfadaysak) hicbir sey yapma
  const sapmaChk = document.getElementById('asdSapmaFiltreSapma');
  const acikChk = document.getElementById('asdSapmaFiltreAcik');
  const kapaliChk = document.getElementById('asdSapmaFiltreKapali');
  const baslangicInput = document.getElementById('asdSapmaFiltreBaslangic');
  const bitisInput = document.getElementById('asdSapmaFiltreBitis');
  const numaraInput = document.getElementById('asdSapmaFiltreNumara');
  const hammaddeInput = document.getElementById('asdSapmaFiltreHammadde');
  const partiInput = document.getElementById('asdSapmaFiltreParti');
  const excelBtn = document.getElementById('asdSapmaExcelBtn');
  const pdfBtn = document.getElementById('asdSapmaPdfBtn');
  const tbody = document.getElementById('asdSapmaKayitlariTableBody');

  asdChk.addEventListener('change', () => { f.tur.asd = asdChk.checked; renderAsdSapmaTableBodyOnly(); });
  sapmaChk.addEventListener('change', () => { f.tur.sapma = sapmaChk.checked; renderAsdSapmaTableBodyOnly(); });
  acikChk.addEventListener('change', () => { f.durum.acik = acikChk.checked; renderAsdSapmaTableBodyOnly(); });
  kapaliChk.addEventListener('change', () => { f.durum.kapali = kapaliChk.checked; renderAsdSapmaTableBodyOnly(); });
  baslangicInput.addEventListener('change', () => { f.baslangic = baslangicInput.value; renderAsdSapmaTableBodyOnly(); });
  bitisInput.addEventListener('change', () => { f.bitis = bitisInput.value; renderAsdSapmaTableBodyOnly(); });
  numaraInput.addEventListener('input', () => { f.numara = numaraInput.value; renderAsdSapmaTableBodyOnly(); });
  hammaddeInput.addEventListener('input', () => { f.hammaddeAdi = hammaddeInput.value; renderAsdSapmaTableBodyOnly(); });
  partiInput.addEventListener('input', () => { f.partiNo = partiInput.value; renderAsdSapmaTableBodyOnly(); });

  excelBtn.addEventListener('click', exportAsdSapmaExcel);
  pdfBtn.addEventListener('click', exportAsdSapmaPdf);
  document.getElementById('asdSapmaDetayExcelBtn').addEventListener('click', () => asdSapmaDetayRaporuCikar('excel'));
  document.getElementById('asdSapmaDetayPdfBtn').addEventListener('click', () => asdSapmaDetayRaporuCikar('pdf'));

  const yetimBtn = document.getElementById('asdSapmaYetimTemizleBtn');
  if (yetimBtn) yetimBtn.addEventListener('click', temizleYetimAsdSapma);

  // Tbody icerigi filtre degistiginde yeniden yazildigi icin dinleyiciyi
  // satirlara degil, hep ayakta kalan tbody elemanina (event delegation) bagliyoruz.
  if (tbody) {
    tbody.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-del-asd-sapma]');
      if (delBtn) { deleteAsdSapmaKayit(delBtn.dataset.delAsdSapma); return; }

      const detayBtn = e.target.closest('[data-asd-sapma-detay]');
      if (detayBtn) { openAsdSapmaDetayModal(detayBtn.dataset.asdSapmaDetay); }
    });
  }
}

function openAsdSapmaDetayModal(id) {
  const k = (state.asdSapmaKayitlari || []).find(x => x.id === id);
  if (!k) return;
  const baglıAksiyon = (state.actions || []).find(a => a.id === k.aksiyonId);

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal-box">
      <div class="modal-header">
        <h3>${k.tur === 'sapma' ? 'Sapma' : 'ASD'} #${escapeHtml(k.numara || '(numarasız)')}</h3>
        <button class="modal-close" type="button">✕</button>
      </div>
      <div class="modal-body">
        <div class="person-total-row">Tür: <strong>${k.tur === 'sapma' ? 'Sapma' : 'ASD'}</strong></div>
        <div class="person-total-row">Açan: <strong>${k.personelId ? escapeHtml(getPersonName(k.personelId)) : '-'}</strong></div>
        <div class="person-total-row">Tarih: <strong>${k.tarih ? formatDateSimpleTR(k.tarih) : '-'}</strong></div>

        <label class="modal-field" style="margin-top:12px;">
          <span>Hammadde Adı</span>
          <input type="text" id="asdSapmaDetayHammadde" value="${escapeHtml(k.hammaddeAdi || '')}" placeholder="örn. Laktoz">
        </label>
        <label class="modal-field">
          <span>Hammadde Parti No</span>
          <input type="text" id="asdSapmaDetayPartiNo" value="${escapeHtml(k.partiNo || '')}" placeholder="örn. PN-2026-0456">
        </label>
        <label class="modal-field">
          <span>Açma Nedeni</span>
          <textarea id="asdSapmaDetayNeden" rows="3" placeholder="Açma nedeni">${escapeHtml(k.neden || '')}</textarea>
        </label>
        <div id="asdSapmaDetayKaydetDurum" style="font-size:12.5px;min-height:16px;"></div>
        <button type="button" class="btn-small" id="asdSapmaDetayKaydetBtn">Kaydet</button>

        <div class="modal-field-group-label" style="margin-top:18px;">Bağlı Aksiyon</div>
        ${baglıAksiyon ? `
          <div class="person-total-row">Başlık: <strong>${escapeHtml(baglıAksiyon.baslik || '')}</strong></div>
          <div class="person-total-row">Durum: <span class="badge ${badgeClass(baglıAksiyon.durum)}">${escapeHtml(baglıAksiyon.durum || '')}</span></div>
          <div class="person-total-row">Sahibi: <strong>${baglıAksiyon.sahibiId ? escapeHtml(getPersonName(baglıAksiyon.sahibiId)) : '-'}</strong></div>
          <div class="person-total-row">Başlangıç: <strong>${baglıAksiyon.baslangic ? formatDateSimpleTR(baglıAksiyon.baslangic) : '-'}</strong></div>
          <div class="person-total-row">Bitiş: <strong>${baglıAksiyon.bitis ? formatDateSimpleTR(baglıAksiyon.bitis) : '-'}</strong></div>
          <div class="person-total-row">Açıklama: <strong>${baglıAksiyon.aciklama ? escapeHtml(baglıAksiyon.aciklama) : '<em style="color:#9ca3af;">Belirtilmemiş</em>'}</strong></div>
          <div class="person-total-row">Kapatma Nedeni: <strong>${baglıAksiyon.kapatmaNedeni ? escapeHtml(baglıAksiyon.kapatmaNedeni) : '<em style="color:#9ca3af;">Aksiyon henüz kapatılmadı</em>'}</strong></div>
        ` : `<p style="color:#9ca3af;font-size:13px;">Bağlı bir aksiyon bulunamadı (ayrıca silinmiş olabilir).</p>`}
      </div>
      <div class="modal-footer">
        <span></span>
        <button type="button" class="btn-primary" id="asdSapmaDetayKapatBtn">Kapat</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const close = () => overlay.remove();
  overlay.querySelector('.modal-close').addEventListener('click', close);
  overlay.querySelector('#asdSapmaDetayKapatBtn').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

  const kaydetBtn = overlay.querySelector('#asdSapmaDetayKaydetBtn');
  kaydetBtn.addEventListener('click', async () => {
    const hammaddeAdi = overlay.querySelector('#asdSapmaDetayHammadde').value.trim();
    const partiNo = overlay.querySelector('#asdSapmaDetayPartiNo').value.trim();
    const neden = overlay.querySelector('#asdSapmaDetayNeden').value.trim();
    const durumEl = overlay.querySelector('#asdSapmaDetayKaydetDurum');
    kaydetBtn.disabled = true;
    kaydetBtn.textContent = 'Kaydediliyor…';
    try {
      const res = await fetch(`/api/asd-sapma/${k.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hammaddeAdi, partiNo, neden })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Kaydedilemedi.');
      k.hammaddeAdi = hammaddeAdi;
      k.partiNo = partiNo;
      k.neden = neden;
      durumEl.textContent = '✓ Kaydedildi.';
      durumEl.style.color = '#1e7d2e';
      renderAsdSapmaTableBodyOnly();
    } catch (err) {
      durumEl.textContent = '⚠ ' + err.message;
      durumEl.style.color = '#b91c1c';
    } finally {
      kaydetBtn.disabled = false;
      kaydetBtn.textContent = 'Kaydet';
    }
  });
}

async function deleteAsdSapmaKayit(id) {
  if (!confirm('Bu ASD/Sapma kaydını silmek istediğinize emin misiniz? (Bağlı aksiyon, Aksiyonlar listesinde kalmaya devam eder; onu silmek isterseniz ayrıca oradan silmeniz gerekir.)')) return;
  const res = await fetch(`/api/asd-sapma/${id}`, { method: 'DELETE' });
  if (!res.ok) {
    alert('Kayıt silinemedi. Bu işlem için admin yetkisi gerekiyor.');
    return;
  }
  // Kaynak gundeki ogenin de silinmis olabilecegi (Personel Bazli Ozet
  // sayimini etkiler) icin sadece tabloyu degil, tum Ozet sayfasini
  // yeniden yukluyoruz.
  await renderOzet();
}

async function temizleYetimAsdSapma() {
  if (!confirm('Kayıt defterinden silinmiş ama Günlük Takip → Kalite verisinde hâlâ duran (ve bu yüzden Personel Bazlı Özet\'te sayılmaya devam eden) eski ASD/Sapma öğeleri taranıp silinecek. Devam edilsin mi?')) return;
  const btn = document.getElementById('asdSapmaYetimTemizleBtn');
  const eskiMetin = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = 'Taranıyor…'; }
  try {
    const res = await fetch('/api/asd-sapma/yetim-temizle', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Temizlik başarısız oldu.');
    if (data.temizlenenSayisi > 0) {
      alert(`${data.temizlenenSayisi} adet yetim ASD/Sapma öğesi temizlendi:\n\n${data.detaylar.join('\n')}`);
    } else {
      alert('Temizlenecek bir şey bulunamadı — tüm ASD/Sapma öğeleri kayıt defteriyle uyumlu.');
    }
    await renderOzet();
  } catch (err) {
    alert('⚠ ' + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = eskiMetin; }
  }
}

function todayStampForFile() {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// ---- ASD / Sapma DETAYLI RAPOR (acik/kapali ayri basliklar, aciklama + aksiyon + sure bilgisiyle) ----
const ASD_SAPMA_DETAY_BASLIKLARI = [
  { key: 'acikAsd', ad: "Açık ASD'ler", tur: 'asd', durum: 'acik' },
  { key: 'kapaliAsd', ad: "Kapalı ASD'ler", tur: 'asd', durum: 'kapali' },
  { key: 'acikSapma', ad: 'Açık Sapmalar', tur: 'sapma', durum: 'acik' },
  { key: 'kapaliSapma', ad: 'Kapalı Sapmalar', tur: 'sapma', durum: 'kapali' }
];

function asdSapmaDetayRaporuCikar(format) {
  const secim = document.getElementById('asdSapmaDetayKategori').value;
  const baslikTanimlari = ASD_SAPMA_DETAY_BASLIKLARI.filter(b => secim === 'tumu' || b.key === secim);
  const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
  const gunFarki = (basIso, bitIso) => {
    const x = new Date(basIso + 'T00:00:00'), y = bitIso ? new Date(bitIso + 'T00:00:00') : bugun;
    if (isNaN(x.getTime()) || isNaN(y.getTime())) return '';
    return Math.max(0, Math.round((y.getTime() - x.getTime()) / 86400000));
  };

  const kolonlar = ['Numara', 'Tür', 'Açan', 'Kayıt Tarihi', 'Hammadde Adı', 'Hammadde Parti No', 'Açma Nedeni',
                    'Aksiyon Sorumlusu', 'Termin Tarihi', 'Aksiyon Durumu', 'Kapanış (Tamamlanma) Tarihi', 'Kapatma Nedeni', 'Süre (gün)'];
  let toplamKayit = 0;
  const ozet = [];
  const tablolar = baslikTanimlari.map(b => {
    const kayitlar = getFilteredAsdSapmaKayitlari({
      tur: { asd: b.tur === 'asd', sapma: b.tur === 'sapma' },
      durum: { acik: b.durum === 'acik', kapali: b.durum === 'kapali' }
    }).slice().sort((x, y) => (x.tarih || '').localeCompare(y.tarih || '')); // en eski kayit ustte
    toplamKayit += kayitlar.length;
    const satirlar = kayitlar.map(k => {
      const ak = (state.actions || []).find(x => x.id === k.aksiyonId);
      const kapali = b.durum === 'kapali';
      const sure = k.tarih ? gunFarki(k.tarih, kapali ? (ak && ak.tamamlanmaTarihi) : '') : '';
      return [
        k.numara || '(numarasız)',
        b.tur === 'sapma' ? 'Sapma' : 'ASD',
        k.personelId ? getPersonName(k.personelId) : '-',
        k.tarih ? formatDateSimpleTR(k.tarih) : '',
        k.hammaddeAdi || '',
        k.partiNo || '',
        k.neden || '',
        ak && ak.sahibiId ? getPersonName(ak.sahibiId) : '',
        ak && ak.bitis ? formatDateSimpleTR(ak.bitis) : '',
        ak ? ak.durum : 'Bağlı aksiyon yok',
        ak && ak.tamamlanmaTarihi ? formatDateSimpleTR(ak.tamamlanmaTarihi) : '',
        k.kapatmaNedeni || (ak && ak.kapatmaNedeni) || '',
        sure === '' ? '' : (kapali && !(ak && ak.tamamlanmaTarihi) ? '-' : sure)
      ];
    });
    ozet.push([b.ad, kayitlar.length]);
    return { baslik: `${b.ad} (${kayitlar.length} kayıt)`, kolonlar, satirlar, toplam: null };
  });

  if (toplamKayit === 0) {
    alert('Seçilen başlık ve filtrelerde detaylı rapor için kayıt bulunamadı.');
    return;
  }
  if (secim === 'tumu') {
    tablolar.unshift({ baslik: 'Özet', kolonlar: ['Başlık', 'Kayıt Sayısı'], satirlar: ozet, toplam: ['TOPLAM', toplamKayit] });
  }

  const f = state.asdSapmaFiltre;
  const filtreNotu = [f.baslangic && `başlangıç ${formatDateSimpleTR(f.baslangic)}`, f.bitis && `bitiş ${formatDateSimpleTR(f.bitis)}`,
                      f.numara && `numara "${f.numara}"`, f.hammaddeAdi && `hammadde "${f.hammaddeAdi}"`, f.partiNo && `parti no "${f.partiNo}"`].filter(Boolean).join(', ');
  const baslik = `ASD / Sapma Detaylı Raporu — ${secim === 'tumu' ? 'Tüm Başlıklar' : baslikTanimlari[0].ad}`;
  raporIndirVeyaYazdir({
    format,
    baslik: filtreNotu ? `${baslik} (filtre: ${filtreNotu})` : baslik,
    tablolar,
    altNot: 'Süre (gün): açık kayıtlarda kayıt tarihinden bugüne; kapalı kayıtlarda kayıt tarihinden aksiyonun tamamlanma tarihine kadar geçen gündür (tamamlanma tarihi bilinmeyen eski kapalı kayıtlarda "-"). Açma Nedeni, ASD/Sapma eklenirken yazılan nottur.',
    dosyaAdi: `asd-sapma-detay-${secim}-${todayStampForFile()}`
  });
}

function exportAsdSapmaExcel() {
  const kayitlar = getFilteredAsdSapmaKayitlari();
  const rows = kayitlar.map(k => {
    const baglıAksiyon = (state.actions || []).find(a => a.id === k.aksiyonId);
    return `<tr>
      <td>${escapeHtml(k.numara || '')}</td>
      <td>${k.tur === 'sapma' ? 'Sapma' : 'ASD'}</td>
      <td>${k.personelId ? escapeHtml(getPersonName(k.personelId)) : ''}</td>
      <td>${k.tarih ? formatDateSimpleTR(k.tarih) : ''}</td>
      <td>${escapeHtml(k.hammaddeAdi || '')}</td>
      <td>${escapeHtml(k.partiNo || '')}</td>
      <td>${escapeHtml(k.neden || '')}</td>
      <td>${escapeHtml(k.kapatmaNedeni || '')}</td>
      <td>${baglıAksiyon ? escapeHtml(baglıAksiyon.durum) : ''}</td>
    </tr>`;
  }).join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="UTF-8"></head>
    <body>
      ${raporExcelFirmaHtml()}
      <table border="1">
        <thead><tr><th>Numara</th><th>Tür</th><th>Açan</th><th>Tarih</th><th>Hammadde Adı</th><th>Hammadde Parti No</th><th>Açma Nedeni</th><th>Kapatma Nedeni</th><th>Bağlı Aksiyon Durumu</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="9">Kayıt yok</td></tr>'}</tbody>
      </table>
    </body>
    </html>`;
  const blob = new Blob(['\ufeff' + html], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `asd-sapma-kayitlari-${todayStampForFile()}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function exportAsdSapmaPdf() {
  const kayitlar = getFilteredAsdSapmaKayitlari();
  const rows = kayitlar.map(k => {
    const baglıAksiyon = (state.actions || []).find(a => a.id === k.aksiyonId);
    return `<tr>
      <td>${escapeHtml(k.numara || '')}</td>
      <td>${k.tur === 'sapma' ? 'Sapma' : 'ASD'}</td>
      <td>${k.personelId ? escapeHtml(getPersonName(k.personelId)) : '-'}</td>
      <td>${k.tarih ? formatDateSimpleTR(k.tarih) : ''}</td>
      <td>${escapeHtml(k.hammaddeAdi || '-')}</td>
      <td>${escapeHtml(k.partiNo || '-')}</td>
      <td>${escapeHtml(k.neden || '-')}</td>
      <td>${escapeHtml(k.kapatmaNedeni || '-')}</td>
      <td>${baglıAksiyon ? escapeHtml(baglıAksiyon.durum) : '-'}</td>
    </tr>`;
  }).join('');
  const win = window.open('', '_blank');
  if (!win) { alert('PDF için yeni pencere açılamadı. Tarayıcınızın açılır pencere engelleyicisini kontrol edin.'); return; }
  win.document.write(`<html>
    <head>
      <meta charset="UTF-8">
      <title>ASD / Sapma Kayıtları</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; color: #1b2a4a; }
        h1 { font-size: 18px; margin-bottom: 4px; }
        p { font-size: 12px; color: #6b7280; margin-top: 0; }
        table { width: 100%; border-collapse: collapse; margin-top: 14px; }
        th, td { border: 1px solid #d1d5db; padding: 6px 8px; font-size: 12px; text-align: left; }
        th { background: #f3f4f6; }
      </style>
    </head>
    <body>
      ${raporLogoHtml()}<h1>ASD / Sapma Kayıtları</h1>
      <p>Oluşturulma: ${new Date().toLocaleString('tr-TR')} — ${kayitlar.length} kayıt</p>
      <table>
        <thead><tr><th>Numara</th><th>Tür</th><th>Açan</th><th>Tarih</th><th>Hammadde Adı</th><th>Hammadde Parti No</th><th>Açma Nedeni</th><th>Kapatma Nedeni</th><th>Bağlı Aksiyon Durumu</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="9" style="text-align:center;">Kayıt yok</td></tr>'}</tbody>
      </table>
    </body>
    </html>`);
  win.document.close();
  win.focus();
  raporYazdirResimleriBekle(win);
}

function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'app-toast';
  toast.textContent = '✓ ' + message;
  document.body.appendChild(toast);
  setTimeout(() => toast.classList.add('app-toast-visible'), 10);
  setTimeout(() => {
    toast.classList.remove('app-toast-visible');
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str == null ? '' : String(str);
  return div.innerHTML;
}

// ================== ORGANIZASYON SEMASI ==================

function renderOrganizasyon() {
  const container = document.getElementById('grid-organizasyon');
  const bolumSorumlusu = state.personelList.find(p => p.unvan === 'Bölüm Sorumlusu');

  // 2. kademe: Kalite Kontrol Uzmanı / Vardiya Sorumlusu (Bolum Sorumlusu'nun dogrudan altinda, tek basina)
  const ikinciKademeUnvan = UNVAN_LIST[1];
  // 3. kademe: kalan 5 unvan, ikinci kademenin altina yayilir
  const ucuncuKademeUnvanlar = UNVAN_LIST.slice(2);

  const headHtml = bolumSorumlusu
    ? `${personAvatarHtml(bolumSorumlusu, 56)}<div class="org-name">${escapeHtml(bolumSorumlusu.ad)}</div><div class="org-title">${escapeHtml(bolumSorumlusu.unvan)}</div>`
    : `<div class="org-name" style="opacity:.6;">Bölüm sorumlusu atanmadı</div><div class="org-title">Personel sekmesinden bir kişiye "Bölüm Sorumlusu" unvanı verin</div>`;

  const ikinciKademeKisiler = state.personelList.filter(p => p.unvan === ikinciKademeUnvan);
  const ikinciKademeHtml = `
    <div class="org-tier org-tier-mid">
      <div class="org-tier-title">${ikinciKademeUnvan}</div>
      <div class="org-tier-people">
        ${ikinciKademeKisiler.length
          ? ikinciKademeKisiler.map(p => `<div class="org-person">${personAvatarHtml(p, 28)}<span>${escapeHtml(p.ad)}</span></div>`).join('')
          : `<div class="org-person org-person-empty">—</div>`}
      </div>
    </div>`;

  const ucuncuKademeHtml = ucuncuKademeUnvanlar.map(unvan => {
    const kisiler = state.personelList.filter(p => p.unvan === unvan);
    return `
      <div class="org-tier">
        <div class="org-tier-title">${unvan}</div>
        <div class="org-tier-people">
          ${kisiler.length
            ? kisiler.map(p => `<div class="org-person">${personAvatarHtml(p, 28)}<span>${escapeHtml(p.ad)}</span></div>`).join('')
            : `<div class="org-person org-person-empty">—</div>`}
        </div>
      </div>`;
  }).join('');

  container.innerHTML = `
    <div class="category-card">
      <h2 class="category-title">${state.ayarlar.bolumAdi ? escapeHtml(state.ayarlar.bolumAdi) : 'Organizasyon Şeması'}</h2>
      <div class="category-hedef">Personellerin unvanı "Personel" sekmesinden atanır; şema otomatik güncellenir.</div>

      <div class="org-chart">
        <div class="org-head-box">${headHtml}</div>
        <div class="org-connector"></div>
        <div class="org-tier-row org-tier-row-mid">${ikinciKademeHtml}</div>
        <div class="org-connector"></div>
        <div class="org-tier-row">${ucuncuKademeHtml}</div>
      </div>
    </div>
  `;
}

// ================== AYARLAR (GORUNUM / KURUMSAL) ==================

async function loadAyarlar() {
  const res = await fetch('/api/ayarlar');
  state.ayarlar = await res.json();
  applyAyarlar();
  fillAyarlarForm();
}

function applyAyarlar() {
  const a = state.ayarlar || {};
  const root = document.documentElement;
  if (a.accentColor) root.style.setProperty('--navy', a.accentColor);
  if (a.bgColor) root.style.setProperty('--bg', a.bgColor);

  // sayfa genisligi
  const widthMap = { dar: '860px', normal: '1200px', genis: 'none' };
  root.style.setProperty('--page-max-width', widthMap[a.pageWidth] || 'none');

  // kose yuvarlakligi
  const radiusMap = { keskin: '4px', normal: '12px', oval: '22px' };
  root.style.setProperty('--radius', radiusMap[a.radius] || '12px');

  // golge acik/kapali
  document.body.classList.toggle('no-shadow', a.shadows === false);

  // kompakt gorunum
  document.body.classList.toggle('compact-mode', !!a.compact);

  if (a.bgImageBase64) {
    document.body.style.backgroundImage = `url(${a.bgImageBase64})`;
    document.body.style.backgroundSize = 'cover';
    document.body.style.backgroundAttachment = 'fixed';
  } else {
    document.body.style.backgroundImage = 'none';
  }

  const logoEl = document.getElementById('topbarLogo');
  if (a.logoBase64) {
    logoEl.src = a.logoBase64;
    logoEl.style.display = 'block';
  } else {
    logoEl.style.display = 'none';
  }

  const titleEl = document.getElementById('topbarTitle');
  titleEl.textContent = a.firmaAdi ? `${a.firmaAdi} — WCT Yönetim Panosu` : 'WCT Günlük Yönetim Panosu';

  const subtitleEl = document.getElementById('topbarSubtitle');
  if (a.bolumAdi) {
    subtitleEl.textContent = a.bolumAdi;
    subtitleEl.style.display = 'block';
  } else {
    subtitleEl.style.display = 'none';
  }
}

function fillAyarlarForm() {
  const a = state.ayarlar || {};
  document.getElementById('setFirmaAdi').value = a.firmaAdi || '';
  document.getElementById('setBolumAdi').value = a.bolumAdi || '';
  document.getElementById('setAccentColor').value = a.accentColor || '#1b2a4a';
  document.getElementById('setBgColor').value = a.bgColor || '#f2f4f7';
  document.getElementById('setPageWidth').value = a.pageWidth || 'genis';
  document.getElementById('setRadius').value = a.radius || 'normal';
  document.getElementById('setShadows').checked = a.shadows !== false;
  document.getElementById('setCompact').checked = !!a.compact;

  const cc = a.categoryColors || {};
  const ccMap = {
    setColorGuvenlik: cc.guvenlik || '#2563eb',
    setColorKalite: cc.kalite || '#7c3aed',
    setColorTeslimat: cc.teslimat || '#0d9488',
    setColorVerimlilik: cc.verimlilik || '#ea580c',
    setColorKalibrasyon: cc.kalibrasyon || '#475569'
  };
  Object.entries(ccMap).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.value = val;
  });

  const logoPreview = document.getElementById('logoPreview');
  const clearLogoBtn = document.getElementById('clearLogoBtn');
  if (a.logoBase64) {
    logoPreview.src = a.logoBase64;
    logoPreview.style.display = 'inline-block';
    clearLogoBtn.style.display = 'inline-block';
  } else {
    logoPreview.style.display = 'none';
    clearLogoBtn.style.display = 'none';
  }

  const bgPreview = document.getElementById('bgPreview');
  const clearBgBtn = document.getElementById('clearBgBtn');
  if (a.bgImageBase64) {
    bgPreview.src = a.bgImageBase64;
    bgPreview.style.display = 'inline-block';
    clearBgBtn.style.display = 'inline-block';
  } else {
    bgPreview.style.display = 'none';
    clearBgBtn.style.display = 'none';
  }
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function initAyarlarForm() {
  const form = document.getElementById('ayarlarForm');
  if (!form) {
    console.error('[initAyarlarForm] #ayarlarForm bulunamadi — Ayarlar formu HTML\'de eksik olabilir.');
    return;
  }
  let pendingLogo = undefined;   // undefined = degistirilmedi, null = kaldirildi, string = yeni
  let pendingBgImage = undefined;

  const logoFileEl = document.getElementById('setLogoFile');
  const bgFileEl = document.getElementById('setBgImageFile');
  const clearLogoBtn = document.getElementById('clearLogoBtn');
  const clearBgBtn = document.getElementById('clearBgBtn');

  if (logoFileEl) {
    logoFileEl.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      pendingLogo = await fileToBase64(file);
      document.getElementById('logoPreview').src = pendingLogo;
      document.getElementById('logoPreview').style.display = 'inline-block';
      if (clearLogoBtn) clearLogoBtn.style.display = 'inline-block';
    });
  }

  if (bgFileEl) {
    bgFileEl.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      pendingBgImage = await fileToBase64(file);
      document.getElementById('bgPreview').src = pendingBgImage;
      document.getElementById('bgPreview').style.display = 'inline-block';
      if (clearBgBtn) clearBgBtn.style.display = 'inline-block';
    });
  }

  if (clearLogoBtn) {
    clearLogoBtn.addEventListener('click', () => {
      pendingLogo = null;
      document.getElementById('logoPreview').style.display = 'none';
      clearLogoBtn.style.display = 'none';
      if (logoFileEl) logoFileEl.value = '';
    });
  }

  if (clearBgBtn) {
    clearBgBtn.addEventListener('click', () => {
      pendingBgImage = null;
      document.getElementById('bgPreview').style.display = 'none';
      clearBgBtn.style.display = 'none';
      if (bgFileEl) bgFileEl.value = '';
    });
  }

  const saveBtn = document.getElementById('ayarlarKaydetBtn');
  if (!saveBtn) return;

  saveBtn.addEventListener('click', async () => {
    const getVal = (id, fallback) => {
      const el = document.getElementById(id);
      return el ? el.value : fallback;
    };
    const getChecked = (id, fallback) => {
      const el = document.getElementById(id);
      return el ? el.checked : fallback;
    };

    const payload = {
      firmaAdi: getVal('setFirmaAdi', '').trim(),
      bolumAdi: getVal('setBolumAdi', '').trim(),
      accentColor: getVal('setAccentColor', '#1b2a4a'),
      bgColor: getVal('setBgColor', '#f2f4f7'),
      pageWidth: getVal('setPageWidth', 'genis'),
      radius: getVal('setRadius', 'normal'),
      shadows: getChecked('setShadows', true),
      compact: getChecked('setCompact', false),
      categoryColors: {
        guvenlik: getVal('setColorGuvenlik', '#2563eb'),
        kalite: getVal('setColorKalite', '#7c3aed'),
        teslimat: getVal('setColorTeslimat', '#0d9488'),
        verimlilik: getVal('setColorVerimlilik', '#ea580c'),
        kalibrasyon: getVal('setColorKalibrasyon', '#475569')
      }
    };
    if (pendingLogo !== undefined) payload.logoBase64 = pendingLogo || '';
    if (pendingBgImage !== undefined) payload.bgImageBase64 = pendingBgImage || '';

    const originalText = saveBtn.textContent;
    saveBtn.textContent = 'Kaydediliyor…';
    saveBtn.disabled = true;

    try {
      const res = await fetch('/api/ayarlar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status}: ${text}`);
      }
      state.ayarlar = await res.json();
      console.log('[Ayarlar] kaydedildi:', state.ayarlar);
      applyAyarlar();
      pendingLogo = undefined;
      pendingBgImage = undefined;
      showToast('Ayarlar başarıyla kaydedildi.');
    } catch (err) {
      console.error('[Ayarlar] kayıt hatası:', err);
      alert('Ayarlar kaydedilemedi. Sunucu bağlantısını kontrol edin.\n\nHata: ' + err.message);
    } finally {
      saveBtn.textContent = originalText || 'Ayarları Kaydet';
      saveBtn.disabled = false;
    }
  });
}

// ================== SAYFA SIRALAMASI (GUNLUK TAKIP / OZET) ==================

const SIRALAMA_ETIKETLERI = {
  guvenlik: 'Güvenlik (G)',
  kalite: 'Kalite (K)',
  teslimat: 'Teslimat (T)',
  verimlilik: 'Verimlilik (V)',
  kalibrasyon: 'Kalibrasyonlar',
  notlar: 'Notlar / Görevler',
  asdSapma: 'ASD / Sapma Kayıtları',
  ekipmanAriza: 'Arızalı/Eksik Ekipmanlar',
  personel: 'Personel Bazlı Özet',
  kaza: 'Kaza / Ramak Kala Olay Detayları',
  skt: 'SKT / Süre Takibi',
  aksiyonlar: 'Açık Aksiyonlar'
};

function renderSiralamaList(containerId, field) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const list = (state.ayarlar && state.ayarlar[field]) || [];
  container.innerHTML = list.map((key, idx) => `
    <div class="siralama-item">
      <span class="siralama-item-label">${idx + 1}. ${SIRALAMA_ETIKETLERI[key] || key}</span>
      <div class="siralama-item-buttons">
        <button type="button" class="btn-small" data-siralama-up="${field}:${idx}" ${idx === 0 ? 'disabled' : ''}>▲ Yukarı</button>
        <button type="button" class="btn-small" data-siralama-down="${field}:${idx}" ${idx === list.length - 1 ? 'disabled' : ''}>▼ Aşağı</button>
      </div>
    </div>
  `).join('');

  container.querySelectorAll('[data-siralama-up]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [f, idxStr] = btn.dataset.siralamaUp.split(':');
      moveSiralamaItem(f, Number(idxStr), -1);
    });
  });
  container.querySelectorAll('[data-siralama-down]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [f, idxStr] = btn.dataset.siralamaDown.split(':');
      moveSiralamaItem(f, Number(idxStr), 1);
    });
  });
}

async function moveSiralamaItem(field, index, direction) {
  const list = (state.ayarlar[field] || []).slice();
  const newIndex = index + direction;
  if (newIndex < 0 || newIndex >= list.length) return;
  [list[index], list[newIndex]] = [list[newIndex], list[index]];

  try {
    const res = await fetch('/api/ayarlar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [field]: list })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.ayarlar = await res.json();
  } catch (err) {
    console.error('[Sıralama] kayıt hatası:', err);
    alert('Sıralama kaydedilemedi. Sunucu bağlantısını kontrol edin.');
    return;
  }

  renderSiralamaListleri();

  // ilgili sayfa acikken degisikligi aninda yansit
  if (state.category === 'gunluk' && field === 'gunlukSiralama') {
    applyGunlukSiralama();
  } else if (state.category === 'ozet' && (field === 'ozetUstSiralama' || field === 'ozetKartSiralama')) {
    renderOzet();
  }
}

function renderSiralamaListleri() {
  renderSiralamaList('siralamaGunlukList', 'gunlukSiralama');
  renderSiralamaList('siralamaOzetUstList', 'ozetUstSiralama');
  renderSiralamaList('siralamaOzetKartList', 'ozetKartSiralama');
}

// Gunluk Takip sayfasindaki 5 kart-panelin gorsel sirasini state.ayarlar.gunlukSiralama'ya gore ayarlar
function applyGunlukSiralama() {
  const siralama = (state.ayarlar && state.ayarlar.gunlukSiralama) || ['guvenlik', 'kalite', 'teslimat', 'verimlilik', 'kalibrasyon'];
  siralama.forEach((cat, idx) => {
    const el = document.getElementById('subgrid-' + cat);
    if (el) el.style.order = idx;
  });
}

// ================== AYARLAR > EKIPMAN EKLE / CIKAR (sadece admin) ==================
// Ekipmanlar Gunluk Takip > Kalibrasyonlar'da listelenir ve Gunluk Takip >
// Verimlilik'te "Arızalı/Eksik Ekipman" secimi icin kullanilir.

async function loadEkipmanlar() {
  try {
    const res = await fetch('/api/ekipmanlar');
    if (!res.ok) return state.ekipmanlar;
    const data = await res.json();
    state.ekipmanlar = Array.isArray(data) ? data : [];
  } catch (err) {
    console.error('[loadEkipmanlar] Ekipmanlar alınamadı:', err);
  }
  return state.ekipmanlar;
}

// Bir ariza ogesi/kaydi icin ekipman etiketi. Ekipman sonradan silinmis veya
// degistirilmis olsa bile kayit kendi icindeki kopyayi (ekipmanAd/Numara) tasir.
function ekipmanEtiketi(item) {
  const canli = (state.ekipmanlar || []).find(e => e.id === item.ekipmanId);
  const ad = canli ? canli.ad : (item.ekipmanAd || '(silinmiş ekipman)');
  const no = canli ? canli.numara : (item.ekipmanNumara || '');
  return no ? `${ad} (${no})` : ad;
}

function renderEkipmanTable() {
  const tbody = document.getElementById('ekipmanTableBody');
  if (!tbody) return;
  const liste = state.ekipmanlar || [];
  if (liste.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#6b7280;">Henüz ekipman eklenmedi.</td></tr>`;
    return;
  }
  tbody.innerHTML = liste.map(e => `
    <tr>
      <td>${escapeHtml(e.ad)}</td>
      <td>${escapeHtml(e.numara)}</td>
      <td>${escapeHtml(e.marka)}</td>
      <td>${e.kalibrasyonTakip !== false ? '<strong style="color:#1e7d2e;">Evet</strong>' : '<span style="color:#9ca3af;">Hayır</span>'}</td>
      <td>
        <button type="button" class="icon-btn" data-ekipman-edit="${e.id}">Düzenle</button>
        <button type="button" class="icon-btn danger" data-ekipman-delete="${e.id}">Çıkar</button>
      </td>
    </tr>
  `).join('');
  tbody.querySelectorAll('[data-ekipman-edit]').forEach(btn => {
    btn.addEventListener('click', () => startEditEkipman(btn.dataset.ekipmanEdit));
  });
  tbody.querySelectorAll('[data-ekipman-delete]').forEach(btn => {
    btn.addEventListener('click', () => deleteEkipman(btn.dataset.ekipmanDelete));
  });
}

function resetEkipmanForm() {
  const form = document.getElementById('ekipmanForm');
  if (form) form.reset();
  state.editingEkipmanId = null;
  const kalChk = document.getElementById('ekpKalTakip');
  if (kalChk) kalChk.checked = false;
  const submitBtn = document.getElementById('ekipmanSubmitBtn');
  if (submitBtn) submitBtn.textContent = 'Ekipman Ekle';
  const iptalBtn = document.getElementById('ekipmanIptalBtn');
  if (iptalBtn) iptalBtn.style.display = 'none';
}

function startEditEkipman(id) {
  const e = (state.ekipmanlar || []).find(x => x.id === id);
  if (!e) return;
  document.getElementById('ekpAd').value = e.ad || '';
  document.getElementById('ekpNumara').value = e.numara || '';
  document.getElementById('ekpMarka').value = e.marka || '';
  document.getElementById('ekpKalTakip').checked = e.kalibrasyonTakip !== false;
  state.editingEkipmanId = id;
  document.getElementById('ekipmanSubmitBtn').textContent = 'Ekipmanı Güncelle';
  document.getElementById('ekipmanIptalBtn').style.display = '';
  document.getElementById('ekipmanForm').scrollIntoView({ behavior: 'smooth' });
}

async function deleteEkipman(id) {
  const e = (state.ekipmanlar || []).find(x => x.id === id);
  if (!e) return;
  if (!confirm(`"${e.ad} (${e.numara})" ekipmanını çıkarmak istediğinize emin misiniz?\n\nGeçmiş arıza kayıtları ve geçmiş kalibrasyon günleri silinmez; ancak bu ekipman artık Kalibrasyonlar ve Verimlilik ekranlarında listelenmez.`)) return;
  const res = await fetch(`/api/ekipmanlar/${id}`, { method: 'DELETE' });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    alert('⚠ ' + (data.error || 'Ekipman çıkarılamadı.'));
    return;
  }
  if (state.editingEkipmanId === id) resetEkipmanForm();
  await loadEkipmanlar();
  renderEkipmanTable();
  showToast('Ekipman çıkarıldı.');
}

function initEkipmanForm() {
  const form = document.getElementById('ekipmanForm');
  if (!form) { console.error('[initEkipmanForm] #ekipmanForm bulunamadi'); return; }

  const iptalBtn = document.getElementById('ekipmanIptalBtn');
  if (iptalBtn) iptalBtn.addEventListener('click', resetEkipmanForm);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      ad: document.getElementById('ekpAd').value.trim(),
      numara: document.getElementById('ekpNumara').value.trim(),
      marka: document.getElementById('ekpMarka').value.trim(),
      kalibrasyonTakip: document.getElementById('ekpKalTakip').checked
    };
    if (!payload.ad || !payload.numara || !payload.marka) {
      alert('Ekipman adı, ekipman numarası ve markası zorunludur.');
      return;
    }
    const duzenleme = !!state.editingEkipmanId;
    const submitBtn = document.getElementById('ekipmanSubmitBtn');
    submitBtn.disabled = true;
    try {
      const res = await fetch(duzenleme ? `/api/ekipmanlar/${state.editingEkipmanId}` : '/api/ekipmanlar', {
        method: duzenleme ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Ekipman kaydedilemedi.');
      resetEkipmanForm();
      await loadEkipmanlar();
      renderEkipmanTable();
      showToast(duzenleme ? 'Ekipman güncellendi.' : 'Ekipman eklendi.');
    } catch (err) {
      alert('⚠ ' + err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });

  renderEkipmanTable();
}

// ================== ARIZALI / EKSIK EKIPMANLAR (Ozet sayfasi) ==================
// Kayitlar Gunluk Takip > Verimlilik'te "Arızalı/Eksik Ekipman" girildiginde
// sunucu tarafinda otomatik olusur (bkz. server.js POST /api/data/...) ve
// Aksiyonlar'da bagli bir aksiyon acilir. Acik/Kapali durumu, ASD/Sapma ile
// ayni mantikla bagli aksiyonun durumundan turetilir.

function ekipmanArizaDurum(kayit) {
  const baglı = (state.actions || []).find(a => a.id === kayit.aksiyonId);
  if (!baglı) return 'acik';
  return baglı.durum === 'Devam ediyor' ? 'acik' : 'kapali';
}

function getFilteredEkipmanArizaKayitlari() {
  const f = state.ekipmanArizaFiltre;
  return (state.ekipmanArizaKayitlari || []).filter(k => {
    if (!f.durum[ekipmanArizaDurum(k)]) return false;
    if (f.baslangic && (!k.tarih || k.tarih < f.baslangic)) return false;
    if (f.bitis && (!k.tarih || k.tarih > f.bitis)) return false;
    if (f.arama && f.arama.trim()) {
      const q = f.arama.trim().toLowerCase();
      const hay = `${ekipmanEtiketi(k)} ${k.ekipmanMarka || ''} ${k.arizaKodu || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).slice().sort((a, b) => (b.tarih || '').localeCompare(a.tarih || ''));
}

function ekipmanArizaRowsHtml(kayitlar) {
  if (kayitlar.length === 0) {
    return `<tr><td colspan="10" style="text-align:center;color:#6b7280;">Filtreye uyan bir arızalı/eksik ekipman kaydı yok.</td></tr>`;
  }
  return kayitlar.map(k => {
    const baglıAksiyon = (state.actions || []).find(a => a.id === k.aksiyonId);
    const canli = (state.ekipmanlar || []).find(e => e.id === k.ekipmanId);
    return `
    <tr>
      <td>${escapeHtml(canli ? canli.ad : (k.ekipmanAd || '(silinmiş ekipman)'))}</td>
      <td>${escapeHtml(canli ? canli.numara : (k.ekipmanNumara || ''))}</td>
      <td>${escapeHtml(canli ? canli.marka : (k.ekipmanMarka || ''))}</td>
      <td><button type="button" class="asd-sapma-numara-link" data-ekipman-ariza-detay="${k.id}">${escapeHtml(k.arizaKodu || '(kodsuz)')}</button></td>
      <td>${k.tarih ? formatDateSimpleTR(k.tarih) : ''}</td>
      <td>${k.personelId ? escapeHtml(getPersonName(k.personelId)) : '-'}</td>
      <td>${k.aciklama ? escapeHtml(k.aciklama) : '<em style="color:#9ca3af;">Belirtilmemiş</em>'}</td>
      <td>${k.kapatmaNedeni ? escapeHtml(k.kapatmaNedeni) : '<em style="color:#9ca3af;">-</em>'}</td>
      <td>${baglıAksiyon ? `<span class="badge ${badgeClass(baglıAksiyon.durum)}">${escapeHtml(baglıAksiyon.durum)}</span>` : '<span style="color:#9ca3af;">-</span>'}</td>
      <td><button type="button" class="icon-btn danger" data-del-ekipman-ariza="${k.id}">Sil</button></td>
    </tr>`;
  }).join('');
}

function ekipmanArizaBlokHtml() {
  const f = state.ekipmanArizaFiltre;
  return `
    <div class="category-hedef" style="margin-top:0;">
      Günlük Takip → Verimlilik bölümünde bir arızalı/eksik ekipman girilip
      arıza kodu verildiğinde buraya otomatik olarak bir kayıt düşer ve
      Aksiyonlar listesine bağlı bir aksiyon açılır. Arıza koduna tıklayarak
      detayları görebilir, durumu (açık/kapalı) ve kapatma nedenini buradan
      yönetebilirsiniz.
    </div>
    <details class="ozet-details" style="margin-bottom:14px;">
      <summary>Filtrele</summary>
      <div class="asd-sapma-filtre">
        <div class="asd-sapma-filtre-row">
          <label class="asd-sapma-check"><input type="checkbox" id="ekpArizaFiltreAcik" ${f.durum.acik ? 'checked' : ''}> Açık</label>
          <label class="asd-sapma-check"><input type="checkbox" id="ekpArizaFiltreKapali" ${f.durum.kapali ? 'checked' : ''}> Kapalı</label>
        </div>
        <div class="form-row">
          <label>Tarih Aralığı (Başlangıç)
            <input type="date" id="ekpArizaFiltreBaslangic" value="${f.baslangic || ''}">
          </label>
          <label>Tarih Aralığı (Bitiş)
            <input type="date" id="ekpArizaFiltreBitis" value="${f.bitis || ''}">
          </label>
          <label>Ekipman / Arıza Kodu Ara
            <input type="text" id="ekpArizaFiltreArama" placeholder="örn. Terazi veya ARZ-01" value="${escapeHtml(f.arama || '')}">
          </label>
        </div>
      </div>
    </details>
    <div style="overflow-x:auto;">
    <table class="actions-table">
      <thead>
        <tr>
          <th>Ekipman</th>
          <th>Ekipman No</th>
          <th>Marka</th>
          <th>Arıza Kodu</th>
          <th>Tarih</th>
          <th>Sorumlu</th>
          <th>Açıklama</th>
          <th>Kapatma Nedeni</th>
          <th>Bağlı Aksiyon Durumu</th>
          <th>İşlem</th>
        </tr>
      </thead>
      <tbody id="ekipmanArizaTableBody">${ekipmanArizaRowsHtml(getFilteredEkipmanArizaKayitlari())}</tbody>
    </table>
    </div>
  `;
}

function renderEkipmanArizaTableBodyOnly() {
  const tbody = document.getElementById('ekipmanArizaTableBody');
  if (!tbody) return;
  const filtreli = getFilteredEkipmanArizaKayitlari();
  tbody.innerHTML = ekipmanArizaRowsHtml(filtreli);
  const badge = document.querySelector('#ekipmanArizaDetails summary .ozet-count-badge');
  if (badge) badge.textContent = filtreli.length;
}

function initEkipmanArizaBlok() {
  const f = state.ekipmanArizaFiltre;
  const acikChk = document.getElementById('ekpArizaFiltreAcik');
  if (!acikChk) return; // blok DOM'da yoksa hicbir sey yapma
  const kapaliChk = document.getElementById('ekpArizaFiltreKapali');
  const baslangicInput = document.getElementById('ekpArizaFiltreBaslangic');
  const bitisInput = document.getElementById('ekpArizaFiltreBitis');
  const aramaInput = document.getElementById('ekpArizaFiltreArama');
  const tbody = document.getElementById('ekipmanArizaTableBody');

  acikChk.addEventListener('change', () => { f.durum.acik = acikChk.checked; renderEkipmanArizaTableBodyOnly(); });
  kapaliChk.addEventListener('change', () => { f.durum.kapali = kapaliChk.checked; renderEkipmanArizaTableBodyOnly(); });
  baslangicInput.addEventListener('change', () => { f.baslangic = baslangicInput.value; renderEkipmanArizaTableBodyOnly(); });
  bitisInput.addEventListener('change', () => { f.bitis = bitisInput.value; renderEkipmanArizaTableBodyOnly(); });
  aramaInput.addEventListener('input', () => { f.arama = aramaInput.value; renderEkipmanArizaTableBodyOnly(); });

  if (tbody) {
    tbody.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-del-ekipman-ariza]');
      if (delBtn) { deleteEkipmanArizaKayit(delBtn.dataset.delEkipmanAriza); return; }
      const detayBtn = e.target.closest('[data-ekipman-ariza-detay]');
      if (detayBtn) { openEkipmanArizaDetayModal(detayBtn.dataset.ekipmanArizaDetay); }
    });
  }
}

function openEkipmanArizaDetayModal(id) {
  const k = (state.ekipmanArizaKayitlari || []).find(x => x.id === id);
  if (!k) return;
  const aksiyon = (state.actions || []).find(a => a.id === k.aksiyonId);
  const canli = (state.ekipmanlar || []).find(e => e.id === k.ekipmanId);
  const rol = normalizeRolClient(currentUser ? currentUser.rol : 'kullanici');
  const canEdit = rol === 'kontrolcu' || rol === 'admin';
  const kapaliMi = aksiyon && aksiyon.durum !== 'Devam ediyor';

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal-box">
      <div class="modal-header">
        <h3>Arıza Kodu: ${escapeHtml(k.arizaKodu || '(kodsuz)')}</h3>
        <button class="modal-close" type="button">✕</button>
      </div>
      <div class="modal-body">
        <div class="person-total-row">Ekipman: <strong>${escapeHtml(canli ? canli.ad : (k.ekipmanAd || '(silinmiş ekipman)'))}</strong></div>
        <div class="person-total-row">Ekipman No: <strong>${escapeHtml(canli ? canli.numara : (k.ekipmanNumara || '-'))}</strong></div>
        <div class="person-total-row">Marka: <strong>${escapeHtml(canli ? canli.marka : (k.ekipmanMarka || '-'))}</strong></div>
        <div class="person-total-row">Tarih: <strong>${k.tarih ? formatDateSimpleTR(k.tarih) : '-'}</strong></div>
        <div class="person-total-row">Sorumlu: <strong>${k.personelId ? escapeHtml(getPersonName(k.personelId)) : '-'}</strong></div>

        <label class="modal-field" style="margin-top:12px;">
          <span>Açıklama</span>
          <textarea id="ekpArizaDetayAciklama" rows="3" ${canEdit ? '' : 'disabled'}>${escapeHtml(k.aciklama || '')}</textarea>
        </label>
        <div id="ekpArizaDetayKaydetDurum" style="font-size:12.5px;min-height:16px;"></div>
        ${canEdit ? `<button type="button" class="btn-small" id="ekpArizaDetayKaydetBtn">Açıklamayı Kaydet</button>` : ''}

        <div class="modal-field-group-label" style="margin-top:18px;">Durum Takibi (Bağlı Aksiyon)</div>
        ${aksiyon ? `
          <div class="person-total-row">Aksiyon: <strong>${escapeHtml(aksiyon.baslik || '')}</strong></div>
          <div class="person-total-row">Güncel Durum: <span class="badge ${badgeClass(aksiyon.durum)}">${escapeHtml(aksiyon.durum || '')}</span> <strong>(${kapaliMi ? 'Kapalı' : 'Açık'})</strong></div>
          ${canEdit ? `
          <label class="modal-field" style="margin-top:8px;">
            <span>Durum</span>
            <select id="ekpArizaDetayDurum">
              <option value="Devam ediyor" ${aksiyon.durum === 'Devam ediyor' ? 'selected' : ''}>Devam ediyor (Açık)</option>
              <option value="Tamamlandı" ${aksiyon.durum === 'Tamamlandı' ? 'selected' : ''}>Tamamlandı (Kapalı)</option>
              <option value="İptal" ${aksiyon.durum === 'İptal' ? 'selected' : ''}>İptal (Kapalı)</option>
            </select>
          </label>
          <label class="modal-field" id="ekpArizaDetayKapatmaRow" style="display:${kapaliMi ? 'flex' : 'none'};">
            <span>Kapatma Nedeni</span>
            <textarea id="ekpArizaDetayKapatma" rows="2" placeholder="Arıza nasıl giderildi / neden kapatıldı?">${escapeHtml(aksiyon.kapatmaNedeni || '')}</textarea>
          </label>
          <div id="ekpArizaDetayDurumMesaj" style="font-size:12.5px;min-height:16px;"></div>
          <button type="button" class="btn-small" id="ekpArizaDetayDurumBtn">Durumu Kaydet</button>
          ` : `<div class="person-total-row">Kapatma Nedeni: <strong>${aksiyon.kapatmaNedeni ? escapeHtml(aksiyon.kapatmaNedeni) : '-'}</strong></div>`}
        ` : `<p style="color:#9ca3af;font-size:13px;">Bağlı bir aksiyon bulunamadı (silinmiş olabilir); kayıt açık sayılır.</p>`}
      </div>
      <div class="modal-footer">
        <span></span>
        <button type="button" class="btn-primary" id="ekpArizaDetayKapatBtn">Kapat</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const close = () => overlay.remove();
  overlay.querySelector('.modal-close').addEventListener('click', close);
  overlay.querySelector('#ekpArizaDetayKapatBtn').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

  const aciklamaBtn = overlay.querySelector('#ekpArizaDetayKaydetBtn');
  if (aciklamaBtn) {
    aciklamaBtn.addEventListener('click', async () => {
      const aciklama = overlay.querySelector('#ekpArizaDetayAciklama').value.trim();
      const mesajEl = overlay.querySelector('#ekpArizaDetayKaydetDurum');
      aciklamaBtn.disabled = true;
      try {
        const res = await fetch(`/api/ekipman-ariza/${k.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ aciklama })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Kaydedilemedi.');
        k.aciklama = aciklama;
        mesajEl.textContent = '✓ Kaydedildi.';
        mesajEl.style.color = '#1e7d2e';
        renderEkipmanArizaTableBodyOnly();
      } catch (err) {
        mesajEl.textContent = '⚠ ' + err.message;
        mesajEl.style.color = '#b91c1c';
      } finally {
        aciklamaBtn.disabled = false;
      }
    });
  }

  const durumSelect = overlay.querySelector('#ekpArizaDetayDurum');
  const durumBtn = overlay.querySelector('#ekpArizaDetayDurumBtn');
  if (durumSelect && durumBtn && aksiyon) {
    durumSelect.addEventListener('change', () => {
      overlay.querySelector('#ekpArizaDetayKapatmaRow').style.display =
        durumSelect.value === 'Devam ediyor' ? 'none' : 'flex';
    });
    durumBtn.addEventListener('click', async () => {
      const yeniDurum = durumSelect.value;
      const kapatmaNedeni = yeniDurum === 'Devam ediyor' ? '' : overlay.querySelector('#ekpArizaDetayKapatma').value.trim();
      const mesajEl = overlay.querySelector('#ekpArizaDetayDurumMesaj');
      durumBtn.disabled = true;
      try {
        // Mevcut Aksiyonlar rotasi kullanilir: durum ve kapatma nedeni aksiyonda
        // tutulur, boylece Aksiyonlar sayfasi ve bu liste her zaman uyumlu kalir.
        const res = await fetch(`/api/actions/${aksiyon.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ durum: yeniDurum, kapatmaNedeni })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Durum kaydedilemedi.');
        aksiyon.durum = data.durum || yeniDurum;
        aksiyon.kapatmaNedeni = data.kapatmaNedeni !== undefined ? data.kapatmaNedeni : kapatmaNedeni;
        k.kapatmaNedeni = aksiyon.kapatmaNedeni || '';
        renderEkipmanArizaTableBodyOnly();
        close();
        showToast(yeniDurum === 'Devam ediyor' ? 'Arıza açık olarak işaretlendi.' : 'Arıza kapatıldı.');
      } catch (err) {
        mesajEl.textContent = '⚠ ' + err.message;
        mesajEl.style.color = '#b91c1c';
        durumBtn.disabled = false;
      }
    });
  }
}

async function deleteEkipmanArizaKayit(id) {
  if (!confirm('Bu arızalı/eksik ekipman kaydını silmek istediğinize emin misiniz? (Bağlı aksiyon, Aksiyonlar listesinde kalmaya devam eder; onu silmek isterseniz ayrıca oradan silmeniz gerekir.)')) return;
  const res = await fetch(`/api/ekipman-ariza/${id}`, { method: 'DELETE' });
  if (!res.ok) {
    alert('Kayıt silinemedi. Bu işlem için admin yetkisi gerekiyor.');
    return;
  }
  // Kaynak gundeki oge de silindigi icin (Verimlilik rengini etkiler) tum Ozet yeniden yuklenir.
  await renderOzet();
}

// ================== TOPLANTI NOTLARI ==================

function formatDateSimpleTR(isoOrDateStr) {
  if (!isoOrDateStr) return '';
  const d = new Date(isoOrDateStr);
  if (isNaN(d.getTime())) return isoOrDateStr;
  return formatDateTR(d);
}

function initNotForm() {
  const form = document.getElementById('notForm');
  if (!form) { console.error('[initNotForm] #notForm bulunamadi'); return; }

  const tipSelect = document.getElementById('notTip');
  const personelWrap = document.getElementById('notPersonelWrap');
  const durumWrap = document.getElementById('notDurumWrap');
  const bitisWrap = document.getElementById('notBitisWrap');
  const personelSelect = document.getElementById('notPersonel');

  function updateFormVisibility() {
    const isGorev = tipSelect.value === 'gorev';
    personelWrap.style.display = isGorev ? '' : 'none';
    durumWrap.style.display = isGorev ? '' : 'none';
    bitisWrap.style.display = isGorev ? '' : 'none';
    if (isGorev) fillPersonelSelect(personelSelect);
  }
  if (tipSelect) {
    tipSelect.addEventListener('change', updateFormVisibility);
    updateFormVisibility();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const tip = tipSelect ? tipSelect.value : 'duyuru';
    const baslik = document.getElementById('notBaslik').value.trim();
    const not = document.getElementById('notMetin').value.trim();
    if (!baslik && !not) return;

    const payload = { tip, baslik, not };
    if (tip === 'gorev') {
      payload.personelId = personelSelect ? personelSelect.value : '';
      payload.bitisTarihi = document.getElementById('notBitis').value;
      payload.durum = document.getElementById('notDurum').value;
    }

    const res = await fetch('/api/notlar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) { alert('Kayıt eklenemedi.'); return; }
    form.reset();
    updateFormVisibility();
    await loadNotlar();
    renderOzet();
  });
}

async function loadNotlar() {
  const res = await fetch('/api/notlar');
  state.notlar = await res.json();
  renderNotlar();
}

function notCardHtml(n, showActions) {
  const isGorev = n.tip === 'gorev';
  const tipBadge = isGorev
    ? `<span class="badge badge-gorev">Kişiye Görev</span>`
    : `<span class="badge badge-duyuru">Lab Geneli Duyuru</span>`;
  const sorumlu = isGorev ? escapeHtml(getPersonName(n.personelId)) : 'Tüm Laboratuvar';
  const durumBadge = isGorev
    ? `<span class="badge ${n.durum === 'Tamamlandı' ? 'badge-tamam' : 'badge-devam'}">${escapeHtml(n.durum || 'Devam ediyor')}</span>`
    : '';
  const olusturma = formatDateSimpleTR(n.olusturmaTarihi) || n.tarih || '';
  const bitis = isGorev && n.bitisTarihi ? formatDateSimpleTR(n.bitisTarihi) : '';

  return `
    <div class="note-card ${isGorev && n.durum !== 'Tamamlandı' && n.bitisTarihi && new Date(n.bitisTarihi) < new Date(new Date().toDateString()) ? 'note-card-overdue' : ''}">
      <div class="note-card-header">
        <div class="note-card-tags">${tipBadge} ${durumBadge}</div>
        ${showActions ? `<div class="note-card-actions">
          ${isGorev && n.durum !== 'Tamamlandı' ? `<button class="icon-btn" data-complete-note="${n.id}">Tamamlandı İşaretle</button>` : ''}
          <button class="icon-btn danger" data-del-note="${n.id}">Sil</button>
        </div>` : ''}
      </div>
      ${n.baslik ? `<div class="note-title">${escapeHtml(n.baslik)}</div>` : ''}
      ${n.not ? `<div class="note-text">${escapeHtml(n.not)}</div>` : ''}
      <div class="note-meta">
        <span>Sorumlu: <strong>${sorumlu}</strong></span>
        ${olusturma ? `<span>Oluşturma: <strong>${olusturma}</strong></span>` : ''}
        ${bitis ? `<span>Bitiş: <strong>${bitis}</strong></span>` : ''}
      </div>
    </div>`;
}

function renderNotlar() {
  const container = document.getElementById('notlarListe');
  if (!state.notlar || state.notlar.length === 0) {
    container.innerHTML = `<p style="color:#6b7280;">Henüz not/görev eklenmedi.</p>`;
    return;
  }
  container.innerHTML = state.notlar.map(n => notCardHtml(n, true)).join('');

  container.querySelectorAll('[data-del-note]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Bu kaydı silmek istediğinize emin misiniz?')) return;
      await fetch(`/api/notlar/${btn.dataset.delNote}`, { method: 'DELETE' });
      await loadNotlar();
      renderOzet();
    });
  });

  container.querySelectorAll('[data-complete-note]').forEach(btn => {
    btn.addEventListener('click', async () => {
      await fetch(`/api/notlar/${btn.dataset.completeNote}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ durum: 'Tamamlandı' })
      });
      await loadNotlar();
      renderOzet();
    });
  });
}

// ================== DUYURULAR (OPL / SEE CARD-ONERI / KALIBRASYON TABLOSU GORSELLERI) ==================

const DUYURU_TANIMLARI = [
  { key: 'opl', label: 'One Point Lesson (OPL)', fileId: 'duyuruOplFile', previewId: 'duyuruOplPreview', pdfBadgeId: 'duyuruOplPdfBadge', clearId: 'duyuruOplClear' },
  { key: 'seeCardKarekod', label: 'See Card / Öneri Karekodu', fileId: 'duyuruKarekodFile', previewId: 'duyuruKarekodPreview', pdfBadgeId: 'duyuruKarekodPdfBadge', clearId: 'duyuruKarekodClear' },
  { key: 'kalibrasyonTablosu', label: 'Kalibrasyon Tablosu', fileId: 'duyuruKalibrasyonFile', previewId: 'duyuruKalibrasyonPreview', pdfBadgeId: 'duyuruKalibrasyonPdfBadge', clearId: 'duyuruKalibrasyonClear' },
  { key: 'diger1', label: 'Diğer 1', fileId: 'duyuruDiger1File', previewId: 'duyuruDiger1Preview', pdfBadgeId: 'duyuruDiger1PdfBadge', clearId: 'duyuruDiger1Clear' },
  { key: 'diger2', label: 'Diğer 2', fileId: 'duyuruDiger2File', previewId: 'duyuruDiger2Preview', pdfBadgeId: 'duyuruDiger2PdfBadge', clearId: 'duyuruDiger2Clear' },
  { key: 'diger3', label: 'Diğer 3', fileId: 'duyuruDiger3File', previewId: 'duyuruDiger3Preview', pdfBadgeId: 'duyuruDiger3PdfBadge', clearId: 'duyuruDiger3Clear' }
];

// Yuklenen dosya bir PDF ise base64 veri URL'i "data:application/pdf" ile
// baslar; gorsellerden ayirt etmek (ve <img> yerine indirme/goruntuleme
// baglantisi gostermek) icin kullaniliyor.
function isPdfDataUrl(src) {
  return typeof src === 'string' && src.startsWith('data:application/pdf');
}

// Tarayicilar (ozellikle Chrome), bir data: URL'ini dogrudan yeni sekmede
// acmayi guvenlik nedeniyle engelliyor ve sekme "about:blank" olarak bos
// kaliyor. Cozum: data URL'ini once bir Blob'a cevirip blob: URL olarak
// acmak — bu her tarayicida calisiyor.
function dataUrlToBlob(dataUrl) {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function openPdfDataUrl(dataUrl) {
  try {
    const blobUrl = URL.createObjectURL(dataUrlToBlob(dataUrl));
    const win = window.open(blobUrl, '_blank');
    if (!win) {
      alert('PDF açmak için yeni pencere açılamadı. Tarayıcınızın açılır pencere engelleyicisini kontrol edin.');
    }
    // Sekme PDF'i yukleyene kadar biraz bekleyip objectURL'i serbest birakiyoruz.
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  } catch (err) {
    alert('PDF açılırken bir hata oluştu: ' + err.message);
  }
}

// ---- PDF onizleme (ilk sayfa -> kucuk JPEG) ----
// pdf.js sunucunun kendi public/vendor klasorunden, sadece ihtiyac olunca yuklenir.
let pdfJsYuklePromise = null;
function pdfJsYukle() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (!pdfJsYuklePromise) {
    pdfJsYuklePromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '/vendor/pdfjs/pdf.min.js';
      s.onload = () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.js';
        resolve(window.pdfjsLib);
      };
      s.onerror = () => { pdfJsYuklePromise = null; reject(new Error('pdf.js yüklenemedi')); };
      document.head.appendChild(s);
    });
  }
  return pdfJsYuklePromise;
}

async function pdfOnizlemeUret(dataUrl) {
  const lib = await pdfJsYukle();
  const bytes = new Uint8Array(await dataUrlToBlob(dataUrl).arrayBuffer());
  const pdf = await lib.getDocument({ data: bytes }).promise;
  try {
    const page = await pdf.getPage(1);
    const ilk = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(2, 360 / ilk.width) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    return canvas.toDataURL('image/jpeg', 0.72);
  } finally {
    pdf.destroy();
  }
}

// Kayitli onizleme varsa onu, yoksa (eski yuklemeler) oturum icin bir kez uretip onbellekler.
async function duyuruPdfOnizlemeAl(key) {
  const d = state.duyurular || {};
  const meta = d[key + 'Meta'];
  if (meta && meta.onizleme) return meta.onizleme;
  const src = d[key];
  if (!isPdfDataUrl(src)) return null;
  const cacheKey = key + ':' + src.length;
  if (state.pdfOnizlemeCache[cacheKey] === undefined) {
    state.pdfOnizlemeCache[cacheKey] = pdfOnizlemeUret(src).catch(err => {
      console.error('[PDF onizleme] uretilemedi:', err);
      return null;
    });
  }
  return state.pdfOnizlemeCache[cacheKey];
}

function duyuruPdfAdi(key) {
  const meta = (state.duyurular || {})[key + 'Meta'];
  return (meta && meta.ad) ? meta.ad : 'PDF Dosyası';
}

// Ozet sayfasindaki PDF kutularinda, onizlemesi henuz olmayanlari doldurur.
function duyuruPdfOnizlemeleriniDoldur(container) {
  container.querySelectorAll('[data-pdf-key]').forEach(async (wrap) => {
    if (wrap.dataset.onizlemeHazir === '1') return;
    const onizleme = await duyuruPdfOnizlemeAl(wrap.dataset.pdfKey);
    const alan = wrap.querySelector('.duyuru-thumb-pdf');
    if (!alan || !wrap.isConnected) return;
    if (onizleme) {
      const img = document.createElement('img');
      img.className = 'duyuru-thumb-img';
      img.src = onizleme;
      alan.replaceWith(img);
    } else {
      alan.innerHTML = '📄 PDF<br>(görüntülemek için tıklayın)';
    }
  });
}

async function loadDuyurular() {
  const res = await fetch('/api/duyurular');
  state.duyurular = await res.json();
  fillDuyuruPreviews();
}

function fillDuyuruPreviews() {
  const d = state.duyurular || {};
  DUYURU_TANIMLARI.forEach(t => {
    const img = document.getElementById(t.previewId);
    const pdfBadge = document.getElementById(t.pdfBadgeId);
    const clearBtn = document.getElementById(t.clearId);
    if (!img || !clearBtn) return;
    const deger = d[t.key];
    if (!deger) {
      img.style.display = 'none';
      if (pdfBadge) pdfBadge.style.display = 'none';
      clearBtn.style.display = 'none';
      return;
    }
    if (isPdfDataUrl(deger)) {
      if (pdfBadge) {
        pdfBadge.style.display = 'flex';
        pdfBadge.textContent = `📄 ${duyuruPdfAdi(t.key)} — Görüntüle`;
      }
      // Kayitli veya (eski yuklemeler icin) uretilen onizlemeyi goster
      img.style.display = 'none';
      duyuruPdfOnizlemeAl(t.key).then(onizleme => {
        if (onizleme && isPdfDataUrl((state.duyurular || {})[t.key])) {
          img.src = onizleme;
          img.style.display = 'block';
        }
      });
    } else {
      img.src = deger;
      img.style.display = 'block';
      if (pdfBadge) pdfBadge.style.display = 'none';
    }
    clearBtn.style.display = 'inline-block';
  });
}

function initDuyuruUploads() {
  DUYURU_TANIMLARI.forEach(t => {
    const fileInput = document.getElementById(t.fileId);
    const clearBtn = document.getElementById(t.clearId);
    const pdfBadge = document.getElementById(t.pdfBadgeId);
    if (!fileInput || !clearBtn) return;

    if (pdfBadge) {
      pdfBadge.addEventListener('click', () => {
        const deger = (state.duyurular || {})[t.key];
        if (deger) openPdfDataUrl(deger);
      });
    }

    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const izinliTur = file.type === 'application/pdf' || file.type.startsWith('image/');
      if (!izinliTur) {
        alert('Sadece görsel (JPG, PNG, vb.) veya PDF dosyası yükleyebilirsiniz.');
        fileInput.value = '';
        return;
      }
      const base64 = await fileToBase64(file);
      // PDF ise: dosya adi + ilk sayfanin kucuk onizleme resmi birlikte saklanir
      // (<anahtar>Meta alani). Gorsellerde meta temizlenir.
      let meta = null;
      if (file.type === 'application/pdf') {
        meta = { ad: file.name };
        try { meta.onizleme = await pdfOnizlemeUret(base64); }
        catch (err) { console.error('[PDF onizleme] uretilemedi:', err); }
      }
      const res = await fetch('/api/duyurular', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [t.key]: base64, [t.key + 'Meta']: meta })
      });
      state.duyurular = await res.json();
      fillDuyuruPreviews();
      fileInput.value = '';
    });

    clearBtn.addEventListener('click', async () => {
      if (!confirm(`${t.label} görselini kaldırmak istediğinize emin misiniz?`)) return;
      const res = await fetch('/api/duyurular', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [t.key]: '', [t.key + 'Meta']: null })
      });
      state.duyurular = await res.json();
      fillDuyuruPreviews();
    });
  });
}

function openImageLightbox(src, title) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay lightbox-overlay';
  overlay.innerHTML = `
    <div class="lightbox-box">
      <div class="lightbox-header">
        <span>${escapeHtml(title)}</span>
        <button type="button" class="modal-close" id="lightboxClose">✕</button>
      </div>
      <img src="${src}" class="lightbox-img">
    </div>
  `;
  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  overlay.querySelector('#lightboxClose').addEventListener('click', close);
}

// ================== OZET: TAM EKRAN + DUYURU SLAYT GOSTERISI ==================
// Ekranda surekli acik kalan panolar icin: Ozet'teki her blok "Tam Ekran"
// butonuyla tarayicinin tam ekranina alinabilir. Duyurular kutusundaki buton ise
// yuklenen gorsel/PDF'leri otomatik ilerleyen bir slayt gosterisi olarak acar.

function ozetTamEkranButonlariEkle(container) {
  const hedefler = [];
  const anaKart = container.querySelector('.ozet-main-card');
  if (anaKart) hedefler.push(anaKart);
  container.querySelectorAll(':scope > details.ozet-details, :scope > .ozet-card-grid > details.ozet-details')
    .forEach(el => hedefler.push(el));

  hedefler.forEach(el => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tam-ekran-btn';
    btn.title = 'Bu bölümü tam ekranda göster';
    btn.textContent = '⛶ Tam Ekran';
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); tamEkranAc(el); });
    const summary = el.tagName === 'DETAILS' ? el.querySelector(':scope > summary') : null;
    if (summary) summary.appendChild(btn); else el.appendChild(btn);
  });

  const duyuruKart = container.querySelector('.ozet-duyuru-card');
  if (duyuruKart) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tam-ekran-btn';
    btn.title = 'Duyuruları tam ekranda otomatik slayt gösterisi olarak oynat';
    btn.textContent = '▶ Tam Ekran Slayt';
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); duyuruSlaytAc(); });
    duyuruKart.appendChild(btn);
  }
}

function tamEkranAc(el) {
  if (el.tagName === 'DETAILS') el.open = true;
  el.classList.add('tam-ekran-hedef');

  const kapat = document.createElement('button');
  kapat.type = 'button';
  kapat.className = 'tam-ekran-kapat';
  kapat.textContent = '✕ Tam ekrandan çık';
  el.prepend(kapat);

  let bitti = false;
  const temizle = () => {
    if (bitti) return;
    bitti = true;
    el.classList.remove('tam-ekran-hedef', 'tam-ekran-yedek');
    kapat.remove();
    document.removeEventListener('fullscreenchange', degisti);
    document.removeEventListener('keydown', tus);
  };
  const degisti = () => { if (document.fullscreenElement !== el) temizle(); };
  const tus = (e) => { if (e.key === 'Escape') cik(); };
  const cik = () => {
    if (document.fullscreenElement === el) document.exitFullscreen().catch(() => temizle());
    else temizle();
  };
  kapat.addEventListener('click', cik);

  const yedegeGec = () => {
    // Tarayici tam ekrani desteklemiyorsa sayfayi kaplayan pencere gibi goster
    el.classList.add('tam-ekran-yedek');
    document.addEventListener('keydown', tus);
  };

  if (el.requestFullscreen) {
    el.requestFullscreen().then(() => {
      if (document.fullscreenElement === el) document.addEventListener('fullscreenchange', degisti);
      else yedegeGec();
    }).catch(yedegeGec);
  } else {
    yedegeGec();
  }
}

const SLAYT_SURE_KEY = 'wct_dashboard_slayt_sure';
const SLAYT_MAX_PDF_SAYFA = 20;

function duyuruSlaytImzasi() {
  const d = state.duyurular || {};
  return DUYURU_TANIMLARI.map(t => `${t.key}:${(d[t.key] || '').length}`).join('|');
}

async function duyuruSlaytAc() {
  try { await loadDuyurular(); } catch (e) { /* eldeki veriyle devam */ }

  if (!DUYURU_TANIMLARI.some(t => (state.duyurular || {})[t.key])) {
    alert('Henüz yüklenmiş bir duyuru yok. "Aksiyonlar" sekmesinden görsel veya PDF yükleyebilirsiniz.');
    return;
  }

  const overlay = document.createElement('div');
  overlay.className = 'slayt-overlay';
  overlay.innerHTML = `
    <div class="slayt-ust">
      <div class="slayt-baslik" id="slaytBaslik"></div>
      <div class="slayt-sayac" id="slaytSayac"></div>
      <select class="slayt-sure" id="slaytSure" title="Slayt süresi">
        ${[5, 10, 15, 20, 30, 60].map(s => `<option value="${s}">${s} sn</option>`).join('')}
      </select>
      <button type="button" class="slayt-btn" id="slaytDurdur" title="Duraklat / Devam (Boşluk)">⏸</button>
      <button type="button" class="slayt-btn" id="slaytKapat" title="Kapat (Esc)">✕ Kapat</button>
    </div>
    <button type="button" class="slayt-nav slayt-onceki" id="slaytOnceki" title="Önceki (←)">‹</button>
    <div class="slayt-sahne" id="slaytSahne"></div>
    <button type="button" class="slayt-nav slayt-sonraki" id="slaytSonraki" title="Sonraki (→)">›</button>
    <div class="slayt-ilerleme"><div class="slayt-ilerleme-cubuk" id="slaytCubuk"></div></div>
  `;
  document.body.appendChild(overlay);

  const $ = id => overlay.querySelector('#' + id);
  const sahne = $('slaytSahne'), cubuk = $('slaytCubuk'), sureSel = $('slaytSure'), durdurBtn = $('slaytDurdur');

  let slides = [];
  let idx = 0;
  let durdu = false;
  let zamanlayici = null;
  let jeton = 0;
  let kapandi = false;
  let imza = '';
  let gizleZamani = null;
  let wakeLock = null;
  const pdfDocs = {};

  let sure = Number(localStorage.getItem(SLAYT_SURE_KEY)) || 10;
  if (![5, 10, 15, 20, 30, 60].includes(sure)) sure = 10;
  sureSel.value = String(sure);

  function pdfBelgesi(key) {
    const src = state.duyurular[key];
    const ck = key + ':' + src.length;
    if (!pdfDocs[ck]) {
      pdfDocs[ck] = pdfJsYukle().then(async lib =>
        lib.getDocument({ data: new Uint8Array(await dataUrlToBlob(src).arrayBuffer()) }).promise);
    }
    return pdfDocs[ck];
  }

  async function slaytlariOlustur() {
    const d = state.duyurular || {};
    const liste = [];
    for (const t of DUYURU_TANIMLARI) {
      const src = d[t.key];
      if (!src) continue;
      if (isPdfDataUrl(src)) {
        const ad = duyuruPdfAdi(t.key);
        let sayfa = 1;
        let hata = false;
        try { sayfa = Math.min((await pdfBelgesi(t.key)).numPages, SLAYT_MAX_PDF_SAYFA); }
        catch (err) { console.error('[Slayt] PDF açılamadı:', err); hata = true; }
        for (let p = 1; p <= sayfa; p++) {
          liste.push({ tur: 'pdf', key: t.key, sayfa: p, toplam: sayfa, hata,
                       baslik: `${t.label} — ${ad}${sayfa > 1 ? ` (sayfa ${p}/${sayfa})` : ''}` });
        }
      } else {
        liste.push({ tur: 'img', key: t.key, src, baslik: t.label });
      }
    }
    return liste;
  }

  async function pdfSayfasiCiz(s) {
    const doc = await pdfBelgesi(s.key);
    const page = await doc.getPage(s.sayfa);
    const v0 = page.getViewport({ scale: 1 });
    const olcek = Math.min(sahne.clientWidth / v0.width, sahne.clientHeight / v0.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vp = page.getViewport({ scale: olcek * dpr });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(vp.width);
    canvas.height = Math.ceil(vp.height);
    canvas.style.width = Math.floor(vp.width / dpr) + 'px';
    canvas.style.height = Math.floor(vp.height / dpr) + 'px';
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    return canvas;
  }

  function sayaciGuncelle() {
    $('slaytSayac').textContent = slides.length ? `${idx + 1} / ${slides.length}` : '';
  }

  function ilerlemeyiBaslat() {
    cubuk.style.animation = 'none';
    void cubuk.offsetWidth;
    if (durdu || slides.length < 2) { cubuk.style.width = '0'; return; }
    cubuk.style.animation = `slaytIlerle ${sure}s linear forwards`;
  }

  function zamanlayiciKur() {
    clearTimeout(zamanlayici);
    ilerlemeyiBaslat();
    if (durdu || slides.length < 2 || kapandi) return;
    zamanlayici = setTimeout(() => sonraki(), sure * 1000);
  }

  async function goster(i) {
    if (kapandi || slides.length === 0) return;
    idx = (i + slides.length) % slides.length;
    const bu = ++jeton;
    const s = slides[idx];
    $('slaytBaslik').textContent = s.baslik;
    sayaciGuncelle();
    clearTimeout(zamanlayici);

    let icerik;
    if (s.tur === 'img') {
      icerik = document.createElement('img');
      icerik.src = s.src;
    } else if (s.hata) {
      icerik = document.createElement('div');
      icerik.className = 'slayt-mesaj';
      icerik.textContent = 'Bu PDF görüntülenemedi.';
    } else {
      try { icerik = await pdfSayfasiCiz(s); }
      catch (err) {
        console.error('[Slayt] PDF sayfası çizilemedi:', err);
        icerik = document.createElement('div');
        icerik.className = 'slayt-mesaj';
        icerik.textContent = 'Bu PDF sayfası görüntülenemedi.';
      }
    }
    if (bu !== jeton || kapandi) return; // arada baska slayta gecildi
    sahne.replaceChildren(icerik);
    zamanlayiciKur();
  }

  async function sonraki() {
    if (idx + 1 >= slides.length) {
      // Tur bitti: ekran surekli acik kalacagi icin yeni/silinen duyurulari yakala
      try {
        await loadDuyurular();
        if (duyuruSlaytImzasi() !== imza) {
          imza = duyuruSlaytImzasi();
          slides = await slaytlariOlustur();
          if (slides.length === 0) { kapat(); return; }
        }
      } catch (e) { /* mevcut slaytlarla devam */ }
      goster(0);
    } else {
      goster(idx + 1);
    }
  }
  const onceki = () => goster(idx - 1);

  function durdurDevam() {
    durdu = !durdu;
    durdurBtn.textContent = durdu ? '▶' : '⏸';
    zamanlayiciKur();
  }

  function kontrolleriGoster() {
    overlay.classList.remove('kontrol-gizli');
    clearTimeout(gizleZamani);
    gizleZamani = setTimeout(() => overlay.classList.add('kontrol-gizli'), 3000);
  }

  async function wakeLockIste() {
    try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* desteklenmiyor */ }
  }
  const gorunurluk = () => { if (!document.hidden && !kapandi) wakeLockIste(); };
  const tus = (e) => {
    if (e.key === 'ArrowRight') { sonraki(); kontrolleriGoster(); }
    else if (e.key === 'ArrowLeft') { onceki(); kontrolleriGoster(); }
    else if (e.key === ' ') { e.preventDefault(); durdurDevam(); kontrolleriGoster(); }
    else if (e.key === 'Escape') kapat();
  };
  const boyut = () => { if (slides[idx] && slides[idx].tur === 'pdf') goster(idx); };
  const tamEkranDegisti = () => { if (!document.fullscreenElement) kapat(); };

  function kapat() {
    if (kapandi) return;
    kapandi = true;
    clearTimeout(zamanlayici);
    clearTimeout(gizleZamani);
    document.removeEventListener('keydown', tus);
    document.removeEventListener('fullscreenchange', tamEkranDegisti);
    document.removeEventListener('visibilitychange', gorunurluk);
    window.removeEventListener('resize', boyut);
    try { if (wakeLock) wakeLock.release(); } catch (e) { /* yoksay */ }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    overlay.remove();
  }

  $('slaytKapat').addEventListener('click', kapat);
  $('slaytOnceki').addEventListener('click', () => { onceki(); kontrolleriGoster(); });
  $('slaytSonraki').addEventListener('click', () => { sonraki(); kontrolleriGoster(); });
  durdurBtn.addEventListener('click', durdurDevam);
  sureSel.addEventListener('change', () => {
    sure = Number(sureSel.value);
    localStorage.setItem(SLAYT_SURE_KEY, String(sure));
    zamanlayiciKur();
  });
  overlay.addEventListener('mousemove', kontrolleriGoster);
  overlay.addEventListener('click', kontrolleriGoster);
  document.addEventListener('keydown', tus);
  document.addEventListener('visibilitychange', gorunurluk);
  window.addEventListener('resize', boyut);

  // Tam ekran (desteklenmezse overlay zaten sayfayi kapladigi icin yine calisir)
  if (overlay.requestFullscreen) {
    try {
      await overlay.requestFullscreen();
      document.addEventListener('fullscreenchange', tamEkranDegisti);
    } catch (e) { /* tam ekran reddedildi: sayfa ici tam pencere olarak devam */ }
  }
  wakeLockIste();
  kontrolleriGoster();

  sahne.innerHTML = '<div class="slayt-mesaj">Duyurular hazırlanıyor…</div>';
  imza = duyuruSlaytImzasi();
  slides = await slaytlariOlustur();
  if (kapandi) return;
  if (slides.length === 0) { kapat(); return; }
  goster(0);
}

// ================== PERSONEL DETAY KARTI (OZET SAYFASINDAN ACILIR) ==================

const AY_KISALTMA = ['Oca','Şub','Mar','Nis','May','Haz','Tem','Ağu','Eyl','Eki','Kas','Ara'];

function formatYearMonthTR(ym) {
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  return `${AY_KISALTMA[idx] || m} ${y}`;
}

function openPersonDetailModal(personId) {
  const p = state.personelList.find(x => x.id === personId);
  if (!p) return;

  const { totals: tumZamanlar, monthlyRows } = summarizePersonBreakdown(personId, null);
  const { totals: buYil } = summarizePersonBreakdown(personId, String(state.year));
  const katilimTumZamanlar = summarizeKatilimBreakdown(personId, null);
  const katilimBuYil = summarizeKatilimBreakdown(personId, String(state.year));
  const { asdList, sapmaList, mesaiList, kazaList, ramakKalaList, seeCardList, izinliList } = buildPersonKayitDetaylari(personId);

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';

  const monthlyTableHtml = monthlyRows.length === 0
    ? `<p style="color:#6b7280;font-size:13px;">Bu personele ait henüz kayıtlı bir ay bulunmuyor.</p>`
    : `
      <table class="actions-table" style="margin-top:10px;">
        <thead>
          <tr><th>Ay</th><th>Kaza</th><th>Ramak Kala</th><th>See Card</th><th>ASD</th><th>Sapma</th><th>Fazla Mesai</th><th>İzinli Gün</th></tr>
        </thead>
        <tbody>
          ${monthlyRows.map(r => `
            <tr class="${r.kaza > 0 ? 'row-alert' : ''}">
              <td>${formatYearMonthTR(r.ym)}</td>
              <td>${r.kaza}</td><td>${r.ramakKala}</td><td>${r.seeCard}</td>
              <td>${r.asd}</td><td>${r.sapma}</td><td>${r.fazlaMesaiSaat}</td><td>${r.izinliGun}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>`;

  overlay.innerHTML = `
    <div class="modal-box person-detail-box">
      <div class="modal-header">
        <h3>Personel Detay Kartı</h3>
        <button class="modal-close" type="button">✕</button>
      </div>
      <div class="modal-body">
        <div class="person-detail-head">
          ${personAvatarHtml(p, 64)}
          <div>
            <div class="person-detail-name">${escapeHtml(p.ad)}</div>
            <div class="person-detail-sub">${escapeHtml(p.departman || 'Departman belirtilmemiş')}${p.unvan ? ' · ' + escapeHtml(p.unvan) : ''}</div>
            ${p.sorumluluklar && p.sorumluluklar.length > 0 ? `<div class="person-detail-sorumluluklar">${sorumlulukBadgesHtml(p.sorumluluklar)}</div>` : ''}
          </div>
        </div>

        <div class="person-detail-totals-grid">
          <div class="person-total-card">
            <div class="person-total-title">Bu Yıl (${state.year})</div>
            <div class="person-total-row">Kaza: <strong>${buYil.kaza}</strong></div>
            <div class="person-total-row">Ramak Kala: <strong>${buYil.ramakKala}</strong></div>
            <div class="person-total-row">See Card: <strong>${buYil.seeCard}</strong></div>
            <div class="person-total-row">ASD: <strong>${buYil.asd}</strong></div>
            <div class="person-total-row">Sapma: <strong>${buYil.sapma}</strong></div>
            <div class="person-total-row">Fazla Mesai: <strong>${buYil.fazlaMesaiSaat} saat</strong></div>
            <div class="person-total-row">İzinli/Eksik Gün: <strong>${buYil.izinliGun}</strong></div>
            <div class="person-total-row">İzinli (Katılım): <strong>${katilimBuYil.izinGun}</strong></div>
            <div class="person-total-row">Raporlu (Katılım): <strong>${katilimBuYil.raporGun}</strong></div>
          </div>
          <div class="person-total-card person-total-card-alt">
            <div class="person-total-title">Tüm Zamanlar Toplamı</div>
            <div class="person-total-row">Kaza: <strong>${tumZamanlar.kaza}</strong></div>
            <div class="person-total-row">Ramak Kala: <strong>${tumZamanlar.ramakKala}</strong></div>
            <div class="person-total-row">See Card: <strong>${tumZamanlar.seeCard}</strong></div>
            <div class="person-total-row">ASD: <strong>${tumZamanlar.asd}</strong></div>
            <div class="person-total-row">Sapma: <strong>${tumZamanlar.sapma}</strong></div>
            <div class="person-total-row">Fazla Mesai: <strong>${tumZamanlar.fazlaMesaiSaat} saat</strong></div>
            <div class="person-total-row">İzinli/Eksik Gün: <strong>${tumZamanlar.izinliGun}</strong></div>
            <div class="person-total-row">İzinli (Katılım): <strong>${katilimTumZamanlar.izinGun}</strong></div>
            <div class="person-total-row">Raporlu (Katılım): <strong>${katilimTumZamanlar.raporGun}</strong></div>
          </div>
        </div>

        <div class="modal-field-group-label" style="margin-top:6px;">Ay Bazlı Kırılım</div>
        ${monthlyTableHtml}

        <div class="modal-field-group-label" style="margin-top:14px;">Açıklamalı Kayıtlar</div>
        <details class="ozet-details person-kayit-details" open>
          <summary>Açılan ASD Kayıtları (${asdList.length})</summary>
          <div class="ozet-details-body">${kayitDetayListesiHtml(asdList)}</div>
        </details>
        <details class="ozet-details person-kayit-details" open>
          <summary>Açılan Sapma Kayıtları (${sapmaList.length})</summary>
          <div class="ozet-details-body">${kayitDetayListesiHtml(sapmaList)}</div>
        </details>
        <details class="ozet-details person-kayit-details">
          <summary>Fazla Mesai Kayıtları (${mesaiList.length})</summary>
          <div class="ozet-details-body">${kayitDetayListesiHtml(mesaiList, { withSaat: true })}</div>
        </details>
        <details class="ozet-details person-kayit-details">
          <summary>Kaza Kayıtları – Minör + Majör (${kazaList.length})</summary>
          <div class="ozet-details-body">${kayitDetayListesiHtml(kazaList, { withTur: true })}</div>
        </details>
        <details class="ozet-details person-kayit-details">
          <summary>Ramak Kala Kayıtları (${ramakKalaList.length})</summary>
          <div class="ozet-details-body">${kayitDetayListesiHtml(ramakKalaList)}</div>
        </details>
        <details class="ozet-details person-kayit-details" ${seeCardList.length > 0 ? 'open' : ''}>
          <summary>See Card Kayıtları (${seeCardList.length})</summary>
          <div class="ozet-details-body">${kayitDetayListesiHtml(seeCardList)}</div>
        </details>
        <details class="ozet-details person-kayit-details">
          <summary>Eksik/İzinli Personel Kayıtları (${izinliList.length})</summary>
          <div class="ozet-details-body">${kayitDetayListesiHtml(izinliList)}</div>
        </details>
      </div>
      <div class="modal-footer">
        <span></span>
        <button type="button" class="btn-primary" id="personDetailCloseBtn">Kapat</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('.modal-close').addEventListener('click', close);
  overlay.querySelector('#personDetailCloseBtn').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
}

// ================== SKT / SURE TAKIBI ==================

// Gunluk uyari: sayfa yenilemeye gerek kalmadan, sekme acik oldukca her gun
// (SKT'ye 3 gun ve altinda kalan veya suresi dolmus kayit varsa) bir kez uyarir.
const SKT_SON_UYARI_KEY = 'wct_dashboard_skt_son_uyari';
let sktGunlukKontrolIntervalId = null;

function bugunAnahtari() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function sktGunlukKontrol() {
  if (typeof currentUser === 'undefined' || !currentUser) return; // giris yapilmamis
  let bugunGosterildi = false;
  try { bugunGosterildi = localStorage.getItem(SKT_SON_UYARI_KEY) === bugunAnahtari(); } catch (e) { /* yoksay */ }
  if (bugunGosterildi) return;

  try {
    const res = await fetch('/api/skt');
    if (!res.ok) return;
    state.sktList = await res.json();
    renderSktTable();
  } catch (err) {
    return; // baglanti yok: bir sonraki kontrolde tekrar denenir
  }

  const kritik = (state.sktList || [])
    .map(item => ({ item, info: computeSktInfo(item) }))
    .filter(x => x.info.durum !== 'green')
    .sort((x, y) => x.info.kalanGun - y.info.kalanGun);
  if (kritik.length === 0) return;

  checkSktWarningsAndPopup();

  // Masaustu bildirimleri acik ise ayrica bildirim gonder
  try {
    if ('Notification' in window && Notification.permission === 'granted' && localStorage.getItem(BILDIRIM_ENABLED_KEY) === '1') {
      const govde = kritik.slice(0, 4).map(({ item, info }) =>
        `${item.ad}: ${info.kalanGun < 0 ? Math.abs(info.kalanGun) + ' gün önce doldu' : info.kalanGun === 0 ? 'bugün doluyor' : info.kalanGun + ' gün kaldı'}`
      ).join('\n');
      new Notification('⚠ SKT / Süre Uyarısı', { body: govde, tag: 'skt-gunluk', requireInteraction: true });
    }
  } catch (err) { console.error('[SKT] bildirim gonderilemedi:', err); }
}

function startSktGunlukKontrol() {
  if (sktGunlukKontrolIntervalId) return;
  // Sekme acik kaldikca 5 dakikada bir tarih/kayit kontrolu; ayrica sekmeye
  // geri donuldugunde hemen kontrol (gece yarisi gecildiyse yeni gun uyarisi).
  sktGunlukKontrolIntervalId = setInterval(sktGunlukKontrol, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sktGunlukKontrol(); });
  window.addEventListener('focus', sktGunlukKontrol);
}

function computeSktInfo(item) {
  const hazirlanma = new Date(item.hazirlanmaTarihi + 'T00:00:00');
  const sktDate = new Date(hazirlanma.getTime() + Number(item.sureGun || 0) * 86400000);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const kalanGun = Math.round((sktDate.getTime() - today.getTime()) / 86400000);
  let durum;
  if (kalanGun < 0) durum = 'red';
  else if (kalanGun <= 3) durum = 'yellow';
  else durum = 'green';
  return { sktDate, kalanGun, durum };
}

function formatDateTR(d) {
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}

function initSktForm() {
  const form = document.getElementById('sktForm');
  if (!form) { console.error('[initSktForm] #sktForm bulunamadi'); return; }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ad = document.getElementById('sktAd').value.trim();
    const hazirlanmaTarihi = document.getElementById('sktHazirlanma').value;
    const sureGun = Number(document.getElementById('sktSure').value);
    if (!ad || !hazirlanmaTarihi || !sureGun) return;

    const res = await fetch('/api/skt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ad, hazirlanmaTarihi, sureGun })
    });
    if (!res.ok) { alert('SKT kaydı eklenemedi.'); return; }
    form.reset();
    document.getElementById('sktSure').value = 21;
    await loadSktList();
    checkSktWarningsAndPopup();
  });
}

async function loadSktList() {
  const res = await fetch('/api/skt');
  state.sktList = await res.json();
  renderSktTable();
}

function renderSktTable() {
  const wrap = document.getElementById('sktTableWrap');
  if (!wrap) return;
  if (!state.sktList || state.sktList.length === 0) {
    wrap.innerHTML = `<p style="color:#6b7280;margin-top:14px;">Henüz takip edilen bir malzeme/çözelti eklenmedi.</p>`;
    return;
  }

  const rows = state.sktList.map(item => {
    const info = computeSktInfo(item);
    const badgeClass = info.durum === 'red' ? 'skt-badge-red' : info.durum === 'yellow' ? 'skt-badge-yellow' : 'skt-badge-green';
    const rowClass = info.durum === 'red' ? 'skt-row-red' : info.durum === 'yellow' ? 'skt-row-yellow' : '';
    const kalanText = info.kalanGun < 0
      ? `${Math.abs(info.kalanGun)} gün gecikti`
      : info.kalanGun === 0
        ? 'Bugün doluyor'
        : `${info.kalanGun} gün kaldı`;
    return `
      <tr class="${rowClass}">
        <td>${escapeHtml(item.ad)}</td>
        <td>${formatDateTR(new Date(item.hazirlanmaTarihi + 'T00:00:00'))}</td>
        <td>${item.sureGun} gün</td>
        <td>${formatDateTR(info.sktDate)}</td>
        <td><span class="skt-badge ${badgeClass}">${kalanText}</span></td>
        <td><button class="icon-btn danger" data-del-skt="${item.id}">Sil</button></td>
      </tr>`;
  }).join('');

  wrap.innerHTML = `
    <table class="actions-table skt-table" style="margin-top:14px;">
      <thead>
        <tr><th>Malzeme / Çözelti</th><th>Hazırlanma Tarihi</th><th>Süre</th><th>SKT Tarihi</th><th>Durum</th><th>İşlem</th></tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;

  wrap.querySelectorAll('[data-del-skt]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Bu takip kaydını silmek istediğinize emin misiniz?')) return;
      await fetch(`/api/skt/${btn.dataset.delSkt}`, { method: 'DELETE' });
      loadSktList();
    });
  });
}

// Sayfa acilisinda bir kez calisir: sarı/kırmızı durumda SKT varsa uyari penceresi gosterir
function checkSktWarningsAndPopup() {
  const list = state.sktList || [];
  const critical = list
    .map(item => ({ item, info: computeSktInfo(item) }))
    .filter(x => x.info.durum === 'red' || x.info.durum === 'yellow')
    .sort((a, b) => a.info.kalanGun - b.info.kalanGun);

  if (critical.length === 0) return;

  // Ust uste birden fazla uyari penceresi acilmasin
  document.querySelectorAll('.skt-warning-overlay').forEach(el => el.remove());
  // Bugun icin uyari gosterildi (gunluk kontrol ayni gun tekrar acmasin)
  try { localStorage.setItem(SKT_SON_UYARI_KEY, bugunAnahtari()); } catch (e) { /* yoksay */ }

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay skt-warning-overlay';
  overlay.innerHTML = `
    <div class="modal-box skt-warning-box">
      <div class="modal-header" style="background:#b91c1c;">
        <h3>⚠ SKT / Süre Uyarısı</h3>
        <button class="modal-close" type="button">✕</button>
      </div>
      <div class="modal-body">
        <p style="margin:0 0 10px 0;font-size:13.5px;color:var(--text);">Aşağıdaki malzeme/çözeltilerin süresi doldu veya dolmak üzere:</p>
        ${critical.map(({ item, info }) => `
          <div class="skt-warning-item ${info.durum === 'red' ? 'skt-warning-red' : 'skt-warning-yellow'}">
            <strong>${escapeHtml(item.ad)}</strong> —
            ${info.kalanGun < 0 ? `${Math.abs(info.kalanGun)} gün önce süresi doldu!` : info.kalanGun === 0 ? 'bugün doluyor!' : `${info.kalanGun} gün kaldı`}
            <span class="skt-warning-date">(SKT: ${formatDateTR(info.sktDate)})</span>
          </div>
        `).join('')}
      </div>
      <div class="modal-footer">
        <span></span>
        <button type="button" class="btn-primary" id="sktWarningOkBtn">Anladım</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('.modal-close').addEventListener('click', close);
  overlay.querySelector('#sktWarningOkBtn').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
}

// ================== MASAUSTU BILDIRIMLERI (TARAYICI Notification API) ==================
// Bu sistem sertifika/HTTPS/service worker/push altyapisi GEREKTIRMEZ.
// Sadece tarayicinin yerlesik Notification API'sini kullanir; WCT Panosu
// sekmesi bilgisayarda acik oldugu surece (arka planda da olabilir) calisir.
// Telefon push bildirimleri (sertifika/HTTPS gerektiren, sorunlu) kaldirildi.

const MY_PERSONEL_ID_KEY = 'wct_dashboard_my_personel_id';
const BILDIRIM_ENABLED_KEY = 'wct_dashboard_bildirim_enabled';
let bildirimKontrolIntervalId = null;

function initBildirimUI() {
  const selectEl = document.getElementById('bildirimPersonelSelect');
  const enableBtn = document.getElementById('bildirimEtkinlestirBtn');
  const testBtn = document.getElementById('bildirimTestBtn');
  const disableBtn = document.getElementById('bildirimKapatBtn');
  const statusBox = document.getElementById('bildirimDurumBox');
  if (!enableBtn) return; // bu bolum HTML'de yoksa sessizce cik

  function setStatus(msg, cls) {
    if (!statusBox) return;
    statusBox.textContent = msg;
    statusBox.className = 'modal-save-status' + (cls ? ' ' + cls : '');
  }

  function refreshUIState() {
    if (selectEl) fillPersonelSelect(selectEl, localStorage.getItem(MY_PERSONEL_ID_KEY) || '');

    if (!('Notification' in window)) {
      setStatus('Bu tarayıcı masaüstü bildirimlerini desteklemiyor.', 'error');
      enableBtn.disabled = true;
      return;
    }

    const enabled = localStorage.getItem(BILDIRIM_ENABLED_KEY) === '1' && Notification.permission === 'granted';
    if (enabled) {
      enableBtn.textContent = '🔔 Bildirimler Açık (kişiyi değiştirmek için tekrar basın)';
      testBtn.style.display = 'inline-block';
      disableBtn.style.display = 'inline-block';
      setStatus('✓ Bu bilgisayarda bildirimler etkin.', 'saved');
    } else {
      enableBtn.textContent = '🔔 Bu Bilgisayarda Bildirimleri Etkinleştir';
      testBtn.style.display = 'none';
      disableBtn.style.display = 'none';
      setStatus('');
    }
  }

  enableBtn.addEventListener('click', async () => {
    if (!('Notification' in window)) {
      alert('Bu tarayıcı masaüstü bildirimlerini desteklemiyor.');
      return;
    }
    const personelId = selectEl ? selectEl.value : '';
    if (!personelId) {
      alert('Lütfen önce hangi personel adına bildirim alacağınızı seçin.');
      return;
    }

    if (Notification.permission === 'denied') {
      setStatus('⚠ Bildirimler tarayıcı tarafından engellenmiş. Adres çubuğundaki kilit/site ayarları simgesinden "Bildirimler" iznini manuel olarak "İzin Ver" yapıp tekrar deneyin.', 'error');
      return;
    }

    setStatus('İzin isteniyor…', 'saving');
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setStatus('Bildirim izni verilmedi. Tarayıcı ayarlarından izin vermeniz gerekir.', 'error');
        return;
      }

      localStorage.setItem(MY_PERSONEL_ID_KEY, personelId);
      localStorage.setItem(BILDIRIM_ENABLED_KEY, '1');
      showToast('Bu bilgisayarda bildirimler etkinleştirildi.');
      refreshUIState();
      startBildirimKontrolDongusu();

      // hemen bir kere kontrol et (beklemeden)
      checkGorevBildirimleriVeGoster();
    } catch (err) {
      console.error('[bildirim] etkinleştirme hatası:', err);
      setStatus('⚠ Etkinleştirilemedi: ' + err.message, 'error');
    }
  });

  if (testBtn) {
    testBtn.addEventListener('click', () => {
      if (Notification.permission !== 'granted') {
        setStatus('⚠ Önce bildirimleri etkinleştirmeniz gerekir.', 'error');
        return;
      }
      try {
        new Notification('✅ Test Bildirimi', {
          body: 'WCT Panosu bildirimleri bu bilgisayarda çalışıyor.',
          icon: undefined
        });
        setStatus('✓ Test bildirimi gönderildi.', 'saved');
      } catch (err) {
        setStatus('⚠ Test bildirimi gönderilemedi: ' + err.message, 'error');
      }
    });
  }

  if (disableBtn) {
    disableBtn.addEventListener('click', () => {
      localStorage.setItem(BILDIRIM_ENABLED_KEY, '0');
      stopBildirimKontrolDongusu();
      setStatus('Bu bilgisayarda bildirimler kapatıldı.', '');
      refreshUIState();
    });
  }

  refreshUIState();

  // Sayfa acilirken bildirimler zaten etkinse periyodik kontrolu baslat
  if (localStorage.getItem(BILDIRIM_ENABLED_KEY) === '1' && Notification.permission === 'granted') {
    startBildirimKontrolDongusu();
  }
}

function startBildirimKontrolDongusu() {
  if (bildirimKontrolIntervalId) return; // zaten calisiyor
  // her 10 dakikada bir kontrol et
  bildirimKontrolIntervalId = setInterval(checkGorevBildirimleriVeGoster, 10 * 60 * 1000);
}

function stopBildirimKontrolDongusu() {
  if (bildirimKontrolIntervalId) {
    clearInterval(bildirimKontrolIntervalId);
    bildirimKontrolIntervalId = null;
  }
}

function bugunTarihStrClient() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}

// Size atanan gorevlerden son tarihi yaklasan/gecmis olanlar icin gercek
// tarayici (masaustu) bildirimi gosterir. Ayni gorev icin ayni gun tekrar
// bildirim gostermemek adina, sunucudaki gorev kaydina 'sonBildirimTarihi'
// yazilir (mevcut PUT /api/notlar/:id ucu yeniden kullanilir).
async function checkGorevBildirimleriVeGoster() {
  if (localStorage.getItem(BILDIRIM_ENABLED_KEY) !== '1') return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const myId = localStorage.getItem(MY_PERSONEL_ID_KEY);
  if (!myId) return;

  try {
    const res = await fetch('/api/notlar');
    const notlar = await res.json();
    const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
    const bugunStr = bugunTarihStrClient();

    for (const gorev of notlar) {
      if (gorev.tip !== 'gorev' || gorev.durum === 'Tamamlandı' || gorev.personelId !== myId || !gorev.bitisTarihi) continue;

      const bitis = new Date(gorev.bitisTarihi + 'T00:00:00');
      if (isNaN(bitis.getTime())) continue;
      const kalanGun = Math.round((bitis.getTime() - bugun.getTime()) / 86400000);

      let asama = null;
      if (kalanGun < 0) asama = 'gecti';
      else if (kalanGun <= 1) asama = 'yaklasti';
      if (!asama) continue;

      // ayni gorev icin bugun zaten bildirim gosterildiyse atla
      if (gorev.sonBildirimTarihi === bugunStr) continue;

      const title = asama === 'gecti' ? '⚠ Görev Süresi Doldu' : '⏰ Görev Yaklaşıyor';
      const tarihMetni = kalanGun === 0 ? 'bugün' : (kalanGun < 0 ? `${Math.abs(kalanGun)} gün önce (${gorev.bitisTarihi})` : `yarın (${gorev.bitisTarihi})`);
      const body = `${gorev.baslik || 'Görev'} — son tarih: ${tarihMetni}`;

      try {
        const notif = new Notification(title, { body, tag: 'gorev-' + gorev.id, requireInteraction: true });
        notif.onclick = () => { window.focus(); notif.close(); };
      } catch (err) {
        console.error('[bildirim] gösterilemedi:', err);
      }

      // tekrar gostermemek icin sunucuya isaretle
      try {
        await fetch(`/api/notlar/${gorev.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sonBildirimTarihi: bugunStr, sonBildirimAsama: asama })
        });
      } catch (err) {
        console.error('[bildirim] sunucuya işaretlenemedi:', err);
      }
    }
  } catch (err) {
    console.error('[bildirim] kontrol hatası:', err);
  }
}

// Bildirim izni olmasa bile (izin vermediler) ek bir guvenlik agi: sayfa her
// acildiginda, "Ben kimim" olarak secilmis kisinin yaklasan/gecmis gorevleri
// varsa uygulama icinde bir uyari penceresi gosterir.
async function checkGorevlerimVeUyar() {
  const myId = localStorage.getItem(MY_PERSONEL_ID_KEY);
  if (!myId) return; // henuz kimlik secilmemis, sessizce cik

  try {
    const res = await fetch('/api/notlar');
    const notlar = await res.json();
    const bugun = new Date(); bugun.setHours(0, 0, 0, 0);

    const kritikGorevler = notlar
      .filter(n => n.tip === 'gorev' && n.durum !== 'Tamamlandı' && n.personelId === myId && n.bitisTarihi)
      .map(n => {
        const bitis = new Date(n.bitisTarihi + 'T00:00:00');
        const kalanGun = Math.round((bitis.getTime() - bugun.getTime()) / 86400000);
        return { gorev: n, kalanGun };
      })
      .filter(x => x.kalanGun <= 1)
      .sort((a, b) => a.kalanGun - b.kalanGun);

    if (kritikGorevler.length === 0) return;

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal-box skt-warning-box">
        <div class="modal-header" style="background:#b91c1c;">
          <h3>⏰ Size Atanan Görevler</h3>
          <button class="modal-close" type="button">✕</button>
        </div>
        <div class="modal-body">
          <p style="margin:0 0 10px 0;font-size:13.5px;color:var(--text);">Yaklaşan veya süresi geçmiş göreviniz var:</p>
          ${kritikGorevler.map(({ gorev, kalanGun }) => `
            <div class="skt-warning-item ${kalanGun < 0 ? 'skt-warning-red' : 'skt-warning-yellow'}">
              <strong>${escapeHtml(gorev.baslik || 'Görev')}</strong> —
              ${kalanGun < 0 ? `${Math.abs(kalanGun)} gün önce süresi doldu!` : kalanGun === 0 ? 'bugün doluyor!' : 'yarın doluyor'}
              <span class="skt-warning-date">(Son tarih: ${formatDateSimpleTR(gorev.bitisTarihi)})</span>
            </div>
          `).join('')}
        </div>
        <div class="modal-footer">
          <span></span>
          <button type="button" class="btn-primary" id="gorevUyariOkBtn">Anladım</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.querySelector('.modal-close').addEventListener('click', close);
    overlay.querySelector('#gorevUyariOkBtn').addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  } catch (err) {
    console.error('[gorev-uyari] kontrol hatası:', err);
  }
}
