import { h, remplacer, avis, fermerAvis, bouton } from './dom.mjs';
import { chargerContenu } from './contenu.mjs';
import { ouvrir } from './magasin.mjs';
import { aujourdhui } from './ecrans/aujourdhui.mjs';
import { composer, presenterSujet } from './ecrans/composer.mjs';
import { dossier } from './ecrans/dossier.mjs';
import { travail } from './ecrans/travail.mjs';
import { memoire, seance } from './ecrans/memoire.mjs';
import { duel } from './ecrans/duels.mjs';
import { exercices, chronologie, periodisation } from './ecrans/exercices.mjs';
import { localisation } from './ecrans/localisation.mjs';
import { bord } from './ecrans/bord.mjs';
import { listeFiches, fiche } from './ecrans/fiches.mjs';
import { methode } from './ecrans/methode.mjs';
import { ecranReglages } from './ecrans/reglages.mjs';

const ONGLETS = [
  ['aujourdhui', "Aujourd'hui", ['M4 6h16v14H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4']],
  ['composer', 'Composer', ['M4 20h16', 'M6 16l10-11 3 3L9 18H6z']],
  ['memoire', 'Mémoire', ['M4 8h13v12H4z', 'M8 8V4h12v12h-3']],
  ['exercices', 'Exercices', ['M12 4v16', 'M5 8h14', 'M5 8l-2 6h5z', 'M19 8l-3 6h5z']],
  ['fiches', 'Fiches', ['M5 4h11l3 3v13H5z', 'M8 10h8', 'M8 14h8']],
];
const PARENTS = { sujet: 'composer', travail: 'composer', dossier: 'composer', methode: 'composer', fiche: 'fiches', duels: 'exercices', chronologie: 'exercices', periodisation: 'exercices', localisation: 'exercices', bord: 'aujourdhui' };
const ROUTES = {
  aujourdhui, composer, sujet: presenterSujet, dossier, travail, methode,
  memoire: (a, ...r) => a === 'seance' ? seance(...r) : memoire(), exercices, duels: id => id ? duel(id) : exercices('duels'), chronologie, periodisation, localisation, bord,
  fiches: listeFiches, fiche, reglages: ecranReglages,
};

const icone = traces => h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, traces.map(d => h('path', { d })));
const vue = document.getElementById('vue');

function naviguer() {
  const [route = 'aujourdhui', ...reste] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  let page;
  try { page = (ROUTES[route] ?? introuvable)(...reste) ?? introuvable(); } catch (e) {
    console.error(e);
    page = h('div', {}, h('h1', {}, 'Cette page ne s\'affiche pas'), h('p', {}, 'Votre travail enregistré est intact. Revenez à l\'accueil ou rechargez l\'application.'), h('a', { href: '#/' }, "Revenir à l'accueil"));
  }
  remplacer(vue, page);
  const actif = PARENTS[route] ?? route;
  document.querySelectorAll('#onglets a').forEach(a => a.dataset.onglet === actif ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const titre = vue.querySelector('h1');
  document.title = titre ? `${titre.textContent} · AtelierAgreg` : 'AtelierAgreg';
  scrollTo(0, 0);
  if (naviguer.deja && titre) { titre.tabIndex = -1; titre.focus({ preventScroll: true }); }
  naviguer.deja = true;
}
document.querySelector('.evitement').addEventListener('click', e => { e.preventDefault(); const t = vue.querySelector('h1') ?? vue; t.tabIndex = -1; t.focus(); });
const introuvable = () => h('div', {}, h('h1', {}, 'Page introuvable'), h('p', {}, "Cette adresse ne correspond à rien, ou l'élément a été supprimé."), h('a', { href: '#/' }, "Revenir à l'accueil"));

async function miseAJour() {
  if (!('serviceWorker' in navigator)) return;
  const avait = Boolean(navigator.serviceWorker.controller);
  let demandee = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (avait && demandee) location.reload(); });
  const reg = await navigator.serviceWorker.register('sw.js');
  if (!reg) return;
  const proposer = sw => avis('Une nouvelle version est prête.', { texte: 'Mettre à jour', faire: () => { demandee = true; sw.postMessage('activer'); } });
  if (reg.waiting && avait) proposer(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const sw = reg.installing;
    sw.addEventListener('statechange', () => { if (sw.state === 'installed' && navigator.serviceWorker.controller) proposer(sw); });
  });
}

remplacer(document.getElementById('onglets'), ONGLETS.map(([id, texte, traces]) => h('a', { href: `#/${id}`, 'data-onglet': id }, icone(traces), h('span', {}, texte))));

try {
  await Promise.all([chargerContenu(), ouvrir(() => avis("L'enregistrement sur cet appareil ne fonctionne pas. Votre travail sera perdu en fermant : exportez-le depuis les réglages."))]);
  addEventListener('hashchange', () => { fermerAvis(); naviguer(); });
  naviguer();
} catch (e) {
  console.error(e);
  remplacer(vue, h('h1', {}, "L'application n'a pas pu se charger"), h('p', {}, 'Vérifiez la connexion, puis réessayez. Après un premier chargement complet, elle fonctionne hors ligne.'), bouton('Réessayer', () => location.reload()));
}
document.documentElement.dataset.pret = '';
miseAJour().catch(e => console.warn('Service worker', e));
