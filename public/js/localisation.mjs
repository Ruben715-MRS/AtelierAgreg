// Placer des lieux de mémoire. Sans dépendance au navigateur.
import { hacher } from './repetition.mjs';

// La carte du Pacifique franchit la ligne de changement de date : ses longitudes se comptent depuis son bord ouest.
export const projeter = (c, { lon, lat }) => ({ x: (c.ouest > 100 ? (lon - c.ouest + 360) % 360 : lon - c.ouest) * c.kx, y: (c.nord - lat) * c.ky });
export const situer = (c, { x, y }) => ({ lon: ((c.ouest + x / c.kx + 540) % 360) - 180, lat: c.nord - y / c.ky });
export const dansLaCarte = (c, lieu) => { const { x, y } = projeter(c, lieu); return x >= 0 && x <= c.largeur && y >= 0 && y <= c.hauteur; };

export function distance(a, b) {
  const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Les lieux jamais vus, puis les moins réussis. Un lieu su ne revient qu'à la fin.
export function tirerLieux(lieux, passes, nombre = 8) {
  const bilan = l => ({ justes: passes.filter(p => p.justes.includes(l.id)).length, vues: passes.filter(p => p.vues.includes(l.id)).length });
  return lieux.map(l => ({ l, h: hacher(l.id), ...bilan(l) })).sort((a, b) => a.justes - b.justes || a.vues - b.vues || a.h - b.h).slice(0, nombre).map(x => x.l);
}

export function corrigerLieux(carte, lieux, points) {
  return lieux.map(l => {
    const p = points[l.id], km = p ? distance(situer(carte, p), l) : null;
    return { l, km: km === null ? null : Math.round(km), juste: km !== null && km <= carte.juste };
  });
}
// Une distance touchée au doigt n'est pas précise au kilomètre.
export const arrondir = km => { const pas = km < 100 ? 10 : km < 1000 ? 50 : 100; return Math.max(pas, Math.round(km / pas) * pas); };
