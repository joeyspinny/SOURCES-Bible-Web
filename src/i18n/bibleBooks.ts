export type Lang = 'en' | 'es';

export interface BibleBookI18n {
  id: string;
  enName: string;
  enAbbr: string;
  esName: string;
  esAbbr: string;
}

export const BIBLE_BOOKS_I18N: readonly BibleBookI18n[] = [
  { id: 'genesis', enName: 'Genesis', enAbbr: 'Gen', esName: 'Génesis', esAbbr: 'Gén' },
  { id: 'exodus', enName: 'Exodus', enAbbr: 'Exod', esName: 'Éxodo', esAbbr: 'Éx' },
  { id: 'leviticus', enName: 'Leviticus', enAbbr: 'Lev', esName: 'Levítico', esAbbr: 'Lev' },
  { id: 'numbers', enName: 'Numbers', enAbbr: 'Num', esName: 'Números', esAbbr: 'Núm' },
  { id: 'deuteronomy', enName: 'Deuteronomy', enAbbr: 'Deut', esName: 'Deuteronomio', esAbbr: 'Dt' },
  { id: 'joshua', enName: 'Joshua', enAbbr: 'Josh', esName: 'Josué', esAbbr: 'Jos' },
  { id: 'judges', enName: 'Judges', enAbbr: 'Judg', esName: 'Jueces', esAbbr: 'Jue' },
  { id: 'ruth', enName: 'Ruth', enAbbr: 'Ruth', esName: 'Rut', esAbbr: 'Rut' },
  { id: '1-samuel', enName: '1 Samuel', enAbbr: '1 Sam', esName: '1 Samuel', esAbbr: '1 S' },
  { id: '2-samuel', enName: '2 Samuel', enAbbr: '2 Sam', esName: '2 Samuel', esAbbr: '2 S' },
  { id: '1-kings', enName: '1 Kings', enAbbr: '1 Kgs', esName: '1 Reyes', esAbbr: '1 R' },
  { id: '2-kings', enName: '2 Kings', enAbbr: '2 Kgs', esName: '2 Reyes', esAbbr: '2 R' },
  { id: '1-chronicles', enName: '1 Chronicles', enAbbr: '1 Chr', esName: '1 Crónicas', esAbbr: '1 Cr' },
  { id: '2-chronicles', enName: '2 Chronicles', enAbbr: '2 Chr', esName: '2 Crónicas', esAbbr: '2 Cr' },
  { id: 'ezra', enName: 'Ezra', enAbbr: 'Ezra', esName: 'Esdras', esAbbr: 'Esd' },
  { id: 'nehemiah', enName: 'Nehemiah', enAbbr: 'Neh', esName: 'Nehemías', esAbbr: 'Neh' },
  { id: 'esther', enName: 'Esther', enAbbr: 'Esth', esName: 'Ester', esAbbr: 'Est' },
  { id: 'job', enName: 'Job', enAbbr: 'Job', esName: 'Job', esAbbr: 'Job' },
  { id: 'psalms', enName: 'Psalms', enAbbr: 'Ps', esName: 'Salmos', esAbbr: 'Sal' },
  { id: 'proverbs', enName: 'Proverbs', enAbbr: 'Prov', esName: 'Proverbios', esAbbr: 'Pr' },
  { id: 'ecclesiastes', enName: 'Ecclesiastes', enAbbr: 'Eccl', esName: 'Eclesiastés', esAbbr: 'Ec' },
  { id: 'song-of-solomon', enName: 'Song of Solomon', enAbbr: 'Song', esName: 'Cantar de los Cantares', esAbbr: 'Cnt' },
  { id: 'isaiah', enName: 'Isaiah', enAbbr: 'Isa', esName: 'Isaías', esAbbr: 'Is' },
  { id: 'jeremiah', enName: 'Jeremiah', enAbbr: 'Jer', esName: 'Jeremías', esAbbr: 'Jer' },
  { id: 'lamentations', enName: 'Lamentations', enAbbr: 'Lam', esName: 'Lamentaciones', esAbbr: 'Lm' },
  { id: 'ezekiel', enName: 'Ezekiel', enAbbr: 'Ezek', esName: 'Ezequiel', esAbbr: 'Ez' },
  { id: 'daniel', enName: 'Daniel', enAbbr: 'Dan', esName: 'Daniel', esAbbr: 'Dn' },
  { id: 'hosea', enName: 'Hosea', enAbbr: 'Hos', esName: 'Oseas', esAbbr: 'Os' },
  { id: 'joel', enName: 'Joel', enAbbr: 'Joel', esName: 'Joel', esAbbr: 'Jl' },
  { id: 'amos', enName: 'Amos', enAbbr: 'Amos', esName: 'Amós', esAbbr: 'Am' },
  { id: 'obadiah', enName: 'Obadiah', enAbbr: 'Obad', esName: 'Abdías', esAbbr: 'Abd' },
  { id: 'jonah', enName: 'Jonah', enAbbr: 'Jonah', esName: 'Jonás', esAbbr: 'Jon' },
  { id: 'micah', enName: 'Micah', enAbbr: 'Mic', esName: 'Miqueas', esAbbr: 'Miq' },
  { id: 'nahum', enName: 'Nahum', enAbbr: 'Nah', esName: 'Nahúm', esAbbr: 'Nah' },
  { id: 'habakkuk', enName: 'Habakkuk', enAbbr: 'Hab', esName: 'Habacuc', esAbbr: 'Hab' },
  { id: 'zephaniah', enName: 'Zephaniah', enAbbr: 'Zeph', esName: 'Sofonías', esAbbr: 'Sof' },
  { id: 'haggai', enName: 'Haggai', enAbbr: 'Hag', esName: 'Hageo', esAbbr: 'Hag' },
  { id: 'zechariah', enName: 'Zechariah', enAbbr: 'Zech', esName: 'Zacarías', esAbbr: 'Zac' },
  { id: 'malachi', enName: 'Malachi', enAbbr: 'Mal', esName: 'Malaquías', esAbbr: 'Mal' },
  { id: 'matthew', enName: 'Matthew', enAbbr: 'Matt', esName: 'Mateo', esAbbr: 'Mt' },
  { id: 'mark', enName: 'Mark', enAbbr: 'Mark', esName: 'Marcos', esAbbr: 'Mr' },
  { id: 'luke', enName: 'Luke', enAbbr: 'Luke', esName: 'Lucas', esAbbr: 'Lc' },
  { id: 'john', enName: 'John', enAbbr: 'John', esName: 'Juan', esAbbr: 'Jn' },
  { id: 'acts', enName: 'Acts', enAbbr: 'Acts', esName: 'Hechos', esAbbr: 'Hch' },
  { id: 'romans', enName: 'Romans', enAbbr: 'Rom', esName: 'Romanos', esAbbr: 'Ro' },
  { id: '1-corinthians', enName: '1 Corinthians', enAbbr: '1 Cor', esName: '1 Corintios', esAbbr: '1 Co' },
  { id: '2-corinthians', enName: '2 Corinthians', enAbbr: '2 Cor', esName: '2 Corintios', esAbbr: '2 Co' },
  { id: 'galatians', enName: 'Galatians', enAbbr: 'Gal', esName: 'Gálatas', esAbbr: 'Gá' },
  { id: 'ephesians', enName: 'Ephesians', enAbbr: 'Eph', esName: 'Efesios', esAbbr: 'Ef' },
  { id: 'philippians', enName: 'Philippians', enAbbr: 'Phil', esName: 'Filipenses', esAbbr: 'Fil' },
  { id: 'colossians', enName: 'Colossians', enAbbr: 'Col', esName: 'Colosenses', esAbbr: 'Col' },
  { id: '1-thessalonians', enName: '1 Thessalonians', enAbbr: '1 Thess', esName: '1 Tesalonicenses', esAbbr: '1 Ts' },
  { id: '2-thessalonians', enName: '2 Thessalonians', enAbbr: '2 Thess', esName: '2 Tesalonicenses', esAbbr: '2 Ts' },
  { id: '1-timothy', enName: '1 Timothy', enAbbr: '1 Tim', esName: '1 Timoteo', esAbbr: '1 Ti' },
  { id: '2-timothy', enName: '2 Timothy', enAbbr: '2 Tim', esName: '2 Timoteo', esAbbr: '2 Ti' },
  { id: 'titus', enName: 'Titus', enAbbr: 'Titus', esName: 'Tito', esAbbr: 'Tit' },
  { id: 'philemon', enName: 'Philemon', enAbbr: 'Phlm', esName: 'Filemón', esAbbr: 'Flm' },
  { id: 'hebrews', enName: 'Hebrews', enAbbr: 'Heb', esName: 'Hebreos', esAbbr: 'Heb' },
  { id: 'james', enName: 'James', enAbbr: 'Jas', esName: 'Santiago', esAbbr: 'Stg' },
  { id: '1-peter', enName: '1 Peter', enAbbr: '1 Pet', esName: '1 Pedro', esAbbr: '1 P' },
  { id: '2-peter', enName: '2 Peter', enAbbr: '2 Pet', esName: '2 Pedro', esAbbr: '2 P' },
  { id: '1-john', enName: '1 John', enAbbr: '1 John', esName: '1 Juan', esAbbr: '1 Jn' },
  { id: '2-john', enName: '2 John', enAbbr: '2 John', esName: '2 Juan', esAbbr: '2 Jn' },
  { id: '3-john', enName: '3 John', enAbbr: '3 John', esName: '3 Juan', esAbbr: '3 Jn' },
  { id: 'jude', enName: 'Jude', enAbbr: 'Jude', esName: 'Judas', esAbbr: 'Jud' },
  { id: 'revelation', enName: 'Revelation', enAbbr: 'Rev', esName: 'Apocalipsis', esAbbr: 'Ap' },
];

