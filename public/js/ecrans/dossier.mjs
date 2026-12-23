import { h, bouton, champ, remplacer, lien, confirmer } from '../dom.mjs';
import { trouver, source } from '../contenu.mjs';
import { lire, garder, supprimer, vider } from '../magasin.mjs';
import { ETAPES_DOSSIER as ETAPES, avancementDossier } from '../programme.mjs';
import { nouveauCroquis, croquisPret } from '../croquis.mjs';
import { texteDossier } from '../correction.mjs';
import { chrono } from '../chrono.mjs';
import { sources, provenance, explication, avertirExplications } from '../morceaux.mjs';
import { long, criteres, rappel as rappeler, comparer, navEtapes, evaluer, copierTexte } from './etapes.mjs';
import { outilCroquis } from './croquis.mjs';

const LETTRES = 'ABCDE';
const rappel = etapes => rappeler('dossier', etapes);

export function dossier(id, etape = 'corpus', detail) {
  const d = trouver(id);
  if (d?.famille !== 'dossiers' || !ETAPES.some(e => e.id === etape)) return null;
  const cle = `dossier-${id}`;
  let w = { id: cle, type: 'dossier', groupes: ['', '', ''], classement: {}, reponses: {}, coches: {}, mobilises: {}, confrontations: {}, transitions: {}, evaluation: {}, ...lire(cle) };
  const ctx = { d, get w() { return w; }, maj: (x, differe = true) => { w = garder({ ...w, ...x }, { differe }); } };
  const rang = ETAPES.findIndex(e => e.id === etape), suivante = ETAPES[rang + 1];
  return h('div', { class: 'page large' }, lien('Composer', '#/composer', 'retour'),
    h('header', { class: 'titre' }, h('p', { class: 'discret' }, `Épreuve sur dossier, option ${d.option}, tombé en ${d.session}`), h('h1', { class: 'sujet' }, d.intitule)),
    chrono(), navEtapes(ETAPES, etape, avancementDossier(w), e => `#/dossier/${id}/${e}`),
    ({ corpus, presentation, questions, graphique, evaluation, correction })[etape](ctx, detail),
    h('div', { class: 'actions pied' },
      suivante && (etape !== 'questions' || Number(detail) === 4) && h('a', { class: 'bouton', href: `#/dossier/${id}/${suivante.id}` }, `Continuer : ${suivante.titre.toLowerCase()}`),
      lire(cle) && bouton('Effacer mon travail sur ce dossier', async () => {
        if (!await confirmer({ titre: 'Effacer ce travail ?', texte: `Vos réponses sur « ${d.intitule} » seront effacées de cet appareil.`, action: 'Effacer' })) return;
        await vider(); supprimer(w); location.hash = '#/composer';
      }, 'texte')));
}

const ouvrirPdf = d => h('p', {}, h('a', { href: d.lien, target: '_blank', rel: 'noopener noreferrer' }, 'Ouvrir les documents (PDF officiel, connexion nécessaire)'), h('span', { class: 'discret' }, `, ${d.pages}`));

