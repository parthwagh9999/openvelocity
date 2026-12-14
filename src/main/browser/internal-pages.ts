export function renderInternalPageHtml(url: string): string {
  const parsed = new URL(url);
  if (parsed.hostname === 'newtab' || parsed.pathname === '/newtab') {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>OPENVELOCITY — Start</title>
  <style>
    :root { color-scheme: dark light; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: linear-gradient(145deg, #0f172a 0%, #111827 55%, #1e1b4b 100%);
      color: #f8fafc;
    }
    .card {
      max-width: 640px;
      width: 100%;
      background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.12);
      border-radius: 18px;
      padding: 28px;
      backdrop-filter: blur(12px);
    }
    .brand { font-size: 12px; letter-spacing: 0.22em; text-transform: uppercase; color: #60a5fa; font-weight: 700; }
    h1 { font-size: 26px; margin-top: 8px; font-weight: 700; }
    p { margin-top: 8px; color: #cbd5e1; font-size: 14px; line-height: 1.5; }
    form { margin-top: 20px; display: flex; gap: 8px; }
    input {
      flex: 1; padding: 11px 14px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.18);
      background: rgba(15,23,42,0.75); color: #f8fafc; font-size: 14px; outline: none;
    }
    input:focus { border-color: #60a5fa; }
    button {
      padding: 11px 18px; border-radius: 10px; border: none; cursor: pointer;
      background: #2563eb; color: #fff; font-weight: 600; font-size: 14px;
    }
    .links { margin-top: 20px; display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; }
    a {
      display: block; padding: 10px 12px; border-radius: 10px; text-decoration: none;
      color: #e2e8f0; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.08);
      font-size: 13px; font-weight: 500; transition: background 0.15s;
    }
    a:hover { background: rgba(96,165,250,0.2); border-color: rgba(96,165,250,0.45); }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">OPENVELOCITY · THE WEB WITHOUT LIMITS</div>
    <h1>Spatial Browsing Ready</h1>
    <p>Enter any URL or search query below, or jump directly to a research destination.</p>
    <form id="qform">
      <input id="q" type="text" placeholder="Search DuckDuckGo or enter URL (e.g. wikipedia.org)..." autofocus />
      <button type="submit">Go</button>
    </form>
    <div class="links">
      <a href="https://en.wikipedia.org">Wikipedia</a>
      <a href="https://developer.mozilla.org">MDN Web Docs</a>
      <a href="https://news.ycombinator.com">Hacker News</a>
      <a href="https://github.com">GitHub</a>
    </div>
  </div>
  <script>
    document.getElementById('qform').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('q').value.trim();
      if (!val) return;
      if (/^https?:\\/\\//i.test(val)) location.href = val;
      else if (!val.includes(' ') && val.includes('.')) location.href = 'https://' + val;
      else location.href = 'https://duckduckgo.com/?q=' + encodeURIComponent(val);
    });
  </script>
</body>
</html>`;
  }

  return `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:32px;"><h2>OPENVELOCITY</h2><p>Unknown internal page.</p></body></html>`;
}
