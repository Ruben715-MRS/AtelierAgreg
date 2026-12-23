import { h, bouton, champ, remplacer, lien } from '../dom.mjs';
import { garder, lire } from '../magasin.mjs';
import { noter, proposer, echeance } from '../repetition.mjs';
import { joursEntre, ajouterJours, enClair } from '../dates.mjs';
import { statut, provenance, textes, explication, avertirExplications } from '../morceaux.mjs';
import { estFaible } from '../bord.mjs';
import { etatMemoire, jour } from './aujourdhui.mjs';

const NOTES = [['rate', 'Raté'], ['partiel', 'Partiel'], ['su', 'Su']];

export function memoire() {
  const m = etatMemoire(), total = m.dues.length + m.nouvelles.length;
  const paquets = [...new Set(m.toutes.map(c => c.paquet))];
  const semaine = Array.from({ length: 7 }, (_, i) => {
    const debut = ajouterJours(Date.now(), i);
    return { debut, n: m.toutes.filter(c => m.etats.has(c.id)).filter(c => { const d = joursEntre(Date.now(), echeance(m.etats.get(c.id))); return i === 0 ? d <= 0 : d === i; }).length };
  });
  const fragiles = m.toutes.filter(c => (m.etats.get(c.id)?.echecs ?? 0) >= 2).sort((a, b) => m.etats.get(b.id).echecs - m.etats.get(a.id).echecs).slice(0, 5);
  return h('div', { class: 'page' },
    h('header', { class: 'titre' }, h('h1', {}, 'Mémoire'), h('p', {}, 'Répondez de vous-même, par écrit ou de tête, avant de voir la correction.')),
    total ? h('div', { class: 'appel' },
      h('p', {}, `${m.dues.length} carte${m.dues.length > 1 ? 's' : ''} à revoir, ${m.nouvelles.length} nouvelle${m.nouvelles.length > 1 ? 's' : ''}`),
      h('a', { class: 'bouton', href: '#/memoire/seance' }, 'Commencer la séance'))
      : h('p', { class: 'note' }, "Rien à revoir aujourd'hui. Vous pouvez apprendre d'avance un paquet ci-dessous."),
    h('section', {}, h('h2', {}, 'Par paquet'), h('ul', { class: 'liste' }, paquets.map(p => {
      const c = m.toutes.filter(x => x.paquet === p), vues = c.filter(x => m.etats.has(x.id)).length;
      return h('li', {}, h('a', { href: `#/memoire/seance/10/${encodeURIComponent(p)}` }, h('strong', {}, p), h('span', { class: 'discret' }, `${vues} vues sur ${c.length}`)));
    })), !paquets.some(p => p.startsWith('Anki')) && h('p', { class: 'aide' }, 'Vos cartes Anki s\'importent depuis les ', lien('réglages', '#/reglages'), '.')),
    m.etats.size > 0 && h('section', {}, h('h2', {}, 'Révisions à venir'), h('table', { class: 'semaine' },
      h('thead', {}, h('tr', {}, semaine.map((s, i) => h('th', { scope: 'col' }, i ? enClair(s.debut, { weekday: 'short' }) : 'Auj.')))),
      h('tbody', {}, h('tr', {}, semaine.map(s => h('td', {}, String(s.n))))))),
    fragiles.length > 0 && h('section', {}, h('h2', {}, 'Cartes qui résistent'), h('ul', { class: 'liste' }, fragiles.map(c => h('li', {},
      h(c.fiche ? 'a' : 'div', c.fiche ? { href: `#/fiche/${c.id}` } : {}, h('span', {}, c.question), h('span', { class: 'discret' }, `Ratée ${m.etats.get(c.id).echecs} fois`)))))));
}

