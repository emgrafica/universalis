/* Universalis browser player: applies the listener's gallery choice before settings.js runs. */
(() => {
  'use strict';
  try {
    const saved = JSON.parse(localStorage.getItem('universalis.gallery') || 'null');
    const seconds = Number(localStorage.getItem('universalis.artworkSeconds')) || 45;
    if (saved && Array.isArray(saved.images) && saved.images.length) {
      window.UniversalisNativeConfig = { artwork: { seconds, rotate: false, images: saved.images } };
    }
  } catch {}
})();
