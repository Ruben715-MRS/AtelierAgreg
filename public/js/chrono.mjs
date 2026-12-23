// Le chronomètre retient l'heure de départ : il reste juste après une veille ou un rechargement.
import { h, bouton, remplacer } from './dom.mjs';
import { lire, garder } from './magasin.mjs';

const DUREES = [[15, '15 min'], [45, '45 min'], [60, '1 h'], [420, '7 h']];
const etat = () => ({ id: 'chrono', type: 'chrono', duree: 45, cumul: 0, debut: null, ...lire('chrono') });
const ecoule = c => c.cumul + (c.debut ? Date.now() - c.debut : 0);

export function afficher(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), hh = Math.floor(s / 3600), mm = Math.floor(s / 60) % 60, ss = s % 60;
  return `${hh ? `${hh} h ` : ''}${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function chrono() {
  const heure = h('output', { class: 'heure', 'aria-label': 'Temps restant' });
  const commandes = h('div', { class: 'chrono-commandes' });
  const el = h('section', { class: 'chrono', 'aria-label': 'Chronomètre' }, heure, commandes);
  const temps = () => {
    const c = etat(), reste = c.duree * 60000 - ecoule(c);
    heure.textContent = reste > 0 ? afficher(reste) : `Temps écoulé (+${afficher(-reste)})`;
    el.classList.toggle('fini', reste <= 0);
  };
  const dessiner = () => {
    const c = etat(), touche = c.debut || c.cumul;
    const changer = x => { garder({ ...c, ...x }); dessiner(); };
    remplacer(commandes,
      !touche && h('label', { class: 'choix-duree' }, h('span', { class: 'invisible' }, 'Durée'),
        h('select', { onchange: e => changer({ duree: Number(e.target.value) }) }, DUREES.map(([v, t]) => h('option', { value: v, selected: v === c.duree }, t)))),
      c.debut ? bouton('Pause', () => changer({ cumul: ecoule(c), debut: null }), 'clair') : bouton(touche ? 'Reprendre' : 'Démarrer', () => changer({ debut: Date.now() }), 'clair'),
      touche && bouton('Remettre à zéro', () => changer({ cumul: 0, debut: null }), 'texte'));
    temps();
  };
  dessiner();
  const tic = setInterval(() => { if (el.isConnected) temps(); else if (demarre) clearInterval(tic); }, 500);
  let demarre = false; requestAnimationFrame(() => { demarre = true; });
  return el;
}
