const reference = { size: 1.05, density: 1, ambient: 3 };
const storageKey = 'studio-portfolio-particle-preview-v1';
const controls = Object.fromEntries(Object.keys(reference).map(key => [key, document.getElementById(key)]));
const artwork = document.getElementById('artwork');
const original = document.getElementById('original');
const variables = document.getElementById('variables');
const preview = document.getElementById('preview');
const status = document.getElementById('status');

function readSettings() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) ?? {};
  } catch {
    return {};
  }
}

function updatePreview() {
  const values = {};
  for (const [key, input] of Object.entries(controls)) {
    const value = input.valueAsNumber;
    values[key] = value;
    document.getElementById(key + '-value').value = key === 'density'
      ? Math.round(value * 100) + '%'
      : value.toFixed(2) + '×';
  }
  variables.disabled = original.checked;
  try {
    localStorage.setItem(storageKey, JSON.stringify(values));
  } catch {
    // The preview also works with browser storage disabled.
  }
  if (preview.contentWindow) {
    preview.contentWindow.StudioParticlePreviewStyle = original.checked ? undefined : values;
    preview.contentWindow.dispatchEvent(new preview.contentWindow.Event('studio-particle-preview-style'));
  }
  return values;
}

function populate(values) {
  for (const [key, input] of Object.entries(controls)) {
    input.value = Number.isFinite(values[key]) ? values[key] : reference[key];
  }
}

populate(readSettings());
artwork.addEventListener('change', () => { preview.src = artwork.value; });
preview.addEventListener('load', updatePreview);
variables.addEventListener('input', updatePreview);
original.addEventListener('change', updatePreview);
document.getElementById('reset').addEventListener('click', () => {
  original.checked = false;
  populate(reference);
  updatePreview();
  status.textContent = 'Cassiopeia settings restored.';
});
document.getElementById('copy').addEventListener('click', async () => {
  const values = updatePreview();
  const settings = JSON.stringify({ schema: 1, atmosphereSize: values.size, atmosphereDensity: values.density, ambientMotion: values.ambient }, null, 2);
  try {
    await navigator.clipboard.writeText(settings);
    status.textContent = 'Settings copied.';
  } catch {
    status.textContent = settings;
    status.style.whiteSpace = 'pre-wrap';
  }
});
updatePreview();
preview.src = artwork.value;
