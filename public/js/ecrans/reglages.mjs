import { h, bouton, avis, remplacer, champ, confirmer } from '../dom.mjs';
import { reglages, regler, tout, importer, lister, garder, supprimer } from '../magasin.mjs';
import { exporter, lireExport } from '../sauvegarde.mjs';
import { lireAnki } from '../anki.mjs';
import { cleJour, enClair } from '../dates.mjs';

const choisirFichier = (texte, accept, surTexte) => {
  const entree = h('input', { type: 'file', accept, class: 'invisible', tabindex: '-1', 'aria-label': texte, onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    try { await surTexte(await f.text()); } catch (x) { avis(x.message); }
    e.target.value = '';
  } });
  return [bouton(texte, () => entree.click(), 'clair'), entree];
};

async function sauver() {
  const nom = `atelier-agreg-${cleJour(Date.now())}.json`;
  const fichier = new File([JSON.stringify(exporter(tout(), Date.now()))], nom, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [fichier] }) && matchMedia('(pointer: coarse)').matches) await navigator.share({ files: [fichier], title: nom });
    else {
      const url = URL.createObjectURL(fichier), a = h('a', { href: url, download: nom });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
  } catch (e) { if (e.name !== 'AbortError') avis("L'export a échoué. Réessayez."); return false; }
  regler({ dernierExport: Date.now() });
  return true;
}

const couvert = p => /sant[ée]|[ée]tat|pacifique|am[ée]rique|campagne|france/i.test(p);

export function ecranReglages() {
  const r = reglages(), zoneAnki = h('div', {}), derniere = h('p', { class: 'aide' });
  const dater = () => { const d = reglages().dernierExport; derniere.textContent = d ? `Dernière sauvegarde le ${enClair(d)}.` : 'Aucune sauvegarde pour le moment.'; };
  dater();
  const persistance = h('p', { class: 'aide' });
  navigator.storage?.persisted?.().then(async p => {
    const ok = p || await navigator.storage.persist?.();
    persistance.textContent = ok ? 'Le navigateur a promis de conserver ces données.' : "Le navigateur peut effacer ces données s'il manque de place. Installez l'application sur l'écran d'accueil et exportez chaque semaine.";
  }).catch(() => {});

  const presenterAnki = brut => {
    const { cartes, ignorees } = lireAnki(brut);
    if (!cartes.length) throw new Error("Aucune carte lisible. Dans Anki, exportez en « Notes en texte brut (.txt) ».");
    const connues = new Set(lister('anki').map(c => c.id)), paquets = Map.groupBy ? Map.groupBy(cartes, c => c.paquet) : cartes.reduce((m, c) => m.set(c.paquet, [...(m.get(c.paquet) ?? []), c]), new Map());
    const choisis = new Set([...paquets.keys()].filter(p => !couvert(p)));
    remplacer(zoneAnki, h('fieldset', { class: 'attendus' }, h('legend', {}, 'Paquets à importer'), [...paquets].map(([p, l]) => h('label', { class: 'coche' },
      h('input', { type: 'checkbox', checked: choisis.has(p), onchange: e => e.target.checked ? choisis.add(p) : choisis.delete(p) }),
      h('span', {}, `${p} (${l.length} cartes)`, couvert(p) && h('span', { class: 'discret' }, ", question déjà couverte par des cartes vérifiées"))))),
      ignorees > 0 && h('p', { class: 'aide' }, `${ignorees} ligne(s) sans question ou sans réponse, ou en double, ignorée(s).`),
      h('div', { class: 'actions' }, bouton('Importer ces paquets', () => {
        const lot = cartes.filter(c => choisis.has(c.paquet)), neuves = lot.filter(c => !connues.has(c.id));
        lot.forEach(c => garder(c));
        remplacer(zoneAnki, etatAnki()); avis(`${neuves.length} carte${neuves.length > 1 ? 's' : ''} ajoutée${neuves.length > 1 ? 's' : ''}, marquée${neuves.length > 1 ? 's' : ''} « à vérifier ».`);
      }), bouton('Annuler', () => remplacer(zoneAnki, etatAnki()), 'texte')));
  };
  const etatAnki = () => {
    const l = lister('anki');
    return l.length ? h('div', { class: 'actions' }, h('p', {}, l.length > 1 ? `${l.length} cartes importées.` : '1 carte importée.'), bouton('Retirer les cartes importées', async () => {
      if (await confirmer({ titre: 'Retirer les cartes importées ?', texte: 'Vos résultats sur ces cartes sont gardés. Vous pourrez les importer de nouveau.', action: 'Retirer les cartes' })) { l.forEach(supprimer); remplacer(zoneAnki, etatAnki()); }
    }, 'texte')) : null;
  };
  remplacer(zoneAnki, etatAnki());

  return h('div', { class: 'page' }, h('header', { class: 'titre' }, h('h1', {}, 'Réglages')),
    h('section', {}, h('h2', {}, 'Sauvegarde'), h('p', {}, "Votre travail reste sur cet appareil. L'export permet de le conserver ailleurs et de le reprendre sur un autre appareil."), derniere,
      h('div', { class: 'actions' }, bouton('Exporter une sauvegarde', async () => { if (await sauver()) dater(); }),
        choisirFichier('Importer une sauvegarde', '.json,application/json', async t => { const n = await importer(lireExport(t)); avis(n ? `${n} élément${n > 1 ? 's' : ''} repris. Le plus récent a été gardé en cas de doublon.` : 'Tout était déjà à jour.'); dater(); })), persistance),
    h('section', {}, h('h2', {}, 'Cartes Anki'), h('p', {}, 'Dans Anki : Exporter, « Notes en texte brut (.txt) », en cochant le nom du paquet. Les cartes importées restent « à vérifier ».'),
      choisirFichier('Choisir le fichier Anki', '.txt,.tsv,.csv,text/plain', presenterAnki), zoneAnki),
    h('section', {}, h('h2', {}, 'Révisions'),
      champ({ label: 'Nouvelles cartes par jour', unLigne: true, valeur: String(r.nouvellesParJour), inputmode: 'numeric', surSaisie: v => { const n = parseInt(v, 10); if (n >= 0 && n <= 50) regler({ nouvellesParJour: n }); } }),
      h('label', { class: 'coche' }, h('input', { type: 'checkbox', checked: r.masquerAVerifier, onchange: e => regler({ masquerAVerifier: e.target.checked }) }), h('span', {}, 'Masquer ce qui reste à vérifier, dans la mémoire et les fiches'))),
    h('section', {}, h('h2', {}, 'Fiabilité'), h('p', {}, '« Vérifié » veut dire qu\'au moins une source a été ouverte et qu\'elle dit ce qui est affiché. « À vérifier » veut dire que seules vos notes, ou un raisonnement de l\'application, appuient le contenu. Pour un sujet proposé, un duel ou une périodisation, « Vérifié » porte sur les faits, les citations et les thèses citées. La problématique, le plan, la paire ou la césure restent des propositions, et non un corrigé.')));
}
