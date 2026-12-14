'use strict';
/* =============================================================================
   My Study Vault — application logic
   ========================================================================== */
const $ = id => document.getElementById(id);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const DB_NAME = 'MyStudyVaultDB', DB_VERSION = 2, STORE = 'vaultItems';
const FOLDERS_KEY = 'vault_folders_v3', SEED_KEY = 'vault_v3_seeded';
const THEME_KEY = 'vault_theme_v3', ACTIVITY_KEY = 'vault_activity_v3', GOAL_KEY = 'vault_goal_v3';
const FONT_KEY = 'vault_reader_font_v3', SANS_KEY = 'vault_reader_sans_v3';
const LAYOUT_KEY = 'vault_layout_v3';

const COLORS = {
  violet: '#a78bfa', pink: '#f472b6', amber: '#fbbf24', emerald: '#34d399',
  sky: '#38bdf8', rose: '#fb7185', teal: '#2dd4bf', orange: '#fb923c'
};
const TONES = {
  accent:  { bg: 'rgba(139,124,246,.13)', bd: 'rgba(139,124,246,.34)', fg: 'var(--accent-ink)' },
  emerald: { bg: 'rgba(62,207,154,.13)',  bd: 'rgba(62,207,154,.34)',  fg: 'var(--emerald)' },
  rose:    { bg: 'rgba(251,113,133,.12)', bd: 'rgba(251,113,133,.32)', fg: 'var(--rose)' },
  amber:   { bg: 'rgba(242,181,68,.13)',  bd: 'rgba(242,181,68,.34)',  fg: 'var(--amber)' },
  cyan:    { bg: 'rgba(83,200,240,.12)',  bd: 'rgba(83,200,240,.32)',  fg: 'var(--cyan)' },
  pink:    { bg: 'rgba(244,114,182,.12)', bd: 'rgba(244,114,182,.32)', fg: 'var(--pink)' },
  sky:     { bg: 'rgba(90,167,247,.12)',  bd: 'rgba(90,167,247,.32)',  fg: 'var(--sky)' },
  teal:    { bg: 'rgba(45,212,191,.12)',  bd: 'rgba(45,212,191,.32)',  fg: 'var(--teal)' },
  orange:  { bg: 'rgba(251,146,60,.12)',  bd: 'rgba(251,146,60,.32)',  fg: 'var(--orange)' }
};
const TYPE_META = {
  text:  { label: 'লেখা',  color: COLORS.emerald, icon: 'file-text' },
  pdf:   { label: 'PDF',   color: COLORS.rose,    icon: 'file-type-2' },
  video: { label: 'ভিডিও', color: COLORS.violet,  icon: 'video' },
  image: { label: 'ছবি',   color: COLORS.amber,   icon: 'image' }
};
const CAT_META = {
  book:     { label: 'PDF বই',          color: COLORS.rose },
  note:     { label: 'নোটস',            color: COLORS.emerald },
  practice: { label: 'প্র্যাকটিস শিট',  color: COLORS.amber }
};
const CATS = ['book', 'note', 'practice'];
const LANGS = [
  ['bn', 'বাংলা'], ['en', 'English'], ['hi', 'हिन्दी'], ['ar', 'العربية'], ['ur', 'اردو'],
  ['fr', 'Français'], ['es', 'Español'], ['de', 'Deutsch'], ['it', 'Italiano'], ['ja', '日本語'],
  ['ko', '한국어'], ['zh-CN', '中文'], ['ru', 'Русский']
];
const DEFAULT_FOLDERS = [
  { id: 'f-paragraph',   name: 'Paragraph',   color: 'emerald' },
  { id: 'f-composition', name: 'Composition', color: 'sky' },
  { id: 'f-dialogue',    name: 'Dialogue',    color: 'pink' },
  { id: 'f-science',     name: 'Science',     color: 'teal' },
  { id: 'f-english',     name: 'English',     color: 'amber' }
];

const state = {
  items: [], folders: [],
  view: 'vault',
  typeFilter: 'all',
  folderFilter: 'all',       // all | none | trash | folderId
  subjectFilter: '',
  sort: 'newest',
  onlyImportant: false, onlyReview: false, onlyUnstudied: false, onlyPinned: false,
  layout: localStorage.getItem(LAYOUT_KEY) || 'grid',
  hubTab: 'all',
  hubVideoId: null,
  readerId: null,
  editingId: null,
  readerFont: Number(localStorage.getItem(FONT_KEY)) || 18,
  readerSans: localStorage.getItem(SANS_KEY) === '1',
  recall: false,
  zen: false,
  pendingDelete: null,
  folderDraft: null,
  palette: { open: false, index: 0, results: [] },
  urls: new Map(),
  tts: { utter: null }
};

/* ------------------------------- helpers -------------------------------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const wordCount = t => (t || '').trim().split(/\s+/).filter(Boolean).length;
const readMinutes = t => Math.max(1, Math.round(wordCount(t) / 180));
const isBangla = t => { const s = String(t || ''); return (s.match(/[\u0980-\u09FF]/g) || []).length / Math.max(s.length, 1) > 0.2; };
const fmtDate = iso => new Date(iso).toLocaleDateString('bn-BD', { year: 'numeric', month: 'short', day: 'numeric' });
const fmtShort = iso => new Date(iso).toLocaleDateString('bn-BD', { month: 'short', day: 'numeric' });
const icons = () => { if (window.lucide) window.lucide.createIcons(); };
const toneBadge = t => { const x = TONES[t] || TONES.accent; return `background:${x.bg};border-color:${x.bd};color:${x.fg}`; };
const toneTile = t => { const x = TONES[t] || TONES.accent; return `background:${x.bg};color:${x.fg}`; };
const pill = hex => `background:${hex}1f;border-color:${hex}55;color:${hex}`;
const folderOf = item => state.folders.find(f => f.id === item.folderId) || null;
const colorOf = name => COLORS[name] || COLORS.violet;
const typeOf = item => TYPE_META[item.type] || TYPE_META.text;
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const uid = () => 'i-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const dayKey = (d = new Date()) => {
  const x = new Date(d);
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
};
const parseTags = s => String(s || '').split(',').map(t => t.trim().replace(/^#/, '')).filter(Boolean).slice(0, 12);

/* -------------------------------- toast --------------------------------- */
function toast(msg, type = 'info', action = null) {
  const host = $('toasts');
  if (!host) return;
  const tone = { success: 'emerald', error: 'rose', info: 'accent' }[type] || 'accent';
  const ico = { success: 'check-circle-2', error: 'alert-circle', info: 'info' }[type] || 'info';
  const el = document.createElement('div');
  el.className = 'toast';
  el.style.borderLeftColor = TONES[tone].fg;
  el.innerHTML = `<i data-lucide="${ico}" style="color:${TONES[tone].fg}"></i>
    <span class="tt">${esc(msg)}</span>`;
  if (action) {
    const b = document.createElement('button');
    b.textContent = action.label;
    b.addEventListener('click', () => { action.fn(); el.remove(); });
    el.appendChild(b);
  }
  host.appendChild(el);
  icons();
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateX(18px)'; }, 4200);
  setTimeout(() => el.remove(), 4620);
}

/* -------------------------------- theme --------------------------------- */
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  localStorage.setItem(THEME_KEY, t);
  const btn = $('theme-toggle');
  if (btn) btn.innerHTML = `<i data-lucide="${t === 'dark' ? 'sun' : 'moon'}"></i>`;
  icons();
}
function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || 'dark';
  applyTheme(cur === 'dark' ? 'light' : 'dark');
}

/* -------------------------------- storage ------------------------------- */
let db = null;
function openDB() {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = e => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = e => { db = e.target.result; res(); };
    req.onerror = e => rej(e.target.error);
  });
}
const dbAll = () => new Promise((res, rej) => {
  const r = db.transaction(STORE).objectStore(STORE).getAll();
  r.onsuccess = () => res(r.result || []); r.onerror = () => rej(r.error);
});
const dbPut = item => new Promise((res, rej) => {
  const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(item);
  tx.oncomplete = () => res(item); tx.onerror = () => rej(tx.error);
});
const dbDel = id => new Promise((res, rej) => {
  const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).delete(id);
  tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
});
const saveFolders = () => localStorage.setItem(FOLDERS_KEY, JSON.stringify(state.folders));
function loadFolders() {
  try {
    const f = JSON.parse(localStorage.getItem(FOLDERS_KEY));
    state.folders = Array.isArray(f) && f.length ? f : DEFAULT_FOLDERS.map(x => ({ ...x }));
  } catch { state.folders = DEFAULT_FOLDERS.map(x => ({ ...x })); }
  saveFolders();
}

