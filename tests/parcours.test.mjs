// Parcours complet dans Chromium, aux tailles iPhone et iPad, en ligne puis hors ligne.
// Playwright est cherché dans le projet, puis dans l'installation globale.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { servir } from '../outils/servir.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'playwright'))); }

const APPAREILS = {
  iPhone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  iPad: { viewport: { width: 1180, height: 820 }, isMobile: true, hasTouch: true },
};
let navigateur, serveur, adresse;
before(async () => { navigateur = await chromium.launch(); serveur = await servir(); adresse = `http://localhost:${serveur.address().port}/`; });
after(async () => { await navigateur?.close(); serveur?.close(); });

async function ouvrir(options, erreurs, url = adresse) {
  const contexte = await navigateur.newContext({ locale: 'fr-FR', permissions: ['clipboard-read', 'clipboard-write'], ...options });
  contexte.setDefaultTimeout(5000);
  const page = await contexte.newPage();
  page.on('pageerror', e => erreurs.push(e.message));
  page.on('console', m => m.type() === 'error' && erreurs.push(m.text()));
  await page.goto(url); await page.waitForSelector('html[data-pret]');
  return { contexte, page };
}
const lireDonnees = page => page.evaluate(() => new Promise((ok, ko) => {
  const d = indexedDB.open('atelier-agreg'); d.onerror = ko;
  d.onsuccess = () => { const r = d.result.transaction('donnees').objectStore('donnees').getAll(); r.onsuccess = () => { d.result.close(); ok(r.result); }; };
}));
const sansDebordement = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `débordement sur ${page.url()}`);

