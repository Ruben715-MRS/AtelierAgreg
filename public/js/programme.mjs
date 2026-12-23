// Programme du jour : une règle simple et prévisible, sans dépendance au navigateur.
import { croquisPret } from './croquis.mjs';

export const ETAPES = [
  { id: 'analyse', titre: 'Analyse' }, { id: 'problematique', titre: 'Problématique' }, { id: 'plan', titre: 'Plan' },
  { id: 'croquis', titre: 'Croquis' }, { id: 'evaluation', titre: 'Évaluation' }, { id: 'correction', titre: 'Correction' },
];

// En histoire, la périodisation remplace le croquis et précède la problématique.
export const ETAPES_HISTOIRE = [
  { id: 'analyse', titre: 'Analyse' }, { id: 'periode', titre: 'Périodisation' }, { id: 'problematique', titre: 'Problématique' },
  { id: 'plan', titre: 'Plan' }, { id: 'evaluation', titre: 'Évaluation' }, { id: 'correction', titre: 'Correction' },
];
export const etapesDe = w => w.matiere === 'histoire' ? ETAPES_HISTOIRE : ETAPES;

export const ETAPES_DOSSIER = [
  { id: 'corpus', titre: 'Corpus' }, { id: 'presentation', titre: 'Présentation' }, { id: 'questions', titre: 'Questions' },
  { id: 'graphique', titre: 'Graphique' }, { id: 'evaluation', titre: 'Évaluation' }, { id: 'correction', titre: 'Correction' },
];

const rempli = t => (t ?? '').trim().length > 0;
export function avancement(w) {
  return {
    analyse: rempli(w.termes),
    periode: (w.periode?.cesures ?? []).some(c => rempli(c.date) && rempli(c.raison)),
    problematique: rempli(w.problematique),
    plan: (w.parties ?? []).filter(p => rempli(p.titre) && (p.sousParties ?? []).filter(s => rempli(s.titre)).length >= 2).length >= 2,
    croquis: (w.croquis ?? []).some(croquisPret),
    evaluation: Object.keys(w.evaluation ?? {}).length > 0,
    correction: Boolean(w.copieLe),
  };
}
export const etapeSuivante = w => { const a = avancement(w); return etapesDe(w).find(e => !a[e.id])?.id ?? 'correction'; };
export const estFini = w => { const a = avancement(w); return a.plan && a.evaluation; };


export function avancementDossier(w) {
  const ecrites = Object.values(w.reponses ?? {}).filter(r => (r ?? '').trim().length >= 40).length;
  return {
    corpus: (w.groupes ?? []).filter(g => rempli(g)).length >= 2 && Object.keys(w.classement ?? {}).length >= 2,
    presentation: rempli(w.fil),
    questions: ecrites >= 3,
    graphique: croquisPret(w.croquis),
    evaluation: Object.keys(w.evaluation ?? {}).length > 0,
    correction: Boolean(w.copieLe),
  };
}
export const etapeSuivanteDossier = w => { const a = avancementDossier(w); return ETAPES_DOSSIER.find(e => !a[e.id])?.id ?? 'correction'; };
export const estFiniDossier = w => { const a = avancementDossier(w); return a.questions && a.graphique && a.evaluation; };
export const dossierId = w => w.id.slice('dossier-'.length);

// Le travail commencé d'abord. Sinon, un dossier pour deux compositions, et la question la moins travaillée.
// La question de la semaine passe devant tant qu'elle n'a pas eu sa composition.
export function choisirSujet(sujets, travaux, dossiers = [], travauxDossier = [], prioritaires = []) {
  const enCours = [...travaux.filter(w => !estFini(w)).map(w => ({ travail: w })), ...travauxDossier.filter(w => !estFiniDossier(w) && dossiers.some(d => d.id === dossierId(w))).map(w => ({ dossierEnCours: w }))]
    .sort((a, b) => (b.travail ?? b.dossierEnCours).maj - (a.travail ?? a.dossierEnCours).maj)[0];
  if (enCours) return enCours;
  const neuf = dossiers.find(d => !travauxDossier.some(w => dossierId(w) === d.id));
  if (neuf && travaux.length >= 2 * (travauxDossier.length + 1)) return { dossier: neuf };
  const question = id => sujets.find(s => s.id === id)?.questionId;
  const fois = id => travaux.filter(w => w.sujetId === id).length;
  const foisQuestion = q => travaux.filter(w => (w.questionId ?? question(w.sujetId)) === q).length;
  const sujet = sujets.map((s, i) => ({ s, i })).sort((a, b) => prioritaires.includes(b.s.questionId) - prioritaires.includes(a.s.questionId) || foisQuestion(a.s.questionId) - foisQuestion(b.s.questionId) || fois(a.s.id) - fois(b.s.id) || a.i - b.i)[0]?.s;
  return { sujet };
}

