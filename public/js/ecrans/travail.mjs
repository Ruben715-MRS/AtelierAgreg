import { h, bouton, champ, remplacer, lien, confirmer } from '../dom.mjs';
import { contenu, trouver, source, nommer, question, ECHELLES } from '../contenu.mjs';
import { lire, supprimer, garder, vider } from '../magasin.mjs';
import { etapesDe, avancement } from '../programme.mjs';
import { texteCorrection } from '../correction.mjs';
import { nouveauCroquis } from '../croquis.mjs';
import { chrono } from '../chrono.mjs';
import { statut, barreEchelles, sources, textes } from '../morceaux.mjs';
import { long, criteres, rappel as rappeler, comparer as comparaison, navEtapes, evaluer, copierTexte } from './etapes.mjs';
import { outilCroquis } from './croquis.mjs';
import { rappelLibelle } from './methode.mjs';
import { saisirPeriode, corrigePeriodisation } from './exercices.mjs';

const ROMAINS = ['I', 'II', 'III', 'IV'], LETTRES = 'ABCDE';
const estHistoire = w => w.matiere === 'histoire';
const epreuve = w => estHistoire(w) ? 'histoire' : 'composition';
const rappel = (ctx, etapes) => rappeler(epreuve(ctx.w), etapes);
// Un exemple d'histoire se reconnaît à son titre et à sa date ; un exemple de géographie, à son lieu.
const etiquette = x => x.periode ? `${x.titre} (${x.periode})` : x.lieu ?? nommer(x);
const comparer = (ctx, titre, pret, corps) => ctx.guide ? comparaison(titre, ctx.guide.avertissement, pret, corps) : null;
export const questionDe = w => question(w.questionId ?? trouver(w.sujetId)?.questionId);

export function travail(id, etape = 'analyse') {
  let w = lire(id);
  const ETAPES = w ? etapesDe(w) : [];
  if (!w || !ETAPES.some(e => e.id === etape)) return null;
  const sujet = w.sujetId ? trouver(w.sujetId) : null, guide = sujet?.guide;
  const maj = (x, differe = true) => { w = garder({ ...w, ...x }, { differe }); };
  const rang = ETAPES.findIndex(e => e.id === etape), suivante = ETAPES[rang + 1];
  const faites = avancement(w);
  const ctx = { get w() { return w; }, maj, sujet, guide };
  return h('div', { class: 'page large' },
    lien('Composer', '#/composer', 'retour'),
    h('header', { class: 'titre' }, h('p', { class: 'discret' }, [sujet ? (sujet.nature === 'tombe' ? `Tombé en ${sujet.session}` : 'Sujet proposé') : 'Votre sujet', questionDe(w)?.titre].filter(Boolean).join(', ')), h('h1', { class: 'sujet' }, w.intitule)),
    chrono(),
    navEtapes(ETAPES, etape, faites, e => `#/travail/${id}/${e}`),
    ({ analyse, periode, problematique, plan, croquis, evaluation, correction })[etape](ctx),
    h('div', { class: 'actions pied' },
      suivante && h('a', { class: 'bouton', href: `#/travail/${id}/${suivante.id}` }, `Continuer : ${suivante.titre.toLowerCase()}`),
      bouton('Supprimer cette composition', async () => {
        if (!await confirmer({ titre: 'Supprimer cette composition ?', texte: `Votre travail sur « ${w.intitule} » sera effacé de cet appareil.`, action: 'Supprimer' })) return;
        await vider(); supprimer(w); location.hash = '#/composer';
      }, 'texte')));
}

