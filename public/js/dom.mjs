// h('p', { class: 'x', onclick }, 'texte', enfant) : jamais de HTML injecté.
const SVG = new Set(['svg', 'path', 'circle', 'rect', 'line', 'g', 'text']);

// Espaces insécables et apostrophes françaises, posées à l'affichage seulement.
export const typo = t => t.replace(/ ([:;?!»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\p{L})'(?=[\p{L}«])/gu, '$1’').replace(/-t-(?=\p{L})/gu, '\u2011t\u2011').replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0');

export function h(balise, props, ...enfants) {
  const el = SVG.has(balise) ? document.createElementNS('http://www.w3.org/2000/svg', balise) : document.createElement(balise);
  for (const [cle, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (cle.startsWith('on')) el.addEventListener(cle.slice(2), v);
    else if (['value', 'checked', 'disabled', 'open', 'textContent'].includes(cle)) el[cle] = v;
    else el.setAttribute(cle, v === true ? '' : v);
  }
  el.append(...enfants.flat(Infinity).filter(e => e !== null && e !== undefined && e !== false && e !== '')
    .map(e => typeof e === 'string' && balise !== 'option' ? typo(e) : e));
  return el;
}

export const remplacer = (el, ...enfants) => { el.replaceChildren(...enfants.flat(Infinity).filter(Boolean)); return el; };

let suivant = 0;
export function champ({ label, aide, valeur = '', lignes = 3, surSaisie, unLigne, id = `champ-${++suivant}`, ...autres }) {
  const idAide = aide && `${id}-aide`;
  const ajuster = el => { if (unLigne) return; el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; };
  const zone = h(unLigne ? 'input' : 'textarea', {
    id, value: valeur, rows: unLigne ? null : lignes, type: unLigne ? 'text' : null, 'aria-describedby': idAide,
    autocomplete: 'off', ...autres,
    oninput: e => { ajuster(e.target); surSaisie?.(e.target.value); },
  });
  if (!unLigne) requestAnimationFrame(() => zone.isConnected && ajuster(zone));
  return h('div', { class: 'champ' }, h('label', { for: id }, label), aide && h('p', { class: 'aide', id: idAide }, aide), zone);
}

export const bouton = (texte, onclick, classe = '', autres = {}) => h('button', { type: 'button', class: `bouton ${classe}`, onclick, ...autres }, texte);
export const lien = (texte, href, classe = '') => h('a', { href, class: classe }, texte);

export function segments({ legende, options, valeur, surChoix, cache = true }) {
  const nom = `seg-${++suivant}`;
  return h('fieldset', { class: 'segments' }, h('legend', { class: cache ? 'invisible' : '' }, legende),
    h('div', { class: options.length > 4 ? 'nombreux' : options.length === 4 && options.reduce((n, [, t]) => n + t.length, 0) > 32 ? 'nombreux quatre' : null }, options.map(([v, texte]) => h('label', {},
      h('input', { type: 'radio', name: nom, value: v, checked: v === valeur, onchange: () => surChoix(v) }), h('span', {}, texte)))));
}

let zoneAvis, minuterie;
export function avis(texte, action) {
  zoneAvis ??= document.getElementById('avis');
  clearTimeout(minuterie);
  remplacer(zoneAvis, h('p', {}, texte), action && bouton(action.texte, action.faire, 'clair'));
  zoneAvis.hidden = false;
  zoneAvis.classList.toggle('passager', !action);
  if (!action) minuterie = setTimeout(() => { zoneAvis.hidden = true; }, 5000);
}

export const fermerAvis = () => { if (zoneAvis?.classList.contains('passager')) zoneAvis.hidden = true; };

// Demande confirmation dans la page, avec un bouton qui nomme l'acte.
export function confirmer({ titre, texte, action }) {
  return new Promise(ok => {
    const d = h('dialog', { class: 'petit', onclose: () => { d.remove(); ok(d.returnValue === 'oui'); } },
      h('h2', {}, titre), h('p', {}, texte),
      h('div', { class: 'actions' }, bouton(action, () => d.close('oui'), 'danger'), bouton('Annuler', () => d.close('non'), 'clair')));
    document.body.append(d); d.showModal();
  });
}
