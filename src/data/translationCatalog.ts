export type TranslationProviderKind =
  | 'helloao'
  | 'labs_bible'
  | 'esv_server';

export type TranslationCategory =
  | 'Primary'
  | 'Modern & Literal'
  | 'Historical & Ancient Witness'
  | 'Español';

export interface TranslationCatalogEntry {
  id: string;
  name: string;
  shortName: string;
  provider: TranslationProviderKind;
  upstreamId: string;
  license: string;
  description: string;
  fullText: boolean;
  category: TranslationCategory;
  attributionRequired: boolean;
  attributionText: string;
  licenseUrl?: string;
  otOnly?: boolean;
  psalmNumberingNote?: string;
  nonCommercialOnly?: boolean;
  year?: number;
}

export interface BookApiMeta {
  order: number;
  testament: 'OT' | 'NT';
  usfm: string;
  netName: string;
  esvName: string;
  chapters: number;
  verses: number;
}

export const CANONICAL_BOOK_META: Record<string, BookApiMeta> = {
  genesis: { order: 1, testament: 'OT', usfm: 'GEN', netName: 'Genesis', esvName: 'Genesis', chapters: 50, verses: 1533 },
  exodus: { order: 2, testament: 'OT', usfm: 'EXO', netName: 'Exodus', esvName: 'Exodus', chapters: 40, verses: 1213 },
  leviticus: { order: 3, testament: 'OT', usfm: 'LEV', netName: 'Leviticus', esvName: 'Leviticus', chapters: 27, verses: 859 },
  numbers: { order: 4, testament: 'OT', usfm: 'NUM', netName: 'Numbers', esvName: 'Numbers', chapters: 36, verses: 1288 },
  deuteronomy: { order: 5, testament: 'OT', usfm: 'DEU', netName: 'Deuteronomy', esvName: 'Deuteronomy', chapters: 34, verses: 959 },
  joshua: { order: 6, testament: 'OT', usfm: 'JOS', netName: 'Joshua', esvName: 'Joshua', chapters: 24, verses: 658 },
  judges: { order: 7, testament: 'OT', usfm: 'JDG', netName: 'Judges', esvName: 'Judges', chapters: 21, verses: 618 },
  ruth: { order: 8, testament: 'OT', usfm: 'RUT', netName: 'Ruth', esvName: 'Ruth', chapters: 4, verses: 85 },
  '1-samuel': { order: 9, testament: 'OT', usfm: '1SA', netName: '1 Samuel', esvName: '1 Samuel', chapters: 31, verses: 810 },
  '2-samuel': { order: 10, testament: 'OT', usfm: '2SA', netName: '2 Samuel', esvName: '2 Samuel', chapters: 24, verses: 695 },
  '1-kings': { order: 11, testament: 'OT', usfm: '1KI', netName: '1 Kings', esvName: '1 Kings', chapters: 22, verses: 816 },
  '2-kings': { order: 12, testament: 'OT', usfm: '2KI', netName: '2 Kings', esvName: '2 Kings', chapters: 25, verses: 719 },
  '1-chronicles': { order: 13, testament: 'OT', usfm: '1CH', netName: '1 Chronicles', esvName: '1 Chronicles', chapters: 29, verses: 942 },
  '2-chronicles': { order: 14, testament: 'OT', usfm: '2CH', netName: '2 Chronicles', esvName: '2 Chronicles', chapters: 36, verses: 822 },
  ezra: { order: 15, testament: 'OT', usfm: 'EZR', netName: 'Ezra', esvName: 'Ezra', chapters: 10, verses: 280 },
  nehemiah: { order: 16, testament: 'OT', usfm: 'NEH', netName: 'Nehemiah', esvName: 'Nehemiah', chapters: 13, verses: 406 },
  esther: { order: 17, testament: 'OT', usfm: 'EST', netName: 'Esther', esvName: 'Esther', chapters: 10, verses: 167 },
  job: { order: 18, testament: 'OT', usfm: 'JOB', netName: 'Job', esvName: 'Job', chapters: 42, verses: 1070 },
  psalms: { order: 19, testament: 'OT', usfm: 'PSA', netName: 'Psalms', esvName: 'Psalms', chapters: 150, verses: 2461 },
  proverbs: { order: 20, testament: 'OT', usfm: 'PRO', netName: 'Proverbs', esvName: 'Proverbs', chapters: 31, verses: 915 },
  ecclesiastes: { order: 21, testament: 'OT', usfm: 'ECC', netName: 'Ecclesiastes', esvName: 'Ecclesiastes', chapters: 12, verses: 222 },
  'song-of-solomon': { order: 22, testament: 'OT', usfm: 'SNG', netName: 'Song of Solomon', esvName: 'Song of Solomon', chapters: 8, verses: 117 },
  isaiah: { order: 23, testament: 'OT', usfm: 'ISA', netName: 'Isaiah', esvName: 'Isaiah', chapters: 66, verses: 1292 },
  jeremiah: { order: 24, testament: 'OT', usfm: 'JER', netName: 'Jeremiah', esvName: 'Jeremiah', chapters: 52, verses: 1364 },
  lamentations: { order: 25, testament: 'OT', usfm: 'LAM', netName: 'Lamentations', esvName: 'Lamentations', chapters: 5, verses: 154 },
  ezekiel: { order: 26, testament: 'OT', usfm: 'EZK', netName: 'Ezekiel', esvName: 'Ezekiel', chapters: 48, verses: 1273 },
  daniel: { order: 27, testament: 'OT', usfm: 'DAN', netName: 'Daniel', esvName: 'Daniel', chapters: 12, verses: 357 },
  hosea: { order: 28, testament: 'OT', usfm: 'HOS', netName: 'Hosea', esvName: 'Hosea', chapters: 14, verses: 197 },
  joel: { order: 29, testament: 'OT', usfm: 'JOL', netName: 'Joel', esvName: 'Joel', chapters: 3, verses: 73 },
  amos: { order: 30, testament: 'OT', usfm: 'AMO', netName: 'Amos', esvName: 'Amos', chapters: 9, verses: 146 },
  obadiah: { order: 31, testament: 'OT', usfm: 'OBA', netName: 'Obadiah', esvName: 'Obadiah', chapters: 1, verses: 21 },
  jonah: { order: 32, testament: 'OT', usfm: 'JON', netName: 'Jonah', esvName: 'Jonah', chapters: 4, verses: 48 },
  micah: { order: 33, testament: 'OT', usfm: 'MIC', netName: 'Micah', esvName: 'Micah', chapters: 7, verses: 105 },
  nahum: { order: 34, testament: 'OT', usfm: 'NAM', netName: 'Nahum', esvName: 'Nahum', chapters: 3, verses: 47 },
  habakkuk: { order: 35, testament: 'OT', usfm: 'HAB', netName: 'Habakkuk', esvName: 'Habakkuk', chapters: 3, verses: 56 },
  zephaniah: { order: 36, testament: 'OT', usfm: 'ZEP', netName: 'Zephaniah', esvName: 'Zephaniah', chapters: 3, verses: 53 },
  haggai: { order: 37, testament: 'OT', usfm: 'HAG', netName: 'Haggai', esvName: 'Haggai', chapters: 2, verses: 38 },
  zechariah: { order: 38, testament: 'OT', usfm: 'ZEC', netName: 'Zechariah', esvName: 'Zechariah', chapters: 14, verses: 211 },
  malachi: { order: 39, testament: 'OT', usfm: 'MAL', netName: 'Malachi', esvName: 'Malachi', chapters: 4, verses: 55 },
  matthew: { order: 40, testament: 'NT', usfm: 'MAT', netName: 'Matthew', esvName: 'Matthew', chapters: 28, verses: 1071 },
  mark: { order: 41, testament: 'NT', usfm: 'MRK', netName: 'Mark', esvName: 'Mark', chapters: 16, verses: 678 },
  luke: { order: 42, testament: 'NT', usfm: 'LUK', netName: 'Luke', esvName: 'Luke', chapters: 24, verses: 1151 },
  john: { order: 43, testament: 'NT', usfm: 'JHN', netName: 'John', esvName: 'John', chapters: 21, verses: 879 },
  acts: { order: 44, testament: 'NT', usfm: 'ACT', netName: 'Acts', esvName: 'Acts', chapters: 28, verses: 1007 },
  romans: { order: 45, testament: 'NT', usfm: 'ROM', netName: 'Romans', esvName: 'Romans', chapters: 16, verses: 433 },
  '1-corinthians': { order: 46, testament: 'NT', usfm: '1CO', netName: '1 Corinthians', esvName: '1 Corinthians', chapters: 16, verses: 437 },
  '2-corinthians': { order: 47, testament: 'NT', usfm: '2CO', netName: '2 Corinthians', esvName: '2 Corinthians', chapters: 13, verses: 257 },
  galatians: { order: 48, testament: 'NT', usfm: 'GAL', netName: 'Galatians', esvName: 'Galatians', chapters: 6, verses: 149 },
  ephesians: { order: 49, testament: 'NT', usfm: 'EPH', netName: 'Ephesians', esvName: 'Ephesians', chapters: 6, verses: 155 },
  philippians: { order: 50, testament: 'NT', usfm: 'PHP', netName: 'Philippians', esvName: 'Philippians', chapters: 4, verses: 104 },
  colossians: { order: 51, testament: 'NT', usfm: 'COL', netName: 'Colossians', esvName: 'Colossians', chapters: 4, verses: 95 },
  '1-thessalonians': { order: 52, testament: 'NT', usfm: '1TH', netName: '1 Thessalonians', esvName: '1 Thessalonians', chapters: 5, verses: 89 },
  '2-thessalonians': { order: 53, testament: 'NT', usfm: '2TH', netName: '2 Thessalonians', esvName: '2 Thessalonians', chapters: 3, verses: 47 },
  '1-timothy': { order: 54, testament: 'NT', usfm: '1TI', netName: '1 Timothy', esvName: '1 Timothy', chapters: 6, verses: 113 },
  '2-timothy': { order: 55, testament: 'NT', usfm: '2TI', netName: '2 Timothy', esvName: '2 Timothy', chapters: 4, verses: 83 },
  titus: { order: 56, testament: 'NT', usfm: 'TIT', netName: 'Titus', esvName: 'Titus', chapters: 3, verses: 46 },
  philemon: { order: 57, testament: 'NT', usfm: 'PHM', netName: 'Philemon', esvName: 'Philemon', chapters: 1, verses: 25 },
  hebrews: { order: 58, testament: 'NT', usfm: 'HEB', netName: 'Hebrews', esvName: 'Hebrews', chapters: 13, verses: 303 },
  james: { order: 59, testament: 'NT', usfm: 'JAS', netName: 'James', esvName: 'James', chapters: 5, verses: 108 },
  '1-peter': { order: 60, testament: 'NT', usfm: '1PE', netName: '1 Peter', esvName: '1 Peter', chapters: 5, verses: 105 },
  '2-peter': { order: 61, testament: 'NT', usfm: '2PE', netName: '2 Peter', esvName: '2 Peter', chapters: 3, verses: 61 },
  '1-john': { order: 62, testament: 'NT', usfm: '1JN', netName: '1 John', esvName: '1 John', chapters: 5, verses: 105 },
  '2-john': { order: 63, testament: 'NT', usfm: '2JN', netName: '2 John', esvName: '2 John', chapters: 1, verses: 13 },
  '3-john': { order: 64, testament: 'NT', usfm: '3JN', netName: '3 John', esvName: '3 John', chapters: 1, verses: 14 },
  jude: { order: 65, testament: 'NT', usfm: 'JUD', netName: 'Jude', esvName: 'Jude', chapters: 1, verses: 25 },
  revelation: { order: 66, testament: 'NT', usfm: 'REV', netName: 'Revelation', esvName: 'Revelation', chapters: 22, verses: 404 },
};