function analyse(ctx) {
  const { w, sujet, guide, maj } = ctx;
  const cmp = comparer(ctx, 'Comparer avec un contexte possible', () => long(ctx.w.termes), guide && h('ul', {}, guide.contexte.map(c => h('li', {}, c))));
  return h('section', {},
    champ({ label: 'Analyse des termes', aide: "Définissez, puis confrontez les mots entre eux. Qu'est-ce que l'ordre, le pluriel ou le « et » changent ?", lignes: 7, valeur: w.termes, surSaisie: v => { maj({ termes: v }); cmp?.actualiser(); } }),
    rappelLibelle(),
    sujet?.termes.length > 0 && h('details', { class: 'guide' }, h('summary', {}, 'Un coup de pouce : les questions à se poser'), h('ul', {}, sujet.termes.map(t => h('li', {}, t))), h('p', {}, h('strong', {}, 'Piège : '), sujet.piege), h('p', { class: 'aide' }, "Questions proposées par l'application, à partir du programme.")),
    champ({ label: 'Contexte et accroche', aide: estHistoire(w) ? 'Une accroche datée et située, tirée d\'une source si possible, à réemployer ensuite.' : 'Dans quel temps, quel espace, quel débat de la discipline, quelle actualité ? Une accroche courte, à réemployer ensuite.', lignes: 4, valeur: w.contexte, surSaisie: v => maj({ contexte: v }) }),
    cmp, rappel(ctx, ['analyse']));
}

function periode(ctx) {
  const p = ctx.guide && trouver(ctx.guide.periodisation);
  const cmp = p && comparaison('Comparer avec des césures défendables', p.avertissement, () => avancement(ctx.w).periode, corrigePeriodisation(p));
  return h('section', {},
    h('p', {}, 'Discutez les bornes du sujet, puis choisissez une ou deux césures. Chacune doit changer la réponse à votre question.'),
    saisirPeriode(() => ctx.w.periode, x => { ctx.maj({ periode: x }); cmp?.actualiser(); }),
    cmp, rappel(ctx, ['periode']));
}

function debat(ctx) {
  const cmp = ctx.guide && comparaison('Comparer avec des auteurs utiles ici', null, () => long(ctx.w.debat), ctx.guide.auteurs.map(a => { const x = trouver(a); return h('div', { class: 'proposition' }, h('p', {}, h('a', { href: `#/fiche/${a}` }, x.nom)), h('p', {}, x.these), h('p', { class: 'discret' }, x.limite)); }));
  return [champ({ label: 'Le débat d\'historiens', aide: 'Un travail, sa thèse, et l\'endroit du devoir où il fait avancer l\'argument. Un nom sans usage vous dessert.', lignes: 4, valeur: ctx.w.debat, surSaisie: v => { ctx.maj({ debat: v }); cmp?.actualiser(); } }), cmp];
}
const rappelCesures = w => {
  const c = (w.periode?.cesures ?? []).filter(x => x.date.trim());
  return c.length ? h('p', { class: 'discret' }, `Vos césures : ${c.map(x => x.date.trim()).join(', ')}`) : null;
};

function problematique(ctx) {
  const { w, guide, maj } = ctx;
  const cmp = comparer(ctx, 'Comparer avec deux problématiques possibles', () => long(ctx.w.problematique), guide?.problematiques.map(p => h('div', { class: 'proposition' }, h('p', { class: 'citation' }, p.texte), h('p', {}, h('strong', {}, 'Force : '), p.force), h('p', {}, h('strong', {}, 'Risque : '), p.risque))));
  return h('section', {},
    w.termes.trim() && h('details', { class: 'rappel' }, h('summary', {}, 'Relire mon analyse des termes'), h('p', { class: 'ecrit' }, w.termes)),
    champ({ label: 'Problématique', aide: 'Une seule, sous forme de question ou d\'affirmation. Elle doit naître de votre analyse et commander le plan.', lignes: 4, valeur: w.problematique, surSaisie: v => { maj({ problematique: v }); cmp?.actualiser(); } }),
    cmp, estHistoire(w) && debat(ctx), rappel(ctx, estHistoire(w) ? ['problematique', 'historiographie'] : ['problematique']));
}

