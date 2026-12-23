// Logique d'une production graphique, sans dépendance au navigateur : informations, figurés, légende, contrôles.
export const FIGURES = {
  surface: ['Surface', 'une étendue : aplat, hachures'], ligne: ['Ligne', 'une limite, un axe, un front'],
  fleche: ['Flèche', 'un flux, une influence, un lien de cause'], point: ['Point', 'un lieu, une ville, un équipement'],
  texte: ['Nom', 'un toponyme, un mot clé'],
};
export const CONTROLES = [
  ['titre', 'Un titre qui énonce une idée'], ['orientation', "L'orientation, si c'est un espace"], ['legende', 'Une légende ordonnée, en parties titrées'],
  ['echelle', "L'échelle, ou la distance utile"], ['source', 'Les documents ou sources employés'], ['noms', 'Des noms de lieux placés et lisibles'],
];
const MAX = 12;
const rempli = t => (t ?? '').trim().length > 0;

export const nouveauCroquis = () => ({ titre: '', echelle: '', elements: [], parties: ['', ''], place: '', controles: [] });
const elements = c => (c.elements ?? []).filter(e => rempli(e.texte));
export const deLaPartie = (c, i) => elements(c).filter(e => e.partie === i).sort((a, b) => Number(Boolean(b.majeur)) - Number(Boolean(a.majeur)));

export function legendeTexte(c) {
  const L = rempli(c.legende) ? [c.legende.trim()] : [];
  const dire = e => `   - ${e.texte.trim()} [${FIGURES[e.figure]?.[0].toLowerCase() ?? 'figuré à choisir'}${e.majeur ? ', essentiel' : ''}]`;
  (c.parties ?? []).forEach((p, i) => { const l = deLaPartie(c, i); if (l.length || rempli(p)) L.push(`${i + 1}. ${rempli(p) ? p.trim() : 'Partie sans titre'}`, ...l.map(dire)); });
  const libres = elements(c).filter(e => !((c.parties ?? [])[e.partie] !== undefined));
  if (libres.length) L.push('À classer :', ...libres.map(dire));
  return L.join('\n');
}
export const croquisPret = c => Boolean(c) && rempli(c.titre) && legendeTexte(c).length > 0;

// Des constats, et non une note : chacun dit quoi changer.
export function remarques(c) {
  const e = elements(c), r = [];
  if (!e.length) return r;
  const parties = (c.parties ?? []).map((p, i) => ({ p, n: deLaPartie(c, i).length }));
  const libres = e.length - parties.reduce((s, x) => s + x.n, 0);
  if (libres) r.push(`${libres} information${libres > 1 ? 's' : ''} sans partie : classez-la${libres > 1 ? 's' : ''} ou retirez-la${libres > 1 ? 's' : ''}.`);
  if (parties.filter(x => x.n).length < 2) r.push('Une seule partie de légende est remplie : une légende organisée en demande au moins deux.');
  if (parties.some(x => x.n && !rempli(x.p))) r.push("Une partie n'a pas de titre : écrivez l'idée qu'elle prouve.");
  if (e.some(x => !x.figure)) r.push('Une information attend son figuré.');
  if (e.length > MAX) r.push(`${e.length} informations : au-delà de ${MAX}, le dessin devient difficile à lire. Retirez le moins utile.`);
  if (e.length >= 3 && !e.some(x => x.majeur)) r.push("Rien n'est marqué essentiel : que doit-on voir en premier ?");
  if (e.length >= 3 && e.filter(x => x.majeur).length > e.length / 2) r.push('Plus de la moitié des informations sont essentielles : choisissez.');
  if (e.length >= 4 && new Set(e.map(x => x.figure)).size === 1) r.push('Un seul type de figuré : la production décrit, mais elle ne montre ni lien ni mouvement.');
  return r;
}
