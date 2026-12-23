// Texte à coller dans Claude. L'application n'appelle aucun service.
const NOTES = { 0: 'absent', 1: 'partiel', 2: 'réussi' };
const vide = 'Non rédigé.';
const ou = t => (t ?? '').trim() || vide;

export function texteCorrection({ travail: w, sujet, criteres, trouver, source, nommer, echelles }) {
  const L = [];
  const citer = x => x.sources.map(r => source(r.id).ref + (r.page ? `, p. ${r.page} du PDF` : '')).join(' ; ');
  L.push("Tu corriges un entraînement à la première composition de l'agrégation externe de géographie, session 2027 (épreuve de 7 heures, notée sur 20).");
  L.push("Adopte l'exigence et le ton d'un rapport de jury : direct, précis, sans flatterie. Ce travail est un plan détaillé, et non une copie rédigée : juge-le comme tel.", '');
  L.push('RÈGLES');
  L.push("- N'invente ni auteur, ni ouvrage, ni citation, ni chiffre, ni date, ni attente du jury. Si tu proposes une référence, dis si tu en es sûr ou si je dois la vérifier.");
  L.push("- Appuie tes critiques sur les critères ci-dessous. Si tu ajoutes un critère, signale qu'il vient de toi.");
  L.push("- Cite mes propres mots quand tu les critiques, puis propose une reformulation.");
  L.push("- Signale toute erreur de fait dans mes exemples, y compris dans ceux que fournit l'application.", '');
  L.push(`SUJET : « ${w.intitule} »`);
  L.push(sujet ? "Statut : sujet proposé par mon application d'entraînement, et non tombé au concours." : "Statut : sujet que j'ai saisi moi-même.");
  L.push('Question au programme : Géographies de la santé.', '');
  L.push('ANALYSE DES TERMES', ou(w.termes), '');
  L.push('CONTEXTE ET ACCROCHE', ou(w.contexte), '');
  L.push('PROBLÉMATIQUE', ou(w.problematique), '');
  L.push('PLAN DÉTAILLÉ');
  const utilises = new Map();
  if (!(w.parties ?? []).some(p => p.titre?.trim())) L.push(vide);
  (w.parties ?? []).forEach((p, i) => {
    if (!p.titre?.trim() && !p.sousParties?.some(s => s.titre?.trim())) return;
    L.push(`${['I', 'II', 'III', 'IV'][i]}. ${ou(p.titre)}`);
    (p.sousParties ?? []).forEach((s, j) => {
      if (!s.titre?.trim() && !s.exemples?.length) return;
      L.push(`  ${'ABCDE'[j]}. ${ou(s.titre)}`);
      for (const e of s.exemples ?? []) {
        const x = e.ref && trouver(e.ref);
        if (x) { utilises.set(x.id, x); L.push(`     - ${nommer(x)}${x.lieu ? ` (${x.lieu})` : ''}`); }
        else if (e.libre) L.push(`     - ${e.libre} (exemple personnel, à contrôler)`);
      }
    });
    if (p.transition?.trim()) L.push(`  Transition : ${p.transition.trim()}`);
  });
  L.push('', 'RÉPONSE À LA PROBLÉMATIQUE, POUR LA CONCLUSION', ou(w.conclusion), '');
  L.push('CROQUIS PRÉVUS');
  const croquis = (w.croquis ?? []).filter(c => c.titre?.trim() || c.legende?.trim());
  if (!croquis.length) L.push('Aucun.');
  for (const c of croquis) L.push(`- ${ou(c.titre)}. Échelle : ${ou(c.echelle)} Place dans le plan : ${ou(c.place)}`, `  Légende : ${ou(c.legende).replace(/\n/g, '\n  ')}`);
  if (utilises.size) {
    L.push('', "FAITS FOURNIS PAR L'APPLICATION POUR CES EXEMPLES");
    for (const x of utilises.values()) {
      L.push(`- ${nommer(x)} [${x.statut === 'verifie' ? 'source consultée' : 'NON VÉRIFIÉ'}]${x.echelles ? ` [${x.echelles.map(e => echelles[e].toLowerCase()).join(', ')}]` : ''} : ${x.faits ?? x.these ?? x.reponse} Source : ${citer(x)}.`);
    }
  }
  L.push('', 'CRITÈRES TIRÉS DES RAPPORTS DU JURY, AVEC MON AUTO-ÉVALUATION');
  for (const c of criteres) {
    const n = w.evaluation?.[c.id];
    L.push(`- ${c.critere} À éviter : ${c.erreur} (${citer(c)}). Mon avis : ${n === undefined ? 'non évalué' : NOTES[n]}.`);
  }
  L.push('', 'CE QUE JE TE DEMANDE');
  L.push('1. Une appréciation générale en cinq lignes, comme dans un rapport.');
  L.push("2. L'analyse du sujet et la problématique : ce qui tient, ce qui manque, les notions que je n'ai pas interrogées.");
  L.push("3. Le plan, partie par partie : progression, redites, risque de plan à tiroirs, titres à reformuler.");
  L.push("4. Les exemples et les échelles : lesquels sont récités, mal placés ou manquants.");
  L.push("5. Les croquis : utilité, légende, intégration.");
  L.push("6. Les écarts entre mon auto-évaluation et ton jugement.");
  L.push("7. Mes trois changements prioritaires, en disant pour chacun exactement quoi réécrire et comment.");
  L.push("8. Une fourchette de note sur 20, présentée comme une estimation et non comme celle d'un jury.");
  return L.join('\n');
}