function plan(ctx) {
  const zone = h('div', { class: 'plan' }), bilan = h('div', { class: 'bilan-exemples' });
  const pret = () => avancement(ctx.w).plan;
  const cmp = comparer(ctx, 'Comparer avec un plan possible', pret, ctx.guide?.plans.map(p => h('div', {}, h('p', { class: 'citation' }, p.titre), h('ol', { class: 'plan-guide' }, p.parties.map(pa => h('li', {}, h('strong', {}, pa.titre), h('p', { class: 'discret' }, pa.idee),
    h('ol', {}, pa.sousParties.map(s => h('li', {}, s.titre, h('ul', {}, s.exemples.map(e => { const x = trouver(e); return h('li', {}, h('a', { href: `#/fiche/${e}` }, etiquette(x))); }))))), pa.transition && h('p', {}, h('em', {}, pa.transition))))))));
  const changer = (fn, redessiner = true) => {
    const parties = structuredClone(ctx.w.parties); fn(parties); ctx.maj({ parties }, !redessiner);
    if (redessiner) dessiner(); cmp?.actualiser();
  };
  const refs = () => ctx.w.parties.flatMap(p => p.sousParties.flatMap(s => s.exemples)).map(e => e.ref && trouver(e.ref)).filter(x => x?.famille === 'exemples');

  function dessiner() {
    const { parties } = ctx.w, choisis = refs(), histoire = estHistoire(ctx.w), ailleurs = choisis.filter(x => x.horsFrance).length;
    remplacer(bilan, h('p', {}, h('strong', {}, 'Échelles couvertes')), barreEchelles(new Set(choisis.flatMap(x => x.echelles))),
      h('p', { class: 'discret' }, choisis.length ? `${choisis.length} exemple${choisis.length > 1 ? 's' : ''} de la bibliothèque${histoire ? '' : `, dont ${ailleurs} hors de France`}` : 'Aucun exemple placé pour le moment.'));
    remplacer(zone, parties.map((p, i) => h('section', { class: 'partie' },
      h('div', { class: 'partie-tete' }, h('h2', {}, `Partie ${ROMAINS[i]}`),
        parties.length > 2 && bouton('Retirer', async () => {
          const plein = p.titre.trim() || p.sousParties.some(s => s.titre.trim() || s.exemples.length);
          if (!plein || await confirmer({ titre: `Retirer la partie ${ROMAINS[i]} ?`, texte: 'Son titre, ses sous-parties et ses exemples seront effacés.', action: 'Retirer la partie' })) changer(ps => ps.splice(i, 1));
        }, 'texte', { 'aria-label': `Retirer la partie ${ROMAINS[i]}` })),
      histoire && champ({ label: 'Dates de la partie', unLigne: true, valeur: p.dates ?? '', surSaisie: v => changer(ps => { ps[i].dates = v; }, false) }),
      champ({ label: 'Titre, sous forme d\'idée', lignes: 1, valeur: p.titre, surSaisie: v => changer(ps => { ps[i].titre = v; }, false) }),
      p.sousParties.map((s, j) => h('div', { class: 'sous-partie' },
        champ({ label: `Sous-partie ${LETTRES[j]}`, lignes: 1, valeur: s.titre, surSaisie: v => changer(ps => { ps[i].sousParties[j].titre = v; }, false) }),
        s.exemples.length > 0 && h('ul', { class: 'exemples-places' }, s.exemples.map((e, k) => {
          const x = e.ref && trouver(e.ref);
          const nom = x ? etiquette(x) : e.libre;
          return h('li', {}, h('span', {}, nom, x?.statut === 'a-verifier' && [' ', statut(x.statut)]), bouton('Retirer', () => changer(ps => ps[i].sousParties[j].exemples.splice(k, 1)), 'texte', { 'aria-label': `Retirer ${nom}` }));
        })),
        h('div', { class: 'actions serrees' }, bouton('Ajouter un exemple', () => bibliotheque(e => changer(ps => ps[i].sousParties[j].exemples.push(e)), new Set(ctx.w.parties.flatMap(q => q.sousParties.flatMap(t => t.exemples.map(e => e.ref)))), questionDe(ctx.w)?.id), 'clair', { 'aria-label': `Ajouter un exemple en ${ROMAINS[i]} ${LETTRES[j]}` }),
          p.sousParties.length > 2 && bouton('Retirer la sous-partie', () => changer(ps => ps[i].sousParties.splice(j, 1)), 'texte')))),
      p.sousParties.length < 4 && bouton('Ajouter une sous-partie', () => changer(ps => ps[i].sousParties.push({ titre: '', exemples: [] })), 'texte'),
      i < parties.length - 1 && champ({ label: `Transition vers la partie ${ROMAINS[i + 1]}`, lignes: 2, valeur: p.transition, surSaisie: v => changer(ps => { ps[i].transition = v; }, false) }))));
    if (parties.length < 4) zone.append(bouton('Ajouter une partie', () => changer(ps => ps.push({ titre: '', transition: '', sousParties: [{ titre: '', exemples: [] }, { titre: '', exemples: [] }] })), 'clair'));
  }
  dessiner();
  return h('section', {},
    ctx.w.problematique.trim() && h('p', { class: 'citation' }, ctx.w.problematique),
    rappelCesures(ctx.w), bilan, zone,
    champ({ label: 'Réponse à la problématique', aide: 'Une ou deux phrases, pour la conclusion. Si vous ne pouvez pas y répondre, le plan ne démontre pas encore.', lignes: 3, valeur: ctx.w.conclusion, surSaisie: v => ctx.maj({ conclusion: v }) }),
    cmp, rappel(ctx, estHistoire(ctx.w) ? ['plan', 'exemples', 'redaction', 'conclusion'] : ['plan', 'exemples', 'conclusion']));
}

