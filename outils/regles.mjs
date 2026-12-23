import { dansLaCarte } from '../public/js/localisation.mjs';

// Règles de fiabilité que les schémas ne savent pas exprimer.
export function controlerFiabilite(contenu) {
  const erreurs = [];
  const sources = new Map(contenu.sources.map(s => [s.id, s]));
  const ids = new Set();
  const tous = Object.entries(contenu).flatMap(([type, liste]) => liste.map(x => [type, x]));
  for (const [type, x] of tous) {
    if (ids.has(x.id)) erreurs.push(`${type}/${x.id} : identifiant en double`);
    ids.add(x.id);
  }
  for (const s of contenu.sources) {
    if (s.niveau !== 4 && !s.url && !s.detail) erreurs.push(`sources/${s.id} : ni adresse ni précision sur ce qui a été lu`);
  }
  for (const [type, x] of tous) {
    if (type === 'sources') continue;
    const ici = `${type}/${x.id}`;
    const citees = x.sources.map(r => sources.get(r.id));
    x.sources.forEach((r, i) => { if (!citees[i]) erreurs.push(`${ici} : source inconnue « ${r.id} »`); });
    if (x.statut === 'verifie' && !citees.some(s => s && s.niveau < 4 && s.consulte)) {
      erreurs.push(`${ici} : « vérifié » sans source consultée de niveau 1 à 3`);
    }
    if (type === 'methode') for (const p of x.points) {
      for (const r of [...p.sources, ...(p.jury?.sources ?? [])]) if (!sources.get(r.id)?.consulte) erreurs.push(`${ici} : source non consultée « ${r.id} »`);
      if (p.jury?.sources.some(r => sources.get(r.id)?.niveau !== 2)) erreurs.push(`${ici} : l'avis du jury doit citer un rapport du jury`);
      if (p.sources.some(r => sources.get(r.id)?.niveau === 2)) erreurs.push(`${ici} : un conseil d'auteur ne se présente pas comme une attente du jury`);
    }
    for (const y of [x, ...(x.questions ?? []), x.graphique ?? {}]) {
      if (Array.isArray(y.attendus) && y.explications?.length !== y.attendus.length) erreurs.push(`${ici} : chaque point attendu doit avoir son explication`);
      for (const id of (y.explications ?? []).flatMap(e => e.sources ?? [])) {
        const s = sources.get(id);
        if (!s) erreurs.push(`${ici} : source d'explication inconnue « ${id} »`);
        else if (!(s.niveau < 4 && s.consulte)) erreurs.push(`${ici} : l'explication s'appuie sur « ${id} », non consultée ou de niveau 4`);
      }
    }
    if (x.statut !== 'verifie' && x.explications?.some(e => e.statut === 'verifie')) erreurs.push(`${ici} : une fiche à vérifier ne peut pas porter d'explication « vérifiée »`);
    if (type === 'sujets') {
      if (x.nature === 'tombe' && !(x.session && x.statut === 'verifie' && x.lien)) {
        erreurs.push(`${ici} : un sujet tombé exige une session, un lien et une vérification`);
      }
      if (x.nature === 'propose' && (x.session || x.lien)) {
        erreurs.push(`${ici} : un sujet proposé ne peut ni porter une session ni renvoyer à un sujet officiel`);
      }
    }
    if (type === 'sujets' && x.guide) {
      const cle = x.epreuve === 'histoire' ? 'periodisation' : 'croquis';
      if (!x.guide[cle]?.length) erreurs.push(`${ici} : le guide n'a pas de ${cle}`);
    }
    if (type === 'sujets' && x.epreuve === 'histoire' && x.guide) {
      const datees = new Set(contenu.exemples.filter(e => e.periode).map(e => e.id));
      for (const ref of references(x).filter(r => r.startsWith('e-'))) if (ids.has(ref) && !datees.has(ref)) erreurs.push(`${ici} : l'exemple ${ref} n'est pas daté`);
    }
    for (const ref of references(x)) if (!ids.has(ref)) erreurs.push(`${ici} : renvoi inconnu « ${ref} »`);
    if (type === 'dossiers') {
      const numeros = new Set(x.documents.map(d => d.numero)), classes = new Set(x.groupes.flatMap(g => g.documents));
      for (const n of [...classes, ...x.graphique.documents]) if (!numeros.has(n)) erreurs.push(`${ici} : document ${n} absent de la liste`);
      for (const n of numeros) if (!classes.has(n)) erreurs.push(`${ici} : document ${n} sans groupe`);
      if (x.questions.length !== 4 || !x.questions[x.graphique.remplace - 1]) erreurs.push(`${ici} : quatre questions, dont une remplacée par la production graphique`);
    }
    if (type === 'lieux') {
      const carte = contenu.cartes.find(c => c.id === `c-${x.carte}`);
      if (!carte || !dansLaCarte(carte, x)) erreurs.push(`${ici} : hors de sa carte`);
    }
    if (type === 'duels') {
      for (const p of x.paires) for (const a of p.auteurs) {
        if (!x.auteurs.includes(a)) erreurs.push(`${ici} : ${a} n'est pas proposé au choix`);
      }
    }
  }
  return erreurs;
}

function references(x) {
  const trouvees = Array.isArray(x.exemples) ? x.exemples.filter(e => typeof e === 'string') : [];
  if (x.auteurs) trouvees.push(...x.auteurs);
  for (const p of x.paires ?? []) trouvees.push(...p.auteurs);
  if (x.guide) {
    trouvees.push(...x.guide.auteurs);
    if (x.guide.periodisation) trouvees.push(x.guide.periodisation);
    for (const plan of x.guide.plans) for (const p of plan.parties) for (const sp of p.sousParties) trouvees.push(...sp.exemples);
  }
  return trouvees;
}
