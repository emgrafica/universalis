import { settings, assets, seasons, anchors, seasonAt, solarGeometry, wrap } from './settings.js';
import { createRenderer, loadImage } from './renderer.js?v=1.1.25';
import { createOrbit } from './orbit.js?v=1.1.20';

const byId = id => document.getElementById(id);
const stage = document.querySelector('.stage');
const status = document.querySelector('.status');
const canvas = document.querySelector('.landscape');
const poster = document.querySelector('.poster');
const controls = document.querySelector('.console');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const play = byId('play');
const editorToggle = byId('editor-toggle');
const editorPanel = byId('artwork-editor');
const fullscreenButton = byId('artwork-fullscreen');
const canExpand = document.documentElement.classList.contains('fullscreen-embed');
let fullscreenExpanded = false;
const meter = byId('phase');
const waveform = meter.parentElement;
const drawTimeline = createTimeline(waveform);
const mode = byId('mode');
const strength = byId('strength');
const speed = byId('speed');
const ambient = byId('ambient');
const rotate = byId('rotate');
const orbitCanvas = byId('orbit');
const light = byId('sunlight');
const name = byId('season-readout');
const anchorsButtons = [...document.querySelectorAll('[data-season]')];
const orbit = createOrbit(orbitCanvas, seek);

let renderer;
let photos;
let seasonsReady = false;
let phase = 0;
let running = !motion.matches;
let visible = false;
let time = 0;
let yaw = 0;
let pitch = 0;
let zoom = 1;
let frame = null;
let previous = null;
let paintedSeason = null;
let paintedLabel = '';
let renderedStats = '';
let drag;
let recovery = 0;
const audioHost = (() => {
  try {
    if (window.parent.location.origin === location.origin) return window.parent;
  } catch {
    // Cross-origin embeds can play the landscape without a host audio response.
  }
  return window;
})();
document.querySelector('.embed-links').addEventListener('click', event => {
  const link = event.target.closest('a[target="_top"]');
  const player = audioHost.StudioSoundCloudPlayer;
  if (audioHost === window || !link || link.origin !== location.origin ||
      event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
      !audioHost.document.body.classList.contains('dynamic-mode') ||
      !player?.getState().playing) return;
  event.preventDefault();
  const navigation = audioHost.document.createElement('a');
  navigation.href = link.href;
  audioHost.document.body.append(navigation);
  navigation.click();
  navigation.remove();
});

let audioLevel = 0;
const audioToggle = byId('artwork-audio');
const audioPanel = byId('artwork-audio-sources');
let unmountAudioControls;

function mountAudioControls() {
  const player = audioHost.StudioSoundCloudPlayer;
  if (unmountAudioControls || !player?.mountAudioControls) return;
  unmountAudioControls = player.mountAudioControls(audioToggle, audioPanel);
  audioToggle.hidden = false;
}

function syncAudioResponse() {
  audioLevel = motion.matches ? 0 : (audioHost.MUAudioResponse?.displacement() ?? 0);
  schedule();
}

function connectAudioResponse() {
  audioHost.addEventListener('mu-audio-response', syncAudioResponse);
  audioHost.addEventListener('mu-player-ready', mountAudioControls);
  syncAudioResponse();
  mountAudioControls();
}
connectAudioResponse();
addEventListener('pageshow', connectAudioResponse);
addEventListener('pagehide', () => {
  audioHost.removeEventListener('mu-player-ready', mountAudioControls);
  audioHost.removeEventListener('mu-audio-response', syncAudioResponse);
  unmountAudioControls?.();
  unmountAudioControls = undefined;
});