/* ------------------------------- activity ------------------------------- */
let activity = { days: {}, sessions: [] };
function loadActivity() {
  try {
    const a = JSON.parse(localStorage.getItem(ACTIVITY_KEY));
    activity = (a && typeof a === 'object') ? { days: a.days || {}, sessions: Array.isArray(a.sessions) ? a.sessions : [] } : { days: {}, sessions: [] };
  } catch { activity = { days: {}, sessions: [] }; }
}
function saveActivity() { localStorage.setItem(ACTIVITY_KEY, JSON.stringify(activity)); }
function addMinutes(m) {
  if (!m || m <= 0) return;
  const k = dayKey();
  activity.days[k] = Math.round(((activity.days[k] || 0) + m) * 10) / 10;
  saveActivity();
}
function addSession() { activity.sessions.push(new Date().toISOString()); saveActivity(); }
function sessionsOn(k = dayKey()) { return activity.sessions.filter(s => dayKey(new Date(s)) === k).length; }
function streak() {
  const today = new Date(); let d = new Date(today); let n = 0;
  if (!(activity.days[dayKey(d)] > 0)) d.setDate(d.getDate() - 1);
  while (activity.days[dayKey(d)] > 0) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function totalMinutes() { return Object.values(activity.days).reduce((a, b) => a + (Number(b) || 0), 0); }
const dailyGoal = () => { const g = Number(localStorage.getItem(GOAL_KEY)); return g > 0 ? g : 30; };
function setGoal(n) { localStorage.setItem(GOAL_KEY, String(n)); }

/* -------------------------------- media --------------------------------- */
function sourceOf(item) {
  if (item.file instanceof Blob) {
    if (!state.urls.has(item.id)) state.urls.set(item.id, URL.createObjectURL(item.file));
    return state.urls.get(item.id);
  }
  return item.fileData || item.url || '';
}
function embedUrl(url) {
  if (!url) return null;
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const dr = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (dr) return `https://drive.google.com/file/d/${dr[1]}/preview`;
  return null;
}
const readAsDataURL = file => new Promise((res, rej) => {
  const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(file);
});

/* ===== extracted script block ===== */

/* ------------------------------ seed data ------------------------------- */
const SAMPLE = [
  {
    id: 'sample-dengue', type: 'text', category: 'note', folderId: 'f-paragraph',
    studied: false, important: true, review: false, pinned: false, tags: ['paragraph', 'hsc', 'disease'],
    title: 'Dengue Fever (Paragraph — 10 Marks)', subject: 'English 2nd Paper',
    content: `Dengue fever is a dangerous disease spread by mosquitoes. It is caused by the bite of a female Aedes mosquito that carries the dengue virus. This mosquito usually bites during the daytime, especially in the morning and before evening. The main symptoms of dengue are high fever, severe headache, pain behind the eyes, muscle and joint pain, and sometimes red rashes on the body. If it is not treated properly, it can become very serious and lower the number of platelets in the blood, which can even cause death. There is no special medicine to kill the dengue virus directly. So, patients must take enough rest, drink plenty of fluids, and take paracetamol only on a doctor's advice. Preventing dengue is much easier than curing it. We must keep our homes clean and not let water stay in flower pots, buckets, tires, or open containers for more than two or three days.`,
    createdAt: new Date().toISOString()
  },
  {
    id: 'sample-guide', type: 'text', category: 'note', folderId: null,
    studied: false, important: false, review: true, pinned: true, tags: ['guide', 'শুরু'],
    title: 'স্বাগতম — ভল্ট ব্যবহারের নিয়ম', subject: 'User Guide',
    content: `এই ভল্টে আপনি প্যারাগ্রাফ, কম্পোজিশন, ডায়ালগ, নোটস, PDF ও ভিডিও রাখতে পারেন।

## দ্রুত শুরু
১. বাম পাশের ফোল্ডার থেকে ক্যাটাগরি বেছে নিন, অথবা নতুন ফোল্ডার বানান।
২. **Ctrl + K** চেপে যেকোনো কিছু খুঁজুন বা কমান্ড দিন।
৩. ⭐ দিয়ে গুরুত্বপূর্ণ আইটেম চিহ্নিত করুন, 🔖 দিয়ে "পরে পড়ব" তালিকায় রাখুন।
৪. **P** চেপে পোমোডোরো শুরু করুন — প্রতিটি সেশন আপনার হিসাবে যোগ হবে।
৫. রিডারে **মুখস্থ মোড** চালু করলে লেখা ঝাপসা হয়ে যাবে — ক্লিক করে মিলিয়ে দেখুন।

## নোট
সব ডেটা আপনার ব্রাউজারেই (IndexedDB) থাকে। ব্যাকআপ থেকে \`data.json\` নামিয়ে রাখলে যেকোনো ডিভাইসে ফিরিয়ে আনতে পারবেন।`,
    createdAt: new Date().toISOString()
  },
  {
    id: 'sample-gravity', type: 'text', category: 'note', folderId: 'f-science',
    studied: false, important: false, review: false, pinned: false, tags: ['physics', 'সূত্র', 'hsc'],
    title: 'মহাকর্ষ ও অভিকর্ষ — মূল সূত্রগুলো', subject: 'Physics 1st Paper',
    content: `## নিউটনের মহাকর্ষ সূত্র
দুটি বস্তুর মধ্যে আকর্ষণ বল তাদের ভরের গুণফলের সমানুপাতিক এবং দূরত্বের বর্গের ব্যস্তানুপাতিক।

**F = G · (m₁m₂) / r²**

- G = 6.674 × 10⁻¹¹ N·m²/kg²
- r = দুই বস্তুর কেন্দ্রের দূরত্ব

## অভিকর্ষজ ত্বরণ
পৃথিবীর سطحে **g = GM / R² ≈ 9.8 m/s²**।

> উচ্চতা বাড়লে g কমে, কারণ কার্যকর দূরত্ব (R + h) বাড়ে।

## গুরুত্বপূর্ণ ফলাফল
1. মুক্ত পতনের ক্ষেত্রে **v = u + gt** এবং **h = ut + ½gt²**
2. কৃত্রিম উপগ্রহের কক্ষীয় বেগ **v = √(GM / r)**
3. মুক্তি বেগ **vₑ = √(2GM / R) ≈ 11.2 km/s**`,
    createdAt: new Date(Date.now() - 864e5).toISOString()
  },
  {
    id: 'sample-trig', type: 'text', category: 'practice', folderId: 'f-science',
    studied: false, important: false, review: true, pinned: false, tags: ['math', 'practice', 'trigonometry'],
    title: 'ত্রিকোণমিতি — ২০টি অনুশীলনী', subject: 'Higher Math',
    content: `## সূত্র ঝালিয়ে নিন
- sin²θ + cos²θ = 1
- tanθ = sinθ / cosθ
- sin(α ± β) = sinα cosβ ± cosα sinβ

## অনুশীলনী
১. প্রমাণ কর: (1 − cosθ) / sinθ = sinθ / (1 + cosθ)
২. সমাধান কর: 2sin²θ − 3sinθ + 1 = 0
৩. সরল কর: sin75° এর মান নির্ণয় কর।
৪. প্রমাণ কর: tan²θ + 1 = sec²θ
৫. একটি ৩০° কোণে ঝোঁকানো সমতলে ১০ kg ভরের বস্তুর উপর ক্রিয়াশীল উপাংশ নির্ণয় কর।

**টিপস:** প্রতিটি অঙ্ক শেষে একক ও চিহ্ন যাচাই করুন।`,
    createdAt: new Date(Date.now() - 2 * 864e5).toISOString()
  },
  {
    id: 'sample-video', type: 'video', folderId: null, category: 'note',
    studied: false, important: false, review: false, pinned: false, tags: ['calculus', 'video'],
    title: 'Khan Academy — Introduction to Limits', subject: 'Higher Math',
    url: 'https://www.youtube.com/watch?v=riXcZT2ICjA',
    caption: 'লিমিটের ধারণা — ভিডিও ক্লাস (স্টাডি হাব থেকে চালান)',
    createdAt: new Date(Date.now() - 3 * 864e5).toISOString()
  }
];

async function loadData() {
  await openDB();
  let local = await dbAll();
  // Auto-seed disabled: start with an empty vault (user preference).
  if (!localStorage.getItem(SEED_KEY)) {
    localStorage.setItem(SEED_KEY, '1');
  }
  let repo = [];
  try {
    const r = await fetch('./data.json?t=' + Date.now());
    if (r.ok) {
      const parsed = await r.json();
      repo = Array.isArray(parsed) ? parsed : (parsed.items || []);
    }
  } catch (_) { /* optional */ }
  const map = new Map();
  (Array.isArray(repo) ? repo : []).forEach(i => i && i.id && map.set(i.id, i));
  local.forEach(i => map.set(i.id, i));
  state.items = [...map.values()];
}

/* ------------------------------ filtering ------------------------------- */
function visibleItems() {
  const list = state.items.filter(i => {
    if (state.folderFilter === 'trash') { if (!i.trashed) return false; }
    else if (i.trashed) return false;
    if (state.folderFilter === 'none' && i.folderId) return false;
    if (state.folderFilter !== 'all' && state.folderFilter !== 'none' && state.folderFilter !== 'trash' && i.folderId !== state.folderFilter) return false;
    if (state.typeFilter !== 'all' && i.type !== state.typeFilter) return false;
    if (state.subjectFilter && i.subject !== state.subjectFilter) return false;
    if (state.onlyImportant && !i.important) return false;
    if (state.onlyReview && !i.review) return false;
    if (state.onlyPinned && !i.pinned) return false;
    if (state.onlyUnstudied && i.studied) return false;
    return true;
  });
  const byNew = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);
  const cmp = {
    newest: byNew,
    oldest: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
    az: (a, b) => String(a.title).localeCompare(String(b.title), 'bn'),
    unstudied: (a, b) => a.studied === b.studied ? byNew(a, b) : (a.studied ? 1 : -1),
    progress: (a, b) => (b.progress || 0) - (a.progress || 0)
  }[state.sort] || byNew;
  return list.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || cmp(a, b));
}

/* ------------------------------- rendering ------------------------------ */
function renderHero() {
  const h = new Date().getHours();
  $('greeting').textContent = h < 12 ? 'শুভ সকাল' : h < 16 ? 'শুভ দুপুর' : h < 19 ? 'শুভ বিকেল' : 'শুভ সন্ধ্যা';
  const today = new Date().toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  $('today-date').textContent = today;
  const live = state.items.filter(i => !i.trashed);
  $('h-total').textContent = live.length;
  $('h-studied').textContent = live.filter(i => i.studied).length;
  $('h-streak').textContent = streak();
  $('h-review').textContent = live.filter(i => i.review && !i.studied).length;

  const goal = dailyGoal();
  const minutes = activity.days[dayKey()] || 0;
  const pct = clamp(Math.round(minutes / goal * 100), 0, 100);
  const C = 251.33;
  const ring = $('goal-ring-value');
  if (ring) { ring.setAttribute('stroke-dashoffset', String(C * (1 - pct / 100))); }
  $('goal-pct').textContent = pct + '%';
  $('goal-text').textContent = `${minutes} / ${goal} মিনিট`;
  const left = Math.max(0, goal - minutes);
  $('goal-hint').textContent = left ? `আরও ${Math.ceil(left)} মিনিট বাকি` : 'আজকের লক্ষ্য পূরণ হয়েছে 🎉';
  $('hero-sub-extra').textContent = `${state.folders.length}টি ফোল্ডার · ${streak()} দিনের স্ট্রিক`;
}

function renderContinue() {
  const card = $('continue-card');
  const live = state.items.filter(i => !i.trashed && i.type === 'text' && i.progress > 0.04 && i.progress < 0.95);
  live.sort((a, b) => new Date(b.lastOpenedAt || 0) - new Date(a.lastOpenedAt || 0));
  const item = live[0];
  if (!item) { card.classList.add('hidden'); return; }
  card.classList.remove('hidden');
  $('continue-title').textContent = item.title;
  $('continue-btn').onclick = () => openReader(item.id);
}

function renderFolders() {
  const host = $('folder-list');
  const live = state.items.filter(i => !i.trashed);
  const row = (id, name, color, count, on) => {
    const c = colorOf(color);
    return `<button class="folder-row ${on ? 'on' : ''}" data-action="filter-folder" data-id="${esc(id)}">
      <i data-lucide="folder" style="color:${c}"></i><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(name)}</span>
      <span class="count">${count}</span>
      ${id !== 'all' && id !== 'none' ? `<span class="edit" data-action="edit-folder" data-id="${esc(id)}" title="ফোল্ডার এডিট"><i data-lucide="pencil" style="width:11px;height:11px"></i></span>` : ''}
    </button>`;
  };
  let html = row('all', 'সব আইটেম', 'violet', live.length, state.folderFilter === 'all');
  html += row('none', 'ফোল্ডার ছাড়া', 'sky', live.filter(i => !i.folderId).length, state.folderFilter === 'none');
  html += state.folders.map(f => row(f.id, f.name, f.color, live.filter(i => i.folderId === f.id).length, state.folderFilter === f.id)).join('');
  host.innerHTML = html;

  const tags = new Map();
  live.forEach(i => (i.tags || []).forEach(t => tags.set(t, (tags.get(t) || 0) + 1)));
  const sorted = [...tags.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14);
  $('tag-list').innerHTML = sorted.map(([t, n]) =>
    `<button class="tag" data-action="tag" data-id="${esc(t)}" style="cursor:pointer" title="${n}টি আইটেম">#${esc(t)}</button>`).join('');
  $('tag-empty').classList.toggle('hidden', sorted.length > 0);
  $('trash-count').textContent = state.items.filter(i => i.trashed).length;
  const trashRow = document.querySelector('[data-action="filter-folder"][data-id="trash"]');
  if (trashRow) trashRow.classList.toggle('on', state.folderFilter === 'trash');
  icons();
}

function renderChips() {
  const types = [['all', 'সব', null], ...Object.entries(TYPE_META).map(([k, m]) => [k, m.label, m.icon])];
  const live = state.items.filter(i => !i.trashed);
  $('type-chips').innerHTML = types.map(([k, label, icon]) => {
    const n = k === 'all' ? live.length : live.filter(i => i.type === k).length;
    return `<button class="chip ${state.typeFilter === k ? 'on' : ''}" data-type-chip="${k}">
      ${icon ? `<i data-lucide="${icon}"></i>` : `<i data-lucide="layers"></i>`}${label}<span class="n">${n}</span></button>`;
  }).join('');

  const subjects = [...new Set(state.items.filter(i => !i.trashed && i.subject).map(i => i.subject))].sort((a, b) => a.localeCompare(b, 'bn'));
  const sel = $('subject-filter');
  sel.innerHTML = `<option value="">সব বিষয়</option>` + subjects.map(s => `<option value="${esc(s)}" ${state.subjectFilter === s ? 'selected' : ''}>${esc(s)}</option>`).join('');
  const dl = $('subject-list');
  if (dl) dl.innerHTML = subjects.map(s => `<option value="${esc(s)}"></option>`).join('');
}

function cardHTML(item) {
  const t = typeOf(item);
  const f = folderOf(item);
  const preview = item.type === 'text'
    ? (item.content || '').replace(/[#>*`_~\-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150)
    : (item.caption || item.url || item.file?.name || 'মিডিয়া ফাইল');
  const prog = Math.round((item.progress || 0) * 100);
  const trash = !!item.trashed;
  const tagHtml = (item.tags || []).slice(0, 4).map(x => `<span class="tag">#${esc(x)}</span>`).join('');
  const actionButtons = trash
    ? `<button class="btn btn-soft" data-action="restore" data-id="${item.id}" style="padding:.34rem .6rem;font-size:.7rem"><i data-lucide="rotate-ccw"></i>ফিরিয়ে আনুন</button>
       <button class="icon-btn xs danger" data-action="purge" data-id="${item.id}" title="স্থায়ীভাবে মুছুন"><i data-lucide="trash-2"></i></button>`
    : `<button class="btn btn-soft" data-action="open" data-id="${item.id}" style="padding:.34rem .6rem;font-size:.7rem"><i data-lucide="book-open"></i>পড়ুন</button>
       <button class="icon-btn xs" data-action="edit" data-id="${item.id}" title="সম্পাদনা"><i data-lucide="pencil"></i></button>
       <button class="icon-btn xs danger" data-action="delete" data-id="${item.id}" title="মুছুন"><i data-lucide="trash-2"></i></button>`;
  return `<article class="card" data-id="${item.id}" style="${trash ? 'opacity:.82' : ''}">
    <div>
      <div style="display:flex;align-items:flex-start;gap:.55rem;margin-bottom:.7rem">
        <div style="width:38px;height:38px;border-radius:11px;display:flex;align-items:center;justify-content:center;flex-shrink:0;${toneTile(item.type === 'text' ? 'emerald' : item.type === 'pdf' ? 'rose' : item.type === 'video' ? 'accent' : 'amber')}">
          <i data-lucide="${t.icon}" style="width:17px;height:17px"></i>
        </div>
        <div style="margin-left:auto;display:flex;align-items:center;gap:.25rem">
          ${trash ? '' : `
          <button class="toggle ${item.important ? 'on-amber' : ''}" data-action="flag" data-key="important" data-id="${item.id}" title="গুরুত্বপূর্ণ"><i data-lucide="star"></i></button>
          <button class="toggle ${item.pinned ? 'on-cyan' : ''}" data-action="flag" data-key="pinned" data-id="${item.id}" title="পিন করুন"><i data-lucide="pin"></i></button>
          <button class="toggle ${item.review ? 'on-pink' : ''}" data-action="flag" data-key="review" data-id="${item.id}" title="পরে পড়ব"><i data-lucide="bookmark"></i></button>`}
        </div>
      </div>
      <div style="display:flex;gap:.32rem;flex-wrap:wrap;margin-bottom:.5rem">
        <span class="badge" style="${toneBadge(item.type === 'text' ? 'emerald' : item.type === 'pdf' ? 'rose' : item.type === 'video' ? 'accent' : 'amber')}"><span class="dot" style="background:currentColor"></span>${t.label}</span>
        ${f ? `<span class="badge" style="${pill(colorOf(f.color))}"><span class="dot" style="background:currentColor"></span>${esc(f.name)}</span>` : ''}
        ${item.studied ? `<span class="badge" style="${toneBadge('emerald')}"><i data-lucide="check"></i>পড়া শেষ</span>` : ''}
      </div>
      <h3 class="card-title" data-action="open" data-id="${item.id}">${esc(item.title)}</h3>
      ${item.subject ? `<p class="faint font-bn" style="font-size:.68rem;margin-top:.15rem">${esc(item.subject)}</p>` : ''}
      <p class="card-preview">${esc(preview)}${preview.length >= 150 ? '…' : ''}</p>
      ${tagHtml ? `<div style="display:flex;gap:.3rem;flex-wrap:wrap;margin-top:.6rem">${tagHtml}</div>` : ''}
      ${item.type === 'text' && prog > 0 ? `<div class="card-progress"><div class="progress"><i style="width:${prog}%"></i></div><span>${prog}%</span></div>` : ''}
    </div>
    <div style="display:flex;align-items:center;gap:.4rem;margin-top:.95rem;padding-top:.75rem;border-top:1px solid var(--line)">
      <span class="faint" style="font-size:.64rem;display:flex;align-items:center;gap:.3rem"><i data-lucide="calendar" style="width:12px;height:12px"></i>${fmtShort(item.createdAt)}</span>
      ${item.type === 'text' ? `<span class="faint" style="font-size:.64rem">· ~${readMinutes(item.content)} মিনিট</span>` : ''}
      <div style="margin-left:auto;display:flex;align-items:center;gap:.3rem">${actionButtons}</div>
    </div>
  </article>`;
}

function renderVault() {
  renderHero(); renderContinue(); renderFolders(); renderChips();
  const list = visibleItems();
  $('vault-grid').classList.toggle('list-mode', state.layout === 'list');
  $('vault-grid').innerHTML = list.map(cardHTML).join('');
  $('vault-empty').classList.toggle('hidden', list.length > 0);
  $('trash-banner').classList.toggle('hidden', state.folderFilter !== 'trash');
  $('layout-toggle').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.layout === state.layout));
  icons();
}

