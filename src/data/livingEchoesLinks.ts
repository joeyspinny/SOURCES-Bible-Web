import type { LivingEchoLink } from './curatedWitnesses';
import { getPreacherAndScholarLinksForPassage } from './preacherArchiveLinks';

interface BookLinkMeta {
  name: string;
  chapters: number;
}

export const BOOK_LINK_META: Record<string, BookLinkMeta> = {
  genesis: { name: 'Genesis', chapters: 50 },
  exodus: { name: 'Exodus', chapters: 40 },
  leviticus: { name: 'Leviticus', chapters: 27 },
  numbers: { name: 'Numbers', chapters: 36 },
  deuteronomy: { name: 'Deuteronomy', chapters: 34 },
  joshua: { name: 'Joshua', chapters: 24 },
  judges: { name: 'Judges', chapters: 21 },
  ruth: { name: 'Ruth', chapters: 4 },
  '1-samuel': { name: '1 Samuel', chapters: 31 },
  '2-samuel': { name: '2 Samuel', chapters: 24 },
  '1-kings': { name: '1 Kings', chapters: 22 },
  '2-kings': { name: '2 Kings', chapters: 25 },
  '1-chronicles': { name: '1 Chronicles', chapters: 29 },
  '2-chronicles': { name: '2 Chronicles', chapters: 36 },
  ezra: { name: 'Ezra', chapters: 10 },
  nehemiah: { name: 'Nehemiah', chapters: 13 },
  esther: { name: 'Esther', chapters: 10 },
  job: { name: 'Job', chapters: 42 },
  psalms: { name: 'Psalms', chapters: 150 },
  proverbs: { name: 'Proverbs', chapters: 31 },
  ecclesiastes: { name: 'Ecclesiastes', chapters: 12 },
  'song-of-solomon': { name: 'Song of Solomon', chapters: 8 },
  isaiah: { name: 'Isaiah', chapters: 66 },
  jeremiah: { name: 'Jeremiah', chapters: 52 },
  lamentations: { name: 'Lamentations', chapters: 5 },
  ezekiel: { name: 'Ezekiel', chapters: 48 },
  daniel: { name: 'Daniel', chapters: 12 },
  hosea: { name: 'Hosea', chapters: 14 },
  joel: { name: 'Joel', chapters: 3 },
  amos: { name: 'Amos', chapters: 9 },
  obadiah: { name: 'Obadiah', chapters: 1 },
  jonah: { name: 'Jonah', chapters: 4 },
  micah: { name: 'Micah', chapters: 7 },
  nahum: { name: 'Nahum', chapters: 3 },
  habakkuk: { name: 'Habakkuk', chapters: 3 },
  zephaniah: { name: 'Zephaniah', chapters: 3 },
  haggai: { name: 'Haggai', chapters: 2 },
  zechariah: { name: 'Zechariah', chapters: 14 },
  malachi: { name: 'Malachi', chapters: 4 },
  matthew: { name: 'Matthew', chapters: 28 },
  mark: { name: 'Mark', chapters: 16 },
  luke: { name: 'Luke', chapters: 24 },
  john: { name: 'John', chapters: 21 },
  acts: { name: 'Acts', chapters: 28 },
  romans: { name: 'Romans', chapters: 16 },
  '1-corinthians': { name: '1 Corinthians', chapters: 16 },
  '2-corinthians': { name: '2 Corinthians', chapters: 13 },
  galatians: { name: 'Galatians', chapters: 6 },
  ephesians: { name: 'Ephesians', chapters: 6 },
  philippians: { name: 'Philippians', chapters: 4 },
  colossians: { name: 'Colossians', chapters: 4 },
  '1-thessalonians': { name: '1 Thessalonians', chapters: 5 },
  '2-thessalonians': { name: '2 Thessalonians', chapters: 3 },
  '1-timothy': { name: '1 Timothy', chapters: 6 },
  '2-timothy': { name: '2 Timothy', chapters: 4 },
  titus: { name: 'Titus', chapters: 3 },
  philemon: { name: 'Philemon', chapters: 1 },
  hebrews: { name: 'Hebrews', chapters: 13 },
  james: { name: 'James', chapters: 5 },
  '1-peter': { name: '1 Peter', chapters: 5 },
  '2-peter': { name: '2 Peter', chapters: 3 },
  '1-john': { name: '1 John', chapters: 5 },
  '2-john': { name: '2 John', chapters: 1 },
  '3-john': { name: '3 John', chapters: 1 },
  jude: { name: 'Jude', chapters: 1 },
  revelation: { name: 'Revelation', chapters: 22 },
};

// Verified book-level taxonomy slugs for Tim Keller (ep_filter_speaker=tim-keller) on gospelinlife.com
const TIM_KELLER_BOOK_SLUGS = new Set<string>([
  'genesis', 'exodus', 'numbers', 'deuteronomy', 'joshua', 'judges', 'ruth',
  '1-samuel', '2-samuel', '1-kings', '2-kings', '1-chronicles', 'esther', 'job',
  'psalms', 'proverbs', 'ecclesiastes', 'isaiah', 'jeremiah', 'ezekiel', 'daniel',
  'hosea', 'amos', 'jonah', 'micah', 'habakkuk', 'zechariah', 'malachi',
  'matthew', 'mark', 'luke', 'john', 'acts', 'romans', '1-corinthians',
  '2-corinthians', 'galatians', 'ephesians', 'philippians', 'colossians',
  '1-thessalonians', '2-thessalonians', '1-timothy', 'titus', 'hebrews',
  'james', '1-peter', '2-peter', '1-john', 'revelation',
]);

