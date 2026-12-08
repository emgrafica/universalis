// Meridian Hall demo: the source picker and a ring field that moves with the music.
// Runs once (it's in <head>) and sets itself up again after each in-place page change.
(() => {
  'use strict';
  const colours = ['#e0381f', '#e85a1c', '#e7c22b', '#0da3ff', '#6d1a6e', '#1354c0', '#0da3ff'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let canvas, context, particles = [], width = 0, height = 0, observer;

  function layout() {
    if (!canvas) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const scale = Math.min(width, height) / 64;
    particles = [];
    colours.forEach((colour, ring) => {
      const radius = 27 - ring * 2.4;
      const count = Math.round(radius * (width < 640 ? 5 : 8));
      for (let i = 0; i < count; i++) {
        particles.push({ colour, radius: radius * scale, angle: (i / count) * Math.PI * 2, speed: (ring % 2 ? 1 : -1) * (0.04 + Math.random() * 0.04), wobble: Math.random() * 6.28, size: 1 + Math.random() * 1.5 });
      }
    });
  }

  function draw(time) {
    requestAnimationFrame(draw);
    if (!context || !width) return;
    const level = window.UniversalisPlayer?.level ?? 0;
    context.clearRect(0, 0, width, height);
    const cx = width / 2, cy = height / 2;
    for (const p of particles) {
      const angle = p.angle + (reduced.matches ? 0 : time * 0.00006 * p.speed * (1 + level * 6));
      const push = 1 + level * 0.22 * Math.sin(p.wobble + time * 0.004);
      const r = p.radius * push;
      context.globalAlpha = 0.45 + 0.55 * level;
      context.fillStyle = p.colour;
      context.fillRect(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, p.size * (1 + level), p.size * (1 + level));
    }
    context.globalAlpha = 1;
  }

  function bindPage() {
    canvas = document.querySelector('.field');
    context = canvas?.getContext('2d');
    observer?.disconnect();
    if (canvas) {
      observer = new ResizeObserver(layout);
      observer.observe(canvas);
    }
    const form = document.querySelector('form.source');
    if (!form) return;
    const status = form.querySelector('.status');
    const play = value => {
      const result = window.UniversalisPlayer?.load(value);
      if (!result) return;
      status.textContent = result.ok ? 'Loaded. Press play in the player, then explore the site.' : result.error;
      for (const button of document.querySelectorAll('.presets button')) button.setAttribute('aria-pressed', String(button.dataset.source === value));
    };
    for (const button of document.querySelectorAll('.presets button')) button.addEventListener('click', () => play(button.dataset.source));
    form.addEventListener('submit', event => {
      event.preventDefault();
      play(form.source.value);
    });
  }

  addEventListener('universalis:navigate', event => { if (event.detail.phase === 'after') bindPage(); });
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', bindPage, { once: true });
  else bindPage();
  requestAnimationFrame(draw);
})();
