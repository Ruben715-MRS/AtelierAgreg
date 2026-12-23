import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { controler } from '../outils/schema.mjs';
import { charger, valider } from '../outils/valider.mjs';
import { produire } from '../outils/generer-sw.mjs';
import { noter, echeance, estDue, file, proposer } from '../public/js/repetition.mjs';
import { depuisCle, ajouterJours, joursEntre, cleJour, enClair } from '../public/js/dates.mjs';
import { lireAnki, enTexte } from '../public/js/anki.mjs';
import { exporter, lireExport, fusionner } from '../public/js/sauvegarde.mjs';
import { programme, choisirSujet, choisirExercice, etapeSuivante, avancement, avancementDossier, estFiniDossier } from '../public/js/programme.mjs';
import { nouveauCroquis, legendeTexte, remarques, croquisPret } from '../public/js/croquis.mjs';
import { texteCorrection, texteDossier } from '../public/js/correction.mjs';
import { etendue, ecart, lireAnnee, tirerDates, corrigerChronologie } from '../public/js/histoire.mjs';
import { projeter, situer, distance, tirerLieux, corrigerLieux, arrondir } from '../public/js/localisation.mjs';
import { lundi, retroplanning, rythme, estFaible, criteresFaibles, manques } from '../public/js/bord.mjs';
import { typo } from '../public/js/dom.mjs';

const j = cle => depuisCle(cle) + 10 * 3600000;
const copie = () => structuredClone(charger());
const index = JSON.parse(readFileSync(new URL('../public/contenu/index.json', import.meta.url), 'utf8'));
const parQuestion = (q, type) => JSON.parse(readFileSync(new URL(`../public/contenu/${q}/${type}.json`, import.meta.url), 'utf8')).map(x => ({ ...x, questionId: q }));

test('le contenu livré est valide', () => assert.deepEqual(valider(), []));