// Exact verified chapter-level slugs for Tim Keller (ep_filter_speaker=tim-keller) on gospelinlife.com
const TIM_KELLER_CHAPTER_SLUGS = new Set<string>([
  '1-chronicles-29',
  '1-corinthians-1', '1-corinthians-3', '1-corinthians-6', '1-corinthians-8', '1-corinthians-9',
  '1-corinthians-11', '1-corinthians-12', '1-corinthians-13', '1-corinthians-14', '1-corinthians-15',
  '1-john-1', '1-john-2', '1-john-3', '1-john-4', '1-john-5',
  '1-kings-3', '1-kings-17', '1-kings-18', '1-kings-19',
  '1-peter-1', '1-peter-2', '1-peter-3', '1-peter-4', '1-peter-5',
  '1-samuel-1', '1-samuel-3', '1-samuel-5', '1-samuel-15', '1-samuel-16', '1-samuel-17', '1-samuel-18', '1-samuel-26',
  '1-thessalonians-1', '1-thessalonians-2', '1-thessalonians-4',
  '1-timothy-1', '1-timothy-6',
  '2-corinthians-4', '2-corinthians-8', '2-corinthians-9', '2-corinthians-10', '2-corinthians-12',
  '2-kings-4', '2-kings-5', '2-kings-6',
  '2-peter-1', '2-peter-2', '2-peter-3',
  '2-samuel-6', '2-samuel-7', '2-samuel-9', '2-samuel-11', '2-samuel-12', '2-samuel-23', '2-samuel-24',
  '2-thessalonians-1', '2-thessalonians-2',
  'acts-1', 'acts-2', 'acts-3', 'acts-4', 'acts-5', 'acts-6', 'acts-7', 'acts-8', 'acts-9', 'acts-10',
  'acts-11', 'acts-13', 'acts-14', 'acts-15', 'acts-16', 'acts-17', 'acts-19', 'acts-20', 'acts-22',
  'acts-26', 'acts-27', 'acts-28',
  'amos-8',
  'colossians-1', 'colossians-3',
  'daniel-2', 'daniel-3', 'daniel-4', 'daniel-5', 'daniel-6',
  'deuteronomy-1', 'deuteronomy-4', 'deuteronomy-5', 'deuteronomy-6', 'deuteronomy-7', 'deuteronomy-8', 'deuteronomy-29', 'deuteronomy-30',
  'ecclesiastes-1', 'ecclesiastes-2', 'ecclesiastes-3', 'ecclesiastes-6', 'ecclesiastes-9',
  'ephesians-1', 'ephesians-2', 'ephesians-3', 'ephesians-4', 'ephesians-5', 'ephesians-6',
  'esther-2', 'esther-3', 'esther-4', 'esther-7',
  'exodus-1', 'exodus-2', 'exodus-3', 'exodus-4', 'exodus-7', 'exodus-12', 'exodus-14', 'exodus-16', 'exodus-17', 'exodus-19', 'exodus-20', 'exodus-33', 'exodus-40',
  'ezekiel-1', 'ezekiel-16', 'ezekiel-34', 'ezekiel-37',
  'galatians-1', 'galatians-2', 'galatians-3', 'galatians-4', 'galatians-5', 'galatians-6',
  'genesis-1', 'genesis-2', 'genesis-3', 'genesis-4', 'genesis-6', 'genesis-9', 'genesis-10', 'genesis-11',
  'genesis-12', 'genesis-13', 'genesis-15', 'genesis-16', 'genesis-18', 'genesis-21', 'genesis-22', 'genesis-27',
  'genesis-28', 'genesis-29', 'genesis-32', 'genesis-37', 'genesis-38', 'genesis-39', 'genesis-42', 'genesis-48', 'genesis-50',
  'habakkuk-1', 'habakkuk-2', 'habakkuk-3',
  'hebrews-1', 'hebrews-2', 'hebrews-3', 'hebrews-4', 'hebrews-6', 'hebrews-7', 'hebrews-8', 'hebrews-9', 'hebrews-10', 'hebrews-11', 'hebrews-12', 'hebrews-13',
  'hosea-3',
  'isaiah-6', 'isaiah-9', 'isaiah-11', 'isaiah-25', 'isaiah-35', 'isaiah-40', 'isaiah-42', 'isaiah-49',
  'isaiah-50', 'isaiah-52', 'isaiah-53', 'isaiah-54', 'isaiah-55', 'isaiah-56', 'isaiah-57', 'isaiah-58',
  'isaiah-60', 'isaiah-61', 'isaiah-64',
  'james-1', 'james-2', 'james-3', 'james-4', 'james-5',
  'jeremiah-2', 'jeremiah-9', 'jeremiah-17', 'jeremiah-29', 'jeremiah-31',
  'job-1', 'job-5', 'job-13', 'job-28', 'job-38', 'job-42',
  'john-1', 'john-2', 'john-3', 'john-4', 'john-5', 'john-6', 'john-7', 'john-8', 'john-9', 'john-10',
  'john-11', 'john-12', 'john-13', 'john-14', 'john-15', 'john-16', 'john-17', 'john-18', 'john-19', 'john-20', 'john-21',
  'jonah-1', 'jonah-2', 'jonah-3', 'jonah-4',
  'joshua-5', 'joshua-7',
  'judges-15', 'judges-17',
  'luke-1', 'luke-2', 'luke-3', 'luke-4', 'luke-5', 'luke-6', 'luke-7', 'luke-8', 'luke-9', 'luke-10', 'luke-11',
  'luke-12', 'luke-13', 'luke-14', 'luke-15', 'luke-16', 'luke-17', 'luke-18', 'luke-19', 'luke-20', 'luke-22', 'luke-23', 'luke-24',
  'malachi-3',
  'mark-1', 'mark-2', 'mark-3', 'mark-4', 'mark-5', 'mark-6', 'mark-7', 'mark-8', 'mark-9', 'mark-10',
  'mark-11', 'mark-12', 'mark-13', 'mark-14', 'mark-15', 'mark-16',
  'matthew-1', 'matthew-2', 'matthew-3', 'matthew-5', 'matthew-6', 'matthew-7', 'matthew-8', 'matthew-9', 'matthew-10', 'matthew-11',
  'matthew-12', 'matthew-13', 'matthew-16', 'matthew-17', 'matthew-18', 'matthew-19', 'matthew-21', 'matthew-22', 'matthew-26', 'matthew-27', 'matthew-28',
  'micah-5', 'micah-6',
  'numbers-6', 'numbers-11', 'numbers-13', 'numbers-14', 'numbers-21',
  'philippians-1', 'philippians-2', 'philippians-3', 'philippians-4',
  'proverbs-1', 'proverbs-2', 'proverbs-3', 'proverbs-4', 'proverbs-8', 'proverbs-10', 'proverbs-12', 'proverbs-14', 'proverbs-17', 'proverbs-18', 'proverbs-23',
  'psalm-1', 'psalm-2', 'psalm-3', 'psalm-8', 'psalm-11', 'psalm-14', 'psalm-15', 'psalm-16', 'psalm-19', 'psalm-22',
  'psalm-25', 'psalm-27', 'psalm-32', 'psalm-33', 'psalm-39', 'psalm-42', 'psalm-51', 'psalm-63', 'psalm-67', 'psalm-69',
  'psalm-73', 'psalm-81', 'psalm-88', 'psalm-91', 'psalm-95', 'psalm-96', 'psalm-98', 'psalm-102', 'psalm-103', 'psalm-107',
  'psalm-110', 'psalm-111', 'psalm-113', 'psalm-119', 'psalm-126', 'psalm-130', 'psalm-137', 'psalm-139', 'psalm-145', 'psalm-146', 'psalm-147',
  'revelation-1', 'revelation-3', 'revelation-4', 'revelation-18', 'revelation-19', 'revelation-22',
  'romans-1', 'romans-2', 'romans-3', 'romans-5', 'romans-6', 'romans-7', 'romans-8', 'romans-10', 'romans-12', 'romans-14', 'romans-15',
  'ruth-1', 'ruth-4',
  'titus-2', 'titus-3',
  'zechariah-3',
]);

