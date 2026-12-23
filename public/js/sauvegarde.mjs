// Export et import de la progression. Chaque enregistrement porte un identifiant et une date
// de modification : c'est aussi ce dont une synchronisation aurait besoin plus tard.
export const APP = 'atelier-agreg';
export const VERSION = 1;

export const exporter = (enregistrements, maintenant) => ({
  app: APP, version: VERSION, exporteLe: new Date(maintenant).toISOString(), donnees: enregistrements,
});

export function lireExport(texte) {
  let objet;
  try { objet = JSON.parse(texte); } catch { throw new Error("Ce fichier n'est pas une sauvegarde : il ne se lit pas."); }
  if (objet?.app !== APP || !Array.isArray(objet.donnees)) throw new Error("Ce fichier ne vient pas d'AtelierAgreg.");
  if (objet.version > VERSION) throw new Error("Cette sauvegarde vient d'une version plus récente. Mettez d'abord l'application à jour.");
  const mauvais = objet.donnees.some(e => typeof e?.id !== 'string' || typeof e.type !== 'string' || !Number.isFinite(e.maj));
  if (mauvais) throw new Error("Cette sauvegarde est abîmée. Rien n'a été importé.");
  return objet.donnees;
}

// Garde, pour chaque identifiant, la version la plus récente.
export function fusionner(locaux, importes) {
  const actuels = new Map(locaux.map(e => [e.id, e]));
  const aEcrire = new Map();
  for (const e of importes) {
    const autre = aEcrire.get(e.id) ?? actuels.get(e.id);
    if (!autre || e.maj > autre.maj) aEcrire.set(e.id, e);
  }
  return [...aEcrire.values()];
}