test('le validateur refuse les entorses à la fiabilité', () => {
  const cas = [
    [c => { delete c.notions[0].statut; }, /statut/],
    [c => { c.notions[0].sources = []; }, /au moins 1/],
    [c => { c.notions[0].sources = [{ id: 'notes-anki' }]; }, /sans source consultée/],
    [c => { c.notions[0].sources = [{ id: 'inconnue' }]; }, /source inconnue/],
    [c => { c.sujets.find(s => s.nature === 'propose').session = 2024; }, /ne peut ni porter/],
    [c => { delete c.sujets.find(s => s.nature === 'tombe').session; }, /exige une session/],
    [c => { c.sujets[0].guide.plans[0].parties[0].sousParties[0].exemples = ['e-fantome']; }, /renvoi inconnu/],
    [c => { c.dossiers[0].graphique.documents.push('99'); }, /document 99 absent/],
    [c => { c.dossiers[1].groupes[0].documents.pop(); }, /sans groupe/],
    [c => { c.dossiers[2].graphique.remplace = 5; }, /quatre questions/],
    [c => { delete c.sujets.find(s => s.epreuve === 'histoire' && s.guide).guide.periodisation; }, /pas de periodisation/],
    [c => { delete c.sujets.find(s => s.epreuve === 'composition' && s.guide).guide.croquis; }, /pas de croquis/],
    [c => { delete c.exemples.find(e => e.id === 'e-am-potosi').periode; }, /e-am-potosi n'est pas daté/],
    [c => { c.lieux.find(l => l.id === 'l-lyon').lat = 12; }, /l-lyon : hors de sa carte/],
    [c => { c.lieux[0].exemples = ['e-fantome']; }, /renvoi inconnu/],
    [c => { c.exemples[1].id = c.exemples[0].id; }, /en double/],
    [c => { c.exemples.find(e => e.id === 'e-chlordecone').explications[0].sources = ['inconnue']; }, /source d'explication inconnue/],
    [c => { c.exemples.find(e => e.id === 'e-chlordecone').explications[0].sources = ['notes-anki']; }, /non consultée ou de niveau 4/],
    [c => { c.methode[0].points[0].jury.sources = [{ id: 'merle', page: 324 }]; }, /doit citer un rapport du jury/],
    [c => { c.methode[0].points[1].sources = [{ id: 'inconnue', page: 1 }]; }, /source non consultée/],
    [c => { c.notions[0].invente = 1; }, /n'est pas prévu/],
  ];
  for (const [abimer, attendu] of cas) { const c = copie(); abimer(c); assert.match(valider(c).join('\n'), attendu); }
  assert.throws(() => controler('x', { format: 'date' }), /non géré/);
});

test('chaque question a le contenu promis', () => {
  assert.deepEqual(index.questions.map(q => q.id), ['sante', 'etat', 'pacifique', 'france', 'ameriques', 'campagne']);
  for (const { id, matiere } of index.questions) {
    const ex = parQuestion(id, 'exemples').filter(e => e.statut === 'verifie'), sujets = parQuestion(id, 'sujets');
    assert.ok(ex.length >= 15, `${id} : ${ex.length} exemples vérifiés`);
    if (matiere === 'histoire') {
      assert.ok(parQuestion(id, 'dates').length >= 12 && parQuestion(id, 'dates').every(d => d.annee && d.date.includes(String(d.annee))), `${id} : dates triables`);
      assert.ok(parQuestion(id, 'exemples').every(e => e.periode), `${id} : exemples datés`);
      assert.ok(parQuestion(id, 'periodisations').length >= 4 && sujets.every(s => s.epreuve === 'histoire'), id);
    } else {
      assert.ok(id === 'france' || ex.filter(e => e.horsFrance).length * 2 >= ex.length, id);
      assert.equal(new Set(ex.flatMap(e => e.echelles)).size, 5, `${id} : cinq échelles`);
    }
    assert.ok(parQuestion(id, 'duels').length >= 3 && sujets.length >= 8, id);
    assert.ok(sujets.filter(s => s.guide).length >= 2, id);
  }
  const c = charger();
  assert.deepEqual(c.dossiers.map(d => d.option), ['A', 'B', 'C']);
  assert.ok(['analyse', 'periode', 'historiographie', 'plan', 'exemples', 'conclusion'].every(e => c.jury.some(x => x.epreuve === 'histoire' && x.etape === e)));
  assert.ok(c.jury.every(x => x.sources.every(s => s.page)));
  assert.ok(['corpus', 'reponse', 'organisation', 'graphique'].every(e => c.jury.some(x => x.epreuve === 'dossier' && x.etape === e)));
});

test('sources/ n\'est ni dans Git ni dans le site', () => {
  const suivis = execFileSync('git', ['ls-files'], { encoding: 'utf8', cwd: new URL('..', import.meta.url) });
  assert.doesNotMatch(suivis, /^sources\//m);
  assert.ok(!existsSync(new URL('../public/sources', import.meta.url)));
  assert.match(readFileSync(new URL('../.gitignore', import.meta.url), 'utf8'), /^sources\/$/m);
  assert.match(readFileSync(new URL('../.vercelignore', import.meta.url), 'utf8'), /^sources\/$/m);
});

test('le service worker est à jour', () => assert.equal(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), produire()));

test('répétition : boîtes et échéances', () => {
  const t = j('2026-12-23');
  const su = noter(undefined, 'n-x', 'su', t);
  assert.equal(su.boite, 2);
  assert.equal(joursEntre(t, echeance(su)), 3);
  assert.equal(noter(su, 'n-x', 'su', ajouterJours(t, 1)).vu, t, 'réussir trop tôt ne change pas la date');
  const plusTard = ajouterJours(t, 3);
  assert.ok(estDue(su, plusTard));
  assert.equal(noter(su, 'n-x', 'su', plusTard).boite, 3);
  assert.equal(noter(su, 'n-x', 'partiel', plusTard).boite, 2);
  const rate = noter(su, 'n-x', 'rate', plusTard);
  assert.equal(rate.boite, 1); assert.equal(joursEntre(plusTard, echeance(rate)), 1);
});

test('répétition : dernière révision dans les dix jours avant l\'écrit', () => {
  const jours = new Set();
  for (let i = 0; i < 60; i++) {
    const reste = joursEntre(echeance({ id: `n-${i}`, boite: 5, vu: j('2027-01-20') }), depuisCle('2027-02-17'));
    assert.ok(reste >= 1 && reste <= 10, String(reste)); jours.add(reste);
  }
  assert.ok(jours.size >= 8);
  assert.equal(joursEntre(j('2027-02-10'), echeance({ id: 'n', boite: 4, vu: j('2027-02-10') })), 14);
});

test('file : dues d\'abord, nouvelles limitées', () => {
  const cartes = ['a', 'b', 'c', 'd'].map(id => ({ id, priorite: 1 }));
  const etats = new Map([['a', { id: 'a', boite: 1, vu: j('2026-12-20') }]]);
  const f = file(cartes, etats, { maintenant: j('2026-12-23'), nouvellesMax: 2, dejaNouvelles: 1 });
  assert.deepEqual(f.dues.map(c => c.id), ['a']); assert.equal(f.nouvelles.length, 1);
  assert.equal(proposer(3, 3), 'su'); assert.equal(proposer(2, 3), 'partiel'); assert.equal(proposer(1, 3), 'rate');
});

test('Anki : en-têtes, HTML, guillemets, doublons', () => {
  const t = '#separator:tab\n#html:true\n#deck column:1\n#tags column:4\nAgreg::2-Etat\tQ&nbsp;1 ?\t"R <b>un</b><div>""deux""</div>"\ttag\nAgreg::2-Etat\tQ 1 ?\tautre\t\nAgreg::2-Etat\tseule\t\t\n';
  const r = lireAnki(t);
  assert.equal(r.cartes.length, 1); assert.equal(r.ignorees, 2);
  assert.equal(r.cartes[0].paquet, '2-Etat'); assert.equal(r.cartes[0].reponse, 'R un"deux"');
  assert.equal(enTexte('<img src=x onerror=alert(1)>&lt;b&gt;'), '<b>');
});

test('sauvegarde : aller-retour, fusion, refus', () => {
  const a = { id: 'x', type: 'carte', maj: 1 }, b = { ...a, maj: 2, supprime: true };
  assert.deepEqual(lireExport(JSON.stringify(exporter([a], 0))), [a]);
  assert.deepEqual(fusionner([a], [b]), [b]); assert.deepEqual(fusionner([b], [a]), []);
  for (const mauvais of ['{', '{}', JSON.stringify({ app: 'atelier-agreg', version: 9, donnees: [] }), JSON.stringify({ app: 'atelier-agreg', version: 1, donnees: [{ id: 'x' }] })]) assert.throws(() => lireExport(mauvais));
});

test('programme : tient dans le temps annoncé et varie les sujets', () => {
  const { dossiers } = charger(), sujets = index.questions.flatMap(q => parQuestion(q.id, 'sujets')), duels = index.questions.flatMap(q => parQuestion(q.id, 'duels'));
  for (const minutes of [20, 45, 90]) {
    const b = programme({ minutes, dues: 3, nouvelles: 10, sujets, travaux: [], duels, duelsFaits: [], dossiers, travauxDossier: [] });
    assert.equal(b.reduce((s, x) => s + x.minutes, 0), minutes);
    assert.equal(b[0].id, 'cartes');
  }
  const fini = { id: 't', sujetId: 's-inegalites', maj: 1, evaluation: { a: 1 }, parties: [1, 2].map(() => ({ titre: 'x', sousParties: [{ titre: 'a' }, { titre: 'b' }] })) };
  assert.ok(avancement(fini).plan);
  assert.equal(choisirSujet(sujets, [fini]).sujet.questionId, 'etat', 'la question la moins travaillée passe devant');
  assert.equal(choisirSujet(sujets, [{ ...fini, evaluation: {} }]).travail.id, 't');
  const deux = [fini, { ...fini, id: 'u', sujetId: 's-et-capitales' }];
  assert.equal(choisirSujet(sujets, deux, dossiers, []).dossier.option, 'A', 'un dossier après deux compositions');
  const commence = { id: 'dossier-s-esd-b-2024', type: 'dossier', maj: 9, groupes: ['a', 'b'], classement: { 1: 0, 2: 1 } };
  const b = programme({ minutes: 20, dues: 0, nouvelles: 0, sujets, travaux: deux, duels, duelsFaits: [], dossiers, travauxDossier: [commence] });
  assert.equal(b.at(-1).lien, '#/dossier/s-esd-b-2024/presentation');
});

test('programme : les exercices courts alternent', () => {
  const p = t => index.questions.filter(q => q.matiere === 'histoire').flatMap(q => t === 'q' ? [q] : parQuestion(q.id, t));
  const donnees = { duels: index.questions.flatMap(q => parQuestion(q.id, 'duels')), duelsFaits: [], periodisations: p('periodisations'), chronologies: p('q') };
  assert.match(choisirExercice(donnees).lien, /^#\/duels\//);
  donnees.duelsFaits = [{ duelId: donnees.duels[0].id }];
  assert.equal(choisirExercice(donnees).lien, '#/chronologie/ameriques');
  donnees.chronologiesFaites = [{ questionId: 'ameriques' }];
  assert.match(choisirExercice(donnees).lien, /^#\/periodisation\/p-am-/);
  donnees.periodisationsFaites = [{ exerciceId: 'p-am-travail' }]; donnees.duelsFaits.push(donnees.duelsFaits[0]);
  assert.equal(choisirExercice(donnees).lien, '#/chronologie/campagne');
  assert.equal(choisirExercice({ duels: [], duelsFaits: [] }), null);
});

test('chronologie : écarts, ordre, choix des dates', () => {
  const D = [{ id: 'a', annee: 1580, date: '1580-1640', priorite: 1 }, { id: 'b', annee: 1598, date: '1598', priorite: 1 }, { id: 'c', annee: 1607, date: '1607', priorite: 2 }, { id: 'e', annee: 1851, date: 'Décembre 1851', priorite: 1 }];
  assert.deepEqual(etendue(D[0]), [1580, 1640]); assert.equal(ecart(D[0], 1600), 0); assert.equal(ecart(D[0], 1650), 10); assert.equal(ecart(D[3], 1848), 3);
  assert.equal(lireAnnee(' 1607 '), 1607); assert.equal(lireAnnee('160'), null); assert.equal(lireAnnee('vers 1607'), null);
  const r = corrigerChronologie(D, { a: 1630, b: 1610, c: 1605 });
  assert.deepEqual(r.lignes.map(l => l.d.id), ['a', 'b', 'c', 'e']); assert.equal(r.justes, 1); assert.equal(r.lignes[3].ecart, null);
  assert.deepEqual(r.inversions.map(([x, y]) => x.id + y.id), ['bc'], 'une période qui recouvre un fait ne compte pas comme inversion');
  assert.deepEqual(tirerDates(D, [], 3).map(d => d.id).sort(), ['a', 'b', 'e'], 'les dates essentielles d\'abord');
  assert.deepEqual(tirerDates(D, [{ vues: ['a', 'b', 'e'], reponses: { a: 1590, b: 1700 } }], 3).map(d => d.id).sort(), ['b', 'c', 'e'], 'les dates manquées reviennent avant les dates sues');
});

test('localisation : projection, tirage, correction', () => {
  const { cartes, lieux } = charger(), carte = id => cartes.find(c => c.id === `c-${id}`), lieu = id => lieux.find(l => l.id === id);
  for (const l of lieux) { const p = situer(carte(l.carte), projeter(carte(l.carte), l)); assert.ok(distance(p, l) < 1, l.id); }
  for (const c of cartes) assert.ok(lieux.filter(l => `c-${l.carte}` === c.id).length >= 16, c.id);
  assert.ok(Math.abs(distance(lieu('l-marseille'), lieu('l-lyon')) - 277) < 10);
  assert.ok(projeter(carte('pacifique'), lieu('l-papeete')).x > projeter(carte('pacifique'), lieu('l-suva')).x, 'la carte franchit la ligne de changement de date');
  assert.ok(situer(carte('france'), projeter(carte('france'), lieu('l-reims'))).lon > 4);
  const L = ['a', 'b', 'c'].map(id => ({ id }));
  assert.deepEqual(tirerLieux(L, [{ vues: ['a', 'b'], justes: ['a'] }], 2).map(l => l.id), ['c', 'b'], 'un lieu manqué revient avant un lieu su');
  const f = carte('france'), r = corrigerLieux(f, [lieu('l-lyon'), lieu('l-reims'), lieu('l-dijon')], { 'l-lyon': projeter(f, lieu('l-lyon')), 'l-reims': projeter(f, lieu('l-marseille')) });
  assert.deepEqual(r.map(x => x.juste), [true, false, false]); assert.equal(r[2].km, null); assert.ok(r[1].km > 600);
  assert.equal(arrondir(4), 10); assert.equal(arrondir(337), 350); assert.equal(arrondir(4321), 4300);
});

test('rétroplanning : toutes les questions avant la révision, sans changer en cours de semaine', () => {
  const questions = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => ({ id, couverture: i === 5 ? 0 : .1 * (i + 1) }));
  const plan = (date, autres = {}) => retroplanning({ maintenant: j(date), questions, ...autres });
  assert.equal(cleJour(lundi(j('2026-12-27'))), '2026-12-21'); assert.equal(cleJour(lundi(j('2026-12-28'))), '2026-12-28');
  const p = plan('2026-12-23');
  assert.deepEqual(p[0].questions, ['f'], 'la moins couverte d\'abord');
  assert.deepEqual(p.flatMap(s => s.questions).sort(), ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.deepEqual(p.filter(s => s.revision).map(s => cleJour(s.lundi)), ['2027-02-01', '2027-02-08', '2027-02-15']);
  assert.deepEqual(plan('2026-12-23', { fixee: ['c'] })[0].questions, ['c']);
  assert.deepEqual(plan('2026-12-23', { fixee: ['c'] }).flatMap(s => s.questions).sort(), ['a', 'b', 'c', 'd', 'e', 'f']);
  const tard = plan('2027-01-20', { passees: { f: 1 } });
  assert.deepEqual(tard.map(s => s.questions.length), [3, 2, 0, 0, 0], 'plusieurs questions par semaine si le temps manque');
  assert.ok(plan('2027-02-10').every(s => s.revision)); assert.deepEqual(plan('2027-02-22'), []);
  const toutes = plan('2026-12-23', { passees: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1 } });
  assert.ok(toutes.filter(s => !s.revision).every(s => s.questions.length === 1));
});

test('tableau de bord : rythme et points faibles', () => {
  assert.deepEqual(rythme({ restantes: 355, maintenant: j('2026-12-23'), recentes: { jours: 0, nouvelles: 0 } }), { jours: 46, necessaire: 8, constate: null });
  assert.equal(rythme({ restantes: 10, maintenant: j('2027-02-12'), recentes: { jours: 7, nouvelles: 30 } }).necessaire, 10);
  assert.ok(estFaible({ dernier: 'rate', echecs: 1, boite: 1 })); assert.ok(!estFaible({ dernier: 'su', echecs: 1, boite: 2 })); assert.ok(estFaible({ dernier: 'su', echecs: 3, boite: 2 })); assert.ok(!estFaible(undefined));
  const C = [{ id: 'x' }, { id: 'y' }, { id: 'z' }];
  assert.deepEqual(criteresFaibles([{ maj: 1, evaluation: { x: 0, y: 2 } }, { maj: 2, evaluation: { x: 1, y: 2, z: 1 } }, { maj: 3 }], C).map(x => x.c.id), ['x', 'z']);
  assert.deepEqual(manques([{ maj: 2, vues: ['a', 'b'], justes: ['a'] }, { maj: 1, vues: ['a', 'c'], justes: ['c'] }], (p, id) => p.justes.includes(id)), ['b'], 'seul le dernier passage compte');
  assert.equal(enClair(depuisCle('2027-02-01')), '1er février'); assert.equal(enClair(depuisCle('2027-02-11')), '11 février');
});

test('programme : la question de la semaine passe devant', () => {
  const sujets = index.questions.flatMap(q => parQuestion(q.id, 'sujets'));
  assert.equal(choisirSujet(sujets, [], [], [], ['france']).sujet.questionId, 'france');
  assert.equal(choisirSujet(sujets, [], [], [], []).sujet.questionId, 'sante');
  const cartes = ['a', 'b', 'c'].map((id, i) => ({ id, priorite: i === 2 ? 2 : 1 }));
  assert.equal(file(cartes, new Map(), { maintenant: j('2026-12-23'), nouvellesMax: 1, devant: c => c.id === 'c' }).nouvelles[0].id, 'c');
  assert.equal(choisirExercice({ duels: [], duelsFaits: [], localisations: [{ id: 'france', titre: 'France' }] }).lien, '#/localisation/france');
});

test('croquis : légende composée, anciens croquis lisibles, constats utiles', () => {
  const ancien = { titre: 'T', echelle: '', legende: '1. Foyers', place: '' };
  assert.ok(croquisPret(ancien)); assert.equal(legendeTexte(ancien), '1. Foyers');
  assert.ok(!croquisPret(nouveauCroquis())); assert.deepEqual(remarques(nouveauCroquis()), []);
  const c = { ...nouveauCroquis(), titre: 'Une marge convoitée', parties: ['Un espace dispersé', ''], elements: [
    { texte: 'Archipels', figure: 'surface', partie: 0 }, { texte: 'Base', figure: 'point', partie: 0, majeur: true }, { texte: 'Flux', figure: '', partie: null }] };
  assert.match(legendeTexte(c), /1\. Un espace dispersé\n   - Base \[point, essentiel\]\n   - Archipels \[surface\]\nÀ classer :\n   - Flux/);
  const r = remarques(c).join(' ');
  assert.match(r, /1 information sans partie/); assert.match(r, /au moins deux/); assert.match(r, /figuré/);
  c.elements = Array.from({ length: 13 }, (_, i) => ({ texte: `x${i}`, figure: 'surface', partie: i % 2 })); c.parties = ['a', 'b'];
  assert.match(remarques(c).join(' '), /13 informations.*essentiel.*Un seul type/);
});

test('dossier : avancement et texte de correction', () => {
  const { dossiers, jury, sources } = charger(), d = dossiers[1], r = 'Une réponse qui part des documents et qui les confronte vraiment.';
  assert.ok(!Object.values(avancementDossier({ id: 'x', reponses: {}, coches: {} })).some(Boolean), 'un ancien enregistrement reste lisible');
  const w = { id: 'dossier-s-esd-b-2024', groupes: ['DÉFINIR', 'S’ADAPTER', ''], classement: { 1: 0, 9: 1 }, fil: 'MON FIL', reponses: { 0: r, 1: r, 3: r }, mobilises: { 0: ['1', '4'] },
    croquis: { ...nouveauCroquis(), titre: 'Le cercle de la crise', elements: [{ texte: 'Migration', figure: 'fleche', partie: 0 }], parties: ['Causes', ''] }, plusValue: 'Je relie les trois cas.', evaluation: { 'j-d-fil': 2 } };
  assert.ok(estFiniDossier(w));
  const t = texteDossier({ travail: w, dossier: d, criteres: jury.filter(c => c.epreuve === 'dossier'), source: id => sources.find(s => s.id === id) });
  for (const m of [/option B/, /pas les documents/, /adaptation de mon application/, /DÉFINIR : documents 1/, /QUESTION 3, GRAPHIQUE/, /Migration \[flèche\]/, /Documents employés : 1, 4/, /Mon avis : réussi/, /p\. 42 du PDF/]) assert.match(t, m);
  assert.doesNotMatch(t, /undefined|null|\[object/);
});

test('texte de correction : travail, statuts, sources et interdits', () => {
  const c = charger(), tous = [...c.exemples, ...c.auteurs].map(x => x.id === 'e-a7-lyon' ? { ...x, statut: 'a-verifier' } : x);
  const w = { intitule: 'Santé et mobilités', termes: 'MES TERMES', problematique: '', evaluation: { 'j-plan': 1 }, croquis: [],
    parties: [{ titre: 'Idée', sousParties: [{ titre: 'A', exemples: [{ ref: 'e-mulhouse' }, { ref: 'e-a7-lyon' }, { libre: 'Mon cas' }] }] }] };
  const t = texteCorrection({ travail: w, sujet: c.sujets[1], question: index.questions[0], criteres: c.jury.filter(x => x.epreuve === 'composition'), trouver: id => tous.find(x => x.id === id), source: id => c.sources.find(s => s.id === id), nommer: x => x.titre ?? x.nom, echelles: { local: 'Local', national: 'National' } });
  for (const m of [/N'invente ni auteur/, /MES TERMES/, /PROBLÉMATIQUE\nNon rédigé/, /non tombé au concours/, /Question au programme : Géographies de la santé/, /source consultée/, /NON VÉRIFIÉ/, /Mon cas \(exemple personnel/, /p\. \d+ du PDF/, /Mon avis : partiel/, /trois changements prioritaires/]) assert.match(t, m);
  assert.doesNotMatch(t, /undefined|null|\[object/);
});

test('composition d\'histoire : étapes et texte de correction', () => {
  const c = charger(), tous = [...c.exemples, ...c.auteurs], sujet = c.sujets.find(s => s.id === 's-ca-travailler');
  const w = { matiere: 'histoire', intitule: sujet.intitule, termes: 'Travailler est un verbe.', debat: 'MON DÉBAT', evaluation: { 'j-h-bornes': 0 }, croquis: [],
    periode: { debut: 'POURQUOI 1815', fin: '', cesures: [{ date: '1945', raison: 'Pénurie' }, { date: '', raison: '' }] },
    parties: [{ titre: '', sousParties: [{ titre: '', exemples: [{ libre: 'Exemple sans titre' }] }] }, { titre: 'Travailler ensemble', dates: '1815-1880', sousParties: [{ titre: 'A', exemples: [{ ref: 'e-ca-nans' }] }] }] };
  assert.equal(etapeSuivante({ ...w, periode: undefined }), 'periode'); assert.equal(etapeSuivante(w), 'problematique');
  const t = texteCorrection({ travail: w, sujet, question: index.questions.find(q => q.id === 'campagne'), criteres: c.jury.filter(x => x.epreuve === 'histoire'), trouver: id => tous.find(x => x.id === id), source: id => c.sources.find(s => s.id === id), nommer: x => x.titre ?? x.nom, echelles: { local: 'Local', regional: 'Régional' } });
  for (const m of [/la composition d'histoire/, /tombé au concours, session 2026/, /POURQUOI 1815/, /Césure, 1945 : Pénurie/, /MON DÉBAT/, /II\. Travailler ensemble \(1815-1880\)/, /Exemple sans titre/, /\(Doubs, XIXe siècle\)/, /Mon avis : absent/, /historiographie/]) assert.match(t, m);
  assert.doesNotMatch(t, /undefined|null|\[object|CROQUIS|croquis/);
});

test('typographie française', () => assert.equal(typo("Qu'est-ce : « l'État » ?"), 'Qu’est-ce\u00a0: «\u00a0l’État\u00a0»\u00a0?'));