// Verified Desiring God chapters with /messages pages (from desiringgod.org/scripture/with-messages)
const DG_MESSAGES_CHAPTERS: Record<string, number[]> = {
  genesis: [1, 2, 3, 4, 8, 9, 11, 17, 18, 24, 35, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50],
  exodus: [1, 3, 4, 5, 6, 9, 14, 15, 17, 19, 20, 33, 34],
  deuteronomy: [7, 8, 10, 18, 29, 30, 32],
  joshua: [1],
  judges: [2, 7],
  ruth: [1, 2, 3, 4],
  '1-samuel': [12, 15, 23, 30],
  '2-samuel': Array.from({ length: 24 }, (_, i) => i + 1),
  '1-kings': [18],
  '1-chronicles': [29],
  '2-chronicles': [16, 20],
  ezra: [8],
  nehemiah: [8, 9, 10],
  job: Array.from({ length: 42 }, (_, i) => i + 1),
  psalms: [
    1, 4, 8, 16, 19, 23, 25, 29, 30, 32, 33, 34, 36, 37, 40, 42, 43, 46, 50, 51,
    57, 59, 60, 63, 67, 69, 71, 73, 77, 78, 79, 85, 86, 95, 96, 98, 100, 103, 104,
    106, 108, 110, 117, 119, 127, 131, 135, 139, 143, 145, 147, 148,
  ],
  proverbs: [1, 2, 4, 10, 11, 15, 20, 24, 27, 28, 31],
  isaiah: [2, 6, 9, 11, 12, 25, 26, 30, 36, 37, 40, 41, 43, 44, 45, 46, 48, 52, 53, 55, 56, 57, 58, 64],
  jeremiah: [1, 32],
  lamentations: [3],
  ezekiel: [2, 3],
  daniel: [4, 6, 7, 9, 10],
  hosea: [1, 2, 3],
  joel: [1, 2, 3],
  amos: [4, 6, 8],
  obadiah: [1],
  jonah: [1, 2, 3, 4],
  micah: [1, 5, 7],
  habakkuk: [1, 2, 3],
  zephaniah: [3],
  haggai: [1, 2],
  zechariah: Array.from({ length: 14 }, (_, i) => i + 1),
  malachi: [1, 2, 3, 4],
  matthew: [2, 3, 4, 5, 6, 7, 9, 10, 12, 13, 15, 16, 17, 19, 21, 22, 23, 24, 25, 26, 27, 28],
  mark: [3, 4, 5, 8, 9, 10, 12, 15],
  luke: [1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 24],
  john: Array.from({ length: 21 }, (_, i) => i + 1),
  acts: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 20, 26],
  romans: Array.from({ length: 16 }, (_, i) => i + 1),
  '1-corinthians': Array.from({ length: 15 }, (_, i) => i + 1),
  '2-corinthians': Array.from({ length: 12 }, (_, i) => i + 1),
  galatians: [1, 2, 3, 4, 5, 6],
  ephesians: [1, 2, 3, 4, 5, 6],
  philippians: [1, 2, 3, 4],
  colossians: [1, 2, 3, 4],
  '1-thessalonians': [1, 2, 3, 4, 5],
  '2-thessalonians': [1, 2, 3],
  '1-timothy': [1, 2, 3, 4, 5, 6],
  '2-timothy': [1, 2, 3, 4],
  titus: [1, 2, 3],
  hebrews: Array.from({ length: 13 }, (_, i) => i + 1),
  james: [1, 2, 3, 4, 5],
  '1-peter': [1, 2, 3, 4, 5],
  '2-peter': [1, 2, 3],
  '1-john': [1, 2, 3, 4, 5],
  jude: [1],
  revelation: [1, 2, 3, 5, 8, 13, 19, 21, 22],
};

