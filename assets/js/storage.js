// ==================== Supabase 数据层 ====================
// 注册 https://supabase.com → 新建项目 → Settings → API 获取以下值
const SUPABASE_URL = 'https://ncwexejltwnnbhcwlkkw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_BpjMZ36MV-I05s1SOX5s7g_y_hZY0uI';

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function dbGet() {
  const { data } = await sb.from('game_data').select('payload').eq('id', 1).maybeSingle();
  return data?.payload || null;
}

async function dbSet(payload) {
  await sb.from('game_data').upsert({ id: 1, payload });
}

// ==================== 默认数据 ====================
const DEFAULT_TITLE = '幸运大转盘';

const LIQUID_PRIZE_COLORS = [
  '#bae6fd','#ddd6fe','#fbcfe8','#bbf7d0','#fef3c7','#dbeafe',
];

const DEFAULT_PRIZES = [
  { name: '一等奖 iPhone', color: LIQUID_PRIZE_COLORS[0], weight: 1 },
  { name: '二等奖 耳机',   color: LIQUID_PRIZE_COLORS[1], weight: 3 },
  { name: '三等奖 优惠券', color: LIQUID_PRIZE_COLORS[2], weight: 6 },
  { name: '谢谢参与',     color: LIQUID_PRIZE_COLORS[3], weight: 15 },
  { name: '幸运奖 贴纸',  color: LIQUID_PRIZE_COLORS[4], weight: 8 },
  { name: '再来一次',     color: LIQUID_PRIZE_COLORS[5], weight: 4 },
];

const PET_MAX_SATIETY = 100;
const PET_MIN_SATIETY = -100;
const PET_FULL_DECAY_MS = 8 * 60 * 60 * 1000;

const DEFAULT_FOOD_RULES = [
  { maxProbability: 3, name: '传说大餐', emoji: '🍖', satiety: 48, color: '#fb7185' },
  { maxProbability: 8, name: '豪华肉排', emoji: '🥩', satiety: 40, color: '#f97316' },
  { maxProbability: 15, name: '精致甜点', emoji: '🍰', satiety: 32, color: '#f472b6' },
  { maxProbability: 30, name: '营养饭团', emoji: '🍙', satiety: 22, color: '#34d399' },
  { maxProbability: 100, name: '小零食', emoji: '🍪', satiety: 12, color: '#facc15' },
];

const SHOP_ITEM_TYPES = ['food', 'decor', 'prop'];
const SHOP_TYPE_LABELS = { food: '食物', decor: '装饰', prop: '道具' };
const DECOR_SLOTS = ['skin', 'head', 'neck', 'accessory'];
const DECOR_SLOT_LABELS = { skin: '毛色', head: '头饰', neck: '颈饰', accessory: '配饰' };
const DECOR_PATTERNS = ['palette', 'bow', 'scarf', 'star', 'bike'];
const SHOP_CATALOG_VERSION = 2;
const DEFAULT_SHOP_CONFIG = {
  catalogVersion: SHOP_CATALOG_VERSION,
  initialCoins: 200,
  coinDropChance: 50,
  coinMin: 1,
  coinMax: 100,
  sellRate: 0.8,
};

const DEFAULT_SHOP_ITEMS = [
  { id: 'food_dried_fish', type: 'food', name: '小鱼干', emoji: '🐟', price: 30, enabled: true, description: '香香脆脆，适合日常加餐。', effect: { satiety: 12, color: '#60a5fa' } },
  { id: 'food_rice_ball', type: 'food', name: '营养饭团', emoji: '🍙', price: 60, enabled: true, description: '扎实的一餐，恢复更多饱腹值。', effect: { satiety: 22, color: '#34d399' } },
  { id: 'food_steak', type: 'food', name: '豪华肉排', emoji: '🥩', price: 120, enabled: true, description: '宠物最爱的高能大餐。', effect: { satiety: 40, color: '#f97316' } },
  { id: 'decor_cream_fur', type: 'decor', name: '奶油毛色', emoji: '🍦', price: 220, enabled: true, description: '把宠物换成柔和奶油色。', effect: { slot: 'skin', pattern: 'palette', color: '#ffd29d', secondaryColor: '#fff1cf', appearance: { palette: { body: '#ffd29d', bodyLight: '#fff1cf', bodyDark: '#e9a36d', ear: '#f9b6cf' } } } },
  { id: 'decor_strawberry_bow', type: 'decor', name: '草莓蝴蝶结', emoji: '🎀', price: 150, enabled: true, description: '戴在耳边的小蝴蝶结。', effect: { slot: 'head', pattern: 'bow', color: '#ff5d8f', secondaryColor: '#ffd1dc' } },
  { id: 'decor_blue_scarf', type: 'decor', name: '蓝莓围巾', emoji: '🧣', price: 180, enabled: true, description: '一条软乎乎的蓝色围巾。', effect: { slot: 'neck', pattern: 'scarf', color: '#38bdf8', secondaryColor: '#0ea5e9' } },
  { id: 'decor_pink_bicycle', type: 'decor', name: '自行车（粉色）', emoji: '🚲', price: 260, enabled: true, description: '粉色像素小自行车，装备后停在宠物脚边。', effect: { slot: 'accessory', pattern: 'bike', color: '#ff7ab6', secondaryColor: '#ffd1e8' } },
  { id: 'prop_lucky_ticket', type: 'prop', name: '幸运券', emoji: '🎟️', price: 100, enabled: true, description: '道具功能预留，暂未开放。', effect: {} },
];

