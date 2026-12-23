// Programme du jour : une règle simple et prévisible, sans dépendance au navigateur.
export const ETAPES = [
  { id: 'analyse', titre: 'Analyse' }, { id: 'problematique', titre: 'Problématique' }, { id: 'plan', titre: 'Plan' },
  { id: 'croquis', titre: 'Croquis' }, { id: 'evaluation', titre: 'Évaluation' }, { id: 'correction', titre: 'Correction' },
];

const rempli = t => (t ?? '').trim().length > 0;
export function avancement(w) {
  return {
    analyse: rempli(w.termes),
    problematique: rempli(w.problematique),
    plan: (w.parties ?? []).filter(p => rempli(p.titre) && (p.sousParties ?? []).filter(s => rempli(s.titre)).length >= 2).length >= 2,
    croquis: (w.croquis ?? []).some(c => rempli(c.titre) && rempli(c.legende)),
    evaluation: Object.keys(w.evaluation ?? {}).length > 0,
    correction: Boolean(w.copieLe),
  };
}
export const etapeSuivante = w => { const a = avancement(w); return ETAPES.find(e => !a[e.id])?.id ?? 'correction'; };
export const estFini = w => { const a = avancement(w); return a.plan && a.evaluation; };

export function choisirSujet(sujets, travaux) {
  const enCours = travaux.filter(w => !estFini(w)).sort((a, b) => b.maj - a.maj)[0];
  if (enCours) return { travail: enCours };
  const fois = id => travaux.filter(w => w.sujetId === id).length;
  const sujet = sujets.filter(s => s.epreuve === 'composition')
    .map((s, i) => ({ s, i })).sort((a, b) => fois(a.s.id) - fois(b.s.id) || a.i - b.i)[0]?.s;
  return { sujet };
}

const SECONDES_PAR_CARTE = 75;

export function programme({ minutes, dues, nouvelles, sujets, travaux, duels, duelsFaits }) {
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
    const duel = duels.map((d, i) => ({ d, i })).sort((a, b) => fois(a.d.id) - fois(b.d.id) || a.i - b.i)[0]?.d;
    if (duel) blocs.push({ id: 'duel', titre: "Duel d'auteurs", detail: duel.sujet, minutes: min.duel, lien: `#/duels/${duel.id}` });
  }
  const { travail, sujet } = choisirSujet(sujets, travaux);
  const intitule = travail?.intitule ?? sujet?.intitule;
  if (intitule) {
    const but = minutes === 90 ? 'Plan détaillé, croquis et auto-évaluation' : minutes === 45 ? 'Termes et problématique' : 'Termes et problématique, au brouillon';
    blocs.push({
      id: 'sujet', titre: travail ? 'Reprendre une composition' : 'Composition', detail: intitule,
      but: travail ? `Étape suivante : ${ETAPES.find(e => e.id === etapeSuivante(travail)).titre.toLowerCase()}` : but,
      minutes: min.sujet, lien: travail ? `#/travail/${travail.id}/${etapeSuivante(travail)}` : `#/sujet/${sujet.id}`,
    });
  }
  return blocs;
}
