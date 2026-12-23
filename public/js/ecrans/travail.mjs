import { h, bouton, champ, remplacer, lien, avis, confirmer } from '../dom.mjs';
import { contenu, trouver, source, nommer, ECHELLES } from '../contenu.mjs';
import { lire, garder, supprimer, vider } from '../magasin.mjs';
import { ETAPES, avancement } from '../programme.mjs';
import { texteCorrection } from '../correction.mjs';
import { chrono } from '../chrono.mjs';
import { statut, provenance, barreEchelles, sources, textes } from '../morceaux.mjs';

const ROMAINS = ['I', 'II', 'III', 'IV'], LETTRES = 'ABCDE';
const NOTES = [[0, 'Absent'], [1, 'Partiel'], [2, 'Réussi']];

export function travail(id, etape = 'analyse') {
  let w = lire(id);
  if (!w || !ETAPES.some(e => e.id === etape)) return null;
  const sujet = w.sujetId ? trouver(w.sujetId) : null, guide = sujet?.guide;
  const maj = (x, differe = true) => { w = garder({ ...w, ...x }, { differe }); };
  const rang = ETAPES.findIndex(e => e.id === etape), suivante = ETAPES[rang + 1];
  const faites = avancement(w);
  const ctx = { get w() { return w; }, maj, sujet, guide };
  return h('div', { class: 'page large' },
    lien('Composer', '#/composer', 'retour'),
    h('header', { class: 'titre' }, h('p', { class: 'discret' }, sujet ? 'Sujet proposé' : 'Votre sujet'), h('h1', { class: 'sujet' }, w.intitule)),
    chrono(),
    h('nav', { class: 'etapes', 'aria-label': 'Étapes' }, ETAPES.map((e, i) => h('a', {
      href: `#/travail/${id}/${e.id}`, 'aria-current': e.id === etape ? 'step' : null, class: faites[e.id] ? 'faite' : '',
    }, h('span', { class: 'rang' }, String(i + 1)), h('span', {}, e.titre), faites[e.id] && h('span', { class: 'invisible' }, ', commencée')))),
    ({ analyse, problematique, plan, croquis, evaluation, correction })[etape](ctx),
    h('div', { class: 'actions pied' },
      suivante && h('a', { class: 'bouton', href: `#/travail/${id}/${suivante.id}` }, `Continuer : ${suivante.titre.toLowerCase()}`),
      bouton('Supprimer cette composition', async () => {
        if (!await confirmer({ titre: 'Supprimer cette composition ?', texte: `Votre travail sur « ${w.intitule} » sera effacé de cet appareil.`, action: 'Supprimer' })) return;
        await vider(); supprimer(w); location.hash = '#/composer';
      }, 'texte')));
}

// Le guide ne s'ouvre qu'une fois la réponse personnelle commencée.
function comparer(ctx, titre, pret, contenuGuide) {
  if (!ctx.guide) return null;
  const zone = h('details', { class: 'guide' }, h('summary', {}, titre), h('p', { class: 'aide' }, ctx.guide.avertissement), contenuGuide);
  const attente = h('p', { class: 'aide' }, `${titre} : disponible quand vous aurez écrit votre propre version.`);
  const el = h('div', {}, pret() ? zone : attente);
  el.actualiser = () => { const voulu = pret() ? zone : attente; if (el.firstChild !== voulu) remplacer(el, voulu); };
  return el;
}
const long = t => (t ?? '').trim().length >= 40;
const rappel = (etapes) => h('details', { class: 'rappel' }, h('summary', {}, 'Ce que le jury sanctionne ici'),
  h('ul', {}, contenu.jury.filter(c => etapes.includes(c.etape)).map(c => h('li', {}, h('p', {}, c.critere), h('p', { class: 'discret' }, `À éviter : ${c.erreur}`), sources(c.sources)))));

