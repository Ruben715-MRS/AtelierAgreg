import { h, bouton, lien, avis, remplacer } from '../dom.mjs';
import { contenu, cartes, question, trouver, nommer } from '../contenu.mjs';
import { lister, lire, garder, reglages, regler } from '../magasin.mjs';
import { joursEntre, depuisCle, ajouterJours, cleJour, enClair, ECRIT } from '../dates.mjs';
import { lundi, retroplanning, rythme, estFaible, criteresFaibles, manques } from '../bord.mjs';
import { etapeSuivante, etapeSuivanteDossier, dossierId } from '../programme.mjs';
import { ecart } from '../histoire.mjs';
import { progression } from '../morceaux.mjs';

const pluriel = (n, un, des = `${un}s`) => `${n} ${n > 1 ? des : un}`;
const questionDe = w => w.questionId ?? contenu.sujets.find(s => s.id === w.sujetId)?.questionId;
const compositions = q => lister('travail').filter(w => questionDe(w) === q);
const exercicesDe = q => [...lister('duel').filter(d => trouver(d.duelId)?.questionId === q), ...lister('chronologie').filter(c => c.questionId === q), ...lister('periodisation').filter(p => p.questionId === q), ...lister('localisation').filter(l => l.carteId === q)];
const etats = () => new Map(lister('carte').map(c => [c.id.slice(6), c]));

function couverture(q, vues = etats()) {
  const c = cartes([], reglages()).filter(x => x.fiche.questionId === q), sujets = contenu.sujets.filter(s => s.questionId === q);
  const faites = c.filter(x => vues.has(x.id)), travaux = compositions(q), exercices = exercicesDe(q);
  const dernier = Math.max(0, ...travaux.map(w => w.maj), ...exercices.map(e => e.maj), ...faites.map(x => vues.get(x.id).vu));
  const part = c.length ? faites.length / c.length : 0;
  return { id: q, total: c.length, vues: faites.length, solides: faites.filter(x => vues.get(x.id).boite >= 4).length, travaux: travaux.length, sujets: sujets.length, exercices: exercices.length, dernier,
    couverture: (part + Math.min(1, travaux.length / 2) + Math.min(1, exercices.length / 3)) / 3 };
}

// La question de la semaine est fixée une fois, pour ne pas changer pendant qu'on la travaille.
export function planning() {
  const debut = lundi(Date.now()), id = `semaine:${cleJour(debut)}`, passees = {};
  for (const s of lister('semaine')) if (s.id < id) for (const q of s.questions) passees[q] = (passees[q] ?? 0) + 1;
  const plan = retroplanning({ maintenant: Date.now(), questions: contenu.questions.map(q => couverture(q.id)), passees, fixee: lire(id)?.questions });
  if (plan[0]?.questions.length && !lire(id)) garder({ id, type: 'semaine', questions: plan[0].questions });
  return plan;
}

export function semaineEnCours() {
  const debut = lundi(Date.now()), fixee = lire(`semaine:${cleJour(debut)}`)?.questions;
  const s = fixee?.length ? { questions: fixee } : planning()[0] ?? { revision: true, questions: [] };
  const recent = l => l.some(x => x.maj >= debut);
  return { ...s, composees: s.questions.filter(q => recent(compositions(q))), exercees: s.questions.filter(q => recent(exercicesDe(q))) };
}

const ligne = (href, titre, detail) => h('li', {}, h('a', { href }, h('strong', {}, titre), detail && h('span', { class: 'discret' }, detail)));

function semaineCourante(s, parQuestion, changer) {
  if (s.revision) return [h('p', {}, 'Les dernières semaines servent à revoir toutes les questions, sans rien ajouter.'), h('ul', { class: 'liste' },
    ligne('#/memoire/seance', 'Cartes à revoir', 'Chaque jour, elles passent avant les nouvelles.'), ligne('#/composer', 'Une composition en temps limité', 'Plan détaillé, sans ouvrir les corrigés.'))];
  const choix = h('div', { class: 'champ' }, h('label', { for: 'question-semaine' }, 'Question de la semaine'), h('p', { class: 'aide', id: 'question-semaine-aide' }, 'Elle passe devant dans les cartes nouvelles et dans le programme du jour.'),
    h('select', { id: 'question-semaine', 'aria-describedby': 'question-semaine-aide', onchange: e => changer(e.target.value) }, contenu.questions.map(q => h('option', { value: q.id, selected: q.id === s.questions[0] }, q.titre))));
  return [choix, s.questions.map(id => {
    const b = parQuestion.find(x => x.id === id), q = question(id), faite = s.composees.includes(id), exerce = s.exercees.includes(id);
    return h('div', { class: 'objectifs' }, s.questions.length > 1 && h('h3', {}, q.titre), h('ul', { class: 'liste' },
      ligne(`#/memoire/seance/10/${encodeURIComponent(q.court)}`, 'Mémoire', b.vues >= b.total ? 'Toutes les cartes sont vues' : `${pluriel(b.total - b.vues, 'carte')} à découvrir`),
      ligne('#/composer', 'Une composition', faite ? 'Faite cette semaine' : 'Pas encore commencée cette semaine'),
      ligne('#/exercices', 'Un exercice', exerce ? 'Fait cette semaine' : 'Pas encore fait cette semaine')));
  })];
}