/* ===== extracted script block ===== */

/* ------------------------------ item actions ---------------------------- */
async function saveItem(item) {
  await dbPut(item);
  const i = state.items.findIndex(x => x.id === item.id);
  if (i >= 0) state.items[i] = item; else state.items.push(item);
}

async function toggleFlag(id, key) {
  const item = state.items.find(i => i.id === id); if (!item) return;
  item[key] = !item[key];
  if (key === 'studied') item.progress = item[key] ? 1 : (item.progress || 0);
  await saveItem(item); renderVault(); if ($('view-stats').classList.contains('active')) renderStatsView();
  if (state.readerId === id) refreshReaderFlags();
  const labels = { important: ['গুরুত্বপূর্ণ', 'গুরুত্বপূর্ণ সরানো হয়েছে'], pinned: ['পিন করা হয়েছে', 'পিন সরানো হয়েছে'], review: ['পরে পড়ব তালিকায় যোগ হয়েছে', 'পরে পড়ব থেকে সরানো হয়েছে'], studied: ['পড়া শেষ হিসেবে চিহ্নিত', 'আবার অপঠিত হিসেবে চিহ্নিত'] };
  toast(labels[key][item[key] ? 0 : 1], 'success');
}

async function trashItem(id) {
  const item = state.items.find(i => i.id === id); if (!item) return;
  const wasTrashed = item.trashed;
  if (wasTrashed) { await dbDel(id); state.items = state.items.filter(i => i.id !== id); toast('স্থায়ীভাবে মুছে ফেলা হয়েছে', 'error'); }
  else {
    item.trashed = true; item.trashedAt = new Date().toISOString();
    await saveItem(item);
    toast('ট্র্যাশে পাঠানো হয়েছে', 'info', { label: 'ফিরিয়ে আনুন', fn: () => restoreItem(id) });
  }
  closeModal('delete-modal'); renderVault();
  if ($('view-stats').classList.contains('active')) renderStatsView();
}

async function restoreItem(id) {
  const item = state.items.find(i => i.id === id); if (!item) return;
  item.trashed = false; delete item.trashedAt;
  await saveItem(item); renderVault(); toast('ফিরিয়ে আনা হয়েছে', 'success');
}

function requestDelete(kind, id) {
  if (kind === 'trash') {
    const n = state.items.filter(i => i.trashed).length;
    if (!n) { toast('ট্র্যাশ খালি', 'info'); return; }
    state.pendingDelete = { kind, id: null };
    $('del-title').textContent = 'ট্র্যাশ খালি করবেন?';
    $('del-text').textContent = `${n}টি আইটেম স্থায়ীভাবে মুছে যাবে — ফিরিয়ে আনা যাবে না।`;
    openModal('delete-modal');
    return;
  }
  state.pendingDelete = { kind, id };
  if (kind === 'folder') {
    const f = state.folders.find(x => x.id === id);
    $('del-title').textContent = 'ফোল্ডার মুছবেন?';
    $('del-text').textContent = `“${f ? f.name : ''}” মুছলে ভেতরের আইটেমগুলো “ফোল্ডার ছাড়া” তে চলে যাবে।`;
  } else {
    const it = state.items.find(x => x.id === id);
    $('del-title').textContent = it && it.trashed ? 'স্থায়ীভাবে মুছবেন?' : 'ট্র্যাশে পাঠাবেন?';
    $('del-text').textContent = it && it.trashed
      ? `“${it.title}” চিরতরে মুছে যাবে — এটি ফেরানো যাবে না।`
      : `“${it ? it.title : ''}” ট্র্যাশে যাবে। পরে ফিরিয়ে আনতে পারবেন।`;
  }
  $('delete-modal').classList.add('open');
}

async function confirmDelete() {
  const p = state.pendingDelete; state.pendingDelete = null;
  if (!p) return;
  if (p.kind === 'folder') {
    const folderId = p.id;
    state.folders = state.folders.filter(f => f.id !== folderId);
    saveFolders();
    for (const i of state.items.filter(x => x.folderId === folderId)) { i.folderId = null; await saveItem(i); }
    if (state.folderFilter === folderId) state.folderFilter = 'all';
    closeModal('delete-modal'); closeModal('folder-modal'); renderVault(); toast('ফোল্ডার মুছে ফেলা হয়েছে', 'success');
  } else if (p.kind === 'trash') {
    const doomed = state.items.filter(i => i.trashed);
    for (const i of doomed) { try { await dbDel(i.id); } catch (_) {} }
    state.items = state.items.filter(i => !i.trashed);
    closeModal('delete-modal'); renderVault();
    toast(`${doomed.length}টি আইটেম স্থায়ীভাবে মুছে ফেলা হয়েছে`, 'success');
  } else await trashItem(p.id);
}

function copyText(text) {
  const done = () => toast('কপি হয়েছে', 'success');
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  else fallbackCopy(text, done);
}
function fallbackCopy(text, done) {
  const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); done(); } catch { toast('কপি করা যায়নি', 'error'); }
  ta.remove();
}

/* ------------------------------- add / edit ----------------------------- */
function populateFolderSelect(selected) {
  $('add-folder').innerHTML = `<option value="">ফোল্ডার ছাড়া</option>` +
    state.folders.map(f => `<option value="${esc(f.id)}" ${selected === f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('');
}
function updateAddFields() {
  const type = $('add-type').value;
  $$('#type-pick button').forEach(b => b.classList.toggle('on', b.dataset.type === type));
  $('add-text-sec').classList.toggle('hidden', type !== 'text');
  $('add-media-sec').classList.toggle('hidden', type === 'text');
  $('add-cat-wrap').classList.toggle('hidden', type !== 'pdf');
  const file = $('add-file'), url = $('add-url');
  file.accept = type === 'pdf' ? '.pdf,application/pdf' : type === 'image' ? 'image/*' : type === 'video' ? 'video/*' : '';
  file.required = false;
  url.parentElement.classList.toggle('hidden', type === 'pdf' || type === 'image');
  $('add-file-label').textContent = type === 'pdf' ? 'PDF ফাইল' : type === 'image' ? 'ছবি' : 'ভিডিও ফাইল (বা নিচে লিংক)';
}
function openAdd(folderId) {
  state.editingId = null;
  $('add-heading').textContent = 'নতুন আইটেম';
  $('save-btn').innerHTML = '<i data-lucide="save"></i>সংরক্ষণ করুন';
  $('add-form').reset();
  $('add-type').value = 'text';
  $('add-cat').value = 'note';
  populateFolderSelect(folderId || (state.folderFilter !== 'all' && state.folderFilter !== 'none' && state.folderFilter !== 'trash' ? state.folderFilter : ''));
  updateAddFields();
  $('word-count').textContent = '0 শব্দ · ~0 মিনিট';
  bindTranslate('ad', () => $('add-content').value || '');
  openModal('add-modal');
  setTimeout(() => $('add-title').focus(), 80);
}
function openEdit(id) {
  const item = state.items.find(i => i.id === id); if (!item) return;
  state.editingId = id;
  $('add-heading').textContent = 'আইটেম সম্পাদনা';
  $('save-btn').innerHTML = '<i data-lucide="save"></i>পরিবর্তন সংরক্ষণ';
  populateFolderSelect(item.folderId);
  $('add-type').value = item.type || 'text';
  $('add-title').value = item.title || '';
  $('add-subject').value = item.subject || '';
  $('add-tags').value = (item.tags || []).join(', ');
  $('add-cat').value = item.category || 'note';
  $('add-content').value = item.content || '';
  $('add-url').value = item.url || '';
  $('add-caption').value = item.caption || '';
  $('add-file').value = '';
  $('word-count').textContent = `${wordCount(item.content)} শব্দ · ~${readMinutes(item.content)} মিনিট`;
  updateAddFields();
  bindTranslate('ad', () => $('add-content').value || '');
  openModal('add-modal');
}
async function submitAdd(e) {
  e.preventDefault();
  const type = $('add-type').value;
  const title = $('add-title').value.trim();
  if (!title) { toast('শিরোনাম দিতে হবে', 'error'); $('add-title').focus(); return; }
  const content = $('add-content').value;
  const file = $('add-file').files && $('add-file').files[0];
  const url = $('add-url').value.trim();
  const old = state.editingId ? state.items.find(i => i.id === state.editingId) : null;
  if (type === 'text' && !content.trim()) { toast('লেখার অংশ খালি রাখা যাবে না', 'error'); return; }
  if (type === 'pdf' && !file && !(old && (old.file || old.fileData))) { toast('একটি PDF ফাইল বাছুন', 'error'); return; }
  if (type === 'image' && !file && !(old && (old.file || old.fileData))) { toast('একটি ছবি বাছুন', 'error'); return; }
  if (type === 'video' && !file && !url && !(old && (old.file || old.fileData || old.url))) { toast('ভিডিও ফাইল বা লিংক দিন', 'error'); return; }
  if (url && type === 'video' && !embedUrl(url) && !/^https?:/i.test(url)) { toast('সঠিক লিংক দিন', 'error'); return; }

  const item = {
    id: old ? old.id : uid(),
    type,
    folderId: $('add-folder').value || null,
    title,
    subject: $('add-subject').value.trim(),
    tags: parseTags($('add-tags').value),
    category: $('add-cat').value,
    content: type === 'text' ? content : (old ? old.content : ''),
    url: type === 'video' ? url : (old ? old.url : ''),
    caption: $('add-caption').value.trim(),
    important: old ? !!old.important : false,
    pinned: old ? !!old.pinned : false,
    review: old ? !!old.review : false,
    studied: old ? !!old.studied : false,
    progress: old ? (old.progress || 0) : 0,
    createdAt: old ? old.createdAt : new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  if (old && old.lastOpenedAt) item.lastOpenedAt = old.lastOpenedAt;
  if (file) { item.file = file; item.fileName = file.name; }
  else if (old) {
    if (old.file) { item.file = old.file; item.fileName = old.fileName || (old.file.name || ''); }
    if (old.fileData) item.fileData = old.fileData;
  }
  await saveItem(item);
  closeModal('add-modal');
  if (type === 'video') { state.hubTab = 'all'; renderHub(); }
  renderVault(); renderHubLibrary(); renderHubVideos();
  if ($('view-stats').classList.contains('active')) renderStatsView();
  toast(old ? 'পরিবর্তন সংরক্ষিত হয়েছে' : 'নতুন আইটেম যোগ হয়েছে', 'success');
}

/* ------------------------------- folders -------------------------------- */
function openFolderModal(id) {
  state.folderDraft = id ? { ...state.folders.find(f => f.id === id) } : { id: null, name: '', color: 'emerald' };
  $('fo-heading').textContent = id ? 'ফোল্ডার সম্পাদনা' : 'নতুন ফোল্ডার';
  $('fo-name').value = state.folderDraft.name || '';
  $('fo-delete').classList.toggle('hidden', !id);
  renderSwatches();
  openModal('folder-modal');
  setTimeout(() => $('fo-name').focus(), 80);
}
function renderSwatches() {
  $('fo-colors').innerHTML = Object.entries(COLORS).map(([k, hex]) =>
    `<button class="swatch ${state.folderDraft && state.folderDraft.color === k ? 'on' : ''}" data-color="${k}" style="background:${hex}" title="${k}"></button>`).join('');
}
function saveFolder() {
  const name = $('fo-name').value.trim();
  if (!name) { toast('ফোল্ডারের নাম দিন', 'error'); return; }
  const d = state.folderDraft || { id: null, color: 'emerald' };
  if (d.id) {
    const f = state.folders.find(x => x.id === d.id);
    if (f) { f.name = name; f.color = d.color; }
  } else {
    state.folders.push({ id: 'f-' + Date.now().toString(36), name, color: d.color || 'emerald' });
  }
  saveFolders(); closeModal('folder-modal'); renderVault(); toast('ফোল্ডার সংরক্ষিত', 'success');
}

/* ------------------------------ translation ----------------------------- */
function langOptions(selected) {
  return LANGS.map(([code, label]) => `<option value="${code}" ${selected === code ? 'selected' : ''}>${label}</option>`).join('');
}
function trWidgetHTML(prefix, withAuto) {
  return `<div style="display:flex;flex-wrap:wrap;align-items:end;gap:.5rem">
    <div style="flex:1;min-width:110px"><label class="label">যে ভাষায় আছে</label>
      <select id="${prefix}-tr-from" class="field">${withAuto ? '<option value="auto">স্বয়ংক্রিয়</option>' : ''}${langOptions('en')}</select></div>
    <div style="flex:1;min-width:110px"><label class="label">যে ভাষায় চাই</label>
      <select id="${prefix}-tr-to" class="field">${langOptions('bn')}</select></div>
    <button type="button" class="btn btn-soft" id="${prefix}-tr-go" style="padding:.55rem .8rem;font-size:.75rem"><i data-lucide="languages"></i>অনুবাদ</button>
  </div>
  <p class="faint font-bn" style="font-size:.64rem;margin-top:.4rem;line-height:1.6">Google Translate-এ নতুন ট্যাবে খুলবে — ইন্টারনেট লাগবে। লেখাটি কপি করা থাকবে যাতে সেখানে পেস্ট করতে পারেন।</p>`;
}
function bindTranslate(prefix, getText) {
  const slot = $(prefix === 'ad' ? 'ad-tr-slot' : 'rd-tr-slot');
  if (!slot) return;
  slot.innerHTML = trWidgetHTML(prefix, true);
  const btn = $(prefix + '-tr-go');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const txt = getText() || '';
    if (!txt.trim()) return toast('অনুবাদের জন্য লেখা নেই', 'error');
    const sl = $(prefix + '-tr-from').value, tl = $(prefix + '-tr-to').value;
    copyText(txt.slice(0, 4000));
    const u = `https://translate.google.com/?sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(tl)}&text=${encodeURIComponent(txt.slice(0, 1800))}&op=translate`;
    window.open(u, '_blank', 'noopener');
  });
  icons();
}

