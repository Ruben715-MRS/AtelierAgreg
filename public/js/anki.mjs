import { hacher } from './repetition.mjs';

const ENTITES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

// Le HTML d'Anki devient du texte pur : rien n'est jamais injecté dans la page.
export function enTexte(html) {
  return html
    .replace(/<br\s*\/?>|<\/(div|p|li)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (tout, e) => {
      if (e[0] !== '#') return ENTITES[e.toLowerCase()] ?? tout;
      const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : tout;
    })
    .replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();
}

function lignes(texte, sep) {
  const sortie = []; let ligne = [], champ = '', cite = false;
  const finir = () => { ligne.push(champ); champ = ''; };
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (cite) {
      if (c === '"' && texte[i + 1] === '"') { champ += '"'; i++; }
      else if (c === '"') cite = false;
      else champ += c;
    } else if (c === '"' && champ === '') cite = true;
    else if (c === sep) finir();
    else if (c === '\n') { finir(); sortie.push(ligne); ligne = []; }
    else champ += c;
  }
  if (champ || ligne.length) { finir(); sortie.push(ligne); }
  return sortie;
}

const SEPARATEURS = { tab: '\t', comma: ',', semicolon: ';', pipe: '|', space: ' ' };

export function lireAnki(brut) {
  const texte = brut.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const entete = {};
  let debut = 0;
  while (texte[debut] === '#') {
    const fin = texte.indexOf('\n', debut) < 0 ? texte.length : texte.indexOf('\n', debut);
    const [cle, ...reste] = texte.slice(debut + 1, fin).split(':');
    entete[cle.trim().toLowerCase()] = reste.join(':').trim();
    debut = fin + 1;
  }
  const sep = SEPARATEURS[(entete.separator ?? 'tab').toLowerCase()] ?? entete.separator;
  const colPaquet = Number(entete['deck column'] ?? 0), colTags = Number(entete['tags column'] ?? 0);
  const reservees = new Set([colPaquet, colTags, Number(entete['notetype column'] ?? 0), Number(entete['guid column'] ?? 0)]);
  const cartes = new Map(); let ignorees = 0;
  for (const l of lignes(texte.slice(debut), sep)) {
    if (l.every(c => !c.trim())) continue;
    const champs = l.filter((_, i) => !reservees.has(i + 1)).map(enTexte);
    const [question, reponse] = champs;
    if (!question || !reponse) { ignorees++; continue; }
    const paquet = (colPaquet ? l[colPaquet - 1] : entete.deck ?? 'Import Anki').split('::').pop().trim() || 'Import Anki';
    const id = `anki:${hacher(`${paquet}|${question}`).toString(36)}`;
    if (cartes.has(id)) { ignorees++; continue; }
    cartes.set(id, { id, type: 'anki', paquet, question, reponse });
  }
  return { cartes: [...cartes.values()], ignorees };
}