function createTimeline(surface) {
  const visual = surface.querySelector('canvas');
  const ctx = visual.getContext('2d');
  if (!ctx) return () => {};
  const forcedColors = matchMedia('(forced-colors: active)');
  const syncScrubbing = () => surface.toggleAttribute('data-scrubbable', !forcedColors.matches);
  forcedColors.addEventListener('change', syncScrubbing);
  syncScrubbing();

  // Seasonal swatches selected from the artwork's IISA Phasianus profile.
  const swatches = ['#E6C429', '#FF420D', '#C62D1C', '#0DA3FF'];
  let width = 0;
  let height = 0;
  let fraction = 0;
  let bars;
  let gradient;

  function paintTimeline() {
    if (!bars) return;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = gradient;
    ctx.globalAlpha = 0.48;
    ctx.fill(bars);
    ctx.globalAlpha = 1;
    if (!fraction) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width * fraction, height);
    ctx.clip();
    ctx.clearRect(0, 0, width, height);
    ctx.fill(bars);
    ctx.restore();
  }

  new ResizeObserver(([entry]) => {
    ({ width, height } = entry.contentRect);
    if (width < 1 || height < 1) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    visual.width = Math.round(width * scale);
    visual.height = Math.round(height * scale);
    ctx.setTransform(visual.width / width, 0, 0, visual.height / height, 0, 0);

    gradient = ctx.createLinearGradient(0, 0, width, 0);
    swatches.forEach((color, index) => gradient.addColorStop(index / swatches.length, color));
    gradient.addColorStop(1, swatches[0]);

    const count = Math.max(1, Math.floor(width / 3));
    const step = width / count;
    bars = new Path2D();
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      // Four rising and falling groups give the year a repeatable visual rhythm.
      const crest = Math.sin(t * Math.PI * 4) ** 2;
      const grain = 0.5 + 0.5 * Math.sin(t * 1739 + Math.cos(t * 277));
      const size = (height - 10) * (0.32 + 0.44 * crest + 0.24 * grain);
      bars.rect(i * step, (height - size) / 2, Math.max(1, step - 1), size);
    }
    surface.classList.add('waveform-ready');
    paintTimeline();
  }).observe(surface);

  return progress => {
    if (progress === fraction) return;
    fraction = progress;
    paintTimeline();
  };
}

function schedule() {
  if (frame === null && visible && !document.hidden && photos) frame = requestAnimationFrame(paint);
}

function syncPlay() {
  const label = running ? 'Pause seasonal cycle' : 'Play seasonal cycle';
  play.title = label;
  play.setAttribute('aria-label', label);
  play.toggleAttribute('data-playing', running);
}

function seek(value) {
  phase = value === 4 ? 4 : wrap(value, 4);
  running = false;
  syncPlay();
  schedule();
}

function syncReadouts() {
  meter.value = phase;
  drawTimeline(phase / 4);
  const season = seasonAt(phase);
  if (paintedSeason !== season) {
    name.textContent = seasons[season];
    paintedSeason = season;
    for (const [index, button] of anchorsButtons.entries()) {
      button.setAttribute('aria-pressed', String(index === season));
    }
  }
  const inBetween = phase % 1;
  const description = inBetween < 0.015 ? seasons[season] + ', ' + anchors[season] :
    seasons[season] + ' towards ' + seasons[(season + 1) % 4] + ', ' + Math.floor(inBetween * 100) + '%';
  if (paintedLabel !== description) {
    paintedLabel = description;
    meter.setAttribute('aria-valuetext', description);
    orbitCanvas.setAttribute('aria-valuetext', description);
    orbitCanvas.setAttribute('aria-valuenow', Math.floor(phase * 90));
  }
  const { noon, daylight } = solarGeometry(phase);
  const minutes = Math.round(daylight * 60);
  const stats = noon.toFixed(1) + '° noon sun · ' + Math.floor(minutes / 60) + ' h ' +
    String(minutes % 60).padStart(2, '0') + ' m daylight';
  if (renderedStats !== stats) {
    light.textContent = stats;
    renderedStats = stats;
  }
}

function announceReady() {
  if (!document.documentElement.classList.contains('embed') || stage.dataset.announced) return;
  stage.dataset.announced = 'yes';
  window.parent.postMessage({ type: 'leic-seasons-ready' }, location.origin);
}

