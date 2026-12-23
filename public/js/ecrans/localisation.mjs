import { h, bouton, champ, remplacer, lien } from '../dom.mjs';
import { contenu, trouver, nommer } from '../contenu.mjs';
import { lister, garder } from '../magasin.mjs';
import { provenance, sources } from '../morceaux.mjs';
import { tirerLieux, corrigerLieux, projeter, arrondir } from '../localisation.mjs';

export const passesDe = carteId => lister('localisation').filter(p => p.carteId === carteId).sort((a, b) => a.maj - b.maj);
export const lieuxDe = carteId => contenu.lieux.filter(l => l.carte === carteId);
const PAS = 6;

function dessinerCarte(c, enfants, props = {}) {
  return h('svg', { class: 'carte', viewBox: `0 0 ${c.largeur} ${c.hauteur}`, width: c.largeur, height: c.hauteur, ...props },
    h('path', { class: 'terres', d: c.terres }), c.frontieres && h('path', { class: 'frontieres', d: c.frontieres }), c.fleuves && h('path', { class: 'fleuves', d: c.fleuves }),
    (c.paralleles ?? []).map(p => [h('line', { class: 'parallele', x1: 0, x2: c.largeur, y1: p.y, y2: p.y }), h('text', { class: 'nom-parallele', x: 8, y: p.y - 7 }, p.nom)]), enfants);
}

