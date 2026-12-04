(() => {
  'use strict';
  // This fixture plays the Beta choreography without a SoundCloud connection.
  const events = {};
  const track = { id: 1, title: 'Beta motion preview', duration: 60000 };
  function widget() {
    return {
      bind(name, callback) {
        events[name] = callback;
        if (name === 'ready') queueMicrotask(callback);
      },
      getSounds(callback) { callback([track]); },
      getCurrentSound(callback) { callback(track); },
      getCurrentSoundIndex(callback) { callback(0); },
      play() { events.play?.(); },
      pause() { events.pause?.(); },
      setVolume() {},
      seekTo() {},
    };
  }
  widget.Events = Object.fromEntries(
    ['READY', 'PLAY', 'PAUSE', 'FINISH', 'PLAY_PROGRESS', 'SEEK', 'ERROR']
      .map(name => [name, name.toLowerCase()]));
  window.SC = { Widget: widget };
  window.StudioSoundCloudConfig = {
    playlist: 'https://soundcloud.com/emgrafica/sets/beautiful-aural-aesthetics',
    profile: 'https://soundcloud.com/emgrafica',
  };

  const blendModes = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten',
    'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion',
    'hue', 'saturation', 'color', 'luminosity', 'plus-lighter'];
  const groups = [
    ['Orbital paths', [
      ['pathCount', 'Count', 0, 9, 1],
      ['pathWidth', 'Stroke width (px)', 0, 12, .1],
      ['pathOpacity', 'Opacity', 0, 1, .01],
      ['pathBlend', 'Blend mode', blendModes],
      ['pathUseProfile', 'Use profile colour'],
      ['pathColour', 'Custom colour'],
      ['pathTint', 'Profile colour in white mix (%)', 0, 100, 1],
      ['pathDash', 'Dash length (px, 0 for solid)', 0, 30, .1],
      ['pathGap', 'Dash gap (px)', .1, 30, .1],
      ['pathCap', 'Line cap', ['butt', 'round', 'square']],
      ['pathSpeed', 'Path speed (×)', -3, 3, .05],
      ['outerRadius', 'Outer orbit radius', 6, 40, .1],
      ['spacing', 'Orbit spacing', 0, 4, .1],
      ['tiltFloor', 'Minimum ellipse radius', .2, 29, .1],
      ['tiltCeiling', 'Maximum ellipse ratio', .05, 1, .01],
      ['morphSpeed', 'Ellipse morph speed', 0, 3, .05],
      ['spin', 'Path rotation rate', -3, 3, .05],
      ['planeSpread', 'Angle between orbital planes (°)', 0, 180, 1],
      ['openDuration', 'Opening duration (s)', .1, 12, .1],
      ['openStagger', 'Opening stagger (s)', 0, 2, .05],
      ['closeDuration', 'Closing duration (s)', .1, 12, .1],
    ]],
    ['Orbiting circles', [
      ['circleCount', 'Count', 0, 9, 1],
      ['circleSize', 'Diameter (px)', 0, 32, .25],
      ['circleOpacity', 'Opacity', 0, 1, .01],
      ['circleBlend', 'Blend mode', blendModes],
      ['circleUseProfile', 'Use profile colour'],
      ['circleColour', 'Custom fill'],
      ['circleStroke', 'Outline colour'],
      ['circleStrokeWidth', 'Outline width (px)', 0, 8, .25],
      ['circleSpeed', 'Travel speed (×)', -3, 3, .05],
      ['circleStagger', 'Angular spacing (°)', 0, 360, 1],
    ]],
    ['Outer atmosphere', [
      ['atmosphereScale', 'Radius (×)', .6, 1.5, .01],
      ['atmosphereDensity', 'Outer density', 0, 1, .01],
      ['atmosphereInner', 'Density at nucleus boundary', 0, 1, .01],
      ['atmosphereTaper', 'Taper end radius', .12, 1.8, .01],
      ['atmosphereSize', 'Particle size (×)', .25, 4, .05],
      ['atmosphereOpacity', 'Opacity', 0, 1, .01],
      ['ambientMotion', 'Ambient movement', 0, 3, .05],
    ]],
    ['Nucleus', [
      ['nucleusScale', 'Surface radius (×)', .3, 2, .01],
      ['nucleusInterior', 'Stray particle density', 0, .15, .001],
      ['nucleusSpeed', 'Outward cycles per second', 0, 2, .01],
      ['nucleusSweep', 'Outward travel distance', 0, .6, .01],
      ['nucleusSize', 'Particle size (×)', .25, 4, .05],
      ['nucleusOpacity', 'Opacity', 0, 1, .01],
    ]],
  ];

  const storageKey = 'mu-beta-tuning-preset-v2';
  const preset = window.MUOrbitLauncher.betaPreset;
  const definitions = groups.flatMap(([, fields]) => fields)
    .map(([key, label, ...range]) => [key, label, preset[key], ...range]);
  const fieldByKey = new Map(definitions.map(field => [field[0], field]));
  const inputs = new Map();
  const panel = document.querySelector('#beta-tuning');
  const status = document.querySelector('#tuning-status');
  const json = document.querySelector('#settings-json');
  const mount = document.querySelector('#tuning-fields');
  const hexColour = /^#[0-9a-f]{6}$/i;
  let root, canvas, orbitSource, profile, paused = false;
  let values = validValues(preset);
  const emit = (target, detail) => target.dispatchEvent(new CustomEvent('mu-beta-tuning', { detail }));

  function validValues(source) {
    return Object.fromEntries(definitions.map(([key, , fallback, min, max]) => {
      const proposed = source?.[key];
      if (typeof fallback === 'number') {
        return [key, Number.isFinite(proposed) ? Math.min(max, Math.max(min, proposed)) : fallback];
      }
      if (typeof fallback === 'boolean') return [key, typeof proposed === 'boolean' ? proposed : fallback];
      if (Array.isArray(min)) return [key, min.includes(proposed) ? proposed : fallback];
      return [key, typeof proposed === 'string' && hexColour.test(proposed) ? proposed : fallback];
    }));
  }

  function apply(restartEntrance = false) {
    window.MUOrbitLauncher.applyBetaOrbitStyles(root, values);
    emit(orbitSource, { ...values, restartEntrance, previewPaused: paused });
    emit(canvas, { ...values, previewPaused: paused });
    updateExport();
  }

  function updateExport() {
    json.value = JSON.stringify({ schema: 1, profile: root.dataset.muBetaColour, ...values }, null, 2);
    try { localStorage.setItem(storageKey, json.value); } catch { /* Optional persistence. */ }
  }

  function restore(saved) {
    values = validValues(saved);
    for (const [key, input] of inputs) {
      if (input.type === 'checkbox') input.checked = values[key];
      else input.value = values[key];
    }
    const option = profile.find(button => button.firstElementChild.textContent === (saved?.profile ?? preset.profile));
    option?.click();
    apply(true);
  }

  function makeInput([key, label, fallback, min, max, step], parent) {
    const row = document.createElement('label');
    row.textContent = label;
    const input = document.createElement(Array.isArray(min) ? 'select' : 'input');
    if (typeof fallback === 'number') Object.assign(input, { type: 'number', min, max, step });
    else if (typeof fallback === 'boolean') input.type = 'checkbox';
    else if (Array.isArray(min)) for (const option of min) input.add(new Option(option, option));
    else input.type = 'color';
    input.id = key;
    row.append(input);
    parent.append(row);
    inputs.set(key, input);
    input.addEventListener('input', () => {
      if (input.type === 'number' && !Number.isFinite(input.valueAsNumber)) return;
      const value = input.type === 'checkbox' ? input.checked :
        input.type === 'number' ? input.valueAsNumber : input.value;
      values = validValues({ ...values, [key]: value });
      apply(['openDuration', 'openStagger', 'closeDuration'].includes(key));
    });
    input.addEventListener('change', () => {
      if (input.type === 'number') input.value = values[key];
    });
  }

  function init() {
    root = document.querySelector('#studio-soundcloud');
    canvas = root?.querySelector('.mu-gpu-art');
    orbitSource = root?.querySelector('.mu-large-logo');
    if (!canvas || !orbitSource) return;
    const skip = document.querySelector('.mu-introduction button');
    skip?.click();
    root.querySelector('[data-phase=helio]').click();

    profile = Array.from(root.querySelectorAll('#mu-beta-palette button'));
    const profileLabel = document.createElement('label');
    profileLabel.textContent = 'IISA profile';
    const selector = document.createElement('select');
    for (const option of profile) selector.add(new Option(option.firstElementChild.textContent));
    profileLabel.append(selector);
    mount.append(profileLabel);
    selector.addEventListener('change', () => restore({ ...values, profile: selector.value }));
    for (const [name, fields] of groups) {
      const group = document.createElement('details');
      group.open = name === 'Orbital paths' || name === 'Orbiting circles';
      const title = document.createElement('summary');
      title.textContent = name;
      group.append(title);
      for (const [key] of fields) makeInput(fieldByKey.get(key), group);
      mount.append(group);
    }

    let saved;
    try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch { /* Use defaults. */ }
    restore(saved);
    panel.hidden = false;
    const watch = new MutationObserver(() => {
      selector.value = root.dataset.muBetaColour;
      if (root.dataset.muJourney === 'formed') apply();
      updateExport();
    });
    watch.observe(root, { attributes: true, attributeFilter: ['data-mu-beta-colour', 'data-mu-journey'] });

    const motion = document.querySelector('#toggle-motion');
    const playToggle = root.querySelector('.ssc-play');
    playToggle?.click();
    motion.addEventListener('click', () => {
      paused = !paused;
      apply();
      motion.textContent = paused ? 'Resume motion' : 'Pause motion';
    });
    document.querySelector('#hide-settings').addEventListener('click', event => {
      const body = document.querySelector('#settings-body');
      body.hidden = !body.hidden;
      event.currentTarget.textContent = body.hidden ? 'Show controls' : 'Hide controls';
      event.currentTarget.setAttribute('aria-expanded', String(!body.hidden));
    });
    document.querySelector('#reset-settings').addEventListener('click', () => {
      restore(preset);
      status.textContent = 'Defaults restored.';
    });
    document.querySelector('#copy-settings').addEventListener('click', async () => {
      updateExport();
      try {
        await navigator.clipboard.writeText(json.value);
        status.textContent = 'Settings copied.';
      } catch {
        json.select();
        status.textContent = 'Settings selected. Press Command–C to copy.';
      }
    });
    document.querySelector('#apply-settings').addEventListener('click', () => {
      try {
        const configuration = JSON.parse(json.value);
        if (!configuration || Array.isArray(configuration) || typeof configuration !== 'object') throw Error();
        restore(configuration);
        status.textContent = 'Settings applied.';
      } catch {
        status.textContent = 'Enter a JSON settings object.';
      }
    });
  }

  window.addEventListener('load', init, { once: true });
})();