function pointsFaibles() {
  const vues = etats(), toutes = cartes(lister('anki'), reglages()), faibles = toutes.filter(c => estFaible(vues.get(c.id)));
  const travaux = [...lister('travail'), ...lister('dossier')], blocs = [];
  const dernierAvec = id => [...travaux].sort((a, b) => b.maj - a.maj).find(w => id in (w.evaluation ?? {}));
  const adresse = w => w.type === 'dossier' ? `#/dossier/${dossierId(w)}/${etapeSuivanteDossier(w)}` : `#/travail/${w.id}/${etapeSuivante(w)}`;
  if (faibles.length) blocs.push(h('div', { class: 'faiblesse' }, h('h3', {}, pluriel(faibles.length, 'carte fragile', 'cartes fragiles')),
    h('ul', {}, faibles.slice(0, 3).map(c => h('li', {}, c.question))), h('a', { class: 'bouton clair', href: '#/memoire/seance/10/faibles' }, faibles.length > 1 ? 'Revoir ces cartes' : 'Revoir cette carte')));
  const criteres = criteresFaibles(travaux, contenu.jury);
  if (criteres.length) blocs.push(h('div', { class: 'faiblesse' }, h('h3', {}, 'Critères du jury à travailler'), h('p', { class: 'discret' }, 'D\'après vos auto-évaluations les plus récentes.'),
    h('ul', { class: 'liste' }, criteres.map(({ c }) => { const w = dernierAvec(c.id); return ligne(adresse(w), c.critere, `Dans « ${w.intitule ?? trouver(dossierId(w))?.intitule ?? 'votre travail'} »`); }))));
  const dates = manques(lister('chronologie'), (p, id) => { const d = trouver(id); return !d || (p.reponses[id] != null && ecart(d, p.reponses[id]) <= 2); });
  if (dates.length) blocs.push(h('div', { class: 'faiblesse' }, h('h3', {}, pluriel(dates.length, 'date manquée', 'dates manquées')),
    h('ul', { class: 'liste' }, [...new Set(dates.map(id => trouver(id).questionId))].map(q => { const l = dates.filter(id => trouver(id).questionId === q); return ligne(`#/chronologie/${q}`, question(q).court, l.slice(0, 3).map(id => nommer(trouver(id))).join(' ; ')); }))));
  const lieux = manques(lister('localisation'), (p, id) => !trouver(id) || p.justes.includes(id));
  if (lieux.length) blocs.push(h('div', { class: 'faiblesse' }, h('h3', {}, pluriel(lieux.length, 'lieu manqué', 'lieux manqués')),
    h('ul', { class: 'liste' }, [...new Set(lieux.map(id => trouver(id).carte))].map(c => ligne(`#/localisation/${c}`, trouver(`c-${c}`).titre, lieux.map(trouver).filter(l => l.carte === c).slice(0, 5).map(l => l.nom).join(', '))))));
  return blocs.length ? blocs : h('p', { class: 'vide' }, 'Rien pour l\'instant. Cette partie se remplit avec vos cartes ratées, vos auto-évaluations, vos dates et vos lieux manqués.');
}

