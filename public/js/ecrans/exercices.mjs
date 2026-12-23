import { h, bouton, champ, remplacer, lien, segments } from '../dom.mjs';
import { contenu, trouver, question } from '../contenu.mjs';
import { lister, garder } from '../magasin.mjs';
import { enClair } from '../dates.mjs';
import { provenance } from '../morceaux.mjs';
import { tirerDates, corrigerChronologie, lireAnnee } from '../histoire.mjs';
import { passesDe, lieuxDe } from './localisation.mjs';
import { long, comparer, rappel } from './etapes.mjs';

const memo = { genre: 'duels' };
const histoire = () => contenu.questions.filter(q => q.matiere === 'histoire');
const deQuestion = (type, id) => lister(type).filter(p => p.questionId === id);
const fois = (n, mot) => n ? `${mot} ${n} fois` : `Pas encore ${mot.toLowerCase()}`;
const ligne = (href, titre, detail) => h('li', {}, h('a', { href }, h('strong', {}, titre), h('span', { class: 'discret' }, detail)));

const GENRES = {
  duels: { titre: 'Duels', texte: 'Face à une question, choisissez deux auteurs en tension et justifiez votre choix. Le jury refuse les noms accumulés : chacun doit servir l\'argument.',
    liste: () => contenu.questions.map(q => h('section', {}, h('h2', {}, q.titre), h('ul', { class: 'liste' }, contenu.duels.filter(d => d.questionId === q.id).map(d => ligne(`#/duels/${d.id}`, d.sujet, fois(lister('duel').filter(f => f.duelId === d.id).length, 'Travaillé')))))) },
  periodisations: { titre: 'Périodisation', texte: 'Choisissez des bornes et des césures pour un sujet d\'histoire, puis justifiez-les par écrit. Le jury attend des césures significatives, et non des tranches égales.',
    liste: () => histoire().map(q => h('section', {}, h('h2', {}, q.titre), h('ul', { class: 'liste' }, contenu.periodisations.filter(p => p.questionId === q.id).map(p => ligne(`#/periodisation/${p.id}`, p.sujet, fois(lister('periodisation').filter(x => x.exerciceId === p.id).length, 'Travaillée')))))) },
  chronologies: { titre: 'Chronologie', texte: 'Datez six faits de mémoire. Ceux que vous manquez reviennent avant ceux que vous savez.',
    liste: () => h('ul', { class: 'liste' }, histoire().map(q => ligne(`#/chronologie/${q.id}`, q.titre, `${fois(deQuestion('chronologie', q.id).length, 'Travaillée')}, ${contenu.dates.filter(d => d.questionId === q.id).length} dates`))) },
  localisations: { titre: 'Localisation', texte: 'Placez huit lieux sur une carte muette. Ceux que vous manquez reviennent avant ceux que vous savez.',
    liste: () => h('ul', { class: 'liste' }, contenu.cartes.map(c => { const id = c.id.slice(2), p = passesDe(id), sus = new Set(p.flatMap(x => x.justes)).size, n = lieuxDe(id).length; return ligne(`#/localisation/${id}`, c.titre, p.length ? `${sus} lieu${sus > 1 ? 'x' : ''} déjà bien placé${sus > 1 ? 's' : ''} sur ${n}` : `${n} lieux, pas encore travaillés`); })) },
};

export function exercices(genre) {
  if (GENRES[genre]) memo.genre = genre;
  const texte = h('p', {}), zone = h('div', { class: 'bloc-liste ecarte' });
  const dessiner = () => { texte.textContent = ''; const g = GENRES[memo.genre]; remplacer(texte, g.texte); remplacer(zone, g.liste()); };
  dessiner();
  return h('div', { class: 'page' }, h('header', { class: 'titre' }, h('h1', {}, 'Exercices')),
    segments({ legende: 'Type d\'exercice', options: Object.entries(GENRES).map(([v, g]) => [v, g.titre]), valeur: memo.genre, surChoix: v => { memo.genre = v; dessiner(); } }), texte, zone);
}

