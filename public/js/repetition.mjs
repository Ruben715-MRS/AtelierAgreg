// Répétition espacée en cinq boîtes (Leitner). Aucune dépendance au navigateur.
import { ajouterJours, depuisCle, minuit, ECRIT } from './dates.mjs';

export const INTERVALLES = { 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 };
const RAPPEL_FINAL = 10;

export function hacher(texte) {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619);
  return h >>> 0;
}

// Une carte bien sue ne doit pas sauter par-dessus l'écrit : elle revient une dernière fois
// dans les dix jours qui le précèdent, à un jour fixe par carte pour étaler la charge.
export function echeance(etat, ecrit = ECRIT) {
  const normale = ajouterJours(etat.vu, INTERVALLES[etat.boite]);
  const debut = ajouterJours(depuisCle(ecrit), -RAPPEL_FINAL);
  if (minuit(etat.vu) < debut && normale > debut) return ajouterJours(debut, hacher(etat.id) % RAPPEL_FINAL);
  return normale;
}

export const estDue = (etat, maintenant, ecrit) => minuit(maintenant) >= echeance(etat, ecrit);

export function noter(etat, id, resultat, maintenant, ecrit) {
  const avant = etat ?? { id, type: 'carte', boite: 0, reussites: 0, echecs: 0 };
  const suite = { ...avant, vu: maintenant, dernier: resultat };
  if (resultat === 'rate') return { ...suite, boite: 1, echecs: avant.echecs + 1 };
  if (resultat === 'partiel') return { ...suite, boite: Math.max(1, avant.boite) };
  // Réussir avant l'échéance ne prouve rien de plus : la date prévue est gardée.
  if (etat && !estDue(etat, maintenant, ecrit)) return { ...avant, dernier: resultat, reussites: avant.reussites + 1 };
  return { ...suite, boite: Math.min(5, avant.boite ? avant.boite + 1 : 2), reussites: avant.reussites + 1 };
}

export function file(cartes, etats, { maintenant, nouvellesMax, dejaNouvelles = 0, ecrit = ECRIT, devant = () => false }) {
  const dues = cartes
    .filter(c => etats.has(c.id) && estDue(etats.get(c.id), maintenant, ecrit))
    .sort((a, b) => echeance(etats.get(a.id), ecrit) - echeance(etats.get(b.id), ecrit) || etats.get(a.id).boite - etats.get(b.id).boite);
  const nouvelles = cartes
    .filter(c => !etats.has(c.id))
    .sort((a, b) => devant(b) - devant(a) || a.priorite - b.priorite || hacher(a.id) - hacher(b.id))
    .slice(0, Math.max(0, nouvellesMax - dejaNouvelles));
  return { dues, nouvelles };
}

export const proposer = (coches, total) => coches === total ? 'su' : coches * 2 >= total ? 'partiel' : 'rate';