const BY_KEY = new Map<string, BibleBookI18n>();
for (const entry of BIBLE_BOOKS_I18N) {
  BY_KEY.set(entry.id.toLowerCase(), entry);
  BY_KEY.set(entry.enName.toLowerCase(), entry);
  BY_KEY.set(entry.enAbbr.toLowerCase(), entry);
  BY_KEY.set(entry.esName.toLowerCase(), entry);
  BY_KEY.set(entry.esAbbr.toLowerCase(), entry);
}

export const BIBLE_BOOK_ES_BY_ID: Record<string, { name: string; abbr: string }> = Object.fromEntries(
  BIBLE_BOOKS_I18N.map((b) => [b.id, { name: b.esName, abbr: b.esAbbr }]),
);

export const BIBLE_BOOK_ES_BY_NAME: Record<string, { name: string; abbr: string }> = Object.fromEntries(
  BIBLE_BOOKS_I18N.map((b) => [b.enName, { name: b.esName, abbr: b.esAbbr }]),
);

export function localizeBookName(idOrName: string, lang: Lang): string {
  if (!idOrName) return idOrName;
  const entry = BY_KEY.get(idOrName.trim().toLowerCase());
  if (!entry) return idOrName;
  return lang === 'es' ? entry.esName : entry.enName;
}