function corpus(ctx) {
  const { d } = ctx, zone = h('div', { class: 'plan' });
  const classes = () => d.documents.filter(x => ctx.w.classement[x.numero] !== undefined).length;
  const pret = () => ctx.w.groupes.filter(g => g.trim()).length >= 2 && classes() * 2 >= d.documents.length;
  const cmp = comparer('Comparer avec un classement possible', "Classement proposé par l'application, d'après les références et le rapport du jury. Un autre peut être meilleur.", pret, [
    h('ul', {}, d.groupes.map(g => h('li', {}, h('strong', {}, g.titre), ` : documents ${g.documents.join(', ')}`))),
    h('h3', {}, 'Ce que le corpus choisit et laisse de côté'),
    h('ul', {}, d.corpus.map(c => h('li', {}, c.texte, h('span', { class: 'discret' }, c.page ? ` Rapport ${d.session}, p. ${c.page}.` : " Remarque de l'application.")))), provenance(d)]);
  const maj = (x, redessiner) => { ctx.maj(x, !redessiner); if (redessiner) dessiner(); cmp.actualiser(); };
  const compte = h('p', { class: 'discret', 'aria-live': 'polite' });
  const compter = () => { compte.textContent = `${classes()} documents classés sur ${d.documents.length}.`; };
  function dessiner() {
    const { groupes } = ctx.w;
    compter();
    remplacer(zone, h('section', { class: 'partie' }, h('h2', {}, 'Mes groupes'),
      groupes.map((g, i) => champ({ label: `Groupe ${LETTRES[i]}`, unLigne: true, valeur: g, surSaisie: v => maj({ groupes: ctx.w.groupes.map((x, k) => k === i ? v : x) }) })),
      groupes.length < 5 && bouton('Ajouter un groupe', () => maj({ groupes: [...ctx.w.groupes, ''] }, true), 'texte')),
    h('ul', { class: 'documents' }, d.documents.map(x => h('li', {}, h('div', {}, h('strong', {}, `Document ${x.numero}`), h('span', { class: 'discret' }, x.type), h('p', {}, x.reference)),
      h('select', { 'aria-label': `Groupe du document ${x.numero}`, onchange: e => { const c = { ...ctx.w.classement }; if (e.target.value === '') delete c[x.numero]; else c[x.numero] = Number(e.target.value); maj({ classement: c }); compter(); } },
        [['', 'À classer'], ...groupes.map((_, i) => [String(i), `Groupe ${LETTRES[i]}`])].map(([v, t]) => h('option', { value: v, selected: v === String(ctx.w.classement[x.numero] ?? '') }, t)))))));
  }
  dessiner();
  return h('section', {}, h('p', {}, "Lisez les documents, puis regroupez-les par idée. Deux à quatre groupes suffisent : c'est déjà votre présentation du corpus."), ouvrirPdf(d),
    h('p', { class: 'note' }, `À éviter : ${d.piege[0].toLowerCase()}${d.piege.slice(1)} ${d.resultats}`),
    h('details', { class: 'rappel' }, h('summary', {}, 'Relire les quatre questions'), h('ol', {}, d.questions.map(q => h('li', {}, q.intitule)))),
    zone, compte,
    champ({ label: 'Choix, biais et manques du dossier', aide: 'Quelles dates, quels auteurs, quelles échelles, quels espaces ? Que ne montre-t-il pas ?', lignes: 3, valeur: ctx.w.manques, surSaisie: v => ctx.maj({ manques: v }) }),
    cmp, rappel(['corpus']));
}

function presentation(ctx) {
  const { d, w } = ctx, groupes = w.groupes.map((t, i) => ({ t, n: d.documents.filter(x => w.classement[x.numero] === i).map(x => x.numero) })).filter(x => x.t.trim());
  return h('section', {},
    groupes.length > 0 && h('details', { class: 'rappel', open: true }, h('summary', {}, 'Mon classement'), h('ul', {}, groupes.map(g => h('li', {}, `${g.t} (${g.n.length ? `documents ${g.n.join(', ')}` : 'aucun document'})`)))),
    champ({ label: 'Les termes, et leurs liens', aide: "Définissez les mots du sujet l'un par l'autre. Où est le problème ?", lignes: 5, valeur: w.termes, surSaisie: v => ctx.maj({ termes: v }) }),
    champ({ label: 'Fil directeur', aide: 'Une phrase qui relie les quatre questions, sans les répéter.', lignes: 3, valeur: w.fil, surSaisie: v => ctx.maj({ fil: v }) }),
    champ({ label: 'Présentation du corpus', aide: 'Quelques phrases, groupe par groupe : ce que les documents éclairent, ce que le dossier choisit. Elle est obligatoire ; une introduction générale ne l\'est pas.', lignes: 6, valeur: w.presentation, surSaisie: v => ctx.maj({ presentation: v }) }),
    sources([{ id: 'r26', page: 24 }, { id: 'r26', page: 25 }]), rappel(['corpus']));
}