export function chronologie(questionId) {
  const q = question(questionId);
  if (q?.matiere !== 'histoire') return null;
  const page = h('div', { class: 'page' }), retour = () => lien('Exercices', '#/exercices/chronologies', 'retour');
  const dates = tirerDates(contenu.dates.filter(d => d.questionId === q.id), deQuestion('chronologie', q.id).sort((a, b) => a.maj - b.maj));
  const melees = [...dates].sort((a, b) => a.fait.localeCompare(b.fait, 'fr')), saisies = {};

  const consigne = h('p', { class: 'aide', 'aria-live': 'polite' });
  const valider = bouton('Comparer mes dates', () => corriger());
  const verifier = () => {
    const fautives = melees.filter(d => saisies[d.id]?.trim() && lireAnnee(saisies[d.id]) === null), n = melees.filter(d => lireAnnee(saisies[d.id]) !== null).length;
    valider.disabled = !n || fautives.length > 0;
    consigne.textContent = fautives.length ? 'Écrivez chaque année en quatre chiffres, par exemple 1652.' : n < melees.length ? `${n} sur ${melees.length}. Une estimation vaut mieux qu'un blanc.` : '';
  };

  function corriger() {
    const reponses = Object.fromEntries(melees.map(d => [d.id, lireAnnee(saisies[d.id])]).filter(([, a]) => a !== null));
    const { lignes, inversions, justes } = corrigerChronologie(dates, reponses);
    let trace = garder({ id: `chronologie-${Date.now().toString(36)}`, type: 'chronologie', questionId: q.id, vues: dates.map(d => d.id), reponses, cesure: '' });
    const verdict = l => l.ecart === null ? 'Sans réponse' : l.ecart === 0 ? 'Juste' : `Vous aviez ${l.reponse}, soit ${l.ecart} an${l.ecart > 1 ? 's' : ''} d'écart`;
    remplacer(page, retour(), h('h1', { tabindex: '-1' }, justes ? `${justes} date${justes > 1 ? 's' : ''} juste${justes > 1 ? 's' : ''} sur ${lignes.length}` : 'Aucune date juste pour cette fois'),
      h('p', {}, inversions.length ? 'Ordre à revoir : ' + inversions.map(([a, b]) => `« ${a.fait} » précède « ${b.fait} »`).join(' ; ') + '.' : Object.keys(reponses).length > 1 ? 'L\'ordre des faits que vous avez datés est bon.' : null),
      h('ol', { class: 'frise' }, lignes.map(l => h('li', { class: l.ecart === 0 ? 'juste' : '' }, h('strong', { class: 'annee' }, l.d.date), h('div', {}, h('a', { href: `#/fiche/${l.d.id}` }, l.d.fait), h('p', { class: 'verdict' }, verdict(l)), h('p', {}, l.d.portee), provenance(l.d))))),
      champ({ label: 'Lequel de ces faits fait césure, et pour quel sujet ?', aide: 'Une date devient une césure quand elle change la réponse à une question. Une ou deux phrases suffisent.', lignes: 3, surSaisie: v => { trace = garder({ ...trace, cesure: v }, { differe: true }); } }),
      h('div', { class: 'actions' }, h('a', { class: 'bouton', href: '#/exercices/chronologies' }, 'Terminer')));
    scrollTo(0, 0); page.querySelector('h1').focus({ preventScroll: true });
  }

  remplacer(page, retour(), h('header', { class: 'titre' }, h('p', { class: 'discret' }, q.titre), h('h1', {}, 'Dater de mémoire')),
    h('p', {}, 'Donnez une année à chaque fait. Pour une période, une année comprise dedans est comptée juste.'),
    h('div', { class: 'datation' }, melees.map(d => h('label', {}, h('span', {}, d.fait), h('input', { type: 'text', inputmode: 'numeric', maxlength: 4, autocomplete: 'off', oninput: e => { saisies[d.id] = e.target.value; verifier(); } })))),
    consigne, valider);
  verifier();
  return page;
}

