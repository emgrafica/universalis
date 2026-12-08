/* Universalis persistent player.
 *
 * Drop-in for any website: music keeps playing while visitors move between pages.
 *
 *   <script src="https://www.universalis.music/assets/universalis-player.js"
 *           data-source="https://soundcloud.com/artist/sets/playlist" defer></script>
 *
 * Sources: a SoundCloud track or playlist link, an Apple Music link, a Bandcamp
 * embed link (or the embed code's src), or an audio file on the site's own server.
 * Each service plays in its own official player, with its branding intact.
 *
 * How playback survives navigation: same-site links are loaded in the background and the
 * page body is swapped in place, so the player (kept outside <body>) is never reloaded.
 * Links with target, download, data-universalis-reload, or to other sites load normally.
 *
 * For visuals: the current level (0–1) is on <html> as --universalis-level, in
 * UniversalisPlayer.level, and in 'universalis:level' events on window. Pages announce
 * themselves with 'universalis:navigate' events, so site scripts can set up again.
 */
(() => {
  'use strict';
  if (window.UniversalisPlayer) return;

  const script = document.currentScript;
  const SCRIPT_SRC = script?.src || '';
  const SC_API = 'https://w.soundcloud.com/player/api.js';
  const clamp = value => Math.max(0, Math.min(1, Number(value) || 0));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- Sources ----------
  function parseSource(raw) {
    const text = String(raw || '').trim();
    const iframeSrc = text.match(/<iframe[^>]+src=["']([^"']+)["']/i)?.[1];
    let url;
    try { url = new URL(iframeSrc || text, location.href); } catch { return { error: 'That doesn’t look like a link.' }; }
    if (url.protocol !== 'https:' && url.origin !== location.origin) return { error: 'Use an https:// link.' };
    const host = url.hostname.replace(/^www\./, '');
    if (host === 'soundcloud.com' || host === 'on.soundcloud.com' || host === 'api.soundcloud.com' || host === 'w.soundcloud.com') {
      const target = host === 'w.soundcloud.com' ? url.searchParams.get('url') : url.href;
      const params = new URLSearchParams({
        url: target, color: '#ff5500', auto_play: 'false', hide_related: 'true', show_comments: 'false',
        show_user: 'true', show_reposts: 'false', show_teaser: 'false', visual: 'false',
      });
      return { service: 'soundcloud', name: 'SoundCloud', src: 'https://w.soundcloud.com/player/?' + params, height: 166, link: target };
    }
    if (host === 'music.apple.com' || host === 'embed.music.apple.com') {
      url.hostname = 'embed.music.apple.com';
      const song = url.searchParams.has('i') || url.pathname.includes('/song/');
      return { service: 'apple', name: 'Apple Music', src: url.href, height: song ? 175 : 450, link: url.href.replace('embed.music.apple.com', 'music.apple.com') };
    }
    if (host === 'bandcamp.com' && url.pathname.startsWith('/EmbeddedPlayer/')) {
      return { service: 'bandcamp', name: 'Bandcamp', src: url.href, height: /size=small/.test(url.pathname) ? 42 : 120, link: '' };
    }
    if (host.endsWith('.bandcamp.com') || host === 'bandcamp.com') {
      return { error: 'For Bandcamp, use the link from Share / Embed → Embed this album (it starts bandcamp.com/EmbeddedPlayer/).' };
    }
    if (url.origin === location.origin && /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac)$/i.test(url.pathname)) {
      return { service: 'file', name: 'Audio', src: url.href, height: 0, link: '' };
    }
    if (url.origin === location.origin && /\.(mp4|m4v|webm|mov)$/i.test(url.pathname)) {
      return { service: 'video', name: 'Video', src: url.href, height: 0, link: '' };
    }
    return { error: 'Use a SoundCloud, Apple Music or Bandcamp link, or an audio or video file on this site.' };
  }

  // ---------- Dock ----------
  const host = document.createElement('div');
  host.id = 'universalis-player';
  host.setAttribute('data-universalis-persist', '');
  const shadow = host.attachShadow({ mode: 'open' });
  // Styles go in through a constructed stylesheet, so a site's strict CSP doesn't block them.
  const css = `
    :host { all: initial; }
    .dock { position: fixed; right: max(16px, env(safe-area-inset-right)); bottom: max(16px, env(safe-area-inset-bottom));
      z-index: 2147483000; width: min(360px, calc(100vw - 32px)); color: #fff;
      font: 14px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      background: rgba(16, 16, 20, .9); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px);
      border: 1px solid rgba(255,255,255,.12); border-radius: 16px; box-shadow: 0 16px 48px rgba(0,0,0,.45); overflow: hidden; }
    .dock[hidden] { display: none; }
    header { display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 14px; min-height: 44px; }
    .pulse { width: 10px; height: 10px; border-radius: 50%; background: #0da3ff; flex: none;
      transform: scale(calc(.6 + var(--level, 0) * .9)); opacity: calc(.45 + var(--level, 0) * .55); transition: transform .08s linear; }
    .meta { flex: 1; min-width: 0; }
    .service { display: block; font-size: 11px; letter-spacing: .04em; color: rgba(255,255,255,.6); }
    .title { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 600; }
    button { display: grid; place-items: center; width: 36px; height: 36px; border: 0; border-radius: 50%;
      background: none; color: inherit; cursor: pointer; flex: none; }
    button:hover, button:focus-visible { background: rgba(255,255,255,.12); outline: none; }
    button[hidden] { display: none; }
    svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
    .frame { padding: 0 8px 8px; }
    .frame video { display: block; width: 100%; max-height: 40vh; border-radius: 10px; background: #000; }
    .frame iframe { display: block; width: 100%; border: 0; border-radius: 10px; background: transparent; }
    .dock.min .frame { height: 1px; padding: 0; overflow: hidden; opacity: 0; pointer-events: none; }
    .note { margin: 0; padding: 0 14px 10px; font-size: 12px; color: rgba(255,255,255,.6); }
    .note:empty, .dock.min .note { display: none; }
    .note button { display: inline; width: auto; height: auto; padding: 0; border-radius: 0; color: #0da3ff; font: inherit; text-decoration: underline; }
    @media (prefers-reduced-motion: reduce) { .pulse { transition: none; } }
`;
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    shadow.adoptedStyleSheets = [sheet];
  } catch {
    const style = document.createElement('style');
    style.textContent = css;
    shadow.append(style);
  }
  shadow.innerHTML += `  <section class="dock" role="region" aria-label="Music player" hidden>
    <header>
      <span class="pulse" aria-hidden="true"></span>
      <span class="meta"><span class="service"></span><span class="title" aria-live="polite"></span></span>
      <button class="play" type="button" aria-label="Play" hidden></button>
      <button class="size" type="button" aria-label="Minimise player" aria-expanded="true"></button>
    </header>
    <div class="frame"></div>
    <p class="note"></p>
  </section>`;
  const $ = selector => shadow.querySelector(selector);
  const dock = $('.dock');
  const icons = {
    play: '<svg viewBox="0 0 24 24"><path d="m7 4 13 8-13 8z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M7 4h3v16H7zM14 4h3v16h-3z"/></svg>',
    min: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
    max: '<svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>',
  };
  $('.size').innerHTML = icons.min;
  $('.size').addEventListener('click', () => setMinimised(!dock.classList.contains('min')));
  $('.play').addEventListener('click', () => current?.toggle?.());

  function setMinimised(min) {
    dock.classList.toggle('min', min);
    $('.size').innerHTML = min ? icons.max : icons.min;
    $('.size').setAttribute('aria-label', min ? 'Show player' : 'Minimise player');
    $('.size').setAttribute('aria-expanded', String(!min));
    try { sessionStorage.setItem('universalis.player.min', min ? '1' : ''); } catch {}
  }

  // ---------- Level ----------
  let level = 0;
  let playing = false;
  let current;
  const listeners = new Set();
  function publish(next) {
    level = reduced.matches ? 0 : clamp(next);
    dock.style.setProperty('--level', level.toFixed(3));
    document.documentElement.style.setProperty('--universalis-level', level.toFixed(3));
    for (const listener of listeners) { try { listener(level); } catch {} }
    dispatchEvent(new CustomEvent('universalis:level', { detail: { level, playing } }));
  }
  function setPlaying(value) {
    playing = Boolean(value);
    $('.play').innerHTML = playing ? icons.pause : icons.play;
    $('.play').setAttribute('aria-label', playing ? 'Pause' : 'Play');
    document.documentElement.toggleAttribute('data-universalis-playing', playing);
    dispatchEvent(new CustomEvent('universalis:state', { detail: { playing, service: current?.service } }));
  }

  // Shared smoothing: fast rise, slower fall, like the Musica Universalis renderers.
  let target = 0, last = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    const elapsed = Math.min(0.1, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    target = current?.sample?.(now) ?? 0;
    const time = target > level ? 0.026 : 0.115;
    let next = level + (target - level) * (1 - Math.exp(-elapsed / time));
    if (next < 0.0005) next = 0;
    if (next !== level) publish(next);
  }
  requestAnimationFrame(tick);

  // ---------- Microphone (for players that don't share their sound) ----------
  let mic;
  async function startMicrophone() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      context.createMediaStreamSource(stream).connect(analyser);
      mic = { stream, context, analyser, data: new Float32Array(analyser.fftSize) };
      note('Visuals follow the sound in the room.');
    } catch {
      note('Microphone not available. Visuals move gently instead.');
    }
  }
  function micLevel() {
    if (!mic) return null;
    mic.analyser.getFloatTimeDomainData(mic.data);
    let sum = 0;
    for (const value of mic.data) sum += value * value;
    return clamp((Math.sqrt(sum / mic.data.length) - 0.006) * 7);
  }
  function note(text, withMic = false) {
    const p = $('.note');
    p.textContent = text;
    if (withMic && navigator.mediaDevices?.getUserMedia) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Use the microphone';
      button.addEventListener('click', startMicrophone);
      p.append(' ', button);
    }
  }

  // ---------- Providers ----------
  function makeFrame(source) {
    const frame = document.createElement('iframe');
    frame.src = source.src;
    frame.height = String(source.height);
    frame.title = `${source.name} player`;
    frame.loading = 'eager';
    frame.allow = 'autoplay *; encrypted-media *; fullscreen *; clipboard-write';
    $('.frame').append(frame);
    return frame;
  }

  let scApi;
  function loadSoundCloudApi() {
    scApi ??= new Promise((resolve, reject) => {
      if (window.SC?.Widget) return resolve(window.SC.Widget);
      const tag = document.createElement('script');
      tag.src = SC_API;
      tag.onload = () => window.SC?.Widget ? resolve(window.SC.Widget) : reject(Error('SoundCloud API missing'));
      tag.onerror = () => reject(Error('SoundCloud API blocked'));
      document.head.append(tag);
    });
    return scApi;
  }

  async function soundcloudWaveform(url, signal) {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || !['wave.sndcdn.com', 'wis.sndcdn.com'].includes(parsed.hostname)) return null;
    const response = await fetch(parsed.href.replace(/\.png$/, '.json'), { signal, credentials: 'omit' });
    if (!response.ok) return null;
    const data = await response.json();
    const samples = Array.isArray(data.samples) ? data.samples.filter(Number.isFinite) : [];
    const peak = Math.max(...samples, 0);
    return samples.length && peak > 0 ? samples.map(value => value / peak) : null;
  }

  function soundcloudProvider(source) {
    const frame = makeFrame(source);
    let widget, duration = 0, position = 0, positionAt = 0, samples = null, controller;
    $('.play').hidden = false;
    const provider = {
      service: 'soundcloud',
      toggle: () => widget?.toggle(),
      sample(now) {
        if (!playing || !samples || !duration) return 0;
        const at = position + (now - positionAt);
        const index = Math.min(samples.length - 1, Math.max(0, Math.floor(at / duration * samples.length)));
        return samples[index] * 0.9;
      },
      destroy() { controller?.abort(); },
    };
    loadSoundCloudApi().then(Widget => {
      widget = Widget(frame);
      const E = Widget.Events;
      const readSound = () => widget.getCurrentSound(sound => {
        if (!sound) return;
        $('.title').textContent = [sound.title, sound.user?.username].filter(Boolean).join(' · ');
        duration = sound.duration || sound.full_duration || 0;
        controller?.abort();
        controller = new AbortController();
        samples = null;
        if (sound.waveform_url) soundcloudWaveform(sound.waveform_url, controller.signal).then(s => { samples = s; }).catch(() => {});
      });
      widget.bind(E.READY, readSound);
      widget.bind(E.PLAY, () => { setPlaying(true); positionAt = performance.now(); readSound(); });
      widget.bind(E.PAUSE, () => setPlaying(false));
      widget.bind(E.FINISH, () => setPlaying(false));
      widget.bind(E.PLAY_PROGRESS, event => { position = event.currentPosition; positionAt = performance.now(); });
      widget.bind(E.SEEK, event => { position = event.currentPosition; positionAt = performance.now(); });
    }).catch(() => note('The SoundCloud controls couldn’t load. You can still play from the player above.'));
    $('.title').textContent = 'SoundCloud';
    note('');
    return provider;
  }

  function embedProvider(source) {
    makeFrame(source);
    $('.play').hidden = true;
    $('.title').textContent = source.name;
    note(`Press play in the ${source.name} player. It keeps playing as you explore.`, true);
    return {
      service: source.service,
      // These players don't share their sound with the page: the microphone if allowed, otherwise a slow drift.
      sample(now) {
        const heard = micLevel();
        if (heard !== null) return heard;
        return 0.08 + 0.06 * Math.sin(now / 1400);
      },
      destroy() {},
    };
  }

  // Audio and video files on the same site: the page can hear these, so the level is measured.
  function fileProvider(source) {
    const audio = document.createElement(source.service === 'video' ? 'video' : 'audio');
    audio.src = source.src;
    audio.preload = 'metadata';
    audio.crossOrigin = 'anonymous';
    if (source.service === 'video') {
      audio.playsInline = true;
      audio.controls = true;
      audio.title = source.title || '';
    }
    $('.frame').append(audio);
    $('.play').hidden = false;
    $('.title').textContent = source.title || decodeURIComponent(source.src.split('/').pop().replace(/\.[^.]+$/, ''));
    let context, analyser, data;
    audio.addEventListener('play', () => {
      if (!context) {
        context = new AudioContext();
        analyser = context.createAnalyser();
        analyser.fftSize = 2048;
        data = new Float32Array(analyser.fftSize);
        const node = context.createMediaElementSource(audio);
        node.connect(analyser);
        node.connect(context.destination);
      }
      void context.resume();
      setPlaying(true);
    });
    audio.addEventListener('pause', () => setPlaying(false));
    audio.addEventListener('ended', () => setPlaying(false));
    note('');
    return {
      service: source.service,
      toggle: () => audio.paused ? audio.play().catch(() => {}) : audio.pause(),
      sample() {
        if (!analyser || audio.paused) return 0;
        analyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (const value of data) sum += value * value;
        return clamp((Math.sqrt(sum / data.length) - 0.006) * 4);
      },
      destroy() { audio.pause(); context?.close(); },
    };
  }

  function load(raw, { title } = {}) {
    const source = parseSource(raw);
    if (title) source.title = String(title).slice(0, 120);
    if (source.error) return { ok: false, error: source.error };
    current?.destroy?.();
    $('.frame').replaceChildren();
    mic?.stream.getTracks().forEach(track => track.stop());
    mic?.context.close();
    mic = undefined;
    setPlaying(false);
    $('.service').textContent = source.service === 'file' || source.service === 'video' ? 'Now playing' : `Now playing · ${source.name}`;
    current = { soundcloud: soundcloudProvider, apple: embedProvider, bandcamp: embedProvider, file: fileProvider, video: fileProvider }[source.service](source);
    dock.hidden = false;
    return { ok: true, service: source.service };
  }

  // ---------- Navigation that keeps the player ----------
  const loadedScripts = new Set([...document.scripts].map(s => s.src).filter(Boolean));
  let navigating = 0;

  function shouldHandle(link, event) {
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
    if (link.target && link.target !== '_self') return false;
    if (link.hasAttribute('download') || link.closest('[data-universalis-reload]')) return false;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin) return false;
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return false;
    if (/\.(pdf|zip|jpe?g|png|gif|webp|svg|mp3|m4a|wav|mp4)$/i.test(url.pathname)) return false;
    return true;
  }

  async function navigate(href, { push = true } = {}) {
    const request = ++navigating;
    let response;
    try {
      response = await fetch(href, { headers: { 'X-Universalis-Navigation': '1' }, credentials: 'same-origin' });
    } catch {
      location.href = href;
      return;
    }
    if (request !== navigating) return;
    const type = response.headers.get('content-type') || '';
    if (!response.ok || !type.includes('text/html') || response.redirected && new URL(response.url).origin !== location.origin) {
      location.href = href;
      return;
    }
    const html = await response.text();
    if (request !== navigating) return;
    const next = new DOMParser().parseFromString(html, 'text/html');
    if (next.querySelector('meta[name="universalis-player"][content="off"]')) {
      location.href = href;
      return;
    }
    const finalUrl = response.redirected ? response.url : href;
    dispatchEvent(new CustomEvent('universalis:navigate', { detail: { phase: 'before', url: finalUrl } }));
    const swap = () => {
      // Head: title, description and any new stylesheets.
      document.title = next.title;
      const description = next.querySelector('meta[name="description"]');
      document.querySelector('meta[name="description"]')?.setAttribute('content', description?.content || '');
      for (const sheet of next.head.querySelectorAll('link[rel="stylesheet"], style')) {
        const key = sheet.href || sheet.textContent;
        const exists = [...document.head.querySelectorAll('link[rel="stylesheet"], style')].some(s => (s.href || s.textContent) === key);
        if (!exists) document.head.append(document.importNode(sheet, true));
      }
      // Body: replaced whole. The player lives outside it, on <html>.
      const body = document.importNode(next.body, true);
      document.body.replaceWith(body);
      if (!document.documentElement.contains(host)) document.documentElement.append(host);
      for (const old of body.querySelectorAll('script')) {
        if (old.src && (old.src === SCRIPT_SRC || old.src === SC_API)) { old.remove(); continue; }
        if (old.src && (loadedScripts.has(old.src) || old.hasAttribute('data-universalis-once'))) continue;
        const fresh = document.createElement('script');
        for (const { name, value } of old.attributes) fresh.setAttribute(name, value);
        fresh.textContent = old.textContent;
        if (old.src) loadedScripts.add(old.src);
        old.replaceWith(fresh);
      }
    };
    if (push) history.pushState({ universalis: true }, '', finalUrl);
    if (document.startViewTransition && !reduced.matches) await document.startViewTransition(swap).updateCallbackDone;
    else swap();
    const hash = new URL(finalUrl, location.href).hash;
    const anchor = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (anchor) anchor.scrollIntoView();
    else if (push) scrollTo(0, 0);
    // Move focus to the new content and tell assistive technology about the page change.
    const main = document.querySelector('main, [role="main"], h1') || document.body;
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
    main.focus({ preventScroll: true });
    announce(document.title);
    dispatchEvent(new CustomEvent('universalis:navigate', { detail: { phase: 'after', url: location.href } }));
  }

  const live = document.createElement('p');
  live.setAttribute('aria-live', 'polite');
  live.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);';
  shadow.append(live);
  function announce(text) {
    live.textContent = '';
    setTimeout(() => { live.textContent = text; }, 50);
  }

  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!shouldHandle(link, event)) return;
    event.preventDefault();
    void navigate(link.href);
  });
  history.replaceState({ universalis: true }, '', location.href);
  addEventListener('popstate', event => {
    if (event.state?.universalis) void navigate(location.href, { push: false });
  });

  // ---------- Start ----------
  function start() {
    document.documentElement.append(host);
    try { if (sessionStorage.getItem('universalis.player.min')) setMinimised(true); } catch {}
    const source = script?.dataset.source;
    if (source) {
      const result = load(source, { title: script.dataset.title });
      if (!result.ok) console.warn('[Universalis player]', result.error);
    }
  }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start, { once: true });

  window.UniversalisPlayer = Object.freeze({
    load,
    navigate: href => navigate(new URL(href, location.href).href),
    parseSource,
    onLevel(callback) { listeners.add(callback); return () => listeners.delete(callback); },
    get level() { return level; },
    get playing() { return playing; },
    get service() { return current?.service || null; },
  });
})();
