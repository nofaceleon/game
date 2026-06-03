// ==================== 宠物打工系统 ====================
let selectedWorkJobId = WORK_JOBS[0].id;
let selectedWorkDurationId = WORK_DURATIONS[0].id;
let workBusy = false;
let workTickTimer = null;

function getWorkJobById(jobId) {
  return WORK_JOBS.find(job => job.id === jobId) || WORK_JOBS[0];
}

function getWorkDurationById(durationId) {
  return WORK_DURATIONS.find(duration => duration.id === durationId) || WORK_DURATIONS[0];
}

function getWorkSatietyMultiplier(satiety) {
  if (satiety >= 85) return 1.1;
  if (satiety >= 60) return 1.05;
  if (satiety >= 35) return 1;
  if (satiety >= 15) return .85;
  return 0;
}

function getWorkSatietyLabel(satiety) {
  if (satiety >= 85) return '精神满满，工资 +10%';
  if (satiety >= 60) return '状态不错，工资 +5%';
  if (satiety >= 35) return '状态普通，无加成';
  if (satiety >= 15) return '有点饿，工资 -15%';
  return '太饿了，先喂食再出门';
}

function getWorkRewardRange(job, duration, satiety) {
  const satietyMultiplier = getWorkSatietyMultiplier(satiety);
  if (satietyMultiplier <= 0) return { min: 0, max: 0 };
  return {
    min: Math.max(1, Math.floor(duration.rewardMin * job.minMultiplier * satietyMultiplier)),
    max: Math.max(1, Math.ceil(duration.rewardMax * job.maxMultiplier * satietyMultiplier)),
  };
}

function rollWorkReward(job, duration, satiety) {
  const base = Math.floor(Math.random() * (duration.rewardMax - duration.rewardMin + 1)) + duration.rewardMin;
  const jobMultiplier = job.minMultiplier + Math.random() * (job.maxMultiplier - job.minMultiplier);
  const satietyMultiplier = getWorkSatietyMultiplier(satiety);
  return Math.round(clampNum(base * jobMultiplier * satietyMultiplier, 1, 999999));
}