const jury = q => ({ ...q, statut: 'verifie' });

function attendus(ctx, i, q) {
  const { d } = ctx, zone = h('div', {});
  const montrer = () => {
    const fait = new Set(ctx.w.coches[i] ?? []);
    remplacer(zone, h('fieldset', { class: 'attendus' }, h('legend', {}, 'Ce que le jury attendait : cochez ce que vous aviez'),
      q.attendus.map((a, n) => h('div', { class: 'point' }, h('label', { class: 'coche' }, h('input', { type: 'checkbox', 'aria-describedby': `explication-${n}`, checked: fait.has(n), onchange: e => { e.target.checked ? fait.add(n) : fait.delete(n); ctx.maj({ coches: { ...ctx.w.coches, [i]: [...fait] } }); } }), h('span', {}, a)), explication(jury(q), n, { id: `explication-${n}` }))), avertirExplications(jury(q)),
      q.page && sources([{ id: `r${d.session % 100}`, page: q.page }])));
  };
  const voir = bouton('Voir les attendus du jury', () => { ctx.maj({ coches: { ...ctx.w.coches, [i]: ctx.w.coches[i] ?? [] } }); montrer(); }, 'clair', { disabled: !long(ctx.w.reponses[i]) });
  zone.append(voir);
  zone.actualiser = () => { voir.disabled = !long(ctx.w.reponses[i]); };
  if (ctx.w.coches[i]) montrer();
  return zone;
}

function repondre(ctx, i) {
  const { d, w } = ctx, q = d.questions[i], n = i + 1;
  const ranger = (cle, v) => ctx.maj({ [cle]: { ...ctx.w[cle], [i]: v } });
  const dessousReponse = attendus(ctx, i, q), choisis = new Set(w.mobilises[i] ?? []);
  const ailleurs = num => d.questions.map((_, k) => k).filter(k => k !== i && (w.mobilises[k] ?? []).includes(num)).map(k => k + 1);
  return h('div', { class: 'plan' }, h('p', { class: 'citation' }, q.intitule),
    h('fieldset', {}, h('legend', {}, 'Documents que je confronte'), h('div', { class: 'numeros' }, d.documents.map(x => h('label', { title: x.reference }, h('input', { type: 'checkbox', checked: choisis.has(x.numero), 'aria-label': `Document ${x.numero}, ${x.reference}`, onchange: e => { e.target.checked ? choisis.add(x.numero) : choisis.delete(x.numero); ranger('mobilises', d.documents.map(y => y.numero).filter(y => choisis.has(y))); } }), h('span', { class: ailleurs(x.numero).length ? 'ailleurs' : '' }, x.numero)))),
      h('p', { class: 'aide' }, 'Un point signale un document déjà employé dans une autre question.')),
    champ({ label: 'Que montre leur confrontation ?', aide: 'Accord, nuance, contradiction, changement d\'échelle, silence de l\'un sur ce que dit l\'autre.', lignes: 3, valeur: w.confrontations[i], surSaisie: v => ranger('confrontations', v) }),
    champ({ label: 'Votre réponse, en plan ou rédigée', aide: 'Partez des documents. Quelques lignes suffisent pour ouvrir la comparaison.', lignes: 6, valeur: w.reponses[i], surSaisie: v => { ranger('reponses', v); dessousReponse.actualiser(); } }),
    dessousReponse,
    n < 4 && champ({ label: `Transition vers la question ${n + 1}`, lignes: 2, valeur: w.transitions[i], surSaisie: v => ranger('transitions', v) }));
}

