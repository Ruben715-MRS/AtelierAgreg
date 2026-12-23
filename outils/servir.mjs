// Petit serveur local, pour essayer l'application et pour les tests.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, extname, normalize } from 'node:path';

const pub = fileURLToPath(new URL('../public', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

export function servir(port = 0, dossier = pub) {
  const serveur = createServer(async (req, res) => {
    const chemin = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    try {
      const corps = await readFile(join(dossier, chemin.endsWith('/') ? `${chemin}index.html` : chemin));
      res.writeHead(200, { 'content-type': TYPES[extname(chemin)] ?? 'text/html; charset=utf-8', 'cache-control': 'no-cache' }).end(corps);
    } catch { res.writeHead(404).end('Introuvable'); }
  });
  return new Promise(ok => serveur.listen(port, () => ok(serveur)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await servir(Number(process.env.PORT) || 4173);
  console.log(`http://localhost:${s.address().port}`);
}