function analyse(ctx) {
  const { w, sujet, guide, maj } = ctx;
  const cmp = comparer(ctx, 'Comparer avec un contexte possible', () => long(ctx.w.termes), guide && h('ul', {}, guide.contexte.map(c => h('li', {}, c))));
  return h('section', {},
    champ({ label: 'Analyse des termes', aide: "Définissez, puis confrontez les mots entre eux. Qu'est-ce que l'ordre, le pluriel ou le « et » changent ?", lignes: 7, valeur: w.termes, surSaisie: v => { maj({ termes: v }); cmp?.actualiser(); } }),
    sujet?.termes.length > 0 && h('details', { class: 'guide' }, h('summary', {}, 'Un coup de pouce : les questions à se poser'), h('ul', {}, sujet.termes.map(t => h('li', {}, t))), h('p', {}, h('strong', {}, 'Piège : '), sujet.piege), h('p', { class: 'aide' }, "Questions proposées par l'application, à partir du programme.")),
    champ({ label: 'Contexte et accroche', aide: 'Dans quel temps, quel espace, quel débat de la discipline, quelle actualité ? Une accroche courte, à réemployer ensuite.', lignes: 4, valeur: w.contexte, surSaisie: v => maj({ contexte: v }) }),
    cmp, rappel(['analyse']));
}

function problematique(ctx) {
  const { w, guide, maj } = ctx;
  const cmp = comparer(ctx, 'Comparer avec deux problématiques possibles', () => long(ctx.w.problematique), guide?.problematiques.map(p => h('div', { class: 'proposition' }, h('p', { class: 'citation' }, p.texte), h('p', {}, h('strong', {}, 'Force : '), p.force), h('p', {}, h('strong', {}, 'Risque : '), p.risque))));
  return h('section', {},
    w.termes.trim() && h('details', { class: 'rappel' }, h('summary', {}, 'Relire mon analyse des termes'), h('p', { class: 'ecrit' }, w.termes)),
    champ({ label: 'Problématique', aide: 'Une seule, sous forme de question ou d\'affirmation. Elle doit naître de votre analyse et commander le plan.', lignes: 4, valeur: w.problematique, surSaisie: v => { maj({ problematique: v }); cmp?.actualiser(); } }),
    cmp, rappel(['problematique']));
}

