// Galleries: each account can run galleries with a visual theme, collections of works from an
// open-licensed source, and a music programme (SoundCloud, Apple Music, Bandcamp or uploads).
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const THEMES = [
  { id: 'renaissance', name: 'Renaissance', period: '1500s', blurb: 'Roman serifs, woodcut borders and balanced margins.' },
  { id: 'victorian', name: 'Victorian', period: '1837–1901', blurb: 'More is more: fat faces, ornate frames, symmetry.' },
  { id: 'nouveau', name: 'Art Nouveau', period: '1890–1910', blurb: 'Whiplash curves, arched frames, earthy pastels.' },
  { id: 'bauhaus', name: 'Bauhaus', period: '1919–1933', blurb: 'Circle, square, triangle; red, yellow, blue.' },
  { id: 'swiss', name: 'Swiss', period: '1950s–1970s', blurb: 'The grid, white space and a single accent.' },
  { id: 'psychedelic', name: 'Psychedelic', period: '1960s', blurb: 'Melting letters and vibrating colour.' },
  { id: 'memphis', name: 'Memphis', period: '1980s', blurb: 'Clashing pastels, squiggles and confetti.' },
];
export const themeIds = new Set(THEMES.map(t => t.id));
export const SERVICES = { soundcloud: 'SoundCloud', apple: 'Apple Music', bandcamp: 'Bandcamp', upload: 'Your uploads' };

export const SOURCES = {
  commons: 'Wikimedia Commons (public domain and Creative Commons)',
  aic: 'The Art Institute of Chicago (public domain, CC0)',
  links: 'Wikimedia Commons file links, one per line',
};

const OPEN_LICENCES = /^(public domain|cc0|cc by(-sa)? [0-9.]+|cc by(-sa)?|pd)/i;

// Each style's accent, used to tint the MU player on that gallery's website.
export const THEME_ACCENTS = {
  renaissance: '#c0392b', victorian: '#b5493b', nouveau: '#c39a52', bauhaus: '#e0362b',
  swiss: '#ff2a36', psychedelic: '#ff3d7f', memphis: '#ff4f9a',
};

const titleFromLink = url => {
  try {
    const parts = new URL(url).pathname.split('/').filter(Boolean);
    const slug = parts.length > 2 ? parts[parts.length - 2] : parts[parts.length - 1];
    if (!slug || /^(pl\.|\d+$)/.test(slug) || slug.includes('=')) return '';
    return slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).slice(0, 100);
  } catch { return ''; }
};

/** Checks one link a manager adds to the queue; returns { item } or { error }. */
export function normaliseQueueLink(text, title = '') {
  const value = String(text || '').trim();
  const field = value.match(/src=["']([^"']+)["']/)?.[1] || value;
  let url;
  try { url = new URL(field); } catch { return { error: 'Paste a SoundCloud, Apple Music or Bandcamp link.' }; }
  if (url.protocol !== 'https:') return { error: 'Links must start https://' };
  const name = String(title || '').trim().slice(0, 100);
  if (/^(www\.|m\.|on\.)?soundcloud\.com$/.test(url.hostname)) return { item: { url: url.href, title: name } };
  if (/^(embed\.)?music\.apple\.com$/.test(url.hostname)) {
    url.hostname = 'music.apple.com';
    return { item: { url: url.href, title: name || titleFromLink(url.href) } };
  }
  if (url.hostname === 'bandcamp.com' && url.pathname.startsWith('/EmbeddedPlayer/')) return { item: { url: url.href, title: name } };
  if (/\.bandcamp\.com$/.test(url.hostname)) {
    return { error: 'For Bandcamp, use Share / Embed on the album page and paste the embed code (it contains bandcamp.com/EmbeddedPlayer/).' };
  }
  return { error: 'Paste a SoundCloud, Apple Music or Bandcamp link.' };
}

/**
 * The gallery's queue in play order: entries are { url, title } for streaming links or
 * { media } for uploads. Galleries that haven't arranged a queue get one built from their
 * service links (the one chosen to play first leads) followed by their uploads.
 */
