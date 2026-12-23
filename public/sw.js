// Fichier produit par outils/generer-sw.mjs : ne pas modifier public/sw.js à la main.
const VERSION = '3e50e9a94916';
const FICHIERS = [
  "./",
  "contenu/index.json",
  "contenu/jury.json",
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
  "js/chrono.mjs",
  "js/contenu.mjs",
  "js/correction.mjs",
  "js/dates.mjs",
  "js/dom.mjs",
  "js/ecrans/aujourdhui.mjs",
  "js/ecrans/composer.mjs",
  "js/ecrans/duels.mjs",
  "js/ecrans/fiches.mjs",
  "js/ecrans/memoire.mjs",
  "js/ecrans/reglages.mjs",
  "js/ecrans/travail.mjs",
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
