// Public gallery pages (styled by the gallery's theme) and the gallery manager.
import { escape } from './pages.mjs';
import { THEMES, SERVICES, SOURCES } from './galleries.mjs';

let origin = '';
export const setPublicOrigin = value => { origin = value; };
const publicOrigin = () => origin;
const themeOf = id => THEMES.find(t => t.id === id) || THEMES[0];

export function mediaUrl(gallery, media) {
  return media ? `/media/${gallery.id}/${media.id}.${media.ext}` : '';
}

// ---------- Public gallery ----------

export function galleryLayout({ gallery, title, body, description }) {
  const theme = themeOf(gallery.theme);
  const base = `/g/${escape(gallery.slug)}/`;
  return `<!doctype html>
<html lang="en" data-theme="${escape(theme.id)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title ? `${title} · ${gallery.name}` : gallery.name)}</title>
<meta name="description" content="${escape(description || gallery.tagline || gallery.name)}">
<link rel="icon" href="/assets/mark.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/themes.css">
<script defer src="/mu/mu.js" data-gallery="${escape(gallery.slug)}"></script>
</head>
<body class="g">
<a class="g-skip" href="#main">Skip to content</a>
<header class="g-head">
  <a class="g-brand" href="${base}">${escape(gallery.name)}</a>
  <nav aria-label="Gallery">
    <a href="${base}">Collections</a>
    <a href="${base}about/">About</a>
    <a href="${base}" data-mu-room>Listening room</a>
  </nav>
</header>
<main id="main">
${body}
</main>
<footer class="g-foot">
  <p>${gallery.demo ? 'A demonstration gallery: this site stands in for a gallery’s own website, with Musica Universalis added. ' : ''}Works are public domain or openly licensed; each credit is shown with the work.</p>
  <p><a href="/galleries/" data-universalis-reload>Seven styles</a> · <a href="/" data-universalis-reload>Made with Universalis</a></p>
</footer>
</body>
</html>`;
}

export function galleryHome({ gallery, collections, upload }) {
  const theme = themeOf(gallery.theme);
  const base = `/g/${escape(gallery.slug)}/`;
  return `<section class="g-hero">
  <div class="g-ornament" aria-hidden="true"><span></span><span></span><span></span></div>
  <p class="g-kicker">${escape(theme.name)} · ${escape(theme.period)}</p>
  <h1>${escape(gallery.name)}</h1>
  ${gallery.tagline ? `<p class="g-tagline">${escape(gallery.tagline)}</p>` : ''}
  <p class="g-room"><a href="${base}" data-mu-room>Enter the listening room</a></p>
</section>
<section class="g-collections" aria-label="Collections">
  ${collections.length ? collections.map((c, i) => `<a class="g-card" href="${base}c/${escape(c.id)}/">
    <span class="g-frame">${c.cover ? `<img src="${escape(c.cover)}" alt="" loading="${i < 2 ? 'eager' : 'lazy'}">` : ''}</span>
    <span class="g-card-text">
      <span class="g-num">${String(i + 1).padStart(2, '0')}</span>
      <strong>${escape(c.title)}</strong>
      ${c.intro ? `<span class="g-intro">${escape(c.intro)}</span>` : ''}
      <span class="g-count">${c.count} work${c.count === 1 ? '' : 's'}</span>
    </span>
  </a>`).join('') : '<p class="g-empty">This gallery has no collections yet.</p>'}
</section>`;
}

export function collectionPage({ gallery, collection, works }) {
  const base = `/g/${escape(gallery.slug)}/`;
  return `<header class="g-page-head">
  <p class="g-kicker"><a href="${base}">${escape(gallery.name)}</a></p>
  <h1>${escape(collection.title)}</h1>
  ${collection.intro ? `<p class="g-tagline">${escape(collection.intro)}</p>` : ''}
</header>
<ul class="g-works">
  ${works.map((w, i) => `<li><a href="${base}w/${escape(w.id)}/">
    <figure><span class="g-frame"><img src="${escape(w.image)}" alt="${escape(w.title)}" loading="${i < 4 ? 'eager' : 'lazy'}"></span>
    <figcaption><strong>${escape(w.title)}</strong><span>${escape([w.creator, w.date].filter(Boolean).join(', '))}</span></figcaption></figure>
  </a></li>`).join('')}
</ul>`;
}

