// ==================== 商城与背包 ====================
let currentShopCategory = 'all';
let shopBusy = false;

function formatCoins(value) {
  return Math.round(clampNum(value, 0, 999999)).toLocaleString('zh-CN');
}

function formatCoinAmount(value) {
  const amount = Math.round(Number(value || 0));
  const sign = amount > 0 ? '+' : '';
  return `${sign}${formatCoins(Math.abs(amount))}`;
}

function formatCoinFlowTime(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function getCoinFlowVisual(entry) {
  if (entry.title === '管理调整') return { emoji: '⚙️', color: '#94a3b8' };
  if (entry.amount > 0) return { emoji: '🪙', color: '#fbbf24' };
  return { emoji: '💸', color: '#fb923c' };
}

function addCoinHistory(amount, title, note = '') {
  const value = Math.round(clampNum(amount, -999999, 999999));
  if (value === 0) return;
  wallet = normalizeWallet(wallet, shopConfig);
  coinHistory = normalizeCoinHistory(coinHistory);
  const now = Date.now();
  coinHistory.unshift({
    id: `coin_${now}_${Math.random().toString(36).slice(2, 7)}`,
    type: value > 0 ? 'income' : 'expense',
    title,
    note,
    amount: value,
    balance: wallet.coins,
    createdAt: now,
  });
  if (coinHistory.length > 50) coinHistory.length = 50;
  saveCoinHistory(coinHistory);
  renderCoinHistory();
}

function renderCoinHistory() {
  if (!coinFlowList || !coinFlowBalance) return;
  wallet = normalizeWallet(wallet, shopConfig);
  coinHistory = normalizeCoinHistory(coinHistory);
  coinFlowBalance.textContent = `金币 ${formatCoins(wallet.coins)}`;
  if (coinHistory.length === 0) {
    coinFlowList.innerHTML = '<span class="coin-flow-empty">暂无金币流水<br>抽奖、购买、出售和打工都会记录在这里</span>';
    return;
  }
  coinFlowList.innerHTML = coinHistory.map(entry => {
    const visual = getCoinFlowVisual(entry);
    const note = entry.note ? `${entry.note} · 余额 ${formatCoins(entry.balance)}` : `余额 ${formatCoins(entry.balance)}`;
    const directionClass = entry.amount > 0 ? 'income' : 'expense';
    return `<div class="coin-flow-item ${directionClass}">
      <span class="coin-flow-icon" style="--coin-color:${visual.color}">${escHtml(visual.emoji)}</span>
      <span class="coin-flow-main">
        <span class="coin-flow-title">${escHtml(entry.title)}</span>
        <span class="coin-flow-note">${escHtml(note)}</span>
      </span>
      <span class="coin-flow-side">
        <span class="coin-flow-amount">${formatCoinAmount(entry.amount)}</span>
        <span class="coin-flow-time">${formatCoinFlowTime(entry.createdAt)}</span>
      </span>
    </div>`;
  }).join('');
}

function renderSharedState() {
  titleEl.textContent = customTitle;
  drawWheel(currentAngle);
  renderHistory();
  renderFeedHistory();
  updateStats();
  renderPet();
  renderShop();
  renderWork();
  renderCoinHistory();
}

async function refreshSharedPayload(render = true) {
  const remote = await dbGet();
  if (!remote || !Array.isArray(remote.prizes) || remote.prizes.length < 2) return false;
  applyRemotePayload(remote);
  if (render) renderSharedState();
  return true;
}

function getShopItemById(itemId) {
  shopConfig = normalizeShopConfig(shopConfig);
  return shopConfig.items.find(item => item.id === itemId) || null;
}

function getInventoryQty(itemId) {
  const entry = normalizeInventory(inventory).find(item => item.itemId === itemId);
  return entry ? entry.qty : 0;
}

function addInventoryItem(itemId, qty = 1) {
  inventory = normalizeInventory(inventory);
  const entry = inventory.find(item => item.itemId === itemId);
  if (entry) entry.qty += qty;
  else inventory.push({ itemId, qty });
  inventory = normalizeInventory(inventory);
}

function removeInventoryItem(itemId, qty = 1) {
  inventory = normalizeInventory(inventory).map(entry => entry.itemId === itemId
    ? { ...entry, qty: entry.qty - qty }
    : entry);
  inventory = normalizeInventory(inventory);
}

function getItemVisualColor(item) {
  if (item.type === 'food') return item.effect?.color || '#facc15';
  if (item.type === 'decor') return item.effect?.color || '#60a5fa';
  return '#a78bfa';
}

const SHOP_PIXEL_ITEM_ICONS = {
  food_dried_fish: {
    palette: { O: '#a85d2c', Y: '#f8d68a', L: '#fff3c4', T: '#f3a64d', E: '#243042' },
    rows: [
      '................',
      '................',
      '................',
      '.........OO.....',
      '.......OOYYOO...',
      '...TT.OYYYYYO...',
      '..TTTOYYYYYYEO..',
      '.TTTTOYYYYYYYEO.',
      '..TTTOYYYYYYOO..',
      '...TT.OYYYYYO...',
      '.......OOYYOO...',
      '.........OO.....',
      '................',
      '.....LLLLLL.....',
      '................',
      '................',
    ],
  },
  food_rice_ball: {
    palette: { O: '#d7cfc0', W: '#fffaf0', G: '#ece3d5', N: '#18483a', L: '#2d6a55' },
    rows: [
      '................',
      '................',
      '.......OO.......',
      '......OWWO......',
      '.....OWWWWO.....',
      '....OWWGWGWO....',
      '...OWWWWWWWO....',
      '..OWWWWWWWWWO...',
      '..OWWWNNWWGWO...',
      '.OWWWNNNNWWWWO..',
      '.OWWNNNNNNWWWO..',
      '.OWWNNNNNNLWWO..',
      '..OWNNNNNNNWWO..',
      '...ONNNNNNNNO...',
      '....OOOOOOOO....',
      '................',
    ],
  },
  food_steak: {
    palette: { O: '#8b1e1e', M: '#fb7a52', R: '#ef4444', D: '#c2410c', H: '#ffd3a3', B: '#ffe1b7' },
    rows: [
      '................',
      '................',
      '.....OOOOOO.....',
      '...OOMMMMMOO....',
      '..OMMMMMMMMO....',
      '.OMMHHMMMMMMO...',
      '.OMMHHMMDDMMO...',
      '.OMMMMMDDDDMMO..',
      '..OMMDDDDDMMO...',
      '...OMMMMMMMO....',
      '....OOOBBBO.....',
      '......OBBBO.....',
      '.......OBO......',
      '................',
      '................',
      '................',
    ],
  },
  decor_cream_fur: {
    palette: { O: '#8f6445', C: '#ffd29d', L: '#fff1cf', E: '#3b2f2f', P: '#f9b6cf', Y: '#fff7cc' },
    rows: [
      '................',
      '...O.......O....',
      '..OCO.....OCO...',
      '..OCCO...OCCO...',
      '.OCCCCOOOCCCCO..',
      '.OCCCCCCCCCCCCO.',
      'OCCCLLLLLLCCCCO.',
      'OCCLLELLLLELCCO.',
      'OCCLLLLPPLLLCCO.',
      '.OCCCLLLLCCCCO..',
      '..OCCCCCCCCO....',
      '...OOCCCCOO.....',
      '.....OOOO.......',
      '............YY..',
      '...........YYYY.',
      '............YY..',
    ],
  },
  decor_strawberry_bow: {
    palette: { O: '#b91c51', P: '#ff5d8f', L: '#ffd1dc', D: '#ff2d6d', Y: '#fff2b8' },
    rows: [
      '................',
      '................',
      '................',
      '..OOO.....OOO...',
      '.OPPPO...OPPPO..',
      'OOPPLLLDDLLLPPOO',
      '.OPPPPLDDDLPPPP.',
      'OPPPPPDDDDPPPPPO',
      '.OPPPPLDDDLPPPP.',
      '..OPPLLDDLLPPO..',
      '...OOO.DD.OOO...',
      '......YYYY......',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  decor_blue_scarf: {
    palette: { O: '#0369a1', B: '#38bdf8', L: '#bae6fd', D: '#0ea5e9', W: '#e0f7ff' },
    rows: [
      '................',
      '................',
      '.....OOOOOO.....',
      '...OOBBBBBBO....',
      '..OBBLLLLBBBO...',
      '..OBLWWWWLBBBO..',
      '...OBBBBBBBBBO..',
      '....OOBBBBOO....',
      '...DDBBBBBBDD...',
      '..DDBLLBBLLBDD..',
      '.DDBLLBDDDBLLBD.',
      '..DDBBD....DDBB.',
      '...DDD.....DDD..',
      '................',
      '................',
      '................',
    ],
  },
  decor_pink_bicycle: {
    palette: { O: '#5b21b6', P: '#ff4f9a', L: '#ffd1e8', D: '#ff7ab6', Y: '#fff1cf' },
    rows: [
      '................',
      '................',
      '................',
      '......PP........',
      '.....P..P...P...',
      '....OO....OO....',
      '.....P....P.....',
      '...OOO....OOO...',
      '..O...O..O...O..',
      '.O..L..PP..L..O.',
      '.O...OPPPO...O..',
      '..O...P..P...O..',
      '...OOO....OOO...',
      '................',
      '................',
      '................',
    ],
  },
  prop_lucky_ticket: {
    palette: { O: '#c2410c', A: '#f97316', T: '#fff0bd', S: '#f59e0b', W: '#fff7cc' },
    rows: [
      '................',
      '................',
      '..OOOOOOOOOOOO..',
      '.OAAAAAAAAAAAAO.',
      'OATTTTTTTTTTTAO',
      'OATTSSSTTTSSSTAO',
      'OATTSSSTTTSSSTAO',
      'OATTTTWSWTTTTTAO',
      'OATTTTTSSSTTTTAO',
      'OATTTTTTTTTTTAO',
      '.OAAAAAAAAAAAAO.',
      '..OOOOOOOOOOOO..',
      '................',
      '................',
      '................',
      '................',
    ],
  },
};

function renderShopPixelRects(rows, palette) {
  const cell = 4;
  const rects = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const key = row[x];
      const color = palette[key];
      if (!color) {
        x += 1;
        continue;
      }
      let end = x + 1;
      while (end < row.length && row[end] === key) end += 1;
      rects.push(`<rect x="${x * cell}" y="${y * cell}" width="${(end - x) * cell}" height="${cell}" fill="${color}"/>`);
      x = end;
    }
  });
  return rects.join('');
}

