import { wrap } from './settings.js';

const turn = Math.PI * 2;
const tilt = -0.2;
const cos = Math.cos(tilt);
const sin = Math.sin(tilt);

export function createOrbit(canvas, onSeek) {
  const ctx = canvas.getContext('2d');
  let pointer = null;
  const bounds = () => {
    const { width, height } = canvas.getBoundingClientRect();
    return { width, height, radiusX: width * 0.375, radiusY: height * 0.30 };
  };
  function point(angle, { width, height, radiusX, radiusY }) {
    const x = radiusX * Math.cos(angle);
    const y = radiusY * Math.sin(angle);
    return [width / 2 + x * cos - y * sin, height / 2 + x * sin + y * cos];
  }
  function seek(event) {
    const box = canvas.getBoundingClientRect();
    const { width, height, radiusX, radiusY } = bounds();
    const x = event.clientX - box.left - width / 2;
    const y = event.clientY - box.top - height / 2;
    if (Math.hypot(x, y) < 6) return;
    const angle = Math.atan2((-x * sin + y * cos) / radiusY, (x * cos + y * sin) / radiusX);
    onSeek(wrap(angle / turn * 4, 4));
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer !== null) return;
    canvas.focus({ preventScroll: true });
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    seek(event);
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId === pointer) seek(event);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(name, event => {
      if (pointer === event.pointerId) pointer = null;
    });
  }

  function orb(x, y, radius, phase, light, isSun) {
    const shell = window.MUOrb;
    ctx.fillStyle = isSun ? '#151515' : '#101010';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, turn);
    ctx.fill();
    const count = shell.count(radius, isSun ? 3 : 5);
    for (let i = 0; i < count; i++) {
      const p = shell.point(shell.index(i), phase, 1);
      if (p.z < 0) continue;
      const projected = shell.project(p);
      const illumination = p.x * light[0] - p.y * light[1] + p.z * 0.35;
      ctx.fillStyle = isSun ? '#f5f5f5' : illumination >= 0 ? '#dedede' : '#777';
      ctx.fillRect(Math.round(x + projected.x * radius), Math.round(y + projected.y * radius), 1, 1);
    }
  }

  return {
    draw(phase, time) {
      const box = bounds();
      if (!box.width || !box.height) return;
      const pixelRatio = Math.min(2, devicePixelRatio || 1);
      const size = [Math.round(box.width * pixelRatio), Math.round(box.height * pixelRatio)];
      if (canvas.width !== size[0] || canvas.height !== size[1]) {
        [canvas.width, canvas.height] = size;
      }
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.clearRect(0, 0, box.width, box.height);
      ctx.strokeStyle = '#686868';
      ctx.beginPath();
      ctx.ellipse(box.width / 2, box.height / 2, box.radiusX, box.radiusY, tilt, 0, turn);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const [x, y] = point(i * turn / 4, box);
        ctx.fillStyle = '#c5c5c5';
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
      const [x, y] = point(phase / 4 * turn, box);
      const dx = box.width / 2 - x;
      const dy = box.height / 2 - y;
      const d = Math.hypot(dx, dy);
      orb(box.width / 2, box.height / 2, Math.min(18, box.height * 0.22), time, [0, 0], true);
      orb(x, y, 9, time, [dx / d, dy / d], false);
    }
  };
}