for (const [nom, options] of Object.entries(APPAREILS)) {
  test(`parcours hors ligne, ${nom}`, async () => {
    const erreurs = [], { contexte, page } = await ouvrir(options, erreurs);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await contexte.setOffline(true);
    await page.reload(); await page.waitForSelector('html[data-pret]');
    await page.getByRole('heading', { level: 1 }).waitFor();

    // Composition
    await page.locator('#onglets a', { hasText: 'Composer' }).click();
    await page.locator('.liste a', { hasText: 'Santé et mobilités' }).click();
    await page.getByRole('button', { name: 'Commencer' }).click();
    assert.equal(await page.getByText('Comparer avec un contexte possible', { exact: true }).count(), 0, 'le guide reste fermé avant d\'écrire');
    await page.getByLabel('Analyse des termes').fill('Les mobilités ne sont pas les circulations : elles supposent une capacité inégale à se déplacer.');
    assert.equal(await page.getByText('Comparer avec un contexte possible', { exact: true }).count(), 1);
    await page.getByRole('link', { name: /Continuer/ }).click();
    await page.getByLabel('Problématique', { exact: true }).fill('La capacité à se déplacer est-elle devenue une condition inégale de la santé ?');
    await page.getByRole('link', { name: /Continuer/ }).click();
    const partie = n => page.locator('.partie').nth(n);
    for (const n of [0, 1]) {
      await partie(n).getByLabel(/^Titre/).fill(`Idée ${n + 1}`);
      await partie(n).getByLabel('Sous-partie A', { exact: true }).fill('Un');
      await partie(n).getByLabel('Sous-partie B', { exact: true }).fill('Deux');
    }
    await page.getByRole('button', { name: 'Ajouter un exemple en I A' }).click();
    await page.getByRole('searchbox', { name: 'Rechercher' }).fill('meliandou');
    await page.getByRole('button', { name: /^Placer Meliandou/ }).click();
    assert.equal(await page.locator('.bilan-exemples .plein').count(), 3);
    assert.equal(await partie(0).getByLabel(/^Titre/).inputValue(), 'Idée 1', 'le texte survit à l\'ajout d\'un exemple');
    assert.equal(await page.getByText('Comparer avec un plan possible', { exact: true }).count(), 1);
    await sansDebordement(page);
    await page.locator('.etapes a', { hasText: 'Croquis' }).click();
    await page.getByRole('button', { name: 'Prévoir un croquis' }).click();
    await page.getByLabel(/^Titre/).fill('Une diffusion');
    for (const [i, [texte, figure, partie_]] of [['Foyers', 'point', '0'], ['Vols', 'fleche', '1']].entries()) {
      await page.getByRole('button', { name: 'Ajouter une information' }).click();
      await page.getByLabel(`Information ${i + 1}`, { exact: true }).fill(texte);
      await page.getByLabel(`Figuré de l'information ${i + 1}`).selectOption(figure);
      await page.getByLabel(`Partie de l'information ${i + 1}`).selectOption(partie_);
    }
    await page.getByLabel('Partie 1 de la légende').fill('Une origine locale');
    assert.match(await page.locator('.apercu').innerText(), /1\. Une origine locale\s+Foyers[\s\S]*Vols[\s\S]*n.a pas de titre/);
    await page.getByLabel('Un titre qui énonce une idée').check();
    await sansDebordement(page);
    await page.locator('.etapes a', { hasText: 'Évaluation' }).click();
    await page.locator('.criteres .trois').first().getByRole('radio', { name: 'Partiel' }).check();
    assert.match(await page.locator('.note').innerText(), /1 critère évalué/);

    // Le travail survit à un rechargement, toujours hors ligne
    await page.reload(); await page.waitForSelector('html[data-pret]');
    assert.equal(await page.locator('.criteres input:checked').count(), 1);
    await page.locator('.etapes a', { hasText: 'Correction' }).click();
    await page.getByRole('button', { name: 'Copier le texte' }).click();
    await page.getByText('Texte copié').waitFor();
    const copie = await page.evaluate(() => navigator.clipboard.readText());
    for (const m of ['Santé et mobilités', 'capacité inégale', 'Meliandou', 'Une diffusion', 'Foyers [point]', 'Mon avis : partiel']) assert.ok(copie.includes(m), m);

    // Dossier : corpus, question, production graphique, correction
    await page.locator('#onglets a', { hasText: 'Composer' }).click();
    await page.locator('.liste a', { hasText: 'Les sécheresses dans le monde' }).click();
    await page.getByLabel('Groupe A', { exact: true }).fill('Définir'); await page.getByLabel('Groupe B', { exact: true }).fill('S’adapter');
    const guideCorpus = page.getByText('Comparer avec un classement possible', { exact: true });
    assert.equal(await guideCorpus.count(), 0);
    for (const n of [1, 2, 4, 6, 7, 9]) await page.getByLabel(`Groupe du document ${n}`, { exact: true }).selectOption(n === 9 ? '1' : '0');
    await guideCorpus.click(); await page.getByText('Aucune étude de cas ne porte').waitFor();
    await sansDebordement(page);
    await page.locator('.etapes a', { hasText: 'Questions' }).click();
    await page.getByLabel('Document 4,').check(); await page.getByLabel('Document 1,').check();
    const attendus = page.getByRole('button', { name: 'Voir les attendus du jury' });
    assert.ok(await attendus.isDisabled());
    await page.getByLabel('Votre réponse, en plan').fill('Les documents 1 et 4 ne prennent pas la même référence pour mesurer le manque d’eau.');
    await attendus.click(); await page.getByText('Sécheresse structurelle et sécheresse accidentelle').waitFor();
    await sansDebordement(page);
    await page.locator('.sous-etapes a', { hasText: '3, graphique' }).click();
    await page.getByRole('link', { name: 'Préparer la production graphique' }).click();
    await page.getByLabel(/^Plus-value/).fill('Elle relie trois cas que les documents séparent, et montre une boucle.');
    await page.getByLabel(/^Titre/).fill('Du manque d’eau à la crise');
    await page.getByRole('button', { name: 'Ajouter une information' }).click();
    await page.getByLabel('Information 1', { exact: true }).fill('Endettement');
    await page.getByLabel('Partie de l\'information 1').selectOption('0');
    await page.getByText('Comparer avec ce qui est attendu', { exact: true }).click();
    await page.getByText(/Une boucle de rétroaction/).waitFor();
    await page.reload(); await page.waitForSelector('html[data-pret]');
    assert.equal(await page.getByLabel('Information 1', { exact: true }).inputValue(), 'Endettement');
    await page.locator('.etapes a', { hasText: 'Correction' }).click();
    const texteDossier = await page.getByLabel('Texte à coller dans Claude').inputValue();
    for (const m of ['option B', 'Documents employés : 1, 4', 'Endettement', 'Définir : documents 1, 2, 4, 6, 7']) assert.ok(texteDossier.includes(m), m);

    // Mémoire : les deux façons de répondre
    await page.locator('#onglets a', { hasText: 'Mémoire' }).click();
    await page.getByRole('link', { name: 'Commencer la séance' }).click();
    assert.equal(await page.locator('.corrige').count(), 0);
    assert.ok(await page.getByRole('button', { name: 'Comparer ma réponse' }).isDisabled());
    await page.getByLabel('Votre réponse').fill('Ma réponse');
    await page.getByRole('button', { name: 'Comparer ma réponse' }).click();
    for (const c of await page.locator('.attendus input').all()) await c.check();
    assert.match(await page.locator('.conseil').innerText(), /^Su$/);
    await sansDebordement(page);
    await page.getByRole('button', { name: 'Su', exact: true }).click();
    await page.getByText('Carte 2 sur').waitFor();
    await page.getByRole('button', { name: /répondu de tête/ }).click();
    await page.getByRole('button', { name: 'Raté' }).click();
    await page.getByText('Carte 3 sur').waitFor();
    const cartes = (await lireDonnees(page)).filter(e => e.type === 'carte');
    assert.deepEqual(cartes.map(c => c.boite).sort(), [1, 2]);

    // Duel
    await page.locator('#onglets a', { hasText: 'Duels' }).click();
    await page.locator('.liste a').first().click();
    await page.getByLabel('Maximilien Sorre').check(); await page.getByLabel('Gérard Salem').check();
    assert.ok(await page.getByLabel('Abdel Omran').isDisabled());
    await page.getByLabel(/Pourquoi ces deux-là/).fill('Sorre part des relations entre vivants, Salem part de la société.');
    await page.getByRole('button', { name: 'Comparer mon choix' }).click();
    await page.getByRole('heading', { name: /Votre choix/ }).waitFor();

    // Toutes les fiches et pages s'ouvrent, sans débordement
    const routes = await page.evaluate(async () => {
      const lire = async f => (await fetch(`contenu/${f}.json`)).json(), r = [];
      for (const { dossier } of (await lire('index')).questions) {
        for (const f of ['notions', 'auteurs', 'dates', 'exemples']) for (const x of await lire(`${dossier}/${f}`)) r.push(`#/fiche/${x.id}`);
        for (const x of await lire(`${dossier}/sujets`)) r.push(`#/sujet/${x.id}`);
        for (const x of await lire(`${dossier}/duels`)) r.push(`#/duels/${x.id}`);
      }
      for (const x of await lire('dossiers')) r.push(...['corpus', 'presentation', 'questions/1', 'questions/2', 'questions/3', 'questions/4', 'graphique', 'evaluation', 'correction'].map(e => `#/dossier/${x.id}/${e}`));
      return [...r, '#/', '#/composer', '#/memoire', '#/duels', '#/fiches', '#/reglages', '#/inconnue'];
    });
    for (const r of routes) {
      await page.evaluate(h => { location.hash = h; }, r);
      await page.waitForFunction(h => location.hash === h && document.querySelector('#vue h1'), r);
      const h1 = await page.locator('#vue h1').innerText();
      assert.ok(r === '#/inconnue' ? /introuvable/.test(h1) : !/introuvable|ne s.affiche pas/.test(h1), `${r} : ${h1}`);
      await sansDebordement(page);
    }
    assert.deepEqual(erreurs, []);
    await contexte.close();
  });
}