function bibliotheque(choisir, dejaLa, questionId) {
  let filtre = 'tous', quelle = questionId ?? 'toutes', cherche = '', libre = '';
  const liste = h('ul', { class: 'liste choix' });
  const tous = [...contenu.exemples, ...contenu.auteurs].map(x => trouver(x.id));
  const plat = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const passe = x => (quelle === 'toutes' || x.questionId === quelle) && (filtre === 'tous' || (filtre === 'hors' ? x.horsFrance : filtre === 'auteurs' ? x.famille === 'auteurs' : x.echelles?.includes(filtre)))
    && (!cherche || plat([x.titre, x.lieu, x.nom, x.faits, x.these, ...(x.themes ?? [])].join(' ')).includes(plat(cherche)));
  const prendre = e => { choisir(e); d.close(); };
  const dessiner = () => {
    const l = tous.filter(passe).sort((a, b) => (a.statut === 'a-verifier') - (b.statut === 'a-verifier'));
    remplacer(liste, l.length ? l.map(x => h('li', {}, h('details', {}, h('summary', {}, h('strong', {}, etiquette(x)), h('span', { class: 'discret' }, x.famille === 'auteurs' ? 'Auteur' : x.periode ? x.lieu : x.titre), h('span', { class: 'marques' }, statut(x.statut), dejaLa.has(x.id) && h('span', { class: 'discret' }, 'Déjà placé'))),
      textes(x).slice(0, 4)), bouton('Placer', () => prendre({ ref: x.id }), 'clair', { 'aria-label': `Placer ${etiquette(x)}` }))) : h('li', { class: 'vide' }, 'Rien ne correspond. Élargissez le filtre ou ajoutez votre propre exemple ci-dessous.'));
  };
  const ok = bouton('Placer mon exemple', () => prendre({ libre: libre.trim() }), 'clair', { disabled: true });
  const d = h('dialog', { class: 'bibliotheque', 'aria-label': 'Choisir un exemple', onclose: () => d.remove() },
    h('div', { class: 'dialogue-tete' }, h('h2', {}, 'Choisir un exemple'), bouton('Fermer', () => d.close(), 'texte')),
    h('div', { class: 'filtres' },
      h('input', { type: 'search', placeholder: 'Lieu, thème, auteur', 'aria-label': 'Rechercher', oninput: e => { cherche = e.target.value; dessiner(); } }),
      h('select', { 'aria-label': 'Filtrer', onchange: e => { filtre = e.target.value; dessiner(); } }, [['tous', 'Tout'], ...Object.entries(ECHELLES).map(([v, t]) => [v, `Échelle : ${t.toLowerCase()}`]), ['hors', 'Hors de France'], ['auteurs', 'Auteurs']].map(([v, t]) => h('option', { value: v }, t))),
      h('select', { 'aria-label': 'Question au programme', onchange: e => { quelle = e.target.value; dessiner(); } }, [...contenu.questions.map(q => [q.id, q.court]), ['toutes', 'Toutes les questions']].map(([v, t]) => h('option', { value: v, selected: v === quelle }, t)))),
    liste,
    h('div', { class: 'libre' }, champ({ label: 'Mon propre exemple', unLigne: true, surSaisie: v => { libre = v; ok.disabled = !v.trim(); } }), ok));
  dessiner(); document.body.append(d); d.showModal();
}

