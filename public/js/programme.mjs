// Programme du jour : une règle simple et prévisible, sans dépendance au navigateur.
import { croquisPret } from './croquis.mjs';

export const ETAPES = [
  { id: 'analyse', titre: 'Analyse' }, { id: 'problematique', titre: 'Problématique' }, { id: 'plan', titre: 'Plan' },
  { id: 'croquis', titre: 'Croquis' }, { id: 'evaluation', titre: 'Évaluation' }, { id: 'correction', titre: 'Correction' },
];

export const ETAPES_DOSSIER = [
  { id: 'corpus', titre: 'Corpus' }, { id: 'presentation', titre: 'Présentation' }, { id: 'questions', titre: 'Questions' },
  { id: 'graphique', titre: 'Graphique' }, { id: 'evaluation', titre: 'Évaluation' }, { id: 'correction', titre: 'Correction' },
];

const rempli = t => (t ?? '').trim().length > 0;
export function avancement(w) {
  return {
    analyse: rempli(w.termes),
    problematique: rempli(w.problematique),
    plan: (w.parties ?? []).filter(p => rempli(p.titre) && (p.sousParties ?? []).filter(s => rempli(s.titre)).length >= 2).length >= 2,
    croquis: (w.croquis ?? []).some(croquisPret),
    evaluation: Object.keys(w.evaluation ?? {}).length > 0,
    correction: Boolean(w.copieLe),
  };
}
export const etapeSuivante = w => { const a = avancement(w); return ETAPES.find(e => !a[e.id])?.id ?? 'correction'; };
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
export function choisirSujet(sujets, travaux, dossiers = [], travauxDossier = []) {
  const enCours = [...travaux.filter(w => !estFini(w)).map(w => ({ travail: w })), ...travauxDossier.filter(w => !estFiniDossier(w) && dossiers.some(d => d.id === dossierId(w))).map(w => ({ dossierEnCours: w }))]
    .sort((a, b) => (b.travail ?? b.dossierEnCours).maj - (a.travail ?? a.dossierEnCours).maj)[0];
  if (enCours) return enCours;
  const neuf = dossiers.find(d => !travauxDossier.some(w => dossierId(w) === d.id));
  if (neuf && travaux.length >= 2 * (travauxDossier.length + 1)) return { dossier: neuf };
  const question = id => sujets.find(s => s.id === id)?.questionId;
  const fois = id => travaux.filter(w => w.sujetId === id).length;
  const foisQuestion = q => travaux.filter(w => (w.questionId ?? question(w.sujetId)) === q).length;
  const sujet = sujets.map((s, i) => ({ s, i })).sort((a, b) => foisQuestion(a.s.questionId) - foisQuestion(b.s.questionId) || fois(a.s.id) - fois(b.s.id) || a.i - b.i)[0]?.s;
  return { sujet };
}

const SECONDES_PAR_CARTE = 75;

export function programme({ minutes, dues, nouvelles, sujets, travaux, duels, duelsFaits, dossiers = [], travauxDossier = [] }) {
  const min = { 20: { cartes: 10, sujet: 10 }, 45: { cartes: 15, duel: 10, sujet: 20 }, 90: { cartes: 20, sujet: 70 } }[minutes];
  const blocs = [];
  const nombre = Math.min(dues + nouvelles, Math.floor(min.cartes * 60 / SECONDES_PAR_CARTE));
  if (nombre) {
    const r = Math.min(dues, nombre), n = nombre - r;
    const detail = [r && `${r} à revoir`, n && `${n} nouvelle${n > 1 ? 's' : ''}`].filter(Boolean).join(', ');
    blocs.push({ id: 'cartes', titre: 'Mémoire', detail, minutes: min.cartes, nombre, lien: `#/memoire/seance/${nombre}` });
  }
  if (min.duel) {
    const fois = id => duelsFaits.filter(d => d.duelId === id).length;
    const foisQuestion = q => duels.filter(d => d.questionId === q).reduce((s, d) => s + fois(d.id), 0);
    const duel = duels.map((d, i) => ({ d, i })).sort((a, b) => foisQuestion(a.d.questionId) - foisQuestion(b.d.questionId) || fois(a.d.id) - fois(b.d.id) || a.i - b.i)[0]?.d;
    if (duel) blocs.push({ id: 'duel', titre: "Duel d'auteurs", detail: duel.sujet, minutes: min.duel, lien: `#/duels/${duel.id}` });
  }
  const { travail, sujet, dossier, dossierEnCours } = choisirSujet(sujets, travaux, dossiers, travauxDossier);
  const nomEtape = (etapes, id) => `Étape suivante : ${etapes.find(e => e.id === id).titre.toLowerCase()}`;
  const bloc = x => blocs.push({ id: 'sujet', minutes: min.sujet, ...x });
  if (dossierEnCours || dossier) {
    const id = dossier?.id ?? dossierId(dossierEnCours), suite = dossierEnCours ? etapeSuivanteDossier(dossierEnCours) : 'corpus';
    bloc({ titre: dossier ? 'Dossier' : 'Reprendre un dossier', detail: dossiers.find(d => d.id === id).intitule, but: dossier ? 'Lire et classer les documents' : nomEtape(ETAPES_DOSSIER, suite), lien: `#/dossier/${id}/${suite}` });
  } else if (travail) {
    bloc({ titre: 'Reprendre une composition', detail: travail.intitule, but: nomEtape(ETAPES, etapeSuivante(travail)), lien: `#/travail/${travail.id}/${etapeSuivante(travail)}` });
  } else if (sujet) {
    bloc({ titre: 'Composition', detail: sujet.intitule, but: minutes === 90 ? 'Plan détaillé, croquis et auto-évaluation' : minutes === 45 ? 'Termes et problématique' : 'Termes et problématique, au brouillon', lien: `#/sujet/${sujet.id}` });
  }
  return blocs;
}