// Verified Desiring God chapters with any resources (from desiringgod.org/scripture)
const DG_RESOURCES_CHAPTERS: Record<string, number[]> = {
  genesis: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 17, 18, 22, 24, 33, 35, ...Array.from({ length: 14 }, (_, i) => i + 37)],
  exodus: [1, 3, 4, 5, 6, 9, 14, 15, 17, 18, 19, 20, 32, 33, 34],
  leviticus: [21, 23],
  numbers: [5, 6, 15, 32],
  deuteronomy: [4, 6, 7, 8, 10, 13, 18, 29, 30, 32, 33],
  joshua: [1],
  judges: [2, 6, 7, 16],
  ruth: [1, 2, 3, 4],
  '1-samuel': [1, 2, 7, 10, 12, 15, 16, 23, 27, 30],
  '2-samuel': Array.from({ length: 24 }, (_, i) => i + 1),
  '1-kings': [8, 10, 11, 12, 15, 18, 22],
  '2-kings': [2, 4, 18, 22],
  '1-chronicles': [29],
  '2-chronicles': [7, 12, 16, 20, 30, 32, 33, 34],
  ezra: [7, 8],
  nehemiah: [8, 9, 10],
  job: Array.from({ length: 42 }, (_, i) => i + 1),
  psalms: [
    1, 2, 4, 6, 8, 9, 10, 11, 14, 15, 16, 19, 22, 23, 25, 27, 29, 30, 31, 32,
    33, 34, 35, 36, 37, 40, 41, 42, 43, 45, 46, 50, 51, 55, 56, 57, 59, 60, 62,
    63, 67, 69, 71, 73, 77, 78, 79, 82, 84, 85, 86, 88, 90, 91, 92, 94, 95, 96,
    98, 100, 102, 103, 104, 105, 106, 108, 110, 111, 112, 115, 116, 117, 118, 119,
    121, 123, 126, 127, 131, 132, 133, 135, 139, 141, 142, 143, 145, 147, 148,
  ],
  proverbs: [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 31],
  ecclesiastes: [1, 3, 4, 7, 9, 12],
  'song-of-solomon': [1, 2, 3, 4, 5, 6, 7, 8],
  isaiah: [
    2, 6, 8, 9, 11, 12, 17, 20, 25, 26, 30, 36, 37, 40, 41, 42, 43, 44, 45, 46,
    48, 49, 51, 52, 53, 55, 56, 57, 58, 62, 64, 65, 66,
  ],
  jeremiah: [1, 2, 3, 5, 9, 12, 17, 23, 29, 31, 32, 45],
  lamentations: [3, 5],
  ezekiel: [2, 3, 16, 17, 20, 22, 36, 40, 41, 42, 43, 44, 45, 46, 47, 48],
  daniel: [3, 4, 5, 6, 7, 9, 10],
  hosea: [1, 2, 3, 6],
  joel: [1, 2, 3],
  amos: [4, 5, 6, 8],
  obadiah: [1],
  jonah: [1, 2, 3, 4],
  micah: [1, 2, 3, 4, 5, 6, 7],
  habakkuk: [1, 2, 3],
  zephaniah: [1, 3],
  haggai: [1, 2],
  zechariah: Array.from({ length: 14 }, (_, i) => i + 1),
  malachi: [1, 2, 3, 4],
  matthew: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28],
  mark: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 16],
  luke: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 24],
  john: Array.from({ length: 21 }, (_, i) => i + 1),
  acts: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 23, 26, 27],
  romans: Array.from({ length: 16 }, (_, i) => i + 1),
  '1-corinthians': Array.from({ length: 16 }, (_, i) => i + 1),
  '2-corinthians': Array.from({ length: 13 }, (_, i) => i + 1),
  galatians: [1, 2, 3, 4, 5, 6],
  ephesians: [1, 2, 3, 4, 5, 6],
  philippians: [1, 2, 3, 4],
  colossians: [1, 2, 3, 4],
  '1-thessalonians': [1, 2, 3, 4, 5],
  '2-thessalonians': [1, 2, 3],
  '1-timothy': [1, 2, 3, 4, 5, 6],
  '2-timothy': [1, 2, 3, 4],
  titus: [1, 2, 3],
  philemon: [1],
  hebrews: Array.from({ length: 13 }, (_, i) => i + 1),
  james: [1, 2, 3, 4, 5],
  '1-peter': [1, 2, 3, 4, 5],
  '2-peter': [1, 2, 3],
  '1-john': [1, 2, 3, 4, 5],
  '2-john': [1],
  '3-john': [1],
  jude: [1],
  revelation: [1, 2, 3, 4, 5, 6, 8, 13, 14, 17, 19, 20, 21, 22],
};

interface BpVideoEntry {
  slug: string;
  title: string;
  seriesLabel: string;
  format?: string;
  specificity?: 'chapter' | 'book';
}

