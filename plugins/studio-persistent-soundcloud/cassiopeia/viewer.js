(() => {
  'use strict';
  const root = document.querySelector('.cassiopeia-portfolio');
  const params = new URLSearchParams(location.search);
  const projectProfile = 'Galericulata';
  if (params.get('view') === 'beta-card') {
    root.classList.add('cassiopeia-beta-preview');
    const visuals = window.MUVisuals.create(root, undefined, undefined, undefined, undefined,
      { initialPhase: 'helio', initialProfile: 'Cinnyris', portfolio: true, betaCard: true });
    let inView = false;
    function sync() {
      const shown = inView && !document.hidden;
      visuals.visible(shown);
    }
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    }).observe(root);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('message', event => {
      if (event.origin !== location.origin || event.source !== window.parent) return;
      const { type, x, y } = event.data || {};
      if (type !== 'studio-portfolio-tile-turn' || !Number.isFinite(x) || !Number.isFinite(y)) return;
      visuals.rotateBy(x * .008, y * .008);
    });
    return;
  }
  const audioToggle = root.querySelector('.mu-audio-toggle');
  const audioSources = root.querySelector('#cassiopeia-audio-sources');
  const localAudio = window.MUAudioResponse;
  let audioHost;
  try {
    if (window.parent !== window && window.parent.location.origin === location.origin) audioHost = window.parent;
  } catch {
    // An external frame cannot use the site's music player.
  }
  if (audioHost && localAudio) {
    window.MUAudioResponse = Object.freeze({
      ...localAudio,
      displacement: () => audioHost.MUAudioResponse?.displacement() ?? 0,
    });
    let detach;
    function connectAudio() {
      if (detach) return;
      detach = audioHost.StudioSoundCloudPlayer?.mountAudioControls?.(audioToggle, audioSources);
      audioToggle.hidden = !detach;
    }
    function listenForAudio() {
      audioHost.addEventListener('mu-player-ready', connectAudio);
      connectAudio();
    }
    window.addEventListener('pagehide', () => {
      audioHost.removeEventListener('mu-player-ready', connectAudio);
      detach?.();
      detach = undefined;
    });
    window.addEventListener('pageshow', listenForAudio);
    listenForAudio();
  }
  const dust = root.querySelector('.cassiopeia-dust');
  const sky = dust.getContext('2d');
  const palette = window.MU_IISA_PROFILES.find(entry => entry.name === projectProfile).canonicalParameters.palette;
  if (sky) {
    const hash = n => {
      const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return value - Math.floor(value);
    };
    new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      dust.width = Math.max(1, Math.round(width * dpr));
      dust.height = Math.max(1, Math.round(height * dpr));
      const stars = Math.min(165, Math.max(68, Math.round(width * height / 14500)));
      for (let i = 0; i < stars; i++) {
        const x = hash(i * 3);
        const y = hash(i * 3 + 1);
        sky.fillStyle = palette[i % palette.length].hex;
        sky.globalAlpha = .28 + .54 * hash(i * 3 + 2);
        sky.fillRect(Math.floor(x * dust.width), Math.floor(y * dust.height), dpr, dpr);
      }
      // Scatter dim grains in three sparse, irregular clouds.
      for (let cloud = 0; cloud < 3; cloud++) {
        const cx = .12 + .76 * hash(cloud + 300);
        const cy = .12 + .76 * hash(cloud + 420);
        for (let dot = 0; dot < 100; dot++) {
          const index = cloud * 100 + dot;
          const radius = hash(index * 3 + 1000) ** 1.8;
          const angle = hash(index * 3 + 1001) * Math.PI * 2;
          const x = cx + Math.cos(angle) * radius * .18;
          const y = cy + Math.sin(angle) * radius * .11;
          sky.fillStyle = palette[cloud].hex;
          sky.globalAlpha = .13 + .16 * hash(index * 3 + 1002);
          sky.fillRect(Math.floor(x * dust.width), Math.floor(y * dust.height), dpr, dpr);
        }
      }
    }).observe(dust);
  }
  const stages = new Map([
    ['alpha', 'chaos'], ['beta', 'helio'], ['gamma', 'buddha'],
    ['delta', 'vitruvian'], ['epsilon', 'art'],
  ]);
  const urls = new Map(Array.from(stages, ([name, key]) => [key, name]));
  const initialPhase = stages.get(params.get('phase')) || 'chaos';
  const visuals = window.MUVisuals.create(root, () => {}, () => {}, () => {}, () => {},
    { initialPhase, initialProfile: projectProfile, portfolio: true });
  visuals.play(true);
  visuals.visible(true);
  new MutationObserver(() => {
    const name = urls.get(root.dataset.muPhase);
    if (!name || root.dataset.muJourney !== 'formed') return;
    const url = new URL(location.href);
    if (url.searchParams.get('phase') === name) return;
    url.searchParams.set('phase', name);
    history.replaceState(null, '', url);
  }).observe(root, { attributes: true, attributeFilter: ['data-mu-phase', 'data-mu-journey'] });

  const fullscreen = root.querySelector('.cassiopeia-fullscreen');
  const frame = audioHost && window.frameElement;
  const immersiveClass = 'studio-cassiopeia-immersive';
  const expanded = () => Boolean(document.fullscreenElement ||
    (frame && (audioHost.document.fullscreenElement === frame || frame.classList.contains(immersiveClass))));
  fullscreen.hidden = !document.fullscreenEnabled && !frame;

  function syncFullscreen() {
    const active = expanded();
    root.toggleAttribute('data-cassiopeia-fullscreen', active);
    fullscreen.setAttribute('aria-pressed', String(active));
    const label = active ? 'Exit full screen' : 'Full screen';
    fullscreen.setAttribute('aria-label', label);
    fullscreen.title = label;
  }

  function closeImmersive() {
    if (!frame?.classList.contains(immersiveClass)) return;
    if (frame.matches(':popover-open')) frame.hidePopover();
    frame.removeAttribute('popover');
    frame.classList.remove(immersiveClass);
    syncFullscreen();
  }

  fullscreen.addEventListener('click', async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (frame && audioHost.document.fullscreenElement === frame) {
      await audioHost.document.exitFullscreen();
    } else if (expanded()) {
      closeImmersive();
    } else {
      try {
        await (frame || document.documentElement).requestFullscreen();
      } catch {
        if (!frame?.isConnected) return;
        // Keep the frame in place and preserve the running scene.
        frame.classList.add(immersiveClass);
        if (frame.showPopover) {
          frame.setAttribute('popover', 'manual');
          frame.showPopover();
        }
      }
    }
    syncFullscreen();
  });
  document.addEventListener('fullscreenchange', syncFullscreen);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeImmersive();
  });
  if (frame) {
    function listenForFullscreen() {
      audioHost.document.addEventListener('fullscreenchange', syncFullscreen);
      audioHost.addEventListener('keydown', closeFromHost);
    }
    function closeFromHost(event) {
      if (event.key === 'Escape') closeImmersive();
    }
    listenForFullscreen();
    window.addEventListener('pageshow', listenForFullscreen);
    window.addEventListener('pagehide', () => {
      audioHost.document.removeEventListener('fullscreenchange', syncFullscreen);
      audioHost.removeEventListener('keydown', closeFromHost);
      closeImmersive();
    });
  }
})();
