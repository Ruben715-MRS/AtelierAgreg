// Conseils de méthode d'un auteur, toujours distingués de ce que dit le jury.
import { h, lien } from '../dom.mjs';
import { trouver } from '../contenu.mjs';
import { sources } from '../morceaux.mjs';

const AVIS = { confirme: 'Le jury va dans ce sens', nuance: 'Le jury corrige ou précise' };
const pages = refs => `Merle, p. ${refs.map(r => r.page).join(', ')}`;

const conseil = p => h('li', {}, h('strong', {}, p.titre), h('p', {}, p.texte),
  p.exemple && h('p', { class: 'discret' }, `Exemple de l'application : ${p.exemple}`),
  h('p', { class: 'appui discret' }, pages(p.sources), !p.jury && '. Conseil de l\'auteur seul.'),
  p.jury && h('div', { class: 'note' }, h('p', {}, h('strong', {}, `${AVIS[p.jury.avis]}. `), p.jury.texte), sources(p.jury.sources)));

export function methode(id) {
  const m = trouver(id);
  if (m?.famille !== 'methode') return null;
  return h('div', { class: 'page fiche' }, lien('Composer', '#/composer', 'retour'),
    h('header', { class: 'titre' }, h('p', { class: 'discret' }, m.moment === 'oral' ? 'Méthode, pour les oraux' : 'Méthode, pour les écrits'), h('h1', {}, m.titre)),
    h('p', {}, m.intro), h('ol', { class: 'points conseils' }, m.points.map(conseil)),
    h('h2', {}, 'Source des conseils'), sources(m.sources));
}

export const rappelLibelle = () => {
  const m = trouver('m-libelle');
  return h('details', { class: 'guide' }, h('summary', {}, m.titre), h('ul', {}, m.points.map(p => h('li', {}, h('strong', {}, `${p.titre}. `), p.texte, p.jury?.avis === 'nuance' && ` ${p.jury.texte}`))),
    h('p', { class: 'aide' }, 'Conseils de T. Merle, reformulés. ', lien('Voir les pages et l\'avis du jury', `#/methode/${m.id}`)));
};
