export const site = Object.freeze({
  latitude: 53.49067,
  longitude: -9.54196,
  fieldnotes: 'https://expo.emgrafica.com/fieldnotes-1035',
  map: 'https://www.google.com/maps/search/?api=1&query=53.49067%2C-9.54196'
});

export const seasons = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const assets = seasons.map((season, i) => 'assets/Seasons_000' + i + '_' + season + '.png');
export const anchors = ['March equinox', 'June solstice', 'September equinox', 'December solstice'];
export const settings = Object.freeze({
  secondsPerSeason: 12,
  blendWindow: 0.32,
  verticalCropAnchor: 0.60,
  maxDrawingWidth: 1800,
  maxDrawingHeight: 1200,
  maxParticles: 600000,
  volumeDepth: 1.48,
  obliquity: 23.44,
  initialMode: 'cloud',
  initialStrength: 0.65,
  initialSpeed: 1
});

export const wrap = (value, length) => ((value % length) + length) % length;
export const seasonAt = phase => Math.floor(wrap(phase, 4));
export const saturation = (r, g, b) => {
  const max = Math.max(r, g, b);
  return max === 0 ? 0 : (max - Math.min(r, g, b)) / max;
};

export function solarGeometry(phase) {
  const rad = Math.PI / 180;
  const longitude = wrap(phase, 4) * Math.PI / 2;
  const declination = Math.asin(Math.sin(settings.obliquity * rad) * Math.sin(longitude));
  const halfDay = Math.acos(-Math.tan(site.latitude * rad) * Math.tan(declination));
  return {
    declination: declination / rad,
    noon: 90 - Math.abs(site.latitude - declination / rad),
    daylight: 24 * halfDay / Math.PI
  };
}
