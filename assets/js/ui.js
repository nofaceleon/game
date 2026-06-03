// ==================== 结果显示 ====================
function hideToast() {
  const afterClose = toast.classList.contains('show') ? resultAfterClose : null;
  resultAfterClose = null;
  toast.classList.remove('show');
  toastOverlay.classList.remove('show');
  coinRewardDisplay.classList.remove('show');
  coinRewardDisplay.textContent = '';
  clearTimeout(toast._timeout);
  clearTimeout(toast._afterCloseTimer);
  toastProgress.style.transition = 'none';
  toastProgress.style.transform = 'scaleX(1)';
  if (afterClose) {
    toast._afterCloseTimer = setTimeout(afterClose, 520);
  }
}

function showResult(prize, index, afterClose, coinReward = 0) {
  clearTimeout(toast._afterCloseTimer);
  resultAfterClose = typeof afterClose === 'function' ? afterClose : null;
  prizeNameDisplay.textContent = prize.name;
  if (coinReward > 0) {
    coinRewardDisplay.textContent = `金币 +${formatCoins(coinReward)}`;
    coinRewardDisplay.classList.add('show');
  } else {
    coinRewardDisplay.textContent = '';
    coinRewardDisplay.classList.remove('show');
  }
  toast.classList.add('show');
  toastOverlay.classList.add('show');

  toastProgress.style.transform = 'scaleX(1)';
  requestAnimationFrame(() => {
    toastProgress.style.transition = 'transform 2.5s linear';
    toastProgress.style.transform = 'scaleX(0)';
  });

  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(hideToast, 2600);
}

function addHistory(prize) {
  const d = new Date();
  const date = d.toLocaleDateString('zh-CN');
  const time = d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const createdAt = d.getTime();
  const entry = {
    id: `spin_${createdAt}_${Math.random().toString(36).slice(2, 7)}`,
    name: prize.name,
    time: `${date} ${time}`,
    createdAt,
  };
  history.unshift(entry);
  if (history.length > 30) history.length = 30;
  saveHistory(history);
  renderHistory();
}

function renderHistory() {
  if (history.length === 0) {
    historyList.innerHTML = '<span class="history-empty">暂无记录</span>';
    return;
  }
  historyList.innerHTML = history.map(h => {
    const prize = prizes.find(p => p.name === h.name);
    const color = prize ? prize.color : '#888';
    return `<div class="history-item">
      <span class="dot" style="background:${color}"></span>
      <span class="name" title="${escHtml(h.name)}">${escHtml(h.name)}</span>
      <span class="time">${h.time}</span>
    </div>`;
  }).join('');
}

function addFeedHistory(food) {
  const d = new Date();
  const date = d.toLocaleDateString('zh-CN');
  const time = d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const createdAt = d.getTime();
  feedHistory.unshift({
    id: `feed_${createdAt}_${Math.random().toString(36).slice(2, 7)}`,
    foodName: food.name,
    emoji: food.emoji,
    satiety: food.satiety,
    color: food.color,
    sourceName: food.sourceName || '未知奖品',
    foodChance: Number(food.foodChance || food.chance || food.maxProbability || 0),
    time: `${date} ${time}`,
    createdAt,
  });
  if (feedHistory.length > 30) feedHistory.length = 30;
  saveFeedHistory(feedHistory);
  renderFeedHistory();
}

function renderFeedHistory() {
  if (!feedHistoryList) return;
  if (!Array.isArray(feedHistory) || feedHistory.length === 0) {
    feedHistoryList.innerHTML = '<span class="feed-history-empty">暂无喂食记录</span>';
    return;
  }
  feedHistoryList.innerHTML = feedHistory.map(entry => {
    const color = /^#[0-9a-fA-F]{6}$/.test(entry.color || '') ? entry.color : '#facc15';
    const foodChance = Number(entry.foodChance || entry.chance || 0);
    const chanceText = foodChance > 0 ? ` · 食物权重 ${foodChance.toFixed(1)}` : '';
    return `<div class="feed-history-item">
      <span class="feed-food-icon" style="--feed-color:${color}">${escHtml(entry.emoji || '🍱')}</span>
      <span class="feed-history-main">
        <span class="feed-name">${escHtml(entry.foodName || '食物')}</span>
        <span class="feed-source">来自 ${escHtml(entry.sourceName || '未知奖品')}${chanceText}</span>
      </span>
      <span class="feed-history-side">
        <span class="feed-value">${formatSatietyChange(entry.satiety)}</span>
        <span class="feed-time">${escHtml(String(entry.time || '').split(' ').pop() || '')}</span>
      </span>
    </div>`;
  }).join('');
}

function showStats() {
  const counts = new Map();
  for (const h of history) {
    counts.set(h.name, (counts.get(h.name) || 0) + 1);
  }

  const ordered = prizes.map(p => ({
    name: p.name,
    color: p.color,
    count: counts.get(p.name) || 0
  }));
  for (const [name, count] of counts) {
    if (!prizes.find(p => p.name === name)) {
      ordered.push({ name, color: '#888', count });
    }
  }
  ordered.sort((a, b) => b.count - a.count);
  const total = history.length;

  if (total === 0) {
    statsSummaryEl.innerHTML = '共 <span class="num">0</span> 条记录';
    statsListEl.innerHTML = '<div class="stats-empty">暂无中奖记录</div>';
  } else {
    const distinct = ordered.filter(p => p.count > 0).length;
    statsSummaryEl.innerHTML = `共 <span class="num">${total}</span> 次 · <span class="num">${distinct}</span> 种奖项`;
    statsListEl.innerHTML = ordered.filter(p => p.count > 0).map(p => {
      const pct = (p.count / total * 100).toFixed(1);
      return `<div class="stats-item">
        <span class="dot" style="background:${p.color}"></span>
        <span class="name">${escHtml(p.name)}</span>
        <span class="count">${p.count} 次</span>
        <span class="percent">${pct}%</span>
      </div>`;
    }).join('');
  }

  statsOverlay.classList.add('show');
  statsDialog.classList.add('show');
}

function hideStats() {
  statsOverlay.classList.remove('show');
  statsDialog.classList.remove('show');
}

function showConfirm() {
  return new Promise(resolve => {
    const overlay = document.getElementById('confirmOverlay');
    const dialog = document.getElementById('confirmDialog');
    const btnOk = document.getElementById('confirmOk');
    const btnCancel = document.getElementById('confirmCancel');
    overlay.classList.add('show');
    dialog.classList.add('show');
    function close(result) {
      overlay.classList.remove('show');
      dialog.classList.remove('show');
      btnOk.removeEventListener('click', onOk);
      btnCancel.removeEventListener('click', onCancel);
      overlay.removeEventListener('click', onCancel);
      resolve(result);
    }
    function onOk() { close(true); }
    function onCancel() { close(false); }
    btnOk.addEventListener('click', onOk);
    btnCancel.addEventListener('click', onCancel);
    overlay.addEventListener('click', onCancel);
  });
}

function clearHistory() {
  if (history.length === 0 && feedHistory.length === 0) return;
  showConfirm().then(ok => {
    if (!ok) return;
    history = [];
    saveHistory(history);
    renderHistory();
    feedHistory = [];
    saveFeedHistory(feedHistory);
    renderFeedHistory();
    stats = { total: 0, wins: 0 };
    saveStats(stats);
    updateStats();
  });
}

function updateStats() {
  totalSpinsEl.textContent = stats.total;
  winCountEl.textContent = stats.wins;
}

function escHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

function escAttr(s) {
  return escHtml(s).replace(/"/g, '&quot;');
}