// Les exercices courts alternent : le type le moins fait, puis la question, puis l'exercice le moins fait.
export function choisirExercice({ duels, duelsFaits, periodisations = [], periodisationsFaites = [], chronologies = [], chronologiesFaites = [], localisations = [], localisationsFaites = [] }) {
  const genres = [
    { titre: "Duel d'auteurs", faits: duelsFaits.map(f => f.duelId), liste: duels.map(d => ({ id: d.id, questionId: d.questionId, detail: d.sujet, lien: `#/duels/${d.id}` })) },
    { titre: 'Chronologie', faits: chronologiesFaites.map(f => f.questionId), liste: chronologies.map(q => ({ id: q.id, questionId: q.id, detail: q.titre, but: 'Dater six faits de mémoire', lien: `#/chronologie/${q.id}` })) },
    { titre: 'Périodisation', faits: periodisationsFaites.map(f => f.exerciceId), liste: periodisations.map(p => ({ id: p.id, questionId: p.questionId, detail: p.sujet, but: 'Bornes et césures, à justifier', lien: `#/periodisation/${p.id}` })) },
    { titre: 'Localisation', faits: localisationsFaites.map(f => f.carteId), liste: localisations.map(c => ({ id: c.id, questionId: c.id, detail: c.titre, but: 'Placer huit lieux sur une carte muette', lien: `#/localisation/${c.id}` })) },
  ].filter(g => g.liste.length);
  const genre = genres.map((g, i) => ({ g, i })).sort((a, b) => a.g.faits.length - b.g.faits.length || a.i - b.i)[0]?.g;
  if (!genre) return null;
  const fois = id => genre.faits.filter(x => x === id).length;
  const foisQuestion = q => genre.liste.filter(x => x.questionId === q).reduce((s, x) => s + fois(x.id), 0);
  const x = genre.liste.map((x, i) => ({ x, i })).sort((a, b) => foisQuestion(a.x.questionId) - foisQuestion(b.x.questionId) || fois(a.x.id) - fois(b.x.id) || a.i - b.i)[0].x;
  return { titre: genre.titre, detail: x.detail, but: x.but, lien: x.lien };
}

const SECONDES_PAR_CARTE = 75;

export function programme({ minutes, dues, nouvelles, sujets, travaux, duels, duelsFaits, dossiers = [], travauxDossier = [], prioritaires = [], ...exercices }) {
  const min = { 20: { cartes: 10, sujet: 10 }, 45: { cartes: 15, exercice: 10, sujet: 20 }, 90: { cartes: 20, sujet: 70 } }[minutes];
  const blocs = [];
  const nombre = Math.min(dues + nouvelles, Math.floor(min.cartes * 60 / SECONDES_PAR_CARTE));
  if (nombre) {
    const r = Math.min(dues, nombre), n = nombre - r;
    const detail = [r && `${r} à revoir`, n && `${n} nouvelle${n > 1 ? 's' : ''}`].filter(Boolean).join(', ');
    blocs.push({ id: 'cartes', titre: 'Mémoire', detail, minutes: min.cartes, nombre, lien: `#/memoire/seance/${nombre}` });
  }
  const exercice = min.exercice && choisirExercice({ duels, duelsFaits, ...exercices });
  if (exercice) blocs.push({ id: 'exercice', minutes: min.exercice, ...exercice });
  const { travail, sujet, dossier, dossierEnCours } = choisirSujet(sujets, travaux, dossiers, travauxDossier, prioritaires);
  const nomEtape = (etapes, id) => `Étape suivante : ${etapes.find(e => e.id === id).titre.toLowerCase()}`;
  const bloc = x => blocs.push({ id: 'sujet', minutes: min.sujet, ...x });
  if (dossierEnCours || dossier) {
    const id = dossier?.id ?? dossierId(dossierEnCours), suite = dossierEnCours ? etapeSuivanteDossier(dossierEnCours) : 'corpus';
    bloc({ titre: dossier ? 'Dossier' : 'Reprendre un dossier', detail: dossiers.find(d => d.id === id).intitule, but: dossier ? 'Lire et classer les documents' : nomEtape(ETAPES_DOSSIER, suite), lien: `#/dossier/${id}/${suite}` });
  } else if (travail) {
    bloc({ titre: 'Reprendre une composition', detail: travail.intitule, but: nomEtape(etapesDe(travail), etapeSuivante(travail)), lien: `#/travail/${travail.id}/${etapeSuivante(travail)}` });
  } else if (sujet) {
    bloc({ titre: 'Composition', detail: sujet.intitule, but: minutes === 90 ? (sujet.epreuve === 'histoire' ? 'Périodisation, plan détaillé et auto-évaluation' : 'Plan détaillé, croquis et auto-évaluation') : minutes === 45 ? 'Termes et problématique' : 'Termes et problématique, au brouillon', lien: `#/sujet/${sujet.id}` });
  }
  return blocs;
}
