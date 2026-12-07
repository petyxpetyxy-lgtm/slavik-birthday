/* ============================================================
   SLAVIK — PRIVATE CELEBRATION
   slider splits the portrait from the shoulders, reveals the
   second shot, pulls out the @vabuc window. fully reversible.
   ============================================================ */

(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const card = $('card');
  const slider = $('slider');
  const rail = $('sliderRail');
  const fill = $('sliderFill');
  const thumb = $('sliderThumb');
  const pct = $('sliderPct');
  const sliderLabel = $('sliderLabel');
  const halfL = $('halfL');
  const halfR = $('halfR');
  const seam = $('seam');
  const tagSnow = $('tagSnow');
  const tagAlt = $('tagAlt');
  const pullWindow = $('pullWindow');
  const underImg = document.querySelector('.photo-under img');
  const stage = $('photoStage');
  const goBtn = $('goBtn');
  const soundBtn = $('soundBtn');
  const soundLabel = $('soundLabel');
  const song = $('song');
  const canvas = $('sky');
  const ctx = canvas.getContext('2d');

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- state ---------------- */

  let target = 0;
  let value = 0;
  let dragging = false;
  let autoTween = null;
  let soundWanted = true;
  let lastGoOpen = null;

  /* ---------------- audio ---------------- */

  function renderSound() {
    const on = !song.paused && !song.ended;
    soundBtn.classList.toggle('is-playing', on);
    soundBtn.setAttribute('aria-pressed', String(on));
    soundLabel.textContent = on ? 'звук вкл' : 'звук выкл';
  }

  function playSong() {
    const p = song.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }

  function toggleSound() {
    if (song.paused) {
      soundWanted = true;
      playSong();
    } else {
      soundWanted = false;
      song.pause();
    }
    renderSound();
  }

  function nudgeSound() {
    if (soundWanted && song.paused) playSong();
  }

  song.volume = 0.55;
  song.addEventListener('play', renderSound);
  song.addEventListener('pause', renderSound);
  soundBtn.addEventListener('click', toggleSound);

  // browsers block autoplay: let the first tap anywhere unlock the soundtrack
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#soundBtn')) return;
    nudgeSound();
  }, { passive: true });
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('#soundBtn')) return;
    nudgeSound();
  });

  /* ---------------- render ---------------- */

  function render() {
    const p = value;
    const narrow = window.innerWidth <= 900;

    const shift = p * (narrow ? 26 : 50);
    const lift = p * (narrow ? 2 : 5);
    const rot = p * (narrow ? 4.5 : 8);
    const fade = 1 - smooth(0.5, 0.9, p);

    halfL.style.transform =
      `translate3d(${-shift}%, ${-lift}%, 0) rotate(${-rot}deg) scale(${1 - p * 0.05})`;
    halfR.style.transform =
      `translate3d(${shift}%, ${lift}%, 0) rotate(${rot}deg) scale(${1 - p * 0.05})`;
    halfL.style.opacity = String(fade);
    halfR.style.opacity = String(fade);

    const underScale = 1.12 - 0.12 * easeInOut(clamp(p * 1.15, 0, 1));
    underImg.style.transform = `scale(${underScale})`;

    const seamIn = smooth(0.015, 0.08, p);
    const seamOut = 1 - smooth(0.68, 0.95, p);
    seam.style.opacity = String(seamIn * seamOut * 0.95);
    seam.style.transform = `scaleY(${seamIn})`;

    tagSnow.style.opacity = String(1 - smooth(0.06, 0.28, p));
    tagAlt.style.opacity = String(smooth(0.4, 0.72, p));

    const w = smooth(0.4, 0.9, p);
    pullWindow.style.opacity = String(w);
    pullWindow.style.transform =
      `translate3d(${(1 - w) * 38}px, ${(1 - w) * 14}px, 0) scale(${0.94 + w * 0.06}) rotate(${(1 - w) * -2}deg)`;

    fill.style.height = `${p * 100}%`;
    thumb.style.bottom = `${p * 100}%`;
    pct.textContent = String(Math.round(p * 100)).padStart(2, '0');

    if (p < 0.06) sliderLabel.textContent = 'потяни вверх';
    else if (p > 0.94) sliderLabel.textContent = 'верни вниз';
    else if (p < 0.5) sliderLabel.textContent = 'фото делится';
    else sliderLabel.textContent = 'почти открыто';

    slider.setAttribute('aria-valuenow', String(Math.round(p * 100)));
    slider.setAttribute('aria-valuetext',
      p < 0.05 ? 'фото закрыто'
        : p > 0.95 ? 'фото открыто полностью'
          : 'фото раздвинуто на ' + Math.round(p * 100) + ' процентов');

    const goOpen = value > 0.9;
    if (goOpen !== lastGoOpen) {
      lastGoOpen = goOpen;
      goBtn.innerHTML = goOpen
        ? 'вернуть <span aria-hidden="true">↖</span>'
        : 'погнали <span aria-hidden="true">↗</span>';
    }
  }

  /* ---------------- smooth loop ---------------- */

  let last = performance.now();

  function tick(now) {
    const dt = Math.min(64, now - last);
    last = now;

    if (autoTween) {
      const t = clamp((now - autoTween.start) / autoTween.dur, 0, 1);
      target = autoTween.from + (autoTween.to - autoTween.from) * easeInOut(t);
      if (t >= 1) autoTween = null;
    }

    const k = reduceMotion ? 1 : 0.16;
    value += (target - value) * k;
    if (Math.abs(target - value) < 0.0004) value = target;

    render();
    drawSky(dt, now);
    window.requestAnimationFrame(tick);
  }

  /* ---------------- slider ---------------- */

  function pointToProgress(clientY) {
    const r = rail.getBoundingClientRect();
    return clamp((r.bottom - clientY) / r.height, 0, 1);
  }

  function onDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    dragging = true;
    autoTween = null;
    slider.classList.add('is-dragging');
    target = pointToProgress(e.clientY);
    nudgeSound();
    try { slider.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  }

  function onMove(e) {
    if (!dragging) return;
    target = pointToProgress(e.clientY);
    e.preventDefault();
  }

  function onUp() {
    if (!dragging) return;
    dragging = false;
    slider.classList.remove('is-dragging');
  }

  slider.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  slider.addEventListener('wheel', (e) => {
    e.preventDefault();
    autoTween = null;
    target = clamp(target - e.deltaY * 0.0011, 0, 1);
  }, { passive: false });

  slider.addEventListener('keydown', (e) => {
    const step = 0.06;
    let handled = true;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') target = clamp(target + step, 0, 1);
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') target = clamp(target - step, 0, 1);
    else if (e.key === 'Home') target = 0;
    else if (e.key === 'End') target = 1;
    else handled = false;
    if (handled) { autoTween = null; nudgeSound(); e.preventDefault(); }
  });

  /* ---------------- cta ---------------- */

  goBtn.addEventListener('click', () => {
    nudgeSound();
    const to = value > 0.9 ? 0 : 1;
    autoTween = { from: target, to, start: performance.now(), dur: to === 1 ? 3000 : 2400 };
  });

  /* ---------------- cursor glow ---------------- */

  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
    card.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
  });

  /* ---------------- sky: stars + slow snow ---------------- */

  let W = 0;
  let H = 0;
  let dpr = 1;
  let stars = [];
  let flakes = [];
  let skyReady = false;

  function makeSky() {
    const rect = card.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, Math.round(rect.width));
    H = Math.max(1, Math.round(rect.height));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const starCount = clamp(Math.round((W * H) / 14000), 40, 130);
    stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * W,
      y: Math.random() * H * 0.92,
      r: Math.random() * 1.1 + 0.25,
      a: Math.random() * 0.45 + 0.12,
      f: Math.random() * 0.0016 + 0.0004,
      ph: Math.random() * Math.PI * 2
    }));

    const flakeCount = clamp(Math.round(W / 34), 14, 38);
    flakes = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.5 + 0.5,
      s: Math.random() * 0.018 + 0.007,
      ph: Math.random() * Math.PI * 2,
      drift: Math.random() * 0.4 + 0.12,
      a: Math.random() * 0.4 + 0.18
    }));

    skyReady = true;
  }

  function drawSky(dt, now) {
    if (!skyReady) return;
    ctx.clearRect(0, 0, W, H);

    for (const s of stars) {
      const tw = reduceMotion ? 1 : 0.62 + 0.38 * Math.sin(now * s.f + s.ph);
      ctx.beginPath();
      ctx.fillStyle = `rgba(214, 231, 255, ${(s.a * tw).toFixed(3)})`;
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const f of flakes) {
      if (!reduceMotion) {
        f.y += f.s * dt;
        f.x += Math.sin(now * 0.00035 + f.ph) * f.drift * 0.08;
        if (f.y - f.r > H) { f.y = -4; f.x = Math.random() * W; }
        if (f.x < -4) f.x = W + 4;
        if (f.x > W + 4) f.x = -4;
      }
      ctx.beginPath();
      ctx.fillStyle = `rgba(236, 244, 255, ${f.a.toFixed(3)})`;
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  new ResizeObserver(() => { makeSky(); }).observe(card);

  /* ---------------- init ---------------- */

  makeSky();
  render();
  renderSound();
  requestAnimationFrame(tick);

  const ready = () => setTimeout(() => card.classList.add('is-ready'), 120);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(ready);
    setTimeout(ready, 900);
  } else {
    ready();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !song.paused) song.pause();
  });
})();