function paint(now) {
  frame = null;
  const dt = previous === null ? 0 : Math.min(0.08, (now - previous) / 1000);
  previous = now;
  if (running) {
    if (seasonsReady) phase = wrap(phase + dt / settings.secondsPerSeason, 4);
    if (!motion.matches && ambient.checked) time += dt * Number(speed.value);
    if (!motion.matches && rotate.checked && !drag) yaw += dt * 0.16;
  }
  syncReadouts();
  if (!editorPanel.hidden) orbit.draw(phase, time);
  if (renderer) {
    const box = canvas.getBoundingClientRect();
    if (box.width > 0 && box.height > 0) {
      const scale = Math.min(devicePixelRatio || 1,
        settings.maxDrawingWidth / box.width, settings.maxDrawingHeight / box.height);
      const width = Math.max(1, Math.round(box.width * scale));
      const height = Math.max(1, Math.round(box.height * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      renderer.draw({ mode: mode.value, phase, time, yaw, pitch, zoom, audioLevel, audioClock: now / 1000, fullWidth: fullscreenExpanded,
        strength: ambient.checked && !motion.matches ? Number(strength.value) : 0 });
      stage.classList.add('ready');
      stage.classList.remove('fallback');
      announceReady();
    }
  } else {
    const season = seasonAt(phase);
    if (poster.dataset.season !== String(season)) {
      poster.src = photos[season].src;
      poster.dataset.season = season;
    }
    if (mode.disabled) {
      stage.classList.add('fallback');
      announceReady();
    }
  }
  if (running || (renderer && audioLevel && canRotate())) schedule();
  else previous = null;
}

function setEditorOpen(open) {
  editorPanel.hidden = !open;
  editorToggle.setAttribute('aria-expanded', String(open));
  schedule();
}

editorToggle.addEventListener('click', () => setEditorOpen(editorPanel.hidden));
if (canExpand) {
  function toggleFullscreen() {
    window.parent.postMessage({ type: 'leic-toggle-artwork-fullscreen' }, location.origin);
  }

  fullscreenButton.addEventListener('click', toggleFullscreen);
  addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== location.origin ||
        event.data?.type !== 'leic-artwork-fullscreen-state') return;
    const entering = !fullscreenExpanded && event.data.expanded === true;
    fullscreenExpanded = event.data.expanded === true;
    if (entering && document.documentElement.classList.contains('case')) {
      if (editorPanel.contains(document.activeElement)) editorToggle.focus();
      setEditorOpen(false);
    }
    document.documentElement.classList.toggle('fullscreen-expanded', fullscreenExpanded);
    schedule();
    const label = fullscreenExpanded ? 'Exit full screen' : 'Full screen';
    fullscreenButton.title = label;
    fullscreenButton.setAttribute('aria-label', label);
    fullscreenButton.setAttribute('aria-pressed', String(fullscreenExpanded));
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && fullscreenExpanded) {
      window.parent.postMessage({ type: 'leic-exit-artwork-fullscreen' }, location.origin);
    }
  });
}
editorPanel.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  event.stopPropagation();
  setEditorOpen(false);
  editorToggle.focus();
});

