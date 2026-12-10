import { BOOK_LINK_META } from '../data/livingEchoesLinks';

export interface ParsedScriptureRef {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  endVerse?: number;
}

export type CommentaryTextSegment =
  | { type: 'text'; text: string }
  | { type: 'ref'; text: string; ref: ParsedScriptureRef };

export const BOOK_ALIAS_TO_ID: Record<string, string> = {
  // Genesis
  genesis: 'genesis',
  gen: 'genesis',
  ge: 'genesis',
  gn: 'genesis',
  // Exodus
  exodus: 'exodus',
  exod: 'exodus',
  exo: 'exodus',
  ex: 'exodus',
  // Leviticus
  leviticus: 'leviticus',
  lev: 'leviticus',
  le: 'leviticus',
  lv: 'leviticus',
  // Numbers
  numbers: 'numbers',
  num: 'numbers',
  nu: 'numbers',
  nm: 'numbers',
  nb: 'numbers',
  // Deuteronomy
  deuteronomy: 'deuteronomy',
  deut: 'deuteronomy',
  deu: 'deuteronomy',
  dt: 'deuteronomy',
  // Joshua
  joshua: 'joshua',
  josh: 'joshua',
  jos: 'joshua',
  jsh: 'joshua',
  // Judges
  judges: 'judges',
  judg: 'judges',
  jdg: 'judges',
  jg: 'judges',
  // Ruth
  ruth: 'ruth',
  rut: 'ruth',
  ru: 'ruth',
  rth: 'ruth',
  // 1 Samuel
  '1 samuel': '1-samuel',
  '1samuel': '1-samuel',
  '1 sam': '1-samuel',
  '1sam': '1-samuel',
  '1 sa': '1-samuel',
  '1sa': '1-samuel',
  sa1: '1-samuel',
  sam1: '1-samuel',
  'i samuel': '1-samuel',
  'i sam': '1-samuel',
  // 2 Samuel
  '2 samuel': '2-samuel',
  '2samuel': '2-samuel',
  '2 sam': '2-samuel',
  '2sam': '2-samuel',
  '2 sa': '2-samuel',
  '2sa': '2-samuel',
  sa2: '2-samuel',
  sam2: '2-samuel',
  'ii samuel': '2-samuel',
  'ii sam': '2-samuel',
  // 1 Kings
  '1 kings': '1-kings',
  '1kings': '1-kings',
  '1 kgs': '1-kings',
  '1kgs': '1-kings',
  '1 ki': '1-kings',
  '1ki': '1-kings',
  ki1: '1-kings',
  kgs1: '1-kings',
  'i kings': '1-kings',
  'i kgs': '1-kings',
  // 2 Kings
  '2 kings': '2-kings',
  '2kings': '2-kings',
  '2 kgs': '2-kings',
  '2kgs': '2-kings',
  '2 ki': '2-kings',
  '2ki': '2-kings',
  ki2: '2-kings',
  kgs2: '2-kings',
  'ii kings': '2-kings',
  'ii kgs': '2-kings',
  // 1 Chronicles
  '1 chronicles': '1-chronicles',
  '1chronicles': '1-chronicles',
  '1 chron': '1-chronicles',
  '1chron': '1-chronicles',
  '1 chr': '1-chronicles',
  '1chr': '1-chronicles',
  '1 ch': '1-chronicles',
  '1ch': '1-chronicles',
  ch1: '1-chronicles',
  chr1: '1-chronicles',
  'i chronicles': '1-chronicles',
  'i chron': '1-chronicles',
  // 2 Chronicles
  '2 chronicles': '2-chronicles',
  '2chronicles': '2-chronicles',
  '2 chron': '2-chronicles',
  '2chron': '2-chronicles',
  '2 chr': '2-chronicles',
  '2chr': '2-chronicles',
  '2 ch': '2-chronicles',
  '2ch': '2-chronicles',
  ch2: '2-chronicles',
  chr2: '2-chronicles',
  'ii chronicles': '2-chronicles',
  'ii chron': '2-chronicles',
  // Ezra
  ezra: 'ezra',
  ezr: 'ezra',
  // Nehemiah
  nehemiah: 'nehemiah',
  neh: 'nehemiah',
  ne: 'nehemiah',
  // Esther
  esther: 'esther',
  esth: 'esther',
  est: 'esther',
  // Job
  job: 'job',
  jb: 'job',
  // Psalms
  psalms: 'psalms',
  psalm: 'psalms',
  psa: 'psalms',
  psm: 'psalms',
  pss: 'psalms',
  ps: 'psalms',
  // Proverbs
  proverbs: 'proverbs',
  prov: 'proverbs',
  pro: 'proverbs',
  prv: 'proverbs',
  pr: 'proverbs',
  // Ecclesiastes
  ecclesiastes: 'ecclesiastes',
  eccles: 'ecclesiastes',
  eccl: 'ecclesiastes',
  ecc: 'ecclesiastes',
  ec: 'ecclesiastes',
  // Song of Solomon
  'song of solomon': 'song-of-solomon',
  'song of songs': 'song-of-solomon',
  canticles: 'song-of-solomon',
  cant: 'song-of-solomon',
  song: 'song-of-solomon',
  sos: 'song-of-solomon',
  sol: 'song-of-solomon',
  // Isaiah
  isaiah: 'isaiah',
  isa: 'isaiah',
  is: 'isaiah',
  // Jeremiah
  jeremiah: 'jeremiah',
  jer: 'jeremiah',
  je: 'jeremiah',
  jr: 'jeremiah',
  // Lamentations
  lamentations: 'lamentations',
  lam: 'lamentations',
  la: 'lamentations',
  // Ezekiel
  ezekiel: 'ezekiel',
  ezek: 'ezekiel',
  eze: 'ezekiel',
  ezk: 'ezekiel',
  // Daniel
  daniel: 'daniel',
  dan: 'daniel',
  da: 'daniel',
  dn: 'daniel',
  // Hosea
  hosea: 'hosea',
  hos: 'hosea',
  ho: 'hosea',
  // Joel
  joel: 'joel',
  joe: 'joel',
  jl: 'joel',
  // Amos
  amos: 'amos',
  amo: 'amos',
  am: 'amos',
  // Obadiah
  obadiah: 'obadiah',
  obad: 'obadiah',
  oba: 'obadiah',
  ob: 'obadiah',
  // Jonah
  jonah: 'jonah',
  jon: 'jonah',
  jnh: 'jonah',
  // Micah
  micah: 'micah',
  mic: 'micah',
  mi: 'micah',
  // Nahum
  nahum: 'nahum',
  nah: 'nahum',
  na: 'nahum',
  // Habakkuk
  habakkuk: 'habakkuk',
  hab: 'habakkuk',
  hb: 'habakkuk',
  // Zephaniah
  zephaniah: 'zephaniah',
  zeph: 'zephaniah',
  zep: 'zephaniah',
  zp: 'zephaniah',
  // Haggai
  haggai: 'haggai',
  hag: 'haggai',
  hg: 'haggai',
  // Zechariah
  zechariah: 'zechariah',
  zech: 'zechariah',
  zec: 'zechariah',
  zc: 'zechariah',
  // Malachi
  malachi: 'malachi',
  mal: 'malachi',
  ml: 'malachi',
  // Matthew
  matthew: 'matthew',
  matt: 'matthew',
  mat: 'matthew',
  mt: 'matthew',
  // Mark
  mark: 'mark',
  mar: 'mark',
  mrk: 'mark',
  mk: 'mark',
  // Luke
  luke: 'luke',
  luk: 'luke',
  lk: 'luke',
  lu: 'luke',
  // John
  john: 'john',
  joh: 'john',
  jhn: 'john',
  jn: 'john',
  // Acts
  acts: 'acts',
  act: 'acts',
  ac: 'acts',
  // Romans
  romans: 'romans',
  rom: 'romans',
  ro: 'romans',
  rm: 'romans',
  // 1 Corinthians
  '1 corinthians': '1-corinthians',
  '1corinthians': '1-corinthians',
  '1 cor': '1-corinthians',
  '1cor': '1-corinthians',
  '1 co': '1-corinthians',
  '1co': '1-corinthians',
  co1: '1-corinthians',
  cor1: '1-corinthians',
  'i corinthians': '1-corinthians',
  'i cor': '1-corinthians',
  // 2 Corinthians
  '2 corinthians': '2-corinthians',
  '2corinthians': '2-corinthians',
  '2 cor': '2-corinthians',
  '2cor': '2-corinthians',
  '2 co': '2-corinthians',
  '2co': '2-corinthians',
  co2: '2-corinthians',
  cor2: '2-corinthians',
  'ii corinthians': '2-corinthians',
  'ii cor': '2-corinthians',
  // Galatians
  galatians: 'galatians',
  gal: 'galatians',
  ga: 'galatians',
  // Ephesians
  ephesians: 'ephesians',
  ephes: 'ephesians',
  eph: 'ephesians',
  // Philippians
  philippians: 'philippians',
  phil: 'philippians',
  phi: 'philippians',
  php: 'philippians',
  // Colossians
  colossians: 'colossians',
  col: 'colossians',
  co: 'colossians',
  // 1 Thessalonians
  '1 thessalonians': '1-thessalonians',
  '1thessalonians': '1-thessalonians',
  '1 thess': '1-thessalonians',
  '1thess': '1-thessalonians',
  '1 thes': '1-thessalonians',
  '1thes': '1-thessalonians',
  '1 th': '1-thessalonians',
  '1th': '1-thessalonians',
  th1: '1-thessalonians',
  thess1: '1-thessalonians',
  'i thessalonians': '1-thessalonians',
  'i thess': '1-thessalonians',
  // 2 Thessalonians
  '2 thessalonians': '2-thessalonians',
  '2thessalonians': '2-thessalonians',
  '2 thess': '2-thessalonians',
  '2thess': '2-thessalonians',
  '2 thes': '2-thessalonians',
  '2thes': '2-thessalonians',
  '2 th': '2-thessalonians',
  '2th': '2-thessalonians',
  th2: '2-thessalonians',
  thess2: '2-thessalonians',
  'ii thessalonians': '2-thessalonians',
  'ii thess': '2-thessalonians',
  // 1 Timothy
  '1 timothy': '1-timothy',
  '1timothy': '1-timothy',
  '1 tim': '1-timothy',
  '1tim': '1-timothy',
  '1 ti': '1-timothy',
  '1ti': '1-timothy',
  ti1: '1-timothy',
  tim1: '1-timothy',
  'i timothy': '1-timothy',
  'i tim': '1-timothy',
  // 2 Timothy
  '2 timothy': '2-timothy',
  '2timothy': '2-timothy',
  '2 tim': '2-timothy',
  '2tim': '2-timothy',
  '2 ti': '2-timothy',
  '2ti': '2-timothy',
  ti2: '2-timothy',
  tim2: '2-timothy',
  'ii timothy': '2-timothy',
  'ii tim': '2-timothy',
  // Titus
  titus: 'titus',
  tit: 'titus',
  ti: 'titus',
  // Philemon
  philemon: 'philemon',
  philem: 'philemon',
  phlm: 'philemon',
  phm: 'philemon',
  // Hebrews
  hebrews: 'hebrews',
  heb: 'hebrews',
  he: 'hebrews',
  // James
  james: 'james',
  jas: 'james',
  jam: 'james',
  jm: 'james',
  // 1 Peter
  '1 peter': '1-peter',
  '1peter': '1-peter',
  '1 pet': '1-peter',
  '1pet': '1-peter',
  '1 pe': '1-peter',
  '1pe': '1-peter',
  '1 pt': '1-peter',
  '1pt': '1-peter',
  pe1: '1-peter',
  pet1: '1-peter',
  'i peter': '1-peter',
  'i pet': '1-peter',
  // 2 Peter
  '2 peter': '2-peter',
  '2peter': '2-peter',
  '2 pet': '2-peter',
  '2pet': '2-peter',
  '2 pe': '2-peter',
  '2pe': '2-peter',
  '2 pt': '2-peter',
  '2pt': '2-peter',
  pe2: '2-peter',
  pet2: '2-peter',
  'ii peter': '2-peter',
  'ii pet': '2-peter',
  // 1 John
  '1 john': '1-john',
  '1john': '1-john',
  '1 joh': '1-john',
  '1joh': '1-john',
  '1 jn': '1-john',
  '1jn': '1-john',
  '1 jo': '1-john',
  '1jo': '1-john',
  jo1: '1-john',
  jn1: '1-john',
  'i john': '1-john',
  'i jn': '1-john',
  // 2 John
  '2 john': '2-john',
  '2john': '2-john',
  '2 joh': '2-john',
  '2joh': '2-john',
  '2 jn': '2-john',
  '2jn': '2-john',
  '2 jo': '2-john',
  '2jo': '2-john',
  jo2: '2-john',
  jn2: '2-john',
  'ii john': '2-john',
  'ii jn': '2-john',
  // 3 John
  '3 john': '3-john',
  '3john': '3-john',
  '3 joh': '3-john',
  '3joh': '3-john',
  '3 jn': '3-john',
  '3jn': '3-john',
  '3 jo': '3-john',
  '3jo': '3-john',
  jo3: '3-john',
  jn3: '3-john',
  'iii john': '3-john',
  'iii jn': '3-john',
  // Jude
  jude: 'jude',
  jud: 'jude',
  jd: 'jude',
  // Revelation
  revelation: 'revelation',
  rev: 'revelation',
  re: 'revelation',
  rv: 'revelation',
};

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Sort longest-first so "song of solomon" / "1 corinthians" match before shorter prefixes
const SORTED_ALIASES = Object.keys(BOOK_ALIAS_TO_ID).sort((a, b) => b.length - a.length);