export function seance(max, paquet) {
  const m = etatMemoire();
  let queue = [...m.dues, ...m.nouvelles];
  if (paquet === 'faibles') queue = m.toutes.filter(c => estFaible(m.etats.get(c.id))).sort((a, b) => m.etats.get(a.id).vu - m.etats.get(b.id).vu);
  else if (paquet) {
    const du = c => c.paquet === paquet;
    queue = queue.filter(du);
    if (queue.length < Number(max)) {
      const deja = new Set(queue.map(c => c.id));
      queue.push(...m.toutes.filter(c => du(c) && !m.etats.has(c.id) && !deja.has(c.id)).sort((a, b) => a.priorite - b.priorite));
    }
  }
  if (Number(max)) queue = queue.slice(0, Number(max));
  const bilan = { rate: 0, partiel: 0, su: 0 };
  const page = h('div', { class: 'page seance' });
  let i = 0;

  const fin = () => remplacer(page, h('h1', { tabindex: '-1' }, queue.length ? 'Séance terminée' : 'Rien à revoir'),
    queue.length ? h('p', {}, `${bilan.su} sue${bilan.su > 1 ? 's' : ''}, ${bilan.partiel} partielle${bilan.partiel > 1 ? 's' : ''}, ${bilan.rate} ratée${bilan.rate > 1 ? 's' : ''}. Les cartes ratées reviennent demain.`)
      : h('p', {}, 'Toutes les cartes de ce choix sont à jour.'),
    h('div', { class: 'actions' }, h('a', { class: 'bouton', href: '#/' }, "Revenir au programme du jour"), h('a', { class: 'bouton clair', href: '#/memoire' }, 'Voir la mémoire')));

  function montrer() {
    if (i >= queue.length) { fin(); page.querySelector('h1').focus(); return; }
    const c = queue[i];
    let reponse = '';
    const suite = h('div', {});
    const saisie = champ({ label: 'Votre réponse', lignes: 4, surSaisie: v => { reponse = v; ecrit.disabled = !v.trim(); } });
    const ecrit = bouton('Comparer ma réponse', () => reveler(), '', { disabled: true });
    const avant = h('div', { class: 'actions' }, ecrit, bouton("J'ai répondu de tête", () => reveler(), 'clair'));

    function reveler() {
      avant.remove();
      saisie.querySelector('textarea').readOnly = true;
      if (!reponse.trim()) saisie.remove();
      const coches = new Set();
      const boutons = h('div', { class: 'notes', role: 'group', 'aria-label': 'Votre résultat' });
      const dessinerNotes = () => {
        const conseil = c.attendus && proposer(coches.size, c.attendus.length);
        remplacer(boutons, NOTES.map(([v, t]) => bouton(t, () => enregistrer(v), `note-${v} ${conseil === v ? 'conseil' : ''}`)));
      };
      dessinerNotes();
      remplacer(suite,
        c.attendus ? h('fieldset', { class: 'attendus' }, h('legend', { tabindex: '-1' }, 'Points attendus : cochez ceux que vous aviez'),
          c.attendus.map((a, n) => h('div', { class: 'point' },
            h('label', { class: 'coche' }, h('input', { type: 'checkbox', 'aria-describedby': `explication-${n}`, onchange: e => { e.target.checked ? coches.add(n) : coches.delete(n); dessinerNotes(); } }), h('span', {}, a)),
            explication(c.fiche, n, { id: `explication-${n}` }))), avertirExplications(c.fiche))
          : h('div', { class: 'reponse-anki' }, h('h2', { tabindex: '-1' }, 'Réponse'), h('p', {}, c.reponse), statut(c.statut)),
        c.fiche && h('div', { class: 'corrige' }, textes(c.fiche), provenance(c.fiche)),
        c.attendus && h('p', { class: 'aide' }, 'Le résultat encadré est proposé d\'après vos coches. Vous gardez le dernier mot.'),
        boutons);
      suite.querySelector('[tabindex]').focus({ preventScroll: true });
    }
    function enregistrer(resultat) {
      const etat = lire(`carte:${c.id}`);
      const ancien = etat && { ...etat, id: c.id };
      const neuf = noter(ancien, c.id, resultat, Date.now());
      garder({ ...neuf, id: `carte:${c.id}`, type: 'carte' });
      const j = jour();
      garder({ ...j, cartes: j.cartes + 1, nouvelles: j.nouvelles + (ancien ? 0 : 1) });
      bilan[resultat]++; i++;
      montrer(); scrollTo(0, 0);
      page.querySelector('.question')?.focus({ preventScroll: true });
    }
    remplacer(page,
      h('div', { class: 'seance-tete' }, h('p', { class: 'discret' }, `Carte ${i + 1} sur ${queue.length}`), h('a', { href: '#/memoire' }, 'Arrêter')),
      h('progress', { value: String(i), max: String(queue.length), 'aria-label': `${i} cartes faites sur ${queue.length}` }),
      h('p', { class: 'genre' }, c.fiche ? `${c.paquet}, ${c.genre.toLowerCase()}` : c.paquet),
      h('h1', { class: 'question', tabindex: '-1' }, c.question), saisie, avant, suite);
  }
  montrer();
  return page;
}
