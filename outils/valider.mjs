import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { controler } from './schema.mjs';
import { controlerFiabilite } from './regles.mjs';

const racine = fileURLToPath(new URL('..', import.meta.url));
const lire = chemin => JSON.parse(readFileSync(join(racine, chemin), 'utf8'));

export function charger() {
  const index = lire('public/contenu/index.json');
  const contenu = Object.fromEntries([...index.communs, ...index.parQuestion, ...index.histoire].map(t => [t, []]));
  for (const t of index.communs) contenu[t] = lire(`public/contenu/${t}.json`);
  for (const q of index.questions) for (const t of index.parQuestion) contenu[t].push(...lire(`public/contenu/${q.dossier}/${t}.json`));
  for (const q of index.questions.filter(q => q.matiere === 'histoire')) for (const t of index.histoire) contenu[t].push(...lire(`public/contenu/${q.dossier}/${t}.json`));
  return contenu;
}

export function valider(contenu = charger()) {
  const erreurs = [];
  for (const [type, liste] of Object.entries(contenu)) erreurs.push(...controler(liste, lire(`schemas/${type}.schema.json`), type));
  if (!erreurs.length) erreurs.push(...controlerFiabilite(contenu));
  if (existsSync(join(racine, 'public/sources'))) erreurs.push('public/sources existe : les documents ne doivent jamais être déployés');
  return erreurs;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const contenu = charger();
  const erreurs = valider(contenu);
  if (erreurs.length) {
    console.error(erreurs.join('\n'));
    process.exit(1);
  }
  const bilan = Object.entries(contenu).map(([t, l]) => `${t} ${l.length}`).join(', ');
  const aVerifier = Object.values(contenu).flat().filter(x => x.statut === 'a-verifier').length;
  console.log(`Contenu valide : ${bilan}. À vérifier : ${aVerifier}.`);
}
