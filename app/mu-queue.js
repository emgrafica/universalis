/* Musica Universalis mixed queue.
 * One tracklist across SoundCloud, Apple Music, Bandcamp and the site's own audio or video
 * files, presented to the original MU player through the same small interface as
 * SoundCloud's Widget API (bind, getSounds, play, skip, seekTo...). The player, waveform,
 * tracklist and visuals stay as they are; only the source behind them changes.
 *
 * Each service plays in its own official player. SoundCloud and files are controlled and
 * advance on their own. Apple Music and Bandcamp embeds don't let the page control them or
 * say when they end, so they play when the listener presses play inside their player, and
 * the queue moves on with Next. */
(() => {
  'use strict';
  if (window.MUQueue) return;

  const Events = Object.freeze({
    READY: 'mu-ready', PLAY: 'mu-play', PAUSE: 'mu-pause', FINISH: 'mu-finish',
    PLAY_PROGRESS: 'mu-progress', SEEK: 'mu-seek', ERROR: 'mu-error',
  });
  const SERVICE_NAMES = { soundcloud: 'SoundCloud', apple: 'Apple Music', bandcamp: 'Bandcamp', file: 'Your music', video: 'Your video' };
  const FILE_SAMPLES_LIMIT = 60 * 1048576;
  // Small, generic source marks for the tracklist (not the services' logos).
  const ICONS = {
    soundcloud: '<path d="M7 18h10.5a3.5 3.5 0 0 0 .4-6.98A6 6 0 0 0 6.3 9.6 4.2 4.2 0 0 0 7 18Z"/>',
    apple: '<path d="M9 17V6l10-2v11"/><circle cx="6.5" cy="17" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>',
    bandcamp: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v3"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M10 17v-5l4-1v4"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
  };
  const icon = service => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[service] || ICONS.file}</svg>`;
  const ACCESS = {
    soundcloud: 'Free · no sign-in needed',
    bandcamp: 'Free · plays in Bandcamp’s own player',
    file: 'Free · from this site',
    video: 'Free · from this site',
  };

  const parseUrl = value => { try { return new URL(String(value), location.href); } catch { return null; } };

  /** Turns one configured queue item into a playable entry, or null if it isn't supported. */
  function normalise(item) {
    if (!item || typeof item !== 'object') return null;
    const url = parseUrl(item.url);
    if (!url) return null;
    const base = { title: String(item.title || '').slice(0, 160), artist: String(item.artist || '').slice(0, 120), artwork: item.artwork || '' };
    if (url.protocol === 'https:' && /^(www\.|m\.)?soundcloud\.com$/.test(url.hostname)) {
      return { ...base, service: 'soundcloud', url: url.href };
    }
    if (url.protocol === 'https:' && /^(embed\.)?music\.apple\.com$/.test(url.hostname)) {
      url.hostname = 'embed.music.apple.com';
      return { ...base, service: 'apple', url: url.href, link: url.href.replace('embed.music.apple.com', 'music.apple.com') };
    }
    if (url.protocol === 'https:' && url.hostname === 'bandcamp.com' && url.pathname.startsWith('/EmbeddedPlayer/')) {
      return { ...base, service: 'bandcamp', url: url.href, link: item.link || '' };
    }
    const media = (url.protocol === 'https:' || url.origin === location.origin) && url.pathname.match(/\.(mp3|m4a|aac|ogg|oga|wav|flac|mp4|m4v|webm)$/i);
    if (media) {
      const video = /^(mp4|m4v|webm)$/i.test(media[1]) && item.kind !== 'audio';
      return { ...base, service: video ? 'video' : 'file', url: url.href };
    }
    return null;
  }

  /** A sound object in the shape the MU player, playlist and waveform read. */
  function sound(entry, extra = {}) {
    const link = entry.link || (entry.service === 'soundcloud' ? entry.url : '');
    return {
      id: entry.key,
      service: entry.service,
      title: entry.title || SERVICE_NAMES[entry.service],
      duration: entry.duration || 0,
      permalink_url: link,
      artwork_url: entry.artwork || '',
      user: { username: entry.artist || SERVICE_NAMES[entry.service], permalink_url: link },
      ...extra,
    };
  }

  function create(items, options = {}) {
    const listeners = new Map(Object.values(Events).map(name => [name, new Set()]));
    const emit = (name, detail = {}) => listeners.get(name)?.forEach(callback => { try { callback(detail); } catch (error) { console.error(error); } });

    // Entries: SoundCloud links expand into their tracks once the widget has read them.
    let entries = [];
    let index = 0;
    let playing = false;
    let volume = 60;
    let ready = false;
    let stage, scFrame, scWidget, scLoaded = -1, scReady = null, external, media, hint;
    let expectSoundCloudAdvance = 0;
    const groups = [];
    let keySeed = 0;

    for (const raw of Array.isArray(items) ? items : []) {
      const entry = normalise(raw);
      if (!entry) continue;
      entry.key = 'q' + (++keySeed);
      if (entry.service === 'soundcloud') {
        entry.group = groups.length;
        entry.track = -1;
        groups.push(entry.url);
      }
      entries.push(entry);
    }

    const current = () => entries[index];
    const external_ = entry => entry && !entry.mk && (entry.service === 'apple' || entry.service === 'bandcamp');

    // The player rereads the current track on PLAY and FINISH events.
    function refresh() { emit(playing ? Events.PLAY : Events.FINISH); }

    function setPlaying(value) {
      if (playing === value) return;
      playing = value;
      emit(value ? Events.PLAY : Events.PAUSE);
      stage?.classList.toggle('mu-queue-playing', value);
    }

    // ---------- SoundCloud ----------
    function loadSoundCloudApi() {
      if (window.SC?.Widget) return Promise.resolve();
      return new Promise((resolve, reject) => {
        let api = document.getElementById('ssc-widget-api');
        if (!api) {
          api = document.createElement('script');
          api.id = 'ssc-widget-api';
          api.src = 'https://w.soundcloud.com/player/api.js';
          api.async = true;
          document.head.append(api);
        }
        api.addEventListener('load', () => resolve(), { once: true });
        api.addEventListener('error', () => reject(Error('SoundCloud unavailable')), { once: true });
      });
    }

    function soundCloud() {
      if (scReady) return scReady;
      scReady = loadSoundCloudApi().then(() => new Promise((resolve, reject) => {
        scFrame = document.createElement('iframe');
        scFrame.className = 'mu-queue-soundcloud';
        scFrame.title = 'SoundCloud player';
        scFrame.allow = 'autoplay; encrypted-media';
        const params = new URLSearchParams({ url: groups[0], auto_play: 'false', visual: 'false', show_artwork: 'true', show_user: 'true', sharing: 'true', show_comments: 'false', show_reposts: 'false', single_active: 'true', color: options.accent || '#dce6ef' });
        scFrame.src = 'https://w.soundcloud.com/player/?' + params;
        stage.append(scFrame);
        scWidget = window.SC.Widget(scFrame);
        const E = window.SC.Widget.Events;
        const timer = setTimeout(() => reject(Error('SoundCloud timed out')), 20000);
        scWidget.bind(E.READY, () => { clearTimeout(timer); scLoaded = 0; resolve(scWidget); });
        scWidget.bind(E.PLAY, () => {
          const entry = current();
          if (entry?.service !== 'soundcloud') { scWidget.pause(); return; }
          // SoundCloud moves to the next track of a playlist by itself: follow it.
          scWidget.getCurrentSoundIndex(track => {
            const found = entries.findIndex(e => e.service === 'soundcloud' && e.group === scLoaded && e.track === track);
            if (found >= 0 && found !== index) { index = found; emit(Events.PLAY); }
            expectSoundCloudAdvance = 0;
            setPlaying(true);
          });
        });
        scWidget.bind(E.PAUSE, () => { if (current()?.service === 'soundcloud') setPlaying(false); });
        scWidget.bind(E.PLAY_PROGRESS, event => { if (current()?.service === 'soundcloud') emit(Events.PLAY_PROGRESS, { currentPosition: event.currentPosition }); });
        scWidget.bind(E.SEEK, event => { if (current()?.service === 'soundcloud') emit(Events.SEEK, { currentPosition: event.currentPosition }); });
        scWidget.bind(E.FINISH, () => {
          const entry = current();
          if (entry?.service !== 'soundcloud') return;
          const nextEntry = entries[index + 1];
          if (nextEntry?.service === 'soundcloud' && nextEntry.group === entry.group) {
            // Wait for SoundCloud's own advance; step in if it doesn't come.
            const waiting = ++expectSoundCloudAdvance;
            setTimeout(() => { if (expectSoundCloudAdvance === waiting && current() === entry) advance(); }, 2500);
          } else advance();
        });
        scWidget.bind(E.ERROR, () => emit(Events.ERROR, { message: 'SoundCloud could not play this track.' }));
      }));
      return scReady;
    }

    const loadGroup = group => new Promise(resolve => {
      if (scLoaded === group) return resolve();
      const timer = setTimeout(resolve, 8000);
      scWidget.load(groups[group], {
        auto_play: false, visual: false, show_comments: false, show_reposts: false, single_active: true,
        callback: () => { clearTimeout(timer); scLoaded = group; resolve(); },
      });
    });

    const readSounds = () => new Promise(resolve => {
      const timer = setTimeout(() => resolve([]), 6000);
      scWidget.getSounds(list => { clearTimeout(timer); resolve(Array.isArray(list) ? list : []); });
    });

    /** Replaces each SoundCloud link with its tracks, keeping the queue order. */
    async function expandSoundCloud() {
      for (let group = 0; group < groups.length; group++) {
        await loadGroup(group);
        const list = await readSounds();
        if (!list.length) continue;
        const at = entries.findIndex(e => e.service === 'soundcloud' && e.group === group && e.track === -1);
        if (at < 0) continue;
        const parent = entries[at];
        const tracks = list.map((item, track) => ({
          ...parent, key: parent.key + '.' + track, track,
          title: item.title || parent.title, artist: item.user?.username || parent.artist,
          artwork: item.artwork_url || item.user?.avatar_url || parent.artwork,
          duration: Number(item.duration) || 0, link: item.permalink_url || parent.url, sc: item,
        }));
        entries.splice(at, 1, ...tracks);
      }
    }

    async function playSoundCloud(entry, autoplay) {
      await soundCloud();
      if (current() !== entry) return;
      await loadGroup(entry.group);
      if (current() !== entry) return;
      if (entry.track >= 0) scWidget.skip(entry.track);
      scWidget.setVolume(volume);
      if (autoplay) scWidget.play(); else scWidget.pause();
    }

    // ---------- Files ----------
    async function samplesFor(entry) {
      if (entry.samples || entry.samplesTried) return;
      entry.samplesTried = true;
      const Audio = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!Audio) return;
      try {
        const response = await fetch(entry.url, { credentials: 'omit' });
        if (!response.ok || Number(response.headers.get('content-length')) > FILE_SAMPLES_LIMIT) return;
        const bytes = await response.arrayBuffer();
        if (bytes.byteLength > FILE_SAMPLES_LIMIT) return;
        const decoded = await new Audio(1, 1, 44100).decodeAudioData(bytes);
        const data = decoded.getChannelData(0);
        const count = 1800, size = Math.max(1, Math.floor(data.length / count)), samples = [];
        for (let i = 0; i < count; i++) {
          let peak = 0;
          for (let j = i * size, end = Math.min(data.length, j + size); j < end; j += 4) peak = Math.max(peak, Math.abs(data[j]));
          samples.push(Math.round(peak * 140));
        }
        entry.samples = samples;
        entry.duration ||= Math.round(decoded.duration * 1000);
        if (current() === entry) refresh();
      } catch { /* The seek bar still works without a waveform. */ }
    }

    function playFile(entry, autoplay) {
      media = document.createElement(entry.service === 'video' ? 'video' : 'audio');
      media.className = 'mu-queue-media';
      media.src = entry.url;
      media.preload = 'metadata';
      media.crossOrigin = 'anonymous';
      media.volume = volume / 100;
      if (entry.service === 'video') { media.playsInline = true; media.controls = true; }
      media.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(media.duration)) entry.duration = Math.round(media.duration * 1000);
        refresh();
      });
      media.addEventListener('play', () => setPlaying(true));
      media.addEventListener('pause', () => setPlaying(false));
      media.addEventListener('timeupdate', () => emit(Events.PLAY_PROGRESS, { currentPosition: media.currentTime * 1000 }));
      media.addEventListener('seeked', () => emit(Events.SEEK, { currentPosition: media.currentTime * 1000 }));
      media.addEventListener('ended', () => { setPlaying(false); advance(); });
      media.addEventListener('error', () => emit(Events.ERROR, { message: 'This file could not be played.' }));
      if (entry.service === 'video') showInline(media); else stage.append(media);
      void samplesFor(entry);
      if (autoplay) media.play().catch(() => setPlaying(false));
    }

    // ---------- Apple Music and Bandcamp ----------
    function playExternal(entry) {
      external = document.createElement('iframe');
      external.className = 'mu-queue-external mu-queue-' + entry.service;
      external.title = SERVICE_NAMES[entry.service] + ' player';
      external.allow = 'autoplay *; encrypted-media *; clipboard-write';
      external.setAttribute('sandbox', 'allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation');
      external.src = entry.url;
      showInline(external, 'Press play in the ' + SERVICE_NAMES[entry.service] + ' player. Next moves on.');
    }

    // Apple Music and Bandcamp players, and uploaded video, open inside their own track row.
    let inline = null;
    function showInline(node, message = '') {
      inline = document.createElement('div');
      inline.className = 'mu-queue-inline';
      hint = document.createElement('p');
      hint.className = 'mu-queue-hint';
      hint.setAttribute('role', 'status');
      hint.textContent = message;
      hint.hidden = !message;
      inline.append(hint, node);
      placeInline();
      // Make sure the row is on screen: open the tracklist if it's closed.
      const toggle = rootOf()?.querySelector('.ssc-toggle-tracks');
      if (toggle?.getAttribute('aria-expanded') === 'false') toggle.click();
    }
    function placeInline() {
      if (!inline) return;
      const row = rootOf()?.querySelectorAll('.ssc-track-list > li')[index];
      if (row && inline.parentNode !== row) {
        row.append(inline);
        // Scroll the tracklist only, never the page or the room, to bring the row into view.
        requestAnimationFrame(() => {
          const box = row.closest('.ssc-playlist');
          if (!box) return;
          const offset = row.getBoundingClientRect().top - box.getBoundingClientRect().top;
          box.scrollTo({ top: box.scrollTop + offset - 8, behavior: 'smooth' });
        });
      }
      else if (!row && inline.parentNode !== stage) stage.append(inline);
    }
    const rootOf = () => stage?.closest('#studio-soundcloud');
    // A cross-origin player can't report playback. Focus moving into it is the listener
    // pressing its controls, which is the closest honest signal there is.
    addEventListener('blur', () => {
      setTimeout(() => {
        if (external && document.activeElement === external && !playing) setPlaying(true);
      });
    });

    // ---------- Apple Music through MusicKit ----------
    // With a developer token from the Universalis server, Apple Music tracks join the queue
    // one by one and are controlled like any other source. Listeners who sign in to Apple
    // Music hear full tracks; everyone else hears Apple's previews. Without a token, Apple
    // Music falls back to its embedded player above.
    let musicKitReady = null;
    let musicKitInstance = null;
    const MK_STATE = { playing: 2, paused: 3, stopped: 4, ended: 5, completed: 10 };
    function loadMusicKit() {
      if (window.MusicKit?.configure) return Promise.resolve();
      return new Promise((resolve, reject) => {
        document.addEventListener('musickitloaded', () => resolve(), { once: true });
        const script = document.createElement('script');
        script.src = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js';
        script.async = true;
        script.dataset.webComponents = '';
        script.addEventListener('error', () => reject(Error('MusicKit unavailable')), { once: true });
        document.head.append(script);
        setTimeout(() => window.MusicKit?.configure ? resolve() : reject(Error('MusicKit timed out')), 15000);
      });
    }
    function musicKit() {
      if (!options.musicKitToken) return Promise.resolve(null);
      musicKitReady ||= (async () => {
        const token = await options.musicKitToken();
        if (!token) return null;
        await loadMusicKit();
        await window.MusicKit.configure({ developerToken: token, app: { name: 'Universalis', build: '1.0.0' } });
        const music = window.MusicKit.getInstance();
        musicKitInstance = music;
        music.addEventListener('authorizationStatusDidChange', () => renderSources());
        const states = window.MusicKit.PlaybackStates || MK_STATE;
        music.addEventListener('playbackStateDidChange', ({ state }) => {
          if (current()?.mk !== true) return;
          if (state === states.playing) setPlaying(true);
          else if (state === states.paused || state === states.stopped) setPlaying(false);
          else if (state === states.ended || state === states.completed) { setPlaying(false); advance(); }
        });
        music.addEventListener('playbackTimeDidChange', () => {
          if (current()?.mk === true) emit(Events.PLAY_PROGRESS, { currentPosition: music.currentPlaybackTime * 1000 });
        });
        return music;
      })().catch(() => null);
      return musicKitReady;
    }
    function appleReference(url) {
      const parts = new URL(url).pathname.split('/').filter(Boolean);
      const storefront = /^[a-z]{2}$/.test(parts[0]) ? parts[0] : 'us';
      const type = parts.find(p => ['playlist', 'album', 'song'].includes(p));
      const song = new URL(url).searchParams.get('i');
      if (type === 'album' && song) return { storefront, type: 'songs', id: song };
      const id = parts[parts.length - 1];
      return type && id ? { storefront, type: type + 's', id } : null;
    }
    async function expandApple() {
      const music = await musicKit();
      if (!music) return;
      for (const parent of entries.filter(e => e.service === 'apple' && !e.mk)) {
        try {
          const ref = appleReference(parent.link || parent.url);
          if (!ref) continue;
          const response = await music.api.music(`/v1/catalog/${ref.storefront}/${ref.type}/${ref.id}`, ref.type === 'songs' ? {} : { include: 'tracks' });
          const item = response?.data?.data?.[0];
          const tracks = ref.type === 'songs' ? [item] : item?.relationships?.tracks?.data || [];
          const playable = tracks.filter(t => t?.attributes?.playParams).slice(0, 200);
          if (!playable.length) continue;
          const at = entries.indexOf(parent);
          entries.splice(at, 1, ...playable.map((track, n) => ({
            ...parent, key: parent.key + '.' + n, mk: true, songId: track.id,
            title: track.attributes.name, artist: track.attributes.artistName,
            duration: track.attributes.durationInMillis || 0, link: track.attributes.url || parent.link,
            artwork: track.attributes.artwork?.url?.replace('{w}', '300').replace('{h}', '300') || parent.artwork,
          })));
        } catch { /* Leave the embedded player for this entry. */ }
      }
    }
    async function playApple(entry, autoplay) {
      const music = await musicKit();
      if (!music || current() !== entry) return;
      music.previewOnly = !music.isAuthorized;
      music.volume = volume / 100;
      try {
        await music.setQueue({ song: entry.songId, startPlaying: autoplay });
      } catch { emit(Events.ERROR, { message: 'Apple Music could not play this track.' }); return; }
      renderSources();
      if (!music.isAuthorized) {
        const status = rootOf()?.querySelector('.ssc-status');
        setTimeout(() => { if (status && current() === entry) status.textContent = 'Apple Music preview. Sign in to Apple Music in the tracklist for full tracks.'; }, 1200);
      }
    }

    // ---------- Sources: listening free, or signed in ----------
    let sourcesPanel = null;
    function renderSources() {
      const host = rootOf()?.querySelector('.ssc-playlist');
      if (!host) return;
      if (!sourcesPanel) {
        sourcesPanel = document.createElement('div');
        sourcesPanel.className = 'mu-sources';
        sourcesPanel.addEventListener('click', event => {
          const action = event.target.closest('[data-mu-action]')?.dataset.muAction;
          if (!action) return;
          void musicKitReady?.then(async music => {
            if (!music) return;
            try {
              if (action === 'apple-sign-in') await music.authorize();
              else await music.unauthorize();
            } catch { /* The listener closed Apple's window. */ }
            music.previewOnly = !music.isAuthorized;
            renderSources();
            if (current()?.mk) void playApple(current(), playing);
          });
        });
      }
      if (sourcesPanel.parentNode !== host) host.prepend(sourcesPanel);
      const services = [...new Set(entries.map(e => e.service))];
      const music = musicKitInstance;
      const appleRow = () => {
        if (!music) return ['Previews · subscribers sign in inside Apple Music’s player', ''];
        if (music.isAuthorized) return ['Full tracks · signed in', '<button type="button" class="mu-sources-action" data-mu-action="apple-sign-out">Sign out</button>'];
        return ['30-second previews', '<button type="button" class="mu-sources-action mu-sources-primary" data-mu-action="apple-sign-in">Sign in for full tracks</button>'];
      };
      const signedIn = Boolean(music?.isAuthorized);
      sourcesPanel.innerHTML = `
        <p class="mu-sources-title">${signedIn ? 'Listening with your Apple Music' : 'Listening free'}</p>
        <p class="mu-sources-note">${signedIn
          ? 'Apple Music tracks play in full with your subscription. Everything else plays free.'
          : 'The whole programme plays free, like a radio station. If you subscribe to Apple Music, sign in to hear its tracks in full.'}</p>
        <ul class="mu-sources-list">${services.map(service => {
          const [state, action] = service === 'apple' ? appleRow() : [ACCESS[service], ''];
          return `<li data-service="${service}"><span class="mu-source-icon">${icon(service)}</span><span class="mu-sources-text"><strong>${SERVICE_NAMES[service]}</strong><span class="mu-sources-state">${state}</span>${action}</span></li>`;
        }).join('')}</ul>`;
    }

    // Each track row is marked with its source.
    function decorateRows() {
      const rows = rootOf()?.querySelectorAll('.ssc-track-list > li') || [];
      rows.forEach((row, i) => {
        const entry = entries[i];
        if (!entry || row.dataset.service === entry.service) return;
        row.dataset.service = entry.service;
        const button = row.querySelector('.ssc-track-select');
        if (!button) return;
        const mark = document.createElement('span');
        mark.className = 'mu-source-icon';
        mark.title = SERVICE_NAMES[entry.service];
        mark.innerHTML = icon(entry.service) + `<span class="mu-visually-hidden">${SERVICE_NAMES[entry.service]}: </span>`;
        (button.querySelector('.ssc-track-artwork') || button.firstChild)?.after(mark);
      });
      placeInline();
    }

    // ---------- Selection ----------
    function stopCurrent() {
      if (scWidget && scLoaded >= 0) scWidget.pause();
      if (musicKitReady) void musicKitReady.then(music => { if (music && current()?.mk !== true) Promise.resolve(music.stop?.()).catch(() => {}); });
      media?.pause();
      media?.remove();
      media = null;
      external?.remove();
      external = null;
      inline?.remove();
      inline = null;
      setPlaying(false);
    }

    function select(target, autoplay) {
      if (!entries.length) return;
      index = Math.max(0, Math.min(entries.length - 1, target));
      const entry = current();
      stopCurrent();
      stage.dataset.service = entry.service;
      const root = rootOf();
      if (root) root.dataset.muQueueService = entry.service;
      if (entry.service === 'soundcloud') void playSoundCloud(entry, autoplay).catch(() => emit(Events.ERROR, { message: 'SoundCloud is unavailable.' }));
      else if (entry.service === 'file' || entry.service === 'video') playFile(entry, autoplay);
      else if (entry.mk) void playApple(entry, autoplay);
      else playExternal(entry);
      emit(Events.PLAY_PROGRESS, { currentPosition: 0 });
      refresh();
      dispatchEvent(new CustomEvent('mu-queue-change', { detail: { index, service: entry.service, title: entry.title } }));
    }

    function advance() {
      if (index < entries.length - 1) select(index + 1, true);
      else { stopCurrent(); emit(Events.FINISH); }
    }

    // ---------- The widget interface the MU player uses ----------
    const widget = {
      bind(name, callback) { listeners.get(name)?.add(callback); },
      unbind(name) { listeners.get(name)?.clear(); },
      getSounds(callback) { callback(entries.map(entry => sound(entry, entry.sc ? { waveform_url: entry.sc.waveform_url, urn: entry.sc.urn } : {}))); },
      getCurrentSound(callback) {
        const entry = current();
        if (!entry) return callback(null);
        callback(sound(entry, entry.sc ? { waveform_url: entry.sc.waveform_url, urn: entry.sc.urn } : entry.samples ? { waveform_samples: entry.samples } : {}));
      },
      getCurrentSoundIndex(callback) { callback(index); },
      play() {
        const entry = current();
        if (!entry) return;
        if (entry.service === 'soundcloud') { if (scWidget && scLoaded === entry.group) scWidget.play(); else void playSoundCloud(entry, true); }
        else if (entry.mk) {
          void musicKitReady?.then(music => {
            if (!music) return;
            // MusicKit refuses play() while it is already playing or starting.
            const states = window.MusicKit?.PlaybackStates || MK_STATE;
            if (music.playbackState === states.playing || music.playbackState === 1) return;
            if (music.nowPlayingItem?.id === entry.songId) return music.play().catch(() => {});
            return playApple(entry, true);
          });
        }
        else if (media) media.play().catch(() => {});
        else if (external && hint) {
          hint.hidden = false;
          hint.classList.remove('mu-queue-flash');
          void hint.offsetWidth;
          hint.classList.add('mu-queue-flash');
          // The player's own status line would suggest pressing its Play again; point to the service instead.
          const status = stage.closest('#studio-soundcloud')?.querySelector('.ssc-status');
          setTimeout(() => { if (status && external && !playing) status.textContent = 'Press play in the ' + SERVICE_NAMES[entry.service] + ' player.'; }, 1900);
        }
      },
      pause() {
        const entry = current();
        if (entry?.service === 'soundcloud') scWidget?.pause();
        else if (entry?.mk) void musicKitReady?.then(music => { try { music?.pause(); } catch {} });
        else if (media) media.pause();
        else if (external && playing) {
          // The only way to quieten an embedded service from outside is to reload its player.
          external.src = current().url;
          setPlaying(false);
        }
      },
      skip(target) { select(Number(target) || 0, false); },
      next() { if (index < entries.length - 1) select(index + 1, playing || external_(current())); },
      prev() { if (index > 0) select(index - 1, playing || external_(current())); },
      seekTo(ms) {
        const entry = current();
        if (entry?.service === 'soundcloud') scWidget?.seekTo(ms);
        else if (entry?.mk) void musicKitReady?.then(music => Promise.resolve(music?.seekToTime(Math.max(0, ms / 1000))).catch(() => {}));
        else if (media) media.currentTime = Math.max(0, ms / 1000);
      },
      setVolume(value) {
        volume = Math.max(0, Math.min(100, Number(value) || 0));
        if (current()?.service === 'soundcloud') scWidget?.setVolume(volume);
        if (media) media.volume = volume / 100;
        if (current()?.mk) void musicKitReady?.then(music => { if (music) music.volume = volume / 100; });
      },
      isPaused(callback) { callback(!playing); },
    };

    return {
      Events,
      get length() { return entries.length; },
      get services() { return [...new Set(entries.map(e => e.service))]; },
      /** Builds the queue's stage inside the player's embed area and reports READY. */
      widget(placeholder) {
        stage = document.createElement('div');
        stage.className = 'mu-queue-stage';
        placeholder.append(stage);
        const root = rootOf();
        if (root) {
          // Sources are shown per track; the header carries only the MU wordmark.
          root.dataset.muQueue = '';
          const list = root.querySelector('.ssc-playlist');
          if (list) new MutationObserver(decorateRows).observe(list, { childList: true, subtree: true });
        }
        const start = Promise.all([
          groups.length ? soundCloud().then(() => expandSoundCloud()).catch(() => { entries = entries.filter(e => e.service !== 'soundcloud'); }) : null,
          entries.some(e => e.service === 'apple') ? expandApple() : null,
        ]);
        start.then(() => {
          if (!entries.length) return emit(Events.ERROR, { message: 'Nothing in this queue can be played.' });
          ready = true;
          select(0, false);
          emit(Events.READY);
          renderSources();
        });
        return widget;
      },
      get ready() { return ready; },
      /** The service now playing, for the player's title line. */
      provider() { return SERVICE_NAMES[current()?.service] || 'SoundCloud'; },
    };
  }

  // With a queue, the header shows the MU wordmark alone from the start.
  addEventListener('mu-player-ready', () => {
    if (window.MUQueue?.active && window.StudioSoundCloudPlayer?.element) window.StudioSoundCloudPlayer.element.dataset.muQueue = '';
  }, { once: true });

  const configured = window.StudioSoundCloudConfig?.queue;
  window.MUQueue = Object.freeze({
    create, normalise, Events,
    active: Array.isArray(configured) && configured.length ? create(configured, {
      accent: window.StudioSoundCloudConfig?.accent,
      musicKitToken: window.StudioSoundCloudConfig?.musicKitTokenUrl
        ? () => fetch(window.StudioSoundCloudConfig.musicKitTokenUrl, { credentials: 'omit' }).then(r => r.ok ? r.json() : null).then(j => j?.token || null).catch(() => null)
        : null,
    }) : null,
  });
})();