export function localisation(carteId) {
  const c = trouver(`c-${carteId}`);
  if (!c) return null;
  const retour = () => lien('Exercices', '#/exercices/localisations', 'retour');
  const lieux = tirerLieux(lieuxDe(carteId), passesDe(carteId)), points = {};
  const page = h('div', { class: 'page large' });
  let i = 0, agrandie = false;

  const nom = h('h1', { tabindex: '-1', 'aria-live': 'polite' }), rang = h('p', { class: 'discret' }), marques = h('g', {}), boutons = h('div', { class: 'actions' });
  const svg = dessinerCarte(c, marques, { tabindex: '0', role: 'application', 'aria-label': `Carte muette : ${c.titre}. Touchez pour placer, ou déplacez le repère avec les flèches.` });
  const cadre = h('div', { class: 'cadre-carte' }, svg);
  const loupe = bouton('Agrandir la carte', () => {
    agrandie = !agrandie; cadre.classList.toggle('agrandie', agrandie); loupe.textContent = agrandie ? 'Voir toute la carte' : 'Agrandir la carte';
    const p = points[lieux[i].id] ?? { x: c.largeur / 2, y: c.hauteur / 2 };
    cadre.scrollTo(p.x / c.largeur * cadre.scrollWidth - cadre.clientWidth / 2, p.y / c.hauteur * cadre.scrollHeight - cadre.clientHeight / 2);
  }, 'texte');

  const placer = p => {
    points[lieux[i].id] = { x: Math.min(c.largeur, Math.max(0, p.x)), y: Math.min(c.hauteur, Math.max(0, p.y)) };
    dessiner();
  };
  svg.addEventListener('click', e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); placer(p); });
  svg.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const p = points[lieux[i].id] ?? { x: c.largeur / 2, y: c.hauteur / 2 }, pas = e.shiftKey ? PAS * 6 : PAS;
    placer({ x: p.x + d[0] * pas, y: p.y + d[1] * pas });
  });

  const aller = n => { i = n; dessiner(); nom.focus({ preventScroll: true }); };
  function dessiner() {
    const l = lieux[i], place = Boolean(points[l.id]), dernier = i === lieux.length - 1;
    remplacer(nom, l.nom); rang.textContent = `Lieu ${i + 1} sur ${lieux.length}`;
    remplacer(marques, lieux.map((x, n) => points[x.id] && h('g', { class: n === i ? 'marque-carte actuelle' : 'marque-carte' }, h('circle', { cx: points[x.id].x, cy: points[x.id].y, r: n === i ? 11 : 8 }))));
    remplacer(boutons, bouton(dernier ? 'Voir la correction' : 'Lieu suivant', () => dernier ? corriger() : aller(i + 1), '', { disabled: !place }),
      !place && bouton('Je ne sais pas', () => dernier ? corriger() : aller(i + 1), 'clair'), i > 0 && bouton('Lieu précédent', () => aller(i - 1), 'texte'), loupe);
  }

  function corriger() {
    const lignes = corrigerLieux(c, lieux, points), justes = lignes.filter(l => l.juste).length;
    let trace = garder({ id: `localisation-${Date.now().toString(36)}`, type: 'localisation', carteId, vues: lieux.map(l => l.id), justes: lignes.filter(l => l.juste).map(l => l.l.id), lieuId: '', phrase: '' });
    const verdict = x => x.km === null ? 'Non placé' : x.juste ? 'Bien placé' : `À environ ${arrondir(x.km).toLocaleString('fr-FR')} km`;
    const reperes = lignes.map(({ l, juste }, n) => {
      const v = projeter(c, l), p = points[l.id], adroite = v.x < c.largeur - 60;
      return h('g', { class: juste ? 'marque-carte vraie' : 'marque-carte vraie manquee' }, p && !juste && [h('line', { x1: p.x, y1: p.y, x2: v.x, y2: v.y }), h('circle', { class: 'reponse', cx: p.x, cy: p.y, r: 6 })],
        h('circle', { cx: v.x, cy: v.y, r: 8 }), h('text', { x: v.x + (adroite ? 13 : -13), y: v.y + 11, 'text-anchor': adroite ? 'start' : 'end' }, String(n + 1)));
    });
    remplacer(page, retour(), h('h1', { tabindex: '-1' }, justes ? `${justes} lieu${justes > 1 ? 'x' : ''} bien placé${justes > 1 ? 's' : ''} sur ${lieux.length}` : 'Aucun lieu bien placé pour cette fois'),
      h('p', { class: 'discret' }, `Un lieu est compté juste à moins de ${c.juste} km. Rond plein : l'endroit exact. Rond vide : votre réponse.`),
      h('div', { class: 'cadre-carte' }, dessinerCarte(c, reperes, { role: 'img', 'aria-label': 'Carte corrigée. Le détail suit dans la liste.' })),
      h('ol', { class: 'lieux-corriges' }, lignes.map(x => h('li', {}, h('p', {}, h('strong', {}, x.l.nom), h('span', { class: 'verdict' }, `. ${verdict(x)}`)), h('p', {}, x.l.repere),
        (x.l.exemples ?? []).map(id => h('p', {}, h('a', { href: `#/fiche/${id}` }, nommer(trouver(id))))), provenance(x.l)))),
      h('section', {}, h('h2', {}, 'Une localisation sert un argument'),
        h('div', { class: 'champ' }, h('label', { for: 'lieu-choisi' }, 'Lieu choisi'), h('select', { id: 'lieu-choisi', onchange: e => { trace = garder({ ...trace, lieuId: e.target.value }); } }, h('option', { value: '' }, 'Choisir un lieu'), lieux.map(l => h('option', { value: l.id }, l.nom)))),
        champ({ label: 'Pourquoi là, et non ailleurs ?', aide: 'Une phrase à placer dans une copie : la situation du lieu, puis ce qu\'elle explique.', lignes: 3, surSaisie: v => { trace = garder({ ...trace, phrase: v }, { differe: true }); } })),
      h('details', { class: 'provenance' }, h('summary', {}, 'Source du fond de carte'), sources(c.sources)),
      h('div', { class: 'actions' }, h('a', { class: 'bouton', href: '#/exercices/localisations' }, 'Terminer')));
    scrollTo(0, 0); page.querySelector('h1').focus({ preventScroll: true });
  }

  remplacer(page, retour(), h('header', { class: 'titre' }, rang, nom), cadre, boutons, h('p', { class: 'aide' }, `${c.conseil} Touchez de nouveau pour corriger votre position.`));
  dessiner();
  return page;
}