// Build alternation allowing optional whitespace between numeral and name, plus optional trailing period
const ALIAS_PATTERN = SORTED_ALIASES.map((alias) => {
  const parts = alias.split(' ');
  return parts.map(escapeRegex).join('\\s+');
}).join('|');

// Match e.g. "(Rom 1:7; Co1 1:3; 2Cor 1:3; Romans 1:1; Eph 1:3-14; Song of Solomon 2:1)"
const SCRIPTURE_REF_REGEX = new RegExp(
  `(?:^|(?<=[\\s(\\[;,—–-]))((?:${ALIAS_PATTERN})\\.?)\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?(?=\\b|$|[\\s).,;:!?\\]—–-])`,
  'gi',
);

function normalizeAliasKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\.$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isPermittedBookAlias(rawBook: string): boolean {
  const key = normalizeAliasKey(rawBook);
  if (!key || !BOOK_ALIAS_TO_ID[key]) return false;
  // Require capitalization or trailing period for 2-letter aliases so plain English words
  // like "is 1:2", "he 3:4", or "am 10:30" never trigger false-positive scripture links.
  if (key.length === 2 && /^[a-z]{2}$/.test(key)) {
    const trimmed = rawBook.trim();
    return /^[A-Z]/.test(trimmed) || trimmed.endsWith('.');
  }
  return true;
}