function makeShopPixelIcon(icon) {
  return `<svg class="shop-item-svg shop-item-pixel-svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" shape-rendering="crispEdges">${renderShopPixelRects(icon.rows, icon.palette)}</svg>`;
}

const SHOP_ITEM_ICON_SVGS = {};
Object.keys(SHOP_PIXEL_ITEM_ICONS).forEach(itemId => {
  SHOP_ITEM_ICON_SVGS[itemId] = makeShopPixelIcon(SHOP_PIXEL_ITEM_ICONS[itemId]);
});

function getShopItemIconHtml(item) {
  const svg = SHOP_ITEM_ICON_SVGS[item.id];
  const iconClass = svg ? 'shop-item-icon-svg' : 'shop-item-icon-emoji';
  const iconContent = svg || `<span class="shop-item-icon-fallback">${escHtml(item.emoji)}</span>`;
  return `<span class="shop-item-icon ${iconClass}" style="--item-color:${getItemVisualColor(item)}">${iconContent}</span>`;
}

function getItemEffectText(item) {
  if (item.type === 'food') return `饱腹 ${formatSatietyChange(item.effect?.satiety || 0)}`;
  if (item.type === 'decor') return `${DECOR_SLOT_LABELS[normalizeDecorSlot(item.effect?.slot)] || '装饰'}外观`;
  return '功能暂未开放';
}

