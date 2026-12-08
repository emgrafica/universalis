// Gallery manager: uploads stream straight to the server with a progress bar.
(() => {
  'use strict';
  for (const form of document.querySelectorAll('.upload-form')) {
    const input = form.querySelector('input[type=file]');
    const bar = form.querySelector('progress');
    const status = form.querySelector('.upload-status');
    form.addEventListener('submit', event => {
      event.preventDefault();
      const file = input.files[0];
      if (!file) return;
      if (file.size > 250 * 1048576) { status.textContent = 'That file is over 250 MB.'; return; }
      const request = new XMLHttpRequest();
      request.open('PUT', form.dataset.action + '?name=' + encodeURIComponent(file.name));
      request.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      request.upload.addEventListener('progress', e => { if (e.lengthComputable) bar.value = Math.round(e.loaded / e.total * 100); });
      request.addEventListener('load', () => {
        let answer = {};
        try { answer = JSON.parse(request.responseText); } catch {}
        if (request.status === 201) { status.textContent = 'Uploaded.'; location.reload(); }
        else { status.textContent = answer.error || 'The upload didn’t complete.'; bar.hidden = true; }
      });
      request.addEventListener('error', () => { status.textContent = 'The upload didn’t complete. Check your connection.'; bar.hidden = true; });
      bar.hidden = false;
      bar.value = 0;
      status.textContent = 'Uploading ' + file.name + '…';
      request.send(file);
    });
  }
})();
