const form = document.getElementById('form');
const assemble = document.getElementById('assemble');
const stage = document.getElementById('stage');
const status = stage.querySelector('[data-status]');
const collection = new URLSearchParams(location.search).get('collection') === 'iisa' ? 'iisa' : 'tiso';
const assembleLabel = document.getElementById('assemble-label');
let model;

async function start() {
  const response = await fetch('/plugins/studio-tiso-iisa/content/catalogues.json');
  if (!response.ok) throw new Error('The catalogue could not be loaded.');
  const catalogue = await response.json();
  const available = new Set(window.TISO_FORMS.map(asset => asset.id));
  const entries = catalogue[collection].filter(entry => available.has(entry.asset));
  if (!entries.length) throw new Error('No particle forms are available.');
  for (const entry of entries) form.add(new Option(entry.title, entry.asset));
  function mountForm() {
    model?.destroy();
    status.textContent = 'Preparing artwork…';
    const entry = entries[form.selectedIndex];
    const bird = entry.asset.startsWith('IISA_Bird_');
    assembleLabel.textContent = bird ? 'Pause rotation' : 'Assemble form';
    assemble.checked = !bird;
    model = window.TISOParticles.mount(stage, {
      assetId: entry.asset,
      profileId: entry.profileId || undefined
    });
    model.activate(assemble.checked);
  }
  form.addEventListener('change', mountForm);
  assemble.addEventListener('change', () => model.activate(assemble.checked));
  mountForm();
}

start().catch(error => { status.textContent = error.message; });
