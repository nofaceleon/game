// ==================== Supabase 数据层 ====================
// 注册 https://supabase.com → 新建项目 → Settings → API 获取以下值
const SUPABASE_URL = 'https://ncwexejltwnnbhcwlkkw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_BpjMZ36MV-I05s1SOX5s7g_y_hZY0uI';

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const DB_SINGLETON_ID = 1;
const LEGACY_GAME_DATA_ID = 1;
const LEGACY_GAME_DATA_TABLE = 'game_data';

const DB_TABLES = {
  gameSettings: 'game_settings',
  gameStats: 'game_stats',
  wheelPrizes: 'wheel_prizes',
  foodRules: 'food_rules',
  shopSettings: 'shop_settings',
  shopItems: 'shop_items',
  playerWallet: 'player_wallet',
  inventoryItems: 'inventory_items',
  petState: 'pet_state',
  workState: 'work_state',
  spinHistory: 'spin_history',
  feedHistory: 'feed_history',
  coinLedger: 'coin_ledger',
  workHistory: 'work_history',
};

const DB_SECTIONS = {
  gameSettings: 'gameSettings',
  gameStats: 'gameStats',
  wheelPrizes: 'wheelPrizes',
  foodRules: 'foodRules',
  shopSettings: 'shopSettings',
  shopItems: 'shopItems',
  playerWallet: 'playerWallet',
  inventoryItems: 'inventoryItems',
  petState: 'petState',
  workState: 'workState',
  spinHistory: 'spinHistory',
  feedHistory: 'feedHistory',
  coinLedger: 'coinLedger',
  workHistory: 'workHistory',
};

const ALL_DB_SECTIONS = Object.values(DB_SECTIONS);

let _dbMode = null; // relational | legacy
let _lastDbReadSource = 'none'; // relational | legacy | empty

async function dbGet() {
  const relational = await tryReadRelationalPayload();
  if (relational) {
    _lastDbReadSource = 'relational';
    return relational;
  }

  const legacy = await readLegacyPayload();
  if (legacy) {
    _lastDbReadSource = 'legacy';
    return legacy;
  }

  _lastDbReadSource = 'empty';
  return null;
}

async function dbSet(payload, sections = ALL_DB_SECTIONS) {
  const expandedSections = expandDbSections(sections);
  if (_dbMode !== 'legacy') {
    try {
      await writeRelationalPayload(payload, expandedSections);
      _dbMode = 'relational';
      return;
    } catch (err) {
      console.warn('关系型数据表写入失败，回退旧 payload。请确认已运行 supabase/schema.sql。', err);
      _dbMode = 'legacy';
    }
  }
  await writeLegacyPayload(payload);
}

async function readLegacyPayload() {
  try {
    const { data, error } = await sb
      .from(LEGACY_GAME_DATA_TABLE)
      .select('payload')
      .eq('id', LEGACY_GAME_DATA_ID)
      .maybeSingle();
    if (error) throw error;
    return data?.payload || null;
  } catch (err) {
    console.warn('旧 payload 读取失败。', err);
    return null;
  }
}

async function writeLegacyPayload(payload) {
  const { error } = await sb
    .from(LEGACY_GAME_DATA_TABLE)
    .upsert({ id: LEGACY_GAME_DATA_ID, payload });
  if (error) throw error;
}

async function tryReadRelationalPayload() {
  if (_dbMode === 'legacy') return null;
  try {
    return await readRelationalPayload();
  } catch (err) {
    console.warn('关系型数据表读取失败，回退旧 payload。请确认已运行 supabase/schema.sql。', err);
    _dbMode = 'legacy';
    return null;
  }
}

