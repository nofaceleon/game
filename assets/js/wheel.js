// ==================== Canvas 尺寸适配 ====================
let wheelSize = 400;
let wheelRadius = wheelSize / 2;
let cx = wheelSize / 2;
let cy = wheelSize / 2;

function resizeWheel() {
  const wrapper = canvas.parentElement;
  const size = Math.min(wrapper.clientWidth, wrapper.clientHeight);
  wheelSize = Math.floor(size * (window.devicePixelRatio || 1));
  if (wheelSize > 800) wheelSize = 800;
  wheelRadius = wheelSize / 2;
  cx = wheelSize / 2;
  cy = wheelSize / 2;
  canvas.width = wheelSize;
  canvas.height = wheelSize;
  drawWheel();
}

window.addEventListener('resize', resizeWheel);

// ==================== 扇区计算（按权重比例） ====================
function getSectorArcs(rotationAngle = 0) {
  const totalWeight = prizes.reduce((s, p) => s + (p.weight || 1), 0);
  const sectors = [];
  let cumAngle = -Math.PI / 2;
  for (let i = 0; i < prizes.length; i++) {
    const arc = (Math.PI * 2) * ((prizes[i].weight || 1) / totalWeight);
    sectors.push({
      start: cumAngle + rotationAngle,
      end: cumAngle + rotationAngle + arc,
      mid: cumAngle + rotationAngle + arc / 2,
      arc,
    });
    cumAngle += arc;
  }
  return sectors;
}

