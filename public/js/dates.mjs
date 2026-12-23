export const JOUR = 86400000;
export const ECRIT = '2027-02-17';

export const minuit = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
// Par jours de calendrier, pour rester juste aux changements d'heure.
export const ajouterJours = (t, n) => { const d = new Date(minuit(t)); d.setDate(d.getDate() + n); return d.getTime(); };
export const cleJour = t => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const depuisCle = cle => { const [a, m, j] = cle.split('-').map(Number); return new Date(a, m - 1, j).getTime(); };
export const joursEntre = (a, b) => Math.round((minuit(b) - minuit(a)) / JOUR);
export const enClair = (t, options = { day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat('fr-FR', options).format(t).replace(/(^|\s)1 (?=\p{L})/u, '$11er ');