play.addEventListener('click', () => {
  running = !running;
  previous = null;
  syncPlay();
  schedule();
});
meter.addEventListener('input', () => seek(Number(meter.value)));
function scrubWaveform(event) {
  const { left, width } = waveform.getBoundingClientRect();
  meter.value = String((event.clientX - left) / width * Number(meter.max));
  seek(Number(meter.value));
}
waveform.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || !waveform.hasAttribute('data-scrubbable')) return;
  event.preventDefault();
  waveform.setPointerCapture(event.pointerId);
  scrubWaveform(event);
});
waveform.addEventListener('pointermove', event => {
  if (waveform.hasPointerCapture(event.pointerId)) scrubWaveform(event);
});
waveform.addEventListener('pointerup', event => {
  if (waveform.hasPointerCapture(event.pointerId)) scrubWaveform(event);
});
for (const button of anchorsButtons) {
  button.addEventListener('click', () => seek(Number(button.dataset.season)));
}
orbitCanvas.addEventListener('keydown', event => {
  const changes = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
  if (event.key === 'Home' || event.key === 'End') {
    seek(event.key === 'Home' ? 0 : 3);
  } else if (changes[event.key]) {
    seek(phase + changes[event.key] * (event.shiftKey ? 1 : 1 / 36));
  } else return;
  event.preventDefault();
});
const canRotate = () => renderer && !['fit', 'fill'].includes(mode.value);
function resetView() {
  yaw = 0;
  pitch = 0;
  zoom = 1;
  schedule();
}
function updateMode() {
  canvas.toggleAttribute('data-draggable', Boolean(canRotate()));
  if (mode.value === 'depth' && yaw === 0 && pitch === 0) {
    yaw = -0.27;
    pitch = 0.13;
  }
  if (mode.value === 'cloud' || mode.value === 'iisa') {
    yaw = -0.06;
    pitch = 0.025;
    zoom = 1;
  }
  schedule();
  try { sessionStorage.setItem('leic-view', mode.value); } catch {}
}
mode.addEventListener('change', updateMode);
byId('reset').addEventListener('click', resetView);
addEventListener('studio-particle-preview-style', schedule);
for (const input of [strength, speed, ambient, rotate]) input.addEventListener('input', schedule);
canvas.addEventListener('pointerdown', event => {
  if (!canRotate() || event.button !== 0 || drag) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (event.pointerId !== drag?.id) return;
  yaw = drag.yaw + (event.clientX - drag.x) * 0.007;
  pitch = Math.min(1.54, Math.max(-1.54, drag.pitch + (event.clientY - drag.y) * 0.007));
  schedule();
});
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(name, event => { if (event.pointerId === drag?.id) drag = null; });
}
canvas.addEventListener('dblclick', resetView);
canvas.addEventListener('keydown', event => {
  if (!canRotate()) return;
  const step = event.shiftKey ? 0.25 : 0.1;
  switch (event.key) {
    case 'Home': resetView(); break;
    case 'ArrowLeft': yaw -= step; break;
    case 'ArrowRight': yaw += step; break;
    case 'ArrowUp': pitch = Math.max(-1.54, pitch - step); break;
    case 'ArrowDown': pitch = Math.min(1.54, pitch + step); break;
    case '+':
    case '=': zoom = Math.min(3, zoom + 0.1); break;
    case '-': zoom = Math.max(0.5, zoom - 0.1); break;
    default: return;
  }
  event.preventDefault();
  schedule();
});
motion.addEventListener('change', ({ matches }) => {
  if (matches) {
    running = false;
    syncPlay();
  }
  schedule();
});
const visibility = () => {
  if (document.hidden || !visible) {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    previous = null;
  } else schedule();
};
document.addEventListener('visibilitychange', visibility);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  visibility();
}).observe(document.querySelector('main'));
const resize = new ResizeObserver(schedule);
resize.observe(stage);
resize.observe(orbitCanvas);

async function initialiseRenderer() {
  const attempt = ++recovery;
  try {
    const ready = await createRenderer(canvas, photos[0]);
    if (attempt !== recovery) return;
    if (seasonsReady) ready.setSeasons(photos.slice(1));
    renderer = ready;
    status.hidden = seasonsReady;
    status.textContent = 'Loading the remaining seasons…';
    mode.disabled = false;
    updateMode();
  } catch (error) {
    if (attempt !== recovery) return;
    console.warn(error);
    status.hidden = false;
    status.textContent = 'Seasonal stills · particle views unavailable';
    mode.disabled = true;
  }
  schedule();
}
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  recovery++;
  renderer = null;
  stage.classList.remove('ready');
  status.hidden = false;
  status.textContent = 'Reloading particles…';
  mode.disabled = true;
  schedule();
});
canvas.addEventListener('webglcontextrestored', initialiseRenderer);

syncPlay();
mode.value = settings.initialMode;
strength.value = settings.initialStrength;
speed.value = settings.initialSpeed;
try {
  const saved = sessionStorage.getItem('leic-view');
  if (!document.documentElement.classList.contains('profile') &&
      [...mode.options].some(option => option.value === saved)) mode.value = saved;
} catch {}
try {
  photos = [await loadImage(assets[0])];
  const starting = initialiseRenderer();
  const remaining = await Promise.all(assets.slice(1).map(loadImage));
  renderer?.setSeasons(remaining);
  photos.push(...remaining);
  seasonsReady = true;
  controls.inert = false;
  await starting;
  if (renderer) status.hidden = true;
} catch (error) {
  console.warn(error);
  status.hidden = false;
  status.textContent = photos ? 'The remaining seasons could not be loaded.' : 'The seasonal images could not be loaded.';
}
