(() => {
  'use strict';

  const clamp = value => Math.max(0, Math.min(1, Number(value) || 0));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const state = { music: 0, microphone: 0, displacement: 0 };

  // Node operations come from the player's existing TSL renderer.
  function displace(position, seed, clock, amplitude, { sin, cos, vec3 }) {
    const ripple = sin(clock.mul(17).sub(position.length().mul(5)));
    const jitter = vec3(
      sin(clock.mul(31).add(seed)),
      cos(clock.mul(24).add(seed.mul(1.7))),
      sin(clock.mul(27).add(seed.mul(2.4))),
    );
    return position.add(position.mul(ripple.mul(0.023)).add(jitter.mul(0.022)).mul(amplitude));
  }

  function create(toggle, panel, waveform, getMusicVolume, responseIcon) {
    const music = panel.querySelector('[data-mu-music]');
    const microphone = panel.querySelector('[data-mu-mic]');
    const musicStrength = panel.querySelector('[data-mu-music-strength]');
    const micStrength = panel.querySelector('[data-mu-mic-strength]');
    const musicMeter = panel.querySelector('[data-mu-music-level]');
    const micMeter = panel.querySelector('[data-mu-mic-level]');
    const status = panel.querySelector('[data-mu-audio-status]');
    const controls = [music, musicStrength, microphone, micStrength];
    const remotePanels = new Set();

    function syncRemote(remote) {
      remote.inputs.forEach((input, index) => {
        const control = controls[index];
        if (input.type === 'checkbox') input.checked = control.checked;
        else if (input.value !== control.value) input.value = control.value;
      });
      remote.meters[0].value = state.music;
      remote.meters[1].value = state.microphone;
      if (remote.status.textContent !== status.textContent) remote.status.textContent = status.textContent;
    }

    function syncRemotes() {
      remotePanels.forEach(syncRemote);
    }

    let enabled = false;
    let playing = false;
    let position = 0;
    let updated = -Infinity;
    let request = 0;
    let animation;
    let stream;
    let context;
    let source;
    let analyser;
    let samples;
    let previous;

    function publish(musicLevel, micLevel, displacement) {
      if (musicLevel !== state.music) musicMeter.value = musicLevel;
      if (micLevel !== state.microphone) micMeter.value = micLevel;
      const changed = displacement !== state.displacement;
      Object.assign(state, { music: musicLevel, microphone: micLevel, displacement });
      syncRemotes();
      if (changed) dispatchEvent(new Event('mu-audio-response'));
    }

    function tick(now) {
      animation = undefined;
      if (!enabled || document.hidden) return;
      const elapsed = now - updated;
      const trackLevel = music.checked && playing && elapsed < 900 ?
        (waveform?.levelAt(position + Math.max(0, elapsed)) ?? 0) * clamp(getMusicVolume()) : 0;
      let microphoneLevel = 0;
      if (analyser && context.state === 'running') {
        analyser.getFloatTimeDomainData(samples);
        let square = 0;
        for (const sample of samples) square += sample * sample;
        const rms = Math.sqrt(square / samples.length);
        microphoneLevel = clamp((rms - 0.006) * 7);
      }
      const dt = previous === undefined ? 1 / 60 : Math.min(0.1, (now - previous) / 1000);
      previous = now;
      const target = clamp(trackLevel * Number(musicStrength.value) +
        microphoneLevel * Number(micStrength.value));
      const amount = target > state.displacement ? 0.026 : 0.115;
      const displacement = reduced.matches ? 0 :
        state.displacement + (target - state.displacement) * (1 - Math.exp(-dt / amount));
      publish(trackLevel, microphoneLevel, displacement < 0.0005 ? 0 : displacement);
      schedule();
    }

    function schedule() {
      if (animation === undefined && enabled && !document.hidden) {
        animation = requestAnimationFrame(tick);
      }
    }

    function stopMicrophone() {
      request++;
      stream?.getTracks().forEach(track => track.stop());
      source?.disconnect();
      if (context && context.state !== 'closed') void context.close().catch(() => {});
      stream = context = source = analyser = samples = undefined;
      microphone.checked = false;
      status.textContent = '';
    }

    async function startMicrophone() {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio || !navigator.mediaDevices?.getUserMedia) {
        stopMicrophone();
        status.textContent = 'Microphone input is unavailable in this browser.';
        return;
      }
      const revision = ++request;
      status.textContent = 'Waiting for microphone permission…';
      try {
        context = new Audio();
        // Start the context during the toggle gesture. There is no audio output node.
        const resumed = context.resume().then(() => true, () => false);
        const input = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        if (revision !== request) {
          input.getTracks().forEach(track => track.stop());
          return;
        }
        stream = input;
        if (!await resumed) throw Error('Audio context did not start');
        if (revision !== request) return;
        source = context.createMediaStreamSource(stream);
        analyser = context.createAnalyser();
        analyser.fftSize = 1024;
        samples = new Float32Array(analyser.fftSize);
        source.connect(analyser);
        for (const track of stream.getAudioTracks()) track.addEventListener('ended', () => {
          if (revision !== request) return;
          stopMicrophone();
          status.textContent = 'Microphone disconnected.';
          syncSources();
        });
        status.textContent = 'Microphone active';
      } catch {
        if (revision !== request) return;
        stopMicrophone();
        status.textContent = 'Microphone unavailable. Check your browser permissions.';
        syncSources();
      }
    }

    function setOpen(open) {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
    }

    function resetLevels() {
      cancelAnimationFrame(animation);
      animation = previous = undefined;
      publish(0, 0, 0);
    }

    function syncSources() {
      enabled = music.checked || microphone.checked;
      if (enabled) schedule();
      else resetLevels();
      syncRemotes();
    }

    toggle.addEventListener('click', () => setOpen(panel.hidden));
    panel.addEventListener('input', syncRemotes);
    music.addEventListener('change', syncSources);
    microphone.addEventListener('change', () => {
      if (microphone.checked) void startMicrophone();
      else stopMicrophone();
      syncSources();
    });
    panel.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
      toggle.focus();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopMicrophone();
        resetLevels();
        enabled = music.checked;
      } else schedule();
    });
    addEventListener('pagehide', () => {
      setOpen(false);
      stopMicrophone();
      music.checked = false;
      syncSources();
    });
    reduced.addEventListener('change', () => {
      if (reduced.matches) publish(state.music, state.microphone, 0);
    });

    function mountControls(remoteToggle, container) {
      remoteToggle.removeAttribute('aria-pressed');
      remoteToggle.setAttribute('aria-expanded', 'false');
      if (responseIcon) remoteToggle.innerHTML = responseIcon;
      container.hidden = true;
      const copy = panel.cloneNode(true);
      copy.removeAttribute('id');
      container.append(copy);
      const remote = {
        toggle: remoteToggle,
        inputs: Array.from(copy.querySelectorAll('input')),
        meters: copy.querySelectorAll('meter'),
        status: copy.querySelector('[data-mu-audio-status]'),
        setOpen(open) {
          container.hidden = copy.hidden = !open;
          remoteToggle.setAttribute('aria-expanded', String(open));
        },
      };
      remotePanels.add(remote);
      const listeners = new AbortController();
      const options = { signal: listeners.signal };
      remoteToggle.addEventListener('click', () => remote.setOpen(container.hidden), options);
      copy.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        remote.setOpen(false);
        remoteToggle.focus();
      }, options);
      remote.inputs.forEach((input, index) => {
        const eventType = input.type === 'checkbox' ? 'change' : 'input';
        input.addEventListener(eventType, () => {
          if (input.type === 'checkbox') controls[index].checked = input.checked;
          else controls[index].value = input.value;
          controls[index].dispatchEvent(new Event(eventType, { bubbles: true }));
          syncRemotes();
        }, options);
      });
      syncRemote(remote);
      return () => {
        listeners.abort();
        remotePanels.delete(remote);
        remote.setOpen(false);
        copy.remove();
      };
    }

    return {
      mountControls,
      playback(value) {
        playing = value;
        updated = -Infinity;
      },
      progress(ms) {
        position = Math.max(0, Number(ms) || 0);
        updated = performance.now();
      },
    };
  }

  window.MUAudioResponse = Object.freeze({
    create,
    displace,
    displacement: () => state.displacement,
  });
})();