const BP_SINGLE_BOOK_MAP: Record<string, BpVideoEntry> = {
  leviticus: { slug: 'leviticus', title: 'Leviticus Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  numbers: { slug: 'numbers', title: 'Numbers Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  deuteronomy: { slug: 'deuteronomy', title: 'Deuteronomy Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  joshua: { slug: 'joshua', title: 'Joshua Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  judges: { slug: 'judges', title: 'Judges Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  ruth: { slug: 'ruth', title: 'Ruth Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '1-samuel': { slug: '1-samuel', title: '1 Samuel Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '2-samuel': { slug: '2-samuel', title: '2 Samuel Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '1-kings': { slug: 'kings', title: '1–2 Kings Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '2-kings': { slug: 'kings', title: '1–2 Kings Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '1-chronicles': { slug: 'chronicles', title: '1–2 Chronicles Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '2-chronicles': { slug: 'chronicles', title: '1–2 Chronicles Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  ezra: { slug: 'ezra-nehemiah', title: 'Ezra–Nehemiah Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  nehemiah: { slug: 'ezra-nehemiah', title: 'Ezra–Nehemiah Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  esther: { slug: 'esther', title: 'Esther Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  job: { slug: 'job', title: 'Job Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  psalms: { slug: 'psalms', title: 'Psalms Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  proverbs: { slug: 'proverbs', title: 'Proverbs Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  ecclesiastes: { slug: 'ecclesiastes', title: 'Ecclesiastes Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  'song-of-solomon': { slug: 'song-songs', title: 'Song of Songs Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  jeremiah: { slug: 'jeremiah', title: 'Jeremiah Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  lamentations: { slug: 'lamentations', title: 'Lamentations Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  daniel: { slug: 'daniel', title: 'Daniel Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  hosea: { slug: 'hosea', title: 'Hosea Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  joel: { slug: 'joel', title: 'Joel Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  amos: { slug: 'amos', title: 'Amos Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  obadiah: { slug: 'obadiah', title: 'Obadiah Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  jonah: { slug: 'jonah', title: 'Jonah Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  micah: { slug: 'micah', title: 'Micah Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  nahum: { slug: 'nahum', title: 'Nahum Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  habakkuk: { slug: 'habakkuk', title: 'Habakkuk Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  zephaniah: { slug: 'zephaniah', title: 'Zephaniah Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  haggai: { slug: 'haggai', title: 'Haggai Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  zechariah: { slug: 'zechariah', title: 'Zechariah Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  malachi: { slug: 'malachi', title: 'Malachi Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  mark: { slug: 'mark', title: 'Gospel of Mark Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '1-corinthians': { slug: '1-corinthians', title: '1 Corinthians Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '2-corinthians': { slug: '2-corinthians', title: '2 Corinthians Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  galatians: { slug: 'galatians', title: 'Galatians Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  ephesians: { slug: 'ephesians', title: 'Ephesians Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  philippians: { slug: 'philippians', title: 'Philippians Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  colossians: { slug: 'colossians', title: 'Colossians Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '1-thessalonians': { slug: '1-thessalonians', title: '1 Thessalonians Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '2-thessalonians': { slug: '2-thessalonians', title: '2 Thessalonians Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '1-timothy': { slug: '1-timothy', title: '1 Timothy Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '2-timothy': { slug: '2-timothy', title: '2 Timothy Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  titus: { slug: 'titus', title: 'Titus Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  philemon: { slug: 'philemon', title: 'Philemon Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  hebrews: { slug: 'hebrews', title: 'Hebrews Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  james: { slug: 'james', title: 'James Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '1-peter': { slug: '1-peter', title: '1 Peter Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '2-peter': { slug: '2-peter', title: '2 Peter Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '1-john': { slug: '1-3-john', title: '1–3 John Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '2-john': { slug: '1-3-john', title: '1–3 John Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  '3-john': { slug: '1-3-john', title: '1–3 John Book Overview', seriesLabel: 'BibleProject · Book Overview' },
  jude: { slug: 'jude', title: 'Jude Book Overview', seriesLabel: 'BibleProject · Book Overview' },
};

function getBibleProjectOverviewForBookChapter(bookId: string, chapter: number): BpVideoEntry | null {
  switch (bookId) {
    case 'genesis':
      return chapter <= 11
        ? { slug: 'genesis-1-11', title: 'Genesis 1–11 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' }
        : { slug: 'genesis-12-50', title: 'Genesis 12–50 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' };
    case 'exodus':
      return chapter <= 18
        ? { slug: 'exodus-1-18', title: 'Exodus 1–18 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' }
        : { slug: 'exodus-19-40', title: 'Exodus 19–40 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' };
    case 'isaiah':
      return chapter <= 39
        ? { slug: 'isaiah-1-39', title: 'Isaiah 1–39 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' }
        : { slug: 'isaiah-40-66', title: 'Isaiah 40–66 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' };
    case 'ezekiel':
      return chapter <= 33
        ? { slug: 'ezekiel-1-33', title: 'Ezekiel 1–33 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' }
        : { slug: 'ezekiel-34-48', title: 'Ezekiel 34–48 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' };
    case 'matthew':
      return chapter <= 13
        ? { slug: 'matthew-1-13', title: 'Matthew 1–13 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' }
        : { slug: 'matthew-14-28', title: 'Matthew 14–28 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' };
    case 'luke':
      return chapter <= 9
        ? { slug: 'luke-1-9', title: 'Luke 1–9 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' }
        : { slug: 'luke-10-24', title: 'Luke 10–24 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' };
    case 'john':
      return chapter <= 12
        ? { slug: 'john-1-12', title: 'John 1–12 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' }
        : { slug: 'john-13-21', title: 'John 13–21 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' };
    case 'acts':
      return chapter <= 12
        ? { slug: 'acts-1-12', title: 'Acts 1–12 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' }
        : { slug: 'acts-13-28', title: 'Acts 13–28 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' };
    case 'romans':
      return chapter <= 4
        ? { slug: 'romans-1-4', title: 'Romans 1–4 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' }
        : { slug: 'romans-5-16', title: 'Romans 5–16 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' };
    case 'revelation':
      return chapter <= 11
        ? { slug: 'revelation-1-11', title: 'Revelation 1–11 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' }
        : { slug: 'revelation-12-22', title: 'Revelation 12–22 Book Overview', seriesLabel: 'BibleProject · Book Overview', specificity: 'book' };
    default: {
      const single = BP_SINGLE_BOOK_MAP[bookId];
      return single ? { ...single, specificity: 'book' } : null;
    }
  }
}

function getBibleProjectDeepVideosForPassage(bookId: string, chapter: number): BpVideoEntry[] {
  const extras: BpVideoEntry[] = [];

  if (bookId === 'genesis' && chapter === 1) {
    extras.push({
      slug: 'genesis-1',
      title: 'Genesis 1 Visual Commentary',
      seriesLabel: 'BibleProject · Creation Series',
      format: 'Video Commentary',
      specificity: 'chapter',
    });
    extras.push({
      slug: 'heaven-and-earth',
      title: 'Heaven & Earth Biblical Theme',
      seriesLabel: 'BibleProject · Biblical Themes',
      format: 'Thematic Video',
      specificity: 'chapter',
    });
  } else if (bookId === 'genesis' && (chapter === 2 || chapter === 3)) {
    extras.push({
      slug: 'tree-of-life',
      title: 'Tree of Life Biblical Theme',
      seriesLabel: 'BibleProject · Biblical Themes',
      format: 'Thematic Video',
      specificity: 'chapter',
    });
  } else if (bookId === 'exodus' && chapter === 12) {
    extras.push({
      slug: 'what-is-passover',
      title: 'What Is Passover?',
      seriesLabel: 'BibleProject · Exodus Series',
      format: 'Video Study',
      specificity: 'chapter',
    });
  } else if (bookId === 'exodus' && (chapter === 19 || chapter === 20)) {
    extras.push({
      slug: 'the-10-commandments-as-wisdom',
      title: 'The 10 Commandments as Wisdom',
      seriesLabel: 'BibleProject · Ten Commandments',
      format: 'Video Study',
      specificity: 'chapter',
    });
  } else if (bookId === 'exodus' && (chapter === 33 || chapter === 34)) {
    extras.push({
      slug: 'character-of-god-compassion',
      title: 'Compassion — Character of God',
      seriesLabel: 'BibleProject · Character of God',
      format: 'Word & Theme Video',
      specificity: 'chapter',
    });
  } else if (bookId === 'deuteronomy' && chapter === 6) {
    extras.push({
      slug: 'shema-listen',
      title: 'Shema / Listen Word Study',
      seriesLabel: 'BibleProject · Shema Series',
      format: 'Word Study Video',
      specificity: 'chapter',
    });
  } else if (bookId === 'deuteronomy' && chapter === 32) {
    extras.push({
      slug: 'divine-council',
      title: 'The Divine Council & Sons of God',
      seriesLabel: 'BibleProject · Spiritual Beings',
      format: 'Thematic Video',
      specificity: 'chapter',
    });
    extras.push({
      slug: 'elohim',
      title: 'Elohim — Spiritual Beings Word Study',
      seriesLabel: 'BibleProject · Spiritual Beings',
      format: 'Word Study Video',
      specificity: 'chapter',
    });
  } else if (bookId === 'psalms') {
    if (chapter === 1) {
      extras.push({
        slug: 'psalm-1',
        title: 'Psalm 1 Visual Commentary',
        seriesLabel: 'BibleProject · Visual Commentary',
        format: 'Video Commentary',
        specificity: 'chapter',
      });
    } else if (chapter === 8) {
      extras.push({
        slug: 'psalm-8',
        title: 'Psalm 8 Visual Commentary',
        seriesLabel: 'BibleProject · Visual Commentary',
        format: 'Video Commentary',
        specificity: 'chapter',
      });
    } else if (chapter === 148) {
      extras.push({
        slug: 'psalm-148',
        title: 'Psalm 148 Visual Commentary',
        seriesLabel: 'BibleProject · Visual Commentary',
        format: 'Video Commentary',
        specificity: 'chapter',
      });
    }
    extras.push({
      slug: 'art-biblical-poetry',
      title: 'How to Read Biblical Poetry',
      seriesLabel: 'BibleProject · How to Read the Bible',
      format: 'Literary Guide Video',
      specificity: 'book',
    });
  } else if (bookId === 'proverbs' && chapter === 8) {
    extras.push({
      slug: 'proverbs-8',
      title: 'Proverbs 8 Visual Commentary',
      seriesLabel: 'BibleProject · Visual Commentary',
      format: 'Video Commentary',
      specificity: 'chapter',
    });
  } else if (bookId === 'isaiah' && (chapter === 52 || chapter === 53)) {
    extras.push({
      slug: 'sacrifice-and-atonement',
      title: 'Sacrifice & Atonement Biblical Theme',
      seriesLabel: 'BibleProject · Biblical Themes',
      format: 'Thematic Video',
      specificity: 'chapter',
    });
    extras.push({
      slug: 'messiah',
      title: 'The Messiah Biblical Theme',
      seriesLabel: 'BibleProject · Biblical Themes',
      format: 'Thematic Video',
      specificity: 'chapter',
    });
  } else if (bookId === 'isaiah' && chapter === 61) {
    extras.push({
      slug: 'isaiah-61',
      title: 'Isaiah 61 Visual Commentary',
      seriesLabel: 'BibleProject · Visual Commentary',
      format: 'Video Commentary',
      specificity: 'chapter',
    });
  } else if (bookId === 'matthew' && chapter === 5) {
    extras.push({
      slug: 'matthew-5-3-16-beatitudes',
      title: 'Matthew 5:3–16: The Beatitudes',
      seriesLabel: 'BibleProject · Sermon on the Mount',
      format: 'Video Commentary',
      specificity: 'chapter',
    });
    extras.push({
      slug: 'intro-to-sermon-on-the-mount',
      title: 'Intro to the Sermon on the Mount',
      seriesLabel: 'BibleProject · Sermon on the Mount',
      format: 'Video Overview',
      specificity: 'chapter',
    });
  } else if (bookId === 'matthew' && chapter === 6) {
    extras.push({
      slug: 'matthew-6-9-13-prayer-jesus',
      title: 'Matthew 6:9–13: The Prayer of Jesus',
      seriesLabel: 'BibleProject · Sermon on the Mount',
      format: 'Video Commentary',
      specificity: 'chapter',
    });
  } else if (bookId === 'matthew' && chapter === 7) {
    extras.push({
      slug: 'matthew-7-24-27-two-houses',
      title: 'Matthew 7:24–27: The Two Houses',
      seriesLabel: 'BibleProject · Sermon on the Mount',
      format: 'Video Commentary',
      specificity: 'chapter',
    });
  } else if (bookId === 'luke') {
    if (chapter <= 2) {
      extras.push({
        slug: 'gospel-luke-1',
        title: 'The Birth of Jesus (Luke 1–2)',
        seriesLabel: 'BibleProject · Luke–Acts Series',
        format: 'Series Video',
        specificity: 'chapter',
      });
    } else if (chapter <= 8) {
      extras.push({
        slug: 'gospel-luke-2',
        title: 'The Baptism of Jesus (Luke 3–9)',
        seriesLabel: 'BibleProject · Luke–Acts Series',
        format: 'Series Video',
        specificity: 'chapter',
      });
    } else if (chapter <= 18) {
      extras.push({
        slug: 'gospel-luke-3',
        title: 'The Prodigal Son (Luke 9–19)',
        seriesLabel: 'BibleProject · Luke–Acts Series',
        format: 'Series Video',
        specificity: 'chapter',
      });
    } else if (chapter <= 23) {
      extras.push({
        slug: 'gospel-luke-4',
        title: 'The Crucifixion of Jesus (Luke 19–23)',
        seriesLabel: 'BibleProject · Luke–Acts Series',
        format: 'Series Video',
        specificity: 'chapter',
      });
    } else {
      extras.push({
        slug: 'gospel-luke-5',
        title: 'The Resurrection of Jesus (Luke 24)',
        seriesLabel: 'BibleProject · Luke–Acts Series',
        format: 'Series Video',
        specificity: 'chapter',
      });
    }
  } else if (bookId === 'john' && chapter === 1) {
    extras.push({
      slug: 'john-1',
      title: 'John 1 Visual Bible Commentary',
      seriesLabel: 'BibleProject · Creation Series',
      format: 'Video Commentary',
      specificity: 'chapter',
    });
  } else if (bookId === 'acts') {
    if (chapter <= 7) {
      extras.push({
        slug: 'gospel-acts-1',
        title: 'Pentecost (Acts 1–7)',
        seriesLabel: 'BibleProject · Luke–Acts Series',
        format: 'Series Video',
        specificity: 'chapter',
      });
    } else if (chapter <= 12) {
      extras.push({
        slug: 'gospel-acts-2',
        title: 'The Apostle Paul (Acts 8–12)',
        seriesLabel: 'BibleProject · Luke–Acts Series',
        format: 'Series Video',
        specificity: 'chapter',
      });
    } else if (chapter <= 20) {
      extras.push({
        slug: 'gospel-acts-3',
        title: "Paul's Missionary Journeys (Acts 13–20)",
        seriesLabel: 'BibleProject · Luke–Acts Series',
        format: 'Series Video',
        specificity: 'chapter',
      });
    } else {
      extras.push({
        slug: 'gospel-acts-4',
        title: 'Bound for Rome (Acts 21–28)',
        seriesLabel: 'BibleProject · Luke–Acts Series',
        format: 'Series Video',
        specificity: 'chapter',
      });
    }
  } else if (
    bookId === 'romans' ||
    bookId === '1-corinthians' ||
    bookId === '2-corinthians' ||
    bookId === 'galatians' ||
    bookId === 'ephesians' ||
    bookId === 'philippians' ||
    bookId === 'colossians' ||
    bookId === '1-thessalonians' ||
    bookId === '2-thessalonians' ||
    bookId === '1-timothy' ||
    bookId === '2-timothy' ||
    bookId === 'titus' ||
    bookId === 'philemon'
  ) {
    extras.push({
      slug: 'new-testament-letters-literary-context',
      title: 'How to Read New Testament Letters',
      seriesLabel: 'BibleProject · How to Read the Bible',
      format: 'Literary Guide Video',
      specificity: 'book',
    });
  } else if (bookId === 'hebrews' && (chapter === 9 || chapter === 10)) {
    extras.push({
      slug: 'jesus-the-royal-priest',
      title: 'Jesus the Royal Priest',
      seriesLabel: 'BibleProject · Royal Priest Theme',
      format: 'Thematic Video',
      specificity: 'chapter',
    });
    extras.push({
      slug: 'sacrifice-and-atonement',
      title: 'Sacrifice & Atonement Biblical Theme',
      seriesLabel: 'BibleProject · Biblical Themes',
      format: 'Thematic Video',
      specificity: 'chapter',
    });
  } else if (bookId === 'revelation') {
    extras.push({
      slug: 'apocalyptic-literature',
      title: 'How to Read Apocalyptic Literature',
      seriesLabel: 'BibleProject · How to Read the Bible',
      format: 'Literary Guide Video',
      specificity: 'book',
    });
  }

  return extras;
}

export function getBibleProjectVideosForPassage(
  bookId: string,
  chapter: number,
): LivingEchoLink[] {
  const normBook = bookId.trim().toLowerCase();
  const safeCh = Math.max(1, Math.floor(chapter || 1));
  const deepEntries = getBibleProjectDeepVideosForPassage(normBook, safeCh);
  const overview = getBibleProjectOverviewForBookChapter(normBook, safeCh);

  const combined: BpVideoEntry[] = [];
  const seenSlugs = new Set<string>();

  for (const entry of [...deepEntries, ...(overview ? [overview] : [])]) {
    if (seenSlugs.has(entry.slug)) continue;
    seenSlugs.add(entry.slug);
    combined.push(entry);
  }

  return combined.map((entry) => ({
    id: `bp-${normBook}-${safeCh}-${entry.slug}`,
    speakerOrMinistry: 'BibleProject',
    ministryLabel: entry.seriesLabel,
    title: entry.title,
    year: '2016–2025',
    format: entry.format ?? 'Video Overview',
    url: `https://bibleproject.com/videos/${entry.slug}/`,
    specificity: entry.specificity ?? 'book',
  }));
}

export function getTimKellerLinkForPassage(
  bookId: string,
  chapter: number,
): LivingEchoLink | null {
  const normBook = bookId.trim().toLowerCase();
  const safeCh = Math.max(1, Math.floor(chapter || 1));
  const meta = BOOK_LINK_META[normBook];
  const bookName = meta?.name ?? normBook;

  const chapterSlug = normBook === 'psalms' ? `psalm-${safeCh}` : `${normBook}-${safeCh}`;
  if (TIM_KELLER_CHAPTER_SLUGS.has(chapterSlug)) {
    const chLabel = normBook === 'psalms' ? `Psalm ${safeCh}` : `${bookName} ${safeCh}`;
    return {
      id: `tk-${chapterSlug}`,
      speakerOrMinistry: 'Tim Keller',
      ministryLabel: `Gospel in Life · ${chLabel}`,
      title: `Tim Keller Sermons on ${chLabel}`,
      year: '1989–2023',
      format: 'Audio Sermon Archive',
      url: `https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=${chapterSlug}`,
      specificity: 'chapter',
    };
  }

  if (TIM_KELLER_BOOK_SLUGS.has(normBook)) {
    return {
      id: `tk-${normBook}`,
      speakerOrMinistry: 'Tim Keller',
      ministryLabel: `Gospel in Life · ${bookName}`,
      title: `Tim Keller Sermons on ${bookName}`,
      year: '1989–2023',
      format: 'Audio Sermon Archive',
      url: `https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=${normBook}`,
      specificity: 'book',
    };
  }

  return null;
}

export function getDesiringGodLinkForPassage(
  bookId: string,
  chapter: number,
): LivingEchoLink | null {
  const normBook = bookId.trim().toLowerCase();
  const safeCh = Math.max(1, Math.floor(chapter || 1));
  const meta = BOOK_LINK_META[normBook];
  const bookName = meta?.name ?? normBook;
  const chLabel = normBook === 'psalms' ? `Psalm ${safeCh}` : `${bookName} ${safeCh}`;

  const msgChapters = DG_MESSAGES_CHAPTERS[normBook];
  if (msgChapters && msgChapters.includes(safeCh)) {
    return {
      id: `dg-${normBook}-${safeCh}-messages`,
      speakerOrMinistry: 'John Piper',
      ministryLabel: 'Desiring God · Scripture Index',
      title: `Messages on ${chLabel}`,
      year: '1980–2025',
      format: 'Sermon Archive',
      url: `https://www.desiringgod.org/scripture/${normBook}/${safeCh}/messages`,
      specificity: 'chapter',
    };
  }

  const resChapters = DG_RESOURCES_CHAPTERS[normBook];
  if (resChapters && resChapters.includes(safeCh)) {
    return {
      id: `dg-${normBook}-${safeCh}`,
      speakerOrMinistry: 'John Piper',
      ministryLabel: 'Desiring God · Scripture Index',
      title: `Resources & Articles on ${chLabel}`,
      year: '1980–2025',
      format: 'Study Archive',
      url: `https://www.desiringgod.org/scripture/${normBook}/${safeCh}`,
      specificity: 'chapter',
    };
  }

  if (msgChapters && msgChapters.length > 0) {
    return {
      id: `dg-${normBook}-messages`,
      speakerOrMinistry: 'John Piper',
      ministryLabel: 'Desiring God · Scripture Index',
      title: `Messages on ${bookName}`,
      year: '1980–2025',
      format: 'Sermon Archive',
      url: `https://www.desiringgod.org/scripture/${normBook}/messages`,
      specificity: 'book',
    };
  }

  if (resChapters && resChapters.length > 0) {
    return {
      id: `dg-${normBook}`,
      speakerOrMinistry: 'John Piper',
      ministryLabel: 'Desiring God · Scripture Index',
      title: `Resources & Studies on ${bookName}`,
      year: '1980–2025',
      format: 'Study Archive',
      url: `https://www.desiringgod.org/scripture/${normBook}`,
      specificity: 'book',
    };
  }

  return null;
}

function normalizeEchoUrl(url: string): string {
  return url.trim().replace(/\/+$/, '').toLowerCase();
}

export function getLivingEchoesForPassage(
  bookId: string,
  chapter: number,
  curatedEchoes?: LivingEchoLink[],
): LivingEchoLink[] {
  const result: LivingEchoLink[] = [];
  const seenUrls = new Set<string>();

  const pushUnique = (item: LivingEchoLink | null | undefined) => {
    if (!item || !item.url) return;
    const norm = normalizeEchoUrl(item.url);
    if (seenUrls.has(norm)) return;
    seenUrls.add(norm);
    result.push(item);
  };

  if (curatedEchoes) {
    for (const item of curatedEchoes) {
      pushUnique({ ...item, specificity: item.specificity ?? 'verse' });
    }
  }

  const preacherLinks = getPreacherAndScholarLinksForPassage(bookId, chapter);
  for (const item of preacherLinks) {
    pushUnique(item);
  }

  const tk = getTimKellerLinkForPassage(bookId, chapter);
  pushUnique(tk);

  const bpList = getBibleProjectVideosForPassage(bookId, chapter);
  for (const bp of bpList) {
    pushUnique(bp);
  }

  const dg = getDesiringGodLinkForPassage(bookId, chapter);
  pushUnique(dg);

  return result;
}
