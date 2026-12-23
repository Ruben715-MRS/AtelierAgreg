// L'outil croquis, partagé par la composition et le dossier : la logique ici, le dessin sur papier.
import { h, bouton, champ, remplacer } from '../dom.mjs';
import { FIGURES, CONTROLES, deLaPartie, remarques } from '../croquis.mjs';

const TRACES = {
  surface: m => h('rect', { x: 3, y: 5, width: 26, height: 14, class: m ? 'plein' : 'hachure' }),
  ligne: m => h('line', { x1: 3, y1: 12, x2: 29, y2: 12, 'stroke-width': m ? 4 : 1.5 }),
  fleche: m => [h('line', { x1: 3, y1: 12, x2: 24, y2: 12, 'stroke-width': m ? 4 : 1.5 }), h('path', { d: 'M20 5l9 7-9 7z', class: 'plein' })],
  point: m => h('circle', { cx: 16, cy: 12, r: m ? 8 : 4, class: 'plein' }),
  texte: m => h('path', { d: 'M9 19L16 4l7 15M11.5 14h9', 'stroke-width': m ? 3.2 : 1.5 }),
};
const symbole = e => h('svg', { viewBox: '0 0 32 24', class: 'figure', 'aria-hidden': 'true' }, e.figure ? TRACES[e.figure](e.majeur) : h('rect', { x: 3, y: 5, width: 26, height: 14, class: 'attente' }));

