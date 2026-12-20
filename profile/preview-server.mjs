import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 4173);

const MIME = {
  '.svg': 'image/svg+xml; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

function renderReadmeStack(config, mode) {
  const img = (base, alt, width) =>
    `<img src="/profile/cards/${base}-${mode}.svg" alt="${alt}" width="${width}" />`;

  const projects = (config.projects ?? []).slice(0, 4);
  const links = (config.links ?? []).slice(0, 4);

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((p, j) => {
      const idx = i + j + 1;
      return `<a href="${p.url}" target="_blank" rel="noreferrer">${img(`project-${idx}`, p.name, '49%')}</a>`;
    });
    projectRows.push(`<p class="row pair">${pair.join('')}</p>`);
  }

  const linkRow = links
    .map((l, i) => `<a href="${l.url}" target="_blank" rel="noreferrer">${img(`link-${i + 1}`, l.label, '23%')}</a>`)
    .join('');

  return `
    <div class="stack">
      <p class="row">${img('header', 'Header', '100%')}</p>
      <p class="row">${img('about', 'About', '100%')}</p>
      <p class="row">${img('stack', 'Stack', '100%')}</p>
      <p class="row pair">${img('stats', 'Stats', '49%')}${img('languages', 'Languages', '49%')}</p>
      <p class="row">${img('streak', 'Streak', '100%')}</p>
      <p class="row">${img('projects-heading', 'Projects', '100%')}</p>
      ${projectRows.join('\n      ')}
      <p class="row quad">${linkRow}</p>
      <p class="row">${img('footer', 'Footer', '100%')}</p>
    </div>
  `;
}

function buildHtml(config) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${config.username} — GitHub Profile Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      background: #1a1617;
      color: #f5ece6;
    }
    header {
      position: sticky;
      top: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 12px 24px;
      background: rgba(20, 10, 11, 0.92);
      border-bottom: 1px solid #2e1a1c;
      backdrop-filter: blur(8px);
    }
    .title { font-size: 13px; font-weight: 700; letter-spacing: 0.04em; }
    .controls { display: flex; gap: 8px; flex-wrap: wrap; }
    button {
      font: inherit;
      font-size: 12px;
      padding: 6px 12px;
      border-radius: 6px;
      border: 1px solid #3c2225;
      background: #24100f;
      color: #f5ece6;
      cursor: pointer;
    }
    button.active {
      background: #e1141a;
      border-color: #e1141a;
      color: #fff;
      font-weight: 700;
    }
    main {
      padding: 28px 20px 64px;
      display: flex;
      justify-content: center;
      gap: 24px;
      flex-wrap: wrap;
    }
    .panel {
      width: 100%;
      max-width: 960px;
      border-radius: 12px;
      padding: 32px;
      border: 1px solid;
    }
    .panel.light {
      background: #ffffff;
      border-color: #d0d7de;
      color: #1f2328;
    }
    .panel.dark {
      background: #0d1117;
      border-color: #30363d;
      color: #e6edf3;
    }
    .panel-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      margin-bottom: 16px;
      opacity: 0.7;
    }
    .stack { max-width: 896px; margin: 0 auto; }
    .row { margin: 0 0 12px; text-align: center; line-height: 0; }
    .row.pair { display: flex; justify-content: space-between; gap: 1.5%; }
    .row.pair > a, .row.pair > img { display: block; width: 49%; }
    .row.pair > a img { width: 100%; }
    .row.quad { display: flex; justify-content: space-between; gap: 1.5%; }
    .row.quad > a { display: block; width: 23.8%; }
    .row.quad > a img { width: 100%; }
    img { display: inline-block; max-width: 100%; height: auto; border: 0; }
    body.mode-light .panel.dark { display: none; }
    body.mode-dark .panel.light { display: none; }
    body.mode-side .panel { max-width: calc(50% - 12px); padding: 20px; min-width: 420px; }
    body.mode-side main { max-width: 1920px; margin: 0 auto; }
  </style>
</head>
<body class="mode-side">
  <header>
    <div class="title">${config.username} · Animated SVG Cards (GitHub README width 896px)</div>
    <div class="controls">
      <button data-mode="light">Light</button>
      <button data-mode="dark">Dark</button>
      <button data-mode="side" class="active">Side by Side</button>
      <button id="replay">Replay Animations</button>
    </div>
  </header>
  <main>
    <section class="panel light">
      <div class="panel-label">Light Mode · GitHub #FFFFFF</div>
      ${renderReadmeStack(config, 'light')}
    </section>
    <section class="panel dark">
      <div class="panel-label">Dark Mode · GitHub #0D1117</div>
      ${renderReadmeStack(config, 'dark')}
    </section>
  </main>
  <script>
    const buttons = document.querySelectorAll('button[data-mode]');
    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        buttons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.body.className = 'mode-' + btn.dataset.mode;
      });
    });
    document.getElementById('replay').addEventListener('click', () => {
      const ts = Date.now();
      document.querySelectorAll('img[src$=".svg"], img[src*=".svg?"]').forEach(img => {
        const base = img.getAttribute('src').split('?')[0];
        img.setAttribute('src', base + '?t=' + ts);
      });
    });
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (pathname === '/' || pathname === '/index.html') {
      const config = JSON.parse(await readFile(resolve(__dirname, 'config.json'), 'utf8'));
      const html = buildHtml(config);
      res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' });
      res.end(html);
      return;
    }

    if (pathname.startsWith('/profile/cards/') && pathname.endsWith('.svg')) {
      const safeName = pathname.slice('/profile/cards/'.length);
      if (safeName.includes('/') || safeName.includes('..')) {
        res.writeHead(400);
        res.end('Bad request');
        return;
      }
      const filePath = resolve(ROOT, 'profile', 'cards', safeName);
      const data = await readFile(filePath);
      res.writeHead(200, { 'Content-Type': MIME[extname(filePath)], 'Cache-Control': 'no-store' });
      res.end(data);
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    res.writeHead(500);
    res.end(String(err.message || err));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://localhost:${PORT}`);
});
