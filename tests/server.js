// Kleiner Dateiserver für die Tests: liefert den Projektordner auf einem freien Port aus,
// mit denselben Kopfzeilen wie die Veröffentlichung (_headers). So fällt im Test auf, was die Content-Security-Policy sperrt.
const http = require('http'), fs = require('fs'), path = require('path');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
module.exports = () => new Promise(resolve => {
  const root = path.join(__dirname, '..');
  const block = fs.readFileSync(path.join(root, '_headers'), 'utf8').split(/\n\s*\n/)[0].split('\n').slice(1); // die Zeilen unter /*
  const headers = Object.fromEntries(block.map(line => line.trim().split(/:\s*(.*)/s).slice(0, 2)).filter(([, v]) => v));
  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'), file = path.join(root, name);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404, headers); res.end('404'); return; }
    res.writeHead(200, { ...headers, 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
  });
  server.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }));
});