function plan(ctx) {
  const zone = h('div', { class: 'plan' }), bilan = h('div', { class: 'bilan-exemples' });
  const pret = () => avancement(ctx.w).plan;
  const cmp = comparer(ctx, 'Comparer avec un plan possible', pret, ctx.guide?.plans.map(p => h('div', {}, h('p', { class: 'citation' }, p.titre), h('ol', { class: 'plan-guide' }, p.parties.map(pa => h('li', {}, h('strong', {}, pa.titre), h('p', { class: 'discret' }, pa.idee),
    h('ol', {}, pa.sousParties.map(s => h('li', {}, s.titre, h('ul', {}, s.exemples.map(e => { const x = trouver(e); return h('li', {}, h('a', { href: `#/fiche/${e}` }, x.lieu)); }))))), pa.transition && h('p', {}, h('em', {}, pa.transition))))))));
  const changer = (fn, redessiner = true) => {
    const parties = structuredClone(ctx.w.parties); fn(parties); ctx.maj({ parties }, !redessiner);
    if (redessiner) dessiner(); cmp?.actualiser();
  };
  const refs = () => ctx.w.parties.flatMap(p => p.sousParties.flatMap(s => s.exemples)).map(e => e.ref && trouver(e.ref)).filter(x => x?.famille === 'exemples');

  function dessiner() {
    const { parties } = ctx.w, choisis = refs();
    remplacer(bilan, h('p', {}, h('strong', {}, 'Échelles couvertes')), barreEchelles(new Set(choisis.flatMap(x => x.echelles))),
      h('p', { class: 'discret' }, choisis.length ? `${choisis.length} exemple${choisis.length > 1 ? 's' : ''} de la bibliothèque, dont ${choisis.filter(x => x.horsFrance).length} hors de France` : 'Aucun exemple placé pour le moment.'));
    remplacer(zone, parties.map((p, i) => h('section', { class: 'partie' },
      h('div', { class: 'partie-tete' }, h('h2', {}, `Partie ${ROMAINS[i]}`),
        parties.length > 2 && bouton('Retirer', async () => {
          const plein = p.titre.trim() || p.sousParties.some(s => s.titre.trim() || s.exemples.length);
          if (!plein || await confirmer({ titre: `Retirer la partie ${ROMAINS[i]} ?`, texte: 'Son titre, ses sous-parties et ses exemples seront effacés.', action: 'Retirer la partie' })) changer(ps => ps.splice(i, 1));
        }, 'texte', { 'aria-label': `Retirer la partie ${ROMAINS[i]}` })),
      champ({ label: 'Titre, sous forme d\'idée', lignes: 1, valeur: p.titre, surSaisie: v => changer(ps => { ps[i].titre = v; }, false) }),
      p.sousParties.map((s, j) => h('div', { class: 'sous-partie' },
        champ({ label: `Sous-partie ${LETTRES[j]}`, lignes: 1, valeur: s.titre, surSaisie: v => changer(ps => { ps[i].sousParties[j].titre = v; }, false) }),
        s.exemples.length > 0 && h('ul', { class: 'exemples-places' }, s.exemples.map((e, k) => {
          const x = e.ref && trouver(e.ref);
          const nom = x ? (x.lieu ?? nommer(x)) : e.libre;
          return h('li', {}, h('span', {}, nom, x?.statut === 'a-verifier' && [' ', statut(x.statut)]), bouton('Retirer', () => changer(ps => ps[i].sousParties[j].exemples.splice(k, 1)), 'texte', { 'aria-label': `Retirer ${nom}` }));
        })),
        h('div', { class: 'actions serrees' }, bouton('Ajouter un exemple', () => bibliotheque(e => changer(ps => ps[i].sousParties[j].exemples.push(e)), new Set(ctx.w.parties.flatMap(q => q.sousParties.flatMap(t => t.exemples.map(e => e.ref))))), 'clair', { 'aria-label': `Ajouter un exemple en ${ROMAINS[i]} ${LETTRES[j]}` }),
          p.sousParties.length > 2 && bouton('Retirer la sous-partie', () => changer(ps => ps[i].sousParties.splice(j, 1)), 'texte')))),
      p.sousParties.length < 4 && bouton('Ajouter une sous-partie', () => changer(ps => ps[i].sousParties.push({ titre: '', exemples: [] })), 'texte'),
      i < parties.length - 1 && champ({ label: `Transition vers la partie ${ROMAINS[i + 1]}`, lignes: 2, valeur: p.transition, surSaisie: v => changer(ps => { ps[i].transition = v; }, false) }))));
    if (parties.length < 4) zone.append(bouton('Ajouter une partie', () => changer(ps => ps.push({ titre: '', transition: '', sousParties: [{ titre: '', exemples: [] }, { titre: '', exemples: [] }] })), 'clair'));
  }
  dessiner();
  return h('section', {},
    ctx.w.problematique.trim() && h('p', { class: 'citation' }, ctx.w.problematique),
    bilan, zone,
    champ({ label: 'Réponse à la problématique', aide: 'Une ou deux phrases, pour la conclusion. Si vous ne pouvez pas y répondre, le plan ne démontre pas encore.', lignes: 3, valeur: ctx.w.conclusion, surSaisie: v => ctx.maj({ conclusion: v }) }),
    cmp, rappel(['plan', 'exemples', 'conclusion']));
}