export function getBookApiMeta(bookId: string | null | undefined): BookApiMeta | null {
  if (!bookId) return null;
  return CANONICAL_BOOK_META[bookId.trim().toLowerCase()] ?? null;
}

export const ONE_CHAPTER_BOOK_IDS = new Set<string>([
  'obadiah',
  'philemon',
  '2-john',
  '3-john',
  'jude',
]);

export const NET_NONCOMMERCIAL_ENABLED =
  import.meta.env.VITE_ENABLE_NET_NONCOMMERCIAL !== 'false';

export const ESV_CATALOG_COPYRIGHT =
  'Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved. (www.esv.org)';

const BASE_TRANSLATION_CATALOG: TranslationCatalogEntry[] = [
  {
    id: 'esv',
    name: 'English Standard Version (ESV)',
    shortName: 'ESV',
    provider: 'esv_server',
    upstreamId: 'ESV',
    license: 'Crossway Non-Commercial Live',
    description:
      'Fetched live on demand via /api/esv (zero persistent scripture caching; ≤500 verses, ≤50% per book).',
    fullText: true,
    category: 'Primary',
    attributionRequired: true,
    attributionText: ESV_CATALOG_COPYRIGHT,
    licenseUrl: 'https://www.esv.org',
    nonCommercialOnly: true,
    year: 2001,
  },
  {
    id: 'bsb',
    name: 'Berean Standard Bible (BSB)',
    shortName: 'BSB',
    provider: 'helloao',
    upstreamId: 'BSB',
    license: 'Public Domain (CC0)',
    description:
      'Modern, transparent English translation based on the critical Hebrew & Greek texts, fetched live via HelloAO.',
    fullText: true,
    category: 'Primary',
    attributionRequired: false,
    attributionText:
      'Berean Standard Bible (BSB) · Public Domain (CC0 1.0) · Live via HelloAO Free Use Bible API.',
    licenseUrl: 'https://berean.bible/',
    year: 2023,
  },
  {
    id: 'web',
    name: 'World English Bible (WEB)',
    shortName: 'WEB',
    provider: 'helloao',
    upstreamId: 'ENGWEBP',
    license: 'Public Domain',
    description:
      'Modern public-domain update of the 1901 ASV, fetched live via HelloAO.',
    fullText: true,
    category: 'Primary',
    attributionRequired: false,
    attributionText:
      'World English Bible (WEB) · Public Domain · Live via HelloAO Free Use Bible API.',
    licenseUrl: 'https://ebible.org/Scriptures/details.php?id=engwebp',
    year: 2000,
  },
  {
    id: 'ylt',
    name: "Young's Literal Translation (YLT)",
    shortName: 'YLT',
    provider: 'helloao',
    upstreamId: 'eng_ylt',
    license: 'Public Domain (1898)',
    description:
      'Strictly literal 19th-century rendering preserving original Hebrew & Greek verb tenses.',
    fullText: true,
    category: 'Primary',
    attributionRequired: false,
    attributionText:
      "Young's Literal Translation (1898) · Public Domain · Live via HelloAO Free Use Bible API.",
    licenseUrl: 'https://ebible.org/Scriptures/details.php?id=engylt',
    year: 1898,
  },
  {
    id: 'lsv',
    name: 'Literal Standard Version (LSV)',
    shortName: 'LSV',
    provider: 'helloao',
    upstreamId: 'eng_lsv',
    license: 'CC BY-SA 4.0',
    description:
      'Contemporary hyper-literal word-for-word English translation reflecting Hebrew & Greek structure.',
    fullText: true,
    category: 'Modern & Literal',
    attributionRequired: true,
    attributionText:
      'The Holy Bible, Literal Standard Version (LSV), Copyright © 2020 Covenant Press. Used under Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0).',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    year: 2020,
  },
  {
    id: 'fbv',
    name: 'Free Bible Version (FBV)',
    shortName: 'FBV',
    provider: 'helloao',
    upstreamId: 'eng_fbv',
    license: 'CC BY-SA 4.0',
    description:
      'Clear, contemporary English translation committed to faithful modern readability.',
    fullText: true,
    category: 'Modern & Literal',
    attributionRequired: true,
    attributionText:
      'Free Bible Version (FBV), Copyright © 2018 Dr. Jonathan Gallagher. Used under Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0).',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    year: 2018,
  },
  {
    id: 'msb',
    name: 'Majority Standard Bible (MSB)',
    shortName: 'MSB',
    provider: 'helloao',
    upstreamId: 'eng_msb',
    license: 'Public Domain (CC0)',
    description:
      'Modern Berean translation following the Majority Greek New Testament text for direct contrast with critical editions.',
    fullText: true,
    category: 'Modern & Literal',
    attributionRequired: false,
    attributionText:
      'Majority Standard Bible (MSB) · Public Domain (CC0) · Live via HelloAO Free Use Bible API.',
    licenseUrl: 'https://ebible.org/Scriptures/details.php?id=engmsb',
    year: 2023,
  },
  {
    id: 'net',
    name: 'NET Bible® (Free Non-Commercial)',
    shortName: 'NET',
    provider: 'labs_bible',
    upstreamId: 'NET',
    license: 'Free Non-Commercial Live API',
    description:
      'New English Translation fetched directly from labs.bible.org in strictly non-commercial free mode.',
    fullText: true,
    category: 'Modern & Literal',
    attributionRequired: true,
    attributionText:
      'NET Bible® — Free Non-Commercial Live API. Scripture quoted by permission. Quotations designated (NET) are from the NET Bible® copyright © 1996, 2019 by Biblical Studies Press, L.L.C. All rights reserved.',
    licenseUrl: 'https://netbible.com',
    nonCommercialOnly: true,
    year: 2019,
  },
  {
    id: 'asv',
    name: 'American Standard Version (1901)',
    shortName: 'ASV',
    provider: 'helloao',
    upstreamId: 'eng_asv',
    license: 'Public Domain (1901)',
    description:
      '1901 landmark revision integrating Codex Sinaiticus & Vaticanus — direct ancestor of the RSV and ESV.',
    fullText: true,
    category: 'Historical & Ancient Witness',
    attributionRequired: false,
    attributionText:
      'American Standard Version (1901) · Public Domain · Live via HelloAO Free Use Bible API.',
    licenseUrl: 'https://ebible.org/Scriptures/details.php?id=eng-asv',
    year: 1901,
  },
  {
    id: 'kjv',
    name: 'King James (Authorized) Version',
    shortName: 'KJV',
    provider: 'helloao',
    upstreamId: 'eng_kjv',
    license: 'Public Domain (UK Crown note)',
    description:
      'Historic 1611/1769 English translation anchored on the Masoretic Text & Textus Receptus.',
    fullText: true,
    category: 'Historical & Ancient Witness',
    attributionRequired: true,
    attributionText:
      'King James (Authorized) Version · Public domain worldwide (in the UK, Rights in the Authorized Version are vested in the Crown). Live via HelloAO.',
    licenseUrl: 'https://ebible.org/Scriptures/details.php?id=eng-kjv2006',
    year: 1769,
  },
  {
    id: 'dra',
    name: 'Douay-Rheims (1899)',
    shortName: 'DRA',
    provider: 'helloao',
    upstreamId: 'eng_dra',
    license: 'Public Domain (1899)',
    description:
      'Historic English Catholic translation from the Latin Vulgate; preserves Vulgate Psalm numbering.',
    fullText: true,
    category: 'Historical & Ancient Witness',
    attributionRequired: false,
    attributionText:
      'Douay-Rheims 1899 (Public Domain) · Uses Vulgate/LXX Psalm numbering (e.g., Ps 50 = Hebrew/Protestant Ps 51). Live via HelloAO.',
    licenseUrl: 'https://ebible.org/Scriptures/details.php?id=engDRA',
    psalmNumberingNote:
      'Douay-Rheims follows Vulgate/LXX Psalm numbering (e.g., Vulgate Ps 50 = Hebrew/Protestant Ps 51).',
    year: 1899,
  },
  {
    id: 'lxxsa',
    name: 'LXX2012: English Septuagint (American)',
    shortName: 'LXXSA',
    provider: 'helloao',
    upstreamId: 'eng_lxx',
    license: 'Public Domain (OT Only)',
    description:
      'English translation of the ancient Greek Septuagint Old Testament (39 canonical OT books).',
    fullText: true,
    category: 'Historical & Ancient Witness',
    attributionRequired: false,
    attributionText:
      'LXX2012: Septuagint in American English (Public Domain) · Covers the 39 Old Testament books; uses LXX Psalm numbering. Live via HelloAO.',
    licenseUrl: 'https://ebible.org/Scriptures/details.php?id=eng-lxx2012',
    otOnly: true,
    psalmNumberingNote:
      'LXX2012 follows Septuagint Psalm numbering (e.g., LXX Ps 22 = Hebrew/Protestant Ps 23).',
    year: 2012,
  },
  {
    id: 'rv1909',
    name: 'Reina-Valera 1909 (RV1909)',
    shortName: 'RV1909',
    provider: 'helloao',
    upstreamId: 'spa_r09',
    license: 'Dominio público',
    description:
      'Revisión clásica de 1909 de la Biblia Reina-Valera, la versión histórica más difundida en español.',
    fullText: true,
    category: 'Español',
    attributionRequired: false,
    attributionText:
      'Santa Biblia — Reina-Valera 1909 · Dominio público · En vivo vía HelloAO Free Use Bible API (fuente: eBible.org).',
    licenseUrl: 'https://ebible.org/Scriptures/details.php?id=spaRV1909',
    year: 1909,
  },
  {
    id: 'bes',
    name: 'La Biblia en Español Sencillo (BES)',
    shortName: 'BES',
    provider: 'helloao',
    upstreamId: 'spa_bes',
    license: 'Dominio público',
    description:
      'Traducción contemporánea al español en lenguaje sencillo y claro.',
    fullText: true,
    category: 'Español',
    attributionRequired: false,
    attributionText:
      'La Biblia en Español Sencillo · Dominio público · En vivo vía HelloAO Free Use Bible API (fuente: eBible.org).',
    licenseUrl: 'https://ebible.org/Scriptures/details.php?id=spabes',
    year: 2026,
  },
  {
    id: 'pdt',
    name: 'Palabra de Dios para ti (PDT)',
    shortName: 'PDT',
    provider: 'helloao',
    upstreamId: 'spa_pdt',
    license: 'CC BY 4.0',
    description:
      'Traducción moderna al español, fácil de entender, de Bible League International.',
    fullText: true,
    category: 'Español',
    attributionRequired: true,
    attributionText:
      'Palabra de Dios para ti (PDT) © 2005, 2008, 2012, 2015 Bible League International. Usado bajo licencia Creative Commons Atribución 4.0 Internacional (CC BY 4.0). En vivo vía HelloAO.',
    licenseUrl: 'https://ebible.org/Scriptures/details.php?id=spapddpt',
    year: 2015,
  },
  {
    id: 'vbl',
    name: 'Versión Biblia Libre (VBL)',
    shortName: 'VBL',
    provider: 'helloao',
    upstreamId: 'spa_vbl',
    license: 'CC BY-SA 4.0',
    description:
      'Traducción libre y contemporánea al español (versión hermana de la Free Bible Version).',
    fullText: true,
    category: 'Español',
    attributionRequired: true,
    attributionText:
      'Versión Biblia Libre (VBL) © 2018 Dr. Jonathan Gallagher. Usado bajo licencia Creative Commons Atribución-CompartirIgual 4.0 Internacional (CC BY-SA 4.0). En vivo vía HelloAO.',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    year: 2018,
  },
];