function croquis(ctx) {
  const zone = h('div', { class: 'plan' });
  const liste = fn => { const c = structuredClone(ctx.w.croquis); fn(c); ctx.maj({ croquis: c }); cmp?.actualiser(); };
  const cmp = comparer(ctx, 'Comparer avec un croquis possible', () => avancement(ctx.w).croquis, ctx.guide?.croquis.map(c => h('div', { class: 'proposition' }, h('p', { class: 'citation' }, c.titre), h('p', { class: 'discret' }, c.echelle), c.legende.map(l => [h('p', {}, h('strong', {}, l.partie)), h('ul', {}, l.items.map(i => h('li', {}, i)))]), h('p', {}, h('strong', {}, 'Conseil : '), c.conseil))));
  const dessiner = () => remplacer(zone, ctx.w.croquis.map((c, i) => outilCroquis({
    numero: i + 1, valeur: () => ctx.w.croquis[i], changer: fn => liste(cs => fn(cs[i])),
    retirer: async () => {
      if ((c.titre.trim() || c.elements?.length || c.legende) && !await confirmer({ titre: `Retirer le croquis ${i + 1} ?`, texte: 'Son titre, ses informations et sa légende seront effacés.', action: 'Retirer le croquis' })) return;
      liste(cs => cs.splice(i, 1)); dessiner();
    },
  })), bouton(ctx.w.croquis.length ? 'Prévoir un autre croquis' : 'Prévoir un croquis', () => { liste(cs => cs.push(nouveauCroquis())); dessiner(); }, 'clair'));
  dessiner();
  return h('section', {}, h('p', {}, 'Préparez ici la logique du croquis, puis dessinez-le sur papier. Aux territoires 2024, aucune copie sans croquis n\'a dépassé 8 sur 20.'), sources([{ id: 'r24', page: 28 }]), zone, cmp, rappel(ctx, ['croquis']));
}

const evaluation = ctx => evaluer({ epreuve: epreuve(ctx.w), objet: 'plan', valeurs: () => ctx.w.evaluation, noter: (id, v) => ctx.maj({ evaluation: { ...ctx.w.evaluation, [id]: v } }) });

const correction = ctx => copierTexte({
  texte: texteCorrection({ travail: ctx.w, sujet: ctx.sujet, question: questionDe(ctx.w), criteres: criteres(epreuve(ctx.w)), trouver, source, nommer, echelles: ECHELLES }),
  retour: ctx.w.retour, surCopie: () => ctx.maj({ copieLe: Date.now() }, false), surRetour: v => ctx.maj({ retour: v }),
});
