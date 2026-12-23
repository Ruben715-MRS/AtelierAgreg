// Fichier produit par outils/generer-sw.mjs : ne pas modifier public/sw.js à la main.
const VERSION = 'a89b9b72740e';
const FICHIERS = [
  "./",
  "contenu/ameriques/auteurs.json",
  "contenu/ameriques/dates.json",
  "contenu/ameriques/duels.json",
  "contenu/ameriques/exemples.json",
  "contenu/ameriques/notions.json",
  "contenu/ameriques/periodisations.json",
  "contenu/ameriques/sujets.json",
  "contenu/campagne/auteurs.json",
  "contenu/campagne/dates.json",
  "contenu/campagne/duels.json",
  "contenu/campagne/exemples.json",
  "contenu/campagne/notions.json",
  "contenu/campagne/periodisations.json",
  "contenu/campagne/sujets.json",
  "contenu/cartes.json",
  "contenu/dossiers.json",
  "contenu/etat/auteurs.json",
  "contenu/etat/dates.json",
  "contenu/etat/duels.json",
  "contenu/etat/exemples.json",
  "contenu/etat/notions.json",
  "contenu/etat/sujets.json",
  "contenu/france/auteurs.json",
  "contenu/france/dates.json",
  "contenu/france/duels.json",
  "contenu/france/exemples.json",
  "contenu/france/notions.json",
  "contenu/france/sujets.json",
  "contenu/index.json",
  "contenu/jury.json",
  "contenu/lieux.json",
  "contenu/methode.json",
  "contenu/pacifique/auteurs.json",
  "contenu/pacifique/dates.json",
  "contenu/pacifique/duels.json",
  "contenu/pacifique/exemples.json",
  "contenu/pacifique/notions.json",
  "contenu/pacifique/sujets.json",
  "contenu/sante/auteurs.json",
  "contenu/sante/dates.json",
  "contenu/sante/duels.json",
  "contenu/sante/exemples.json",
  "contenu/sante/notions.json",
  "contenu/sante/sujets.json",
  "contenu/sources.json",
  "css/style.css",
  "icones/icone-180.png",
  "icones/icone-192.png",
  "icones/icone-512.png",
  "icones/icone.svg",
  "js/anki.mjs",
  "js/app.mjs",
  "js/bord.mjs",
  "js/chrono.mjs",
  "js/contenu.mjs",
  "js/correction.mjs",
  "js/croquis.mjs",
  "js/dates.mjs",
  "js/dom.mjs",
  "js/ecrans/aujourdhui.mjs",
  "js/ecrans/bord.mjs",
  "js/ecrans/composer.mjs",
  "js/ecrans/croquis.mjs",
  "js/ecrans/dossier.mjs",
  "js/ecrans/duels.mjs",
  "js/ecrans/etapes.mjs",
  "js/ecrans/exercices.mjs",
  "js/ecrans/fiches.mjs",
  "js/ecrans/localisation.mjs",
  "js/ecrans/memoire.mjs",
  "js/ecrans/methode.mjs",
  "js/ecrans/reglages.mjs",
  "js/ecrans/travail.mjs",
  "js/histoire.mjs",
  "js/localisation.mjs",
  "js/magasin.mjs",
  "js/morceaux.mjs",
  "js/programme.mjs",
  "js/repetition.mjs",
  "js/sauvegarde.mjs",
  "manifest.webmanifest"
];
const CACHE = `atelier-${VERSION}`;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(noms => Promise.all(noms.filter(n => n.startsWith('atelier-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'activer') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const cible = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(cible, { ignoreSearch: true })).then(r => r ?? fetch(e.request)));
});
