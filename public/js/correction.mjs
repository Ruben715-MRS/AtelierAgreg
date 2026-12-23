// Texte à coller dans Claude. L'application n'appelle aucun service.
import { legendeTexte } from './croquis.mjs';

const NOTES = { 0: 'absent', 1: 'partiel', 2: 'réussi' };
const vide = 'Non rédigé.';
const ou = t => (t ?? '').trim() || vide;

const REGLES = [
  'RÈGLES',
  "- N'invente ni auteur, ni ouvrage, ni citation, ni chiffre, ni date, ni attente du jury. Si tu proposes une référence, dis si tu en es sûr ou si je dois la vérifier.",
  "- Appuie tes critiques sur les critères ci-dessous. Si tu ajoutes un critère, signale qu'il vient de toi.",
  '- Cite mes propres mots quand tu les critiques, puis propose une reformulation.',
];
const TON = "Adopte l'exigence et le ton d'un rapport de jury : direct, précis, sans flatterie.";
const indenter = t => t.replace(/\n/g, '\n  ');
const lignesCroquis = c => [`- ${ou(c.titre)}. Forme et échelle : ${ou(c.echelle)} Place dans la copie : ${ou(c.place)}`, `  Légende : ${indenter(ou(legendeTexte(c)))}`];
const citeur = source => x => x.sources.map(r => source(r.id).ref + (r.page ? `, p. ${r.page} du PDF` : '')).join(' ; ');
const lignesCriteres = (criteres, evaluation, citer) => ['', 'CRITÈRES TIRÉS DES RAPPORTS DU JURY, AVEC MON AUTO-ÉVALUATION', ...criteres.map(c => `- ${c.critere} À éviter : ${c.erreur} (${citer(c)}). Mon avis : ${NOTES[evaluation?.[c.id]] ?? 'non évalué'}.`)];
const FIN = n => [`${n}. Mes trois changements prioritaires, en disant pour chacun exactement quoi réécrire et comment.`, `${n + 1}. Une fourchette de note sur 20, présentée comme une estimation et non comme celle d'un jury.`];

export function texteCorrection({ travail: w, sujet, question, criteres, trouver, source, nommer, echelles }) {
  const L = [];
  const citer = citeur(source);
  const histoire = w.matiere === 'histoire', cesures = (w.periode?.cesures ?? []).filter(c => c.date?.trim() || c.raison?.trim());
  L.push(`Tu corriges un entraînement à ${histoire ? "la composition d'histoire" : 'une composition'} de l'agrégation externe de géographie, session 2027 (épreuve de 7 heures, notée sur 20).`);
  L.push(`${TON} Ce travail est un plan détaillé, et non une copie rédigée : juge-le comme tel.`, '');
  L.push(...REGLES);
  L.push("- Signale toute erreur de fait dans mes exemples, y compris dans ceux que fournit l'application.", '');
  L.push(`SUJET : « ${w.intitule} »`);
  L.push(!sujet ? "Statut : sujet que j'ai saisi moi-même." : sujet.nature === 'tombe' ? `Statut : sujet tombé au concours, session ${sujet.session}.` : "Statut : sujet proposé par mon application d'entraînement, et non tombé au concours.");
  L.push(question ? `Question au programme : ${question.titre}.` : 'Question au programme : non précisée.', '');
  L.push('ANALYSE DES TERMES', ou(w.termes), '');
  L.push('CONTEXTE ET ACCROCHE', ou(w.contexte), '');
  if (histoire) L.push('PÉRIODISATION', `- Début : ${ou(w.periode?.debut)}`, ...(cesures.length ? cesures.map(c => `- Césure, ${ou(c.date)} : ${ou(c.raison)}`) : ['- Aucune césure proposée.']), `- Fin : ${ou(w.periode?.fin)}`, '');
  L.push('PROBLÉMATIQUE', ou(w.problematique), '');
  if (histoire) L.push("DÉBAT D'HISTORIENS", ou(w.debat), '');
  L.push('PLAN DÉTAILLÉ');
  const utilises = new Map();
  const ecrite = p => p.titre?.trim() || p.dates?.trim() || p.sousParties?.some(s => s.titre?.trim() || s.exemples?.length);
  if (!(w.parties ?? []).some(ecrite)) L.push(vide);
  (w.parties ?? []).forEach((p, i) => {
    if (!ecrite(p)) return;
    L.push(`${['I', 'II', 'III', 'IV'][i]}. ${ou(p.titre)}${p.dates?.trim() ? ` (${p.dates.trim()})` : ''}`);
    (p.sousParties ?? []).forEach((s, j) => {
      if (!s.titre?.trim() && !s.exemples?.length) return;
      L.push(`  ${'ABCDE'[j]}. ${ou(s.titre)}`);
      for (const e of s.exemples ?? []) {
        const x = e.ref && trouver(e.ref);
        if (x) { utilises.set(x.id, x); L.push(`     - ${nommer(x)}${x.lieu ? ` (${[x.lieu, x.periode].filter(Boolean).join(', ')})` : ''}`); }
        else if (e.libre) L.push(`     - ${e.libre} (exemple personnel, à contrôler)`);
      }
    });
    if (p.transition?.trim()) L.push(`  Transition : ${p.transition.trim()}`);
  });
  L.push('', 'RÉPONSE À LA PROBLÉMATIQUE, POUR LA CONCLUSION', ou(w.conclusion), '');
  if (!histoire) L.push('CROQUIS PRÉVUS');
  const croquis = (w.croquis ?? []).filter(c => c.titre?.trim() || legendeTexte(c));
  if (!croquis.length && !histoire) L.push('Aucun.');
  for (const c of croquis) L.push(...lignesCroquis(c));
  if (utilises.size) {
    L.push('', "FAITS FOURNIS PAR L'APPLICATION POUR CES EXEMPLES");
    for (const x of utilises.values()) {
      L.push(`- ${nommer(x)} [${x.statut === 'verifie' ? 'source consultée' : 'NON VÉRIFIÉ'}]${x.echelles ? ` [${x.echelles.map(e => echelles[e].toLowerCase()).join(', ')}]` : ''} : ${x.faits ?? x.these ?? x.reponse} Source : ${citer(x)}.`);
    }
  }
  L.push(...lignesCriteres(criteres, w.evaluation, citer));
  L.push('', 'CE QUE JE TE DEMANDE');
  L.push('1. Une appréciation générale en cinq lignes, comme dans un rapport.');
  L.push("2. L'analyse du sujet et la problématique : ce qui tient, ce qui manque, les notions que je n'ai pas interrogées.");
  L.push("3. Le plan, partie par partie : progression, redites, risque de plan à tiroirs, titres à reformuler.");
  L.push(histoire ? "4. Les exemples : lesquels sont mal datés, récités, mal placés ou manquants. Où faut-il un contre-exemple ?" : '4. Les exemples et les échelles : lesquels sont récités, mal placés ou manquants.');
  L.push(histoire ? "5. La périodisation et l'historiographie : bornes discutées pour ce sujet, césures justifiées, auteurs employés et non seulement cités." : '5. Les croquis : utilité, légende, intégration.');
  L.push("6. Les écarts entre mon auto-évaluation et ton jugement.");
  L.push(...FIN(7));
  return L.join('\n');
}

