import { h, remplacer, lien, segments } from '../dom.mjs';
import { contenu, fiches, trouver, nommer, question, TYPES } from '../contenu.mjs';
import { reglages } from '../magasin.mjs';
import { statut, sources, textes, explication, avertirExplications, barreEchelles } from '../morceaux.mjs';

const memo = { type: 'notions', question: 'toutes', cherche: '' };
const plat = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function listeFiches() {
  const zone = h('ul', { class: 'liste' }), masquer = reglages().masquerAVerifier;
  const dessiner = () => {
    const mots = plat(memo.cherche).split(/\s+/).filter(Boolean);
    const l = fiches().filter(x => memo.question === 'toutes' || x.questionId === memo.question).filter(x => !(masquer && x.statut !== 'verifie'))
      .filter(x => mots.length ? mots.every(m => plat([nommer(x), x.lieu, x.reponse, x.these, x.faits, x.portee, ...(x.themes ?? [])].join(' ')).includes(m)) : x.famille === memo.type);
    remplacer(zone, l.length ? l.map(x => h('li', {}, h('a', { href: `#/fiche/${x.id}` }, h('strong', {}, nommer(x)), h('span', { class: 'discret' }, [x.lieu, mots.length ? TYPES[x.famille] : null, memo.question === 'toutes' ? question(x.questionId).court : null].filter(Boolean).join(', ')), x.statut !== 'verifie' && statut(x.statut)))) : h('li', { class: 'vide' }, `Aucune fiche ne contient « ${memo.cherche} ».`));
  };
  dessiner();
  return h('div', { class: 'page' }, h('header', { class: 'titre' }, h('h1', {}, 'Fiches')),
    h('input', { type: 'search', placeholder: 'Rechercher dans toutes les fiches', 'aria-label': 'Rechercher dans toutes les fiches', value: memo.cherche, oninput: e => { memo.cherche = e.target.value; dessiner(); } }),
    segments({ legende: 'Question au programme', options: [['toutes', 'Toutes'], ...contenu.questions.map(q => [q.id, q.court])], valeur: memo.question, surChoix: v => { memo.question = v; dessiner(); } }),
    segments({ legende: 'Type de fiche', options: Object.entries(TYPES).map(([v, t]) => [v, `${t}s`]), valeur: memo.type, surChoix: v => { memo.type = v; dessiner(); } }),
    zone, masquer && h('p', { class: 'aide' }, 'Les fiches à vérifier sont masquées. ', lien('Changer ce réglage', '#/reglages')));
}

export function fiche(id) {
  const x = trouver(id);
  if (!TYPES[x?.famille]) return null;
  return h('div', { class: 'page fiche' }, lien('Fiches', '#/fiches', 'retour'),
    h('header', { class: 'titre' }, h('p', { class: 'discret' }, `${TYPES[x.famille]}, ${question(x.questionId).titre}`), h('h1', {}, nommer(x)), statut(x.statut)),
    x.echelles && barreEchelles(new Set(x.echelles)),
    x.statut !== 'verifie' && h('p', { class: 'note' }, "Aucune source consultée ne confirme cette fiche. Vérifiez-la avant de l'employer dans une copie."),
    textes(x), h('h2', {}, 'À savoir redire'), h('ul', { class: 'points' }, x.attendus.map((a, n) => h('li', {}, h('strong', {}, a), explication(x, n)))), avertirExplications(x),
    h('h2', {}, 'Sources'), sources(x.sources));
}