// ==================== 绘制转盘 ====================
function drawWheel(rotationAngle = 0) {
  const count = prizes.length;
  if (count === 0) return;

  const R = wheelRadius;
  const sectors = getSectorArcs(rotationAngle);
  ctx.clearRect(0, 0, wheelSize, wheelSize);

  // 液态玻璃外圈：半透明、高光、低对比边界。
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R - 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.72)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R - 14, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,.42)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  const dpr = window.devicePixelRatio || 1;
  const wheelFontFamily = getComputedStyle(document.body).fontFamily;

  // 绘制每个扇区
  for (let i = 0; i < count; i++) {
    const { start, end, mid, arc } = sectors[i];

    // 扇区
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R - 14, start, end);
    ctx.closePath();

    const grd = ctx.createRadialGradient(cx - R * .2, cy - R * .24, R * .04, cx, cy, R - 14);
    grd.addColorStop(0, 'rgba(255,255,255,.9)');
    grd.addColorStop(.34, hexToRgba(lightenColor(prizes[i].color, 34), .56));
    grd.addColorStop(.72, hexToRgba(prizes[i].color, .42));
    grd.addColorStop(1, hexToRgba(prizes[i].color, .3));
    ctx.fillStyle = grd;
    ctx.fill();

    const gloss = ctx.createLinearGradient(
      cx + Math.cos(mid - .32) * R * .18,
      cy + Math.sin(mid - .32) * R * .18,
      cx + Math.cos(mid + .32) * R * .88,
      cy + Math.sin(mid + .32) * R * .88
    );
    gloss.addColorStop(0, 'rgba(255,255,255,.58)');
    gloss.addColorStop(.42, 'rgba(255,255,255,.16)');
    gloss.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gloss;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,.72)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 轻微高光分隔。
    ctx.beginPath();
    ctx.arc(cx, cy, R - 14, start + .05, end - .05);
    ctx.strokeStyle = 'rgba(255,255,255,.36)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 文字 - 根据扇区角度、径向空间和文字宽度求不溢出的最大字号
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(mid);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textColor = getReadableTextColor(prizes[i].color);
    const useLightText = textColor === '#fff';
    ctx.fillStyle = textColor;
    const name = prizes[i].name;
    const innerTextRadius = R * .23;
    const outerTextRadius = R * .78;
    const safeGap = 4 * dpr;
    const anglePadding = Math.min(arc * .16, .16);
    const availableAngle = Math.max(.02, arc - anglePadding * 2);
    let low = 4 * dpr;
    let high = Math.min(96 * dpr, outerTextRadius - innerTextRadius);
    let fontSize = low;
    let textWidth = 0;

    for (let step = 0; step < 18; step++) {
      const testSize = (low + high) / 2;
      ctx.font = `760 ${testSize}px ${wheelFontFamily}`;
      const metrics = ctx.measureText(name);
      const measuredHeight = (metrics.actualBoundingBoxAscent || testSize * .8) +
        (metrics.actualBoundingBoxDescent || testSize * .25);
      const textHeight = Math.max(measuredHeight, testSize);
      const innerEdge = outerTextRadius - metrics.width - safeGap;
      const tangentLimit = availableAngle >= Math.PI
        ? Infinity
        : 2 * Math.max(0, innerEdge) * Math.tan(availableAngle / 2);

      if (innerEdge >= innerTextRadius && textHeight + safeGap <= tangentLimit) {
        fontSize = testSize;
        textWidth = metrics.width;
        low = testSize;
      } else {
        high = testSize;
      }
    }

    ctx.font = `760 ${fontSize}px ${wheelFontFamily}`;
    if (!textWidth) textWidth = ctx.measureText(name).width;
    const fontRadius = outerTextRadius - textWidth / 2 - safeGap / 2;
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    // 按扇区颜色自动切换文字明暗，同时保留玻璃描边和高光。
    ctx.shadowColor = useLightText ? 'rgba(15,23,42,.3)' : hexToRgba(prizes[i].color, .32);
    ctx.shadowBlur = useLightText ? 12 : 10;
    ctx.shadowOffsetY = 2;
    ctx.strokeStyle = useLightText ? 'rgba(15,23,42,.18)' : 'rgba(255,255,255,.82)';
    ctx.lineWidth = Math.max(1.3 * dpr, fontSize * .085);
    ctx.strokeText(name, fontRadius, 0);

    const textGrad = ctx.createLinearGradient(fontRadius - textWidth / 2, -fontSize, fontRadius + textWidth / 2, fontSize);
    if (useLightText) {
      textGrad.addColorStop(0, 'rgba(255,255,255,.98)');
      textGrad.addColorStop(.44, 'rgba(255,255,255,.78)');
      textGrad.addColorStop(1, 'rgba(255,255,255,.96)');
    } else {
      textGrad.addColorStop(0, 'rgba(15,23,42,.86)');
      textGrad.addColorStop(.44, 'rgba(15,23,42,.62)');
      textGrad.addColorStop(1, 'rgba(15,23,42,.9)');
    }
    ctx.fillStyle = textGrad;
    ctx.fillText(name, fontRadius, 0);

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.globalAlpha = useLightText ? .34 : .22;
    ctx.strokeStyle = 'rgba(255,255,255,.86)';
    ctx.lineWidth = Math.max(.5 * dpr, fontSize * .03);
    ctx.strokeText(name, fontRadius, -fontSize * .035);
    ctx.globalAlpha = useLightText ? .26 : .18;
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.fillText(name, fontRadius, -fontSize * .07);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // 中心圆
  const centerR = R * .13;
  ctx.shadowColor = 'rgba(0,122,255,.18)';
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.arc(cx, cy, centerR, 0, Math.PI * 2);
  const centerGrad = ctx.createRadialGradient(cx - centerR * .35, cy - centerR * .35, 0, cx, cy, centerR);
  centerGrad.addColorStop(0, 'rgba(255,255,255,.96)');
  centerGrad.addColorStop(.52, 'rgba(255,255,255,.58)');
  centerGrad.addColorStop(1, 'rgba(125,211,252,.42)');
  ctx.fillStyle = centerGrad;
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.beginPath();
  ctx.arc(cx, cy, centerR * .96, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,.82)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, centerR * .42, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,.72)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, centerR * .18, 0, Math.PI * 2);
  ctx.fillStyle = '#007aff';
  ctx.fill();
}