/* ===== extracted script block ===== */

/* ------------------------------- markdown ------------------------------- */
function mdInline(s) {
  return s
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
}
function mdToHtml(src) {
  const lines = esc(src || '').split(/\r?\n/);
  const out = []; let i = 0, list = null; const para = [];
  const flushPara = () => { if (para.length) { out.push('<p>' + mdInline(para.join(' ')) + '</p>'); para.length = 0; } };
  const closeList = () => { if (list) { out.push('</' + list + '>'); list = null; } };
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) { flushPara(); closeList(); i++; continue; }
    if (line.startsWith('```')) {
      flushPara(); closeList(); const code = []; i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) { code.push(lines[i]); i++; }
      i++; out.push('<pre><code>' + code.join('\n') + '</code></pre>'); continue;
    }
    let m;
    if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
      flushPara(); closeList();
      const lvl = clamp(m[1].length, 1, 3);
      out.push(`<h${lvl}>` + mdInline(m[2]) + `</h${lvl}>`); i++; continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(line)) { flushPara(); closeList(); out.push('<hr>'); i++; continue; }
    if (line.startsWith('>')) {
      flushPara(); closeList(); const buf = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) { buf.push(lines[i].trim().replace(/^>\s?/, '')); i++; }
      out.push('<blockquote>' + mdInline(buf.join(' ')) + '</blockquote>'); continue;
    }
    if ((m = line.match(/^[-*]\s+(.*)$/))) {
      flushPara(); if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul'; }
      out.push('<li>' + mdInline(m[1]) + '</li>'); i++; continue;
    }
    if ((m = line.match(/^\d+[.)]\s+(.*)$/))) {
      flushPara(); if (list !== 'ol') { closeList(); out.push('<ol>'); list = 'ol'; }
      out.push('<li>' + mdInline(m[1]) + '</li>'); i++; continue;
    }
    para.push(line); i++;
  }
  flushPara(); closeList();
  return out.join('\n');
}

/* --------------------------------- modal -------------------------------- */
function openModal(id) { const m = $(id); if (m) { m.classList.add('open'); icons(); } }
function closeModal(id) {
  const m = $(id); if (!m) return;
  m.classList.remove('open');
  if (id === 'palette-modal') state.palette.open = false;
  const ae = document.activeElement;
  if (ae && m.contains(ae) && typeof ae.blur === 'function') ae.blur();
  if (id === 'reader-modal') {
    stopTTS(); saveReaderProgress(true);
    state.readerId = null; state.recall = false; state.zen = false;
    m.classList.remove('zen');
    const t = $('reader-text'); if (t) t.classList.remove('recall-blur');
  }
}
function closeAllModals() {
  $$('.modal.open').forEach(m => closeModal(m.id));
}

/* -------------------------------- reader -------------------------------- */
let readerTimer = null, readerStart = 0, lastSavedProgress = 0;

function currentItem() { return state.items.find(i => i.id === state.readerId); }

function refreshReaderFlags() {
  const item = currentItem(); if (!item) return;
  $('reader-star').className = 'toggle ' + (item.important ? 'on-amber' : '');
  $('reader-review').className = 'toggle ' + (item.review ? 'on-pink' : '');
  $('reader-studied').className = 'toggle ' + (item.studied ? 'on-emerald' : '');
}

function openReader(id) {
  const item = state.items.find(i => i.id === id);
  if (!item) return;
  state.readerId = id; state.recall = false; state.zen = false;
  $('reader-modal').classList.remove('zen');
  $('reader-badge').textContent = typeOf(item).label;
  $('reader-badge').setAttribute('style', toneBadge(item.type === 'text' ? 'emerald' : item.type === 'pdf' ? 'rose' : item.type === 'video' ? 'accent' : 'amber'));
  const f = folderOf(item);
  $('reader-folder').innerHTML = f ? `<span class="badge" style="${pill(colorOf(f.color))}"><span class="dot" style="background:currentColor"></span>${esc(f.name)}</span>` : '';
  $('reader-subject').textContent = item.subject || '';
  $('reader-meta').textContent = item.type === 'text'
    ? `· ${wordCount(item.content)} শব্দ · ~${readMinutes(item.content)} মিনিট`
    : `· ${fmtDate(item.createdAt)}`;
  $('reader-title').textContent = item.title;
  const body = $('reader-body');
  const download = $('reader-download');
  download.classList.add('hidden');
  $('reader-tools').style.display = item.type === 'text' ? '' : 'none';
  $('reader-tr').style.display = item.type === 'text' ? '' : 'none';

  if (item.type === 'text') {
    body.innerHTML = `<div id="reader-text" class="reader-text" style="font-size:${state.readerFont}px">${mdToHtml(item.content)}</div>`;
    applyReaderFont();
    bindTranslate('rd', () => currentItem()?.content || '');
    $('reader-print').classList.remove('hidden');
  } else {
    const src = sourceOf(item);
    if (item.type === 'pdf') {
      body.innerHTML = src
        ? `<div style="width:100%;height:72vh;border-radius:14px;overflow:hidden;border:1px solid var(--line);background:#000"><iframe src="${esc(src)}" style="width:100%;height:100%;border:0"></iframe></div>`
        : `<p class="font-bn faint" style="text-align:center;padding:3rem 1rem">এই PDF-এর ফাইল পাওয়া যায়নি।</p>`;
    } else if (item.type === 'video') {
      const embed = embedUrl(item.url);
      body.innerHTML = (!item.file && !item.fileData && embed)
        ? `<div style="width:100%;aspect-ratio:16/9;border-radius:14px;overflow:hidden"><iframe src="${esc(embed)}" style="width:100%;height:100%;border:0" allowfullscreen></iframe></div>`
        : `<video controls playsinline src="${esc(src)}" style="width:100%;max-height:70vh;border-radius:14px;background:#000"></video>`;
    } else if (item.type === 'image') {
      body.innerHTML = src
        ? `<img src="${esc(src)}" alt="${esc(item.title)}" style="max-width:100%;margin:0 auto;border-radius:14px;display:block;cursor:zoom-in" id="reader-img" />`
        : `<p class="font-bn faint" style="text-align:center;padding:3rem 1rem">ছবিটি পাওয়া যায়নি।</p>`;
      const im = $('reader-img');
      if (im) im.addEventListener('click', () => { $('lightbox-img').src = src; $('lightbox').classList.add('open'); });
    }
    $('reader-print').classList.add('hidden');
    download.classList.remove('hidden');
    download.onclick = ev => {
      ev.preventDefault();
      const a = document.createElement('a');
      a.href = src; a.download = item.fileName || item.title;
      document.body.appendChild(a); a.click(); a.remove();
    };
  }

  $('font-size-label').textContent = state.readerFont + 'px';
  $('font-family-label').textContent = state.readerSans ? 'স্যান্স' : 'সেরিফ';
  $('recall-btn').className = 'btn btn-ghost';
  refreshReaderFlags();
  openModal('reader-modal');
  const sc = $('reader-scroll'); sc.scrollTop = 0;
  $('reader-progress').style.width = Math.round((item.progress || 0) * 100) + '%';
  readerStart = Date.now();
  lastSavedProgress = item.progress || 0;
  sc.onscroll = onReaderScroll;

  if (item.type === 'video' && item.url && embedUrl(item.url) === null && !item.file && !item.fileData) {
    toast('ভিডিও লিংকটি চেনা যায়নি', 'error');
  }
}

function applyReaderFont() {
  const t = $('reader-text'); if (!t) return;
  t.style.fontSize = state.readerFont + 'px';
  t.classList.toggle('font-sans', state.readerSans);
  t.style.fontFamily = state.readerSans ? 'var(--font-bn)' : (isBangla(t.textContent) ? 'var(--font-read-bn)' : 'var(--font-read-en)');
}

function onReaderScroll() {
  const sc = $('reader-scroll'); if (!sc) return;
  const max = sc.scrollHeight - sc.clientHeight;
  const pct = max > 0 ? clamp(sc.scrollTop / max, 0, 1) : 1;
  $('reader-progress').style.width = Math.round(pct * 100) + '%';
  if (state.recall) {
    const t = $('reader-text');
    if (t && !t.classList.contains('recall-blur')) t.classList.add('recall-blur');
  }
  clearTimeout(readerTimer);
  readerTimer = setTimeout(() => saveReaderProgress(), 700);
}
function saveReaderProgress(force = false) {
  const item = currentItem(); if (!item) return;
  const sc = $('reader-scroll');
  if (item.type === 'text' && sc) {
    const max = sc.scrollHeight - sc.clientHeight;
    const pct = max > 0 ? clamp(sc.scrollTop / max, 0, 1) : 1;
    if (pct > (item.progress || 0) || force) {
      item.progress = Math.round(pct * 100) / 100;
      item.lastOpenedAt = new Date().toISOString();
      dbPut(item);
      if (item.progress > 0.92 && !item.studied) { item.studied = true; renderVault(); }
    }
  }
  if (force) {
    const mins = (Date.now() - readerStart) / 60000;
    if (mins >= 0.4) addMinutes(Math.min(60, Math.round(mins * 10) / 10));
    readerStart = 0;
    if ($('view-vault').classList.contains('active')) renderHero();
  }
}

/* ---------------------------------- TTS --------------------------------- */
const TTS_RATE_KEY = 'vault_tts_rate_v6', TTS_VOICE_KEY = 'vault_tts_voice_v6', TTS_MAX = 240;
const TTS = { gen: 0, queue: [], idx: 0, on: false, paused: false, mode: 'full', resume: null };
let ttsSelTimer = null, ttsPill = null;

function speechOK() { return 'speechSynthesis' in window; }
function ttsLang(text) { return /[\u0980-\u09FF]/.test(text) ? 'bn-BD' : 'en-US'; }
function ttsRateValue() { const r = $('tts-rate'); return Number(r && r.value) || 1; }

function ttsVoice() {
  if (!speechOK()) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const name = $('tts-voice') ? $('tts-voice').value : '';
  return voices.find(v => v.name === name) || voices.find(v => /^bn/i.test(v.lang)) || null;
}