export function outilCroquis({ valeur, changer, numero, retirer, aidePlace }) {
  const infos = h('div', { class: 'infos' }), parties = h('div', { class: 'parties-legende' }), apercu = h('div', { class: 'apercu', 'aria-live': 'polite' });
  const modifier = fn => changer(c => { c.elements ??= []; c.parties ??= ['', '']; c.controles ??= []; fn(c); });
  const structure = fn => { modifier(fn); dessiner(); };
  const c0 = valeur();

  function dessinerApercu() {
    const c = valeur(), pleines = (c.parties ?? []).map((p, i) => ({ p, l: deLaPartie(c, i) })).filter(x => x.l.length || x.p.trim()), r = remarques(c);
    remplacer(apercu, pleines.length > 0 && h('div', { class: 'legende' }, h('p', { class: 'legende-titre' }, c.titre.trim() || 'Titre à écrire'),
      pleines.map(({ p, l }, i) => h('div', {}, h('p', {}, h('strong', {}, `${i + 1}. ${p.trim() || 'Partie sans titre'}`)), h('ul', {}, l.map(e => h('li', {}, symbole(e), h('span', {}, e.texte))))))),
      r.length > 0 && h('div', { class: 'note' }, h('p', {}, h('strong', {}, 'À revoir')), h('ul', {}, r.map(t => h('li', {}, t)))));
  }

  function dessiner() {
    const c = valeur(), els = c.elements ?? [], ps = c.parties ?? ['', ''];
    remplacer(infos, els.map((e, i) => h('div', { class: 'info' },
      h('div', { class: 'info-tete' }, h('input', { type: 'text', value: e.texte, 'aria-label': `Information ${i + 1}`, placeholder: 'Ex. : base militaire étrangère', autocomplete: 'off', oninput: ev => { modifier(x => { x.elements[i].texte = ev.target.value; }); dessinerApercu(); } }),
        bouton('Retirer', () => structure(x => x.elements.splice(i, 1)), 'texte', { 'aria-label': `Retirer l'information ${i + 1}` })),
      h('div', { class: 'info-choix' },
        h('select', { 'aria-label': `Figuré de l'information ${i + 1}`, onchange: ev => { modifier(x => { x.elements[i].figure = ev.target.value; }); dessinerApercu(); } },
          [['', 'Figuré…'], ...Object.entries(FIGURES).map(([v, [t]]) => [v, t])].map(([v, t]) => h('option', { value: v, selected: v === (e.figure ?? '') }, t))),
        h('select', { 'aria-label': `Partie de l'information ${i + 1}`, onchange: ev => { modifier(x => { x.elements[i].partie = ev.target.value === '' ? null : Number(ev.target.value); }); dessinerApercu(); } },
          [['', 'Partie…'], ...ps.map((_, k) => [String(k), `Partie ${k + 1}`])].map(([v, t]) => h('option', { value: v, selected: v === String(e.partie ?? '') }, t))),
        h('label', { class: 'coche' }, h('input', { type: 'checkbox', checked: Boolean(e.majeur), onchange: ev => { modifier(x => { x.elements[i].majeur = ev.target.checked; }); dessinerApercu(); } }), h('span', {}, 'Essentiel'))))),
      bouton('Ajouter une information', () => { structure(x => x.elements.push({ texte: '', figure: '', partie: null, majeur: false })); infos.querySelectorAll('.info input[type=text]')[els.length]?.focus(); }, 'clair'));
    remplacer(parties, ps.map((p, i) => h('div', { class: 'partie-legende' },
      champ({ label: `Partie ${i + 1} de la légende`, unLigne: true, valeur: p, surSaisie: v => { modifier(x => { x.parties[i] = v; }); dessinerApercu(); } }),
      ps.length > 2 && bouton('Retirer cette partie', () => structure(x => { x.parties.splice(i, 1); for (const e of x.elements) if (e.partie === i) e.partie = null; else if (e.partie > i) e.partie--; }), 'texte', { 'aria-label': `Retirer la partie ${i + 1} de la légende` }))),
      ps.length < 4 && bouton('Ajouter une partie', () => structure(x => x.parties.push('')), 'texte'));
    dessinerApercu();
  }
  dessiner();

  return h('section', { class: 'partie outil-croquis' },
    h('div', { class: 'partie-tete' }, h('h2', {}, numero ? `Croquis ${numero}` : 'Votre production'), retirer && bouton('Retirer', retirer, 'texte', { 'aria-label': `Retirer le croquis ${numero}` })),
    champ({ label: 'Titre, qui énonce une idée', lignes: 1, valeur: c0.titre, surSaisie: v => { modifier(c => { c.titre = v; }); dessinerApercu(); } }),
    champ({ label: 'Forme, espace et échelle', aide: "Croquis d'un lieu, schéma sans fond de carte, organigramme, coupe : quelle forme sert votre idée ?", unLigne: true, valeur: c0.echelle, surSaisie: v => modifier(c => { c.echelle = v; }) }),
    c0.legende && champ({ label: 'Légende déjà notée', lignes: 4, valeur: c0.legende, surSaisie: v => { modifier(c => { c.legende = v; }); dessinerApercu(); } }),
    h('h3', {}, '1. Choisir et hiérarchiser les informations'),
    h('p', { class: 'aide' }, 'Huit à douze suffisent. Marquez comme essentiel ce que le lecteur doit voir en premier.'), infos,
    h('details', { class: 'rappel' }, h('summary', {}, 'Quel figuré choisir ?'), h('ul', {}, Object.values(FIGURES).map(([t, d]) => h('li', {}, h('strong', {}, t), ` : ${d}`)))),
    h('h3', {}, '2. Organiser la légende'),
    h('p', { class: 'aide' }, 'Donnez à chaque partie une idée pour titre. Ensemble, elles répondent au sujet.'), parties, apercu,
    h('h3', {}, '3. Dessiner sur papier, puis contrôler'),
    h('fieldset', {}, h('legend', { class: 'invisible' }, 'Contrôle du dessin'), CONTROLES.map(([id, t]) => h('label', { class: 'coche' },
      h('input', { type: 'checkbox', checked: (c0.controles ?? []).includes(id), onchange: e => modifier(c => { c.controles = e.target.checked ? [...c.controles, id] : c.controles.filter(x => x !== id); }) }), h('span', {}, t)))),
    champ({ label: 'Où le citer dans la copie, et pour prouver quoi ?', aide: aidePlace, lignes: 2, valeur: c0.place, surSaisie: v => modifier(c => { c.place = v; }) }));
}
