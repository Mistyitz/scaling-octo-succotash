<h1>How to launch</h1>
  <p>So launching it is simple either use a fetch script which is recommended because the index.html is always changing or use the code in the following sentence</p>
<h3><!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>JUSTICE+ Launcher</title>
  <style>
    body {
      background: #0d0d0d;
      color: #fff;
      font-family: system-ui, -apple-system, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100vh;
      margin: 0;
    }
    .card {
      background: #1a1a1a;
      border: 1px solid #2e2e2e;
      border-radius: 12px;
      padding: 32px;
      max-width: 420px;
      width: 90%;
      text-align: center;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
    }
    h1 {
      margin: 0 0 12px;
      font-size: 22px;
    }
    p {
      color: #aaa;
      font-size: 14px;
      line-height: 1.5;
      margin: 0 0 24px;
    }
    .saved-url {
      display: block;
      background: #000;
      border: 1px solid #333;
      color: #4ade80;
      padding: 10px;
      border-radius: 6px;
      font-family: monospace;
      font-size: 13px;
      margin-bottom: 20px;
      word-break: break-all;
    }
    .btn-group {
      display: flex;
      gap: 10px;
      justify-content: center;
    }
    button {
      padding: 12px 20px;
      font-size: 14px;
      font-weight: 600;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      transition: background 0.15s ease;
    }
    .btn-primary {
      background: #fff;
      color: #000;
    }
    .btn-primary:hover {
      background: #e2e2e2;
    }
    .btn-secondary {
      background: #2b2b2b;
      color: #fff;
      border: 1px solid #444;
    }
    .btn-secondary:hover {
      background: #383838;
    }
  </style>
</head>
<body>

  <div class="card" id="launcherCard" style="display: none;">
    <h1 id="title">JUSTICE+ Launcher</h1>
    <p id="subtitle"></p>
    <div id="urlDisplay" class="saved-url" style="display: none;"></div>
    <div id="controls" class="btn-group"></div>
  </div>

  <script>
    const STORAGE_KEY = 'justice_saved_slug';
    const currentHash = window.location.hash;

    // 1. If the URL already has a #justice-xxxxx slug, launch your GitHub code immediately
    if (/^#justice-[a-z0-9]+$/i.test(currentHash)) {
      document.body.style.background = '#000';
      document.body.innerHTML = '<p id="status">Loading JUSTICE+ from GitHub...</p>';

      fetch('https://raw.githubusercontent.com/Mistyitz/scaling-octo-succotash/main/index.html')
        .then(response => {
          if (!response.ok) throw new Error('Failed to load file: ' + response.status);
          return response.text();
        })
        .then(html => {
          document.open();
          document.write(html);
          document.close();
        })
        .catch(err => {
          document.getElementById('status').textContent = 'Error: ' + err.message;
        });
    } else {
      // 2. Otherwise, show the launcher UI and check if a slug is saved on this device
      document.getElementById('launcherCard').style.display = 'block';

      const titleEl = document.getElementById('title');
      const subtitleEl = document.getElementById('subtitle');
      const urlDisplayEl = document.getElementById('urlDisplay');
      const controlsEl = document.getElementById('controls');

      function getBaseUrl() {
        return window.location.href.split('#')[0];
      }

      function createAndLaunchNew() {
        const randomId = Math.random().toString(36).substring(2, 7);
        const slugHash = `#justice-${randomId}`;
        localStorage.setItem(STORAGE_KEY, slugHash);
        renderUI();
        window.open(getBaseUrl() + slugHash, '_blank');
      }

      function openSavedLink() {
        const savedHash = localStorage.getItem(STORAGE_KEY);
        if (savedHash) {
          window.open(getBaseUrl() + savedHash, '_blank');
        }
      }

      function renderUI() {
        const savedHash = localStorage.getItem(STORAGE_KEY);
        controlsEl.innerHTML = '';

        if (savedHash) {
          titleEl.textContent = 'You already have a link';
          subtitleEl.textContent = 'Your link is saved to this device.';
          urlDisplayEl.style.display = 'block';
          urlDisplayEl.textContent = getBaseUrl() + savedHash;

          const openBtn = document.createElement('button');
          openBtn.className = 'btn-primary';
          openBtn.textContent = 'Open Link';
          openBtn.onclick = openSavedLink;

          const newBtn = document.createElement('button');
          newBtn.className = 'btn-secondary';
          newBtn.textContent = 'Make a New One';
          newBtn.onclick = createAndLaunchNew;

          controlsEl.appendChild(openBtn);
          controlsEl.appendChild(newBtn);
        } else {
          titleEl.textContent = 'JUSTICE+ Launcher';
          subtitleEl.textContent = 'Click below to launch in a saved slugged URL.';
          urlDisplayEl.style.display = 'none';

          const launchBtn = document.createElement('button');
          launchBtn.className = 'btn-primary';
          launchBtn.textContent = 'Launch';
          launchBtn.onclick = createAndLaunchNew;

          controlsEl.appendChild(launchBtn);
        }
      }

      renderUI();
    }
  </script>
</body>
</html></h3>
