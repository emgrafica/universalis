/* Universalis performer mode (universalis.music/perform).
 * For producers, bands and DJs: the MU room driven by a live input (an audio interface,
 * a mixer's line out, or the room) or a mix file, with cues for the five phases, the
 * camera and artwork from the keyboard or any MIDI controller, and a second window that
 * shows only the visuals, for a projector or a screen behind the stage.
 *
 * Nothing is recorded or uploaded: sound is measured in this browser. */
(() => {
  'use strict';
  const Native = window.UniversalisNative;
  if (!Native || window.UniversalisPerform) return;
  const output = new URLSearchParams(location.search).has('output');
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('universalis-perform') : null;
  const player = () => window.StudioSoundCloudPlayer;

  const PHASES = [
    ['chaos', 'Alpha', 'Chaos'], ['helio', 'Beta', 'Universe'], ['buddha', 'Gamma', 'Gaia'],
    ['vitruvian', 'Delta', 'Consciousness'], ['art', 'Epsilon', 'Mundi'],
  ];
  const store = {
    get: (key, fallback) => { try { return JSON.parse(localStorage.getItem('universalis.perform.' + key)) ?? fallback; } catch { return fallback; } },
    set: (key, value) => { try { localStorage.setItem('universalis.perform.' + key, JSON.stringify(value)); } catch {} },
  };

  // ---------- Cues, applied the same way here and in the output window ----------
  let blackout = false;
  let phase = 'chaos';
  function enterRoom() {
    if (!/^#?listen$/.test(location.hash || '#listen')) Native.go('listen');
    setTimeout(() => Native.skipIntroduction(), 300);
  }
  function apply(cue) {
    switch (cue.type) {
      case 'level': Native.setLevel(blackout ? 0 : cue.value); break;
      case 'active': Native.setActive(cue.value); break;
      case 'phase':
        phase = cue.value;
        Native.skipIntroduction();
        player()?.selectVisual?.(cue.value);
        break;
      case 'artwork': Native.nextArtwork(); break;
      case 'camera': Native.camera(cue.value); break;
      case 'blackout':
        blackout = cue.value;
        document.documentElement.classList.toggle('pf-blackout', blackout);
        if (blackout) Native.setLevel(0);
        break;
    }
  }
  function cue(message) {
    apply(message);
    channel?.postMessage(message);
    if (!output) paintCues();
  }

  if (output) {
    // The output window: visuals only, following the control window.
    document.documentElement.classList.add('pf-output');
    channel?.addEventListener('message', event => apply(event.data));
    channel?.postMessage({ type: 'hello' });
    const prompt = document.createElement('button');
    prompt.type = 'button';
    prompt.className = 'pf-output-prompt';
    prompt.textContent = 'Click to fill the screen';
    prompt.addEventListener('click', () => {
      document.documentElement.requestFullscreen?.().catch(() => {});
      prompt.remove();
    });
    const start = () => { enterRoom(); document.body.append(prompt); };
    if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
    window.UniversalisPerform = Object.freeze({ output: true });
    return;
  }

  // ---------- Control window ----------
  const el = (tag, attributes = {}, html = '') => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    node.innerHTML = html;
    return node;
  };
  const panel = el('section', { class: 'pf-panel', 'aria-label': 'Performer controls' }, `
    <header class="pf-head">
      <strong>Perform</strong>
      <button type="button" class="pf-small" data-act="collapse" aria-expanded="true">Hide</button>
    </header>
    <div class="pf-body">
      <fieldset class="pf-group"><legend>Input</legend>
        <label>Source <select data-input></select></label>
        <div class="pf-row">
          <button type="button" class="pf-button pf-primary" data-act="start">Start input</button>
          <button type="button" class="pf-button" data-act="mix">Play a mix file</button>
          <input type="file" accept="audio/*" hidden data-file>
        </div>
        <meter min="0" max="1" value="0" data-meter aria-label="Input level"></meter>
        <label>Sensitivity <input type="range" min="0.2" max="4" step="0.05" data-gain data-learn="gain"></label>
        <label>Response <select data-mode>
          <option value="smooth">Smooth: follows the music’s energy</option>
          <option value="punch">Punch: jumps on every hit</option>
        </select></label>
        <p class="pf-note" data-status>Choose your audio interface or mixer, then Start input.</p>
      </fieldset>
      <fieldset class="pf-group"><legend>Phases <span class="pf-key">keys 1–5</span></legend>
        <div class="pf-phases">${PHASES.map(([id, name, sub], i) => `<button type="button" class="pf-phase" data-phase="${id}" data-learn="phase:${id}">
          <span>${i + 1}</span><strong>${name}</strong><em>${sub}</em></button>`).join('')}</div>
        <label class="pf-check"><input type="checkbox" data-auto> Move to the next phase every
          <select data-auto-every>${[16, 32, 64, 128].map(n => `<option value="${n}">${n} beats</option>`).join('')}</select></label>
      </fieldset>
      <fieldset class="pf-group"><legend>Cues</legend>
        <div class="pf-row">
          <button type="button" class="pf-button" data-act="artwork" data-learn="artwork">Next artwork <span class="pf-key">A</span></button>
          <button type="button" class="pf-button" data-act="camera" data-learn="camera">Camera <span class="pf-key">C</span></button>
          <button type="button" class="pf-button" data-act="blackout" data-learn="blackout">Blackout <span class="pf-key">B</span></button>
        </div>
      </fieldset>
      <fieldset class="pf-group"><legend>Stage</legend>
        <div class="pf-row">
          <button type="button" class="pf-button pf-primary" data-act="output">Open output window</button>
          <button type="button" class="pf-button" data-act="midi">MIDI</button>
        </div>
        <p class="pf-note" data-midi-status>Drag the output window to the projector or screen, then click it to fill the screen.</p>
        <p class="pf-note">Music you perform in public needs the right licences for the venue. Nothing here records or uploads sound.</p>
      </fieldset>
    </div>`);
  const $ = selector => panel.querySelector(selector);
  const inputSelect = $('[data-input]');
  const meter = $('[data-meter]');
  const gainInput = $('[data-gain]');
  const modeSelect = $('[data-mode]');
  const status = $('[data-status]');
  const midiStatus = $('[data-midi-status]');
  gainInput.value = store.get('gain', 1.2);
  modeSelect.value = store.get('mode', 'smooth');
  $('[data-auto-every]').value = String(store.get('autoEvery', 32));
  gainInput.addEventListener('input', () => store.set('gain', Number(gainInput.value)));
  modeSelect.addEventListener('change', () => store.set('mode', modeSelect.value));
  $('[data-auto-every]').addEventListener('change', event => store.set('autoEvery', Number(event.target.value)));

  const press = (node, value) => { if (node && node.getAttribute('aria-pressed') !== String(value)) node.setAttribute('aria-pressed', String(value)); };
  function paintCues() {
    for (const button of panel.querySelectorAll('[data-phase]')) press(button, button.dataset.phase === phase);
    press($('[data-act="blackout"]'), blackout);
    press($('[data-act="camera"]'), document.querySelector('.mu-camera-toggle')?.getAttribute('aria-pressed') === 'true');
  }

  // ---------- Audio ----------
  let context, analyser, samples, frequencies, source, stream, mixAudio, mixNode;
  function ensureContext() {
    if (!context) {
      context = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.2;
      samples = new Float32Array(analyser.fftSize);
      frequencies = new Uint8Array(analyser.frequencyBinCount);
    }
    if (context.state === 'suspended') void context.resume();
  }
  function stopInput() {
    stream?.getTracks().forEach(track => track.stop());
    stream = undefined;
    try { source?.disconnect(); } catch {}
    source = undefined;
    mixAudio?.pause();
  }
  async function listDevices() {
    const devices = (await navigator.mediaDevices?.enumerateDevices?.() || []).filter(d => d.kind === 'audioinput');
    const chosen = store.get('device', '');
    inputSelect.innerHTML = devices.length
      ? devices.map((d, i) => `<option value="${d.deviceId}">${(d.label || 'Input ' + (i + 1)).replace(/[<>&]/g, '')}</option>`).join('')
      : '<option value="">Default input</option>';
    if (devices.some(d => d.deviceId === chosen)) inputSelect.value = chosen;
  }
  navigator.mediaDevices?.addEventListener?.('devicechange', () => void listDevices());
  inputSelect.addEventListener('change', () => { store.set('device', inputSelect.value); if (stream) void startInput(); });

  async function startInput() {
    if (!navigator.mediaDevices?.getUserMedia) { status.textContent = 'This browser can’t use audio inputs.'; return; }
    ensureContext();
    let next;
    try {
      // Line-level sound from a desk or interface: no voice-call processing.
      next = await navigator.mediaDevices.getUserMedia({ video: false, audio: {
        deviceId: inputSelect.value ? { exact: inputSelect.value } : undefined,
        echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 },
      } });
    } catch (error) {
      status.textContent = error?.name === 'NotAllowedError' ? 'Allow audio input for universalis.music to perform.' : 'That input couldn’t start.';
      return;
    }
    stopInput();
    stream = next;
    source = context.createMediaStreamSource(stream);
    source.connect(analyser);
    await listDevices();
    const track = stream.getAudioTracks()[0];
    status.textContent = 'Live: ' + (track?.label || 'audio input') + '.';
    cue({ type: 'active', value: true });
  }

  function playMix(file) {
    ensureContext();
    stopInput();
    if (!mixAudio) {
      mixAudio = new Audio();
      mixNode = context.createMediaElementSource(mixAudio);
      mixNode.connect(context.destination);
      mixAudio.addEventListener('ended', () => { status.textContent = 'Mix finished.'; });
    }
    URL.revokeObjectURL(mixAudio.src);
    mixAudio.src = URL.createObjectURL(file);
    mixNode.connect(analyser);
    source = mixNode;
    void mixAudio.play();
    status.textContent = 'Playing ' + file.name.replace(/\.[^.]+$/, '') + '.';
    cue({ type: 'active', value: true });
  }

  // Level and beats: loudness of the whole signal, plus kicks from the low end.
  let level = 0, average = 0, lastBeat = 0, beats = 0, lastSent = 0;
  const intervals = [];
  function tick(now) {
    requestAnimationFrame(tick);
    if (!analyser || !source) return;
    analyser.getFloatTimeDomainData(samples);
    let square = 0;
    for (const value of samples) square += value * value;
    const rms = Math.sqrt(square / samples.length);
    analyser.getByteFrequencyData(frequencies);
    let low = 0;
    const bins = Math.max(4, Math.round(150 / (context.sampleRate / analyser.fftSize)));
    for (let i = 1; i <= bins; i++) low += frequencies[i];
    low /= bins * 255;
    average = average * 0.97 + low * 0.03;
    let beat = false;
    if (low > average * 1.35 && low > 0.25 && now - lastBeat > 280) {
      beat = true;
      if (lastBeat) { intervals.push(now - lastBeat); if (intervals.length > 16) intervals.shift(); }
      lastBeat = now;
      onBeat();
    }
    const gain = Number(gainInput.value);
    const energy = Math.min(1, Math.max(0, (rms - 0.004) * 6 * gain));
    const target = modeSelect.value === 'punch' ? Math.min(1, energy * 0.6 + (beat ? 0.7 : 0)) : energy;
    level += (target - level) * (target > level ? 0.5 : modeSelect.value === 'punch' ? 0.12 : 0.08);
    meter.value = energy;
    if (now - lastSent > 15) { lastSent = now; cue({ type: 'level', value: level }); }
  }
  requestAnimationFrame(tick);

  function onBeat() {
    beats++;
    const every = Number($('[data-auto-every]').value);
    if ($('[data-auto]').checked && beats % every === 0) {
      const at = PHASES.findIndex(([id]) => id === phase);
      cue({ type: 'phase', value: PHASES[(at + 1) % PHASES.length][0] });
    }
  }

  // ---------- Controls ----------
  const actions = {
    start: () => void startInput(),
    mix: () => $('[data-file]').click(),
    artwork: () => cue({ type: 'artwork' }),
    camera: () => cue({ type: 'camera', value: document.querySelector('.mu-camera-toggle')?.getAttribute('aria-pressed') !== 'true' }),
    blackout: () => cue({ type: 'blackout', value: !blackout }),
    output: () => {
      const win = window.open(location.pathname + '?output', 'universalis-output', 'popup,width=1280,height=720');
      if (!win) status.textContent = 'Allow pop-ups for universalis.music to open the output window.';
    },
    midi: () => void startMidi(),
    collapse: event => {
      const open = panel.classList.toggle('pf-collapsed');
      event.target.textContent = open ? 'Show' : 'Hide';
      event.target.setAttribute('aria-expanded', String(!open));
    },
  };
  panel.addEventListener('click', event => {
    const phaseButton = event.target.closest('[data-phase]');
    if (phaseButton) {
      if (learning) return learnTarget(phaseButton.dataset.learn);
      return cue({ type: 'phase', value: phaseButton.dataset.phase });
    }
    const button = event.target.closest('[data-act]');
    if (!button) return;
    if (learning && button.dataset.learn) return learnTarget(button.dataset.learn);
    actions[button.dataset.act]?.(event);
  });
  $('[data-file]').addEventListener('change', event => { const file = event.target.files[0]; if (file) playMix(file); event.target.value = ''; });
  addEventListener('keydown', event => {
    if (event.target.closest?.('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const n = Number(event.key);
    if (n >= 1 && n <= 5) cue({ type: 'phase', value: PHASES[n - 1][0] });
    else if (event.key === 'a' || event.key === 'A') actions.artwork();
    else if (event.key === 'c' || event.key === 'C') actions.camera();
    else if (event.key === 'b' || event.key === 'B') actions.blackout();
    else return;
    event.preventDefault();
  });
  // A newly opened output window catches up with the current state.
  channel?.addEventListener('message', event => {
    if (event.data?.type !== 'hello') return;
    channel.postMessage({ type: 'active', value: Boolean(source) });
    channel.postMessage({ type: 'phase', value: phase });
    channel.postMessage({ type: 'blackout', value: blackout });
  });

  // ---------- MIDI: press Learn, touch a control here, then a pad, key or knob ----------
  let midi = null, learning = false, pendingTarget = null;
  const mappings = store.get('midi', {});
  async function startMidi() {
    if (!navigator.requestMIDIAccess) { midiStatus.textContent = 'This browser doesn’t support MIDI. Chrome and Edge do.'; return; }
    if (!midi) {
      try { midi = await navigator.requestMIDIAccess(); } catch { midiStatus.textContent = 'MIDI access was not allowed.'; return; }
      const attach = () => { for (const input of midi.inputs.values()) input.onmidimessage = onMidi; };
      attach();
      midi.onstatechange = attach;
    }
    learning = !learning;
    panel.classList.toggle('pf-learning', learning);
    midiStatus.textContent = learning
      ? 'Learning: click a phase, cue or Sensitivity, then press a pad or move a knob. Click MIDI again when done.'
      : `MIDI ready: ${[...midi.inputs.values()].map(i => i.name).join(', ') || 'no controllers connected'}.`;
  }
  function learnTarget(target) {
    pendingTarget = target;
    midiStatus.textContent = 'Now press a pad or move a knob for this control.';
  }
  function onMidi({ data }) {
    const [statusByte, number, value] = data;
    const kind = statusByte & 0xf0;
    const key = (kind === 0xb0 ? 'cc' : 'note') + ':' + (statusByte & 0x0f) + ':' + number;
    if (kind !== 0x90 && kind !== 0xb0) return;
    if (learning && pendingTarget) {
      mappings[key] = pendingTarget;
      store.set('midi', mappings);
      midiStatus.textContent = `Mapped ${key.replace(/:/g, ' ')} to ${pendingTarget.replace('phase:', '')}.`;
      pendingTarget = null;
      return;
    }
    const target = mappings[key];
    if (!target) return;
    if (target === 'gain' && kind === 0xb0) { gainInput.value = String(0.2 + (value / 127) * 3.8); store.set('gain', Number(gainInput.value)); return; }
    if (kind === 0x90 && value === 0) return;
    if (target.startsWith('phase:')) cue({ type: 'phase', value: target.slice(6) });
    else actions[target]?.();
  }

  // ---------- Start ----------
  function start() {
    document.documentElement.classList.add('pf-control');
    document.body.append(panel);
    enterRoom();
    void listDevices();
    paintCues();
    new MutationObserver(paintCues).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
  }
  if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
  window.UniversalisPerform = Object.freeze({ cue });
})();