export function texteDossier({ travail: w, dossier: d, criteres, source }) {
  const L = [], citer = citeur(source), g = d.graphique, rang = i => w.classement?.[i];
  L.push(`Tu corriges un entraînement à l'épreuve sur dossier de l'agrégation externe de géographie, option ${d.option}, session 2027 (sept heures, notée sur 20).`);
  L.push(`${TON} Ce sont des réponses préparatoires, et non une copie rédigée : juge-les comme telles.`, '');
  L.push(...REGLES, "- Tu n'as pas les documents, seulement leurs références. Ne prétends pas les avoir lus : si une critique dépend de leur contenu, dis-moi quoi y vérifier.", '');
  L.push(`SUJET : « ${d.intitule} » (tombé au concours, session ${d.session}).`);
  L.push(`Depuis 2027, l'une des quatre questions est consacrée à une production graphique. La question graphique ci-dessous est une adaptation de mon application, et non un sujet officiel. Elle remplace la question ${g.remplace}.`, '');
  L.push('DOCUMENTS');
  for (const x of d.documents) L.push(`- Document ${x.numero} (${x.type.toLowerCase()}) : ${x.reference}`);
  L.push('', 'MON CLASSEMENT DU CORPUS');
  const groupes = (w.groupes ?? []).map((t, i) => ({ t, n: d.documents.filter(x => rang(x.numero) === i).map(x => x.numero) })).filter(x => x.t.trim() || x.n.length);
  if (!groupes.length) L.push(vide);
  for (const x of groupes) L.push(`- ${ou(x.t)} : documents ${x.n.join(', ') || 'aucun'}`);
  L.push('Choix, biais et manques du dossier : ' + ou(w.manques), '');
  L.push('TERMES ET LIENS ENTRE EUX', ou(w.termes), '', 'FIL DIRECTEUR', ou(w.fil), '', 'PRÉSENTATION DU CORPUS', ou(w.presentation), '');
  d.questions.forEach((q, i) => {
    if (i === g.remplace - 1) {
      L.push(`QUESTION ${i + 1}, GRAPHIQUE : ${g.intitule}`);
      L.push(...(w.croquis && (w.croquis.titre?.trim() || legendeTexte(w.croquis)) ? lignesCroquis(w.croquis) : [vide]));
      L.push(`  Plus-value par rapport aux documents : ${ou(w.plusValue)}`, '');
      return;
    }
    const docs = w.mobilises?.[i] ?? [];
    L.push(`QUESTION ${i + 1} : ${q.intitule}`, `Documents employés : ${docs.length ? docs.join(', ') : 'non précisés'}`, `Confrontation : ${ou(w.confrontations?.[i])}`, `Réponse : ${ou(w.reponses?.[i])}`);
    if (i < 3) L.push(`Transition : ${ou(w.transitions?.[i])}`);
    L.push(`Attendus relevés dans le rapport ${d.session}, p. ${q.page} du PDF : ${q.attendus.join(' ; ')}.`, '');
  });
  L.pop();
  L.push(...lignesCriteres(criteres, w.evaluation, citer));
  L.push('', 'CE QUE JE TE DEMANDE');
  L.push('1. Une appréciation générale en cinq lignes, comme dans un rapport.');
  L.push('2. Le corpus : pertinence des groupes, fil directeur, manques repérés.');
  L.push("3. Chaque réponse : part-elle des documents ? Les confronte-t-elle, ou les paraphrase-t-elle ?");
  L.push('4. La progression : redites entre questions, transitions, répartition des documents.');
  L.push('5. La production graphique : plus-value, hiérarchie des informations, figurés, légende.');
  L.push('6. Les écarts entre mon auto-évaluation et ton jugement.');
  L.push(...FIN(7));
  return L.join('\n');
}
