// ==================== 柔和背景 ====================
const bgCanvas = document.getElementById('bgCanvas');
const bgCtx = bgCanvas.getContext('2d');
let stars = [];

function initStars() {
  const w = bgCanvas.width = window.innerWidth;
  const h = bgCanvas.height = window.innerHeight;
  stars = [];
  const count = Math.max(28, Math.min(70, Math.floor((w * h) / 26000)));
  const colors = ['rgba(0,122,255,.2)', 'rgba(175,82,222,.18)', 'rgba(255,45,85,.14)', 'rgba(52,199,89,.13)'];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 2.4 + .8,
      a: Math.random() * .28 + .18,
      speed: Math.random() * .012 + .004,
      phase: Math.random() * Math.PI * 2,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
}

function drawStars(time) {
  bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);

  const grd = bgCtx.createLinearGradient(0, 0, bgCanvas.width, bgCanvas.height);
  grd.addColorStop(0, '#f8fbff');
  grd.addColorStop(.55, '#eaf4ff');
  grd.addColorStop(1, '#fff4fb');
  bgCtx.fillStyle = grd;
  bgCtx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);

  const orbs = [
    [bgCanvas.width * .16, bgCanvas.height * .22, Math.max(bgCanvas.width, bgCanvas.height) * .34, 'rgba(0,122,255,.2)'],
    [bgCanvas.width * .86, bgCanvas.height * .16, Math.max(bgCanvas.width, bgCanvas.height) * .28, 'rgba(255,45,85,.16)'],
    [bgCanvas.width * .68, bgCanvas.height * .86, Math.max(bgCanvas.width, bgCanvas.height) * .32, 'rgba(52,199,89,.12)'],
  ];
  for (const [x, y, r, color] of orbs) {
    const orb = bgCtx.createRadialGradient(x, y, 0, x, y, r);
    orb.addColorStop(0, color);
    orb.addColorStop(1, 'rgba(255,255,255,0)');
    bgCtx.fillStyle = orb;
    bgCtx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);
  }

  for (const s of stars) {
    const flicker = Math.sin(time * s.speed + s.phase) * .22 + .78;
    bgCtx.globalAlpha = s.a * flicker;
    bgCtx.beginPath();
    bgCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    bgCtx.fillStyle = s.color;
    bgCtx.fill();
  }
  bgCtx.globalAlpha = 1;

  requestAnimationFrame(drawStars);
}

initStars();
requestAnimationFrame(drawStars);

window.addEventListener('resize', () => {
  initStars();
});