function questions(ctx, detail) {
  const { d } = ctx, n = [1, 2, 3, 4].includes(Number(detail)) ? Number(detail) : 1, g = d.graphique;
  return h('section', {},
    h('nav', { class: 'sous-etapes', 'aria-label': 'Questions du dossier' }, d.questions.map((_, i) => h('a', { href: `#/dossier/${d.id}/questions/${i + 1}`, 'aria-current': i + 1 === n ? 'page' : null }, i + 1 === g.remplace ? `${i + 1}, graphique` : `Question ${i + 1}`))),
    n === g.remplace ? h('div', { class: 'plan' },
      h('h2', {}, `Question ${n}, graphique`), h('p', { class: 'citation' }, g.intitule), h('p', { class: 'aide' }, avertir(d)),
      h('div', { class: 'actions' }, h('a', { class: 'bouton', href: `#/dossier/${d.id}/graphique` }, 'Préparer la production graphique')),
      h('details', { class: 'rappel', open: Boolean(ctx.w.reponses[n - 1]) }, h('summary', {}, `Question rédigée d'origine, session ${d.session}`), repondre(ctx, n - 1)))
      : [h('h2', {}, `Question ${n}`), repondre(ctx, n - 1)],
    n < 4 && h('div', { class: 'actions' }, h('a', { class: 'bouton clair', href: `#/dossier/${d.id}/questions/${n + 1}` }, n + 1 === g.remplace ? `Question ${n + 1}, graphique` : `Question ${n + 1}`)),
    rappel(['reponse', 'organisation']));
}

const avertir = d => `Question écrite par l'application pour s'entraîner au format 2027. Elle remplace la question ${d.graphique.remplace} du sujet de ${d.session} : elle n'est pas officielle.`;

function graphique(ctx) {
  const { d } = ctx, g = d.graphique, refs = d.documents.filter(x => g.documents.includes(x.numero));
  const lireCroquis = () => ctx.w.croquis ?? nouveauCroquis();
  const cmp = comparer('Comparer avec ce qui est attendu', "Attendus proposés par l'application, à partir des critères 2027 et du rapport.", () => croquisPret(ctx.w.croquis) && long(ctx.w.plusValue), [
    h('ul', { class: 'points' }, g.attendus.map((a, n) => h('li', {}, h('strong', {}, a), explication(jury(g), n)))), avertirExplications(jury(g)), h('h3', {}, 'Pistes'),
    h('ul', {}, g.pistes.map(p => h('li', {}, p.texte, h('span', { class: 'discret' }, p.page ? ` Rapport ${d.session}, p. ${p.page}.` : " Remarque de l'application."))))]);
  return h('section', {},
    h('p', { class: 'citation' }, `Question ${g.remplace}. ${g.intitule}`), h('p', { class: 'aide' }, avertir(d)),
    h('ul', { class: 'documents' }, refs.map(x => h('li', {}, h('div', {}, h('strong', {}, `Document ${x.numero}`), h('span', { class: 'discret' }, x.type), h('p', {}, x.reference))))), ouvrirPdf(d),
    champ({ label: 'Plus-value : que montre votre production que chaque document, seul, ne montre pas ?', aide: 'Un lien, une échelle, une cause, une comparaison. Si vous ne trouvez rien, vous êtes en train de recopier.', lignes: 3, valeur: ctx.w.plusValue, surSaisie: v => { ctx.maj({ plusValue: v }); cmp.actualiser(); } }),
    outilCroquis({ valeur: lireCroquis, changer: fn => { const c = structuredClone(lireCroquis()); fn(c); ctx.maj({ croquis: c }); cmp.actualiser(); }, aidePlace: 'Écrivez la phrase qui l\'introduit et celle qui en tire la conclusion.' }),
    cmp, sources([{ id: 'r26', page: 26 }]), rappel(['graphique']));
}

const evaluation = ctx => evaluer({ epreuve: 'dossier', objet: 'travail', valeurs: () => ctx.w.evaluation, noter: (id, v) => ctx.maj({ evaluation: { ...ctx.w.evaluation, [id]: v } }) });
const correction = ctx => copierTexte({ texte: texteDossier({ travail: ctx.w, dossier: ctx.d, criteres: criteres('dossier'), source }), retour: ctx.w.retour, surCopie: () => ctx.maj({ copieLe: Date.now() }, false), surRetour: v => ctx.maj({ retour: v }) });
