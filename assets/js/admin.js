// ==================== 管理面板 ====================
const titleInput = document.getElementById('titleInput');

function openAdmin() {
  adminPanel.classList.add('open');
  backdrop.classList.add('open');
  snapshotPet();
  titleInput.value = customTitle;
  petNameInput.value = pet.name;
  petSatietyInput.value = Math.round(pet.satiety);
  renderPetAdminStatus();
  renderFoodRuleEditor();
  renderPrizeEditor();
}

function closeAdmin() {
  adminPanel.classList.remove('open');
  backdrop.classList.remove('open');
}

function renderFoodRuleEditor() {
  foodRules = normalizeFoodRules(foodRules);
  foodRuleListEl.innerHTML = foodRules.map((rule, i) => `
    <div class="food-rule-row" data-index="${i}" title="每次抽奖后按食物权重随机选择，权重越大越容易出现">
      <input type="number" class="food-prob" value="${rule.maxProbability}" data-field="maxProbability" data-index="${i}" min="0.1" max="100" step="0.1" title="食物随机权重">
      <input type="text" class="food-emoji" value="${escHtml(rule.emoji)}" data-field="emoji" data-index="${i}" maxlength="4" title="食物图标">
      <input type="text" class="food-name" value="${escHtml(rule.name)}" data-field="name" data-index="${i}" maxlength="12" title="食物名称">
      <input type="number" class="food-satiety" value="${rule.satiety}" data-field="satiety" data-index="${i}" min="-100" max="100" step="1" title="增减饱腹值">
      <input type="color" class="food-color" value="${rule.color}" data-field="color" data-index="${i}" title="食物颜色">
      <button class="btn-del food-rule-del" data-index="${i}" title="删除档位">✕</button>
    </div>
  `).join('');

  foodRuleListEl.querySelectorAll('input').forEach(el => {
    el.addEventListener('input', () => updateFoodRule(el));
    el.addEventListener('change', () => updateFoodRule(el));
  });
  foodRuleListEl.querySelectorAll('.food-rule-del').forEach(el => {
    el.addEventListener('click', () => deleteFoodRule(parseInt(el.dataset.index)));
  });
}

function updateFoodRule(el) {
  const idx = parseInt(el.dataset.index);
  const field = el.dataset.field;
  if (isNaN(idx) || !foodRules[idx]) return;
  if (field === 'maxProbability') {
    foodRules[idx].maxProbability = clampNum(parseFloat(el.value) || 0.1, 0.1, 100);
  } else if (field === 'satiety') {
    const satiety = parseFloat(el.value);
    foodRules[idx].satiety = Math.round(clampNum(Number.isFinite(satiety) ? satiety : 0, PET_MIN_SATIETY, PET_MAX_SATIETY));
  } else if (field === 'emoji') {
    foodRules[idx].emoji = el.value.trim() || '🍱';
  } else if (field === 'name') {
    foodRules[idx].name = el.value.trim() || '食物';
  } else if (field === 'color') {
    foodRules[idx].color = el.value;
  }
}

function readFoodRulesFromEditor() {
  const rules = [];
  foodRuleListEl.querySelectorAll('.food-rule-row').forEach(row => {
    const maxProbability = row.querySelector('.food-prob')?.value;
    const emoji = row.querySelector('.food-emoji')?.value;
    const name = row.querySelector('.food-name')?.value;
    const satiety = row.querySelector('.food-satiety')?.value;
    const color = row.querySelector('.food-color')?.value;
    rules.push({ maxProbability, emoji, name, satiety, color });
  });
  return normalizeFoodRules(rules);
}

function addFoodRule() {
  foodRules.push({ maxProbability: 100, name: '新食物', emoji: '🍱', satiety: 18, color: '#60a5fa' });
  foodRules = normalizeFoodRules(foodRules);
  renderFoodRuleEditor();
}

function deleteFoodRule(index) {
  if (foodRules.length <= 1) {
    toastShake('至少保留 1 个食物档位');
    return;
  }
  foodRules.splice(index, 1);
  foodRules = normalizeFoodRules(foodRules);
  renderFoodRuleEditor();
}

function resetFoodRules() {
  foodRules = defaultFoodRules();
  renderFoodRuleEditor();
}

function resetPetSatiety() {
  pet = { ...normalizePet(pet), satiety: PET_MAX_SATIETY, updatedAt: Date.now() };
  petNameInput.value = pet.name;
  petSatietyInput.value = PET_MAX_SATIETY;
  petHintText = '饱腹值已重置';
  petHintUntil = Date.now() + 3000;
  savePet(pet);
  renderPet();
  showPetBubble('元气满满！');
}

