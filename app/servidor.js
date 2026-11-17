// Servidor local com recarga automatica: a aba recarrega quando qualquer arquivo muda
const http = require('http'), fs = require('fs'), path = require('path');
const raiz = __dirname, porta = 8125;
let versao = Date.now();
fs.watch(raiz, { recursive: true }, () => { versao = Date.now(); });
const tipos = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
const injetar = `<script>(()=>{let v;setInterval(async()=>{try{const r=await(await fetch('/__versao')).text();if(v&&r!==v)location.reload();v=r}catch{}},1000)})()</script>`;
http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/__versao') { res.writeHead(200, { 'Cache-Control': 'no-store' }); return res.end(String(versao)); }
  const arq = path.join(raiz, url === '/' ? 'index.html' : url);
  if (!arq.startsWith(raiz)) { res.writeHead(403); return res.end(); }
  fs.readFile(arq, (err, dados) => {
    if (err) { res.writeHead(404); return res.end('404'); }
    const ext = path.extname(arq);
    res.writeHead(200, { 'Content-Type': (tipos[ext] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(ext === '.html' ? dados.toString().replace('</body>', injetar + '</body>') : dados);
  });
}).listen(porta, () => console.log('http://localhost:' + porta));