function defaultPetAppearance() {
  return { equipped: { skin: null, head: null, neck: null, accessory: null } };
}

function defaultPet() {
  return { name: '小乖', satiety: 55, updatedAt: Date.now(), appearance: defaultPetAppearance() };
}

function defaultFoodRules() {
  return DEFAULT_FOOD_RULES.map(rule => ({ ...rule }));
}

function defaultShopItems() {
  return DEFAULT_SHOP_ITEMS.map(item => ({ ...item, effect: JSON.parse(JSON.stringify(item.effect || {})) }));
}

function defaultShopConfig() {
  return { ...DEFAULT_SHOP_CONFIG, items: defaultShopItems() };
}

function defaultWallet() {
  return { coins: DEFAULT_SHOP_CONFIG.initialCoins };
}

function defaultInventory() {
  return [];
}

function defaultPayload() {
  return {
    prizes: DEFAULT_PRIZES.map(p => ({ ...p })),
    history: [],
    feedHistory: [],
    stats: { total: 0, wins: 0 },
    title: DEFAULT_TITLE,
    pet: defaultPet(),
    foodRules: defaultFoodRules(),
    wallet: defaultWallet(),
    inventory: defaultInventory(),
    shopConfig: defaultShopConfig(),
  };
}

// ==================== 异步加载全部数据（含旧 localStorage 迁移） ====================
async function loadAllData() {
  const remote = await dbGet();
  if (remote && Array.isArray(remote.prizes) && remote.prizes.length >= 2) {
    applyRemotePayload(remote);
    return;
  }
  const fallback = defaultPayload();
  prizes = migrateLocal('lucky_wheel_prizes', fallback.prizes);
  history = migrateLocal('lucky_wheel_history', fallback.history);
  feedHistory = fallback.feedHistory;
  stats = migrateLocal('lucky_wheel_stats', fallback.stats);
  customTitle = migrateLocalString('lucky_wheel_title', DEFAULT_TITLE);
  pet = fallback.pet;
  foodRules = fallback.foodRules;
  wallet = fallback.wallet;
  inventory = fallback.inventory;
  shopConfig = fallback.shopConfig;
  dbSet(buildPayload());
}

function migrateLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return arr;
    }
  } catch (_) {}
  return fallback;
}

function migrateLocalString(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw && raw.trim()) return raw;
  } catch (_) {}
  return fallback;
}

// ==================== 持久化（防抖自动同步） ====================
let _saveTimer = null;
function buildPayload() {
  return {
    prizes,
    history,
    feedHistory,
    stats,
    title: customTitle,
    pet: normalizePet(pet),
    foodRules: normalizeFoodRules(foodRules),
    wallet: normalizeWallet(wallet, shopConfig),
    inventory: normalizeInventory(inventory),
    shopConfig: normalizeShopConfig(shopConfig),
  };
}

function applyRemotePayload(remote) {
  prizes = Array.isArray(remote.prizes) && remote.prizes.length >= 2 ? remote.prizes : DEFAULT_PRIZES.map(p => ({ ...p }));
  history = Array.isArray(remote.history) ? remote.history : [];
  feedHistory = Array.isArray(remote.feedHistory) ? remote.feedHistory : [];
  stats = remote.stats || { total: 0, wins: 0 };
  customTitle = remote.title || DEFAULT_TITLE;
  pet = normalizePet(remote.pet);
  foodRules = normalizeFoodRules(remote.foodRules);
  shopConfig = normalizeShopConfig(remote.shopConfig);
  wallet = normalizeWallet(remote.wallet, shopConfig);
  inventory = normalizeInventory(remote.inventory);
}

async function persistNow() {
  if (_saveTimer) clearTimeout(_saveTimer);
  _saveTimer = null;
  await dbSet(buildPayload());
}

function debouncedSave() {
  if (_saveTimer) clearTimeout(_saveTimer);
  _saveTimer = setTimeout(() => {
    dbSet(buildPayload());
  }, 300);
}

function savePrizes(p) { prizes = p; debouncedSave(); }
function saveHistory(h) { history = h; debouncedSave(); }
function saveFeedHistory(h) { feedHistory = Array.isArray(h) ? h : []; debouncedSave(); }
function saveStats(s) { stats = s; debouncedSave(); }
function saveTitle(t) { customTitle = t; debouncedSave(); }
function savePet(p) { pet = normalizePet(p); debouncedSave(); }
function saveFoodRules(rules) { foodRules = normalizeFoodRules(rules); debouncedSave(); }
function saveWallet(w) { wallet = normalizeWallet(w, shopConfig); debouncedSave(); }
function saveInventory(items) { inventory = normalizeInventory(items); debouncedSave(); }
function saveShopConfig(config) { shopConfig = normalizeShopConfig(config); debouncedSave(); }