/* turns the rendered reader text into readable blocks (no duplicate nested blocks) */
function ttsBlocks() {
  const root = $('reader-text'); if (!root) return [];
  const cand = [...root.querySelectorAll('h1,h2,h3,p,li,blockquote,pre')];
  return cand.filter(el => {
    if (!el.textContent.trim()) return false;
    const p = el.parentElement;
    return !(p && p.closest('h1,h2,h3,p,li,blockquote,pre'));
  });
}

/* split at Bengali/English sentence ends so long text never stalls the engine */
function ttsChunks(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const parts = clean.match(/[^।.!?;\n]+[।.!?;]*/g) || [clean];
  const out = []; let cur = '';
  for (const raw of parts) {
    const p = raw.trim(); if (!p) continue;
    if (cur && (cur + ' ' + p).length > TTS_MAX) { out.push(cur); cur = p; }
    else cur = cur ? cur + ' ' + p : p;
    while (cur.length > TTS_MAX * 1.7) { out.push(cur.slice(0, TTS_MAX).trim()); cur = cur.slice(TTS_MAX); }
  }
  if (cur) out.push(cur);
  return out.filter(Boolean);
}

function ttsQueue() {
  const q = [];
  ttsBlocks().forEach(el => ttsChunks(el.textContent).forEach(t => q.push({ text: t, block: el })));
  return q;
}

function ttsStatus() {
  const el = $('tts-status'); if (!el) return;
  if (!TTS.on) { el.textContent = ''; el.classList.remove('on'); return; }
  el.classList.add('on');
  const label = TTS.paused ? 'বিরতিতে' : (TTS.mode === 'selection' ? 'নির্বাচিত অংশ' : 'পুরো লেখা');
  el.textContent = `${label} · ${TTS.idx + 1}/${TTS.queue.length}`;
}

function ttsMark(block) {
  const root = $('reader-text');
  if (root) root.querySelectorAll('.tts-saying').forEach(el => el.classList.remove('tts-saying'));
  if (!block) return;
  block.classList.add('tts-saying');
  const sc = $('reader-scroll'); if (!sc) return;
  const br = block.getBoundingClientRect(), sr = sc.getBoundingClientRect();
  if (br.top < sr.top + 70 || br.bottom > sr.bottom - 90) {
    const delta = (br.top - sr.top) - sc.clientHeight * 0.3;
    sc.scrollTo({ top: Math.max(0, sc.scrollTop + delta), behavior: 'smooth' });
  }
}

function ttsDone() {
  const resume = TTS.resume;
  TTS.on = false; TTS.paused = false; TTS.resume = null; TTS.mode = 'full';
  if ($('tts-play')) $('tts-play').classList.remove('on');
  ttsMark(null); ttsStatus();
  if (resume != null) {
    const q = ttsQueue();
    if (q.length && resume < q.length) {
      TTS.gen += 1; TTS.queue = q; TTS.idx = resume; TTS.on = true;
      const gen = TTS.gen;
      setTimeout(() => { if (gen === TTS.gen) ttsSpeak(); }, 80);
      if ($('tts-play')) $('tts-play').classList.add('on');
      ttsStatus();
    }
  }
}

function ttsSpeak() {
  if (!TTS.on) return;
  if (TTS.idx >= TTS.queue.length) { ttsDone(); return; }
  const seg = TTS.queue[TTS.idx];
  ttsMark(seg.block || null);
  ttsStatus();
  const u = new SpeechSynthesisUtterance(seg.text);
  const v = ttsVoice();
  if (v) { u.voice = v; u.lang = v.lang || ttsLang(seg.text); }
  else u.lang = ttsLang(seg.text);
  u.rate = ttsRateValue();
  const gen = TTS.gen;
  u.onend = () => { if (gen !== TTS.gen) return; TTS.idx += 1; ttsSpeak(); };
  u.onerror = ev => {
    if (gen !== TTS.gen) return;
    if (ev && (ev.error === 'interrupted' || ev.error === 'canceled')) return;
    TTS.idx += 1; ttsSpeak();
  };
  try {
    window.speechSynthesis.speak(u);
  } catch (err) {
    TTS.gen += 1; TTS.on = false; TTS.paused = false; TTS.resume = null;
    if ($('tts-play')) $('tts-play').classList.remove('on');
    ttsMark(null); ttsStatus();
    toast('ভয়েস চালু করা যায়নি — অন্য ভয়েস বেছে নিন', 'error');
  }
}

function ttsStartAt(index) {
  if (!speechOK()) { toast('এই ব্রাউজারে ভয়েস সাপোর্ট নেই', 'error'); return; }
  const q = ttsQueue();
  if (!q.length) { toast('পড়ার মতো লেখা নেই', 'error'); return; }
  TTS.gen += 1;
  TTS.queue = q;
  TTS.idx = clamp(index || 0, 0, q.length - 1);
  TTS.on = true; TTS.paused = false; TTS.mode = 'full'; TTS.resume = null;
  window.speechSynthesis.cancel();
  const gen = TTS.gen;
  setTimeout(() => { if (gen === TTS.gen) ttsSpeak(); }, 60);
  if ($('tts-play')) $('tts-play').classList.add('on');
  ttsStatus();
}

/* read an arbitrary string (a mouse selection) — resumes full reading afterwards */
function ttsSpeakText(text, opts = {}) {
  if (!speechOK()) { toast('এই ব্রাউজারে ভয়েস সাপোর্ট নেই', 'error'); return false; }
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return false;
  const resume = (opts.resume && TTS.on && TTS.mode === 'full') ? (opts.at != null ? opts.at : TTS.idx) : null;
  TTS.gen += 1;
  TTS.queue = ttsChunks(clean).map(t => ({ text: t, block: null }));
  TTS.idx = 0; TTS.on = true; TTS.paused = false; TTS.mode = 'selection'; TTS.resume = resume;
  window.speechSynthesis.cancel();
  ttsMark(null);
  const gen = TTS.gen;
  setTimeout(() => { if (gen === TTS.gen && TTS.on) ttsSpeak(); }, 60);
  if ($('tts-play')) $('tts-play').classList.add('on');
  ttsStatus();
  return true;
}

function stopTTS() {
  TTS.gen += 1;
  TTS.on = false; TTS.paused = false; TTS.resume = null; TTS.mode = 'full';
  if (speechOK()) window.speechSynthesis.cancel();
  if ($('tts-play')) $('tts-play').classList.remove('on');
  ttsMark(null); ttsStatus(); hideTtsPill();
}

function ttsPause() {
  if (speechOK() && TTS.on && !window.speechSynthesis.paused) {
    window.speechSynthesis.pause(); TTS.paused = true; ttsStatus();
  }
}

function ttsResume() {
  if (!speechOK() || !TTS.on) return;
  if (window.speechSynthesis.paused || TTS.paused) {
    window.speechSynthesis.resume(); TTS.paused = false; ttsStatus();
  }
}

function speakCurrent() {
  if (!speechOK()) { toast('এই ব্রাউজারে ভয়েস সাপোর্ট নেই', 'error'); return; }
  if (TTS.on && TTS.paused) { ttsResume(); return; }
  ttsStartAt(0);
}

function populateVoices() {
  const sel = $('tts-voice'); if (!sel || !speechOK()) return;
  const voices = window.speechSynthesis.getVoices().slice().sort((a, b) => (a.lang.startsWith('bn') ? -1 : 0) - (b.lang.startsWith('bn') ? -1 : 0));
  sel.innerHTML = voices.map(v => `<option value="${esc(v.name)}">${esc(v.name)} — ${esc(v.lang)}</option>`).join('') || '<option value="">ডিফল্ট ভয়েস</option>';
  const saved = localStorage.getItem(TTS_VOICE_KEY);
  if (saved && voices.some(v => v.name === saved)) sel.value = saved;
  const rate = $('tts-rate');
  if (rate) { const r = localStorage.getItem(TTS_RATE_KEY); if (r) rate.value = r; }
}

/* ------------------------- selection read-aloud ------------------------- */
function readerSelectedText() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return '';
  const root = $('reader-text'); if (!root) return '';
  const node = sel.getRangeAt(0).commonAncestorContainer;
  const el = node.nodeType === 1 ? node : node.parentElement;
  if (!el || !root.contains(el)) return '';
  return sel.toString().replace(/\s+/g, ' ').trim();
}

function buildTtsPill() {
  if (ttsPill) return ttsPill;
  ttsPill = document.createElement('div');
  ttsPill.className = 'tts-sel-pill';
  ttsPill.innerHTML = `
    <button class="tts-go" data-tts="speak" title="নির্বাচিত অংশ পড়ুন"><i data-lucide="volume-2"></i><span>এই অংশ পড়ো</span></button>
    <button class="tts-icon" data-tts="copy" title="কপি"><i data-lucide="copy"></i></button>
    <button class="tts-icon" data-tts="close" title="বন্ধ"><i data-lucide="x"></i></button>`;
  ttsPill.addEventListener('mousedown', e => e.preventDefault());
  ttsPill.addEventListener('click', e => {
    const b = e.target.closest('[data-tts]'); if (!b) return;
    const act = b.dataset.tts;
    if (act === 'speak') speakSelection(false);
    else if (act === 'copy') { const t = readerSelectedText(); if (t) copyText(t); hideTtsPill(); }
    else hideTtsPill();
  });
  document.body.appendChild(ttsPill);
  if (typeof icons === 'function') icons();
  return ttsPill;
}

function hideTtsPill() { if (ttsPill) ttsPill.classList.remove('show'); }

function positionTtsPill(rect) {
  const p = buildTtsPill();
  p.classList.add('show');
  const w = p.offsetWidth || 270, h = p.offsetHeight || 42;
  let left = rect.left + rect.width / 2 - w / 2;
  left = Math.max(10, Math.min(left, window.innerWidth - w - 10));
  let top = rect.bottom + 10;
  if (top + h > window.innerHeight - 10) top = rect.top - h - 10;
  p.style.left = left + 'px';
  p.style.top = Math.max(10, top) + 'px';
}

function onTtsSelection() {
  const text = readerSelectedText();
  if (!text) { hideTtsPill(); return; }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return;
  const rect = sel.getRangeAt(0).getBoundingClientRect();
  if (rect && (rect.width || rect.height)) positionTtsPill(rect);
  clearTimeout(ttsSelTimer);
  /* while the app is reading, a fresh mouse selection is spoken automatically */
  if (TTS.on && !TTS.paused && text.length > 1) {
    ttsSelTimer = setTimeout(() => {
      if (readerSelectedText() === text) speakSelection(true);
    }, 520);
  }
}

function speakSelection() {
  const text = readerSelectedText();
  if (!text) { toast('আগে লেখার একটি অংশ সিলেক্ট করুন', 'info'); return; }
  const at = TTS.idx;
  if (TTS.on && TTS.paused) { window.speechSynthesis.resume(); TTS.paused = false; }
  ttsSpeakText(text, { resume: true, at });
}

function ttsPlayFromBlock(block) {
  const q = ttsQueue();
  const i = q.findIndex(seg => seg.block === block);
  if (i >= 0) ttsStartAt(i);
}

/* ===== extracted script block ===== */

/* --------------------------------- hub ---------------------------------- */
const videoItems = () => state.items.filter(i => i.type === 'video' && !i.trashed);

function renderHubVideos() {
  const vids = videoItems();
  const sel = $('video-select');
  sel.innerHTML = vids.length ? vids.map(v => `<option value="${v.id}">${esc(v.title)}</option>`).join('') : `<option value="">কোনো ভিডিও নেই</option>`;
  if (!vids.find(v => v.id === state.hubVideoId)) state.hubVideoId = vids[0]?.id || null;
  if (state.hubVideoId) sel.value = state.hubVideoId;
  sel.disabled = !vids.length;
  loadVideoIntoPlayer(state.hubVideoId);
  renderPlaylist(vids);
  renderHubLibrary();
}

function loadVideoIntoPlayer(id) {
  const item = state.items.find(i => i.id === id);
  const video = $('hub-video'), frame = $('hub-iframe'), empty = $('video-empty');
  const stage = $('video-stage');
  const embed = item ? embedUrl(item.url) : null;
  video.pause(); video.removeAttribute('src'); video.load();
  video.classList.add('hidden'); frame.classList.add('hidden');
  if (!item) {
    empty.classList.remove('hidden'); frame.removeAttribute('src'); return;
  }
  empty.classList.add('hidden');
  if (!item.file && !item.fileData && embed) {
    frame.src = embed; frame.classList.remove('hidden');
  } else {
    const src = sourceOf(item);
    if (!src) { empty.classList.remove('hidden'); return; }
    video.src = src; video.classList.remove('hidden');
    video.playbackRate = Number($('speed').value || 1);
    video.volume = Number($('volume').value ?? 1);
  }
  $('speed').value = '1'; $('volume').value = '1';
}

function renderPlaylist(vids) {
  const host = $('playlist');
  if (!vids.length) { host.innerHTML = `<p class="faint font-bn" style="font-size:.7rem;text-align:center;padding:1rem 0">কোনো ভিডিও নেই</p>`; return; }
  host.innerHTML = vids.map(v => `<button class="folder-row ${v.id === state.hubVideoId ? 'on' : ''}" data-play="${v.id}">
    <i data-lucide="play-circle" style="color:var(--accent)"></i>
    <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.76rem">${esc(v.title)}</span></button>`).join('');
  icons();
}

