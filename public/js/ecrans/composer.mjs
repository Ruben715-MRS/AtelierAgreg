import { h, bouton, champ, lien } from '../dom.mjs';
import { contenu, trouver } from '../contenu.mjs';
import { lister, garder, lire } from '../magasin.mjs';
import { ETAPES, avancement, etapeSuivante, estFini } from '../programme.mjs';
import { enClair } from '../dates.mjs';
import { provenance, sources } from '../morceaux.mjs';

export function creerTravail(sujet, intitule) {
  return garder({
    id: `travail-${Date.now().toString(36)}`, type: 'travail', sujetId: sujet?.id ?? null, intitule: sujet?.intitule ?? intitule, cree: Date.now(),
    termes: '', contexte: '', problematique: '', conclusion: '', croquis: [], evaluation: {},
    parties: [1, 2, 3].map(() => ({ titre: '', transition: '', sousParties: [1, 2].map(() => ({ titre: '', exemples: [] })) })),
  });
}
const ouvrirTravail = w => { location.hash = `#/travail/${w.id}/${etapeSuivante(w)}`; };
const resume = w => { const a = avancement(w); return estFini(w) ? 'Plan évalué' : `${ETAPES.filter(e => a[e.id]).length} étape(s) sur ${ETAPES.length}`; };
const origine = s => s.nature === 'tombe' ? `Tombé en ${s.session}` : 'Sujet proposé';

export function composer() {
  const travaux = lister('travail').sort((a, b) => b.maj - a.maj);
  const compos = contenu.sujets.filter(s => s.epreuve === 'composition'), tombes = contenu.sujets.filter(s => s.nature === 'tombe');
  let libre = '';
  const go = bouton('Travailler ce sujet', () => ouvrirTravail(creerTravail(null, libre.trim())), 'clair', { disabled: true });
  return h('div', { class: 'page' },
    h('header', { class: 'titre' }, h('h1', {}, 'Composer'), h('p', {}, "Du sujet au plan détaillé, puis à la correction. Écrivez d'abord, comparez ensuite.")),
    travaux.length > 0 && h('section', {}, h('h2', {}, 'Mes compositions'), h('ul', { class: 'liste' }, travaux.map(w =>
      h('li', {}, h('a', { href: `#/travail/${w.id}/${etapeSuivante(w)}` }, h('strong', {}, w.intitule), h('span', { class: 'discret' }, `${resume(w)}, modifié le ${enClair(w.maj)}`)))))),
    h('section', {}, h('h2', {}, 'Sujets de composition'),
      h('p', { class: 'aide' }, "Aucun sujet de composition sur la santé n'a été trouvé dans les sessions consultées. Ceux-ci sont proposés par l'application, à partir du programme."),
      h('ul', { class: 'liste' }, compos.map(s => h('li', {}, h('a', { href: `#/sujet/${s.id}` }, h('strong', {}, s.intitule), h('span', { class: 'discret' }, `${origine(s)}${s.guide ? ', avec un exemple de traitement' : ''}`)))))),
    h('section', {}, h('h2', {}, 'Sujet réellement tombé'), h('ul', { class: 'liste' }, tombes.map(s =>
      h('li', {}, h('a', { href: `#/dossier/${s.id}` }, h('strong', {}, s.intitule), h('span', { class: 'discret' }, `Épreuve sur dossier ${s.session}, avec les attendus du jury`)))))),
    h('section', {}, h('h2', {}, 'Mon propre sujet'),
      champ({ label: 'Intitulé', unLigne: true, surSaisie: v => { libre = v; go.disabled = !v.trim(); } }), go));
}

export function presenterSujet(id) {
  const s = trouver(id);
  if (!s) return null;
  const travaux = lister('travail').filter(w => w.sujetId === id).sort((a, b) => b.maj - a.maj);
  return h('div', { class: 'page' }, lien('Composer', '#/composer', 'retour'),
    h('header', { class: 'titre' }, h('p', { class: 'discret' }, `${origine(s)}, Géographies de la santé`), h('h1', { class: 'sujet' }, s.intitule)),
    h('div', { class: 'actions' }, bouton(travaux.length ? 'Recommencer à zéro' : 'Commencer', () => ouvrirTravail(creerTravail(s)), travaux.length ? 'clair' : '')),
    travaux.length > 0 && h('ul', { class: 'liste' }, travaux.map(w => h('li', {}, h('a', { href: `#/travail/${w.id}/${etapeSuivante(w)}` }, h('strong', {}, `Reprendre la version du ${enClair(w.cree)}`), h('span', { class: 'discret' }, resume(w)))))),
    h('section', {}, h('h2', {}, 'Pourquoi ce sujet'), h('p', {}, s.pourquoi), provenance(s)));
}

export function dossier(id) {
  const s = trouver(id);
  if (!s?.questions) return null;
  const cle = `dossier-${id}`;
  let w = { id: cle, type: 'dossier', reponses: {}, coches: {}, ...lire(cle) };
  const maj = x => { w = garder({ ...w, ...x }, { differe: true }); };
  return h('div', { class: 'page' }, lien('Composer', '#/composer', 'retour'),
    h('header', { class: 'titre' }, h('p', { class: 'discret' }, `Épreuve sur dossier, option A, session ${s.session}`), h('h1', { class: 'sujet' }, s.intitule),
      h('p', {}, s.pourquoi), h('p', {}, h('a', { href: s.lien, target: '_blank', rel: 'noopener noreferrer' }, 'Ouvrir les quatorze documents (PDF officiel, connexion nécessaire)'))),
    h('p', { class: 'note' }, `À éviter : ${s.piege[0].toLowerCase()}${s.piege.slice(1)}`),
    s.questions.map((q, i) => {
      const attendus = h('div', {});
      const montrer = () => {
        const fait = new Set(w.coches[i] ?? []);
        attendus.replaceChildren(h('fieldset', { class: 'attendus' }, h('legend', {}, 'Ce que le jury attendait : cochez ce que vous aviez'),
          q.attendus.map((a, n) => h('label', { class: 'coche' }, h('input', { type: 'checkbox', checked: fait.has(n), onchange: e => { e.target.checked ? fait.add(n) : fait.delete(n); maj({ coches: { ...w.coches, [i]: [...fait] } }); } }), h('span', {}, a))),
          sources([{ id: 'r24', page: q.page }])));
        voir.remove();
      };
      const pret = v => v.trim().length >= 40;
      const voir = bouton('Voir les attendus du jury', () => { maj({ coches: { ...w.coches, [i]: w.coches[i] ?? [] } }); montrer(); }, 'clair', { disabled: !pret(w.reponses[i] ?? '') });
      const bloc = h('section', { class: 'question-dossier' }, h('h2', {}, `Question ${i + 1}`), h('p', {}, q.intitule),
        champ({ label: 'Votre réponse, en plan ou rédigée', aide: 'Quelques lignes suffisent pour ouvrir la comparaison.', lignes: 5, valeur: w.reponses[i], surSaisie: v => { voir.disabled = !pret(v); maj({ reponses: { ...w.reponses, [i]: v } }); } }), voir, attendus);
      if (w.coches[i]) montrer();
      return bloc;
    }));
}
