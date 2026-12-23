// Exercices propres à l'histoire : dater de mémoire, périodiser. Sans dépendance au navigateur.

import { hacher } from './repetition.mjs';

// Une date longue (« 1630-1654 ») accepte toute année comprise dedans.
export const etendue = d => {
  const m = /(\d{4})-(\d{4})/.exec(d.date);
  return m ? [Number(m[1]), Number(m[2])] : [d.annee, d.annee];
};
export const ecart = (d, annee) => {
  const [a, b] = etendue(d);
  return annee < a ? a - annee : annee > b ? annee - b : 0;
};
export const lireAnnee = t => { const m = /^\s*(\d{4})\s*$/.exec(t ?? ''); return m ? Number(m[1]) : null; };

// Dates à travailler : d'abord les moins réussies, puis les moins vues, puis les plus importantes.
export function tirerDates(dates, passes, nombre = 6) {
  const bilan = d => {
    const essais = passes.filter(p => p.vues?.includes(d.id));
    return { justes: essais.filter(p => p.reponses[d.id] != null && ecart(d, p.reponses[d.id]) <= 2).length, vues: essais.length };
  };
  return dates.map(d => ({ d, h: hacher(d.id), ...bilan(d) }))
    .sort((a, b) => a.justes - b.justes || a.vues - b.vues || a.d.priorite - b.d.priorite || a.h - b.h)
    .slice(0, nombre).map(x => x.d);
}

export function corrigerChronologie(dates, reponses) {
  const lignes = [...dates].sort((a, b) => a.annee - b.annee).map(d => ({ d, reponse: reponses[d.id] ?? null, ecart: reponses[d.id] == null ? null : ecart(d, reponses[d.id]) }));
  const datees = lignes.filter(l => l.reponse !== null);
  // Deux faits voisins sont intervertis si vos années les rangent à l'envers. Des périodes qui se recouvrent ne comptent pas.
  const inversions = datees.flatMap((x, i) => datees.slice(i + 1, i + 2).filter(y => etendue(x.d)[1] < etendue(y.d)[0] && x.reponse > y.reponse).map(y => [x.d, y.d]));
  return { lignes, inversions, justes: datees.filter(l => l.ecart === 0).length };
}
