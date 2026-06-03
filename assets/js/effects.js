// ==================== 彩带特效 ====================
let confettiParticles = [];
let confettiAnimId = null;

function launchConfetti() {
  const w = confettiCanvas.width = window.innerWidth;
  const h = confettiCanvas.height = window.innerHeight;

  confettiParticles = [];
  const colors = ['#bae6fd','#ddd6fe','#fbcfe8','#bbf7d0','#fef3c7','#dbeafe','#ffffff','#e0f2fe'];

  // 爆裂喷射
  const burstX = w * .5 + (Math.random() - .5) * w * .3;
  const burstY = h * .35;

  for (let i = 0; i < 180; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 18 + 4;
    confettiParticles.push({
      x: burstX,
      y: burstY,
      vx: Math.cos(angle) * speed * (.5 + Math.random() * .8),
      vy: Math.sin(angle) * speed * (.3 + Math.random() * .6) - 4,
      size: Math.random() * 8 + 3,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * Math.PI * 2,
      rotV: (Math.random() - .5) * .4,
      life: 1,
      decay: .003 + Math.random() * .008,
      shape: Math.random() > .4 ? 'rect' : 'circle',
    });
  }

  // 追加小幅粒子雨
  for (let i = 0; i < 60; i++) {
    confettiParticles.push({
      x: Math.random() * w,
      y: -Math.random() * h * .3,
      vx: (Math.random() - .5) * 3,
      vy: Math.random() * 4 + 2,
      size: Math.random() * 5 + 2,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * Math.PI * 2,
      rotV: (Math.random() - .5) * .2,
      life: 1,
      decay: .002 + Math.random() * .005,
      shape: 'rect',
    });
  }

  if (confettiAnimId) cancelAnimationFrame(confettiAnimId);
  animateConfetti();
}

function animateConfetti() {
  ctxConfetti.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);

  let alive = false;
  for (const p of confettiParticles) {
    if (p.life <= 0) continue;
    alive = true;

    p.x += p.vx;
    p.vy += .15;
    p.y += p.vy;
    p.vx *= .99;
    p.rotation += p.rotV;
    p.life -= p.decay;

    ctxConfetti.save();
    ctxConfetti.translate(p.x, p.y);
    ctxConfetti.rotate(p.rotation);
    ctxConfetti.globalAlpha = Math.max(0, p.life);
    ctxConfetti.fillStyle = p.color;

    if (p.shape === 'rect') {
      ctxConfetti.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else {
      ctxConfetti.beginPath();
      ctxConfetti.arc(0, 0, p.size / 2, 0, Math.PI * 2);
      ctxConfetti.fill();
    }
    ctxConfetti.restore();
  }

  if (alive) {
    confettiAnimId = requestAnimationFrame(animateConfetti);
  } else {
    confettiAnimId = null;
    ctxConfetti.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  }
}

window.addEventListener('resize', () => {
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
});
