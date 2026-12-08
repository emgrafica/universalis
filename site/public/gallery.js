// Gallery pages: the "Listen with" switcher. Loaded once; the persistent player keeps it across pages.
(() => {
  'use strict';
  if (window.UniversalisGallery) return;
  let chosen = null;

  function sync() {
    const buttons = document.querySelectorAll('.g-listen button[data-source]');
    if (!chosen) return;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.source === chosen));
  }

  document.addEventListener('click', event => {
    const button = event.target.closest?.('.g-listen button[data-source]');
    if (!button || !window.UniversalisPlayer) return;
    const result = UniversalisPlayer.load(button.dataset.source, { title: button.dataset.title });
    if (!result.ok) return;
    chosen = button.dataset.source;
    sync();
  });
  addEventListener('universalis:navigate', event => { if (event.detail?.phase === 'after') sync(); });
  window.UniversalisGallery = true;
})();