export function workPage({ gallery, collection, work, previous, next }) {
  const base = `/g/${escape(gallery.slug)}/`;
  const link = w => `${base}w/${escape(w.id)}/`;
  return `<article class="g-work">
  <figure class="g-work-figure"><span class="g-frame"><img src="${escape(work.image)}" alt="${escape(work.title)}"></span></figure>
  <div class="g-work-meta">
    <p class="g-kicker"><a href="${base}c/${escape(collection.id)}/">${escape(collection.title)}</a></p>
    <h1>${escape(work.title)}</h1>
    <p class="g-by">${escape([work.creator, work.date].filter(Boolean).join(', '))}</p>
    <dl class="g-facts">
      <div><dt>Licence</dt><dd>${escape(work.licence)}</dd></div>
      <div><dt>Credit</dt><dd>${escape(work.credit)}</dd></div>
      ${work.page ? `<div><dt>Source</dt><dd><a href="${escape(work.page)}" rel="noopener">View the original file</a></dd></div>` : ''}
    </dl>
    <nav class="g-pager" aria-label="Works">
      ${previous ? `<a href="${link(previous)}" rel="prev">← ${escape(previous.title)}</a>` : '<span></span>'}
      ${next ? `<a href="${link(next)}" rel="next">${escape(next.title)} →</a>` : ''}
    </nav>
  </div>
</article>`;
}

export function aboutPage({ gallery }) {
  const theme = themeOf(gallery.theme);
  const services = ['soundcloud', 'apple', 'bandcamp'].filter(s => gallery.music?.[s]);
  return `<header class="g-page-head">
  <h1>About ${escape(gallery.name)}</h1>
  <p class="g-tagline">${escape(gallery.tagline || '')}</p>
</header>
<section class="g-prose">
  <p>This gallery is styled after <strong>${escape(theme.name)}</strong> design (${escape(theme.period)}): ${escape(theme.blurb.toLowerCase())}</p>
  <p>Open Musica Universalis from the corner of any page and press play. The music carries on as you move from room to room, and the listening room turns it and this collection into moving light.</p>
  ${services.length ? `<p>The programme draws on ${services.map(s => escape(SERVICES[s])).join(', ')}, each playing through its own official player.</p>` : ''}
  <p>Every work here is public domain or openly licensed, or an original made for the gallery. Each work’s page shows its licence and a link to its source.</p>
</section>`;
}

// ---------- Directory of the seven demo galleries ----------

export function directory({ demos }) {
  return `<section class="band">
  <p class="eyebrow">Musica Universalis for galleries</p>
  <h1>Seven gallery sites, one listening room</h1>
  <p class="lede">These seven sites stand in for galleries’ own websites, each in a style from five centuries of graphic design. Each has Musica Universalis added with one line: open the player from the corner, press play and keep browsing, or enter the listening room to see the collection move with the music.</p>
  <div class="theme-grid">
    ${demos.map(g => { const t = themeOf(g.theme); return `<a class="theme-card" href="/g/${escape(g.slug)}/">
      <span class="swatch swatch-${escape(t.id)}" aria-hidden="true"><span>Aa</span></span>
      <strong>${escape(t.name)}</strong><span class="small">${escape(t.period)} · ${escape(g.name)}</span>
      <span class="small">${escape(t.blurb)}</span></a>`; }).join('')}
  </div>
  <p><a class="button primary" href="/manage">Create your gallery</a></p>
</section>`;
}

// ---------- Manager ----------

function themeChooser(selected) {
  return `<fieldset class="theme-choose"><legend>Visual style</legend>
    ${THEMES.map(t => `<label class="theme-option">
      <input type="radio" name="theme" value="${t.id}"${t.id === selected ? ' checked' : ''} required>
      <span class="swatch swatch-${t.id}" aria-hidden="true"><span>Aa</span></span>
      <span><strong>${escape(t.name)}</strong> <span class="small">${escape(t.period)}</span><br><span class="small">${escape(t.blurb)}</span></span>
    </label>`).join('')}
  </fieldset>`;
}