function renderHubLibrary() {
  const all = state.items.filter(i => !i.trashed && i.type !== 'video');
  const tab = state.hubTab;
  const list = all.filter(i => {
    if (tab === 'all') return true;
    if (tab === 'book') return i.type === 'pdf' || i.category === 'book';
    if (tab === 'note') return i.category === 'note' && i.type !== 'pdf';
    if (tab === 'practice') return i.category === 'practice';
    return true;
  });
  $$('#hub-tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const host = $('hub-list');
  host.innerHTML = list.map(i => {
    const t = typeOf(i);
    return `<div class="panel" style="padding:.75rem;display:flex;align-items:center;gap:.6rem;cursor:pointer" data-library="${i.id}">
      <div style="width:32px;height:32px;border-radius:9px;display:flex;align-items:center;justify-content:center;flex-shrink:0;${toneTile(i.type === 'text' ? 'emerald' : i.type === 'pdf' ? 'rose' : 'amber')}">
        <i data-lucide="${t.icon}" style="width:14px;height:14px"></i></div>
      <div style="min-width:0;flex:1">
        <p class="font-bn" style="font-size:.77rem;font-weight:600;line-height:1.4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(i.title)}</p>
        <p class="faint" style="font-size:.62rem;margin-top:.1rem">${esc(i.subject || t.label)}</p>
      </div>
      <i data-lucide="chevron-right" class="faint" style="width:14px;height:14px"></i>
    </div>`;
  }).join('');
  $('hub-empty').classList.toggle('hidden', list.length > 0);
  icons();
}

/* ------------------------------- pomodoro ------------------------------- */
const POMO = { focus: 25 * 60, break: 5 * 60 };
const pomo = { mode: 'focus', left: POMO.focus, timer: null, cycle: 0 };
const POMO_C = 433.54;

function pomoRender() {
  const total = POMO[pomo.mode];
  const m = Math.floor(pomo.left / 60), s = pomo.left % 60;
  $('pomo-time').textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  $('pomo-mode').textContent = pomo.mode === 'focus' ? 'ফোকাস' : 'বিরতি';
  $('pomo-ring-value').setAttribute('stroke-dashoffset', String(POMO_C * (1 - pomo.left / total)));
  $('pomo-ring-value').style.stroke = pomo.mode === 'focus' ? 'var(--emerald)' : 'var(--cyan)';
  $('pomo-toggle').innerHTML = pomo.timer ? '<i data-lucide="pause"></i>বিরতি নিন' : '<i data-lucide="play"></i>শুরু করুন';
  $('pomo-dots').innerHTML = [0, 1, 2, 3].map(i => `<span class="pomo-dot ${i < pomo.cycle ? 'done' : ''}"></span>`).join('');
  $('pomo-count').textContent = 'আজ: ' + sessionsOn() + ' সেশন';
  icons();
}
function beep(times = 1) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = new AC();
    for (let k = 0; k < times; k++) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.frequency.value = 660 + k * 120; o.type = 'sine';
      g.gain.setValueAtTime(.0001, ctx.currentTime + k * 0.24);
      g.gain.exponentialRampToValueAtTime(.18, ctx.currentTime + k * 0.24 + .02);
      g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + k * 0.24 + .2);
      o.start(ctx.currentTime + k * 0.24); o.stop(ctx.currentTime + k * 0.24 + .22);
    }
  } catch (_) {}
}
function pomoToggle() {
  if (pomo.timer) {
    clearInterval(pomo.timer); pomo.timer = null; pomoRender(); return;
  }
  pomo.timer = setInterval(() => {
    pomo.left--;
    if (pomo.left <= 0) {
      clearInterval(pomo.timer); pomo.timer = null;
      beep(3);
      if (pomo.mode === 'focus') {
        addSession(); addMinutes(POMO.focus / 60);
        pomo.cycle = (pomo.cycle + 1) % 4;
        toast('ফোকাস সেশন শেষ! একটু বিরতি নিন।', 'success');
        pomo.mode = pomo.cycle === 0 ? 'break' : 'focus';
      } else {
        toast('বিরতি শেষ — আবার শুরু করুন।', 'info');
        pomo.mode = 'focus';
      }
      pomo.left = POMO[pomo.mode];
      if ($('view-stats').classList.contains('active')) renderStatsView();
      if ($('view-vault').classList.contains('active')) renderHero();
    }
    pomoRender();
  }, 1000);
  pomoRender();
}
function pomoSkip() {
  if (pomo.mode === 'focus' && pomo.left < POMO.focus) toast('ফোকাস সেশনটি বাদ দেওয়া হলো', 'info');
  pomo.mode = pomo.mode === 'focus' ? 'break' : 'focus';
  pomo.left = POMO[pomo.mode];
  pomoRender();
}
function pomoReset() {
  clearInterval(pomo.timer); pomo.timer = null;
  pomo.mode = 'focus'; pomo.left = POMO.focus; pomo.cycle = 0; pomoRender();
}

function renderReviewQueue() {
  const list = state.items.filter(i => i.review && !i.studied && !i.trashed).slice(0, 12);
  const host = $('review-list');
  if (!list.length) { host.innerHTML = `<p class="faint font-bn" style="font-size:.7rem;text-align:center;padding:1rem 0">রিভিশনের কিছু বাকি নেই 🎉</p>`; return; }
  host.innerHTML = list.map(i => `<button class="folder-row" data-action="open" data-id="${i.id}">
    <i data-lucide="bookmark" style="color:var(--pink)"></i>
    <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.76rem">${esc(i.title)}</span></button>`).join('');
  icons();
}

function renderHub() { renderHubVideos(); renderReviewQueue(); pomoRender(); }

/* -------------------------------- stats --------------------------------- */
function renderStatsView() {
  const live = state.items.filter(i => !i.trashed);
  const studied = live.filter(i => i.studied).length;
  $('st-minutes').textContent = Math.round(totalMinutes());
  $('st-streak').textContent = streak();
  $('st-sessions').textContent = activity.sessions.length;
  $('st-completion').textContent = (live.length ? Math.round(studied / live.length * 100) : 0) + '%';

  /* last 7 days */
  const days = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d); }
  const vals = days.map(d => activity.days[dayKey(d)] || 0);
  const max = Math.max(30, ...vals);
  $('week-bars').innerHTML = days.map((d, i) => {
    const v = vals[i];
    const isToday = i === days.length - 1;
    const h = Math.max(3, Math.round(v / max * 96));
    const label = d.toLocaleDateString('bn-BD', { weekday: 'short' });
    return `<div class="bar-col" title="${fmtDate(d.toISOString())} — ${v} মিনিট">
      <b>${v ? Math.round(v) : ''}</b><div class="bar ${isToday ? 'today' : ''}" style="height:${h}px"></div><span>${label}</span></div>`;
  }).join('');
  $('week-total').textContent = `মোট ${Math.round(vals.reduce((a, b) => a + b, 0))} মিনিট`;
  $('goal-select').value = String(dailyGoal());

  /* donut by type */
  const counts = Object.keys(TYPE_META).map(k => [k, live.filter(i => i.type === k).length]);
  const total = counts.reduce((a, [, n]) => a + n, 0);
  let acc = 0; const stops = [];
  counts.forEach(([k, n]) => {
    if (!n) return;
    const start = acc / total * 360; acc += n;
    stops.push(`${TYPE_META[k].color} ${start}deg ${acc / total * 360}deg`);
  });
  const donut = $('type-donut');
  donut.style.background = stops.length ? `conic-gradient(${stops.join(',')})` : 'var(--surface-3)';
  $('donut-total').textContent = total;
  $('type-legend').innerHTML = counts.map(([k, n]) =>
    `<div class="legend-row"><span class="dot" style="background:${TYPE_META[k].color}"></span>${TYPE_META[k].label}<b>${n}</b></div>`).join('');

  /* folder progress */
  const views = state.folders.map(f => ({ name: f.name, color: f.color, items: live.filter(i => i.folderId === f.id) }));
  const loose = live.filter(i => !i.folderId);
  if (loose.length) views.push({ name: 'ফোল্ডার ছাড়া', color: 'sky', items: loose });
  $('folder-progress').innerHTML = views.length ? views.map(v => {
    const n = v.items.length, s = v.items.filter(i => i.studied).length;
    const pct = n ? Math.round(s / n * 100) : 0;
    return `<div class="fp-row"><div class="fp-top"><span class="lft"><span class="dot" style="background:${colorOf(v.color)}"></span><span>${esc(v.name)}</span></span><b>${s}/${n} · ${pct}%</b></div>
      <div class="progress"><i style="width:${pct}%"></i></div></div>`;
  }).join('') : `<p class="faint font-bn" style="font-size:.72rem">কোনো ফোল্ডার নেই</p>`;

  /* subjects */
  const subMap = new Map();
  live.forEach(i => { if (!i.subject) return; const s = subMap.get(i.subject) || { n: 0, done: 0 }; s.n++; if (i.studied) s.done++; subMap.set(i.subject, s); });
  const subs = [...subMap.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 8);
  $('subject-stats').innerHTML = subs.length ? subs.map(([name, s]) => {
    const pct = Math.round(s.done / s.n * 100);
    return `<div class="subject-row"><span class="name">${esc(name)}</span>
      <div class="bar-mini"><i style="width:${pct}%"></i></div>
      <span class="num">${s.done}/${s.n}</span></div>`;
  }).join('') : `<p class="faint font-bn" style="font-size:.72rem">বিষয় যোগ করলে এখানে হিসাব দেখা যাবে</p>`;

  /* heatmap */
  const cells = [];
  for (let i = 83; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const v = activity.days[dayKey(d)] || 0;
    const lvl = v <= 0 ? '' : v < 15 ? 'l1' : v < 30 ? 'l2' : v < 60 ? 'l3' : 'l4';
    cells.push(`<span class="hm-cell ${lvl}" title="${fmtDate(d.toISOString())} — ${v} মিনিট"></span>`);
  }
  $('heatmap').innerHTML = cells.join('');
  $('heatmap-streak').textContent = `বর্তমান স্ট্রিক: ${streak()} দিন`;

  /* achievements */
  const subjects = new Set(live.map(i => i.subject).filter(Boolean)).size;
  const texts = live.filter(i => i.type === 'text').length;
  const ach = [
    { icon: 'sparkles', tone: 'accent', title: 'প্রথম পদক্ষেপ', desc: 'প্রথম আইটেম যোগ', on: live.length >= 1 },
    { icon: 'library', tone: 'sky', title: 'সংগ্রহশালা', desc: '১০টি আইটেম', on: live.length >= 10 },
    { icon: 'pen-line', tone: 'emerald', title: 'লেখক', desc: '৩টি নিজের লেখা', on: texts >= 3 },
    { icon: 'book-open-check', tone: 'emerald', title: 'পড়ুয়া', desc: '৫টি পড়া শেষ', on: studied >= 5 },
    { icon: 'flame', tone: 'amber', title: 'স্ট্রিক ৩', desc: 'টানা ৩ দিন', on: streak() >= 3 },
    { icon: 'flame', tone: 'orange', title: 'স্ট্রিক ৭', desc: 'টানা ৭ দিন', on: streak() >= 7 },
    { icon: 'timer', tone: 'cyan', title: 'মনোযোগী', desc: '১০টি পোমোডোরো', on: activity.sessions.length >= 10 },
    { icon: 'clock', tone: 'pink', title: '১০০ মিনিট', desc: 'মোট পড়ার সময়', on: totalMinutes() >= 100 },
    { icon: 'layers', tone: 'teal', title: 'বহুমুখী', desc: '৫টি বিষয়', on: subjects >= 5 },
    { icon: 'trophy', tone: 'amber', title: 'সম্পূর্ণ', desc: 'সব আইটেম পড়া শেষ', on: live.length > 0 && studied === live.length }
  ];
  $('achievements').innerHTML = ach.map(a => `<div class="ach ${a.on ? '' : 'off'}">
    <div class="ach-ico" style="${toneTile(a.tone)}"><i data-lucide="${a.icon}" style="width:16px;height:16px"></i></div>
    <div><b>${a.title}</b><span>${a.desc}</span></div></div>`).join('');
  icons();
}

/* ===== extracted script block ===== */

/* ------------------------------- palette -------------------------------- */
const PALETTE_COMMANDS = [
  { label: 'নতুন আইটেম', icon: 'plus-circle', hint: 'N', run: () => openAdd() },
  { label: 'নতুন ফোল্ডার', icon: 'folder-plus', hint: '', run: () => openFolderModal() },
  { label: 'ভল্টে যান', icon: 'layout-grid', hint: '1', run: () => setView('vault') },
  { label: 'স্টাডি হাবে যান', icon: 'clapperboard', hint: '2', run: () => setView('hub') },
  { label: 'পরিসংখ্যান দেখুন', icon: 'bar-chart-3', hint: '3', run: () => setView('stats') },
  { label: 'থিম বদলান', icon: 'sun', hint: '', run: () => toggleTheme() },
  { label: 'ব্যাকআপ ও রিস্টোর', icon: 'cloud', hint: '', run: () => { openModal('backup-modal'); renderBackupStorage(); } },
  { label: 'ডেটা এক্সপোর্ট (JSON)', icon: 'download', hint: '', run: () => exportData() },
  { label: 'কীবোর্ড শর্টকাট', icon: 'keyboard', hint: '?', run: () => openModal('shortcuts-modal') },
  { label: 'পোমোডোরো শুরু / থামান', icon: 'timer', hint: 'P', run: () => { setView('hub'); pomoToggle(); } },
  { label: 'ট্র্যাশ খালি করুন', icon: 'trash-2', hint: '', run: () => requestDelete('trash') },
  { label: 'সব ফিল্টার সরান', icon: 'filter-x', hint: '', run: () => resetFilters() }
];