const SWORD_BOOK_DISPLAY: Record<string, string> = {
  sa1: '1 Sam',
  sam1: '1 Sam',
  '1sa': '1 Sam',
  sa2: '2 Sam',
  sam2: '2 Sam',
  '2sa': '2 Sam',
  ki1: '1 Kgs',
  kgs1: '1 Kgs',
  '1ki': '1 Kgs',
  ki2: '2 Kgs',
  kgs2: '2 Kgs',
  '2ki': '2 Kgs',
  ch1: '1 Chr',
  chr1: '1 Chr',
  '1ch': '1 Chr',
  ch2: '2 Chr',
  chr2: '2 Chr',
  '2ch': '2 Chr',
  co1: '1 Cor',
  cor1: '1 Cor',
  '1co': '1 Cor',
  co2: '2 Cor',
  cor2: '2 Cor',
  '2co': '2 Cor',
  th1: '1 Thess',
  thess1: '1 Thess',
  '1th': '1 Thess',
  th2: '2 Thess',
  thess2: '2 Thess',
  '2th': '2 Thess',
  ti1: '1 Tim',
  tim1: '1 Tim',
  '1ti': '1 Tim',
  ti2: '2 Tim',
  tim2: '2 Tim',
  '2ti': '2 Tim',
  pe1: '1 Pet',
  pet1: '1 Pet',
  '1pe': '1 Pet',
  pe2: '2 Pet',
  pet2: '2 Pet',
  '2pe': '2 Pet',
  jo1: '1 John',
  jn1: '1 John',
  '1jo': '1 John',
  '1jn': '1 John',
  jo2: '2 John',
  jn2: '2 John',
  '2jo': '2 John',
  '2jn': '2 John',
  jo3: '3 John',
  jn3: '3 John',
  '3jo': '3 John',
  '3jn': '3 John',
};