function getItemDescription(item) {
  return item.description || (item.type === 'prop' ? '道具功能预留，暂未开放。' : getItemEffectText(item));
}

function isDecorEquipped(itemId) {
  const equipped = normalizePet(pet).appearance.equipped;
  return Object.values(equipped).includes(itemId);
}

function getEquippedDecorSlot(itemId) {
  const equipped = normalizePet(pet).appearance.equipped;
  return DECOR_SLOTS.find(slot => equipped[slot] === itemId) || '';
}

function renderShop() {
  shopConfig = normalizeShopConfig(shopConfig);
  wallet = normalizeWallet(wallet, shopConfig);
  inventory = normalizeInventory(inventory);
  walletCoinsEl.textContent = `金币 ${formatCoins(wallet.coins)}`;

  shopCategoryBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.shopCategory === currentShopCategory));

  renderShopList();
  renderInventoryList();
  renderCoinHistory();
}

function renderShopList() {
  const items = shopConfig.items.filter(item => item.enabled && (currentShopCategory === 'all' || item.type === currentShopCategory));
  if (items.length === 0) {
    shopListEl.innerHTML = '<div class="shop-empty">当前分类暂无商品<br>可在商城配置中添加或启用商品</div>';
    return;
  }
  shopListEl.innerHTML = items.map(item => {
    const isProp = item.type === 'prop';
    const notEnough = wallet.coins < item.price;
    const disabled = isProp || notEnough;
    const btnText = isProp ? '暂未开放' : notEnough ? '金币不足' : '购买';
    return `<div class="shop-item-card" data-item-id="${escAttr(item.id)}">
      ${getShopItemIconHtml(item)}
      <div class="shop-item-main">
        <div class="shop-item-title">
          <strong>${escHtml(item.name)}</strong>
          <span class="shop-item-type">${SHOP_TYPE_LABELS[item.type]}</span>
        </div>
        <div class="shop-item-desc">${escHtml(getItemDescription(item))}</div>
        <div class="shop-item-meta">
          <span class="shop-item-price">金币 ${formatCoins(item.price)}</span>
          <span class="shop-item-effect">${escHtml(getItemEffectText(item))}</span>
        </div>
        <div class="shop-card-actions">
          <button class="shop-action primary shop-buy-button" type="button" data-buy-item="${escAttr(item.id)}" title="${btnText}" aria-label="${btnText} ${escAttr(item.name)}" ${disabled ? 'disabled' : ''}>购买</button>
        </div>
      </div>
    </div>`;
  }).join('');
}