export function queueFor(gallery, mediaList = []) {
  const byId = new Map(mediaList.map(m => [m.id, m]));
  const music = gallery.music || {};
  if (Array.isArray(music.queue)) {
    return music.queue.map(entry => entry.media ? (byId.has(entry.media) ? { media: byId.get(entry.media) } : null) : entry).filter(Boolean);
  }
  const titles = music.titles || {};
  const order = [...new Set([gallery.listen, 'soundcloud', 'apple', 'bandcamp'])].filter(s => music[s]);
  const queue = order.map(service => ({ url: music[service], title: titles[service] || (service === 'apple' ? titleFromLink(music[service]) : '') }));
  const uploads = mediaList.map(m => ({ media: m }));
  return gallery.listen === 'upload' ? [...uploads, ...queue] : [...queue, ...uploads];
}

/** The stored form of a queue: uploads by id. */
export const storedQueue = queue => queue.map(entry => entry.media ? { media: entry.media.id } : { url: entry.url, title: entry.title || '' });

/** Checks the music links a manager pastes; returns { music } or { error }. */
export function normaliseMusic({ soundcloud = '', apple = '', bandcamp = '' }) {
  const music = {};
  const parse = text => { try { const u = new URL(String(text).trim()); return u.protocol === 'https:' ? u : null; } catch { return null; } };
  if (String(soundcloud).trim()) {
    const u = parse(soundcloud);
    if (!u || !/^(www\.|m\.|on\.)?soundcloud\.com$/.test(u.hostname)) return { error: 'The SoundCloud link should start https://soundcloud.com/' };
    music.soundcloud = u.href;
  }
  if (String(apple).trim()) {
    const u = parse(apple);
    if (!u || !/^(embed\.)?music\.apple\.com$/.test(u.hostname)) return { error: 'The Apple Music link should start https://music.apple.com/' };
    music.apple = u.href.replace('embed.music.apple.com', 'music.apple.com');
  }
  if (String(bandcamp).trim()) {
    const text = String(bandcamp).trim();
    const fromIframe = text.match(/src=["']([^"']+)["']/)?.[1];
    const u = parse(fromIframe || text);
    if (!u || u.hostname !== 'bandcamp.com' || !u.pathname.startsWith('/EmbeddedPlayer/')) {
      return { error: 'For Bandcamp, paste the embed code or link from Share / Embed (it contains bandcamp.com/EmbeddedPlayer/).' };
    }
    music.bandcamp = u.href;
  }
  return { music };
}

