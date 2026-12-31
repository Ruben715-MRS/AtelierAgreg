import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';

const racine = fileURLToPath(new URL('..', import.meta.url));
const pub = join(racine, 'public');

export function produire() {
  const modele = readFileSync(join(racine, 'outils/sw.modele.js'), 'utf8');
  const fichiers = readdirSync(pub, { recursive: true, withFileTypes: true })
    .filter(f => f.isFile() && f.name !== 'sw.js' && f.name !== '_headers' && !f.name.startsWith('.'))
    .map(f => relative(pub, join(f.parentPath, f.name)).split(sep).join('/')).sort();
  const empreinte = createHash('sha256').update(modele);
  for (const f of fichiers) empreinte.update(f).update(readFileSync(join(pub, f)));
  const liste = ['./', ...fichiers.filter(f => f !== 'index.html')];
  return modele.replace('__VERSION__', empreinte.digest('hex').slice(0, 12)).replace('__FICHIERS__', JSON.stringify(liste, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(join(pub, 'sw.js'), produire());
  console.log('public/sw.js à jour');
}
