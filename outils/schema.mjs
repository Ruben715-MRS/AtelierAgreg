// Petit validateur : le sous-ensemble de JSON Schema utilisé dans schemas/.
// Un mot-clé inconnu est une erreur, pour ne jamais croire valider ce qui ne l'est pas.
const CONNUS = new Set(['$schema', 'title', 'type', 'required', 'properties', 'additionalProperties',
  'items', 'minItems', 'enum', 'pattern', 'minLength']);

const estType = {
  object: v => v !== null && typeof v === 'object' && !Array.isArray(v),
  array: Array.isArray,
  string: v => typeof v === 'string',
  integer: Number.isInteger,
  number: Number.isFinite,
  boolean: v => typeof v === 'boolean',
};

export function controler(valeur, schema, chemin = '$') {
  for (const cle of Object.keys(schema)) {
    if (!CONNUS.has(cle)) throw new Error(`Mot-clé de schéma non géré : ${cle}`);
  }
  if (schema.type && !estType[schema.type](valeur)) return [`${chemin} : type attendu ${schema.type}`];
  const erreurs = [];
  if (schema.enum && !schema.enum.includes(valeur)) erreurs.push(`${chemin} : valeur « ${valeur} » non admise`);
  if (typeof valeur === 'string') {
    if (schema.minLength && valeur.trim().length < schema.minLength) erreurs.push(`${chemin} : texte vide`);
    if (schema.pattern && !new RegExp(schema.pattern).test(valeur)) erreurs.push(`${chemin} : « ${valeur} » ne suit pas ${schema.pattern}`);
  }
  if (Array.isArray(valeur)) {
    if (schema.minItems && valeur.length < schema.minItems) erreurs.push(`${chemin} : au moins ${schema.minItems} élément(s)`);
    if (schema.items) valeur.forEach((v, i) => erreurs.push(...controler(v, schema.items, `${chemin}[${v?.id ?? i}]`)));
  } else if (estType.object(valeur)) {
    for (const cle of schema.required ?? []) if (!(cle in valeur)) erreurs.push(`${chemin} : « ${cle} » manque`);
    for (const [cle, v] of Object.entries(valeur)) {
      const sous = schema.properties?.[cle];
      if (sous) erreurs.push(...controler(v, sous, `${chemin}.${cle}`));
      else if (schema.additionalProperties === false) erreurs.push(`${chemin} : « ${cle} » n'est pas prévu`);
    }
  }
  return erreurs;
}
