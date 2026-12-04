(() => {
  'use strict';

  const FRAME_INTERVAL = 1000 / 24;
  const MAX_CELLS = 24000;
  const PARTICLES_PER_TRIANGLE = 6;

  function noise(seed) {
    let value = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
    value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
    return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
  }

  // Split each cell into alternating triangles and scatter fixed points inside them.
  function particleMesh(width, height) {
    const spacing = Math.max(5, Math.sqrt(width * height / MAX_CELLS));
    const columns = Math.max(1, Math.floor(width / spacing));
    const rows = Math.max(1, Math.floor(height / spacing));
    const triangles = columns * rows * 2;
    const samples = new Uint32Array(triangles);
    const points = new Uint32Array(triangles * PARTICLES_PER_TRIANGLE);
    const cellWidth = width / columns;
    const cellHeight = height / rows;
    let triangle = 0;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const flipped = (column + row) % 2 !== 0;
        for (let side = 0; side < 2; side++, triangle++) {
          samples[triangle] = 4 * ((2 * row + side) * (2 * columns) +
            2 * column + (flipped ? side : 1 - side));
          for (let point = 0; point < PARTICLES_PER_TRIANGLE; point++) {
            const index = triangle * PARTICLES_PER_TRIANGLE + point;
            let x = noise(2 * index + 1);
            let y = noise(2 * index + 2);
            if (x + y > 1) {
              x = 1 - x;
              y = 1 - y;
            }
            if (side) {
              x = 1 - x;
              y = 1 - y;
            }
            if (!flipped) x = 1 - x;
            const pixelX = Math.min(width - 1, Math.floor((column + x) * cellWidth));
            const pixelY = Math.min(height - 1, Math.floor((row + y) * cellHeight));
            points[index] = pixelY * width + pixelX;
          }
        }
      }
    }
    return { columns, rows, samples, points };
  }

  function create(root, button, expand, onActiveChange) {
    const canvas = document.createElement('canvas');
    const sampleCanvas = document.createElement('canvas');
    const output = canvas.getContext('2d');
    const sampler = sampleCanvas.getContext('2d', { willReadFrequently: true });
    if (!output || !sampler) return null;

    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    const status = document.createElement('p');
    status.className = 'mu-camera-status';
    status.setAttribute('role', 'status');
    canvas.id = 'mu-camera-particles';
    canvas.className = 'mu-camera-particles';
    canvas.hidden = true;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Live camera particles');
    button.setAttribute('aria-controls', canvas.id);
    button.setAttribute('aria-pressed', 'false');
    const colourPicker = document.createElement('input');
    colourPicker.type = 'color';
    colourPicker.value = '#ffffff';
    colourPicker.className = 'mu-camera-colour';
    colourPicker.setAttribute('aria-label', 'Camera particle colour');
    colourPicker.title = 'Camera particle colour';
    colourPicker.hidden = true;
    button.after(colourPicker);
    root.append(canvas);
    root.querySelector('.ssc-controls').after(status);

    let request = 0;
    let pending = false;
    let stream;
    let frame;
    let mesh;
    let image;
    let mirrored = true;
    let lastFrame = -Infinity;
    let lastVideoTime = -1;
    let lastDisplacement = 0;
    let lastColour = '';
    let palette;
    let lastPalette;

    colourPicker.addEventListener('input', () => { palette = undefined; });

    function setPalette(colours) {
      palette = colours?.map(hex => Number.parseInt(hex.slice(1), 16));
      if (!palette) colourPicker.value = '#ffffff';
    }

    function render(now) {
      if (!stream || video.readyState < 2) return;
      const width = root.clientWidth;
      const height = root.clientHeight;
      if (width < 1 || height < 1) return;

      const resize = !mesh || canvas.width !== width || canvas.height !== height;
      const displacement = window.MUAudioResponse?.displacement() || 0;
      const colour = colourPicker.value;
      if (!resize && colour === lastColour && palette === lastPalette && video.currentTime === lastVideoTime &&
          !displacement && !lastDisplacement) return;
      if (resize) {
        canvas.width = width;
        canvas.height = height;
        mesh = particleMesh(width, height);
        image = output.createImageData(width, height);
        sampleCanvas.width = mesh.columns * 2;
        sampleCanvas.height = mesh.rows * 2;
      }
      sampler.setTransform(mirrored ? -1 : 1, 0, 0, 1, mirrored ? sampleCanvas.width : 0, 0);
      // Map the whole frame across the viewport so each source edge remains visible.
      sampler.drawImage(video, 0, 0, sampleCanvas.width, sampleCanvas.height);
      const source = sampler.getImageData(0, 0, sampleCanvas.width, sampleCanvas.height).data;
      const pixels = image.data;
      pixels.fill(0);
      const tint = Number.parseInt(colour.slice(1), 16);

      for (let triangle = 0; triangle < mesh.samples.length; triangle++) {
        const sample = mesh.samples[triangle];
        const luminance = (0.2126 * source[sample] + 0.7152 * source[sample + 1] +
          0.0722 * source[sample + 2]) / 255;
        const tone = Math.max(0, (luminance - 0.04) / 0.96);
        const density = Math.pow(tone, 1.35) * PARTICLES_PER_TRIANGLE;
        // Preserve the camera’s tone and density while assigning IISA swatches.
        const colour = palette ? palette[Math.round(tone * (palette.length - 1))] : tint;
        const brightness = palette ? 1 : (115 + 140 * tone) / 255;
        const r = ((colour >> 16) & 255) * brightness;
        const g = ((colour >> 8) & 255) * brightness;
        const b = (colour & 255) * brightness;
        const start = triangle * PARTICLES_PER_TRIANGLE;
        for (let point = 0; point < density; point++) {
          const index = start + point;
          if (point + noise(index + 941) >= density) continue;
          const position = mesh.points[index];
          let x = position % width;
          let y = Math.floor(position / width);
          if (displacement > 0) {
            const wave = now / 52 - Math.hypot(x - width / 2, y - height / 2) / 48;
            x += Math.round(Math.sin(wave + point * 1.3) * displacement * 14);
            y += Math.round(Math.cos(wave + point * 1.7) * displacement * 14);
            if (x < 0 || x >= width || y < 0 || y >= height) continue;
          }
          const pixel = 4 * (y * width + x);
          pixels[pixel] = r;
          pixels[pixel + 1] = g;
          pixels[pixel + 2] = b;
          pixels[pixel + 3] = 255;
        }
      }

      output.putImageData(image, 0, 0);
      lastVideoTime = video.currentTime;
      lastDisplacement = displacement;
      lastColour = colour;
      lastPalette = palette;
    }

    function tick(now) {
      if (!stream) return;
      if (now - lastFrame >= FRAME_INTERVAL) {
        lastFrame = now - (Number.isFinite(lastFrame) ? (now - lastFrame) % FRAME_INTERVAL : 0);
        render(now);
      }
      frame = requestAnimationFrame(tick);
    }

    function stop(message = '') {
      if (!pending && !stream) return;
      request++;
      pending = false;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach(track => track.stop());
      stream = undefined;
      video.srcObject = null;
      canvas.hidden = true;
      colourPicker.hidden = true;
      canvas.width = canvas.height = 1;
      mesh = image = undefined;
      button.setAttribute('aria-pressed', 'false');
      button.title = 'Start camera particles';
      root.removeAttribute('data-mu-camera');
      status.textContent = message;
      onActiveChange(false);
    }

    async function start() {
      expand();
      if (!navigator.mediaDevices?.getUserMedia) {
        status.textContent = 'Camera particles require camera access in a secure browser.';
        return;
      }
      const revision = ++request;
      pending = true;
      button.setAttribute('aria-pressed', 'true');
      button.title = 'Stop camera particles';
      status.textContent = 'Waiting for camera permission…';
      try {
        const input = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'user' }, width: { ideal: 640 }, height: { ideal: 480 },
            frameRate: { ideal: 24, max: 30 } },
          audio: false,
        });
        if (revision !== request) {
          input.getTracks().forEach(track => track.stop());
          return;
        }
        stream = input;
        if (document.hidden) {
          stop();
          return;
        }
        const track = input.getVideoTracks()[0];
        mirrored = track.getSettings().facingMode !== 'environment';
        track.addEventListener('ended', () => {
          if (revision === request) stop('Camera disconnected.');
        }, { once: true });
        video.srcObject = input;
        await video.play();
        if (revision !== request) return;
        pending = false;
        lastFrame = -Infinity;
        lastVideoTime = -1;
        lastDisplacement = 0;
        canvas.hidden = false;
        colourPicker.hidden = false;
        root.dataset.muCamera = 'active';
        onActiveChange(true);
        status.textContent = 'Live camera particles';
        frame = requestAnimationFrame(tick);
      } catch (error) {
        if (revision !== request) return;
        const message = {
          NotAllowedError: 'Camera permission was denied. Allow camera access to try again.',
          NotFoundError: 'No camera was found.',
          NotReadableError: 'The camera is unavailable or in use by another app.',
        }[error.name];
        stop(message || 'The camera could not start.');
      }
    }

    button.addEventListener('click', () => {
      if (pending || stream) stop();
      else void start();
    });
    window.addEventListener('pagehide', () => stop());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && stream) stop();
    });
    return { stop, setPalette };
  }

  window.MUCameraParticles = Object.freeze({ create });
})();