function renderInventoryList() {
  const totalQty = inventory.reduce((sum, entry) => sum + entry.qty, 0);
  inventoryCountBadge.textContent = `${totalQty} 件`;
  inventorySummaryEl.textContent = totalQty > 0 ? `共有 ${totalQty} 件物品，出售返还原价 ${Math.round(shopConfig.sellRate * 100)}%` : '背包为空，去商城买点东西吧';
  if (inventory.length === 0) {
    inventoryListEl.innerHTML = '<div class="shop-empty">暂无背包物品<br>购买食物或装饰后会存放在这里</div>';
    return;
  }
  inventoryListEl.innerHTML = inventory.map(entry => {
    const item = getShopItemById(entry.itemId) || normalizeShopItem({ id: entry.itemId, type: 'prop', name: '未知商品', emoji: '❔', price: 0, enabled: false, description: '商品配置已删除。' }, entry.itemId);
    const sellPrice = Math.floor(item.price * shopConfig.sellRate);
    const equippedSlot = item.type === 'decor' ? getEquippedDecorSlot(item.id) : '';
    const primaryText = item.type === 'food' ? '使用' : item.type === 'decor' ? equippedSlot ? '卸下' : '装备' : '暂未开放';
    const primaryDisabled = item.type === 'prop';
    const sellDisabled = item.price <= 0 || Boolean(equippedSlot);
    return `<div class="shop-item-card" data-item-id="${escAttr(item.id)}">
      ${getShopItemIconHtml(item)}
      <div class="shop-item-main">
        <div class="shop-item-title">
          <strong>${escHtml(item.name)}</strong>
          <span class="shop-item-type">${SHOP_TYPE_LABELS[item.type]}</span>
        </div>
        <div class="shop-item-desc">${equippedSlot ? `已装备在${DECOR_SLOT_LABELS[equippedSlot]}` : escHtml(getItemDescription(item))}</div>
        <div class="shop-item-meta">
          <span class="shop-item-qty">数量 x${entry.qty}</span>
          <span class="shop-item-effect">${escHtml(getItemEffectText(item))}</span>
        </div>
        <div class="shop-card-actions">
          <button class="shop-action primary" type="button" data-use-item="${escAttr(item.id)}" ${primaryDisabled ? 'disabled' : ''}>${primaryText}</button>
          <button class="shop-action sell" type="button" data-sell-item="${escAttr(item.id)}" title="出售可得 ${formatCoins(sellPrice)} 金币" ${sellDisabled ? 'disabled' : ''}><span class="sell-label">出售</span><span class="sell-value">+${formatCoins(sellPrice)}</span></button>
        </div>
      </div>
    </div>`;
  }).join('');
}