export function slugify(text) {
  return String(text || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

export function setupGalleries(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS galleries (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      owner_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL DEFAULT '',
      theme TEXT NOT NULL,
      music TEXT NOT NULL DEFAULT '{}',
      listen TEXT NOT NULL DEFAULT 'soundcloud',
      upload_id TEXT,
      demo INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS collections (
      id TEXT PRIMARY KEY,
      gallery_id TEXT NOT NULL REFERENCES galleries(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      intro TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL,
      query TEXT NOT NULL DEFAULT '',
      position INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS works (
      id TEXT PRIMARY KEY,
      collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      image TEXT NOT NULL,
      page TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      creator TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL DEFAULT '',
      licence TEXT NOT NULL,
      credit TEXT NOT NULL DEFAULT '',
      position INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY,
      gallery_id TEXT NOT NULL REFERENCES galleries(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      ext TEXT NOT NULL,
      mime TEXT NOT NULL,
      bytes INTEGER NOT NULL,
      title TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS collections_gallery ON collections(gallery_id, position);
    CREATE INDEX IF NOT EXISTS works_collection ON works(collection_id, position);
    CREATE INDEX IF NOT EXISTS media_gallery ON media(gallery_id);
  `);
  const q = sql => db.prepare(sql);
  const now = () => Date.now();
  const st = {
    bySlug: q('SELECT * FROM galleries WHERE slug = ?'),
    byId: q('SELECT * FROM galleries WHERE id = ?'),
    demos: q('SELECT * FROM galleries WHERE demo = 1 ORDER BY created_at'),
    mine: q('SELECT * FROM galleries WHERE owner_id = ? ORDER BY created_at DESC'),
    insertGallery: q('INSERT INTO galleries (id, slug, owner_id, name, tagline, theme, music, listen, upload_id, demo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    updateGallery: q('UPDATE galleries SET name = ?, tagline = ?, theme = ?, music = ?, listen = ?, upload_id = ? WHERE id = ?'),
    deleteGallery: q('DELETE FROM galleries WHERE id = ?'),
    collections: q('SELECT * FROM collections WHERE gallery_id = ? ORDER BY position, created_at'),
    collection: q('SELECT * FROM collections WHERE id = ? AND gallery_id = ?'),
    insertCollection: q('INSERT INTO collections (id, gallery_id, title, intro, source, query, position, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    deleteCollection: q('DELETE FROM collections WHERE id = ? AND gallery_id = ?'),
    setPosition: q('UPDATE collections SET position = ? WHERE id = ? AND gallery_id = ?'),
    maxPosition: q('SELECT COALESCE(MAX(position), -1) AS p FROM collections WHERE gallery_id = ?'),
    works: q('SELECT * FROM works WHERE collection_id = ? ORDER BY position'),
    work: q('SELECT works.* FROM works JOIN collections ON collections.id = works.collection_id WHERE works.id = ? AND collections.gallery_id = ?'),
    cover: q('SELECT image FROM works WHERE collection_id = ? ORDER BY position LIMIT 1'),
    countWorks: q('SELECT COUNT(*) AS n FROM works WHERE collection_id = ?'),
    insertWork: q('INSERT INTO works (id, collection_id, image, page, title, creator, date, licence, credit, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    media: q('SELECT * FROM media WHERE gallery_id = ? ORDER BY created_at DESC'),
    mediaById: q('SELECT * FROM media WHERE id = ? AND gallery_id = ?'),
    insertMedia: q('INSERT INTO media (id, gallery_id, kind, ext, mime, bytes, title, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    deleteMedia: q('DELETE FROM media WHERE id = ? AND gallery_id = ?'),
    mediaBytes: q('SELECT COALESCE(SUM(bytes), 0) AS n FROM media WHERE gallery_id = ?'),
  };

  const parse = gallery => gallery && { ...gallery, music: JSON.parse(gallery.music || '{}') };

  function addCollection(galleryId, { title, intro = '', source = 'links', query = '' }, works) {
    const id = randomUUID();
    db.exec('BEGIN');
    try {
      st.insertCollection.run(id, galleryId, title, intro, source, query, st.maxPosition.get(galleryId).p + 1, now());
      works.forEach((w, i) => st.insertWork.run(randomUUID(), id, w.image, w.page || '', w.title || 'Untitled',
        w.creator || '', w.date || '', w.licence, w.credit || '', i));
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    return id;
  }

  function createGallery({ ownerId = null, name, slug, tagline = '', theme, music = {}, listen = 'soundcloud', demo = false }) {
    const id = randomUUID();
    st.insertGallery.run(id, slug, ownerId, name, tagline, theme, JSON.stringify(music), listen, null, demo ? 1 : 0, now());
    return parse(st.byId.get(id));
  }

  const api = {
    themes: THEMES,
    bySlug: slug => parse(st.bySlug.get(slug)),
    demos: () => st.demos.all().map(parse),
    mine: userId => st.mine.all(userId).map(parse),
    collections(galleryId) {
      return st.collections.all(galleryId).map(c => ({ ...c, cover: st.cover.get(c.id)?.image || '', count: st.countWorks.get(c.id).n }));
    },
    collection: (galleryId, id) => st.collection.get(id, galleryId),
    works: collectionId => st.works.all(collectionId),
    work: (galleryId, id) => st.work.get(id, galleryId),
    media: galleryId => st.media.all(galleryId),
    mediaById: (galleryId, id) => st.mediaById.get(id, galleryId),
    mediaBytes: galleryId => st.mediaBytes.get(galleryId).n,
    addMedia(galleryId, { kind, ext, mime, bytes, title }) {
      const id = randomUUID();
      st.insertMedia.run(id, galleryId, kind, ext, mime, bytes, title, now());
      return st.mediaById.get(id, galleryId);
    },
    deleteMedia: (galleryId, id) => st.deleteMedia.run(id, galleryId),
    createGallery,
    addCollection,
    update(gallery, fields) {
      const next = { ...gallery, ...fields };
      st.updateGallery.run(next.name, next.tagline, next.theme, JSON.stringify(next.music || {}), next.listen, next.upload_id || null, gallery.id);
      return parse(st.byId.get(gallery.id));
    },
    deleteGallery: id => st.deleteGallery.run(id),
    deleteCollection: (galleryId, id) => st.deleteCollection.run(id, galleryId),
    move(galleryId, id, direction) {
      const list = st.collections.all(galleryId);
      const index = list.findIndex(c => c.id === id);
      const swap = index + (direction === 'up' ? -1 : 1);
      if (index < 0 || swap < 0 || swap >= list.length) return;
      [list[index], list[swap]] = [list[swap], list[index]];
      list.forEach((c, i) => st.setPosition.run(i, c.id, galleryId));
    },
    freeSlug(base) {
      let slug = slugify(base) || 'gallery';
      if (['new', 'demo', 'admin'].includes(slug)) slug += '-gallery';
      let candidate = slug;
      for (let n = 2; st.bySlug.get(candidate); n++) candidate = `${slug}-${n}`;
      return candidate;
    },
    /** Copies a demo (or any gallery) into a new one owned by userId, as a starting point. */
    copy(source, ownerId, name) {
      const gallery = createGallery({ ownerId, name, slug: api.freeSlug(name), tagline: source.tagline, theme: source.theme, music: source.music, listen: source.listen === 'upload' ? 'soundcloud' : source.listen });
      for (const c of st.collections.all(source.id)) addCollection(gallery.id, c, st.works.all(c.id));
      return gallery;
    },
    /** Loads the seven demo galleries once. */
    seed() {
      if (st.demos.all().length) return;
      const file = fileURLToPath(new URL('./seed/galleries.json', import.meta.url));
      for (const demo of JSON.parse(readFileSync(file, 'utf8'))) {
        const gallery = createGallery({ ...demo, demo: true });
        for (const c of demo.collections) addCollection(gallery.id, { ...c, source: 'curated' }, c.works.map(w => ({ ...w, licence: w.licence })));
      }
    },
  };
  return api;
}

// ---------- Content sources ----------

const strip = value => String(value?.value ?? value ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

function commonsWork(page) {
  const info = page.imageinfo?.[0];
  if (!info) return null;
  const meta = info.extmetadata || {};
  const licence = strip(meta.LicenseShortName);
  if (!OPEN_LICENCES.test(licence)) return null;
  if (!/^image\/(jpeg|png|gif|webp|svg\+xml|tiff)$/.test(info.mime || '')) return null;
  const artist = strip(meta.Artist).replace(/^Unknown author(Unknown author)?$/i, 'Unknown artist');
  const needsCredit = /^cc by/i.test(licence);
  return {
    image: (info.thumburl || info.url).split('?')[0],
    page: info.descriptionurl,
    title: strip(meta.ObjectName) || page.title.replace(/^File:/, '').replace(/\.[a-z]+$/i, '').replace(/_/g, ' '),
    creator: artist.slice(0, 120),
    date: strip(meta.DateTimeOriginal).replace(/date QS.*$/, '').slice(0, 40),
    licence,
    credit: needsCredit ? `${artist || 'Author'} · ${licence} · via Wikimedia Commons` : 'Wikimedia Commons',
  };
}

async function commonsQuery(params, fetchImpl) {
  const url = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({
    action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: '1280', ...params,
  });
  const response = await fetchImpl(url, { headers: { 'User-Agent': 'Universalis/1.0 (https://www.universalis.music; hello@universalis.music)' } });
  if (!response.ok) throw Error('Wikimedia Commons answered ' + response.status);
  const data = await response.json();
  return Object.values(data.query?.pages || {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
}

/** Fetches works for a new collection. Only openly licensed images are kept. */
export async function fetchWorks(source, query, { fetchImpl = fetch, gallery } = {}) {
  const text = String(query || '').trim();
  if (!text) throw Error('Enter a search or some links.');
  if (source === 'commons') {
    const pages = await commonsQuery({ generator: 'search', gsrnamespace: '6', gsrsearch: `${text} filetype:bitmap`, gsrlimit: '30' }, fetchImpl);
    return pages.map(commonsWork).filter(Boolean).slice(0, 24);
  }
  if (source === 'links') {
    const titles = text.split(/\s+/).map(line => {
      const match = line.match(/(?:wiki\/|title=)(File:[^?#&]+)/i);
      return match ? decodeURIComponent(match[1]).replace(/_/g, ' ') : null;
    }).filter(Boolean).slice(0, 40);
    if (!titles.length) throw Error('Paste links to Wikimedia Commons file pages (they contain /wiki/File:).');
    const pages = await commonsQuery({ titles: titles.join('|') }, fetchImpl);
    return pages.map(commonsWork).filter(Boolean);
  }
  if (source === 'aic') {
    const works = await gallery.search(text);
    return (works || []).map(w => ({ image: w.image.url, page: `https://www.artic.edu/artworks/${w.image.id}`, title: w.image.credit.title,
      creator: w.image.credit.artist.replace(/ · The Art Institute of Chicago$/, ''), date: w.image.credit.year, licence: 'CC0', credit: 'The Art Institute of Chicago' }));
  }
  throw Error('Unknown source.');
}
