import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { controler } from '../outils/schema.mjs';
import { charger, valider } from '../outils/valider.mjs';
import { produire } from '../outils/generer-sw.mjs';
import { noter, echeance, estDue, file, proposer } from '../public/js/repetition.mjs';
import { depuisCle, ajouterJours, joursEntre } from '../public/js/dates.mjs';
import { lireAnki, enTexte } from '../public/js/anki.mjs';
import { exporter, lireExport, fusionner } from '../public/js/sauvegarde.mjs';
import { programme, choisirSujet, avancement } from '../public/js/programme.mjs';
import { texteCorrection } from '../public/js/correction.mjs';
import { typo } from '../public/js/dom.mjs';

const j = cle => depuisCle(cle) + 10 * 3600000;
const copie = () => structuredClone(charger());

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
    [c => { c.exemples[1].id = c.exemples[0].id; }, /en double/],
    [c => { c.notions[0].invente = 1; }, /n'est pas prévu/],
  ];
  for (const [abimer, attendu] of cas) { const c = copie(); abimer(c); assert.match(valider(c).join('\n'), attendu); }
  assert.throws(() => controler('x', { format: 'date' }), /non géré/);
});

test('le contenu promis pour le lot 1 est là', () => {
  const c = charger(), ex = c.exemples.filter(e => e.statut === 'verifie');
  assert.ok(ex.length >= 15);
  assert.ok(ex.filter(e => e.horsFrance).length * 2 >= ex.length);
  assert.equal(new Set(ex.flatMap(e => e.echelles)).size, 5);
  assert.equal(c.duels.length, 4);
  assert.equal(c.sujets.filter(s => s.guide).length, 2);
  assert.ok(c.jury.every(x => x.sources.every(s => s.page)));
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
  const { sujets, duels } = charger();
  for (const minutes of [20, 45, 90]) {
    const b = programme({ minutes, dues: 3, nouvelles: 10, sujets, travaux: [], duels, duelsFaits: [] });
    assert.equal(b.reduce((s, x) => s + x.minutes, 0), minutes);
    assert.equal(b[0].id, 'cartes');
  }
  const fini = { id: 't', sujetId: 's-inegalites', maj: 1, evaluation: { a: 1 }, parties: [1, 2].map(() => ({ titre: 'x', sousParties: [{ titre: 'a' }, { titre: 'b' }] })) };
  assert.ok(avancement(fini).plan);
  assert.equal(choisirSujet(sujets, [fini]).sujet.id, 's-mobilites');
  assert.equal(choisirSujet(sujets, [{ ...fini, evaluation: {} }]).travail.id, 't');
});

test('texte de correction : travail, statuts, sources et interdits', () => {
  const c = charger(), tous = [...c.exemples, ...c.auteurs];
  const w = { intitule: 'Santé et mobilités', termes: 'MES TERMES', problematique: '', evaluation: { 'j-plan': 1 }, croquis: [],
    parties: [{ titre: 'Idée', sousParties: [{ titre: 'A', exemples: [{ ref: 'e-mulhouse' }, { ref: 'e-a7-lyon' }, { libre: 'Mon cas' }] }] }] };
  const t = texteCorrection({ travail: w, sujet: c.sujets[1], criteres: c.jury, trouver: id => tous.find(x => x.id === id), source: id => c.sources.find(s => s.id === id), nommer: x => x.titre ?? x.nom, echelles: { local: 'Local', national: 'National' } });
  for (const m of [/N'invente ni auteur/, /MES TERMES/, /PROBLÉMATIQUE\nNon rédigé/, /non tombé au concours/, /source consultée/, /NON VÉRIFIÉ/, /Mon cas \(exemple personnel/, /p\. \d+ du PDF/, /Mon avis : partiel/, /trois changements prioritaires/]) assert.match(t, m);
  assert.doesNotMatch(t, /undefined|null|\[object/);
});

test('typographie française', () => assert.equal(typo("Qu'est-ce : « l'État » ?"), 'Qu’est-ce\u00a0: «\u00a0l’État\u00a0»\u00a0?'));