async function readRelationalPayload() {
  const [
    settingsRow,
    statsRow,
    prizeRows,
    foodRuleRows,
    shopSettingsRow,
    shopItemRows,
    walletRow,
    inventoryRows,
    petRow,
    workRow,
    spinRows,
    feedRows,
    coinRows,
    workRows,
  ] = await Promise.all([
    readSingleton(DB_TABLES.gameSettings, 'title'),
    readSingleton(DB_TABLES.gameStats, 'total_spins,win_count'),
    readRows(DB_TABLES.wheelPrizes, 'id,name,color,weight,sort_order', 'sort_order', true),
    readRows(DB_TABLES.foodRules, 'id,max_probability,name,emoji,satiety,color,sort_order', 'sort_order', true),
    readSingleton(DB_TABLES.shopSettings, 'catalog_version,initial_coins,coin_drop_chance,coin_min,coin_max,sell_rate'),
    readRows(DB_TABLES.shopItems, 'id,type,name,emoji,price,enabled,description,effect,sort_order', 'sort_order', true),
    readSingleton(DB_TABLES.playerWallet, 'coins'),
    readRows(DB_TABLES.inventoryItems, 'item_id,qty', 'item_id', true),
    readSingleton(DB_TABLES.petState, 'name,satiety,satiety_updated_at,appearance'),
    readSingleton(DB_TABLES.workState, 'task_id,job_id,duration_id,duration_ms,started_at,ends_at,start_satiety,reward'),
    readRows(DB_TABLES.spinHistory, 'id,prize_name,created_at', 'created_at', false, 30),
    readRows(DB_TABLES.feedHistory, 'id,food_name,emoji,satiety,color,source_name,food_chance,created_at', 'created_at', false, 30),
    readRows(DB_TABLES.coinLedger, 'id,type,title,note,amount,balance,created_at', 'created_at', false, 50),
    readRows(DB_TABLES.workHistory, 'id,job_id,job_name,emoji,duration_label,reward,status,completed_at', 'completed_at', false, 20),
  ]);

  _dbMode = 'relational';

  const hasRelationalData = Boolean(
    settingsRow || statsRow || shopSettingsRow || walletRow || petRow || workRow ||
    prizeRows.length || foodRuleRows.length || shopItemRows.length || inventoryRows.length ||
    spinRows.length || feedRows.length || coinRows.length || workRows.length
  );
  if (!hasRelationalData) return null;

  const nextShopConfig = mapShopConfigRows(shopSettingsRow, shopItemRows);
  return {
    prizes: mapPrizeRows(prizeRows),
    history: mapSpinHistoryRows(spinRows),
    feedHistory: mapFeedHistoryRows(feedRows),
    stats: mapStatsRow(statsRow),
    title: settingsRow?.title || DEFAULT_TITLE,
    pet: mapPetStateRow(petRow),
    foodRules: mapFoodRuleRows(foodRuleRows),
    wallet: mapWalletRow(walletRow, nextShopConfig),
    inventory: mapInventoryRows(inventoryRows),
    coinHistory: mapCoinLedgerRows(coinRows),
    shopConfig: nextShopConfig,
    workState: mapWorkStateRows(workRow, workRows),
  };
}

async function readSingleton(table, columns) {
  const { data, error } = await sb
    .from(table)
    .select(columns)
    .eq('id', DB_SINGLETON_ID)
    .maybeSingle();
  if (error) throw error;
  return data || null;
}

