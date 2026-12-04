(() => {
  'use strict';
  const player = window.StudioSoundCloudPlayer;
  if (!player) return;
  const host = document.getElementById('content-holder');
  const scenes = new Map([
    ['cassiopeia', ['Cassiopeia', 'plugins/studio-persistent-soundcloud/cassiopeia/index.html?phase=alpha']],
    ['expo-67', ['Expo ’67', 'landscapes/wordpress/studio-expo-67/scene/index.html']],
    ['seasons', ['Leic Aimhréidh · A Year in Particles', 'landscapes/wordpress/leic-aimhreidh/scene/index.html?embed=1&from=case']],
    ['fieldnotes', ['Leic Aimhréidh · Fieldnotes', 'landscapes/dist/scene.html']],
    ['bearna', ['Bearna 1043', 'landscapes/viewers/bearna-1043/dist/index.html']],
  ]);
  const caseStudies = new Map([
    ['mu-case-study', 'app/musica-universalis-case-study.html'],
    ['cassiopeia-case-study', 'app/cassiopeia-case-study.html'],
  ]);
  let active;
  let detach = () => {};

  function companionControls(frame, route) {
    const toolbar = document.createElement('div');
    toolbar.className = 'mu-companion-controls';
    const full = document.createElement('button');
    full.type = 'button';
    full.textContent = 'Full screen';
    full.onclick = () => {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void frame.requestFullscreen().catch(() => { full.title = 'Full screen unavailable'; });
    };
    toolbar.append(full);
    let unmount;
    let disposeAudio;
    if (route === 'fieldnotes' || route === 'bearna') {
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.title = 'Audio response';
      toggle.setAttribute('aria-label', toggle.title);
      toggle.setAttribute('aria-controls', 'mu-companion-audio');
      const panel = document.createElement('div');
      panel.id = 'mu-companion-audio';
      toolbar.append(toggle, panel);
      unmount = player.mountAudioControls?.(toggle, panel);
      if (route === 'fieldnotes') {
        frame.addEventListener('load', () => {
          frame.contentWindow.LandscapeAudio = { level: window.MUAudioResponse.displacement };
        });
      }
      if (route === 'bearna') {
        const send = () => frame.contentWindow?.postMessage({
          type: 'studio-landscape-audio-level', level: window.MUAudioResponse.displacement(),
        }, location.origin);
        frame.addEventListener('load', send);
        addEventListener('mu-audio-response', send);
        disposeAudio = () => removeEventListener('mu-audio-response', send);
      }
    }
    host.append(toolbar);
    detach = () => {
      disposeAudio?.();
      unmount?.();
    };
  }

  function showScene(route) {
    const [title, source] = scenes.get(route);
    const frame = document.createElement('iframe');
    frame.className = 'mu-standalone-artwork';
    frame.title = title;
    frame.allow = 'fullscreen; microphone';
    frame.allowFullscreen = true;
    frame.src = source;
    if (route === 'fieldnotes' || route === 'bearna') companionControls(frame, route);
    host.append(frame);
  }

  function showAbout() {
    const article = document.createElement('article');
    article.className = 'mu-standalone-article';
    article.innerHTML = '<h1>Musica Universalis</h1>' +
      '<p>Emgrafica’s listening room pairs the Beautiful Aural Aesthetics SoundCloud playlist with live particle studies. The music continues when you move to another work inside the application.</p>' +
      '<p><a href="#listen">Open the listening room</a></p>' +
      '<ul><li><a href="#mu-case-study">Musica Universalis case study</a></li>' +
      '<li><a href="#cassiopeia-case-study">Cassiopeia case study</a></li>' +
      '<li><a href="tools/beta-tuning/">Beta orbit editor</a></li>' +
      '<li><a href="tools/portfolio-particle-tuning/">Portfolio particle editor</a></li></ul>';
    host.append(article);
  }

  async function showCaseStudy(key) {
    const source = caseStudies.get(key);
    try {
      const response = await fetch(source);
      if (!response.ok) throw Error('Case study unavailable');
      const html = new DOMParser().parseFromString(await response.text(), 'text/html');
      const article = html.querySelector('article');
      const artwork = article.querySelector('a');
      artwork.setAttribute('href', artwork.getAttribute('href').replace(/^\.\.\//, ''));
      if (active === key) host.replaceChildren(article);
    } catch (error) {
      if (active !== key) return;
      const link = document.createElement('a');
      link.textContent = 'Open case study';
      link.href = source;
      host.append(link);
    }
  }

  function route() {
    const requested = location.hash.slice(1) || 'listen';
    const next = requested === 'listen' || scenes.has(requested) || caseStudies.has(requested) ? requested : 'about';
    if (next === active) return;
    if (active === 'listen') player.hide();
    active = next;
    detach();
    detach = () => {};
    host.replaceChildren();
    for (const link of document.querySelectorAll('.mu-site-header a')) {
      if (link.hash === '#' + next) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    if (next === 'listen') {
      const marker = document.createElement('div');
      marker.setAttribute('data-mu-experience', '');
      host.append(marker);
    } else if (scenes.has(next)) {
      showScene(next);
    } else if (caseStudies.has(next)) {
      void showCaseStudy(next);
    } else {
      showAbout();
    }
  }

  const full = document.createElement('button');
  full.type = 'button';
  full.className = 'mu-standalone-fullscreen';
  full.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">' +
    '<path class="mu-fs-in" d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>' +
    '<path class="mu-fs-out" d="M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5"/></svg>';
  full.onclick = () => {
    if (document.fullscreenElement === player.element) void document.exitFullscreen();
    else void player.element.requestFullscreen().catch(() => { full.title = 'Full screen unavailable'; });
  };
  function syncFullscreen() {
    const enabled = document.fullscreenElement === player.element;
    full.setAttribute('aria-pressed', String(enabled));
    full.title = enabled ? 'Exit full screen' : 'Full screen';
    full.setAttribute('aria-label', full.title);
  }
  document.addEventListener('fullscreenchange', syncFullscreen);
  syncFullscreen();
  if (document.fullscreenEnabled) player.element.querySelector('.ssc-close').before(full);
  addEventListener('hashchange', route);
  route();
})();