function paletteRow(r, index, selected) {
  return `<div class="palette-item ${selected ? 'sel' : ''}" data-pi="${index}">
    <i data-lucide="${r.icon || 'circle'}"></i><span>${esc(r.label)}</span>
    ${r.hint ? `<span class="kbd">${esc(r.hint)}</span>` : ''}
    ${r.sub ? `<span class="sub">${esc(r.sub)}</span>` : ''}</div>`;
}
function openPalette(prefill) {
  state.palette.open = true;
  $('palette-modal').classList.add('open');
  $('palette-input').value = prefill || '';
  renderPalette(prefill || '');
  setTimeout(() => $('palette-input').focus(), 60);
}
function closePalette() {
  state.palette.open = false;
  $('palette-modal').classList.remove('open');
  const i = $('palette-input');
  if (i && document.activeElement === i) i.blur();
}

function renderPalette(q) {
  const query = String(q || '').toLowerCase().trim();
  const cmds = PALETTE_COMMANDS.filter(c => !query || c.label.toLowerCase().includes(query) || (c.keywords || '').includes(query));
  let items = state.items.filter(i => !i.trashed && (!query ||
    [i.title, i.subject, i.content, i.caption, (i.tags || []).join(' ')].some(v => v && String(v).toLowerCase().includes(query))));
  items.sort((a, b) => new Date(b.lastOpenedAt || b.createdAt) - new Date(a.lastOpenedAt || a.createdAt));
  items = items.slice(0, query ? 14 : 6);

  const results = [
    ...cmds.map(c => ({ ...c, kind: 'cmd' })),
    ...items.map(i => ({ kind: 'item', id: i.id, label: i.title, sub: i.subject || typeOf(i).label, icon: typeOf(i).icon }))
  ];
  state.palette.results = results;
  state.palette.index = clamp(state.palette.index, 0, Math.max(0, results.length - 1));

  let html = '';
  if (cmds.length) {
    html += `<div class="palette-label">কমান্ড</div>` + cmds.map((c, i) => paletteRow(c, i, state.palette.index === i)).join('');
  }
  if (items.length) {
    html += `<div class="palette-label">${query ? 'ফলাফল' : 'সাম্প্রতিক আইটেম'}</div>` +
      items.map((it, k) => paletteRow({ icon: typeOf(it).icon, label: it.title, hint: '', sub: it.subject || typeOf(it).label }, cmds.length + k, state.palette.index === cmds.length + k)).join('');
  }
  if (!results.length) html = `<div class="palette-empty">কিছু পাওয়া যায়নি — অন্য শব্দে খুঁজুন</div>`;
  $('palette-list').innerHTML = html;
  icons();
}
function movePalette(dir) {
  const n = state.palette.results.length; if (!n) return;
  state.palette.index = (state.palette.index + dir + n) % n;
  $$('#palette-list .palette-item').forEach((el, i) => el.classList.toggle('sel', i === state.palette.index));
  const sel = $('palette-list').querySelector('.palette-item.sel');
  if (sel) sel.scrollIntoView({ block: 'nearest' });
}
function pickPalette(index) {
  const r = state.palette.results[index]; if (!r) return;
  closePalette();
  if (r.kind === 'cmd') { try { r.run(); } catch (e) { console.error(e); toast('কমান্ড চালানো যায়নি', 'error'); } return; }
  const item = state.items.find(i => i.id === r.id); if (!item) return;
  if (item.type === 'video') { setView('hub'); state.hubVideoId = item.id; renderHub(); }
  else openReader(item.id);
}

/* -------------------------------- backup -------------------------------- */
function fmtBytes(b) {
  if (!b) return '0 B';
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
  return (b / 1048576).toFixed(2) + ' MB';
}
async function renderBackupStorage() {
  const txt = $('backup-storage'), bar = $('backup-storage-bar');
  if (!txt || !bar) return;
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const e = await navigator.storage.estimate();
      const usage = e.usage || 0, quota = e.quota || 0;
      const pct = quota ? Math.min(100, usage / quota * 100) : 0;
      txt.textContent = `${fmtBytes(usage)} / ${fmtBytes(quota)}`;
      bar.style.width = Math.max(1, pct).toFixed(1) + '%';
    } else { txt.textContent = 'এই ব্রাউজারে হিসাব পাওয়া যায় না'; }
  } catch { txt.textContent = 'হিসাব করা যায়নি'; }
}
async function serializeItem(i) {
  const o = { ...i };
  if (o.file instanceof Blob) {
    try { o.fileData = await readAsDataURL(o.file); } catch (_) {}
    delete o.file;
  }
  return o;
}
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
async function exportData() {
  try {
    const items = [];
    for (const i of state.items) items.push(await serializeItem(i));
    const data = {
      app: 'My Study Vault', version: 3, exportedAt: new Date().toISOString(),
      folders: state.folders, activity, goal: dailyGoal(), items
    };
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'data.json');
    toast('data.json ডাউনলোড হয়েছে', 'success');
  } catch (e) { console.error(e); toast('এক্সপোর্ট করা যায়নি', 'error'); }
}
async function importData(file) {
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const items = Array.isArray(data) ? data : (data.items || []);
    if (!Array.isArray(items)) throw new Error('bad file');
    let n = 0;
    for (const raw of items) {
      if (!raw || !raw.id || !raw.title) continue;
      const item = { ...raw };
      delete item.file;
      await dbPut(item);
      const k = state.items.findIndex(x => x.id === item.id);
      if (k >= 0) state.items[k] = item; else state.items.push(item);
      n++;
    }
    if (Array.isArray(data.folders) && data.folders.length) {
      const m = new Map(state.folders.map(f => [f.id, f]));
      data.folders.forEach(f => { if (f && f.id && f.name) m.set(f.id, f); });
      state.folders = [...m.values()]; saveFolders();
    }
    if (data.activity && data.activity.days) {
      Object.entries(data.activity.days).forEach(([k, v]) => { activity.days[k] = Math.max(activity.days[k] || 0, Number(v) || 0); });
      if (Array.isArray(data.activity.sessions)) activity.sessions = [...new Set([...activity.sessions, ...data.activity.sessions])];
      saveActivity();
    }
    if (data.goal) setGoal(data.goal);
    closeModal('backup-modal');
    renderVault(); renderHub(); renderStatsView();
    toast(`${n}টি আইটেম রিস্টোর হয়েছে`, 'success');
  } catch (e) { console.error(e); toast('ফাইলটি সঠিক ব্যাকআপ নয়', 'error'); }
}