async function runShopAction(action) {
  if (shopBusy) return;
  shopBusy = true;
  try {
    await action();
  } catch (err) {
    console.error(err);
    toastShake('商城操作失败');
  } finally {
    shopBusy = false;
    renderShop();
  }
}

function buyShopItem(itemId) {
  runShopAction(async () => {
    await refreshSharedPayload(false);
    const item = getShopItemById(itemId);
    if (!item || !item.enabled) return toastShake('商品不存在');
    if (item.type === 'prop') return toastShake('道具暂未开放');
    if (wallet.coins < item.price) return toastShake('金币不足');
    wallet.coins -= item.price;
    addCoinHistory(-item.price, '商城购买', item.name);
    addInventoryItem(item.id, 1);
    saveWallet(wallet);
    saveInventory(inventory);
    await persistNow();
  });
}

function useInventoryItem(itemId) {
  runShopAction(async () => {
    await refreshSharedPayload(false);
    const item = getShopItemById(itemId);
    if (!item || getInventoryQty(itemId) <= 0) return toastShake('背包中没有该商品');
    if (item.type === 'food') {
      removeInventoryItem(item.id, 1);
      saveInventory(inventory);
      applyPetFood({
        name: item.name,
        emoji: item.emoji,
        satiety: item.effect?.satiety || 0,
        color: item.effect?.color || '#facc15',
        sourceName: '背包商城',
        foodChance: 0,
      });
      await persistNow();
      return;
    }
    if (item.type === 'decor') {
      toggleDecorItem(item);
      await persistNow();
      return;
    }
    toastShake('道具暂未开放');
  });
}

function toggleDecorItem(item) {
  if (getInventoryQty(item.id) <= 0) return toastShake('背包中没有该装饰');
  snapshotPet();
  const slot = normalizeDecorSlot(item.effect?.slot);
  pet.appearance = normalizePetAppearance(pet.appearance);
  const equipped = pet.appearance.equipped;
  if (equipped[slot] === item.id) {
    equipped[slot] = null;
    showPetBubble(`卸下 ${item.name}`);
  } else {
    equipped[slot] = item.id;
    showPetBubble(`装备 ${item.name}`);
  }
  pet.updatedAt = Date.now();
  currentPetSpriteKey = '';
  savePet(pet);
  renderPet();
}

