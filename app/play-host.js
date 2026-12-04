/* Universalis browser player (universalis.music/play).
 * Plays the part the iOS app plays: measures sound from the microphone or the listener's
 * own files with Web Audio, and drives the renderers through window.UniversalisNative.
 * Nothing is uploaded: audio, files and camera frames stay in this browser. */
(() => {
  'use strict';
  const Native = window.UniversalisNative;
  if (!Native || window.UniversalisPlay) return;

  const store = {
    get: (key, fallback) => {
      try { return JSON.parse(localStorage.getItem('universalis.' + key)) ?? fallback; } catch { return fallback; }
    },
    set: (key, value) => {
      try { localStorage.setItem('universalis.' + key, JSON.stringify(value)); } catch {}
    },
  };

  const collections = [
    { id: 'impressionism', title: 'Impressionism', detail: 'Light, colour and the open air' },
    { id: 'ukiyo-e', title: 'Japanese prints', detail: 'Ukiyo-e woodblock prints' },
    { id: 'landscape', title: 'Landscapes', detail: 'Fields, coasts and skies' },
    { id: 'still-life', title: 'Still life', detail: 'Flowers, fruit and objects' },
    { id: 'portraits', title: 'Portraits', detail: 'Faces across five centuries' },
    { id: 'pattern', title: 'Pattern and textile', detail: 'Weaving, ornament and design' },
  ];
  const scenes = [
    ['listen', 'Listening room'], ['cassiopeia', 'Cassiopeia'], ['expo-67', 'Expo ’67'],
    ['seasons', 'Seasons'], ['fieldnotes', 'Fieldnotes'], ['bearna', 'Bearna 1043'], ['about', 'About'],
  ];
  const icons = {
    off: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6m0-6 6 6"/>',
    listen: '<path d="M6 8.5a6 6 0 1 1 12 0c0 4-4 4.5-4 8a3 3 0 0 1-6 0"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0"/>',
    library: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    previous: '<path d="M19 20 9 12l10-8z"/><path d="M5 19V5"/>',
    play: '<path d="m6 3 14 9-14 9z"/>',
    pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
    next: '<path d="m5 4 10 8-10 8z"/><path d="M19 5v14"/>',
    camera: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3"/>',
    scenes: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    gallery: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5L5 20"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.6 14H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 7a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 3.6V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.6 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    exit: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
  };
  const svg = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
  const element = (tag, attributes = {}, html = '') => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    node.innerHTML = html;
    return node;
  };
  const escape = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // ---------- Controls ----------
  const bar = element('div', { class: 'up-bar', role: 'toolbar', 'aria-label': 'Universalis controls' });
  const button = (name, label, onClick) => {
    const control = element('button', { type: 'button', class: 'up-button', 'aria-label': label, title: label }, svg(name));
    control.addEventListener('click', onClick);
    bar.append(control);
    return control;
  };
  const sourceButton = button('off', 'Sound source: Off', () => toggleMenu(sourceMenu, sourceButton));
  const previousButton = button('previous', 'Previous track', () => skip(-1));
  const playButton = button('play', 'Play', () => togglePlayback());
  const nextButton = button('next', 'Next track', () => skip(1));
  const cameraButton = button('camera', 'Camera particles', () => Native.camera(!cameraActive));
  const scenesButton = button('scenes', 'Scenes', () => toggleMenu(scenesMenu, scenesButton));
  button('gallery', 'Gallery', () => openGallery());
  button('settings', 'Settings', () => settingsDialog.showModal());
  const fullButton = button('full', 'Full screen', () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  });
  if (!document.documentElement.requestFullscreen) fullButton.hidden = true;
  const exit = element('a', { class: 'up-button', href: '/account', 'aria-label': 'Your account', title: 'Your account' }, svg('exit'));
  bar.append(exit);

  const caption = element('p', { class: 'up-caption', 'aria-live': 'polite' });
  const hint = element('p', { class: 'up-hint', role: 'status' });
  const dock = element('div', { class: 'up-dock' });
  dock.append(hint, caption, bar);

  const menus = [];
  const menu = items => {
    const list = element('div', { class: 'up-menu', role: 'menu', hidden: '' });
    menus.push(list);
    for (const [value, label] of items) {
      const item = element('button', { type: 'button', role: 'menuitemradio', 'data-value': value }, escape(label));
      list.append(item);
    }
    return list;
  };
  const sourceMenu = menu([['off', 'Off'], ['listen', 'Listen'], ['library', 'My music']]);
  const scenesMenu = menu(scenes);
  function toggleMenu(list, anchor) {
    const open = list.hidden;
    for (const other of menus) other.hidden = true;
    if (!open) return;
    list.hidden = false;
    const box = anchor.getBoundingClientRect();
    list.style.left = Math.max(8, Math.min(innerWidth - list.offsetWidth - 8, box.left)) + 'px';
    list.querySelector('[aria-checked="true"]')?.focus() ?? list.querySelector('button')?.focus();
  }
  sourceMenu.addEventListener('click', event => {
    const value = event.target.closest('button')?.dataset.value;
    if (!value) return;
    sourceMenu.hidden = true;
    choose(value);
  });
  scenesMenu.addEventListener('click', event => {
    const value = event.target.closest('button')?.dataset.value;
    if (!value) return;
    scenesMenu.hidden = true;
    Native.go(value);
  });
  addEventListener('keydown', event => {
    if (event.key === 'Escape') for (const list of menus) list.hidden = true;
  });

  const files = element('input', { type: 'file', accept: 'audio/*', multiple: '', hidden: '' });
  dock.append(files);

  // ---------- Settings ----------
  const settings = {
    listen: store.get('listenStrength', 1),
    library: store.get('libraryStrength', 1),
    facing: store.get('cameraFacing', 'user'),
    seconds: store.get('artworkSeconds', 45),
  };
  const settingsDialog = element('dialog', { class: 'up-dialog', 'aria-label': 'Settings' }, `
    <form method="dialog">
      <h2>Settings</h2>
      <label>Listen strength <input type="range" name="listen" min="0.25" max="2" step="0.05"></label>
      <label>My music strength <input type="range" name="library" min="0.25" max="2" step="0.05"></label>
      <p class="up-note">How strongly sound moves the particles. Turn Listen down for a voice, up for a live set.</p>
      <label>Camera
        <select name="facing"><option value="user">Front</option><option value="environment">Back</option></select></label>
      <label>Each artwork <select name="seconds">
        ${[15, 30, 45, 60, 90, 120, 300].map(s => `<option value="${s}">${s} seconds</option>`).join('')}</select></label>
      <p class="up-note">Sound, your music files and camera frames stay in this browser. Nothing is recorded or uploaded.</p>
      <button value="close" class="up-primary">Done</button>
    </form>`);
  const form = settingsDialog.querySelector('form');
  form.listen.value = settings.listen;
  form.library.value = settings.library;
  form.facing.value = settings.facing;
  form.seconds.value = String(settings.seconds);
  form.addEventListener('input', () => {
    settings.listen = Number(form.listen.value);
    settings.library = Number(form.library.value);
    store.set('listenStrength', settings.listen);
    store.set('libraryStrength', settings.library);
  });
  form.addEventListener('change', () => {
    if (settings.facing !== form.facing.value) {
      settings.facing = form.facing.value;
      store.set('cameraFacing', settings.facing);
      Native.setCameraFacing(settings.facing);
    }
    const seconds = Number(form.seconds.value);
    if (seconds !== settings.seconds) {
      settings.seconds = seconds;
      store.set('artworkSeconds', seconds);
      startRotation();
    }
  });
  Native.setCameraFacing(settings.facing);

  // ---------- Gallery ----------
  const galleryDialog = element('dialog', { class: 'up-dialog up-gallery', 'aria-label': 'Gallery' });
  async function openGallery(collectionId) {
    const current = store.get('gallery', null)?.collection ?? null;
    if (!collectionId) {
      galleryDialog.innerHTML = `<form method="dialog"><h2>Gallery</h2>
        <button type="button" class="up-row" data-collection="">
          <strong>Studio particles</strong><span>Musica Universalis’ own particle art</span>${current ? '' : '<em>Showing</em>'}</button>
        <h3>The Art Institute of Chicago</h3>
        ${collections.map(c => `<button type="button" class="up-row" data-collection="${c.id}">
          <strong>${escape(c.title)}</strong><span>${escape(c.detail)}</span>${current === c.id ? '<em>Showing</em>' : ''}</button>`).join('')}
        <p class="up-note">Public-domain works, released by the museum under CC0.</p>
        <button value="close" class="up-secondary">Close</button></form>`;
      if (!galleryDialog.open) galleryDialog.showModal();
      return;
    }
    const collection = collections.find(c => c.id === collectionId);
    galleryDialog.innerHTML = `<form method="dialog"><h2>${escape(collection.title)}</h2><p class="up-note">Loading…</p>
      <button value="close" class="up-secondary">Close</button></form>`;
    try {
      const response = await fetch('/api/gallery/' + encodeURIComponent(collectionId));
      if (!response.ok) throw Error(String(response.status));
      const { works } = await response.json();
      if (!works.length) throw Error('empty');
      galleryDialog.innerHTML = `<form method="dialog"><h2>${escape(collection.title)}</h2>
        <div class="up-grid">${works.map(w => `<figure><img loading="lazy" alt="${escape(w.alt)}" src="${escape(w.thumbnail)}">
          <figcaption>${escape(w.caption)}</figcaption></figure>`).join('')}</div>
        <div class="up-actions"><button type="button" class="up-secondary" data-back>Back</button>
        <button type="button" class="up-primary" data-show>Show ${works.length} works</button></div></form>`;
      galleryDialog.querySelector('[data-show]').addEventListener('click', () => {
        store.set('gallery', { collection: collectionId, images: works.map(w => w.image) });
        reloadInPlace();
      });
    } catch {
      galleryDialog.innerHTML = `<form method="dialog"><h2>${escape(collection.title)}</h2>
        <p class="up-note">Couldn’t reach the Art Institute. Check your connection and try again.</p>
        <div class="up-actions"><button type="button" class="up-secondary" data-back>Back</button>
        <button value="close" class="up-primary">Close</button></div></form>`;
    }
  }
  galleryDialog.addEventListener('click', event => {
    const row = event.target.closest('[data-collection]');
    if (row) {
      if (!row.dataset.collection) {
        store.set('gallery', null);
        reloadInPlace();
      } else {
        void openGallery(row.dataset.collection);
      }
    }
    if (event.target.closest('[data-back]')) void openGallery();
  });
  function reloadInPlace() {
    try { sessionStorage.setItem('universalis.skipIntroduction', '1'); } catch {}
    location.reload();
  }

  let rotation;
  function startRotation() {
    clearInterval(rotation);
    const images = store.get('gallery', null)?.images ?? [];
    if (images.length > 1) rotation = setInterval(() => Native.nextArtwork(), Math.max(15, settings.seconds) * 1000);
  }
  startRotation();

  // ---------- Audio ----------
  let context, analyser, samples, micStream, micNode, mediaNode;
  let source = 'off';
  let level = 0;
  let last = 0;
  let queue = [];
  let index = 0;
  const audio = new Audio();
  audio.preload = 'auto';

  function ensureContext() {
    if (!context) {
      context = new (window.AudioContext || window.webkitAudioContext)();
      analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      samples = new Float32Array(analyser.fftSize);
    }
    if (context.state === 'suspended') void context.resume();
  }

  async function listen() {
    if (!navigator.mediaDevices?.getUserMedia) return showHint('This browser can’t use the microphone.');
    ensureContext();
    let stream;
    try {
      // No echo cancellation or gain control: we want the music, not a voice call.
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false,
      });
    } catch (error) {
      return showHint(error?.name === 'NotAllowedError'
        ? 'Allow microphone access for universalis.music to use Listen.'
        : 'The microphone couldn’t start.');
    }
    stopSources();
    micStream = stream;
    micNode = context.createMediaStreamSource(stream);
    micNode.connect(analyser);
    setSource('listen');
    showHint('Listening. Play music in any app or on a speaker nearby.');
  }

  function playLibrary(start = 0) {
    if (!queue.length) {
      files.click();
      return;
    }
    ensureContext();
    if (!mediaNode) {
      mediaNode = context.createMediaElementSource(audio);
      mediaNode.connect(context.destination);
    }
    stopSources();
    mediaNode.connect(analyser);
    index = (start + queue.length) % queue.length;
    URL.revokeObjectURL(audio.src);
    audio.src = URL.createObjectURL(queue[index]);
    void audio.play().catch(() => showHint('That file couldn’t be played.'));
    setSource('library');
  }

  function stopSources() {
    micStream?.getTracks().forEach(track => track.stop());
    micStream = undefined;
    try { micNode?.disconnect(); } catch {}
    micNode = undefined;
    try { mediaNode?.disconnect(analyser); } catch {}
    audio.pause();
  }

  function choose(value) {
    if (value === 'listen') void listen();
    else if (value === 'library') playLibrary(index);
    else {
      stopSources();
      setSource('off');
    }
  }

  function setSource(value) {
    source = value;
    Native.setActive(value !== 'off');
    sourceButton.innerHTML = svg(value);
    sourceButton.setAttribute('aria-label', 'Sound source: ' + { off: 'Off', listen: 'Listen', library: 'My music' }[value]);
    for (const item of sourceMenu.querySelectorAll('button')) item.setAttribute('aria-checked', String(item.dataset.value === value));
    for (const control of [previousButton, playButton, nextButton]) control.hidden = value !== 'library';
    updateCaption();
  }

  function togglePlayback() {
    if (source !== 'library') return;
    if (audio.paused) void audio.play();
    else audio.pause();
  }
  function skip(offset) {
    if (source === 'library' && queue.length) playLibrary(index + offset);
  }
  audio.addEventListener('play', () => { playButton.innerHTML = svg('pause'); playButton.setAttribute('aria-label', 'Pause'); });
  audio.addEventListener('pause', () => { playButton.innerHTML = svg('play'); playButton.setAttribute('aria-label', 'Play'); });
  audio.addEventListener('ended', () => skip(1));

  files.addEventListener('change', () => {
    const picked = [...files.files].filter(file => file.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|flac|ogg|opus)$/i.test(file.name));
    files.value = '';
    if (!picked.length) return;
    queue = picked;
    playLibrary(0);
  });

  function updateCaption() {
    const file = source === 'library' ? queue[index] : undefined;
    caption.textContent = file ? file.name.replace(/\.[^.]+$/, '') : '';
  }
  audio.addEventListener('loadedmetadata', updateCaption);

  // Same response as the app: fast attack, slower release.
  function tick(now) {
    requestAnimationFrame(tick);
    if (source === 'off' || !analyser) return;
    const elapsed = Math.min(0.1, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    analyser.getFloatTimeDomainData(samples);
    let sum = 0;
    for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
    const rms = Math.sqrt(sum / samples.length);
    const gain = source === 'listen' ? 7 : 4;
    const strength = source === 'listen' ? settings.listen : settings.library;
    const target = Math.min(1, Math.max(0, (rms - 0.006) * gain * strength));
    const time = target > level ? 0.026 : 0.115;
    level += (target - level) * (1 - Math.exp(-elapsed / time));
    if (level < 0.0005) level = 0;
    Native.setLevel(level);
  }
  requestAnimationFrame(tick);

  // ---------- Camera, scenes, page messages ----------
  let cameraActive = false;
  let cameraWanted = false;
  let cameraAskedAt = 0;
  cameraButton.addEventListener('click', () => {
    cameraWanted = !cameraActive;
    cameraAskedAt = Date.now();
  }, { capture: true });
  addEventListener('universalis:native', event => {
    const message = event.detail || {};
    if (message.type === 'camera') {
      if (!message.active && cameraWanted && Date.now() - cameraAskedAt < 20000) {
        showHint('The camera didn’t start. Allow camera access for universalis.music and try again.');
      }
      cameraActive = Boolean(message.active);
      if (!cameraActive) cameraWanted = false;
      cameraButton.setAttribute('aria-pressed', String(cameraActive));
      cameraButton.setAttribute('aria-label', cameraActive ? 'Stop camera particles' : 'Camera particles');
    }
    if (message.type === 'route' || message.type === 'ready') markScene(message.route);
  });
  function markScene(route = location.hash.slice(1) || 'listen') {
    for (const item of scenesMenu.querySelectorAll('button')) item.setAttribute('aria-checked', String(item.dataset.value === route));
  }
  addEventListener('hashchange', () => markScene());
  markScene();

  // ---------- Hints and auto-hide ----------
  let hintTimer;
  function showHint(text) {
    clearTimeout(hintTimer);
    hint.textContent = text;
    hint.classList.add('up-visible');
    hintTimer = setTimeout(() => hint.classList.remove('up-visible'), 4500);
  }
  let hideTimer;
  function reveal() {
    document.body.classList.remove('up-idle');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (document.querySelector('dialog[open]') || menus.some(m => !m.hidden)) return reveal();
      if (dock.contains(document.activeElement)) return reveal();
      document.body.classList.add('up-idle');
    }, 5000);
  }
  for (const type of ['pointermove', 'pointerdown', 'keydown']) addEventListener(type, reveal, { passive: true });

  document.body.append(dock, ...menus, settingsDialog, galleryDialog);
  setSource('off');
  reveal();
  try {
    if (sessionStorage.getItem('universalis.skipIntroduction')) {
      sessionStorage.removeItem('universalis.skipIntroduction');
      setTimeout(() => Native.skipIntroduction(), 300);
    }
  } catch {}

  window.UniversalisPlay = Object.freeze({ choose, openGallery });
})();