/* --------------------------------- print -------------------------------- */
function printCurrent() {
  const item = currentItem(); if (!item) return;
  const w = window.open('', '_blank');
  if (!w) return toast('পপ-আপ ব্লক করা আছে — অনুমতি দিন', 'error');
  const inner = item.type === 'text' ? mdToHtml(item.content) : `<img src="${esc(sourceOf(item))}" style="max-width:100%">`;
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(item.title)}</title>
</head><body><h1>${esc(item.title)}</h1><div class="meta">${esc(item.subject || '')} · ${fmtDate(item.createdAt)}</div>${inner}</body></html>`);
  w.document.close(); w.focus();
  setTimeout(() => w.print(), 450);
}

/* ------------------------------ navigation ------------------------------ */
function setView(v) {
  state.view = v;
  $$('.view').forEach(s => s.classList.toggle('active', s.id === 'view-' + v));
  $$('.nav-link[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  if (v === 'vault') renderVault();
  if (v === 'hub') renderHub();
  if (v === 'stats') renderStatsView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  icons();
}
function resetFilters() {
  state.folderFilter = 'all'; state.typeFilter = 'all'; state.subjectFilter = '';
  state.onlyImportant = state.onlyReview = state.onlyUnstudied = state.onlyPinned = false;
  state.sort = 'newest';
  $('only-important').checked = $('only-review').checked = $('only-unstudied').checked = $('only-pinned').checked = false;
  $('sort').value = 'newest'; $('subject-filter').value = '';
  renderVault(); toast('ফিল্টার সরানো হয়েছে', 'info');
}

/* ===== extracted script block ===== */

/* -------------------------------- events -------------------------------- */
function bindEvents() {
  $$('[data-view]').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
  $('open-palette').onclick = () => openPalette();
  $('mobile-search').onclick = () => openPalette();
  $('theme-toggle').onclick = toggleTheme;
  $('open-backup').onclick = () => { renderBackupStorage(); openModal('backup-modal'); };
  $$('[data-open-add]').forEach(b => b.onclick = () => openAdd());
  $('open-shortcuts').onclick = () => openModal('shortcuts-modal');
  $('goal-settings').onclick = () => {
    const order = [15, 30, 60, 120]; const cur = dailyGoal();
    const next = order[(order.indexOf(cur) + 1) % order.length] || 30;
    setGoal(next); renderHero(); renderStatsView(); toast(`দৈনিক লক্ষ্য: ${next} মিনিট`, 'success');
  };
  $('new-folder').onclick = () => openFolderModal();

  /* vault sidebar */
  $('folder-list').addEventListener('click', e => {
    const ed = e.target.closest('[data-action="edit-folder"]');
    if (ed) { e.stopPropagation(); openFolderModal(ed.dataset.id); return; }
    const row = e.target.closest('[data-action="filter-folder"]');
    if (row) { state.folderFilter = row.dataset.id; renderVault(); }
  });
  $('tag-list').addEventListener('click', e => {
    const t = e.target.closest('[data-action="tag"]');
    if (t) openPalette(t.dataset.id);
  });
  $('type-chips').addEventListener('click', e => {
    const b = e.target.closest('[data-type-chip]');
    if (b) { state.typeFilter = b.dataset.typeChip; renderVault(); }
  });
  $('subject-filter').addEventListener('change', e => { state.subjectFilter = e.target.value; renderVault(); });
  $('sort').addEventListener('change', e => { state.sort = e.target.value; renderVault(); });
  ['only-important', 'only-review', 'only-unstudied', 'only-pinned'].forEach((id, i) => {
    const keys = ['onlyImportant', 'onlyReview', 'onlyUnstudied', 'onlyPinned'];
    $(id).addEventListener('change', e => { state[keys[i]] = e.target.checked; renderVault(); });
  });
  $('layout-toggle').addEventListener('click', e => {
    const b = e.target.closest('[data-layout]'); if (!b) return;
    state.layout = b.dataset.layout; localStorage.setItem(LAYOUT_KEY, state.layout); renderVault();
  });
  $('empty-trash').onclick = () => requestDelete('trash');
  $('vault-grid').addEventListener('click', e => {
    const el = e.target.closest('[data-action]'); if (!el) return;
    const id = el.dataset.id, act = el.dataset.action;
    if (act === 'open') openReader(id);
    else if (act === 'edit') openEdit(id);
    else if (act === 'delete' || act === 'purge') requestDelete('item', id);
    else if (act === 'restore') restoreItem(id);
    else if (act === 'flag') toggleFlag(id, el.dataset.key);
  });

  /* add / edit */
  $('type-pick').addEventListener('click', e => {
    const b = e.target.closest('[data-type]'); if (!b) return;
    $('add-type').value = b.dataset.type; updateAddFields();
  });
  $('add-content').addEventListener('input', e => {
    const n = wordCount(e.target.value);
    $('word-count').textContent = `${n} শব্দ · ~${Math.max(1, Math.round(n / 180))} মিনিট`;
  });
  $('add-form').addEventListener('submit', submitAdd);

  /* folders */
  $('fo-colors').addEventListener('click', e => {
    const b = e.target.closest('[data-color]'); if (!b || !state.folderDraft) return;
    state.folderDraft.color = b.dataset.color; renderSwatches();
  });
  $('fo-save').onclick = saveFolder;
  $('fo-delete').onclick = () => { if (state.folderDraft?.id) requestDelete('folder', state.folderDraft.id); };

  /* reader */
  $('reader-edit').onclick = () => { const id = state.readerId; closeModal('reader-modal'); if (id) openEdit(id); };
  $('reader-print').onclick = printCurrent;
  $('reader-zen').onclick = () => {
    const m = $('reader-modal'); state.zen = !m.classList.contains('zen'); m.classList.toggle('zen', state.zen);
  };
  $('reader-exit-zen').onclick = () => { state.zen = false; $('reader-modal').classList.remove('zen'); };
  $('font-down').onclick = () => { state.readerFont = clamp(state.readerFont - 1, 14, 30); localStorage.setItem(FONT_KEY, state.readerFont); applyReaderFont(); $('font-size-label').textContent = state.readerFont + 'px'; };
  $('font-up').onclick = () => { state.readerFont = clamp(state.readerFont + 1, 14, 30); localStorage.setItem(FONT_KEY, state.readerFont); applyReaderFont(); $('font-size-label').textContent = state.readerFont + 'px'; };
  $('font-family-toggle').onclick = () => {
    state.readerSans = !state.readerSans; localStorage.setItem(SANS_KEY, state.readerSans ? '1' : '0');
    $('font-family-label').textContent = state.readerSans ? 'স্যান্স' : 'সেরিফ'; applyReaderFont();
  };
  $('tts-play').onclick = speakCurrent;
  $('tts-pause').onclick = () => { if (TTS.on && TTS.paused) ttsResume(); else ttsPause(); };
  $('tts-stop').onclick = stopTTS;
  $('tts-selection').onclick = () => speakSelection();
  $('tts-rate').onchange = e => localStorage.setItem(TTS_RATE_KEY, e.target.value);
  $('tts-voice').onchange = e => { if (e.target.value) localStorage.setItem(TTS_VOICE_KEY, e.target.value); };
  const rb = $('reader-body');
  if (rb) {
    ['mouseup', 'touchend', 'keyup'].forEach(ev => rb.addEventListener(ev, () => setTimeout(onTtsSelection, 30), { passive: true }));
    rb.addEventListener('mousedown', () => { hideTtsPill(); clearTimeout(ttsSelTimer); });
    rb.addEventListener('click', e => {
      if (!e.altKey) return;
      const block = e.target.closest('#reader-text h1, #reader-text h2, #reader-text h3, #reader-text p, #reader-text li, #reader-text blockquote');
      if (!block) return;
      e.preventDefault();
      const s = window.getSelection(); if (s) s.removeAllRanges();
      ttsPlayFromBlock(block);
    });
  }
  document.addEventListener('pointerdown', e => {
    if (ttsPill && ttsPill.classList.contains('show') && !ttsPill.contains(e.target)) hideTtsPill();
  }, true);
  $('recall-btn').onclick = () => {
    const t = $('reader-text'); if (!t) return;
    state.recall = !state.recall;
    t.classList.toggle('recall-blur', state.recall);
    $('recall-btn').className = 'btn ' + (state.recall ? 'btn-soft' : 'btn-ghost');
    if (state.recall) toast('মুখস্থ মোড — ক্লিক করে মিলিয়ে দেখুন', 'info');
  };
  $('reader-body').addEventListener('click', e => {
    if (state.recall && e.target.closest('#reader-text')) {
      state.recall = false; $('reader-text').classList.remove('recall-blur');
      $('recall-btn').className = 'btn btn-ghost';
    }
  });
  $('reader-star').onclick = () => state.readerId && toggleFlag(state.readerId, 'important');
  $('reader-review').onclick = () => state.readerId && toggleFlag(state.readerId, 'review');
  $('reader-studied').onclick = () => state.readerId && toggleFlag(state.readerId, 'studied');
  $('reader-copy').onclick = () => {
    const item = currentItem(); if (!item) return;
    copyText(item.type === 'text' ? (item.content || '') : (item.url || item.caption || item.title));
  };

  /* hub */
  $('video-select').onchange = e => { state.hubVideoId = e.target.value; loadVideoIntoPlayer(state.hubVideoId); renderPlaylist(videoItems()); };
  $('size-group').addEventListener('click', e => {
    const b = e.target.closest('[data-size]'); if (!b) return;
    const stage = $('video-stage');
    stage.classList.remove('s-sm', 's-md', 's-lg', 's-theatre');
    stage.classList.add('s-' + b.dataset.size);
    $$('#size-group button').forEach(x => x.classList.toggle('on', x === b));
  });
  $('speed').onchange = e => { const v = $('hub-video'); if (v) v.playbackRate = Number(e.target.value); };
  $('volume').oninput = e => { const v = $('hub-video'); if (v) v.volume = Number(e.target.value); };
  $$('[data-skip]').forEach(b => b.onclick = () => {
    const v = $('hub-video'); if (!v || !v.src) return toast('আগে একটি ভিডিও চালান', 'info');
    v.currentTime = Math.max(0, v.currentTime + Number(b.dataset.skip));
  });
  $('pip').onclick = async () => {
    const v = $('hub-video');
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else if (v && v.requestPictureInPicture) await v.requestPictureInPicture();
      else toast('এই ব্রাউজারে PiP নেই', 'error');
    } catch { toast('PiP চালু করা যায়নি', 'error'); }
  };
  $('hub-upload-toggle').onclick = () => { $('hub-upload').classList.toggle('hidden'); icons(); };
  $('hub-tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (!b) return;
    state.hubTab = b.dataset.tab; renderHubLibrary();
  });
  $('hub-upload').addEventListener('submit', async e => {
    e.preventDefault();
    const type = $('hub-type').value;
    const title = $('hub-title').value.trim();
    const file = $('hub-file').files && $('hub-file').files[0];
    if (!title) return toast('শিরোনাম দিন', 'error');
    if (!file) return toast('ফাইল বাছুন', 'error');
    const item = {
      id: uid(), type, category: $('hub-cat').value, folderId: null,
      title, subject: $('hub-subject').value.trim(), tags: [], content: '', caption: '',
      file, fileName: file.name, important: false, pinned: false, review: false, studied: false,
      progress: 0, createdAt: new Date().toISOString()
    };
    await saveItem(item);
    e.target.reset();
    $('hub-upload').classList.add('hidden');
    renderHubVideos(); renderHubLibrary(); renderVault(); renderStatsView();
    toast('লাইব্রেরিতে যোগ হয়েছে', 'success');
  });
  $('hub-list').addEventListener('click', e => {
    const el = e.target.closest('[data-library]'); if (el) openReader(el.dataset.library);
  });
  $('playlist').addEventListener('click', e => {
    const b = e.target.closest('[data-play]'); if (!b) return;
    state.hubVideoId = b.dataset.play; $('video-select').value = state.hubVideoId;
    loadVideoIntoPlayer(state.hubVideoId); renderPlaylist(videoItems());
  });

  /* pomodoro */
  $('pomo-toggle').onclick = pomoToggle;
  $('pomo-skip').onclick = pomoSkip;
  $('pomo-reset').onclick = pomoReset;

  /* palette */
  $('palette-input').addEventListener('input', e => { state.palette.index = 0; renderPalette(e.target.value); });
  $('palette-input').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); movePalette(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); movePalette(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); pickPalette(state.palette.index); }
  });
  $('palette-list').addEventListener('click', e => {
    const el = e.target.closest('[data-pi]'); if (el) pickPalette(Number(el.dataset.pi));
  });
  $('palette-list').addEventListener('mouseover', e => {
    const el = e.target.closest('[data-pi]'); if (!el) return;
    state.palette.index = Number(el.dataset.pi);
    $$('#palette-list .palette-item').forEach((x, i) => x.classList.toggle('sel', i === state.palette.index));
  });

  /* backup */
  $('export-btn').onclick = exportData;
  $('import-input').onchange = e => { importData(e.target.files[0]); e.target.value = ''; };

  /* delete confirm */
  $('confirm-delete').onclick = confirmDelete;
  $('lightbox').onclick = () => $('lightbox').classList.remove('open');

  /* generic close + backdrop */
  $$('[data-close]').forEach(b => b.addEventListener('click', () => closeModal(b.dataset.close)));
  $$('.modal').forEach(m => m.addEventListener('mousedown', e => { if (e.target === m) closeModal(m.id); }));

  /* goal select */
  $('goal-select').onchange = e => { setGoal(Number(e.target.value)); renderHero(); renderStatsView(); };

  /* global open action (review queue, etc.) */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-action="open"]');
    if (el && !el.closest('#vault-grid')) openReader(el.dataset.id);
  });

  /* keyboard */
  document.addEventListener('keydown', e => {
    const tag = (e.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault(); state.palette.open ? closePalette() : openPalette(); return;
    }
    if (e.key === 'Escape') {
      if ($('lightbox').classList.contains('open')) { $('lightbox').classList.remove('open'); return; }
      if ($('reader-modal').classList.contains('zen')) { state.zen = false; $('reader-modal').classList.remove('zen'); return; }
      const open = $$('.modal.open');
      if (open.length) { closeModal(open[open.length - 1].id); return; }
      if (state.palette.open) closePalette();
      return;
    }
    if (typing || state.palette.open) return;
    if ($$('.modal.open').length) return;
    if (e.key === '/') { e.preventDefault(); openPalette(); }
    else if (e.key.toLowerCase() === 'n') { e.preventDefault(); openAdd(); }
    else if (e.key === '1') setView('vault');
    else if (e.key === '2') setView('hub');
    else if (e.key === '3') setView('stats');
    else if (e.key.toLowerCase() === 'p') { setView('hub'); pomoToggle(); }
    else if (e.key === '?') openModal('shortcuts-modal');
  });
}

/* --------------------------------- init --------------------------------- */
async function init() {
  applyTheme(localStorage.getItem(THEME_KEY) || 'dark');
  loadFolders(); loadActivity();
  try { await loadData(); }
  catch (e) { console.error(e); toast('ডেটা লোড করা যায়নি', 'error'); }
  if ('speechSynthesis' in window) {
    populateVoices();
    window.speechSynthesis.onvoiceschanged = populateVoices;
  }
  bindEvents();
  setView('vault');
  renderHub(); renderStatsView(); renderBackupStorage();
  icons();
}
document.addEventListener('DOMContentLoaded', init);

/* ===== extracted script block ===== */

/* ==========================================================================
   FX LAYER — ambient light, pointer glow, 3D tilt, depth (v5)
   ========================================================================== */
(function () {
  'use strict';

  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ----- ambient aurora + film grain ----- */
  var grain = document.createElement('div');
  grain.className = 'fx-grain';
  grain.setAttribute('aria-hidden', 'true');
  document.body.appendChild(grain);

  if (!reduce) {
    var ambient = document.createElement('div');
    ambient.className = 'fx-ambient';
    ambient.setAttribute('aria-hidden', 'true');
    ambient.innerHTML = '<i></i><i></i><i></i>';
    document.body.appendChild(ambient);
  }

  /* ----- soft light that follows the cursor ----- */
  if (fine && !reduce) {
    var light = document.createElement('div');
    light.className = 'fx-pointer';
    light.setAttribute('aria-hidden', 'true');
    document.body.appendChild(light);
    var lx = 0, ly = 0, tx = 0, ty = 0, lraf = 0, shown = false;

    var paintLight = function () {
      lraf = 0;
      lx += (tx - lx) * 0.18;
      ly += (ty - ly) * 0.18;
      light.style.transform = 'translate3d(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px,0)';
      if (Math.abs(tx - lx) > 0.6 || Math.abs(ty - ly) > 0.6) lraf = requestAnimationFrame(paintLight);
    };
    document.addEventListener('pointermove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!shown) { shown = true; light.style.opacity = '1'; }
      if (!lraf) lraf = requestAnimationFrame(paintLight);
    }, { passive: true });
    document.addEventListener('mouseleave', function () { shown = false; light.style.opacity = '0'; });
  }

  /* ----- 3D tilt + spotlight on cards ----- */
  if (fine && !reduce) {
    var SELECTOR = '.card, .stat-card';
    var active = null, traf = 0, mx = 0, my = 0;

    var reset = function (el) {
      if (!el) return;
      el.style.transform = '';
      el.style.removeProperty('--mx');
      el.style.removeProperty('--my');
    };

    var applyTilt = function () {
      traf = 0;
      if (!active) return;
      var r = active.getBoundingClientRect();
      var x = (mx - r.left) / r.width;
      var y = (my - r.top) / r.height;
      if (x < -0.15 || x > 1.15 || y < -0.15 || y > 1.15) return;
      var max = active.classList.contains('stat-card') ? 4 : 7;
      var rx = (0.5 - y) * max;
      var ry = (x - 0.5) * max;
      active.style.transform =
        'perspective(1150px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) +
        'deg) translateY(-4px)';
      active.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      active.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    };

    document.addEventListener('pointermove', function (e) {
      var el = e.target && e.target.closest ? e.target.closest(SELECTOR) : null;
      if (el !== active) { reset(active); active = el; }
      if (!active) return;
      mx = e.clientX; my = e.clientY;
      if (!traf) traf = requestAnimationFrame(applyTilt);
    }, { passive: true });

    window.addEventListener('scroll', function () { reset(active); active = null; }, { passive: true });
    window.addEventListener('blur', function () { reset(active); active = null; });
    document.addEventListener('mouseleave', function () { reset(active); active = null; });
  }

  /* ----- hero parallax ----- */
  var hero = document.querySelector('.hero');
  if (hero && fine && !reduce) {
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      hero.style.setProperty('--hx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      hero.style.setProperty('--hy', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    }, { passive: true });
    hero.addEventListener('pointerleave', function () {
      hero.style.removeProperty('--hx');
      hero.style.removeProperty('--hy');
    });
  }

  /* ----- topbar elevation on scroll ----- */
  var topbar = document.querySelector('.topbar');
  if (topbar) {
    var shadow = function () { topbar.classList.toggle('scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', shadow, { passive: true });
    shadow();
  }

  /* ----- one-time entrance ----- */
  requestAnimationFrame(function () { document.body.classList.add('fx-in'); });
  window.setTimeout(function () { document.body.classList.add('fx-in'); }, 120);
})();