test('export, import sur un autre appareil, cartes Anki', async () => {
  const erreurs = [], a = await ouvrir({}, erreurs);
  await a.page.evaluate(() => { location.hash = '#/memoire/seance/1'; });
  await a.page.getByRole('button', { name: /répondu de tête/ }).click();
  await a.page.getByRole('button', { name: 'Partiel' }).click();
  await a.page.evaluate(() => { location.hash = '#/reglages'; });
  await a.page.locator('input[accept^=".txt"]').setInputFiles({ name: 'anki.txt', mimeType: 'text/plain', buffer: Buffer.from('#separator:tab\n#html:true\n#deck column:1\n#tags column:4\nAgreg::1-Santé\tQ1\tR1\t\nAgreg::3-Ameriques\tQ2\t<img src=x onerror="window.pirate=1"><b>R2</b>\t\n') });
  assert.equal(await a.page.getByLabel(/1-Santé/).isChecked(), false);
  await a.page.getByRole('button', { name: 'Importer ces paquets' }).click();
  await a.page.getByText('1 carte importée.').waitFor();
  const [telechargement] = await Promise.all([a.page.waitForEvent('download'), a.page.getByRole('button', { name: 'Exporter une sauvegarde' }).click()]);
  const contenu = readFileSync(await telechargement.path());

  const b = await ouvrir({}, erreurs);
  await b.page.evaluate(() => { location.hash = '#/reglages'; });
  const deposer = (page, buffer) => page.locator('input[accept^=".json"]').setInputFiles({ name: 's.json', mimeType: 'application/json', buffer });
  await deposer(b.page, Buffer.from('{"app":"autre"}'));
  await b.page.getByText(/ne vient pas d.AtelierAgreg/).waitFor();
  await deposer(b.page, contenu);
  await b.page.getByText(/repris/).waitFor();
  const types = (await lireDonnees(b.page)).map(e => e.type);
  assert.ok(types.includes('carte') && types.includes('anki'));
  await b.page.evaluate(() => { location.hash = '#/memoire/seance/10/Anki%203-Ameriques'; });
  await b.page.getByRole('button', { name: /répondu de tête/ }).click();
  assert.equal(await b.page.locator('.reponse-anki p').innerText(), 'R2');
  assert.equal(await b.page.evaluate(() => window.pirate), undefined);
  assert.deepEqual(erreurs, []);
  await a.contexte.close(); await b.contexte.close();
});