export function manageHome({ mine, demos, error }) {
  return `<section class="band manage">
  <h1>Your galleries</h1>
  ${error ? `<p class="error" role="alert">${escape(error)}</p>` : ''}
  ${mine.length ? `<ul class="gallery-list">${mine.map(g => `<li>
      <span class="swatch swatch-${escape(g.theme)}" aria-hidden="true"><span>Aa</span></span>
      <span><strong>${escape(g.name)}</strong><br><span class="small">${escape(themeOf(g.theme).name)} · /g/${escape(g.slug)}/</span></span>
      <a class="button" href="/manage/${escape(g.slug)}">Edit</a>
      <a class="button" href="/g/${escape(g.slug)}/">View</a></li>`).join('')}</ul>`
    : '<p class="lede">You don’t have a gallery yet. Create one, or start from one of the seven demos.</p>'}

  <h2>Create a gallery</h2>
  <form method="post" action="/manage/new" class="stack">
    <label>Gallery name <input name="name" required maxlength="80" autocomplete="organization"></label>
    ${themeChooser('swiss')}
    <button class="button primary" type="submit">Create gallery</button>
  </form>

  <h2>Start from a demo</h2>
  <p class="small">Copies the demo’s collections and music choices into a new gallery of your own, ready to change.</p>
  <ul class="gallery-list">${demos.map(g => `<li>
    <span class="swatch swatch-${escape(g.theme)}" aria-hidden="true"><span>Aa</span></span>
    <span><strong>${escape(g.name)}</strong><br><span class="small">${escape(themeOf(g.theme).name)}</span></span>
    <a class="button" href="/g/${escape(g.slug)}/">Preview</a>
    <form method="post" action="/manage/copy"><input type="hidden" name="from" value="${escape(g.slug)}"><button class="button primary" type="submit">Use as a starting point</button></form>
  </li>`).join('')}</ul>
</section>`;
}

const SERVICE_OF = url => /soundcloud\.com/.test(url) ? 'SoundCloud' : /music\.apple\.com/.test(url) ? 'Apple Music' : /bandcamp\.com/.test(url) ? 'Bandcamp' : 'Link';

