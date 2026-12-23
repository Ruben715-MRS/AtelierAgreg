import { h, bouton, champ, lien, segments, remplacer } from '../dom.mjs';
import { contenu, trouver, question, estHistoire } from '../contenu.mjs';
import { lister, garder } from '../magasin.mjs';
import { etapesDe, avancement, etapeSuivante, estFini, ETAPES_DOSSIER, avancementDossier, etapeSuivanteDossier, estFiniDossier, dossierId } from '../programme.mjs';
import { enClair } from '../dates.mjs';
import { provenance } from '../morceaux.mjs';
import { periodeVide } from './exercices.mjs';

const memo = { question: null };

export function creerTravail(sujet, intitule, questionId) {
  const histoire = estHistoire(sujet?.questionId ?? questionId);
  return garder({
    id: `travail-${Date.now().toString(36)}`, type: 'travail', sujetId: sujet?.id ?? null, questionId: sujet?.questionId ?? questionId ?? null, intitule: sujet?.intitule ?? intitule, cree: Date.now(),
    termes: '', contexte: '', problematique: '', conclusion: '', croquis: [], evaluation: {}, ...(histoire && { matiere: 'histoire', periode: periodeVide(), debat: '' }),
    parties: [1, 2, 3].map(() => ({ titre: '', transition: '', sousParties: [1, 2].map(() => ({ titre: '', exemples: [] })) })),
  });
}
const ouvrirTravail = w => { location.hash = `#/travail/${w.id}/${etapeSuivante(w)}`; };
const bilan = (fini, etapes, a, mot) => fini ? mot : `${etapes.filter(e => a[e.id]).length} étape(s) sur ${etapes.length}`;
const resume = w => bilan(estFini(w), etapesDe(w), avancement(w), 'Plan évalué');
const resumeDossier = w => bilan(estFiniDossier(w), ETAPES_DOSSIER, avancementDossier(w), 'Dossier évalué');
const origine = s => s.nature === 'tombe' ? `Tombé en ${s.session}` : 'Sujet proposé';
const ligne = (href, titre, detail) => h('li', {}, h('a', { href }, h('strong', {}, titre), h('span', { class: 'discret' }, detail)));

