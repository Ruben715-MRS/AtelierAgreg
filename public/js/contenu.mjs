export const contenu = {};
const parId = new Map();
const sources = new Map();

export const STATUTS = { verifie: 'Vérifié', 'a-verifier': 'À vérifier' };
export const ECHELLES = { quartier: 'Quartier', local: 'Local', regional: 'Régional', national: 'National', monde: 'Monde' };
export const TYPES = { notions: 'Notion', auteurs: 'Auteur', dates: 'Date', exemples: 'Exemple' };

const lireFichier = async chemin => {
  const r = await fetch(`contenu/${chemin}.json`);
  if (!r.ok) throw new Error(`contenu/${chemin}.json : ${r.status}`);
  return r.json();
};

export async function chargerContenu() {
  const index = await lireFichier('index');
  contenu.questions = index.questions;
  await Promise.all(index.communs.map(async t => { contenu[t] = await lireFichier(t); }));
  await Promise.all(index.parQuestion.map(async t => {
    const lots = await Promise.all(index.questions.map(async q => (await lireFichier(`${q.dossier}/${t}`)).map(x => ({ ...x, questionId: q.id }))));
    contenu[t] = lots.flat();
  }));
  const histoire = index.questions.filter(q => q.matiere === 'histoire');
  await Promise.all(index.histoire.map(async t => {
    contenu[t] = (await Promise.all(histoire.map(async q => (await lireFichier(`${q.dossier}/${t}`)).map(x => ({ ...x, questionId: q.id }))))).flat();
  }));
  for (const s of contenu.sources) sources.set(s.id, s);
  for (const t of [...index.parQuestion, ...index.histoire, 'jury', 'dossiers', 'lieux', 'cartes', 'methode']) for (const x of contenu[t]) parId.set(x.id, { ...x, famille: t });
}

export const trouver = id => parId.get(id);
export const question = id => contenu.questions.find(q => q.id === id);
export const estHistoire = questionId => question(questionId)?.matiere === 'histoire';
export const source = id => sources.get(id);
export const nommer = x => x.terme ?? x.nom ?? (x.famille === 'dates' || x.fait ? `${x.date} : ${x.fait}` : x.titre ?? x.intitule ?? x.sujet);
export const fiches = () => Object.keys(TYPES).flatMap(t => contenu[t].map(x => parId.get(x.id)));

export const corps = x => ({
  notions: () => [[null, x.reponse], ['Attention', x.piege]],
  auteurs: () => [['Thèse', x.these], ['Contexte', x.contexte], ['Limite', x.limite]],
  dates: () => [[null, x.portee]],
  exemples: () => [[[x.lieu, x.periode].filter(Boolean).join(', '), x.faits], ['À quoi il sert dans une copie', x.usage], ['Limite', x.limite]],
})[x.famille]().filter(([, texte]) => texte);

export function cartes(ankiImportees, { masquerAVerifier }) {
  const officielles = fiches().filter(x => !(masquerAVerifier && x.statut !== 'verifie'))
    .map(x => ({ id: x.id, priorite: x.priorite, paquet: question(x.questionId).court, genre: TYPES[x.famille], question: x.question, attendus: x.attendus, fiche: x, statut: x.statut }));
  const anki = masquerAVerifier ? [] : ankiImportees
    .map(c => ({ id: c.id, priorite: 1.5, paquet: `Anki ${c.paquet}`, genre: 'Votre carte Anki', question: c.question, reponse: c.reponse, statut: 'a-verifier' }));
  return [...officielles, ...anki];
}