function lightenColor(hex, amount) {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, (num >> 16) + amount);
  const g = Math.min(255, ((num >> 8) & 0x00FF) + amount);
  const b = Math.min(255, (num & 0x0000FF) + amount);
  return `rgb(${r},${g},${b})`;
}

function hexToRgba(color, alpha) {
  if (color.startsWith('rgb')) {
    const parts = color.match(/\d+/g) || [255, 255, 255];
    return `rgba(${parts[0]},${parts[1]},${parts[2]},${alpha})`;
  }

  const num = parseInt(color.replace('#', ''), 16);
  const r = num >> 16;
  const g = (num >> 8) & 0x00FF;
  const b = num & 0x0000FF;
  return `rgba(${r},${g},${b},${alpha})`;
}

function getReadableTextColor(hex) {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#fff';
  const num = parseInt(clean, 16);
  const r = num >> 16;
  const g = (num >> 8) & 0x00FF;
  const b = num & 0x0000FF;
  const luminance = (r * 299 + g * 587 + b * 114) / 1000;
  return luminance > 168 ? '#111827' : '#fff';
}

// ==================== 计算奖项索引（基于权重） ====================
function pickPrizeIndex() {
  const totalWeight = prizes.reduce((sum, p) => sum + (p.weight || 1), 0);
  let rand = Math.random() * totalWeight;
  for (let i = 0; i < prizes.length; i++) {
    rand -= (prizes[i].weight || 1);
    if (rand <= 0) return i;
  }
  return prizes.length - 1;
}

// ==================== 旋转逻辑 ====================
function getWeightedCumAngles() {
  const totalWeight = prizes.reduce((s, p) => s + (p.weight || 1), 0);
  const cum = [];
  let sum = 0;
  for (let i = 0; i < prizes.length; i++) {
    const arc = (Math.PI * 2) * ((prizes[i].weight || 1) / totalWeight);
    cum.push({ cum: sum, arc });
    sum += arc;
  }
  return cum;
}

function findSectorByAngle(angle) {
  const cumA = getWeightedCumAngles();
  for (let i = 0; i < cumA.length; i++) {
    if (angle < cumA[i].cum + cumA[i].arc) return i;
  }
  return cumA.length - 1;
}

function startSpin() {
  if (isSpinning || prizes.length < 2) return;
  isSpinning = true;
  btnSpin.disabled = true;
  btnSpin.textContent = '旋转中...';

  targetPrizeIndex = pickPrizeIndex();
  const cumAngles = getWeightedCumAngles();
  const targetMid = cumAngles[targetPrizeIndex].cum + cumAngles[targetPrizeIndex].arc / 2;

  const targetAngle = -targetMid;
  const extraSpins = (3 + Math.floor(Math.random() * 3)) * Math.PI * 2;
  const finalTarget = targetAngle - extraSpins;

  let delta = finalTarget - currentAngle;
  while (delta > 0) delta -= Math.PI * 2;
  delta -= Math.PI * 2 * 2;

  const totalDelta = delta;
  const duration = 4000 + Math.random() * 1500;
  const startTime = performance.now();
  const startAngle = currentAngle;

  function animate(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3.5);
    currentAngle = startAngle + totalDelta * eased;
    drawWheel(currentAngle);

    if (progress < 1) {
      animationId = requestAnimationFrame(animate);
    } else {
      currentAngle = ((currentAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      isSpinning = false;
      animationId = null;
      btnSpin.disabled = false;
      btnSpin.textContent = '开始抽奖';

      const pointerPos = ((-currentAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const idx = findSectorByAngle(pointerPos);

      const won = prizes[idx];
      stats.total++;
      if (won.name !== '谢谢参与' && won.name !== '再来一次') stats.wins++;
      const coinReward = grantCoinReward(rollCoinReward(), won.name);
      saveStats(stats);
      updateStats();
      showResult(won, idx, () => feedPetWithPrize(won), coinReward);
      addHistory(won);
      launchConfetti();
    }
  }

  animationId = requestAnimationFrame(animate);
}