export function localizeBookAbbr(idOrAbbr: string, lang: Lang): string {
  if (!idOrAbbr) return idOrAbbr;
  const entry = BY_KEY.get(idOrAbbr.trim().toLowerCase());
  if (!entry) return idOrAbbr;
  return lang === 'es' ? entry.esAbbr : entry.enAbbr;
}

const CATEGORY_ES: Record<string, string> = {
  Pentateuch: 'Pentateuco',
  Historical: 'Históricos',
  'Wisdom & Poetry': 'Sabiduría y Poesía',
  'Major Prophets': 'Profetas Mayores',
  'Minor Prophets': 'Profetas Menores',
  Gospels: 'Evangelios',
  Acts: 'Hechos',
  'Pauline Epistles': 'Epístolas Paulinas',
  'General Epistles': 'Epístolas Generales',
  Apocalyptic: 'Apocalíptico',
};

const CATEGORY_EN: Record<string, string> = Object.fromEntries(
  Object.entries(CATEGORY_ES).map(([en, es]) => [es.toLowerCase(), en]),
);

export function localizeCategory(cat: string, lang: Lang): string {
  if (!cat) return cat;
  const trimmed = cat.trim();
  if (lang === 'es') {
    return CATEGORY_ES[trimmed] ?? trimmed;
  }
  return CATEGORY_EN[trimmed.toLowerCase()] ?? trimmed;
}