function bibliotheque(choisir, dejaLa) {
  let filtre = 'tous', cherche = '', libre = '';
  const liste = h('ul', { class: 'liste choix' });
  const tous = [...contenu.exemples, ...contenu.auteurs].map(x => trouver(x.id));
  const plat = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const passe = x => (filtre === 'tous' || (filtre === 'hors' ? x.horsFrance : filtre === 'auteurs' ? x.famille === 'auteurs' : x.echelles?.includes(filtre)))
    && (!cherche || plat([x.titre, x.lieu, x.nom, x.faits, x.these, ...(x.themes ?? [])].join(' ')).includes(plat(cherche)));
  const prendre = e => { choisir(e); d.close(); };
  const dessiner = () => {
    const l = tous.filter(passe).sort((a, b) => (a.statut === 'a-verifier') - (b.statut === 'a-verifier'));
    remplacer(liste, l.length ? l.map(x => h('li', {}, h('details', {}, h('summary', {}, h('strong', {}, x.lieu ?? x.nom), h('span', { class: 'discret' }, x.titre ?? 'Auteur'), h('span', { class: 'marques' }, statut(x.statut), dejaLa.has(x.id) && h('span', { class: 'discret' }, 'Déjà placé'))),
      textes(x).slice(0, 4)), bouton('Placer', () => prendre({ ref: x.id }), 'clair', { 'aria-label': `Placer ${x.lieu ?? x.nom}` }))) : h('li', { class: 'vide' }, 'Rien ne correspond. Élargissez le filtre ou ajoutez votre propre exemple ci-dessous.'));
  };
  const ok = bouton('Placer mon exemple', () => prendre({ libre: libre.trim() }), 'clair', { disabled: true });
  const d = h('dialog', { class: 'bibliotheque', 'aria-label': 'Choisir un exemple', onclose: () => d.remove() },
    h('div', { class: 'dialogue-tete' }, h('h2', {}, 'Choisir un exemple'), bouton('Fermer', () => d.close(), 'texte')),
    h('div', { class: 'filtres' },
      h('input', { type: 'search', placeholder: 'Lieu, thème, auteur', 'aria-label': 'Rechercher', oninput: e => { cherche = e.target.value; dessiner(); } }),
      h('select', { 'aria-label': 'Filtrer', onchange: e => { filtre = e.target.value; dessiner(); } }, [['tous', 'Tout'], ...Object.entries(ECHELLES).map(([v, t]) => [v, `Échelle : ${t.toLowerCase()}`]), ['hors', 'Hors de France'], ['auteurs', 'Auteurs']].map(([v, t]) => h('option', { value: v }, t)))),
    liste,
    h('div', { class: 'libre' }, champ({ label: 'Mon propre exemple', unLigne: true, surSaisie: v => { libre = v; ok.disabled = !v.trim(); } }), ok));
  dessiner(); document.body.append(d); d.showModal();
}

function croquis(ctx) {
  const zone = h('div', {});
  const changer = (fn, redessiner) => { const c = structuredClone(ctx.w.croquis); fn(c); ctx.maj({ croquis: c }, !redessiner); if (redessiner) dessiner(); cmp?.actualiser(); };
  const cmp = comparer(ctx, 'Comparer avec deux croquis possibles', () => avancement(ctx.w).croquis, ctx.guide?.croquis.map(c => h('div', { class: 'proposition' }, h('p', { class: 'citation' }, c.titre), h('p', { class: 'discret' }, c.echelle), c.legende.map(l => [h('p', {}, h('strong', {}, l.partie)), h('ul', {}, l.items.map(i => h('li', {}, i)))]), h('p', {}, h('strong', {}, 'Conseil : '), c.conseil))));
  const dessiner = () => remplacer(zone, ctx.w.croquis.map((c, i) => h('section', { class: 'partie' },
    h('div', { class: 'partie-tete' }, h('h2', {}, `Croquis ${i + 1}`), bouton('Retirer', () => changer(cs => cs.splice(i, 1), true), 'texte', { 'aria-label': `Retirer le croquis ${i + 1}` })),
    champ({ label: 'Titre, qui énonce une idée', lignes: 1, valeur: c.titre, surSaisie: v => changer(cs => { cs[i].titre = v; }) }),
    champ({ label: 'Espace et échelle', unLigne: true, valeur: c.echelle, surSaisie: v => changer(cs => { cs[i].echelle = v; }) }),
    champ({ label: 'Légende organisée', aide: 'Au moins deux parties. Notez le figuré choisi pour chaque élément.', lignes: 5, valeur: c.legende, surSaisie: v => changer(cs => { cs[i].legende = v; }) }),
    champ({ label: 'Où le citer dans la copie, et pour prouver quoi ?', lignes: 2, valeur: c.place, surSaisie: v => changer(cs => { cs[i].place = v; }) }))),
    bouton(ctx.w.croquis.length ? 'Prévoir un autre croquis' : 'Prévoir un croquis', () => changer(cs => cs.push({ titre: '', echelle: '', legende: '', place: '' }), true), 'clair'));
  dessiner();
  return h('section', {}, h('p', {}, 'Préparez ici la logique du croquis, puis dessinez-le sur papier. Aux territoires 2024, aucune copie sans croquis n\'a dépassé 8 sur 20.'), sources([{ id: 'r24', page: 28 }]), zone, cmp, rappel(['croquis']));
}

