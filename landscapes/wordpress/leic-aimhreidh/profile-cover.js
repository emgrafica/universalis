(() => {
  'use strict';

  const script = document.currentScript;
  const url = new URL('scene/index.html?embed=1&from=profile&v=1.1.23', script.src);
  const profileCover = '#cover-9 smp-cover-media-wrapper';
  const fieldArtwork = '#section_fn_artwork';
  const caseArtwork = '#leic-case-artwork iframe[data-leic-seasonal-frame]';
  let profileFrame;
  let fieldSection;
  let fieldFullscreen;
  let headerObserver;
  let immersiveSection;
  let launcherFrame;
  let observedConsole;
  const launcherObserver = new ResizeObserver(scheduleLauncherClearance);

  function mountProfile() {
    const cover = /^\/profile\/?$/i.test(location.pathname) ? document.querySelector(profileCover) : null;
    if (cover && profileFrame?.parentElement === cover) return;
    if (immersiveSection && immersiveSection === profileFrame) closeImmersiveView();
    profileFrame?.remove();
    profileFrame = null;
    if (!cover) return;

    profileFrame = document.createElement('iframe');
    profileFrame.className = 'expo-leic-frame';
    profileFrame.setAttribute('data-leic-seasonal-frame', '');
    profileFrame.title = 'Leic Aimhréidh · Interactive seasonal particle landscape';
    profileFrame.src = url.href;
    cover.append(profileFrame);
  }

  function updateInsets() {
    const toolbar = document.getElementById('wpadminbar');
    const adminHeight = toolbar && getComputedStyle(toolbar).position === 'fixed' ?
      toolbar.getBoundingClientRect().height : 0;
    document.documentElement.style.setProperty('--expo-leic-admin-offset', adminHeight + 'px');
    if (!fieldSection) return;

    const navigation = fieldSection.closest('.content-container')?.querySelector('smp-nav-section') || document.querySelector('#navbar-top');
    const headerHeight = navigation?.getBoundingClientRect().height || 0;
    const sectionInset = parseFloat(getComputedStyle(fieldSection.parentElement).marginTop) || 0;
    fieldSection.style.setProperty('--expo-leic-header-offset', Math.max(headerHeight, sectionInset) + 'px');
  }

  function managedFrames() {
    const caseFrame = /^\/project\/leic-aimhreidh-a-year-in-particles\/?$/i.test(location.pathname) ?
      document.querySelector(caseArtwork) : null;
    return [profileFrame, caseFrame].filter(Boolean);
  }

  function isExpanded(view) {
    return document.fullscreenElement === view || immersiveSection === view;
  }

  function scheduleLauncherClearance() {
    if (launcherFrame !== undefined) return;
    launcherFrame = requestAnimationFrame(() => {
      launcherFrame = undefined;
      const frame = managedFrames().find(candidate => !candidate.hidden);
      const consoleArea = frame?.contentDocument?.querySelector('.console') || null;
      if (consoleArea !== observedConsole) {
        launcherObserver.disconnect();
        if (consoleArea) launcherObserver.observe(consoleArea);
        observedConsole = consoleArea;
      }

      const root = document.documentElement;
      const launcher = document.querySelector('body > .ssc-launcher.ssc-launcher-fallback');
      const waveform = consoleArea?.querySelector('.seasonal-waveform');
      if (frame && consoleArea && !isExpanded(frame)) {
        const height = Math.ceil(consoleArea.getBoundingClientRect().height);
        frame.closest('#cover-9, #leic-case-artwork')?.style.setProperty('--expo-leic-console-height', height + 'px');
      }
      let clearance = 0;
      if (waveform && launcher && !isExpanded(frame)) {
        const panel = frame.getBoundingClientRect();
        const wave = waveform.getBoundingClientRect();
        const markers = consoleArea.querySelector('.season-markers')?.getBoundingClientRect();
        const launcherBox = launcher.getBoundingClientRect();
        const baseline = parseFloat(launcher.style.getPropertyValue('--mu-launcher-bottom')) || 16;
        const launcherBottom = innerHeight - baseline;
        const top = panel.top + wave.top;
        const bottom = panel.top + (markers?.bottom ?? wave.bottom);
        const overlaps = launcherBox.width > 0 && panel.left + wave.left < launcherBox.right &&
          panel.left + wave.right > launcherBox.left && top < launcherBottom &&
          bottom > launcherBottom - launcherBox.height;
        if (overlaps) {
          const play = consoleArea.querySelector('#play').getBoundingClientRect();
          const coversPlay = panel.left + play.left < launcherBox.right &&
            panel.left + play.right > launcherBox.left;
          const toolbarTop = coversPlay ? Math.min(top, panel.top + play.top) : top;
          if (toolbarTop > launcherBox.height + 8) clearance = Math.ceil(innerHeight - toolbarTop + 8);
        }
      }
      root.classList.toggle('expo-leic-wave-clearance', clearance > 0);
      if (clearance) root.style.setProperty('--expo-leic-wave-clearance', clearance + 'px');
      else root.style.removeProperty('--expo-leic-wave-clearance');
    });
  }

  function syncFullscreen() {
    scheduleLauncherClearance();
    if (fieldFullscreen) {
      const expanded = isExpanded(fieldSection);
      fieldFullscreen.textContent = expanded ? 'Exit full screen' : 'Full screen';
      fieldFullscreen.setAttribute('aria-pressed', String(expanded));
    }
    for (const frame of managedFrames()) {
      frame.contentWindow?.postMessage({
        type: 'leic-artwork-fullscreen-state',
        expanded: isExpanded(frame)
      }, url.origin);
    }
  }

  function closeImmersiveView() {
    if (!immersiveSection) return;
    if (immersiveSection.hidePopover && immersiveSection.matches(':popover-open')) immersiveSection.hidePopover();
    immersiveSection.removeAttribute('popover');
    immersiveSection.classList.remove('expo-leic-immersive');
    document.documentElement.classList.remove('expo-leic-immersive-page');
    immersiveSection = null;
    syncFullscreen();
  }

  function openImmersiveView(section) {
    immersiveSection = section;
    if (section.showPopover) {
      section.setAttribute('popover', 'manual');
      section.showPopover();
    }
    section.classList.add('expo-leic-immersive');
    document.documentElement.classList.add('expo-leic-immersive-page');
    syncFullscreen();
  }

  async function toggleFullscreen(section) {
    if (immersiveSection === section) {
      closeImmersiveView();
      return;
    }
    if (document.fullscreenElement === section) {
      await document.exitFullscreen();
      return;
    }
    if (document.fullscreenEnabled && section.requestFullscreen) {
      try {
        await section.requestFullscreen();
        return;
      } catch {
        // Browser fullscreen is optional. The artwork can still fill the viewport.
      }
    }
    if (section.isConnected) openImmersiveView(section);
  }

  function placeArticleReturn(section) {
    const close = section.parentElement.querySelector(':scope > .studio-article-return-wrap');
    if (close && section.nextElementSibling !== close) section.after(close);
  }

  function mountFieldnotes() {
    const candidate = /^\/fieldnotes-1035\/?$/i.test(location.pathname) ? document.querySelector(fieldArtwork) : null;
    if (candidate === fieldSection) {
      if (fieldSection) placeArticleReturn(fieldSection);
      return;
    }
    headerObserver?.disconnect();
    closeImmersiveView();
    fieldSection = candidate;
    fieldFullscreen = null;
    if (!fieldSection) return;

    const landscape = fieldSection.querySelector('.studio-landscape-embed iframe');
    if (!landscape) {
      fieldSection = null;
      return;
    }
    const previousControls = fieldSection.querySelector('.expo-leic-field-tools');
    if ((!previousControls || previousControls.querySelector('[data-fieldnotes-scene]')) && window.expoLeicFieldnotesControls) {
      previousControls?.remove();
      landscape.parentElement.insertAdjacentHTML('afterend', window.expoLeicFieldnotesControls);
    }
    const controls = fieldSection.querySelector('.expo-leic-field-tools');
    if (!controls) return;
    const section = fieldSection;
    const sections = section.parentElement;
    section.classList.add('expo-leic-field-hero');
    section.setAttribute('aria-label', 'Leic Aimhréidh living particle landscape');
    fieldFullscreen = controls.querySelector('[data-fieldnotes-fullscreen]');
    sections.prepend(section);
    placeArticleReturn(section);
    fieldFullscreen.addEventListener('click', async () => {
      await toggleFullscreen(section);
      fieldFullscreen?.focus({ preventScroll: true });
    });
    syncFullscreen();

    controls.querySelector('[data-fieldnotes-read]').addEventListener('click', async event => {
      if (immersiveSection === section) closeImmersiveView();
      if (document.fullscreenElement !== section) return;
      event.preventDefault();
      const { hash } = event.currentTarget;
      await document.exitFullscreen();
      location.hash = hash;
    });

    headerObserver = new ResizeObserver(updateInsets);
    const nav = section.closest('.content-container')?.querySelector('smp-nav-section') || document.querySelector('#navbar-top');
    if (nav) headerObserver.observe(nav);
    updateInsets();
  }

  function mountFullWidthArtwork() {
    const artworkByPath = {
      '/project/leic-aimhreidh-a-year-in-particles': caseArtwork,
      '/expo-67': '.studio-expo67-embed > iframe',
      '/project/bearna-1043': '.studio-landscape-embed > iframe[title^="Bearna 1043"]'
    };
    const selector = artworkByPath[location.pathname.replace(/\/$/, '')];
    const frame = selector && document.querySelector(selector);
    frame?.closest('smp-section')?.classList.add('expo-particle-hero');
    if (frame?.matches(caseArtwork)) {
      const current = new URL(frame.src);
      const version = url.searchParams.get('v');
      if (current.origin === url.origin && current.pathname === url.pathname &&
          current.searchParams.get('v') !== version) {
        current.searchParams.set('v', version);
        frame.src = current.href;
      }
    }
  }

  function mountArtwork() {
    if (immersiveSection && !immersiveSection.isConnected) closeImmersiveView();
    mountProfile();
    mountFieldnotes();
    mountFullWidthArtwork();
    scheduleLauncherClearance();
  }

  addEventListener('message', event => {
    if (event.origin !== url.origin) return;
    const frame = managedFrames().find(candidate => event.source === candidate.contentWindow);
    if (!frame) return;
    if (event.data?.type === 'leic-toggle-artwork-fullscreen') {
      void toggleFullscreen(frame);
      return;
    }
    if (event.data?.type === 'leic-exit-artwork-fullscreen') {
      if (isExpanded(frame)) void toggleFullscreen(frame);
      return;
    }
    if (event.data?.type !== 'leic-seasons-ready') return;
    scheduleLauncherClearance();
  });
  document.addEventListener('fullscreenchange', syncFullscreen);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !immersiveSection) return;
    closeImmersiveView();
    fieldFullscreen?.focus({ preventScroll: true });
  });
  addEventListener('resize', () => {
    updateInsets();
    scheduleLauncherClearance();
  });
  document.addEventListener('scroll', () => {
    if (managedFrames().length) scheduleLauncherClearance();
  }, { capture: true, passive: true });
  addEventListener('load', updateInsets, { once: true });
  addEventListener('popstate', mountArtwork);
  const observer = new MutationObserver(mountArtwork);
  observer.observe(document.body, { childList: true, subtree: true });
  mountArtwork();
})();