const TESTAMENT_ES: Record<string, string> = {
  OT: 'AT',
  NT: 'NT',
  'Old Testament': 'Antiguo Testamento',
  'New Testament': 'Nuevo Testamento',
};

const TESTAMENT_EN: Record<string, string> = {
  at: 'OT',
  nt: 'NT',
  'antiguo testamento': 'Old Testament',
  'nuevo testamento': 'New Testament',
};

export function localizeTestament(t: string, lang: Lang): string {
  if (!t) return t;
  const trimmed = t.trim();
  if (lang === 'es') {
    return TESTAMENT_ES[trimmed] ?? TESTAMENT_ES[trimmed.toUpperCase()] ?? trimmed;
  }
  return TESTAMENT_EN[trimmed.toLowerCase()] ?? trimmed;
}

const TRADITION_ES: Record<string, string> = {
  pre_dss_hebrew: 'Hebreo pre-Qumrán',
  dead_sea_scrolls: 'Rollos del Mar Muerto',
  septuagint: 'Septuaginta (LXX)',
  samaritan_pentateuch: 'Pentateuco Samaritano',
  syriac_peshitta: 'Peshitta Siríaca',
  latin_vulgate: 'Vulgata Latina',
  masoretic: 'Texto Masorético',
  nt_papyri: 'Papiros del NT',
  alexandrian_uncials: 'Unciales Alejandrinos',
  byzantine_western: 'Bizantino y Occidental',
  'Pre-DSS Hebrew': 'Hebreo pre-Qumrán',
  'Dead Sea Scrolls': 'Rollos del Mar Muerto',
  Septuagint: 'Septuaginta (LXX)',
  'Samaritan Pentateuch': 'Pentateuco Samaritano',
  'Syriac Peshitta': 'Peshitta Siríaca',
  'Latin Vulgate': 'Vulgata Latina',
  'Masoretic Text': 'Texto Masorético',
  'NT Papyri': 'Papiros del NT',
  'Alexandrian Uncials': 'Unciales Alejandrinos',
  'Byzantine & Western': 'Bizantino y Occidental',
};

export function localizeTradition(trad: string, lang: Lang): string {
  if (!trad) return trad;
  const trimmed = trad.trim();
  if (lang === 'es') {
    return TRADITION_ES[trimmed] ?? TRADITION_ES[trimmed.toLowerCase()] ?? trimmed;
  }
  return trimmed;
}

const LANGUAGE_ES: Record<string, string> = {
  'Biblical Hebrew': 'Hebreo bíblico',
  Hebrew: 'Hebreo',
  'Biblical Aramaic': 'Arameo bíblico',
  Aramaic: 'Arameo',
  'Biblical Hebrew & Biblical Aramaic': 'Hebreo bíblico y arameo bíblico',
  'Jewish Literary Aramaic': 'Arameo literario judío',
  'Koine Greek': 'Griego koiné',
  Greek: 'Griego',
  'Koine Greek (LXX)': 'Griego koiné (LXX)',
  'Koine Greek (LXX OT + NT)': 'Griego koiné (LXX AT + NT)',
  'Koine Greek (with Hebrew Tetragrammaton)': 'Griego koiné (con tetragramatón hebreo)',
  'Koine Greek & Old Latin (diglot)': 'Griego koiné y latín antiguo (diglota)',
  'Samaritan Hebrew': 'Hebreo samaritano',
  'Classical Syriac': 'Siríaco clásico',
  Syriac: 'Siríaco',
  'Syriac / Latin (Versions)': 'Siríaco / Latín (versiones)',
  'Latin (Vulgate)': 'Latín (Vulgata)',
  Latin: 'Latín',
  English: 'Inglés',
  Spanish: 'Español',
};

export function localizeLanguageName(name: string, lang: Lang): string {
  if (!name) return name;
  const trimmed = name.trim();
  if (lang === 'es') {
    return LANGUAGE_ES[trimmed] ?? trimmed;
  }
  return trimmed;
}
