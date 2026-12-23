import { h, bouton, champ, remplacer, lien } from '../dom.mjs';
import { contenu, trouver } from '../contenu.mjs';
import { lister, garder } from '../magasin.mjs';
import { enClair } from '../dates.mjs';
import { provenance } from '../morceaux.mjs';

const noms = p => p.auteurs.map(a => trouver(a).nom).join(' et ');

export function duels() {
  const faits = lister('duel');
  return h('div', { class: 'page' }, h('header', { class: 'titre' }, h('h1', {}, 'Duels'),
    h('p', {}, 'Face à une question, choisissez deux auteurs en tension et justifiez votre choix. Le jury refuse les noms accumulés : chacun doit servir l\'argument.')),
    contenu.questions.map(q => h('section', {}, h('h2', {}, q.titre), h('ul', { class: 'liste' }, contenu.duels.filter(d => d.questionId === q.id).map(d => { const n = faits.filter(f => f.duelId === d.id).length; return h('li', {}, h('a', { href: `#/duels/${d.id}` }, h('strong', {}, d.sujet), h('span', { class: 'discret' }, n ? `Travaillé ${n} fois` : 'Pas encore travaillé'))); })))));
}

export function duel(id) {
  const d = trouver(id);
  if (!d) return null;
  const choix = new Set(), texte = { oppose: '', depasse: '' };
  const page = h('div', { class: 'page' });
  const valider = bouton('Comparer mon choix', () => corriger(), '', { disabled: true });
  const consigne = h('p', { class: 'aide', 'aria-live': 'polite' }, 'Choisissez deux auteurs.');
  const verifier = () => {
    cases.forEach(c => { c.disabled = choix.size === 2 && !choix.has(c.value); });
    consigne.textContent = choix.size < 2 ? `Choisissez ${choix.size ? 'encore un auteur' : 'deux auteurs'}.` : texte.oppose.trim().length < 40 ? 'Justifiez votre choix en une ou deux phrases.' : '';
    valider.disabled = !(choix.size === 2 && texte.oppose.trim().length >= 40);
  };
  const cases = d.auteurs.map(a => h('input', { type: 'checkbox', value: a, onchange: e => { e.target.checked ? choix.add(a) : choix.delete(a); verifier(); } }));

  function corriger() {
    const prises = [...choix], prevue = d.paires.find(p => p.auteurs.every(a => choix.has(a)));
    garder({ id: `duel-${Date.now().toString(36)}`, type: 'duel', duelId: id, auteurs: prises, ...texte });
    const montrer = p => h('div', { class: 'proposition' }, h('h3', {}, noms(p)), h('p', { class: 'citation' }, p.tension), p.arguments.map(a => h('p', {}, a)), h('p', {}, h('strong', {}, 'Pour dépasser : '), p.depassement));
    remplacer(page, lien('Duels', '#/duels', 'retour'), h('h1', { tabindex: '-1' }, d.sujet),
      h('section', {}, h('h2', {}, `Votre choix : ${prises.map(a => trouver(a).nom).join(' et ')}`), h('p', { class: 'ecrit' }, texte.oppose), texte.depasse.trim() && h('p', { class: 'ecrit' }, texte.depasse)),
      prevue ? montrer(prevue) : h('div', { class: 'note' }, h('p', {}, h('strong', {}, "Cette paire n'est pas prévue ici. Elle peut être défendable. ")), h('ul', {}, h('li', {}, 'Les deux auteurs répondent-ils à la même question ?'), h('li', {}, 'Leur désaccord porte-t-il sur le sujet, ou seulement sur leur objet d\'étude ?'), h('li', {}, 'Quel exemple situé permettrait de les départager ?'))),
      h('details', { class: 'guide' }, h('summary', {}, prevue ? 'Autre paire défendable' : 'Paires défendables proposées'), d.paires.filter(p => p !== prevue).map(montrer), h('p', { class: 'aide' }, d.avertissement)),
      h('section', {}, h('h2', {}, 'Relire les fiches'), h('ul', { class: 'liste' }, prises.map(a => h('li', {}, h('a', { href: `#/fiche/${a}` }, h('strong', {}, trouver(a).nom), h('span', { class: 'discret' }, trouver(a).these)))))),
      provenance(d), h('div', { class: 'actions' }, h('a', { class: 'bouton', href: '#/duels' }, 'Terminer')));
    scrollTo(0, 0); page.querySelector('h1').focus({ preventScroll: true });
  }

  const passes = lister('duel').filter(f => f.duelId === id).sort((a, b) => b.maj - a.maj);
  remplacer(page, lien('Duels', '#/duels', 'retour'), h('h1', {}, d.sujet),
    h('fieldset', { class: 'attendus' }, h('legend', {}, 'Quels sont vos deux auteurs ?'), d.auteurs.map((a, i) => h('label', { class: 'coche' }, cases[i], h('span', {}, trouver(a).nom)))),
    champ({ label: 'Pourquoi ces deux-là ? Sur quoi s\'opposent-ils ?', lignes: 4, surSaisie: v => { texte.oppose = v; verifier(); } }),
    champ({ label: 'Comment dépasser leur opposition, avec quel exemple ?', lignes: 3, surSaisie: v => { texte.depasse = v; } }),
    consigne, valider,
    passes.length > 0 && h('details', { class: 'rappel' }, h('summary', {}, 'Mes réponses précédentes'), passes.map(f => h('div', { class: 'proposition' }, h('p', {}, h('strong', {}, `${enClair(f.maj)} : ${f.auteurs.map(a => trouver(a)?.nom).join(' et ')}`)), h('p', { class: 'ecrit' }, f.oppose), f.depasse && h('p', { class: 'ecrit' }, f.depasse)))));
  return page;
}