export function formatScriptureRefDisplay(
  rawText: string,
  ref: ParsedScriptureRef,
): string {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return ref.endVerse
      ? `${ref.bookName} ${ref.chapter}:${ref.verse}-${ref.endVerse}`
      : `${ref.bookName} ${ref.chapter}:${ref.verse}`;
  }

  const m = trimmed.match(/^([a-z0-9.\s]+?)\s+(\d{1,3}:\d{1,3}(?:\s*[-–]\s*\d{1,3})?)$/i);
  if (m) {
    const bookKey = normalizeAliasKey(m[1]);
    const mappedBook = SWORD_BOOK_DISPLAY[bookKey];
    if (mappedBook) {
      return `${mappedBook} ${m[2]}`;
    }
  }

  return rawText;
}

export function resolveBookAlias(rawBook: string): string | null {
  const key = normalizeAliasKey(rawBook);
  return BOOK_ALIAS_TO_ID[key] ?? null;
}

export function tokenizeCommentaryRefs(text: string): CommentaryTextSegment[] {
  if (!text) return [];
  const segments: CommentaryTextSegment[] = [];
  let lastIndex = 0;

  SCRIPTURE_REF_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = SCRIPTURE_REF_REGEX.exec(text)) !== null) {
    const fullMatch = match[0];
    const rawBook = match[1];
    const chapterNum = Number.parseInt(match[2], 10);
    const verseNum = Number.parseInt(match[3], 10);
    const endVerseNum = match[4] ? Number.parseInt(match[4], 10) : undefined;

    if (!isPermittedBookAlias(rawBook)) {
      continue;
    }

    const bookId = resolveBookAlias(rawBook);
    const meta = bookId ? BOOK_LINK_META[bookId] : undefined;

    if (
      !bookId ||
      !meta ||
      !Number.isFinite(chapterNum) ||
      chapterNum < 1 ||
      chapterNum > meta.chapters ||
      !Number.isFinite(verseNum) ||
      verseNum < 1 ||
      verseNum > 176
    ) {
      continue;
    }

    if (match.index > lastIndex) {
      segments.push({ type: 'text', text: text.slice(lastIndex, match.index) });
    }

    segments.push({
      type: 'ref',
      text: fullMatch,
      ref: {
        bookId,
        bookName: meta.name,
        chapter: chapterNum,
        verse: verseNum,
        endVerse:
          endVerseNum && Number.isFinite(endVerseNum) && endVerseNum >= verseNum
            ? endVerseNum
            : undefined,
      },
    });

    lastIndex = match.index + fullMatch.length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', text: text.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ type: 'text', text }];
}
