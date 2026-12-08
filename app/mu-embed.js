/* Musica Universalis for websites (served as https://www.universalis.music/mu/mu.js).
 *
 *   <script defer src="https://www.universalis.music/mu/mu.js" data-gallery="your-gallery"></script>
 *
 * Adds the MU launcher and player to an existing website: one queue across SoundCloud,
 * Apple Music, Bandcamp and the gallery's own uploads, with the gallery's collection as the
 * player's artwork and particle palette. The site stays as it is. Links within the site
 * swap the page content in place, so the music carries on from page to page, and the
 * listening room opens over any page without stopping it.
 *
 * Put the same tag on every page. Links with target, download or data-mu-reload, links to
 * other sites, and pages with <meta name="universalis-player" content="off"> load normally. */
(() => {
  'use strict';
  if (window.Universalis) return;
  const script = document.currentScript;
  const base = new URL('.', script.src);
  const api = new URL('/', base);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Set by the build: each release gets new addresses, so browsers fetch it at once.
  const BUILD = '__MU_BUILD__';
  const asset = path => { const url = new URL(path, base); url.searchParams.set('v', BUILD); return url.href; };

  const PLUGIN_SCRIPTS = ['vendor/motion-14.6.0.js', 'waveform.js', 'camera-particles.js', 'audio-response.js', 'playlist.js',
    'presentation.js', 'ambience.js', 'visual-journey.js', 'vitruvian-samples.js', 'iisa-profiles.js', 'orbit-launcher.js', 'visuals.js'];

  const addStyle = href => {
    if ([...document.styleSheets].some(sheet => sheet.href === href)) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.append(link);
  };
  const addScript = src => new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = src;
    tag.async = false;
    tag.dataset.muEmbed = '';
    tag.addEventListener('load', () => resolve(), { once: true });
    tag.addEventListener('error', () => reject(Error('Could not load ' + src)), { once: true });
    document.head.append(tag);
  });

  async function configuration() {
    if (script.dataset.config) return JSON.parse(script.dataset.config);
    const gallery = script.dataset.gallery;
    if (!gallery) throw Error('Add data-gallery="your-gallery" to the Universalis script tag.');
    const response = await fetch(new URL('/api/mu/' + encodeURIComponent(gallery), api), { credentials: 'omit' });
    if (!response.ok) throw Error('Universalis gallery not found: ' + gallery);
    return response.json();
  }

  // ---------- Listening room ----------
  // The original player enters its full-window room when a [data-mu-experience] marker is
  // on the page, and leaves through a [data-mu-experience-back] control.
  let marker = null;
  const back = document.createElement('button');
  back.type = 'button';
  back.hidden = true;
  back.dataset.muExperienceBack = '';
  back.dataset.muPersist = '';
  back.addEventListener('click', () => leaveRoom());
  function enterRoom() {
    if (marker) return;
    marker = document.createElement('div');
    marker.dataset.muExperience = '';
    marker.dataset.muPersist = '';
    marker.hidden = true;
    document.body.append(marker);
    document.documentElement.classList.add('mu-room-open');
  }
  function leaveRoom() {
    marker?.remove();
    marker = null;
    document.documentElement.classList.remove('mu-room-open');
  }
  document.addEventListener('click', event => {
    const opener = event.target.closest?.('[data-mu-room]');
    if (!opener) return;
    event.preventDefault();
    enterRoom();
  });
  addEventListener('keydown', event => { if (event.key === 'Escape' && marker && !document.fullscreenElement) leaveRoom(); });

  // ---------- Pages change, the music doesn't ----------
  const player = () => window.StudioSoundCloudPlayer;
  const persistent = node => node.nodeType === 1 && (node.hasAttribute('data-mu-persist') || node.id === 'studio-soundcloud' ||
    node === player()?.getLauncher?.() || node.classList?.contains('mu-introduction'));
  const loadedScripts = new Set([...document.scripts].map(s => s.src).filter(Boolean));
  let navigating = 0;

  function shouldHandle(link, event) {
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
    if (link.target && link.target !== '_self') return false;
    if (link.hasAttribute('download') || link.closest('[data-mu-reload], [data-universalis-reload]') || link.hasAttribute('data-mu-room')) return false;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin) return false;
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return false;
    return !/\.(pdf|zip|jpe?g|png|gif|webp|svg|mp3|m4a|wav|flac|ogg|mp4|webm)$/i.test(url.pathname);
  }

  async function navigate(href, { push = true } = {}) {
    const request = ++navigating;
    let response;
    try { response = await fetch(href, { credentials: 'same-origin', headers: { 'X-Universalis-Navigation': '1' } }); }
    catch { location.href = href; return; }
    if (request !== navigating) return;
    if (!response.ok || !(response.headers.get('content-type') || '').includes('text/html') ||
        new URL(response.url || href).origin !== location.origin) { location.href = href; return; }
    const next = new DOMParser().parseFromString(await response.text(), 'text/html');
    if (request !== navigating) return;
    if (next.querySelector('meta[name="universalis-player"][content="off"]')) { location.href = href; return; }
    const finalUrl = response.redirected ? response.url : href;
    dispatchEvent(new CustomEvent('universalis:navigate', { detail: { phase: 'before', url: finalUrl } }));
    const swap = () => {
      document.title = next.title;
      const description = next.querySelector('meta[name="description"]');
      document.querySelector('meta[name="description"]')?.setAttribute('content', description?.content || '');
      for (const sheet of next.head.querySelectorAll('link[rel="stylesheet"], style')) {
        const key = sheet.href || sheet.textContent;
        if (![...document.head.querySelectorAll('link[rel="stylesheet"], style')].some(s => (s.href || s.textContent) === key)) {
          document.head.append(document.importNode(sheet, true));
        }
      }
      // The site's content is replaced; the MU player, launcher and room stay where they are.
      const keep = [...document.body.childNodes].filter(persistent);
      for (const node of [...document.body.childNodes]) if (!keep.includes(node)) node.remove();
      const anchor = keep[0] || null;
      const incoming = document.importNode(next.body, true);
      for (const node of [...incoming.childNodes]) document.body.insertBefore(node, anchor);
      const roomClasses = [...document.body.classList].filter(name => name.startsWith('mu-'));
      document.body.className = incoming.className;
      document.body.classList.add(...roomClasses);
      for (const { name, value } of incoming.attributes) if (name !== 'class') document.body.setAttribute(name, value);
      for (const old of document.body.querySelectorAll('script')) {
        if (keep.some(node => node.contains(old))) continue;
        if (old.src && (old.src === script.src || loadedScripts.has(old.src))) { if (old.src === script.src) old.remove(); continue; }
        const fresh = document.createElement('script');
        for (const { name, value } of old.attributes) fresh.setAttribute(name, value);
        fresh.textContent = old.textContent;
        if (old.src) loadedScripts.add(old.src);
        old.replaceWith(fresh);
      }
    };
    if (push) history.pushState({ universalis: true }, '', finalUrl);
    if (document.startViewTransition && !reduced.matches && !marker) await document.startViewTransition(swap).updateCallbackDone;
    else swap();
    const hash = new URL(finalUrl, location.href).hash;
    const target = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (target) target.scrollIntoView(); else if (push) scrollTo(0, 0);
    const main = document.querySelector('main, [role="main"], h1') || document.body;
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
    main.focus({ preventScroll: true });
    dispatchEvent(new CustomEvent('universalis:navigate', { detail: { phase: 'after', url: location.href } }));
  }

  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!shouldHandle(link, event)) return;
    event.preventDefault();
    void navigate(link.href);
  });
  history.replaceState({ universalis: true }, '', location.href);
  addEventListener('popstate', event => { if (event.state?.universalis) void navigate(location.href, { push: false }); });

  // ---------- Start ----------
  async function start() {
    const config = await configuration();
    if (!Array.isArray(config.queue) || !config.queue.length) throw Error('This gallery has no music yet.');
    window.StudioSoundCloudConfig = {
      ...config,
      playlist: config.queue[0].url,
      profile: config.profile || location.origin + '/',
      launcherLabel: config.launcherLabel || 'Musica Universalis',
      // Asked for whenever the queue has Apple Music; the server answers 404 if it isn't connected.
      musicKitTokenUrl: config.musicKit === false ? '' : new URL('/api/musickit/token', api).href,
      artwork: { seconds: 20, rotate: true, ...(config.artwork || {}) },
    };
    if (config.accent) document.documentElement.style.setProperty('--mu-gallery-accent', config.accent);
    addStyle(asset('plugin/player.css'));
    addStyle(asset('mu-queue.css'));
    addStyle(asset('mu-embed.css'));
    document.body.append(back);
    for (const file of PLUGIN_SCRIPTS) await addScript(asset('plugin/' + file));
    await addScript(asset('mu-queue.js'));
    await addScript(asset('plugin/player.js'));
    await addScript(asset('plugin/experience.js'));
    const launcher = player()?.getLauncher?.();
    launcher?.setAttribute('data-mu-persist', '');
    document.documentElement.classList.add('mu-embedded');
    if (script.dataset.room === 'open') enterRoom();
  }

  window.Universalis = Object.freeze({
    enterRoom, leaveRoom,
    navigate: href => navigate(new URL(href, location.href).href),
    get player() { return player(); },
  });
  const begin = () => start().catch(error => console.warn('[Universalis]', error.message));
  if (document.body) void begin(); else addEventListener('DOMContentLoaded', () => void begin(), { once: true });
})();