async function readRows(table, columns, orderColumn, ascending = true, limit = 0) {
  let query = sb.from(table).select(columns);
  if (orderColumn) query = query.order(orderColumn, { ascending });
  if (limit > 0) query = query.limit(limit);
  const { data, error } = await query;
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

async function writeRelationalPayload(payload, sections) {
  const sectionSet = new Set(expandDbSections(sections));
  const writes = [];

  if (sectionSet.has(DB_SECTIONS.gameSettings)) {
    writes.push(upsertRow(DB_TABLES.gameSettings, serializeGameSettingsRow(payload)));
  }
  if (sectionSet.has(DB_SECTIONS.gameStats)) {
    writes.push(upsertRow(DB_TABLES.gameStats, serializeStatsRow(payload)));
  }
  if (sectionSet.has(DB_SECTIONS.wheelPrizes)) {
    writes.push(replaceRows(DB_TABLES.wheelPrizes, serializePrizeRows(payload)));
  }
  if (sectionSet.has(DB_SECTIONS.foodRules)) {
    writes.push(replaceRows(DB_TABLES.foodRules, serializeFoodRuleRows(payload)));
  }
  if (sectionSet.has(DB_SECTIONS.shopSettings)) {
    writes.push(upsertRow(DB_TABLES.shopSettings, serializeShopSettingsRow(payload)));
  }
  if (sectionSet.has(DB_SECTIONS.shopItems)) {
    writes.push(replaceRows(DB_TABLES.shopItems, serializeShopItemRows(payload)));
  }
  if (sectionSet.has(DB_SECTIONS.playerWallet)) {
    writes.push(upsertRow(DB_TABLES.playerWallet, serializeWalletRow(payload)));
  }
  if (sectionSet.has(DB_SECTIONS.inventoryItems)) {
    writes.push(replaceRows(DB_TABLES.inventoryItems, serializeInventoryRows(payload), 'item_id'));
  }
  if (sectionSet.has(DB_SECTIONS.petState)) {
    writes.push(upsertRow(DB_TABLES.petState, serializePetStateRow(payload)));
  }
  if (sectionSet.has(DB_SECTIONS.workState)) {
    writes.push(upsertRow(DB_TABLES.workState, serializeWorkStateRow(payload)));
  }
  if (sectionSet.has(DB_SECTIONS.spinHistory)) {
    writes.push(upsertHistoryRows(DB_TABLES.spinHistory, serializeSpinHistoryRows(payload)));
  }
  if (sectionSet.has(DB_SECTIONS.feedHistory)) {
    writes.push(upsertHistoryRows(DB_TABLES.feedHistory, serializeFeedHistoryRows(payload)));
  }
  if (sectionSet.has(DB_SECTIONS.coinLedger)) {
    writes.push(upsertHistoryRows(DB_TABLES.coinLedger, serializeCoinLedgerRows(payload)));
  }
  if (sectionSet.has(DB_SECTIONS.workHistory)) {
    writes.push(upsertHistoryRows(DB_TABLES.workHistory, serializeWorkHistoryRows(payload)));
  }

  await Promise.all(writes);
}

async function upsertRow(table, row) {
  const { error } = await sb.from(table).upsert(row);
  if (error) throw error;
}

async function replaceRows(table, rows, keyColumn = 'id') {
  if (rows.length === 0) {
    const { error } = await sb.from(table).delete().neq(keyColumn, '__never_match__');
    if (error) throw error;
    return;
  }

  const { error: upsertError } = await sb.from(table).upsert(rows);
  if (upsertError) throw upsertError;

  const ids = rows.map(row => String(row[keyColumn]));
  const keepList = `(${ids.map(id => `"${id}"`).join(',')})`;
  const { error: deleteError } = await sb.from(table).delete().not(keyColumn, 'in', keepList);
  if (deleteError) throw deleteError;
}

async function upsertHistoryRows(table, rows, keyColumn = 'id') {
  if (rows.length === 0) {
    const { error } = await sb.from(table).delete().neq(keyColumn, '__never_match__');
    if (error) throw error;
    return;
  }
  const { error } = await sb.from(table).upsert(rows);
  if (error) throw error;
}

function expandDbSections(sections) {
  if (!sections) return ALL_DB_SECTIONS;
  const input = Array.isArray(sections) ? sections : [sections];
  const expanded = new Set();
  input.forEach(section => {
    if (!section || section === 'all') {
      ALL_DB_SECTIONS.forEach(item => expanded.add(item));
      return;
    }
    if (section === 'shopConfig') {
      expanded.add(DB_SECTIONS.shopSettings);
      expanded.add(DB_SECTIONS.shopItems);
      return;
    }
    if (section === 'workState') {
      expanded.add(DB_SECTIONS.workState);
      expanded.add(DB_SECTIONS.workHistory);
      return;
    }
    expanded.add(section);
  });
  return expanded.size ? Array.from(expanded) : ALL_DB_SECTIONS;
}

function parseDbTime(value, fallback = Date.now()) {
  if (Number.isFinite(Number(value))) return Number(value);
  const parsed = Date.parse(value || '');
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toDbTimestamp(value) {
  return new Date(parseDbTime(value)).toISOString();
}

function formatStoredTime(value) {
  const d = new Date(parseDbTime(value));
  const date = d.toLocaleDateString('zh-CN');
  const time = d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  return `${date} ${time}`;
}

function isDataHexColor(value) {
  return /^#[0-9a-fA-F]{6}$/.test(value || '');
}

function normalizeDataId(value, fallback) {
  const id = String(value || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 72);
  return id || fallback;
}

function makeUniqueDataId(value, fallback, seen) {
  const base = normalizeDataId(value, fallback);
  let id = base;
  let suffix = 2;
  while (seen.has(id)) {
    const extra = `_${suffix++}`;
    id = `${base.slice(0, 72 - extra.length)}${extra}`;
  }
  seen.add(id);
  return id;
}

function normalizePrizes(value) {
  const list = Array.isArray(value) && value.length >= 2 ? value : DEFAULT_PRIZES;
  const seen = new Set();
  return list.map((item, index) => {
    const raw = item && typeof item === 'object' ? item : {};
    return {
      id: makeUniqueDataId(raw.id, `prize_${index + 1}`, seen),
      name: String(raw.name || `奖项 ${index + 1}`).trim().slice(0, 20) || `奖项 ${index + 1}`,
      color: isDataHexColor(raw.color) ? raw.color : LIQUID_PRIZE_COLORS[index % LIQUID_PRIZE_COLORS.length],
      weight: clampDataNumber(raw.weight, 0.1, 999999),
    };
  });
}

function normalizeStats(value) {
  const raw = value && typeof value === 'object' ? value : {};
  return {
    total: Math.round(clampDataNumber(raw.total ?? raw.total_spins, 0, 999999999)),
    wins: Math.round(clampDataNumber(raw.wins ?? raw.win_count, 0, 999999999)),
  };
}

function normalizeSpinHistory(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.map((entry, index) => {
    const raw = entry && typeof entry === 'object' ? entry : {};
    const createdAt = parseDbTime(raw.createdAt ?? raw.created_at ?? raw.time, Date.now());
    const name = String(raw.name || raw.prize_name || '未知奖品').trim().slice(0, 30) || '未知奖品';
    return {
      id: makeUniqueDataId(raw.id, `spin_${Math.round(createdAt)}_${index}`, seen),
      name,
      time: String(raw.time || '').trim() || formatStoredTime(createdAt),
      createdAt,
    };
  }).slice(0, 30);
}

function normalizeFeedHistory(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.map((entry, index) => {
    const raw = entry && typeof entry === 'object' ? entry : {};
    const createdAt = parseDbTime(raw.createdAt ?? raw.created_at ?? raw.time, Date.now());
    return {
      id: makeUniqueDataId(raw.id, `feed_${Math.round(createdAt)}_${index}`, seen),
      foodName: String(raw.foodName || raw.food_name || '食物').trim().slice(0, 20) || '食物',
      emoji: String(raw.emoji || '🍱').trim().slice(0, 4) || '🍱',
      satiety: Math.round(clampDataNumber(raw.satiety, PET_MIN_SATIETY, PET_MAX_SATIETY)),
      color: isDataHexColor(raw.color) ? raw.color : '#facc15',
      sourceName: String(raw.sourceName || raw.source_name || '未知奖品').trim().slice(0, 30) || '未知奖品',
      foodChance: clampDataNumber(raw.foodChance ?? raw.food_chance ?? raw.chance ?? raw.maxProbability, 0, 100),
      time: String(raw.time || '').trim() || formatStoredTime(createdAt),
      createdAt,
    };
  }).slice(0, 30);
}

function mapPrizeRows(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return normalizePrizes(DEFAULT_PRIZES);
  return normalizePrizes(rows.map(row => ({ id: row.id, name: row.name, color: row.color, weight: row.weight })));
}

function mapFoodRuleRows(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return defaultFoodRules();
  return normalizeFoodRules(rows.map(row => ({
    id: row.id,
    maxProbability: row.max_probability,
    name: row.name,
    emoji: row.emoji,
    satiety: row.satiety,
    color: row.color,
  })));
}

function mapShopConfigRows(settingsRow, itemRows) {
  const items = Array.isArray(itemRows) && itemRows.length
    ? itemRows.map(row => ({
        id: row.id,
        type: row.type,
        name: row.name,
        emoji: row.emoji,
        price: row.price,
        enabled: row.enabled,
        description: row.description,
        effect: row.effect || {},
      }))
    : undefined;

  const raw = settingsRow ? {
    catalogVersion: settingsRow.catalog_version,
    initialCoins: settingsRow.initial_coins,
    coinDropChance: settingsRow.coin_drop_chance,
    coinMin: settingsRow.coin_min,
    coinMax: settingsRow.coin_max,
    sellRate: settingsRow.sell_rate,
    items,
  } : { items };
  return normalizeShopConfig(raw);
}

function mapWalletRow(row, config) {
  return normalizeWallet(row ? { coins: row.coins } : defaultWallet(), config);
}

function mapInventoryRows(rows) {
  return normalizeInventory((rows || []).map(row => ({ itemId: row.item_id, qty: row.qty })));
}

function mapPetStateRow(row) {
  if (!row) return defaultPet();
  return normalizePet({
    name: row.name,
    satiety: row.satiety,
    updatedAt: parseDbTime(row.satiety_updated_at),
    appearance: row.appearance || {},
  });
}

function mapWorkStateRows(workRow, historyRows) {
  const current = workRow && workRow.task_id ? normalizeWorkCurrent({
    id: workRow.task_id,
    jobId: workRow.job_id,
    durationId: workRow.duration_id,
    durationMs: workRow.duration_ms,
    startedAt: parseDbTime(workRow.started_at),
    endsAt: parseDbTime(workRow.ends_at),
    startSatiety: workRow.start_satiety,
    reward: workRow.reward,
  }) : null;
  const history = normalizeWorkHistory((historyRows || []).map(row => ({
    id: row.id,
    jobId: row.job_id,
    jobName: row.job_name,
    emoji: row.emoji,
    durationLabel: row.duration_label,
    reward: row.reward,
    status: row.status,
    completedAt: parseDbTime(row.completed_at),
  })));
  return { current, history };
}

function mapSpinHistoryRows(rows) {
  return normalizeSpinHistory((rows || []).map(row => ({
    id: row.id,
    name: row.prize_name,
    createdAt: parseDbTime(row.created_at),
  })));
}

function mapFeedHistoryRows(rows) {
  return normalizeFeedHistory((rows || []).map(row => ({
    id: row.id,
    foodName: row.food_name,
    emoji: row.emoji,
    satiety: row.satiety,
    color: row.color,
    sourceName: row.source_name,
    foodChance: row.food_chance,
    createdAt: parseDbTime(row.created_at),
  })));
}

function mapCoinLedgerRows(rows) {
  return normalizeCoinHistory((rows || []).map(row => ({
    id: row.id,
    type: row.type,
    title: row.title,
    note: row.note,
    amount: row.amount,
    balance: row.balance,
    createdAt: parseDbTime(row.created_at),
  })));
}

function mapStatsRow(row) {
  return normalizeStats(row ? { total_spins: row.total_spins, win_count: row.win_count } : {});
}

function serializeGameSettingsRow(payload) {
  return { id: DB_SINGLETON_ID, title: String(payload.title || DEFAULT_TITLE).trim().slice(0, 30) || DEFAULT_TITLE };
}

function serializeStatsRow(payload) {
  const value = normalizeStats(payload.stats);
  return { id: DB_SINGLETON_ID, total_spins: value.total, win_count: value.wins };
}

function serializePrizeRows(payload) {
  return normalizePrizes(payload.prizes).map((item, index) => ({
    id: normalizeDataId(item.id, `prize_${index + 1}`),
    sort_order: index,
    name: item.name,
    color: item.color,
    weight: item.weight,
  }));
}

function serializeFoodRuleRows(payload) {
  return normalizeFoodRules(payload.foodRules).map((item, index) => ({
    id: normalizeDataId(item.id, `food_rule_${index + 1}`),
    sort_order: index,
    max_probability: item.maxProbability,
    name: item.name,
    emoji: item.emoji,
    satiety: item.satiety,
    color: item.color,
  }));
}

function serializeShopSettingsRow(payload) {
  const config = normalizeShopConfig(payload.shopConfig);
  return {
    id: DB_SINGLETON_ID,
    catalog_version: config.catalogVersion,
    initial_coins: config.initialCoins,
    coin_drop_chance: config.coinDropChance,
    coin_min: config.coinMin,
    coin_max: config.coinMax,
    sell_rate: config.sellRate,
  };
}

function serializeShopItemRows(payload) {
  return normalizeShopConfig(payload.shopConfig).items.map((item, index) => ({
    id: item.id,
    sort_order: index,
    type: item.type,
    name: item.name,
    emoji: item.emoji,
    price: item.price,
    enabled: item.enabled,
    description: item.description,
    effect: item.effect || {},
  }));
}

function serializeWalletRow(payload) {
  const value = normalizeWallet(payload.wallet, payload.shopConfig);
  return { id: DB_SINGLETON_ID, coins: value.coins };
}

function serializeInventoryRows(payload) {
  return normalizeInventory(payload.inventory).map(item => ({ item_id: item.itemId, qty: item.qty }));
}

function serializePetStateRow(payload) {
  const value = normalizePet(payload.pet);
  return {
    id: DB_SINGLETON_ID,
    name: value.name,
    satiety: value.satiety,
    satiety_updated_at: toDbTimestamp(value.updatedAt),
    appearance: normalizePetAppearance(value.appearance),
  };
}

function serializeWorkStateRow(payload) {
  const current = normalizeWorkState(payload.workState).current;
  if (!current) {
    return {
      id: DB_SINGLETON_ID,
      task_id: null,
      job_id: null,
      duration_id: null,
      duration_ms: null,
      started_at: null,
      ends_at: null,
      start_satiety: null,
      reward: null,
    };
  }
  return {
    id: DB_SINGLETON_ID,
    task_id: current.id,
    job_id: current.jobId,
    duration_id: current.durationId,
    duration_ms: current.durationMs,
    started_at: toDbTimestamp(current.startedAt),
    ends_at: toDbTimestamp(current.endsAt),
    start_satiety: current.startSatiety,
    reward: current.reward,
  };
}

function serializeSpinHistoryRows(payload) {
  return normalizeSpinHistory(payload.history).map((entry, index) => ({
    id: normalizeDataId(entry.id, `spin_${Math.round(parseDbTime(entry.createdAt))}_${index}`),
    prize_name: entry.name,
    created_at: toDbTimestamp(entry.createdAt ?? entry.time),
  }));
}

function serializeFeedHistoryRows(payload) {
  return normalizeFeedHistory(payload.feedHistory).map((entry, index) => ({
    id: normalizeDataId(entry.id, `feed_${Math.round(parseDbTime(entry.createdAt))}_${index}`),
    food_name: entry.foodName,
    emoji: entry.emoji,
    satiety: entry.satiety,
    color: entry.color,
    source_name: entry.sourceName,
    food_chance: entry.foodChance,
    created_at: toDbTimestamp(entry.createdAt ?? entry.time),
  }));
}

function serializeCoinLedgerRows(payload) {
  return normalizeCoinHistory(payload.coinHistory).map((entry, index) => ({
    id: normalizeDataId(entry.id, `coin_${Math.round(parseDbTime(entry.createdAt))}_${index}`),
    type: entry.type,
    title: entry.title,
    note: entry.note,
    amount: entry.amount,
    balance: entry.balance,
    created_at: toDbTimestamp(entry.createdAt),
  }));
}

function serializeWorkHistoryRows(payload) {
  return normalizeWorkState(payload.workState).history.map((entry, index) => ({
    id: normalizeDataId(entry.id, `work_${Math.round(parseDbTime(entry.completedAt))}_${index}`),
    job_id: entry.jobId,
    job_name: entry.jobName,
    emoji: entry.emoji,
    duration_label: entry.durationLabel,
    reward: entry.reward,
    status: entry.status,
    completed_at: toDbTimestamp(entry.completedAt),
  }));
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

const WORK_DURATIONS = [
  { id: '30m', label: '30分钟', durationMs: 30 * 60 * 1000, rewardMin: 20, rewardMax: 45 },
  { id: '4h', label: '4小时', durationMs: 4 * 60 * 60 * 1000, rewardMin: 130, rewardMax: 230 },
  { id: '8h', label: '8小时', durationMs: 8 * 60 * 60 * 1000, rewardMin: 280, rewardMax: 480, satietyWarn: 75 },
];

const WORK_JOBS = [
  { id: 'lucky_welcome', name: '招财迎宾', emoji: '🧧', color: '#f97316', minMultiplier: .9, maxMultiplier: 1.05, description: '在转盘旁招呼好运，稳定赚点辛苦钱。' },
  { id: 'cloud_delivery', name: '云朵快递', emoji: '☁️', color: '#60a5fa', minMultiplier: 1, maxMultiplier: 1.15, description: '给奖品和食物跑腿送货，收入比较均衡。' },
  { id: 'shop_helper', name: '商城帮工', emoji: '🛒', color: '#34d399', minMultiplier: 1.05, maxMultiplier: 1.2, description: '整理货架、贴标签，和金币经济最搭。' },
  { id: 'stardust_hunt', name: '星尘寻宝', emoji: '🔎', color: '#a78bfa', minMultiplier: .65, maxMultiplier: 1.8, description: '去星空里捡金币，收入波动很大。' },
  { id: 'night_watch', name: '夜巡守护', emoji: '🌙', color: '#818cf8', minMultiplier: 1.1, maxMultiplier: 1.3, description: '守护转盘和小屋，长班收益更好。' },
];

function defaultPetAppearance() {
  return { equipped: { skin: null, head: null, neck: null, accessory: null } };
}

function defaultPet() {
  return { name: '小乖', satiety: 55, updatedAt: Date.now(), appearance: defaultPetAppearance() };
}

function defaultFoodRules() {
  return DEFAULT_FOOD_RULES.map((rule, index) => ({ ...rule, id: `food_rule_${index + 1}` }));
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

function defaultCoinHistory() {
  return [];
}

function defaultWorkState() {
  return { current: null, history: [] };
}

function defaultPayload() {
  return {
    prizes: normalizePrizes(DEFAULT_PRIZES),
    history: [],
    feedHistory: [],
    stats: { total: 0, wins: 0 },
    title: DEFAULT_TITLE,
    pet: defaultPet(),
    foodRules: defaultFoodRules(),
    wallet: defaultWallet(),
    inventory: defaultInventory(),
    coinHistory: defaultCoinHistory(),
    shopConfig: defaultShopConfig(),
    workState: defaultWorkState(),
  };
}

// ==================== 异步加载全部数据（含旧 localStorage / game_data 迁移） ====================
async function loadAllData() {
  const remote = await dbGet();
  if (isValidPayload(remote)) {
    applyRemotePayload(remote);
    if (_lastDbReadSource === 'legacy' && _dbMode === 'relational') {
      await dbSet(buildPayload());
    }
    return;
  }

  const fallback = defaultPayload();
  prizes = normalizePrizes(migrateLocal('lucky_wheel_prizes', fallback.prizes));
  history = normalizeSpinHistory(migrateLocal('lucky_wheel_history', fallback.history));
  feedHistory = fallback.feedHistory;
  stats = normalizeStats(migrateLocal('lucky_wheel_stats', fallback.stats));
  customTitle = migrateLocalString('lucky_wheel_title', DEFAULT_TITLE);
  pet = fallback.pet;
  foodRules = fallback.foodRules;
  wallet = fallback.wallet;
  inventory = fallback.inventory;
  coinHistory = fallback.coinHistory;
  shopConfig = fallback.shopConfig;
  workState = fallback.workState;
  await dbSet(buildPayload());
}

function isValidPayload(value) {
  return Boolean(value && Array.isArray(value.prizes) && value.prizes.length >= 2);
}

function clampDataNumber(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function normalizeWorkJobId(value) {
  const id = String(value || '').trim();
  return WORK_JOBS.some(job => job.id === id) ? id : WORK_JOBS[0].id;
}

function normalizeWorkDurationId(value) {
  const id = String(value || '').trim();
  return WORK_DURATIONS.some(duration => duration.id === id) ? id : WORK_DURATIONS[0].id;
}

function normalizeWorkCurrent(value) {
  if (!value || typeof value !== 'object') return null;
  const jobId = normalizeWorkJobId(value.jobId);
  const durationId = normalizeWorkDurationId(value.durationId);
  const duration = WORK_DURATIONS.find(item => item.id === durationId) || WORK_DURATIONS[0];
  const startedAt = Number(value.startedAt);
  if (!Number.isFinite(startedAt)) return null;
  const durationMs = duration.durationMs;
  const endsAt = Number.isFinite(Number(value.endsAt)) ? Number(value.endsAt) : startedAt + durationMs;
  const id = String(value.id || `work_${Math.round(startedAt)}`).trim().slice(0, 64) || `work_${Math.round(startedAt)}`;
  return {
    id,
    jobId,
    durationId,
    durationMs,
    startedAt,
    endsAt,
    startSatiety: clampDataNumber(value.startSatiety, PET_MIN_SATIETY, PET_MAX_SATIETY),
    reward: Math.round(clampDataNumber(value.reward, 0, 999999)),
  };
}

function normalizeWorkHistory(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.map((entry, index) => {
    const raw = entry && typeof entry === 'object' ? entry : {};
    const status = raw.status === 'recalled' ? 'recalled' : 'completed';
    const safeCompletedAt = parseDbTime(raw.completedAt ?? raw.completed_at ?? raw.finishedAt ?? raw.time, Date.now());
    return {
      id: makeUniqueDataId(raw.id, `work_${Math.round(safeCompletedAt)}_${index}`, seen),
      jobId: normalizeWorkJobId(raw.jobId),
      jobName: String(raw.jobName || '宠物打工').trim().slice(0, 16) || '宠物打工',
      emoji: String(raw.emoji || '💼').trim().slice(0, 4) || '💼',
      durationLabel: String(raw.durationLabel || '未知时长').trim().slice(0, 12) || '未知时长',
      reward: status === 'recalled' ? 0 : Math.round(clampDataNumber(raw.reward, 0, 999999)),
      status,
      completedAt: safeCompletedAt,
    };
  }).slice(0, 20);
}

function normalizeWorkState(value) {
  const raw = value && typeof value === 'object' ? value : {};
  return {
    current: normalizeWorkCurrent(raw.current),
    history: normalizeWorkHistory(raw.history),
  };
}

function normalizeCoinHistory(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.map((entry, index) => {
    const raw = entry && typeof entry === 'object' ? entry : {};
    const amount = Math.round(clampDataNumber(raw.amount, -999999, 999999));
    if (amount === 0) return null;
    const safeCreatedAt = parseDbTime(raw.createdAt ?? raw.created_at ?? raw.time, Date.now());
    const type = amount > 0 ? 'income' : raw.type === 'adjust' ? 'adjust' : 'expense';
    return {
      id: makeUniqueDataId(raw.id, `coin_${Math.round(safeCreatedAt)}_${Math.abs(amount)}_${index}`, seen),
      type,
      title: String(raw.title || (amount > 0 ? '金币收入' : '金币支出')).trim().slice(0, 18) || '金币流水',
      note: String(raw.note || '').trim().slice(0, 42),
      amount,
      balance: Math.round(clampDataNumber(raw.balance, 0, 999999)),
      createdAt: safeCreatedAt,
    };
  }).filter(Boolean).slice(0, 50);
}

function migrateLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (Array.isArray(fallback)) return Array.isArray(parsed) ? parsed : fallback;
    if (fallback && typeof fallback === 'object') return parsed && typeof parsed === 'object' ? parsed : fallback;
    return parsed ?? fallback;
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
const _dirtySections = new Set();

function buildPayload() {
  return {
    prizes: normalizePrizes(prizes),
    history: normalizeSpinHistory(history),
    feedHistory: normalizeFeedHistory(feedHistory),
    stats: normalizeStats(stats),
    title: customTitle,
    pet: normalizePet(pet),
    foodRules: normalizeFoodRules(foodRules),
    wallet: normalizeWallet(wallet, shopConfig),
    inventory: normalizeInventory(inventory),
    coinHistory: normalizeCoinHistory(coinHistory),
    shopConfig: normalizeShopConfig(shopConfig),
    workState: normalizeWorkState(workState),
  };
}

function applyRemotePayload(remote) {
  prizes = normalizePrizes(remote.prizes);
  history = normalizeSpinHistory(remote.history);
  feedHistory = normalizeFeedHistory(remote.feedHistory);
  stats = normalizeStats(remote.stats);
  customTitle = remote.title || DEFAULT_TITLE;
  pet = normalizePet(remote.pet);
  foodRules = normalizeFoodRules(remote.foodRules);
  shopConfig = normalizeShopConfig(remote.shopConfig);
  wallet = normalizeWallet(remote.wallet, shopConfig);
  inventory = normalizeInventory(remote.inventory);
  coinHistory = normalizeCoinHistory(remote.coinHistory);
  workState = normalizeWorkState(remote.workState);
}

function markDirty(sections) {
  expandDbSections(sections).forEach(section => _dirtySections.add(section));
}

async function persistNow(sections) {
  if (_saveTimer) clearTimeout(_saveTimer);
  _saveTimer = null;
  if (sections) markDirty(sections);
  const pending = _dirtySections.size ? Array.from(_dirtySections) : ALL_DB_SECTIONS;
  _dirtySections.clear();
  await dbSet(buildPayload(), pending);
}

function debouncedSave(sections) {
  markDirty(sections);
  if (_saveTimer) clearTimeout(_saveTimer);
  _saveTimer = setTimeout(async () => {
    const pending = _dirtySections.size ? Array.from(_dirtySections) : ALL_DB_SECTIONS;
    _dirtySections.clear();
    try {
      await dbSet(buildPayload(), pending);
    } catch (err) {
      console.error('保存失败', err);
    }
  }, 300);
}

function savePrizes(p) { prizes = normalizePrizes(p); debouncedSave(DB_SECTIONS.wheelPrizes); }
function saveHistory(h) { history = normalizeSpinHistory(h); debouncedSave(DB_SECTIONS.spinHistory); }
function saveFeedHistory(h) { feedHistory = normalizeFeedHistory(h); debouncedSave(DB_SECTIONS.feedHistory); }
function saveStats(s) { stats = normalizeStats(s); debouncedSave(DB_SECTIONS.gameStats); }
function saveTitle(t) { customTitle = t; debouncedSave(DB_SECTIONS.gameSettings); }
function savePet(p) { pet = normalizePet(p); debouncedSave(DB_SECTIONS.petState); }
function saveFoodRules(rules) { foodRules = normalizeFoodRules(rules); debouncedSave(DB_SECTIONS.foodRules); }
function saveWallet(w) { wallet = normalizeWallet(w, shopConfig); debouncedSave(DB_SECTIONS.playerWallet); }
function saveInventory(items) { inventory = normalizeInventory(items); debouncedSave(DB_SECTIONS.inventoryItems); }
function saveCoinHistory(items) { coinHistory = normalizeCoinHistory(items); debouncedSave(DB_SECTIONS.coinLedger); }
function saveShopConfig(config) { shopConfig = normalizeShopConfig(config); debouncedSave(['shopConfig']); }
function saveWorkState(state) { workState = normalizeWorkState(state); debouncedSave(['workState']); }
