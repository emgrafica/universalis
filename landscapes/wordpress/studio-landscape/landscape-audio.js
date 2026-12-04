(() => {
  'use strict';

  const bearnaOrigin = 'https://bearna-1043-viewer.emgrafica-0364.chatgpt.site';
  const playerEvent = 'mu-player-ready';
  const responseEvent = 'mu-audio-response';

  function mount(host, toolbar) {
    const player = host.StudioSoundCloudPlayer;
    if (!player?.mountAudioControls || toolbar.hasAttribute('data-mounted')) return;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.title = 'Audio response';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/></svg>';
    const sources = document.createElement('div');
    sources.id = 'landscape-audio-sources';
    sources.hidden = true;
    toggle.setAttribute('aria-controls', sources.id);
    toolbar.replaceChildren(toggle, sources);
    toolbar.hidden = false;
    toolbar.dataset.mounted = '';
    const unmount = player.mountAudioControls(toggle, sources);
    return () => {
      unmount();
      toolbar.hidden = true;
      delete toolbar.dataset.mounted;
    };
  }

  const toolbar = document.querySelector('[data-landscape-audio]');
  if (toolbar) {
    let host = window;
    try {
      if (parent.location.origin === location.origin) host = parent;
    } catch {
      // A standalone export can render without the WordPress player.
    }
    let unmount;
    const connect = () => { unmount ??= mount(host, toolbar); };
    window.LandscapeAudio = { level: () => host.MUAudioResponse?.displacement() ?? 0 };
    host.addEventListener(playerEvent, connect);
    addEventListener('pageshow', connect);
    addEventListener('pagehide', () => {
      unmount?.();
      unmount = undefined;
    });
    connect();
    return;
  }

  let viewer;
  let externalToolbar;
  let unmount;
  let playerBind;
  function sendLevel() {
    viewer?.contentWindow?.postMessage({
      type: 'studio-landscape-audio-level',
      level: window.MUAudioResponse?.displacement() ?? 0,
    }, bearnaOrigin);
  }

  function connectBearna() {
    const next = /^\/project\/bearna-1043\/?$/.test(location.pathname) ?
      document.querySelector('iframe[src^="' + bearnaOrigin + '/"]') : null;
    if (next !== viewer) {
      viewer?.removeEventListener('load', sendLevel);
      unmount?.();
      externalToolbar?.remove();
      unmount = externalToolbar = undefined;
      viewer = next;
      viewer?.addEventListener('load', sendLevel);
    }
    if (!viewer || unmount || !window.StudioSoundCloudPlayer?.mountAudioControls) return;
    const wrapper = viewer.parentElement;
    const fullscreen = wrapper.querySelector('button[onclick*="requestFullscreen"]');
    externalToolbar = document.createElement('div');
    externalToolbar.className = 'landscape-audio';
    const caption = document.createElement('span');
    caption.className = 'particle-landscape-caption';
    caption.textContent = 'Bearna 1043';
    wrapper.append(caption, externalToolbar);
    const measure = () => wrapper.style.setProperty('--studio-landscape-image-height', viewer.getBoundingClientRect().height + 'px');
    const size = new ResizeObserver(measure);
    size.observe(viewer);
    measure();
    const removeControls = mount(window, externalToolbar);
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    const immersive = 'studio-landscape-audio-immersive';
    const isExpanded = () => document.fullscreenElement === wrapper || wrapper.classList.contains(immersive);
    const syncFullscreen = () => { fullscreen.textContent = isExpanded() ? 'Exit full screen' : 'View full screen'; };
    const closeImmersive = () => {
      if (!wrapper.classList.contains(immersive)) return;
      if (wrapper.matches(':popover-open')) wrapper.hidePopover();
      wrapper.removeAttribute('popover');
      wrapper.classList.remove(immersive);
      syncFullscreen();
    };
    if (fullscreen) {
      wrapper.classList.add('studio-landscape-audio-embed');
      fullscreen.addEventListener('click', async event => {
        event.stopImmediatePropagation();
        if (document.fullscreenElement === wrapper) {
          await document.exitFullscreen();
          return;
        }
        if (wrapper.classList.contains(immersive)) {
          closeImmersive();
          return;
        }
        if (document.fullscreenEnabled && wrapper.requestFullscreen) {
          try {
            await wrapper.requestFullscreen();
            return;
          } catch {
            // Keep the landscape and its controls together in the viewport.
          }
        }
        if (!wrapper.isConnected) return;
        wrapper.classList.add(immersive);
        if (wrapper.showPopover) {
          wrapper.setAttribute('popover', 'manual');
          wrapper.showPopover();
        }
        syncFullscreen();
      }, { ...options, capture: true });
      document.addEventListener('fullscreenchange', syncFullscreen, options);
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape') closeImmersive();
      }, options);
    }
    unmount = () => {
      listeners.abort();
      size.disconnect();
      caption.remove();
      wrapper.style.removeProperty('--studio-landscape-image-height');
      closeImmersive();
      wrapper.classList.remove('studio-landscape-audio-embed');
      removeControls();
    };
    sendLevel();
  }

  const observer = new MutationObserver(records => {
    if (records.some(record => !externalToolbar?.contains(record.target))) connectBearna();
  });
  function start() {
    if (playerBind) return;
    playerBind = new AbortController();
    const options = { signal: playerBind.signal };
    window.addEventListener(playerEvent, connectBearna, options);
    window.addEventListener(responseEvent, sendLevel, options);
    window.addEventListener('popstate', connectBearna, options);
    observer.observe(document.body, { childList: true, subtree: true });
    connectBearna();
  }
  addEventListener('pageshow', start);
  addEventListener('pagehide', () => {
    observer.disconnect();
    playerBind?.abort();
    playerBind = undefined;
    viewer?.removeEventListener('load', sendLevel);
    unmount?.();
    externalToolbar?.remove();
    unmount = externalToolbar = viewer = undefined;
  });
  start();
})();
