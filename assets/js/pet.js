// ==================== 像素宠物系统 ====================
const PET_STATE_CLASSES = ['pet-state-sick', 'pet-state-starving', 'pet-state-hungry', 'pet-state-normal', 'pet-state-happy', 'pet-state-full'];
const PET_EFFECT_CLASSES = ['pet-riding-bike', 'pet-working', 'pet-work-complete'];
const PET_COLORS = {
  outline: '#5b3428',
  outlineSoft: '#7a4633',
  body: '#f4a261',
  bodyLight: '#ffd29d',
  bodyDark: '#d97845',
  cream: '#fff1cf',
  eye: '#2b1a15',
  cheek: '#ff8fab',
  ear: '#f7a3bd',
  tear: '#60a5fa',
  sleepy: '#78513b',
  weak: '#c7a17f',
  weakLight: '#ead0aa',
};
let petBlinking = false;
let currentPetSpriteKey = '';
let petHintUntil = 0;
let petHintText = '等待投喂';
let petTickTimer = null;
let lastPetPatAt = 0;

function clampNum(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function isHexColor(value) {
  return /^#[0-9a-fA-F]{6}$/.test(value || '');
}

function normalizeDecorSlot(value) {
  return DECOR_SLOTS.includes(value) ? value : 'accessory';
}

function normalizeDecorPattern(value) {
  return DECOR_PATTERNS.includes(value) ? value : 'star';
}

function normalizePetAppearance(value) {
  const raw = value && typeof value === 'object' ? value : {};
  const rawEquipped = raw.equipped && typeof raw.equipped === 'object' ? raw.equipped : {};
  const equipped = {};
  DECOR_SLOTS.forEach(slot => {
    const itemId = typeof rawEquipped[slot] === 'string' ? rawEquipped[slot].trim() : '';
    equipped[slot] = itemId || null;
  });
  return { equipped };
}

function normalizeShopItemType(value) {
  return SHOP_ITEM_TYPES.includes(value) ? value : 'food';
}

function normalizeShopItemId(value, fallback = 'item') {
  const id = String(value || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return id || fallback;
}

function makeShopItemId(type = 'item') {
  return `${normalizeShopItemType(type)}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeDecorPalette(value) {
  const raw = value && typeof value === 'object' ? value : {};
  const allowed = ['outline', 'outlineSoft', 'body', 'bodyLight', 'bodyDark', 'cream', 'eye', 'cheek', 'ear', 'tear', 'sleepy', 'weak', 'weakLight'];
  const palette = {};
  allowed.forEach(key => {
    if (isHexColor(raw[key])) palette[key] = raw[key];
  });
  return palette;
}

function normalizeDecorPixels(value) {
  if (!Array.isArray(value)) return [];
  return value.map(pixel => {
    const x = Math.round(clampNum(pixel?.x, 0, 21));
    const y = Math.round(clampNum(pixel?.y, 0, 21));
    const color = isHexColor(pixel?.color) ? pixel.color : '';
    return color ? { x, y, color } : null;
  }).filter(Boolean).slice(0, 160);
}

function normalizeShopEffect(type, value) {
  const raw = value && typeof value === 'object' ? value : {};
  if (type === 'food') {
    return {
      satiety: Math.round(clampNum(raw.satiety, PET_MIN_SATIETY, PET_MAX_SATIETY)),
      color: isHexColor(raw.color) ? raw.color : '#facc15',
    };
  }
  if (type === 'decor') {
    const appearance = raw.appearance && typeof raw.appearance === 'object' ? raw.appearance : {};
    return {
      slot: normalizeDecorSlot(raw.slot),
      pattern: normalizeDecorPattern(raw.pattern || (raw.slot === 'skin' ? 'palette' : 'star')),
      color: isHexColor(raw.color) ? raw.color : '#60a5fa',
      secondaryColor: isHexColor(raw.secondaryColor) ? raw.secondaryColor : '#ffffff',
      appearance: {
        palette: normalizeDecorPalette(appearance.palette || raw.palette),
        pixels: normalizeDecorPixels(appearance.pixels || raw.pixels),
      },
    };
  }
  return raw;
}

function normalizeShopItem(value, fallbackId = 'item') {
  const raw = value && typeof value === 'object' ? value : {};
  const type = normalizeShopItemType(raw.type);
  const id = normalizeShopItemId(raw.id, fallbackId);
  return {
    id,
    type,
    name: String(raw.name || SHOP_TYPE_LABELS[type] || '商品').trim().slice(0, 16) || '商品',
    emoji: String(raw.emoji || '🎁').trim().slice(0, 4) || '🎁',
    price: Math.round(clampNum(raw.price, 0, 999999)),
    enabled: raw.enabled !== false,
    description: String(raw.description || '').trim().slice(0, 60),
    effect: normalizeShopEffect(type, raw.effect),
  };
}

function normalizeShopItems(items) {
  if (!Array.isArray(items)) return defaultShopItems();
  const seen = new Set();
  return items.map((item, index) => normalizeShopItem(item, `item_${index + 1}`)).filter(item => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function mergeMissingDefaultShopItems(items) {
  const normalized = normalizeShopItems(items);
  const seen = new Set(normalized.map(item => item.id));
  defaultShopItems().forEach(item => {
    if (!seen.has(item.id)) normalized.push(item);
  });
  return normalized;
}

function normalizeShopConfig(value) {
  const raw = value && typeof value === 'object' ? value : {};
  const rawCatalogVersion = Math.round(clampNum(raw.catalogVersion ?? 1, 1, SHOP_CATALOG_VERSION));
  const initialCoins = Math.round(clampNum(raw.initialCoins ?? DEFAULT_SHOP_CONFIG.initialCoins, 0, 999999));
  let coinMin = Math.round(clampNum(raw.coinMin ?? DEFAULT_SHOP_CONFIG.coinMin, 0, 999999));
  let coinMax = Math.round(clampNum(raw.coinMax ?? DEFAULT_SHOP_CONFIG.coinMax, 0, 999999));
  if (coinMax < coinMin) [coinMin, coinMax] = [coinMax, coinMin];
  const rawSellRate = Number(raw.sellRate ?? DEFAULT_SHOP_CONFIG.sellRate);
  const sellRate = clampNum(rawSellRate > 1 ? rawSellRate / 100 : rawSellRate, 0, 1);
  const items = Array.isArray(raw.items)
    ? rawCatalogVersion < SHOP_CATALOG_VERSION ? mergeMissingDefaultShopItems(raw.items) : normalizeShopItems(raw.items)
    : defaultShopItems();
  return {
    catalogVersion: SHOP_CATALOG_VERSION,
    initialCoins,
    coinDropChance: clampNum(raw.coinDropChance ?? DEFAULT_SHOP_CONFIG.coinDropChance, 0, 100),
    coinMin,
    coinMax,
    sellRate,
    items,
  };
}

function normalizeWallet(value, config = shopConfig) {
  const initialCoins = Math.round(clampNum(config?.initialCoins ?? DEFAULT_SHOP_CONFIG.initialCoins, 0, 999999));
  const raw = value && typeof value === 'object' ? value : {};
  return { coins: Math.round(clampNum(raw.coins ?? initialCoins, 0, 999999)) };
}

function normalizeInventory(value) {
  if (!Array.isArray(value)) return [];
  const qtyById = new Map();
  value.forEach(entry => {
    const itemId = normalizeShopItemId(entry?.itemId, '');
    const qty = Math.round(clampNum(entry?.qty, 0, 999999));
    if (!itemId || qty <= 0) return;
    qtyById.set(itemId, (qtyById.get(itemId) || 0) + qty);
  });
  return Array.from(qtyById, ([itemId, qty]) => ({ itemId, qty }));
}

function normalizePet(value) {
  const fallback = defaultPet();
  if (!value || typeof value !== 'object') return fallback;
  const name = String(value.name || fallback.name).trim().slice(0, 12) || fallback.name;
  const satiety = clampNum(value.satiety ?? fallback.satiety, PET_MIN_SATIETY, PET_MAX_SATIETY);
  const updatedAt = Number(value.updatedAt || value.lastFed || Date.now());
  return {
    name,
    satiety,
    updatedAt: Number.isFinite(updatedAt) ? updatedAt : Date.now(),
    appearance: normalizePetAppearance(value.appearance),
  };
}

function normalizeFoodRules(rules) {
  if (!Array.isArray(rules)) return defaultFoodRules();
  const cleaned = rules.map(rawRule => {
    const rule = rawRule || {};
    return {
      maxProbability: clampNum(rule.maxProbability, 0.1, 100),
      name: String(rule.name || '食物').trim().slice(0, 12) || '食物',
      emoji: String(rule.emoji || '🍱').trim().slice(0, 4) || '🍱',
      satiety: Math.round(clampNum(rule.satiety, PET_MIN_SATIETY, PET_MAX_SATIETY)),
      color: isHexColor(rule.color) ? rule.color : '#facc15',
    };
  }).filter(rule => rule.maxProbability > 0);
  if (cleaned.length === 0) return defaultFoodRules();
  return cleaned;
}

function getCurrentPetSatiety(now = Date.now()) {
  pet = normalizePet(pet);
  const elapsed = Math.max(0, now - pet.updatedAt);
  return clampNum(pet.satiety - elapsed / PET_FULL_DECAY_MS * PET_MAX_SATIETY, PET_MIN_SATIETY, PET_MAX_SATIETY);
}

function snapshotPet(now = Date.now()) {
  pet = { ...normalizePet(pet), satiety: getCurrentPetSatiety(now), updatedAt: now };
  return pet;
}

function getPetMood(satiety) {
  if (satiety <= 0) return { key: 'sick', label: '生病了', text: '饱腹值已经见底，身体很虚弱，需要尽快恢复到 0 以上。', idle: '它生病了...' };
  if (satiety <= 15) return { key: 'starving', label: '饿晕了', text: '已经快没力气了，下一次抽奖记得喂它。', idle: '它虚弱地趴着...' };
  if (satiety <= 35) return { key: 'hungry', label: '好饿', text: '肚子咕咕叫，尾巴也没什么精神。', idle: '它期待下一口食物' };
  if (satiety <= 60) return { key: 'normal', label: '还行', text: '状态稳定，偶尔眨眼和摇尾巴。', idle: '点击可以摸摸它' };
  if (satiety <= 85) return { key: 'happy', label: '开心', text: '吃得不错，正在活泼地晃尾巴。', idle: '它看起来很开心' };
  return { key: 'full', label: '饱饱的', text: '已经吃饱，舒服地打起了盹。', idle: '它正在打盹' };
}

function getSatietyBarColor(satiety) {
  if (satiety <= 0) return { color: '#8b5cf6', glow: 'rgba(139,92,246,.28)' };
  if (satiety <= 15) return { color: '#ef4444', glow: 'rgba(239,68,68,.28)' };
  if (satiety <= 35) return { color: '#f97316', glow: 'rgba(249,115,22,.26)' };
  if (satiety <= 60) return { color: '#facc15', glow: 'rgba(250,204,21,.24)' };
  if (satiety <= 85) return { color: '#84cc16', glow: 'rgba(132,204,22,.24)' };
  return { color: '#22c55e', glow: 'rgba(34,197,94,.24)' };
}

function formatPetTimeLeft(satiety) {
  if (satiety <= PET_MIN_SATIETY) return '生病中 · 已到最低 -100';
  if (satiety <= 0) return `生病中 · 亏空 ${Math.abs(Math.round(satiety))}`;
  const ms = satiety / PET_MAX_SATIETY * PET_FULL_DECAY_MS;
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.max(0, Math.floor((ms % 3600000) / 60000));
  if (hours > 0) return `还剩 ${hours}小时${minutes}分`;
  return `还剩 ${Math.max(1, minutes)}分钟`;
}

function getRandomFood() {
  const rules = normalizeFoodRules(foodRules);
  const totalChance = rules.reduce((sum, rule) => sum + (rule.maxProbability || 0), 0) || 1;
  let randomChance = Math.random() * totalChance;
  for (const rule of rules) {
    randomChance -= rule.maxProbability || 0;
    if (randomChance <= 0) {
      return { ...rule, foodChance: rule.maxProbability };
    }
  }
  const fallback = rules[rules.length - 1];
  return { ...fallback, foodChance: fallback.maxProbability };
}

function formatSatietyChange(value) {
  const n = Math.round(Number(value || 0));
  return n > 0 ? `+${n}` : String(n);
}

function renderPet() {
  const satiety = getCurrentPetSatiety();
  const mood = getPetMood(satiety);
  const satietyRounded = Math.round(satiety);
  const ridingBike = hasEquippedDecorPattern('bike');
  const activeWork = typeof getActivePetWork === 'function' ? getActivePetWork() : null;

  petSection.classList.remove(...PET_STATE_CLASSES);
  petSection.classList.remove(...PET_EFFECT_CLASSES);
  petSection.classList.add(`pet-state-${mood.key}`);
  if (ridingBike && !activeWork) petSection.classList.add('pet-riding-bike');
  if (activeWork) {
    petSection.classList.add(activeWork.complete ? 'pet-work-complete' : 'pet-working');
    petSection.dataset.workJob = activeWork.job.id;
  } else {
    petSection.removeAttribute('data-work-job');
  }
  petNameDisplay.textContent = pet.name;
  petMoodBadge.textContent = mood.label;
  petSatietyValue.textContent = `${satietyRounded}%`;
  const barColor = getSatietyBarColor(satiety);
  petSatietyFill.style.width = `${Math.max(0, satiety)}%`;
  petSatietyFill.style.setProperty('--pet-bar-color', barColor.color);
  petSatietyFill.style.setProperty('--pet-bar-glow', barColor.glow);
  petSatietyFill.style.filter = '';
  petTimeLeft.textContent = formatPetTimeLeft(satiety);
  const workHint = typeof getPetWorkHint === 'function' ? getPetWorkHint() : '';
  petFoodHint.textContent = Date.now() < petHintUntil ? petHintText : workHint || (ridingBike ? '它正在骑粉色小车' : mood.idle);
  petStatusText.textContent = workHint ? `${mood.text} ${workHint}` : mood.text;
  renderPetSprite(activeWork ? activeWork.complete ? 'work-complete' : 'working' : mood.key);
  renderPetAdminStatus();
}

function renderPetAdminStatus() {
  if (!petAdminStat) return;
  let satiety = Math.round(getCurrentPetSatiety());
  if (adminPanel.classList.contains('open') && petSatietyInput.value !== '') {
    satiety = Math.round(clampNum(parseFloat(petSatietyInput.value), PET_MIN_SATIETY, PET_MAX_SATIETY));
  }
  petAdminStat.textContent = `饱腹 ${satiety}%`;
}

function createPixelCanvas() {
  return Array.from({ length: 22 }, () => Array(22).fill(''));
}

function setPixel(grid, x, y, color) {
  if (x < 0 || x >= 22 || y < 0 || y >= 22) return;
  grid[y][x] = color;
}

function fillRectPx(grid, x, y, w, h, color) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPixel(grid, xx, yy, color);
  }
}

function fillEllipsePx(grid, cx0, cy0, rx, ry, color) {
  for (let y = Math.floor(cy0 - ry); y <= Math.ceil(cy0 + ry); y++) {
    for (let x = Math.floor(cx0 - rx); x <= Math.ceil(cx0 + rx); x++) {
      const nx = (x - cx0) / rx;
      const ny = (y - cy0) / ry;
      if (nx * nx + ny * ny <= 1) setPixel(grid, x, y, color);
    }
  }
}

function pointInTriangle(px, py, ax, ay, bx, by, cx0, cy0) {
  const area = Math.abs((bx - ax) * (cy0 - ay) - (cx0 - ax) * (by - ay));
  const a1 = Math.abs((ax - px) * (by - py) - (bx - px) * (ay - py));
  const a2 = Math.abs((bx - px) * (cy0 - py) - (cx0 - px) * (by - py));
  const a3 = Math.abs((cx0 - px) * (ay - py) - (ax - px) * (cy0 - py));
  return Math.abs(area - (a1 + a2 + a3)) < 0.01;
}

function fillTrianglePx(grid, ax, ay, bx, by, cx0, cy0, color) {
  const minX = Math.floor(Math.min(ax, bx, cx0));
  const maxX = Math.ceil(Math.max(ax, bx, cx0));
  const minY = Math.floor(Math.min(ay, by, cy0));
  const maxY = Math.ceil(Math.max(ay, by, cy0));
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (pointInTriangle(x + .5, y + .5, ax, ay, bx, by, cx0, cy0)) setPixel(grid, x, y, color);
    }
  }
}

function getEquippedDecorItems() {
  const equipped = normalizePet(pet).appearance.equipped;
  return DECOR_SLOTS.map(slot => getShopItemById(equipped[slot])).filter(item => item && item.type === 'decor');
}

function hasEquippedDecorPattern(pattern) {
  return getEquippedDecorItems().some(item => item.effect?.pattern === pattern);
}

function applyPetAppearancePalette(colors) {
  getEquippedDecorItems().forEach(item => {
    const effect = item.effect || {};
    const palette = effect.appearance?.palette || {};
    Object.entries(palette).forEach(([key, color]) => {
      if (isHexColor(color)) colors[key] = color;
    });
    if (normalizeDecorSlot(effect.slot) === 'skin' && effect.pattern === 'palette') {
      if (isHexColor(effect.color)) colors.body = effect.color;
      if (isHexColor(effect.secondaryColor)) colors.bodyLight = effect.secondaryColor;
    }
  });
}

function applyDecorPixels(grid, item, state) {
  const effect = item.effect || {};
  const color = isHexColor(effect.color) ? effect.color : '#60a5fa';
  const secondary = isHexColor(effect.secondaryColor) ? effect.secondaryColor : '#ffffff';
  const explicitPixels = effect.appearance?.pixels || [];
  explicitPixels.forEach(pixel => setPixel(grid, pixel.x, pixel.y, pixel.color));
  if (explicitPixels.length > 0 || effect.pattern === 'palette') return;

  if (effect.pattern === 'bow') {
    const y = state === 'full' ? 8 : 3;
    fillRectPx(grid, 6, y, 2, 2, color);
    fillRectPx(grid, 8, y + 1, 1, 1, secondary);
    fillRectPx(grid, 9, y, 2, 2, color);
    fillRectPx(grid, 8, y, 2, 2, '#7c2d12');
    setPixel(grid, 8, y, secondary);
    setPixel(grid, 9, y + 1, secondary);
    return;
  }

  if (effect.pattern === 'scarf') {
    const y = state === 'full' ? 15 : 13;
    fillRectPx(grid, 7, y, 9, 1, '#1e3a8a');
    fillRectPx(grid, 8, y, 8, 1, color);
    fillRectPx(grid, 14, y + 1, 2, 4, color);
    setPixel(grid, 15, y + 2, secondary);
    return;
  }

  if (effect.pattern === 'bike') {
    const dark = '#4a2f45';
    const tire = '#2f2630';
    const wheel = '#fff5fb';
    const drawWheel = (cx0, cy0) => {
      [[0,-2],[-1,-1],[0,-1],[1,-1],[-2,0],[-1,0],[1,0],[2,0],[-1,1],[0,1],[1,1],[0,2]].forEach(([dx, dy]) => setPixel(grid, cx0 + dx, cy0 + dy, tire));
      [[0,-1],[-1,0],[0,0],[1,0],[0,1]].forEach(([dx, dy]) => setPixel(grid, cx0 + dx, cy0 + dy, wheel));
      setPixel(grid, cx0, cy0, secondary);
    };
    drawWheel(4, 18);
    drawWheel(17, 18);
    [[6,18],[7,17],[8,16],[9,16],[10,17],[11,18],[12,17],[13,16],[14,16],[15,17],[16,18],[8,18],[9,18],[10,18],[11,18],[12,18],[13,18],[14,18],[15,18]].forEach(([x, y]) => setPixel(grid, x, y, color));
    [[8,15],[9,15],[10,15],[10,16],[13,15],[14,14],[15,14],[16,14],[16,15]].forEach(([x, y]) => setPixel(grid, x, y, dark));
    [[9,17],[11,17],[13,17],[15,17],[10,19],[12,19]].forEach(([x, y]) => setPixel(grid, x, y, secondary));
    [[7,14],[8,14],[9,14],[10,14],[11,14],[12,14]].forEach(([x, y]) => setPixel(grid, x, y, '#ffd1e8'));
    [[7,15],[12,15],[9,13],[13,13],[15,13],[17,13]].forEach(([x, y]) => setPixel(grid, x, y, color));
    return;
  }

  if (effect.pattern === 'star') {
    const x = normalizeDecorSlot(effect.slot) === 'head' ? 15 : 18;
    const y = normalizeDecorSlot(effect.slot) === 'neck' ? 13 : 6;
    setPixel(grid, x, y - 1, secondary);
    setPixel(grid, x - 1, y, secondary);
    setPixel(grid, x, y, color);
    setPixel(grid, x + 1, y, secondary);
    setPixel(grid, x, y + 1, secondary);
  }
}

function applyDecorLayers(grid, state) {
  getEquippedDecorItems().forEach(item => applyDecorPixels(grid, item, state));
}

function drawTail(grid, state, colors) {
  const tail = state === 'full'
    ? [[4,15],[3,15],[3,14],[4,13],[5,13],[6,14]]
    : state === 'starving' || state === 'sick'
      ? [[4,16],[3,16],[3,17],[4,17]]
      : state === 'happy'
        ? [[4,15],[3,14],[3,13],[4,12],[5,12],[5,13],[4,14]]
        : [[4,16],[3,15],[3,14],[4,13],[5,13]];
  for (const [x, y] of tail) fillRectPx(grid, x, y, 2, 2, colors.outline);
  for (const [x, y] of tail) setPixel(grid, x, y, colors.bodyDark);
}

function drawFace(grid, state, colors) {
  const blink = petBlinking && state !== 'starving' && state !== 'full';
  if (state === 'sick') {
    setPixel(grid, 8, 8, colors.eye); setPixel(grid, 9, 9, colors.eye); setPixel(grid, 9, 8, colors.eye); setPixel(grid, 8, 9, colors.eye);
    setPixel(grid, 14, 8, colors.eye); setPixel(grid, 15, 9, colors.eye); setPixel(grid, 15, 8, colors.eye); setPixel(grid, 14, 9, colors.eye);
    setPixel(grid, 7, 11, colors.tear);
    setPixel(grid, 16, 10, colors.tear);
    fillRectPx(grid, 10, 12, 3, 1, colors.eye);
    setPixel(grid, 9, 13, colors.eye);
    setPixel(grid, 13, 13, colors.eye);
    return;
  }
  if (state === 'starving') {
    setPixel(grid, 8, 8, colors.eye); setPixel(grid, 9, 9, colors.eye); setPixel(grid, 9, 8, colors.eye); setPixel(grid, 8, 9, colors.eye);
    setPixel(grid, 14, 8, colors.eye); setPixel(grid, 15, 9, colors.eye); setPixel(grid, 15, 8, colors.eye); setPixel(grid, 14, 9, colors.eye);
    setPixel(grid, 8, 11, colors.tear);
    fillRectPx(grid, 10, 12, 3, 1, colors.eye);
    return;
  }
  if (state === 'full') {
    fillRectPx(grid, 8, 9, 3, 1, colors.sleepy);
    fillRectPx(grid, 13, 9, 3, 1, colors.sleepy);
    setPixel(grid, 11, 11, colors.cheek);
    fillRectPx(grid, 10, 12, 3, 1, colors.sleepy);
    return;
  }
  if (state === 'working') {
    fillRectPx(grid, 8, 8, 2, 2, colors.eye);
    fillRectPx(grid, 14, 8, 2, 2, colors.eye);
    setPixel(grid, 8, 8, '#ffffff');
    setPixel(grid, 14, 8, '#ffffff');
    fillRectPx(grid, 10, 12, 3, 1, colors.eye);
    setPixel(grid, 16, 6, '#60a5fa');
    setPixel(grid, 16, 7, '#60a5fa');
    return;
  }
  if (state === 'work-complete') {
    setPixel(grid, 8, 9, colors.eye); setPixel(grid, 9, 10, colors.eye); setPixel(grid, 10, 9, colors.eye);
    setPixel(grid, 13, 9, colors.eye); setPixel(grid, 14, 10, colors.eye); setPixel(grid, 15, 9, colors.eye);
    setPixel(grid, 7, 11, colors.cheek); setPixel(grid, 15, 11, colors.cheek);
    setPixel(grid, 10, 12, colors.eye); setPixel(grid, 11, 13, colors.eye); setPixel(grid, 12, 13, colors.eye); setPixel(grid, 13, 12, colors.eye);
    return;
  }
  if (blink) {
    fillRectPx(grid, 8, 9, 3, 1, colors.eye);
    fillRectPx(grid, 13, 9, 3, 1, colors.eye);
  } else if (state === 'happy') {
    setPixel(grid, 8, 9, colors.eye); setPixel(grid, 9, 10, colors.eye); setPixel(grid, 10, 9, colors.eye);
    setPixel(grid, 13, 9, colors.eye); setPixel(grid, 14, 10, colors.eye); setPixel(grid, 15, 9, colors.eye);
  } else if (state === 'hungry') {
    setPixel(grid, 8, 9, colors.eye); setPixel(grid, 9, 10, colors.eye);
    setPixel(grid, 14, 9, colors.eye); setPixel(grid, 15, 10, colors.eye);
    setPixel(grid, 7, 11, colors.tear);
  } else {
    fillRectPx(grid, 8, 8, 2, 2, colors.eye);
    fillRectPx(grid, 14, 8, 2, 2, colors.eye);
    setPixel(grid, 8, 8, '#ffffff');
    setPixel(grid, 14, 8, '#ffffff');
  }
  setPixel(grid, 11, 10, colors.cheek);
  setPixel(grid, 10, 12, colors.eye); setPixel(grid, 11, 13, colors.eye); setPixel(grid, 12, 12, colors.eye);
  setPixel(grid, 7, 11, colors.cheek); setPixel(grid, 15, 11, colors.cheek);
}

function drawWorkOutfit(grid, state, colors) {
  const helmet = state === 'work-complete' ? '#facc15' : '#f59e0b';
  const helmetLight = state === 'work-complete' ? '#fef3c7' : '#fde68a';
  fillRectPx(grid, 7, 2, 9, 2, colors.outline);
  fillRectPx(grid, 8, 1, 7, 3, helmet);
  fillRectPx(grid, 10, 1, 3, 1, helmetLight);
  fillRectPx(grid, 6, 5, 11, 1, colors.outlineSoft);
  fillRectPx(grid, 7, 4, 10, 1, helmet);

  fillRectPx(grid, 7, 14, 9, 5, colors.outlineSoft);
  fillRectPx(grid, 8, 14, 7, 5, '#2563eb');
  fillRectPx(grid, 10, 14, 3, 5, '#3b82f6');
  fillRectPx(grid, 8, 15, 1, 3, '#fef3c7');
  fillRectPx(grid, 14, 15, 1, 3, '#fef3c7');
  setPixel(grid, 11, 16, '#facc15');

  fillRectPx(grid, 16, 15, 5, 4, '#7c2d12');
  fillRectPx(grid, 17, 16, 4, 3, '#b45309');
  fillRectPx(grid, 17, 14, 3, 1, '#7c2d12');
  setPixel(grid, 18, 17, '#facc15');

  if (state === 'work-complete') {
    fillEllipsePx(grid, 18, 5, 3, 3, colors.outlineSoft);
    fillEllipsePx(grid, 18, 5, 2, 2, '#facc15');
    setPixel(grid, 18, 4, '#fef3c7');
    fillRectPx(grid, 3, 13, 3, 4, '#facc15');
    fillRectPx(grid, 4, 14, 2, 3, '#fef3c7');
  } else {
    fillRectPx(grid, 3, 14, 4, 1, '#94a3b8');
    fillRectPx(grid, 4, 15, 2, 4, '#64748b');
    setPixel(grid, 2, 13, '#facc15');
    setPixel(grid, 5, 12, '#facc15');
  }
}

function buildPetPixels(state) {
  const grid = createPixelCanvas();
  const colors = { ...PET_COLORS };
  const isWorkState = state === 'working' || state === 'work-complete';
  if (!isWorkState) applyPetAppearancePalette(colors);
  if (state === 'sick') {
    colors.body = '#9ca3af';
    colors.bodyLight = '#d1d5db';
    colors.bodyDark = '#6b7280';
    colors.ear = '#a7f3d0';
    colors.cheek = '#86efac';
  } else if (state === 'starving') {
    colors.body = PET_COLORS.weak;
    colors.bodyLight = PET_COLORS.weakLight;
    colors.bodyDark = '#a8795f';
  }

  if (state === 'full') {
    drawTail(grid, state, colors);
    fillEllipsePx(grid, 12, 15, 8, 4, colors.outline);
    fillEllipsePx(grid, 12, 15, 7, 3, colors.body);
    fillEllipsePx(grid, 9, 13, 5, 5, colors.outline);
    fillEllipsePx(grid, 9, 13, 4, 4, colors.body);
    fillTrianglePx(grid, 5, 10, 6, 7, 8, 10, colors.outline);
    fillTrianglePx(grid, 6, 10, 7, 8, 8, 10, colors.ear);
    fillEllipsePx(grid, 14, 16, 4, 2, colors.cream);
    fillRectPx(grid, 12, 18, 6, 1, colors.outlineSoft);
    drawFace(grid, state, colors);
    applyDecorLayers(grid, state);
    return grid;
  }

  drawTail(grid, state, colors);
  fillEllipsePx(grid, 11, 15, 6, 5, colors.outline);
  fillEllipsePx(grid, 11, 15, 5, 4, colors.body);
  fillEllipsePx(grid, 11, 16, 3, 2, colors.cream);
  fillRectPx(grid, 7, 19, 2, 2, colors.outline);
  fillRectPx(grid, 13, 19, 2, 2, colors.outline);
  setPixel(grid, 8, 19, colors.bodyLight);
  setPixel(grid, 14, 19, colors.bodyLight);

  const earLift = state === 'hungry' || state === 'starving' || state === 'sick' ? 1 : 0;
  fillTrianglePx(grid, 5, 6 + earLift, 7, 1 + earLift, 10, 7 + earLift, colors.outline);
  fillTrianglePx(grid, 12, 7 + earLift, 15, 1 + earLift, 17, 6 + earLift, colors.outline);
  fillTrianglePx(grid, 6, 6 + earLift, 7, 3 + earLift, 9, 7 + earLift, colors.ear);
  fillTrianglePx(grid, 13, 7 + earLift, 15, 3 + earLift, 16, 6 + earLift, colors.ear);
  fillEllipsePx(grid, 11, 8, 7, 5, colors.outline);
  fillEllipsePx(grid, 11, 8, 6, 4, colors.body);
  fillEllipsePx(grid, 11, 11, 3, 2, colors.cream);
  fillRectPx(grid, 6, 7, 2, 1, colors.bodyDark);
  fillRectPx(grid, 15, 7, 2, 1, colors.bodyDark);
  setPixel(grid, 11, 5, colors.bodyLight);
  setPixel(grid, 12, 5, colors.bodyLight);
  setPixel(grid, 11, 14, colors.bodyDark);
  setPixel(grid, 12, 15, colors.bodyDark);
  if (state === 'happy') {
    setPixel(grid, 18, 5, '#ff5d8f'); setPixel(grid, 19, 5, '#ff5d8f');
    setPixel(grid, 18, 6, '#ff5d8f'); setPixel(grid, 19, 6, '#ff5d8f');
    setPixel(grid, 18, 7, '#ff5d8f'); setPixel(grid, 17, 6, '#ff5d8f');
  } else if (state === 'sick') {
    fillRectPx(grid, 18, 4, 3, 1, '#22c55e');
    fillRectPx(grid, 19, 3, 1, 3, '#22c55e');
    setPixel(grid, 17, 6, '#86efac');
  }
  drawFace(grid, state, colors);
  if (isWorkState) drawWorkOutfit(grid, state, colors);
  else applyDecorLayers(grid, state);
  return grid;
}

function renderPetSprite(state) {
  const isWorkState = state === 'working' || state === 'work-complete';
  const appearanceKey = isWorkState ? 'work-only' : JSON.stringify(getEquippedDecorItems().map(item => ({ id: item.id, effect: item.effect })));
  const key = `${state}-${petBlinking ? 'blink' : 'open'}-${appearanceKey}`;
  if (currentPetSpriteKey === key) return;
  currentPetSpriteKey = key;
  const grid = buildPetPixels(state);
  const cells = [];
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      const color = grid[y][x];
      if (!color) continue;
      cells.push(`<span class="pet-pixel" style="grid-column:${x + 1};grid-row:${y + 1};--pixel-color:${color}"></span>`);
    }
  }
  petPixelGrid.innerHTML = cells.join('');
}

function showPetBubble(text) {
  petBubble.textContent = text;
  petBubble.classList.remove('show');
  void petBubble.offsetWidth;
  petBubble.classList.add('show');
}

function showFeedAnimation(food) {
  const wheelRect = canvas.getBoundingClientRect();
  const petRect = petStage.getBoundingClientRect();
  const startX = wheelRect.left + wheelRect.width / 2 - 21;
  const startY = wheelRect.top + wheelRect.height / 2 - 21;
  const endX = petRect.left + petRect.width / 2 - 21;
  const endY = petRect.top + petRect.height / 2 - 42;
  const el = document.createElement('div');
  el.className = 'feeding-fx';
  el.textContent = food.emoji;
  el.dataset.name = `${formatSatietyChange(food.satiety)} ${food.name}`;
  el.style.setProperty('--food-color', food.color);
  document.body.appendChild(el);
  const anim = el.animate([
    { transform: `translate(${startX}px, ${startY}px) scale(.62) rotate(-16deg)`, opacity: 0 },
    { transform: `translate(${startX + 16}px, ${startY - 38}px) scale(1.05) rotate(8deg)`, opacity: 1, offset: .18 },
    { transform: `translate(${(startX + endX) / 2}px, ${Math.min(startY, endY) - 95}px) scale(1.2) rotate(-10deg)`, opacity: 1, offset: .56 },
    { transform: `translate(${endX}px, ${endY}px) scale(.42) rotate(22deg)`, opacity: 0 },
  ], { duration: 1100, easing: 'cubic-bezier(.2,.9,.2,1)', fill: 'forwards' });
  anim.onfinish = () => el.remove();
}

function feedPetWithPrize(prize) {
  const food = { ...getRandomFood(), sourceName: prize.name, sourceColor: prize.color };
  petHintText = `${food.emoji} ${food.name} 正在飞来...`;
  petHintUntil = Date.now() + 5200;
  renderPet();
  showFeedAnimation(food);
  clearTimeout(petStage._eatTimer);
  petStage._eatTimer = setTimeout(() => applyPetFood(food), 860);
  return food;
}

function applyPetFood(food) {
  const now = Date.now();
  const currentSatiety = getCurrentPetSatiety(now);
  const nextSatiety = clampNum(currentSatiety + food.satiety, PET_MIN_SATIETY, PET_MAX_SATIETY);
  pet = { ...normalizePet(pet), satiety: nextSatiety, updatedAt: now };
  petHintText = `${food.emoji} ${food.name} ${formatSatietyChange(food.satiety)}`;
  petHintUntil = now + 5200;
  savePet(pet);
  addFeedHistory(food);
  renderPet();
  showPetBubble(`吃到 ${food.name} ${formatSatietyChange(food.satiety)}`);
  petSection.classList.remove('pet-fed', 'pet-eating');
  void petSection.offsetWidth;
  petSection.classList.add('pet-fed', 'pet-eating');
  clearTimeout(petSection._eatClassTimer);
  petSection._eatClassTimer = setTimeout(() => {
    petSection.classList.remove('pet-fed', 'pet-eating');
  }, 1350);
}

function startPetTimers() {
  if (petTickTimer) clearInterval(petTickTimer);
  petTickTimer = setInterval(renderPet, 1000);
  schedulePetBlink();
}

function schedulePetBlink() {
  setTimeout(() => {
    if (!isSpinning) {
      petBlinking = true;
      currentPetSpriteKey = '';
      renderPet();
      setTimeout(() => {
        petBlinking = false;
        currentPetSpriteKey = '';
        renderPet();
      }, 150 + Math.random() * 110);
    }
    schedulePetBlink();
  }, 2200 + Math.random() * 2600);
}

function patPet() {
  const now = Date.now();
  if (now - lastPetPatAt < 800) return;
  lastPetPatAt = now;
  const satiety = getCurrentPetSatiety(now);
  const mood = getPetMood(satiety);
  petSection.classList.remove('pet-petted');
  void petSection.offsetWidth;
  petSection.classList.add('pet-petted');
  const words = mood.key === 'starving' ? '饿饿...' : mood.key === 'full' ? '呼噜~' : mood.key === 'happy' ? '喵！开心！' : '喵~';
  showPetBubble(words);
}
