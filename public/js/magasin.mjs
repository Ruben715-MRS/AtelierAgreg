// Progression locale : tout est en mémoire et recopié dans IndexedDB.
import { fusionner } from './sauvegarde.mjs';

const memoire = new Map();
const attente = new Map();
let base = null, minuterie = null;
let signaler = () => {};

const promesse = req => new Promise((ok, ko) => { req.onsuccess = () => ok(req.result); req.onerror = () => ko(req.error); });

export async function ouvrir(surErreur) {
  signaler = surErreur;
  try {
    const demande = indexedDB.open('atelier-agreg', 1);
    demande.onupgradeneeded = () => demande.result.createObjectStore('donnees', { keyPath: 'id' });
    base = await promesse(demande);
    base.onversionchange = () => base.close();
    for (const e of await promesse(base.transaction('donnees').objectStore('donnees').getAll())) memoire.set(e.id, e);
  } catch (e) { base = null; signaler(e); }
  recuperer();
  addEventListener('pagehide', mettreALAbri);
  document.addEventListener('visibilitychange', () => { if (document.hidden) mettreALAbri(); });
}

// IndexedDB n'a pas toujours le temps d'écrire quand la page se ferme. Ce qui n'est pas encore
// écrit passe donc par localStorage, qui est immédiat, et rejoint la base à l'ouverture suivante.
const ABRI = 'atelier-en-attente';
function mettreALAbri() {
  if (!attente.size) return;
  try { localStorage.setItem(ABRI, JSON.stringify([...attente.values()])); } catch { /* la base reste la voie normale */ }
  vider();
}
function recuperer() {
  try {
    const lot = JSON.parse(localStorage.getItem(ABRI) ?? '[]');
    for (const e of fusionner(tout(), lot)) { memoire.set(e.id, e); attente.set(e.id, e); }
    vider().then(() => { if (!attente.size) localStorage.removeItem(ABRI); });
  } catch { /* abri illisible : la base fait foi */ }
}

export function vider() {
  clearTimeout(minuterie); minuterie = null;
  if (!attente.size) return Promise.resolve();
  if (!base) return Promise.resolve();
  const lot = [...attente.values()];
  return new Promise(fini => {
    try {
      const t = base.transaction('donnees', 'readwrite');
      for (const e of lot) t.objectStore('donnees').put(e);
      t.oncomplete = () => { for (const e of lot) if (attente.get(e.id) === e) attente.delete(e.id); fini(); };
      t.onerror = t.onabort = () => { signaler(t.error); fini(); };
    } catch (e) { signaler(e); fini(); }
  });
}

export function garder(enregistrement, { differe = false } = {}) {
  const e = { ...enregistrement, maj: Date.now() };
  memoire.set(e.id, e); attente.set(e.id, e);
  if (!differe) vider();
  else { clearTimeout(minuterie); minuterie = setTimeout(vider, 500); }
  return e;
}

export const lire = id => { const e = memoire.get(id); return e?.supprime ? undefined : e; };
export const lister = type => [...memoire.values()].filter(e => e.type === type && !e.supprime);
export const tout = () => [...memoire.values()];
// Une trace vide reste, pour qu'un ancien export ne fasse pas revenir ce qui a été supprimé.
export const supprimer = ({ id, type }) => garder({ id, type, supprime: true });

export function importer(enregistrements) {
  const nouveaux = fusionner(tout(), enregistrements);
  for (const e of nouveaux) { memoire.set(e.id, e); attente.set(e.id, e); }
  return vider().then(() => nouveaux.length);
}

export const PAR_DEFAUT = { id: 'reglages', type: 'reglages', nouvellesParJour: 10, masquerAVerifier: false, duree: 20, dernierExport: 0 };
export const reglages = () => ({ ...PAR_DEFAUT, ...lire('reglages') });
export const regler = changements => garder({ ...reglages(), ...changements });