export const BUILTIN_TRANSLATIONS: TranslationCatalogEntry[] = BASE_TRANSLATION_CATALOG.filter(
  (t) => t.id !== 'net' || NET_NONCOMMERCIAL_ENABLED,
);

export const PRIMARY_PILL_IDS = ['esv', 'bsb', 'web', 'ylt'] as const;

/** Primary pills shown in Spanish UI mode. */
export const PRIMARY_PILL_IDS_ES = ['rv1909', 'bes', 'pdt', 'vbl'] as const;

export const SPANISH_TRANSLATION_IDS = new Set<string>(['rv1909', 'bes', 'pdt', 'vbl']);

export type UiLang = 'en' | 'es';

export const DEFAULT_TRANSLATION_EN = 'esv';
export const DEFAULT_TRANSLATION_ES = 'rv1909';

/** Default Bible translation for a UI language (es → Reina-Valera 1909, en → ESV). */
export function defaultTranslationForLang(lang: UiLang | string): string {
  return lang === 'es' ? DEFAULT_TRANSLATION_ES : DEFAULT_TRANSLATION_EN;
}

export function primaryPillIdsForLang(lang: UiLang | string): readonly string[] {
  return lang === 'es' ? PRIMARY_PILL_IDS_ES : PRIMARY_PILL_IDS;
}

export function isSpanishTranslation(id: string | null | undefined): boolean {
  return SPANISH_TRANSLATION_IDS.has(normalizeTranslationId(id));
}

export const VALID_TRANSLATION_IDS = new Set<string>([
  ...BUILTIN_TRANSLATIONS.map((t) => t.id),
  'lxx',
]);

export function normalizeTranslationId(id: string | null | undefined): string {
  const norm = (id || 'esv').trim().toLowerCase();
  if (norm === 'lxx') return 'lxxsa';
  return norm;
}

export function getBuiltinTranslationMeta(id: string): TranslationCatalogEntry | undefined {
  const norm = normalizeTranslationId(id);
  return BUILTIN_TRANSLATIONS.find((t) => t.id === norm);
}