function cadence() {
  const vues = etats(), r = reglages(), restantes = cartes([], r).filter(c => !vues.has(c.id)), essentielles = restantes.filter(c => c.priorite === 1).length;
  if (!restantes.length) return h('p', {}, 'Toutes les cartes ont été vues au moins une fois.');
  const debut = ajouterJours(Date.now(), -6), jours = lister('jour').filter(j => j.cartes > 0), premier = Math.min(...jours.map(j => depuisCle(j.id.slice(5))));
  const recentes = { jours: jours.length ? Math.min(7, joursEntre(premier, Date.now()) + 1) : 0, nouvelles: jours.filter(j => depuisCle(j.id.slice(5)) >= debut).reduce((s, j) => s + j.nouvelles, 0) };
  const c = rythme({ restantes: essentielles || restantes.length, maintenant: Date.now(), recentes }), limite = enClair(ajouterJours(depuisCle(ECRIT), -10));
  const reglage = h('p', { class: 'discret' }, `Réglage actuel : ${pluriel(r.nouvellesParJour, 'nouvelle carte', 'nouvelles cartes')} par jour au plus.`);
  const ajuster = bouton(`Passer à ${c.necessaire} par jour`, () => { regler({ nouvellesParJour: c.necessaire }); ajuster.remove(); reglage.textContent = `Réglage actuel : ${pluriel(c.necessaire, 'nouvelle carte', 'nouvelles cartes')} par jour au plus.`; avis('Rythme enregistré.'); }, 'clair');
  return [h('p', {}, essentielles ? `Il reste ${pluriel(essentielles, 'carte essentielle', 'cartes essentielles')} à découvrir${restantes.length > essentielles ? `, et ${restantes.length - essentielles} secondaires` : ''}. ` : `Il reste ${pluriel(restantes.length, 'carte secondaire', 'cartes secondaires')} à découvrir. `,
    h('strong', {}, `Il en faut ${c.necessaire} par jour`), ` pour les avoir vues le ${limite}, avant les dix jours de rappel final.`),
  h('p', {}, c.constate === null ? 'Votre rythme réel s\'affichera après votre première séance.' : `Votre rythme réel sur ${pluriel(recentes.jours, 'jour')} : ${c.constate} par jour.`), reglage,
  r.nouvellesParJour < c.necessaire && c.necessaire <= 50 && ajuster];
}

export function bord() {
  const page = h('div', { class: 'page' });
  const dessiner = () => remplacer(page, contenuBord(id => { garder({ id: `semaine:${cleJour(lundi(Date.now()))}`, type: 'semaine', questions: [id] }); dessiner(); page.querySelector('#question-semaine').focus(); }));
  dessiner();
  return page;
}

function contenuBord(changer) {
  const reste = joursEntre(Date.now(), depuisCle(ECRIT)), plan = planning(), s = semaineEnCours(), vues = etats();
  const parQuestion = contenu.questions.map(q => couverture(q.id, vues));
  return [lien("Aujourd'hui", '#/aujourdhui', 'retour'),
    h('header', { class: 'titre' }, h('h1', {}, 'Tableau de bord'), reste > 0 ? h('p', { class: 'reste' }, h('strong', {}, pluriel(reste, 'jour')), ' avant le début des écrits') : h('p', {}, 'Les écrits ont commencé.')),
    reste > 0 && h('section', {}, h('h2', {}, 'Cette semaine'), semaineCourante(s, parQuestion, changer)),
    h('section', {}, h('h2', {}, 'Points faibles'), pointsFaibles()),
    h('section', {}, h('h2', {}, 'Par question'), parQuestion.map(b => h('div', { class: 'avance' }, h('h3', {}, question(b.id).titre),
      progression(b.vues, b.total, b.vues ? `${pluriel(b.vues, 'carte vue', 'cartes vues')} sur ${b.total}, dont ${pluriel(b.solides, 'bien ancrée', 'bien ancrées')}` : `${b.total} cartes à découvrir`),
      h('p', { class: 'discret' }, b.dernier ? `${pluriel(b.travaux, 'composition')}, ${pluriel(b.exercices, 'exercice')}. Dernier travail le ${enClair(b.dernier)}.` : 'Pas encore commencée.')))),
    reste > 10 && h('section', {}, h('h2', {}, 'Rythme des cartes'), cadence()),
    plan.length > 1 && h('section', {}, h('h2', {}, 'Jusqu\'à l\'écrit'), h('p', { class: 'aide' }, 'Une question par semaine, la moins couverte d\'abord. L\'ordre des semaines à venir suit votre avancement.'),
      h('ol', { class: 'frise' }, plan.filter((p, i) => !p.revision || !plan[i - 1]?.revision).map((p, i) => h('li', { class: i === 0 ? 'juste' : '' }, h('strong', {}, i === 0 ? 'Cette semaine' : `Dès le ${enClair(p.lundi)}`), h('p', {}, p.revision ? 'Révision de toutes les questions, jusqu\'à l\'écrit' : p.questions.map(q => question(q).titre).join(' ; '))))))];
}
