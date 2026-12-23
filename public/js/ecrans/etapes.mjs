// Morceaux communs à la composition et au dossier : comparaison, rappels du jury, évaluation, copie.
import { h, bouton, champ, remplacer, avis } from '../dom.mjs';
import { contenu } from '../contenu.mjs';
import { provenance, sources } from '../morceaux.mjs';

const NOTES = [[0, 'Absent'], [1, 'Partiel'], [2, 'Réussi']];
export const long = t => (t ?? '').trim().length >= 40;
export const criteres = (epreuve, etapes) => contenu.jury.filter(c => c.epreuve === epreuve && (!etapes || etapes.includes(c.etape)));

// Le corrigé ne s'ouvre qu'une fois la réponse personnelle commencée.
export function comparer(titre, avertissement, pret, corps) {
  const zone = h('details', { class: 'guide' }, h('summary', {}, titre), avertissement && h('p', { class: 'aide' }, avertissement), corps);
  const attente = h('p', { class: 'aide' }, `${titre} : disponible quand vous aurez écrit votre propre version.`);
  const el = h('div', {}, pret() ? zone : attente);
  el.actualiser = () => { const voulu = pret() ? zone : attente; if (el.firstChild !== voulu) remplacer(el, voulu); };
  return el;
}

export const rappel = (epreuve, etapes) => h('details', { class: 'rappel' }, h('summary', {}, 'Ce que le jury sanctionne ici'),
  h('ul', {}, criteres(epreuve, etapes).map(c => h('li', {}, h('p', {}, c.critere), h('p', { class: 'discret' }, `À éviter : ${c.erreur}`), sources(c.sources)))));

export function navEtapes(etapes, etape, faites, adresse) {
  return h('nav', { class: 'etapes', 'aria-label': 'Étapes' }, etapes.map((e, i) => h('a', {
    href: adresse(e.id), 'aria-current': e.id === etape ? 'step' : null, class: faites[e.id] ? 'faite' : '',
  }, h('span', { class: 'rang' }, String(i + 1)), h('span', {}, e.titre), faites[e.id] && h('span', { class: 'invisible' }, ', commencée'))));
}

export function evaluer({ epreuve, objet, valeurs, noter }) {
  const liste = criteres(epreuve), bilan = h('div', { class: 'note', 'aria-live': 'polite' });
  const dessiner = () => {
    const e = valeurs(), n = liste.filter(c => c.id in e).length;
    const faibles = liste.filter(c => e[c.id] === 0 || e[c.id] === 1).sort((a, b) => e[a.id] - e[b.id]).slice(0, 3);
    remplacer(bilan, h('p', {}, `${n} critère${n > 1 ? 's' : ''} évalué${n > 1 ? 's' : ''} sur ${liste.length}.`), faibles.length > 0 && [h('p', {}, h('strong', {}, 'À reprendre en premier')), h('ul', {}, faibles.map(c => h('li', {}, c.critere)))]);
  };
  dessiner();
  return h('section', {}, h('p', {}, `Jugez votre ${objet} comme un correcteur. Chaque critère vient d'un rapport du jury, dont la page est indiquée.`),
    h('ol', { class: 'criteres' }, liste.map(c => h('li', {}, h('fieldset', {}, h('legend', {}, c.critere),
      h('p', { class: 'discret' }, `À éviter : ${c.erreur}`),
      h('div', { class: 'trois' }, NOTES.map(([v, t]) => h('label', {}, h('input', { type: 'radio', name: c.id, checked: valeurs()[c.id] === v, onchange: () => { noter(c.id, v); dessiner(); } }), h('span', {}, t)))),
      provenance(c))))), bilan);
}

export function copierTexte({ texte, retour, surCopie, surRetour }) {
  const zone = h('textarea', { readonly: true, rows: 12, 'aria-label': 'Texte à coller dans Claude', value: texte });
  const copier = async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(texte); ok = true; } catch { zone.focus(); zone.select(); zone.setSelectionRange(0, texte.length); try { ok = document.execCommand('copy'); } catch { ok = false; } }
    if (ok) { surCopie(); avis('Texte copié. Collez-le dans une conversation avec Claude.'); }
    else avis('La copie automatique est bloquée. Le texte est sélectionné : copiez-le à la main.');
  };
  return h('section', {}, h('p', {}, "Ce texte réunit votre travail et les critères du jury. Collez-le dans Claude : l'application n'envoie rien d'elle-même."),
    bouton('Copier le texte de correction', copier), zone,
    h('p', { class: 'aide' }, 'La réponse de Claude reste un avis à vérifier, et non celui d\'un jury.'),
    champ({ label: 'Ce que je retiens de la correction', lignes: 4, valeur: retour, surSaisie: surRetour }));
}