const corrige = p => [
  h('p', {}, h('strong', {}, `${p.debut.date}. `), p.debut.argument),
  p.cesures.map(c => h('div', { class: 'proposition' }, h('p', { class: 'citation' }, `${c.date} : ${c.titre}`), h('p', {}, h('strong', {}, 'Force : '), c.force), h('p', {}, h('strong', {}, 'Risque : '), c.risque))),
  h('p', {}, h('strong', {}, `${p.fin.date}. `), p.fin.argument),
  h('p', {}, h('strong', {}, 'Piège : '), p.piege), provenance(p),
];
export { corrige as corrigePeriodisation };

export const periodeVide = () => ({ debut: '', fin: '', cesures: [{ date: '', raison: '' }, { date: '', raison: '' }] });
// Bornes et césures, dans l'exercice comme dans la composition.
export function saisirPeriode(valeur, changer) {
  const zone = h('div', { class: 'plan' });
  const modifier = fn => { const p = structuredClone(valeur()); fn(p); changer(p); };
  const dessiner = () => {
    const p = valeur();
    remplacer(zone,
      champ({ label: 'Pourquoi commencer là ?', aide: 'Que change cette date pour ce sujet précis ?', lignes: 2, valeur: p.debut, surSaisie: v => modifier(x => { x.debut = v; }) }),
      p.cesures.map((c, i) => h('div', { class: 'sous-partie cesure' },
        champ({ label: `Césure ${i + 1}`, unLigne: true, placeholder: 'Une date ou une décennie', valeur: c.date, surSaisie: v => modifier(x => { x.cesures[i].date = v; }) }),
        champ({ label: `Ce qui change à la césure ${i + 1}`, lignes: 2, valeur: c.raison, surSaisie: v => modifier(x => { x.cesures[i].raison = v; }) }),
        p.cesures.length > 1 && bouton('Retirer cette césure', () => { modifier(x => x.cesures.splice(i, 1)); dessiner(); }, 'texte'))),
      p.cesures.length < 3 && bouton('Ajouter une césure', () => { modifier(x => x.cesures.push({ date: '', raison: '' })); dessiner(); }, 'texte'),
      champ({ label: 'Pourquoi s\'arrêter là ?', lignes: 2, valeur: p.fin, surSaisie: v => modifier(x => { x.fin = v; }) }));
  };
  dessiner();
  return zone;
}
export const periodePrete = p => p.cesures.some(c => c.date.trim() && long(c.raison));

export function periodisation(id) {
  const p = trouver(id);
  if (p?.famille !== 'periodisations') return null;
  let periode = periodeVide(), trace = null;
  const passees = lister('periodisation').filter(x => x.exerciceId === id).sort((a, b) => b.maj - a.maj);
  const cmp = comparer('Comparer avec des césures défendables', p.avertissement, () => periodePrete(periode), corrige(p));
  const lire = x => h('div', { class: 'proposition' }, h('p', {}, h('strong', {}, `Le ${enClair(x.maj)}`)), x.periode.debut && h('p', { class: 'ecrit' }, x.periode.debut), x.periode.cesures.filter(c => c.date.trim()).map(c => h('p', { class: 'ecrit' }, `${c.date} : ${c.raison}`)), x.periode.fin && h('p', { class: 'ecrit' }, x.periode.fin));
  return h('div', { class: 'page' }, lien('Exercices', '#/exercices/periodisations', 'retour'),
    h('header', { class: 'titre' }, h('p', { class: 'discret' }, `${question(p.questionId).titre}, périodisation`), h('h1', { class: 'sujet' }, p.sujet)),
    saisirPeriode(() => periode, x => {
      periode = x; cmp.actualiser();
      if (periodePrete(x)) trace = garder({ ...(trace ?? { id: `periodisation-${Date.now().toString(36)}`, type: 'periodisation', exerciceId: id, questionId: p.questionId }), periode: x }, { differe: true });
    }),
    cmp, rappel('histoire', ['periode']),
    passees.length > 0 && h('details', { class: 'rappel' }, h('summary', {}, 'Mes réponses précédentes'), passees.map(lire)),
    h('div', { class: 'actions pied' }, h('a', { class: 'bouton', href: '#/exercices/periodisations' }, 'Terminer')));
}