export function manageGallery({ gallery, collections, media, queue, musicKit, error, notice, usedBytes, limitBytes }) {
  const base = `/manage/${escape(gallery.slug)}`;
  const music = gallery.music || {};
  const mb = n => (n / 1048576).toFixed(n < 10485760 ? 1 : 0);
  return `<section class="band manage">
  <p class="small"><a href="/manage">← Your galleries</a></p>
  <h1>${escape(gallery.name)}</h1>
  <p><a class="button" href="/g/${escape(gallery.slug)}/">View gallery</a></p>
  ${error ? `<p class="error" role="alert">${escape(error)}</p>` : ''}
  ${notice ? `<p class="notice" role="status">${escape(notice)}</p>` : ''}

  <form method="post" action="${base}/settings" class="stack">
    <h2>Details</h2>
    <label>Name <input name="name" required maxlength="80" value="${escape(gallery.name)}"></label>
    <label>Tagline <input name="tagline" maxlength="140" value="${escape(gallery.tagline)}"></label>
    ${themeChooser(gallery.theme)}

    <button class="button primary" type="submit">Save details</button>
  </form>

  <section aria-labelledby="queue-title">
    <h2 id="queue-title">Music queue</h2>
    <p class="small">One programme, played in order in the Musica Universalis player on your website. SoundCloud playlists open into their tracks${musicKit ? ', and so do Apple Music playlists and albums' : ''}. Uploads play with their own waveform, and the particles follow them.</p>
    ${queue.length ? `<ol class="collection-list queue-list">${queue.map((entry, i) => `<li>
      <span class="thumb queue-service">${entry.media ? (entry.media.kind === 'video' ? 'Video' : 'Upload') : escape(SERVICE_OF(entry.url))}</span>
      <span><strong>${escape(entry.media ? entry.media.title : entry.title || (/\/sets\//.test(entry.url) ? 'SoundCloud playlist' : SERVICE_OF(entry.url) + (/bandcamp/.test(entry.url) ? ' album' : ' link')))}</strong><br><span class="small queue-url">${escape(entry.media ? `${entry.media.kind} upload` : entry.url)}</span></span>
      <span class="row-actions">
        <form method="post" action="${base}/queue/${i}/move"><input type="hidden" name="direction" value="up"><button class="link" type="submit"${i === 0 ? ' disabled' : ''}>Up</button></form>
        <form method="post" action="${base}/queue/${i}/move"><input type="hidden" name="direction" value="down"><button class="link" type="submit"${i === queue.length - 1 ? ' disabled' : ''}>Down</button></form>
        <form method="post" action="${base}/queue/${i}/delete"><button class="link" type="submit">Remove</button></form>
      </span></li>`).join('')}</ol>` : '<p class="small">The queue is empty. Add a playlist, an album or one of your uploads.</p>'}
    <form method="post" action="${base}/queue" class="stack">
      <label>SoundCloud, Apple Music or Bandcamp link <input name="url" placeholder="https://soundcloud.com/…/sets/…  ·  https://music.apple.com/…  ·  Bandcamp embed code"></label>
      <label>Title <span class="small">(optional)</span> <input name="title" maxlength="100"></label>
      ${media.length ? `<label>Or one of your uploads <select name="media"><option value="">Choose an upload</option>${media.map(m => `<option value="${escape(m.id)}">${escape(m.title)} (${escape(m.kind)})</option>`).join('')}</select></label>` : ''}
      <button class="button primary" type="submit">Add to the queue</button>
    </form>
  </section>

  <section aria-labelledby="embed-title">
    <h2 id="embed-title">Add it to your website</h2>
    <p class="small">Put this line in every page of your website, before <code>&lt;/body&gt;</code>. Your site stays as it is: visitors get the Musica Universalis player in the corner, music that carries on between your pages, and a listening room built from this collection.</p>
    <pre class="embed-code"><code>&lt;script defer src="${escape(publicOrigin())}/mu/mu.js" data-gallery="${escape(gallery.slug)}"&gt;&lt;/script&gt;</code></pre>
    <p class="small">Add <code>data-mu-room</code> to any link or button to open the listening room from it.</p>
  </section>

  <section class="uploads" aria-labelledby="uploads-title">
    <h2 id="uploads-title">Your music and video</h2>
    <p class="small">MP3, M4A, AAC, OGG, WAV or FLAC audio, or MP4 and WebM video, up to 250 MB each. Upload only music and video you own or have the rights to share. ${mb(usedBytes)} of ${mb(limitBytes)} MB used.</p>
    <form class="upload-form" data-action="${base}/media">
      <label>Choose a file <input type="file" name="file" accept="audio/*,video/mp4,video/webm" required></label>
      <button class="button primary" type="submit">Upload</button>
      <progress value="0" max="100" hidden></progress>
      <p class="upload-status small" role="status"></p>
    </form>
    ${media.length ? `<ul class="media-list">${media.map(m => `<li><span>${escape(m.title)} <span class="small">${escape(m.kind)}</span></span>
      <form method="post" action="${base}/media/${escape(m.id)}/delete"><button class="link" type="submit">Delete</button></form></li>`).join('')}</ul>` : ''}
  </section>

  <section aria-labelledby="collections-title">
    <h2 id="collections-title">Collections</h2>
    ${collections.length ? `<ol class="collection-list">${collections.map((c, i) => `<li>
      <span class="thumb">${c.cover ? `<img src="${escape(c.cover)}" alt="">` : ''}</span>
      <span><strong>${escape(c.title)}</strong><br><span class="small">${c.count} works · ${escape(c.source === 'curated' ? 'Curated' : SOURCES[c.source] || c.source)}</span></span>
      <span class="row-actions">
        <form method="post" action="${base}/collections/${escape(c.id)}/move"><input type="hidden" name="direction" value="up"><button class="link" type="submit"${i === 0 ? ' disabled' : ''}>Up</button></form>
        <form method="post" action="${base}/collections/${escape(c.id)}/move"><input type="hidden" name="direction" value="down"><button class="link" type="submit"${i === collections.length - 1 ? ' disabled' : ''}>Down</button></form>
        <form method="post" action="${base}/collections/${escape(c.id)}/delete"><button class="link" type="submit">Delete</button></form>
      </span></li>`).join('')}</ol>` : '<p class="small">No collections yet.</p>'}

    <h3>Add a collection</h3>
    <form method="post" action="${base}/collections" class="stack">
      <label>Title <input name="title" required maxlength="100"></label>
      <label>Introduction <input name="intro" maxlength="300"></label>
      <fieldset class="radio-list"><legend>Content source</legend>
        ${Object.entries(SOURCES).map(([id, label], i) => `<label><input type="radio" name="source" value="${id}"${i === 0 ? ' checked' : ''}> ${escape(label)}</label>`).join('')}
      </fieldset>
      <label>Search words, or links <textarea name="query" rows="3" required placeholder="e.g. Hokusai woodblock, or https://commons.wikimedia.org/wiki/File:…"></textarea></label>
      <p class="small">Only public-domain, CC0, CC BY and CC BY-SA images are added, each with its licence and credit.</p>
      <button class="button primary" type="submit">Add collection</button>
    </form>
  </section>

  <details class="danger">
    <summary>Delete this gallery</summary>
    <form method="post" action="${base}/delete" class="stack">
      <label class="check"><input type="checkbox" name="confirm" value="yes" required> Delete ${escape(gallery.name)}, its collections and its uploads</label>
      <button class="button danger" type="submit">Delete gallery</button>
    </form>
  </details>
</section>`;
}
