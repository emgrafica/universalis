// Hero field: the studio mark's rings, drawn as slowly orbiting particles that lean
// towards the pointer. Stops when off screen; still when reduced motion is preferred.
(() => {
  'use strict';
  const canvas = document.querySelector('.hero-field');
  if (!canvas) return;
  const context = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const rings = [
    ['#e0381f', 27], ['#e85a1c', 25], ['#e7c22b', 23], ['#0da3ff', 21], ['#6d1a6e', 19],
    ['#1354c0', 17], ['#0b4d8c', 15], ['#0da3ff', 13], ['#06506e', 11],
  ];
  let width = 0, height = 0, scale = 1, particles = [], visible = true, frame = 0;
  const pointer = { x: 0, y: 0, active: false };

  function layout() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    scale = Math.min(width, height) / 64 * 0.92;
    const density = width < 640 ? 0.55 : 1;
    particles = [];
    for (const [colour, radius] of rings) {
      const count = Math.round(radius * 9 * density);
      for (let i = 0; i < count; i++) {
        particles.push({
          colour, radius,
          angle: (i / count) * Math.PI * 2 + Math.random() * 0.2,
          speed: (0.02 + Math.random() * 0.03) * (radius % 4 ? 1 : -1),
          wobble: Math.random() * Math.PI * 2,
          size: 1 + Math.random() * 1.6,
        });
      }
    }
    if (reduced.matches) draw(0);
  }

  function draw(time) {
    context.clearRect(0, 0, width, height);
    const cx = width / 2, cy = height / 2;
    const pull = pointer.active ? 1 : 0;
    for (const p of particles) {
      const angle = p.angle + (reduced.matches ? 0 : time * 0.0001 * p.speed * 10);
      const breathe = reduced.matches ? 0 : Math.sin(time * 0.0012 + p.wobble) * 0.5;
      const r = (p.radius + breathe) * scale;
      let x = cx + Math.cos(angle) * r;
      let y = cy + Math.sin(angle) * r * 0.96;
      if (pull) {
        const dx = pointer.x - x, dy = pointer.y - y;
        const distance = Math.hypot(dx, dy);
        const lean = Math.max(0, 1 - distance / 220) * 18;
        x += (dx / (distance || 1)) * lean;
        y += (dy / (distance || 1)) * lean;
      }
      context.globalAlpha = 0.7 + 0.3 * Math.sin(p.wobble + time * 0.002);
      context.fillStyle = p.colour;
      context.fillRect(x, y, p.size, p.size);
    }
    context.globalAlpha = 1;
    // Fade the field behind the headline.
    const veil = context.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * 0.6);
    veil.addColorStop(0, 'rgba(0,0,0,0.5)');
    veil.addColorStop(0.5, 'rgba(0,0,0,0.1)');
    veil.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = veil;
    context.fillRect(0, 0, width, height);
  }

  function loop(time) {
    frame = 0;
    if (!visible || reduced.matches) return;
    draw(time);
    frame = requestAnimationFrame(loop);
  }
  const start = () => { if (!frame && visible && !reduced.matches) frame = requestAnimationFrame(loop); };

  new ResizeObserver(layout).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; start(); }).observe(canvas);
  reduced.addEventListener('change', () => { layout(); start(); });
  addEventListener('pointermove', event => {
    const box = canvas.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
    pointer.active = true;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer.active = false; });
  layout();
  start();
})();
