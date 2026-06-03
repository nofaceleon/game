// ==================== 初始化 ====================
async function init() {
  await loadAllData();
  titleEl.textContent = customTitle;
  resizeWheel();
  drawWheel(currentAngle);
  renderHistory();
  renderFeedHistory();
  updateStats();
  renderShop();
  renderPet();
  renderWork();
  startPetTimers();
  startWorkTimers();
  // 每 15 秒同步其他用户的更改
  setInterval(async () => {
    if (adminPanel.classList.contains('open') || shopAdminPanel.classList.contains('open') || workBusy) return;
    const remote = await dbGet();
    if (!remote || !Array.isArray(remote.prizes) || remote.prizes.length < 2) return;
    applyRemotePayload(remote);
    renderSharedState();
  }, 15000);
}

init();