test('chronomètre : juste après rechargement', async () => {
  const { contexte, page } = await ouvrir({}, []);
  await page.clock.install();
  await page.evaluate(() => { location.hash = '#/sujet/s-acceder'; });
  await page.getByRole('button', { name: 'Commencer' }).click();
  await page.getByRole('button', { name: 'Démarrer' }).click();
  await page.clock.fastForward('10:00');
  assert.match(await page.locator('.heure').innerText(), /^3[45]:/);
  await page.reload(); await page.waitForSelector('.heure');
  assert.match(await page.locator('.heure').innerText(), /^3[45]:/);
  await contexte.close();
});

test('une nouvelle version est proposée, puis installée sans perte', async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'atelier-'));
  cpSync(new URL('../public', import.meta.url), dossier, { recursive: true });
  const s = await servir(0, dossier);
  try {
    const { contexte, page } = await ouvrir({}, [], `http://localhost:${s.address().port}/`);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    const css = join(dossier, 'css/style.css'), sw = join(dossier, 'sw.js');
    writeFileSync(css, `${readFileSync(css, 'utf8')}\nbody { --version: neuve; }`);
    writeFileSync(sw, readFileSync(sw, 'utf8').replace(/VERSION = '\w+'/, "VERSION = 'neuve'"));
    await page.reload(); await page.waitForSelector('html[data-pret]');
    await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Mettre à jour' }).click()]);
    await page.waitForFunction(() => getComputedStyle(document.body).getPropertyValue('--version').trim() === 'neuve');
    await contexte.close();
  } finally { s.close(); rmSync(dossier, { recursive: true }); }
});
