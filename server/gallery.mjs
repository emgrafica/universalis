// Public-domain works from the Art Institute of Chicago (CC0), fetched server-side so
// browsers don't depend on the museum's CORS rules, and cached so the museum's API sees
// one request per collection every few hours.
export const collections = {
  impressionism: 'impressionism',
  'ukiyo-e': 'ukiyo-e woodblock print',
  landscape: 'landscape painting',
  'still-life': 'still life',
  portraits: 'portrait painting',
  pattern: 'textile pattern',
};

const iiif = (id, width) => `https://www.artic.edu/iiif/2/${id}/full/${width},/0/default.jpg`;

export function createGallery({ fetchImpl = fetch, ttl = 6 * 36e5 } = {}) {
  const cache = new Map();
  async function works(collectionId) {
    const query = collections[collectionId];
    if (!query) return null;
    return search(query);
  }
  // Free-text search, for gallery managers building their own collections.
  async function search(query) {
    const collectionId = 'q:' + String(query).toLowerCase().trim().slice(0, 120);
    const cached = cache.get(collectionId);
    if (cached && Date.now() - cached.at < ttl) return cached.works;
    const params = new URLSearchParams({
      q: query,
      'query[term][is_public_domain]': 'true',
      fields: 'id,title,artist_title,artist_display,date_display,image_id,is_public_domain,thumbnail',
      limit: '40',
    });
    const response = await fetchImpl('https://api.artic.edu/api/v1/artworks/search?' + params, {
      headers: { 'AIC-User-Agent': 'Universalis (universalis.music)' },
    });
    if (!response.ok) throw Error('Art Institute answered ' + response.status);
    const { data = [] } = await response.json();
    const list = data.filter(item => item.is_public_domain === true && item.image_id).map(item => {
      const artist = item.artist_title || String(item.artist_display || '').split('\n')[0] || 'Unknown artist';
      const title = item.title || 'Untitled';
      const date = item.date_display || '';
      const caption = `${artist}. ${[title, date].filter(Boolean).join(', ')}. The Art Institute of Chicago.`;
      const alt = item.thumbnail?.alt_text || `${title} by ${artist}`;
      return {
        caption,
        alt,
        thumbnail: iiif(item.image_id, 200),
        // The shape the renderer's artwork rotation expects.
        image: {
          id: item.id,
          url: iiif(item.image_id, 843),
          alt,
          credit: { title, year: date, artist: `${artist} · The Art Institute of Chicago` },
        },
      };
    });
    cache.set(collectionId, { at: Date.now(), works: list });
    if (cache.size > 500) cache.delete(cache.keys().next().value);
    return list;
  }
  works.search = search;
  return works;
}
