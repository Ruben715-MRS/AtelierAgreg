// Rétroplanning et points faibles : des règles simples, sans dépendance au navigateur.
import { ajouterJours, depuisCle, joursEntre, ECRIT, minuit } from './dates.mjs';

export const REVISION = 2;
export const lundi = t => { const d = new Date(minuit(t)); return ajouterJours(d.getTime(), -((d.getDay() + 6) % 7)); };

// Les deux dernières semaines pleines révisent tout. Avant, chaque semaine porte les questions les moins couvertes,
// assez nombreuses pour que toutes passent avant la révision.
export function retroplanning({ maintenant, questions, passees = {}, fixee, ecrit = ECRIT }) {
  const fin = depuisCle(ecrit), semaines = [];
  for (let l = lundi(maintenant); l < fin; l = ajouterJours(l, 7)) semaines.push(l);
  const dernier = lundi(fin), apprises = semaines.filter(l => joursEntre(l, dernier) > REVISION * 7 && l < dernier);
  const ordre = questions.map((q, i) => ({ ...q, i, fois: passees[q.id] ?? 0 })).sort((a, b) => a.fois - b.fois || a.couverture - b.couverture || a.i - b.i).map(q => q.id);
  const fixees = (fixee ?? []).filter(id => ordre.includes(id));
  const libres = ordre.filter(id => !fixees.includes(id)), neuves = libres.filter(id => !(passees[id] > 0));
  const suite = [...neuves, ...libres.filter(id => passees[id] > 0)];
  let reste = neuves.length;
  return semaines.map(l => {
    const rang = apprises.indexOf(l);
    if (rang < 0) return { lundi: l, revision: true, questions: [] };
    if (rang === 0 && fixees.length) return { lundi: l, questions: fixees };
    const n = Math.max(1, Math.ceil(reste / (apprises.length - rang)));
    if (!suite.length) suite.push(...ordre);
    const choisies = suite.splice(0, n); reste -= choisies.length;
    return { lundi: l, questions: choisies };
  });
}

// Combien de cartes nouvelles par jour pour toutes les voir avant les dix jours de rappel final.
export function rythme({ restantes, maintenant, recentes, ecrit = ECRIT }) {
  const jours = Math.max(1, joursEntre(maintenant, ajouterJours(depuisCle(ecrit), -10)));
  return { jours, necessaire: Math.ceil(restantes / jours), constate: recentes.jours ? Math.round(recentes.nouvelles / recentes.jours) : null };
}

export const estFaible = e => Boolean(e) && (e.dernier === 'rate' || (e.echecs >= 2 && e.boite <= 2));

// Critères du jury les moins réussis sur les cinq derniers travaux évalués.
export function criteresFaibles(travaux, criteres, max = 3) {
  const notes = new Map();
  for (const w of [...travaux].sort((a, b) => b.maj - a.maj).filter(w => Object.keys(w.evaluation ?? {}).length).slice(0, 5)) {
    for (const [id, n] of Object.entries(w.evaluation)) notes.set(id, [...(notes.get(id) ?? []), n]);
  }
  return criteres.filter(c => notes.has(c.id)).map(c => { const l = notes.get(c.id); return { c, fois: l.length, moyenne: l.reduce((s, n) => s + n, 0) / l.length }; })
    .filter(x => x.moyenne < 1.5).sort((a, b) => a.moyenne - b.moyenne || b.fois - a.fois).slice(0, max);
}

// Ce qui était manqué au dernier passage, et seulement au dernier.
export function manques(passes, reussi) {
  const etat = new Map();
  for (const p of [...passes].sort((a, b) => a.maj - b.maj)) for (const id of p.vues) etat.set(id, reussi(p, id));
  return [...etat].filter(([, ok]) => !ok).map(([id]) => id);
}
