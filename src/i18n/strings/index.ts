// Auto-merges every dictionary file in this folder (except index.ts).
// Each file must `export default { en: {...}, es: {...} }`.
type Dict = Record<string, string>;
type Module = { default?: { en?: Dict; es?: Dict } };

const modules = import.meta.glob<Module>(['./*.ts', '!./index.ts'], { eager: true });

const dictionaries: { en: Dict; es: Dict } = { en: {}, es: {} };
for (const path of Object.keys(modules).sort()) {
  const d = modules[path].default;
  if (!d) continue;
  Object.assign(dictionaries.en, d.en ?? {});
  Object.assign(dictionaries.es, d.es ?? {});
}

export default dictionaries;
