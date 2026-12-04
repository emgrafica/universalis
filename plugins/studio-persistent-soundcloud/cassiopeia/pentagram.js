(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const paint = canvas.getContext('2d', { alpha: false });
  if (!paint) return;

  const profile = window.MU_IISA_PROFILES.find(entry => entry.profileId === 'iisa:avian:galericulata');
  const { palette, response } = profile.canonicalParameters;
  const luminous = response.luminousIndices.map(index => palette[index].hex);
  const colours = palette.map(sample => sample.hex);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const turnDistance = 265;
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const pulse = n => {
    const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return value - Math.floor(value);
  };

  const vertices = Array.from({ length: 5 }, (_, i) => {
    const angle = -Math.PI / 2 + i * Math.PI * 2 / 5;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  });
  // Reuse the five star positions from the Cassiopeia artwork's constellation mark.
  const stars = [[18, 24], [66, 66], [114, 36], [162, 70], [210, 12]].map(([x, y]) => ({
    x: (x - 114) / 96, y: (y - 41) / 96
  }));
  const grains = Array.from({ length: 3795 }, (_, i) => {
    const seed = i * 9;
    const side = i % vertices.length;
    const start = vertices[side], end = vertices[(side + 1) % vertices.length];
    // Sample the five equal triangles from the centre to each side, filling the polygon.
    const distance = Math.sqrt(pulse(seed));
    const across = pulse(seed + 1);
    // Each triangle disperses into its own fan. The outer limit follows the frame.
    const angle = -Math.PI / 2 + (side + pulse(seed + 2)) * Math.PI * 2 / vertices.length;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const reach = Math.sqrt(pulse(seed + 3)) / Math.max(Math.abs(dx), Math.abs(dy));
    return {
      x: lerp(start.x, end.x, across) * distance,
      y: lerp(start.y, end.y, across) * distance,
      depth: (pulse(seed + 4) - .5) * .13,
      drift: pulse(seed + 5) * Math.PI * 2,
      destinationX: dx * reach,
      destinationY: dy * reach,
      colour: colours[Math.floor(pulse(seed + 6) * colours.length)],
      opacity: .43 + pulse(seed + 7) * .54
    };
  });

  let width = 0, height = 0, dpr = 1, yaw = 0, pitch = 0, opening = 0;
  let frame = null, inView = false, previousTime = null, clock = 0;

  function draw() {
    if (!width || !height) return;
    paint.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint.globalAlpha = 1;
    paint.fillStyle = '#000';
    paint.fillRect(0, 0, width, height);
    const amount = ease(Math.min(1, Math.abs(opening) / turnDistance));
    const radius = Math.min(width * .43, height * .44);
    const centreX = width / 2, centreY = height / 2;
    const turn = yaw * (1 - amount), tilt = pitch * (1 - amount);
    const cosY = Math.cos(turn), sinY = Math.sin(turn), cosX = Math.cos(tilt), sinX = Math.sin(tilt);
    function project(x, y, z) {
      const tx = x * cosY + z * sinY;
      const tz = z * cosY - x * sinY;
      const ty = y * cosX - tz * sinX;
      const perspective = 1 / (1 + (y * sinX + tz * cosX) * .24);
      return [tx * perspective, ty * perspective];
    }
    const grainAlpha = lerp(1, .32, amount);
    const frameX = Math.max(0, centreX - 6), frameY = Math.max(0, centreY - 6);
    const count = Math.min(grains.length, Math.max(1000, Math.round(radius * 15)));
    for (let i = 0; i < count; i++) {
      const grain = grains[i];
      const [px, py] = project(grain.x, grain.y, grain.depth);
      const drift = Math.min(3, radius * (.012 + amount * .016));
      const x = lerp(px * radius, grain.destinationX * frameX, amount) + Math.sin(clock * .83 + grain.drift) * drift;
      const y = lerp(py * radius, grain.destinationY * frameY, amount) + Math.cos(clock * .69 + grain.drift) * drift;
      const left = Math.round(Math.max(0, Math.min(width - 2, centreX + x - 1)));
      const top = Math.round(Math.max(0, Math.min(height - 2, centreY + y - 1)));
      paint.fillStyle = grain.colour;
      paint.globalAlpha = grain.opacity * grainAlpha;
      paint.fillRect(left, top, 2, 2);
    }
    for (let i = 0; i < stars.length; i++) {
      const [px, py] = project(vertices[i].x, vertices[i].y, 0);
      const x = Math.round(centreX + lerp(px, stars[i].x, amount) * radius);
      const y = Math.round(centreY + lerp(py, stars[i].y, amount) * radius);
      const glitter = .65 + Math.sin(clock * (1.55 + i * .29) + i * 2.4) * .25;
      const glow = amount * glitter;
      const starSize = lerp(2, 6, amount);
      const half = starSize / 2;
      paint.fillStyle = luminous[i % luminous.length];
      paint.globalAlpha = .5 + glow * .5;
      paint.fillRect(x - half, y - half, starSize, starSize);
      paint.globalAlpha = glow * .75;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        paint.fillRect(x + dx * starSize - half, y + dy * starSize - half, starSize, starSize);
      }
      paint.fillStyle = '#fff';
      paint.globalAlpha = glow;
      paint.fillRect(x - half, y - half, starSize, starSize);
    }
    paint.globalAlpha = 1;
    canvas.dataset.formation = amount.toFixed(3);
  }

  function tick(now) {
    frame = null;
    if (!inView || document.hidden || reduced.matches) return;
    if (previousTime !== null) clock += Math.min(.05, (now - previousTime) / 1000);
    previousTime = now;
    draw();
    frame = requestAnimationFrame(tick);
  }
  function syncMotion() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = previousTime = null;
    draw();
    if (inView && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick);
  }
  function rotate(dx, dy) {
    opening = Math.max(-turnDistance, Math.min(turnDistance, opening + dx));
    yaw += dx * .006;
    pitch = Math.max(-1, Math.min(1, pitch + dy * .006));
    draw();
  }

  new ResizeObserver(([entry]) => {
    ({ width, height } = entry.contentRect);
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    draw();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncMotion();
  }).observe(canvas);
  document.addEventListener('visibilitychange', syncMotion);
  reduced.addEventListener('change', syncMotion);

  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== window.parent) return;
    const { type, x, y } = event.data || {};
    if (type === 'studio-portfolio-tile-turn' && Number.isFinite(x) && Number.isFinite(y)) rotate(x, y);
  });

  // Direct preview and keyboard use share the embedded card's drag behaviour.
  let drag;
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    rotate(event.clientX - drag.x, event.clientY - drag.y);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(name, () => { drag = null; });
  }
  canvas.addEventListener('keydown', event => {
    if (event.key === 'Home') {
      event.preventDefault();
      yaw = pitch = opening = 0;
      draw();
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      rotate(event.key === 'ArrowLeft' ? -16 : 16, 0);
    }
  });
  canvas.dataset.iisaProfile = profile.profileId;
})();
