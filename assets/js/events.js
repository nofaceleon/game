// ==================== 事件绑定 ====================
btnSpin.addEventListener('click', startSpin);

document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !isSpinning && !adminPanel.classList.contains('open') && !shopAdminPanel.classList.contains('open')) {
    e.preventDefault();
    startSpin();
  }
});

btnAdmin.addEventListener('click', openAdmin);
btnClose.addEventListener('click', closeAdmin);
backdrop.addEventListener('click', closeAdmin);
btnAdd.addEventListener('click', addPrize);
btnEqual.addEventListener('click', equalizeWeights);
btnSave.addEventListener('click', saveAndClose);
btnAddFoodRule.addEventListener('click', addFoodRule);
btnResetFoodRules.addEventListener('click', resetFoodRules);
btnResetPetSatiety.addEventListener('click', resetPetSatiety);
petSatietyInput.addEventListener('input', renderPetAdminStatus);
shopCategoryBtns.forEach(btn => btn.addEventListener('click', () => setShopCategory(btn.dataset.shopCategory)));
shopListEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-buy-item]');
  if (btn) buyShopItem(btn.dataset.buyItem);
});
inventoryListEl.addEventListener('click', (e) => {
  const useBtn = e.target.closest('[data-use-item]');
  const sellBtn = e.target.closest('[data-sell-item]');
  if (useBtn) useInventoryItem(useBtn.dataset.useItem);
  if (sellBtn) sellInventoryItem(sellBtn.dataset.sellItem);
});
workDurationList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-work-duration]');
  if (btn) setWorkDuration(btn.dataset.workDuration);
});
workJobList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-work-job]');
  if (btn) setWorkJob(btn.dataset.workJob);
});
btnStartWork.addEventListener('click', startPetWork);
btnClaimWork.addEventListener('click', claimPetWork);
btnRecallWork.addEventListener('click', recallPetWork);
btnShopAdmin.addEventListener('click', openShopAdmin);
btnShopClose.addEventListener('click', closeShopAdmin);
shopBackdrop.addEventListener('click', closeShopAdmin);
btnAddShopItem.addEventListener('click', addShopConfigItem);
btnResetShopItems.addEventListener('click', resetShopItems);
btnSaveShopConfig.addEventListener('click', saveShopConfigAndClose);
btnClearHistory.addEventListener('click', clearHistory);
btnShowStats.addEventListener('click', showStats);
statsClose.addEventListener('click', hideStats);
statsOverlay.addEventListener('click', hideStats);
toastCloseBtn.addEventListener('click', hideToast);
toastOverlay.addEventListener('click', hideToast);
petStage.addEventListener('click', patPet);

document.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (toast.classList.contains('show')) hideToast();
    else if (statsDialog.classList.contains('show')) hideStats();
    else if (shopAdminPanel.classList.contains('open')) closeShopAdmin();
    else if (adminPanel.classList.contains('open')) closeAdmin();
  }
});