export function composer() {
  const commences = lister('dossier').filter(w => trouver(dossierId(w)));
  const travaux = [...lister('travail').map(w => ({ maj: w.maj, href: `#/travail/${w.id}/${etapeSuivante(w)}`, titre: w.intitule, etat: resume(w) })),
    ...commences.map(w => ({ maj: w.maj, href: `#/dossier/${dossierId(w)}/${etapeSuivanteDossier(w)}`, titre: trouver(dossierId(w)).intitule, etat: `Dossier, ${resumeDossier(w).toLowerCase()}` }))].sort((a, b) => b.maj - a.maj);
  memo.question ??= contenu.questions[0].id;
  let libre = '', questionLibre = memo.question;
  const go = bouton('Travailler ce sujet', () => ouvrirTravail(creerTravail(null, libre.trim(), questionLibre || null)), 'clair', { disabled: true });
  const sujets = h('div', { class: 'bloc-liste' });
  const dessiner = () => {
    const l = contenu.sujets.filter(s => s.questionId === memo.question), tombes = l.filter(s => s.nature === 'tombe');
    remplacer(sujets, estHistoire(memo.question) && h('p', {}, 'Composition d\'histoire : la périodisation y remplace le croquis, et les critères sont ceux de cette épreuve.'), h('p', { class: 'aide' }, tombes.length ? "Un sujet réellement tombé en 2026, avec les pistes du rapport. Les autres sont proposés par l'application, à partir du programme."
      : "Aucun sujet de composition sur cette question n'a été trouvé dans les sessions consultées. Ceux-ci sont proposés par l'application, à partir du programme."),
    h('ul', { class: 'liste' }, [...tombes, ...l.filter(s => s.nature !== 'tombe')].map(s => ligne(`#/sujet/${s.id}`, s.intitule, `${origine(s)}${s.guide ? ', avec un exemple de traitement' : ''}`))));
  };
  dessiner();
  return h('div', { class: 'page' },
    h('header', { class: 'titre' }, h('h1', {}, 'Composer'), h('p', {}, "Du sujet au plan détaillé, ou du corpus aux réponses. Écrivez d'abord, comparez ensuite.")),
    travaux.length > 0 && h('section', {}, h('h2', {}, 'Mes travaux'), h('ul', { class: 'liste' }, travaux.map(w => ligne(w.href, w.titre, `${w.etat}, modifié le ${enClair(w.maj)}`)))),
    h('section', {}, h('h2', {}, 'Sujets de composition'),
      segments({ legende: 'Question au programme', options: contenu.questions.map(q => [q.id, q.court]), valeur: memo.question, surChoix: v => { memo.question = v; dessiner(); } }), sujets),
    h('section', {}, h('h2', {}, 'Épreuve sur dossier'),
      h('p', { class: 'aide' }, "Trois dossiers réellement tombés en 2024, avec les attendus du jury. L'application ajoute à chacun une question graphique, au format annoncé pour 2027."),
      h('ul', { class: 'liste' }, contenu.dossiers.map(d => ligne(`#/dossier/${d.id}`, d.intitule, `Option ${d.option}, ${d.documents.length} documents`)))),
    h('section', {}, h('h2', {}, 'Méthode'),
      h('p', { class: 'aide' }, "Conseils tirés du livre de Thomas Merle, confrontés aux rapports du jury."),
      h('ul', { class: 'liste' }, contenu.methode.map(m => ligne(`#/methode/${m.id}`, m.titre, m.moment === 'oral' ? 'Pour les oraux, après les écrits' : `Pour les écrits, ${m.points.length} points`)))),
    h('section', {}, h('h2', {}, 'Mon propre sujet'),
      champ({ label: 'Intitulé', unLigne: true, surSaisie: v => { libre = v; go.disabled = !v.trim(); } }),
      h('label', { class: 'champ' }, h('span', { class: 'etiquette' }, 'Question au programme'), h('select', { onchange: e => { questionLibre = e.target.value; } }, [...contenu.questions.map(q => [q.id, q.titre]), ['', 'Autre question']].map(([v, x]) => h('option', { value: v, selected: v === questionLibre }, x)))), go));
}

export function presenterSujet(id) {
  const s = trouver(id);
  if (s?.famille !== 'sujets') return null;
  const travaux = lister('travail').filter(w => w.sujetId === id).sort((a, b) => b.maj - a.maj);
  return h('div', { class: 'page' }, lien('Composer', '#/composer', 'retour'),
    h('header', { class: 'titre' }, h('p', { class: 'discret' }, `${origine(s)}, ${question(s.questionId).titre}`), h('h1', { class: 'sujet' }, s.intitule)),
    h('div', { class: 'actions' }, bouton(travaux.length ? 'Recommencer à zéro' : 'Commencer', () => ouvrirTravail(creerTravail(s)), travaux.length ? 'clair' : '')),
    travaux.length > 0 && h('ul', { class: 'liste' }, travaux.map(w => ligne(`#/travail/${w.id}/${etapeSuivante(w)}`, `Reprendre la version du ${enClair(w.cree)}`, resume(w)))),
    h('section', {}, h('h2', {}, 'Pourquoi ce sujet'), h('p', {}, s.pourquoi), s.lien && h('p', {}, h('a', { href: s.lien, target: '_blank', rel: 'noopener noreferrer' }, 'Ouvrir le sujet officiel (PDF)')), s.nature === 'propose' && h('p', { class: 'aide' }, "Sujet imaginé par l'application. « Vérifié » porte sur les faits et les renvois au programme ; l'intitulé, les problématiques et le plan restent des propositions."), provenance(s)));
}
