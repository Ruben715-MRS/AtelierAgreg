import { h } from './dom.mjs';
import { source, STATUTS, ECHELLES, corps } from './contenu.mjs';

export const statut = s => h('span', { class: `statut ${s}` }, STATUTS[s]);

const lien = s => s.url ? h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.ref) : s.ref;

export function sources(refs) {
  return h('ul', { class: 'sources' }, refs.map(r => {
    const s = source(r.id);
    return h('li', {},
      lien(s),
      r.page && `, p. ${r.page}`, s.detail && h('span', { class: 'discret' }, `. ${s.detail}`),
      s.niveau === 4 && h('span', { class: 'discret' }, '. Notes personnelles, sans source'));
  }));
}

export const provenance = x => h('details', { class: 'provenance' },
  h('summary', {}, statut(x.statut), h('span', {}, `${x.sources.length} source${x.sources.length > 1 ? 's' : ''}`)), sources(x.sources));

export const textes = x => corps(x).map(([titre, texte]) => [titre && h('h3', {}, titre), h('p', {}, texte)]);

// Un point attendu s'explique toujours. Sous une fiche vérifiée, l'étiquette signale l'explication qui ne l'est pas.
export const explication = (x, n, attributs = {}) => {
  const e = x.explications[n];
  return h('p', { class: 'explication', ...attributs }, e.texte, e.statut !== x.statut && [' ', statut(e.statut)],
    e.sources && h('span', { class: 'appui' }, 'Source : ', e.sources.map((id, i) => [i > 0 && ' ; ', lien(source(id))])));
};
const seulesAVerifier = x => x.explications.some(e => e.statut !== x.statut);
export const avertirExplications = x => seulesAVerifier(x) && h('p', { class: 'aide' }, "« À vérifier » : ce complément n'a pas été contrôlé dans une source. Les autres explications reformulent la fiche ou définissent un mot.");

// Barre d'échelle de carte : les échelles couvertes sont encrées.
export function barreEchelles(couvertes, { legende = true } = {}) {
  const noms = Object.keys(ECHELLES);
  const dit = noms.filter(e => couvertes.has(e)).map(e => ECHELLES[e].toLowerCase()).join(', ') || 'aucune';
  return h('div', { class: 'barre-echelles', role: 'img', 'aria-label': `Échelles couvertes : ${dit}` },
    noms.map(e => h('span', { class: couvertes.has(e) ? 'plein' : '' }, legende && ECHELLES[e])));
}

export function progression(valeur, total, texte) {
  return h('div', { class: 'progression' }, h('p', {}, texte), h('progress', { value: String(valeur), max: String(total || 1), 'aria-label': texte }));
}