function renderPrizeEditor() {
  const totalWeight = prizes.reduce((s, p) => s + (p.weight || 1), 0);
  prizeListEl.innerHTML = prizes.map((p, i) => `
    <div class="prize-row" data-index="${i}">
      <input type="color" class="prize-color" value="${p.color}" data-field="color" data-index="${i}" title="颜色">
      <input type="text" class="prize-name" value="${escHtml(p.name)}" data-field="name" data-index="${i}" placeholder="奖项名称" maxlength="20">
      <input type="number" class="prize-weight" value="${(p.weight / totalWeight * 100).toFixed(1)}" data-field="weight" data-index="${i}" min="0.1" max="100" step="0.1" title="中奖率%">
      <button class="btn-del" data-index="${i}" title="删除">✕</button>
    </div>
  `).join('');

  prizeListEl.querySelectorAll('.prize-color').forEach(el => {
    el.addEventListener('input', () => updatePrize(el));
  });
  prizeListEl.querySelectorAll('.prize-name').forEach(el => {
    el.addEventListener('input', () => updatePrize(el));
  });
  prizeListEl.querySelectorAll('.prize-weight').forEach(el => {
    el.addEventListener('change', () => { updatePrize(el); refreshWeightDisplays(); });
  });
  prizeListEl.querySelectorAll('.btn-del').forEach(el => {
    el.addEventListener('click', () => deletePrize(parseInt(el.dataset.index)));
  });
}

function updatePrize(el) {
  const idx = parseInt(el.dataset.index);
  const field = el.dataset.field;
  if (field === 'weight') {
    prizes[idx].weight = Math.max(0.1, parseFloat(el.value) || 0.1);
  } else {
    prizes[idx][field] = el.value;
  }
}

function refreshWeightDisplays() {
  const totalWeight = prizes.reduce((s, p) => s + (p.weight || 1), 0);
  prizeListEl.querySelectorAll('.prize-weight').forEach(el => {
    const idx = parseInt(el.dataset.index);
    if (!isNaN(idx) && prizes[idx]) {
      el.value = (prizes[idx].weight / totalWeight * 100).toFixed(1);
    }
  });
}

function deletePrize(index) {
  if (prizes.length <= 2) {
    toastShake('至少保留 2 个奖项');
    return;
  }
  prizes.splice(index, 1);
  renderPrizeEditor();
  drawWheel(currentAngle);
}

function toastShake(msg) {
  const old = prizeNameDisplay.textContent;
  prizeNameDisplay.textContent = msg;
  prizeNameDisplay.style.color = 'var(--danger)';
  coinRewardDisplay.classList.remove('show');
  coinRewardDisplay.textContent = '';
  toast.classList.add('show');
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => {
    toast.classList.remove('show');
    prizeNameDisplay.style.color = '';
    prizeNameDisplay.textContent = old;
  }, 1800);
}

function addPrize() {
  const newPrize = {
    name: '新奖项',
    color: '#' + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0'),
    weight: 3
  };
  prizes.push(newPrize);
  renderPrizeEditor();
  prizeListEl.scrollTop = prizeListEl.scrollHeight;
}

function equalizeWeights() {
  prizes.forEach(p => { p.weight = 1; });
  renderPrizeEditor();
  drawWheel(currentAngle);
}

function saveAndClose() {
  prizeListEl.querySelectorAll('.prize-row').forEach(row => {
    const idx = parseInt(row.dataset.index);
    const colorEl = row.querySelector('.prize-color');
    const nameEl = row.querySelector('.prize-name');
    const weightEl = row.querySelector('.prize-weight');
    if (colorEl) prizes[idx].color = colorEl.value;
    if (nameEl) prizes[idx].name = nameEl.value.trim() || '未命名';
    if (weightEl) prizes[idx].weight = Math.max(0.1, parseFloat(weightEl.value) || 0.1);
  });

  const newTitle = titleInput.value.trim() || DEFAULT_TITLE;
  customTitle = newTitle;
  saveTitle(newTitle);
  titleEl.textContent = newTitle;

  snapshotPet();
  pet.name = petNameInput.value.trim().slice(0, 12) || '小乖';
  if (petSatietyInput.value !== '') {
    pet.satiety = Math.round(clampNum(parseFloat(petSatietyInput.value), PET_MIN_SATIETY, PET_MAX_SATIETY));
  }
  pet.updatedAt = Date.now();
  savePet(pet);
  foodRules = readFoodRulesFromEditor();
  saveFoodRules(foodRules);

  savePrizes(prizes);
  closeAdmin();
  drawWheel(currentAngle);
  renderPet();
}
