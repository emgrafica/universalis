/* Universalis native bridge.
 * Loaded only in the iOS renderer bundle (npm run build:ios). The app analyses audio
 * natively (microphone or the listener's own files) and drives the existing renderers
 * through MUAudioResponse, so no streaming service audio ever reaches the page. */
(() => {
  'use strict';
  if (window.UniversalisNative) return;
  const clamp = value => Math.max(0, Math.min(1, Number(value) || 0));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Messages go to the iOS app when present, and to the browser host (play-host.js) as events.
  const post = message => {
    try { window.webkit?.messageHandlers?.universalis?.postMessage(message); } catch {}
    dispatchEvent(new CustomEvent('universalis:native', { detail: message }));
  };

  let active = false;
  let level = 0;
  const original = window.MUAudioResponse;
  if (original) {
    // Renderers and companion scenes read displacement() on every frame.
    window.MUAudioResponse = Object.freeze({
      ...original,
      displacement: () => active ? level : original.displacement(),
    });
  }

  function setLevel(value) {
    const next = reduced.matches ? 0 : clamp(value);
    if (next === level) return;
    level = next < 0.0005 ? 0 : next;
    dispatchEvent(new Event('mu-audio-response'));
  }

  function setActive(value) {
    active = Boolean(value);
    if (!active) setLevel(0);
    else dispatchEvent(new Event('mu-audio-response'));
  }

  function click(selector) {
    const element = document.querySelector(selector);
    if (!element) return false;
    element.click();
    return true;
  }

  // Camera particles: the app chooses front or back; the renderer asks for video only.
  let facing = 'user';
  const media = navigator.mediaDevices;
  if (media?.getUserMedia) {
    const request = media.getUserMedia.bind(media);
    media.getUserMedia = constraints => {
      if (constraints?.video && typeof constraints.video === 'object') {
        constraints = { ...constraints, video: { ...constraints.video, facingMode: { ideal: facing } } };
      }
      return request(constraints);
    };
  }
  const cameraButton = () => document.querySelector('.mu-camera-toggle');
  const cameraOn = () => cameraButton()?.getAttribute('aria-pressed') === 'true';

  function camera(on) {
    const button = cameraButton();
    if (!button) return false;
    const toggle = () => {
      if (on) click('.mu-introduction button');
      if (Boolean(on) !== cameraOn()) cameraButton()?.click();
    };
    if (on && !cameraOn() && !/^#?listen$/.test(location.hash || '#listen')) {
      // Changing scene closes the camera, so start it once the listening room is showing.
      addEventListener('hashchange', () => setTimeout(toggle, 400), { once: true });
      go('listen');
    } else {
      toggle();
    }
    return true;
  }

  function setCameraFacing(value) {
    const next = value === 'environment' ? 'environment' : 'user';
    if (next === facing) return;
    facing = next;
    if (cameraOn()) { cameraButton().click(); cameraButton().click(); }
  }

  let reportedCamera = false;
  new MutationObserver(() => {
    const on = cameraOn();
    if (on === reportedCamera) return;
    reportedCamera = on;
    post({ type: 'camera', active: on });
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });

  function go(route) {
    const name = String(route || 'listen').replace(/[^a-z0-9-]/gi, '');
    if (location.hash !== '#' + name) location.hash = name;
  }

  window.UniversalisNative = Object.freeze({
    version: 2,
    setLevel,
    setActive,
    go,
    camera,
    setCameraFacing,
    nextArtwork: () => click('.ssc-artwork-next'),
    skipIntroduction: () => click('.mu-introduction button'),
  });

  addEventListener('hashchange', () => post({ type: 'route', route: location.hash.slice(1) || 'listen' }));
  addEventListener('error', event => post({ type: 'error', message: String(event.message || 'Script error') }));
  document.addEventListener('studio:palettechange', event => {
    const colours = event.detail?.paletteRgb;
    if (Array.isArray(colours)) post({ type: 'palette', colours });
  });
  post({ type: 'ready', route: location.hash.slice(1) || 'listen' });
})();