function evaluation(ctx) {
  const bilan = h('div', { class: 'note', 'aria-live': 'polite' });
  const dessiner = () => {
    const e = ctx.w.evaluation, n = Object.keys(e).length, faibles = contenu.jury.filter(c => e[c.id] === 0 || e[c.id] === 1).sort((a, b) => e[a.id] - e[b.id]).slice(0, 3);
    remplacer(bilan, h('p', {}, `${n} critère${n > 1 ? 's' : ''} évalué${n > 1 ? 's' : ''} sur ${contenu.jury.length}.`), faibles.length > 0 && [h('p', {}, h('strong', {}, 'À reprendre en premier')), h('ul', {}, faibles.map(c => h('li', {}, c.critere)))]);
  };
  dessiner();
  return h('section', {}, h('p', {}, 'Jugez votre plan comme un correcteur. Chaque critère vient d\'un rapport du jury, dont la page est indiquée.'),
    h('ol', { class: 'criteres' }, contenu.jury.map(c => h('li', {}, h('fieldset', {}, h('legend', {}, c.critere),
      h('p', { class: 'discret' }, `À éviter : ${c.erreur}`),
      h('div', { class: 'trois' }, NOTES.map(([v, t]) => h('label', {}, h('input', { type: 'radio', name: c.id, checked: ctx.w.evaluation[c.id] === v, onchange: () => { ctx.maj({ evaluation: { ...ctx.w.evaluation, [c.id]: v } }); dessiner(); } }), h('span', {}, t)))),
      provenance(c))))), bilan);
}

function correction(ctx) {
  const texte = texteCorrection({ travail: ctx.w, sujet: ctx.sujet, criteres: contenu.jury, trouver, source, nommer, echelles: ECHELLES });
  const zone = h('textarea', { readonly: true, rows: 12, 'aria-label': 'Texte à coller dans Claude', value: texte });
  const copier = async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(texte); ok = true; } catch { zone.focus(); zone.select(); zone.setSelectionRange(0, texte.length); try { ok = document.execCommand('copy'); } catch { ok = false; } }
    if (ok) { ctx.maj({ copieLe: Date.now() }, false); avis('Texte copié. Collez-le dans une conversation avec Claude.'); }
    else avis('La copie automatique est bloquée. Le texte est sélectionné : copiez-le à la main.');
  };
  return h('section', {}, h('p', {}, "Ce texte réunit votre travail, vos exemples avec leurs sources et les critères du jury. Collez-le dans Claude : l'application n'envoie rien d'elle-même."),
    bouton('Copier le texte de correction', copier), zone,
    h('p', { class: 'aide' }, 'La réponse de Claude reste un avis à vérifier, et non celui d\'un jury.'),
    champ({ label: 'Ce que je retiens de la correction', lignes: 4, valeur: ctx.w.retour, surSaisie: v => ctx.maj({ retour: v }) }));
}