function sellInventoryItem(itemId) {
  runShopAction(async () => {
    await refreshSharedPayload(false);
    const item = getShopItemById(itemId);
    if (!item || getInventoryQty(itemId) <= 0) return toastShake('背包中没有该商品');
    if (item.type === 'decor' && isDecorEquipped(item.id)) return toastShake('请先卸下再出售');
    const sellPrice = Math.floor(item.price * shopConfig.sellRate);
    removeInventoryItem(item.id, 1);
    wallet.coins = Math.round(clampNum(wallet.coins + sellPrice, 0, 999999));
    addCoinHistory(sellPrice, '背包出售', item.name);
    saveWallet(wallet);
    saveInventory(inventory);
    await persistNow();
  });
}

function setShopCategory(category) {
  currentShopCategory = category === 'all' || SHOP_ITEM_TYPES.includes(category) ? category : 'all';
  renderShop();
}

async function openShopAdmin() {
  await refreshSharedPayload(false);
  shopAdminPanel.classList.add('open');
  shopBackdrop.classList.add('open');
  renderShopConfigEditor();
}

function closeShopAdmin() {
  shopAdminPanel.classList.remove('open');
  shopBackdrop.classList.remove('open');
}

function renderShopConfigEditor() {
  shopConfig = normalizeShopConfig(shopConfig);
  wallet = normalizeWallet(wallet, shopConfig);
  shopInitialCoinsInput.value = shopConfig.initialCoins;
  shopCurrentCoinsInput.value = wallet.coins;
  shopCoinChanceInput.value = Math.round(shopConfig.coinDropChance);
  shopCoinMinInput.value = shopConfig.coinMin;
  shopCoinMaxInput.value = shopConfig.coinMax;
  shopSellRateInput.value = Math.round(shopConfig.sellRate * 100);
  renderShopItemEditor();
}

function renderShopItemEditor() {
  shopConfig = normalizeShopConfig(shopConfig);
  if (shopConfig.items.length === 0) {
    shopConfigListEl.innerHTML = '<div class="shop-empty">暂无商品，点击“添加商品”创建。</div>';
    return;
  }
  shopConfigListEl.innerHTML = shopConfig.items.map((item, index) => {
    const effect = item.effect || {};
    return `<div class="shop-config-row" data-index="${index}">
      <div class="shop-config-main">
        <label class="shop-enabled"><input type="checkbox" class="shop-config-enabled" ${item.enabled ? 'checked' : ''}>启用</label>
        <select class="shop-config-type">
          ${SHOP_ITEM_TYPES.map(type => `<option value="${type}" ${item.type === type ? 'selected' : ''}>${SHOP_TYPE_LABELS[type]}</option>`).join('')}
        </select>
        <input type="text" class="shop-config-emoji" value="${escAttr(item.emoji)}" maxlength="4" title="图标">
        <input type="text" class="shop-config-name" value="${escAttr(item.name)}" maxlength="16" title="名称">
        <input type="number" class="shop-config-price" value="${item.price}" min="0" max="999999" step="1" title="价格">
        <button class="btn-del shop-config-delete" type="button" data-index="${index}" title="删除">✕</button>
      </div>
      <div class="shop-config-effect">
        <input type="text" class="shop-config-desc" value="${escAttr(item.description)}" maxlength="60" placeholder="描述">
        <input type="number" class="shop-config-satiety" value="${item.type === 'food' ? effect.satiety : 0}" min="-100" max="100" step="1" title="食物饱腹值">
        <select class="shop-config-slot" title="装饰槽位">
          ${DECOR_SLOTS.map(slot => `<option value="${slot}" ${normalizeDecorSlot(effect.slot) === slot ? 'selected' : ''}>${DECOR_SLOT_LABELS[slot]}</option>`).join('')}
        </select>
        <input type="color" class="shop-config-color" value="${isHexColor(effect.color) ? effect.color : '#60a5fa'}" title="效果色">
      </div>
    </div>`;
  }).join('');
  shopConfigListEl.querySelectorAll('.shop-config-delete').forEach(btn => {
    btn.addEventListener('click', () => deleteShopConfigItem(parseInt(btn.dataset.index)));
  });
}

