import { h, segments, remplacer, lien } from '../dom.mjs';
import { contenu, cartes } from '../contenu.mjs';
import { lister, reglages, regler, lire, garder } from '../magasin.mjs';
import { programme } from '../programme.mjs';
import { file } from '../repetition.mjs';
import { joursEntre, depuisCle, ECRIT, cleJour, enClair } from '../dates.mjs';
import { progression } from '../morceaux.mjs';

export const jour = () => { const id = `jour:${cleJour(Date.now())}`; return { id, type: 'jour', cartes: 0, nouvelles: 0, faits: [], ...lire(id) }; };

export function etatMemoire() {
  const r = reglages();
  const toutes = cartes(lister('anki'), r);
  const etats = new Map(lister('carte').map(c => [c.id.slice(6), { ...c, id: c.id.slice(6) }]));
  return { toutes, etats, ...file(toutes, etats, { maintenant: Date.now(), nouvellesMax: r.nouvellesParJour, dejaNouvelles: jour().nouvelles }) };
}

export function aujourdhui() {
  const reste = joursEntre(Date.now(), depuisCle(ECRIT));
  const m = etatMemoire(), travaux = lister('travail');
  const liste = h('ol', { class: 'programme' });
  const dessiner = () => {
    const j = jour();
    const blocs = programme({ minutes: reglages().duree, dues: m.dues.length, nouvelles: m.nouvelles.length, sujets: contenu.sujets, travaux, duels: contenu.duels, duelsFaits: lister('duel') });
    remplacer(liste, blocs.map(b => {
      const fait = j.faits.includes(b.id);
      return h('li', { class: fait ? 'fait' : '' },
        h('a', { href: b.lien }, h('span', { class: 'duree' }, `${b.minutes} min`), h('strong', {}, b.titre), h('span', {}, b.detail), b.but && h('span', { class: 'discret' }, b.but)),
        h('label', { class: 'coche' }, h('input', { type: 'checkbox', checked: fait, onchange: e => { garder({ ...jour(), faits: e.target.checked ? [...jour().faits, b.id] : jour().faits.filter(x => x !== b.id) }); dessiner(); } }), h('span', {}, 'Fait')));
    }));
  };
  dessiner();

  const sante = m.toutes.filter(c => c.paquet === 'Santé');
  const vues = sante.filter(c => m.etats.has(c.id)).length, solides = sante.filter(c => (m.etats.get(c.id)?.boite ?? 0) >= 4).length;
  const sujets = contenu.sujets.filter(s => s.epreuve === 'composition');
  const travailles = new Set(travaux.map(w => w.sujetId)).size;
  const r = reglages(), aDesDonnees = m.etats.size + travaux.length > 0;
  const depuis = r.dernierExport ? joursEntre(r.dernierExport, Date.now()) : null;

  return h('div', { class: 'page' },
    h('header', { class: 'titre' },
      h('p', { class: 'discret' }, enClair(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })),
      h('h1', {}, "Aujourd'hui"),
      reste > 0 && h('p', { class: 'reste' }, h('strong', {}, `${reste} jour${reste > 1 ? 's' : ''}`), ` avant le début des écrits, le ${enClair(depuisCle(ECRIT))}`)),
    segments({ legende: 'Temps disponible', options: [[20, '20 min'], [45, '45 min'], [90, '1 h 30']], valeur: r.duree, surChoix: v => { regler({ duree: v }); dessiner(); } }),
    liste,
    aDesDonnees && (depuis === null || depuis >= 7) && h('p', { class: 'note' },
      depuis === null ? "Votre travail n'existe que sur cet appareil. " : `Dernière sauvegarde il y a ${depuis} jours. `, lien('Exporter une sauvegarde', '#/reglages')),
    h('section', {}, h('h2', {}, 'Géographies de la santé'),
      progression(vues, sante.length, `${vues} cartes vues sur ${sante.length}, dont ${solides} bien ancrées`),
      progression(travailles, sujets.length, `${travailles} sujet${travailles > 1 ? 's' : ''} travaillé${travailles > 1 ? 's' : ''} sur ${sujets.length}`)));
}