function formatWorkTime(ms) {
  if (ms <= 0) return '可领取';
  const totalMinutes = Math.max(1, Math.ceil(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) return `${hours}小时${minutes}分`;
  if (hours > 0) return `${hours}小时`;
  return `${minutes}分钟`;
}

function formatWorkHistoryTime(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function isWorkComplete(task, now = Date.now()) {
  return Boolean(task && now >= task.endsAt);
}

function getWorkProgress(task, now = Date.now()) {
  if (!task) return 0;
  return clampNum((now - task.startedAt) / task.durationMs * 100, 0, 100);
}

function pushWorkHistory(entry) {
  const completedAt = Number(entry.completedAt || Date.now());
  entry.id = entry.id || `work_${completedAt}_${Math.random().toString(36).slice(2, 7)}`;
  entry.completedAt = completedAt;
  workState.history.unshift(entry);
  if (workState.history.length > 20) workState.history.length = 20;
}

function renderWork() {
  if (!workSection) return;
  workState = normalizeWorkState(workState);
  const task = workState.current;
  const now = Date.now();
  const isBusy = Boolean(task);
  const done = isWorkComplete(task, now);
  const selectedJob = getWorkJobById(selectedWorkJobId);
  const selectedDuration = getWorkDurationById(selectedWorkDurationId);

  workSection.classList.toggle('work-busy', isBusy);
  workSection.classList.toggle('work-complete', done);
  workStatusBadge.textContent = done ? '可领取' : isBusy ? '打工中' : '空闲';

  renderWorkCurrent(task, now, selectedJob, selectedDuration);
  renderWorkPickers(isBusy);
  renderWorkPreview(task, now, selectedJob, selectedDuration);
  renderWorkActions(task, done);
}

function renderWorkCurrent(task, now, selectedJob, selectedDuration) {
  if (!task) {
    const satiety = getCurrentPetSatiety(now);
    const range = getWorkRewardRange(selectedJob, selectedDuration, satiety);
    const rewardText = range.min > 0 ? `预计 ${formatCoins(range.min)}-${formatCoins(range.max)} 金币` : '饱腹不足，暂不能出门';
    workCurrentCard.innerHTML = `<div class="work-current-main">
      <span class="work-current-icon" style="--work-color:${selectedJob.color}">${escHtml(selectedJob.emoji)}</span>
      <div>
        <div class="work-current-title">准备去 ${escHtml(selectedJob.name)}</div>
        <div class="work-current-desc">${escHtml(selectedDuration.label)} · ${rewardText}</div>
      </div>
    </div>`;
    return;
  }

  const job = getWorkJobById(task.jobId);
  const duration = getWorkDurationById(task.durationId);
  const progress = getWorkProgress(task, now);
  const remainingText = isWorkComplete(task, now) ? '已经下班，等你领取工资' : `剩余 ${formatWorkTime(task.endsAt - now)}`;
  workCurrentCard.innerHTML = `<div class="work-current-main">
    <span class="work-current-icon" style="--work-color:${job.color}">${escHtml(job.emoji)}</span>
    <div>
      <div class="work-current-title">${escHtml(job.name)}</div>
      <div class="work-current-desc">${escHtml(duration.label)} · ${remainingText}</div>
    </div>
  </div>
  <div class="work-progress" aria-label="打工进度"><div class="work-progress-fill" style="--work-color:${job.color};width:${progress}%"></div></div>
  <div class="work-current-meta">
    <span>工资 ${formatCoins(task.reward)} 金币</span>
    <span>${Math.round(progress)}%</span>
  </div>`;
}

function renderWorkPickers(disabled) {
  workDurationList.innerHTML = WORK_DURATIONS.map(duration => `<button class="work-duration-pill ${duration.id === selectedWorkDurationId ? 'active' : ''}" type="button" data-work-duration="${escAttr(duration.id)}" ${disabled ? 'disabled' : ''}>${escHtml(duration.label)}</button>`).join('');

  workJobList.innerHTML = WORK_JOBS.map(job => `<button class="work-job-card ${job.id === selectedWorkJobId ? 'active' : ''}" type="button" data-work-job="${escAttr(job.id)}" style="--work-color:${job.color}" ${disabled ? 'disabled' : ''}>
    <span class="work-job-emoji">${escHtml(job.emoji)}</span>
    <span>
      <span class="work-job-name">${escHtml(job.name)}</span>
      <span class="work-job-desc">${escHtml(job.description)}</span>
    </span>
  </button>`).join('');
}

function renderWorkPreview(task, now, selectedJob, selectedDuration) {
  workRewardPreview.classList.remove('warn');
  if (task) {
    const done = isWorkComplete(task, now);
    workRewardPreview.textContent = done ? '打工已完成，领取后金币会进入共享钱包。' : '提前召回会立即结束任务，但不会获得工资。';
    if (!done) workRewardPreview.classList.add('warn');
    return;
  }

  const satiety = getCurrentPetSatiety(now);
  const range = getWorkRewardRange(selectedJob, selectedDuration, satiety);
  if (range.min <= 0) {
    workRewardPreview.textContent = '饱腹低于 15%，先喂食再派出打工。';
    workRewardPreview.classList.add('warn');
    return;
  }
  const warnText = selectedDuration.satietyWarn && satiety < selectedDuration.satietyWarn ? ` · ${selectedDuration.label} 建议饱腹 ${selectedDuration.satietyWarn}% 以上` : '';
  workRewardPreview.textContent = `预计工资 ${formatCoins(range.min)}-${formatCoins(range.max)} 金币 · ${getWorkSatietyLabel(satiety)}${warnText}`;
  if (warnText || satiety < 35) workRewardPreview.classList.add('warn');
}

function renderWorkActions(task, done) {
  btnStartWork.hidden = Boolean(task);
  btnClaimWork.hidden = !task || !done;
  btnRecallWork.hidden = !task || done;
  btnStartWork.disabled = workBusy;
  btnClaimWork.disabled = workBusy;
  btnRecallWork.disabled = workBusy;
}

function renderWorkHistory() {
  if (!workHistoryList) return;
  if (workState.history.length === 0) {
    workHistoryList.innerHTML = '<div class="work-empty">暂无打工记录<br>派宠物出去赚第一笔工资吧</div>';
    return;
  }

  workHistoryList.innerHTML = workState.history.map(entry => {
    const job = getWorkJobById(entry.jobId);
    const recalled = entry.status === 'recalled';
    const rewardText = recalled ? '已召回' : `+${formatCoins(entry.reward)}`;
    const subText = recalled ? `${entry.durationLabel} · 无工资` : `${entry.durationLabel} · 已领取`;
    return `<div class="work-history-item ${recalled ? 'recalled' : ''}">
      <span class="work-history-icon" style="--work-color:${job.color}">${escHtml(entry.emoji || job.emoji)}</span>
      <span class="work-history-main">
        <span class="work-history-name">${escHtml(entry.jobName || job.name)}</span>
        <span class="work-history-sub">${escHtml(subText)}</span>
      </span>
      <span class="work-history-side">
        <span class="work-history-reward">${escHtml(rewardText)}</span>
        <span class="work-history-time">${formatWorkHistoryTime(entry.completedAt)}</span>
      </span>
    </div>`;
  }).join('');
}

function setWorkDuration(durationId) {
  if (workState.current) return;
  selectedWorkDurationId = normalizeWorkDurationId(durationId);
  renderWork();
}

function setWorkJob(jobId) {
  if (workState.current) return;
  selectedWorkJobId = normalizeWorkJobId(jobId);
  renderWork();
}

async function runWorkAction(action) {
  if (workBusy) return;
  workBusy = true;
  renderWorkActions(workState.current, isWorkComplete(workState.current));
  try {
    await action();
  } catch (err) {
    console.error(err);
    toastShake('打工操作失败');
  } finally {
    workBusy = false;
    renderWork();
  }
}

function startPetWork() {
  runWorkAction(async () => {
    await refreshSharedPayload(false);
    workState = normalizeWorkState(workState);
    if (workState.current) return toastShake('宠物已经在打工了');

    const now = Date.now();
    const satiety = getCurrentPetSatiety(now);
    if (satiety < 15) {
      showPetBubble('饿饿，先吃点吧');
      return toastShake('饱腹低于 15%，无法打工');
    }

    const job = getWorkJobById(selectedWorkJobId);
    const duration = getWorkDurationById(selectedWorkDurationId);
    const reward = rollWorkReward(job, duration, satiety);
    workState.current = {
      id: `work_${now}_${Math.random().toString(36).slice(2, 7)}`,
      jobId: job.id,
      durationId: duration.id,
      durationMs: duration.durationMs,
      startedAt: now,
      endsAt: now + duration.durationMs,
      startSatiety: satiety,
      reward,
    };
    saveWorkState(workState);
    await persistNow();
    const lowSatietyLongWork = duration.satietyWarn && satiety < duration.satietyWarn;
    showPetBubble(lowSatietyLongWork ? '长班会有点累哦' : `${job.name} 出发！`);
    if (lowSatietyLongWork) toastShake('饱腹偏低，工资会受影响');
    renderPet();
  });
}

function claimPetWork() {
  runWorkAction(async () => {
    await refreshSharedPayload(false);
    workState = normalizeWorkState(workState);
    const task = workState.current;
    if (!task) return toastShake('没有可领取的工资');
    const now = Date.now();
    if (!isWorkComplete(task, now)) return toastShake('打工还没有完成');

    const job = getWorkJobById(task.jobId);
    const duration = getWorkDurationById(task.durationId);
    wallet = normalizeWallet(wallet, shopConfig);
    wallet.coins = Math.round(clampNum(wallet.coins + task.reward, 0, 999999));
    addCoinHistory(task.reward, '打工工资', job.name);
    pushWorkHistory({
      jobId: job.id,
      jobName: job.name,
      emoji: job.emoji,
      durationLabel: duration.label,
      reward: task.reward,
      status: 'completed',
      completedAt: now,
    });
    workState.current = null;
    saveWallet(wallet);
    saveWorkState(workState);
    await persistNow();
    renderShop();
    renderPet();
    showPetBubble(`工资 +${task.reward}`);
    toastShake(`工资已领取 +${formatCoins(task.reward)} 金币`);
  });
}

function recallPetWork() {
  runWorkAction(async () => {
    await refreshSharedPayload(false);
    workState = normalizeWorkState(workState);
    const task = workState.current;
    if (!task) return toastShake('宠物没有在打工');
    if (isWorkComplete(task)) return toastShake('已经下班了，快领取工资');

    const now = Date.now();
    const job = getWorkJobById(task.jobId);
    const duration = getWorkDurationById(task.durationId);
    pushWorkHistory({
      jobId: job.id,
      jobName: job.name,
      emoji: job.emoji,
      durationLabel: duration.label,
      reward: 0,
      status: 'recalled',
      completedAt: now,
    });
    workState.current = null;
    saveWorkState(workState);
    await persistNow();
    renderPet();
    showPetBubble('提前回家啦');
    toastShake('已召回，本次无工资');
  });
}

function getPetWorkHint() {
  const task = normalizeWorkState(workState).current;
  if (!task) return '';
  const job = getWorkJobById(task.jobId);
  if (isWorkComplete(task)) return `${job.emoji} ${job.name} 已下班`;
  return `${job.emoji} ${job.name}中 · ${formatWorkTime(task.endsAt - Date.now())}`;
}

function getActivePetWork() {
  const task = normalizeWorkState(workState).current;
  if (!task) return null;
  const job = getWorkJobById(task.jobId);
  return { task, job, complete: isWorkComplete(task) };
}

function startWorkTimers() {
  if (workTickTimer) clearInterval(workTickTimer);
  workTickTimer = setInterval(renderWork, 1000);
}