function readShopItemsFromEditor() {
  const items = [];
  shopConfigListEl.querySelectorAll('.shop-config-row').forEach((row, index) => {
    const oldItem = shopConfig.items[index] || {};
    const type = normalizeShopItemType(row.querySelector('.shop-config-type')?.value);
    const color = row.querySelector('.shop-config-color')?.value || '#60a5fa';
    const satiety = row.querySelector('.shop-config-satiety')?.value;
    const slot = row.querySelector('.shop-config-slot')?.value;
    const previousEffect = oldItem.effect || {};
    const effect = type === 'food'
      ? { satiety, color }
      : type === 'decor'
        ? {
            slot,
            pattern: previousEffect.pattern || (slot === 'skin' ? 'palette' : 'star'),
            color,
            secondaryColor: previousEffect.secondaryColor || '#ffffff',
            appearance: previousEffect.appearance || {},
          }
        : {};
    items.push({
      id: oldItem.id || makeShopItemId(type),
      type,
      enabled: Boolean(row.querySelector('.shop-config-enabled')?.checked),
      emoji: row.querySelector('.shop-config-emoji')?.value || '🎁',
      name: row.querySelector('.shop-config-name')?.value || '商品',
      price: row.querySelector('.shop-config-price')?.value,
      description: row.querySelector('.shop-config-desc')?.value || '',
      effect,
    });
  });
  return normalizeShopItems(items);
}

function readShopConfigFromEditor() {
  let coinMin = Math.round(clampNum(shopCoinMinInput.value, 0, 999999));
  let coinMax = Math.round(clampNum(shopCoinMaxInput.value, 0, 999999));
  if (coinMax < coinMin) [coinMin, coinMax] = [coinMax, coinMin];
  return normalizeShopConfig({
    initialCoins: shopInitialCoinsInput.value,
    coinDropChance: shopCoinChanceInput.value,
    coinMin,
    coinMax,
    sellRate: clampNum(shopSellRateInput.value, 0, 100) / 100,
    items: readShopItemsFromEditor(),
  });
}

function addShopConfigItem() {
  shopConfig.items = readShopItemsFromEditor();
  shopConfig.items.push(normalizeShopItem({
    id: makeShopItemId('food'),
    type: 'food',
    name: '新食物',
    emoji: '🍱',
    price: 50,
    enabled: true,
    description: '新增商品描述',
    effect: { satiety: 10, color: '#60a5fa' },
  }));
  renderShopItemEditor();
}

function deleteShopConfigItem(index) {
  shopConfig.items = readShopItemsFromEditor();
  shopConfig.items.splice(index, 1);
  renderShopItemEditor();
}

function resetShopItems() {
  shopConfig.items = defaultShopItems();
  renderShopItemEditor();
}

async function saveShopConfigAndClose() {
  const previousCoins = normalizeWallet(wallet, shopConfig).coins;
  shopConfig = readShopConfigFromEditor();
  wallet = normalizeWallet({ coins: shopCurrentCoinsInput.value }, shopConfig);
  const coinDelta = wallet.coins - previousCoins;
  addCoinHistory(coinDelta, '管理调整', '商城配置面板');
  saveShopConfig(shopConfig);
  saveWallet(wallet);
  await persistNow();
  closeShopAdmin();
  renderShop();
  currentPetSpriteKey = '';
  renderPet();
  toastShake('商城配置已保存');
}

function rollCoinReward() {
  shopConfig = normalizeShopConfig(shopConfig);
  if (Math.random() * 100 >= shopConfig.coinDropChance) return 0;
  const min = Math.min(shopConfig.coinMin, shopConfig.coinMax);
  const max = Math.max(shopConfig.coinMin, shopConfig.coinMax);
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function grantCoinReward(amount, sourceName = '幸运转盘') {
  const reward = Math.round(clampNum(amount, 0, 999999));
  if (reward <= 0) return 0;
  wallet = normalizeWallet(wallet, shopConfig);
  wallet.coins = Math.round(clampNum(wallet.coins + reward, 0, 999999));
  addCoinHistory(reward, '抽奖掉落', sourceName);
  saveWallet(wallet);
  renderShop();
  return reward;
}
