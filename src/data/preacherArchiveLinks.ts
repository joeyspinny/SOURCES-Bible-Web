import type { LivingEchoLink } from './curatedWitnesses';
import { BOOK_LINK_META } from './livingEchoesLinks';

// Verified MLJ Trust chapter-level /scripture/<book>/<chapter>/ pages (HTTP 200 verified)
const MLJ_VERIFIED_CHAPTERS: Record<string, number[]> = {
  genesis: [3, 6, 11, 12, 26, 32],
  exodus: [20, 24, 33],
  '1-samuel': [5, 12, 15],
  '1-kings': [8],
  job: [28],
  psalms: [1, 2, 8, 14, 16, 27, 42, 50, 63, 73, 78, 84, 92, 107, 118, 149],
  isaiah: [5, 9, 22, 40, 52, 62, 63, 64],
  jeremiah: [9, 17, 31, 36],
  ezekiel: [3, 13, 17, 36],
  daniel: [6, 7],
  matthew: [1, 4, 6, 7, 9, 11, 14, 16, 18, 20, 22, 24, 28],
  mark: [9, 10, 12],
  luke: [2, 3, 4, 5, 7, 8, 9, 10, 12, 13, 14, 16, 17, 18, 19, 21, 23, 24],
  john: [1, 2, 3, 4, 5, 7, 8, 10, 12, 13, 14, 17, 18, 19, 20],
  acts: [2, 3, 4, 5, 6, 7, 8, 9, 12, 16, 17, 19, 20, 23, 24, 26],
  romans: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  '1-corinthians': [2, 3, 4, 6, 12, 13, 14, 15],
  '2-corinthians': [4, 5, 13],
  galatians: [4, 5, 6],
  ephesians: [1, 2, 3, 4, 5, 6],
  colossians: [1, 2],
  '1-thessalonians': [5],
  '2-thessalonians': [2],
  '1-timothy': [2, 3],
  '2-timothy': [2],
  hebrews: [2, 4, 6, 8, 10, 11, 12, 13],
  '1-peter': [1, 2, 4],
  '2-peter': [3],
  revelation: [21],
};

// Verified MLJ Trust book-level /scripture/<book>/ pages (HTTP 200 verified)
const MLJ_VERIFIED_BOOK_SLUGS = new Set<string>([
  'genesis', 'exodus', 'numbers', 'deuteronomy', 'joshua', 'judges',
  '1-samuel', '1-kings', '2-kings', 'job', 'psalms', 'isaiah',
  'jeremiah', 'ezekiel', 'daniel', 'amos', 'micah', 'matthew', 'mark',
  'luke', 'john', 'acts', 'romans', '1-corinthians', '2-corinthians',
  'galatians', 'ephesians', 'philippians', 'colossians', '1-thessalonians',
  '2-thessalonians', '1-timothy', '2-timothy', 'titus', 'hebrews', 'james',
  '1-peter', '2-peter', 'jude', 'revelation',
]);

// Edwards' Notes on the Bible (CCEL Works Vol. 2, Section XIV) Roman numeral subsections
const EDWARDS_BIBLE_NOTES_SECTION: Record<string, string> = {
  genesis: 'ii',
  exodus: 'iii',
  leviticus: 'iv',
  numbers: 'iv',
  deuteronomy: 'iv',
  joshua: 'v',
  judges: 'vi',
  ruth: 'vi',
  '1-samuel': 'vi',
  '2-samuel': 'vi',
  '1-kings': 'vi',
  '2-kings': 'vi',
  '1-chronicles': 'vi',
  '2-chronicles': 'vi',
  ezra: 'vii',
  nehemiah: 'vii',
  esther: 'vii',
  job: 'viii',
  psalms: 'ix',
  proverbs: 'x',
  ecclesiastes: 'x',
  'song-of-solomon': 'x',
  isaiah: 'xi',
  jeremiah: 'xii',
  lamentations: 'xii',
  ezekiel: 'xiii',
  daniel: 'xiv',
  hosea: 'xv',
  joel: 'xv',
  amos: 'xv',
  obadiah: 'xv',
  jonah: 'xv',
  micah: 'xv',
  nahum: 'xv',
  habakkuk: 'xv',
  zephaniah: 'xv',
  haggai: 'xv',
  zechariah: 'xv',
  malachi: 'xv',
  matthew: 'xvi',
  mark: 'xvii',
  luke: 'xviii',
  john: 'xix',
  acts: 'xx',
  romans: 'xxi',
  '1-corinthians': 'xxii',
  '2-corinthians': 'xxii',
  galatians: 'xxiii',
  ephesians: 'xxiii',
  philippians: 'xxiii',
  colossians: 'xxiii',
  '1-thessalonians': 'xxiii',
  '2-thessalonians': 'xxiii',
  '1-timothy': 'xxiii',
  '2-timothy': 'xxiii',
  titus: 'xxiv',
  philemon: 'xxiv',
  hebrews: 'xxiv',
  james: 'xxiv',
  '1-peter': 'xxiv',
  '2-peter': 'xxiv',
  '1-john': 'xxiv',
  '2-john': 'xxiv',
  '3-john': 'xxiv',
  jude: 'xxiv',
  revelation: 'xxiv',
};

export function getSpurgeonLinksForPassage(
  bookId: string,
  chapter: number,
): LivingEchoLink[] {
  const normBook = bookId.trim().toLowerCase();
  const bookName = BOOK_LINK_META[normBook]?.name ?? normBook;
  const links: LivingEchoLink[] = [];

  if (normBook === '2-john') {
    links.push({
      id: 'chs-archive-2john',
      speakerOrMinistry: 'Spurgeon',
      ministryLabel: 'The Spurgeon Library · Scripture Index',
      title: 'C.H. Spurgeon Sermon Scripture Index',
      year: '1855–1892',
      format: 'Sermon Archive',
      url: 'https://www.spurgeon.org/sermons/scripture',
      contextNote:
        'Browse Charles Spurgeon’s Metropolitan Tabernacle Pulpit archive indexed across Scripture.',
      specificity: 'book',
    });
  } else {
    links.push({
      id: `chs-scripture-${normBook}`,
      speakerOrMinistry: 'Spurgeon',
      ministryLabel: `The Spurgeon Library · ${bookName}`,
      title: `Spurgeon Sermons on ${bookName}`,
      year: '1855–1892',
      format: 'Sermon Archive',
      url: `https://www.spurgeon.org/sermons/scripture/${normBook}`,
      contextNote: `Chapter-by-chapter index of Charles Spurgeon’s sermons preached across ${bookName}.`,
      specificity: 'book',
    });
  }

  if (normBook === 'psalms') {
    links.push({
      id: 'chs-treasury-david',
      speakerOrMinistry: 'Spurgeon',
      ministryLabel: 'CCEL · The Treasury of David',
      title: 'The Treasury of David (Exposition of the Psalms)',
      year: '1870–1885',
      format: 'Multi-Volume Commentary',
      url: 'https://www.ccel.org/ccel/spurgeon/treasury-series/treasury-series',
      contextNote:
        'Spurgeon’s monumental seven-volume devotional and historical treasury on all 150 Psalms.',
      specificity: 'book',
    });
  } else if (normBook === 'ephesians' && (chapter === 1 || chapter === 2)) {
    links.push({
      id: 'chs-sermon-dei-gratia',
      speakerOrMinistry: 'Spurgeon',
      ministryLabel: 'The Spurgeon Library · Sermon',
      title: 'Dei Gratia — By the Grace of God',
      year: '1855–1892',
      format: 'Full Sermon Text',
      url: 'https://www.spurgeon.org/resource-library/sermons/dei-gratia/',
      contextNote:
        'Spurgeon’s classic exposition of sovereign grace, echoing Ephesians 1–2 and 1 Corinthians 15:10.',
      specificity: 'chapter',
    });
  } else if (normBook === '1-timothy' && chapter === 3) {
    links.push({
      id: 'chs-sermon-1153',
      speakerOrMinistry: 'Spurgeon',
      ministryLabel: 'Blue Letter Bible · Sermon No. 1153',
      title: 'The Matchless Mystery (1 Timothy 3:16)',
      year: '1874',
      format: 'Full Sermon Text',
      url: 'https://www.blueletterbible.org/comm/spurgeon_charles/sermons/1153.cfm',
      contextNote:
        'Spurgeon’s January 1874 sermon meditating on the six-line Incarnation hymn of 1 Timothy 3:16.',
      specificity: 'chapter',
    });
  }

  return links;
}

export function getEdwardsLinksForPassage(
  bookId: string,
  chapter: number,
): LivingEchoLink[] {
  const normBook = bookId.trim().toLowerCase();
  const bookName = BOOK_LINK_META[normBook]?.name ?? normBook;
  const links: LivingEchoLink[] = [];

  // Landmark sermon / treatise deep links first
  if (normBook === 'deuteronomy' && chapter === 32) {
    links.push({
      id: 'je-sinners-angry-god',
      speakerOrMinistry: 'Edwards',
      ministryLabel: 'CCEL · Enfield Sermon (1741)',
      title: 'Sinners in the Hands of an Angry God (Deut. 32:35)',
      year: '1741',
      format: 'Full Sermon Text',
      url: 'https://www.ccel.org/ccel/edwards/sermons.sinners.html',
      contextNote:
        'Jonathan Edwards’s historic 1741 First Great Awakening sermon warning of the urgency of mercy on Deuteronomy 32:35.',
      specificity: 'chapter',
    });
  } else if (normBook === 'matthew' && chapter === 16) {
    links.push({
      id: 'je-supernatural-light',
      speakerOrMinistry: 'Edwards',
      ministryLabel: 'CCEL · Northampton (1734)',
      title: 'A Divine and Supernatural Light (Matt. 16:17)',
      year: '1734',
      format: 'Full Sermon Text',
      url: 'https://www.ccel.org/ccel/edwards/sermons.supernatural_light.html',
      contextNote:
        'Edwards’s classic 1734 discourse on Peter’s revelation in Matthew 16:17—distinguishing knowing about honey from tasting its sweetness.',
      specificity: 'chapter',
    });
  } else if (normBook === '1-corinthians' && chapter === 13) {
    links.push({
      id: 'je-charity-fruits',
      speakerOrMinistry: 'Edwards',
      ministryLabel: 'Internet Archive · 15 Lectures on 1 Cor. 13',
      title: 'Charity and Its Fruits (1 Corinthians 13)',
      year: '1738',
      format: 'Public Domain Book',
      url: 'https://archive.org/details/charityitsfruits00edwa',
      contextNote:
        'Edwards’s fifteen sermons walking verse-by-verse through 1 Corinthians 13, culminating in “Heaven Is a World of Love.”',
      specificity: 'chapter',
    });
  } else if (normBook === 'revelation' && chapter === 5) {
    links.push({
      id: 'je-excellency-christ',
      speakerOrMinistry: 'Edwards',
      ministryLabel: 'CCEL · Classic Sermon (1734)',
      title: 'The Excellency of Christ (Rev. 5:5–6)',
      year: '1734',
      format: 'Full Sermon Text',
      url: 'https://www.ccel.org/ccel/edwards/sermons.excellency.html',
      contextNote:
        'Edwards contemplates how Lion-like majesty and Lamb-like meekness meet in Christ on Revelation 5:5–6.',
      specificity: 'chapter',
    });
  } else if (normBook === 'psalms' && chapter === 73) {
    links.push({
      id: 'je-portion-righteous',
      speakerOrMinistry: 'Edwards',
      ministryLabel: 'CCEL · Works Vol. 2',
      title: 'The Portion of the Righteous (Psalm 73:25)',
      year: '1730s',
      format: 'Full Sermon Text',
      url: 'https://www.ccel.org/ccel/edwards/works2/works2.xv.viii.html',
      contextNote:
        'Edwards’s penetrating exposition of Psalm 73:25 on loving God Himself above every created gift.',
      specificity: 'chapter',
    });
  } else if (normBook === 'romans' && (chapter === 3 || chapter === 4 || chapter === 5)) {
    links.push({
      id: 'je-justification-faith',
      speakerOrMinistry: 'Edwards',
      ministryLabel: 'CCEL · Works Vol. 1 (1738)',
      title: 'Justification by Faith Alone',
      year: '1738',
      format: 'Treatise Text',
      url: 'https://www.ccel.org/ccel/edwards/works1/works1.xiii.ii.html',
      contextNote:
        'Edwards’s sustained theological defense of Paul’s teaching in Romans 3–5 that faith receives Christ rather than earning merit.',
      specificity: 'chapter',
    });
  } else if (
    (normBook === 'genesis' && chapter === 1) ||
    (normBook === 'ephesians' && chapter === 1) ||
    (normBook === 'colossians' && chapter === 1)
  ) {
    links.push({
      id: 'je-end-creation',
      speakerOrMinistry: 'Edwards',
      ministryLabel: 'CCEL · Works Vol. 1',
      title: 'The End for Which God Created the World',
      year: '1765',
      format: 'Treatise Text',
      url: 'https://www.ccel.org/ccel/edwards/works1/works1.iv.html',
      contextNote:
        'Edwards unites Genesis 1, Ephesians 1, and Colossians 1 around God’s self-communicating glory and human joy.',
      specificity: 'chapter',
    });
  } else if (normBook === 'genesis' && chapter === 3) {
    links.push({
      id: 'je-work-redemption',
      speakerOrMinistry: 'Edwards',
      ministryLabel: 'CCEL · Works Vol. 1 (1739)',
      title: 'A History of the Work of Redemption',
      year: '1739',
      format: 'Treatise Text',
      url: 'https://www.ccel.org/ccel/edwards/works1/works1.xii.html',
      contextNote:
        'Edwards traces God’s redemptive plan beginning immediately at Genesis 3:15 across all of history.',
      specificity: 'chapter',
    });
  } else if (normBook === '1-corinthians' && chapter === 1) {
    links.push({
      id: 'je-god-glorified',
      speakerOrMinistry: 'Edwards',
      ministryLabel: 'CCEL · Boston Lecture (1731)',
      title: "God Glorified in Man's Dependence (1 Cor. 1:29–31)",
      year: '1731',
      format: 'Full Sermon Text',
      url: 'https://www.ccel.org/ccel/edwards/sermons.dependence.html',
      contextNote:
        'Edwards’s first published sermon, arguing from 1 Corinthians 1:29–31 that all salvation leaves humanity boasting only in the Lord.',
      specificity: 'chapter',
    });
  } else if (normBook === 'luke' && chapter === 22) {
    links.push({
      id: 'je-christs-agony',
      speakerOrMinistry: 'Edwards',
      ministryLabel: 'CCEL · Classic Sermon',
      title: "Christ's Agony in Gethsemane (Luke 22:44)",
      year: '1730s–1740s',
      format: 'Full Sermon Text',
      url: 'https://www.ccel.org/ccel/edwards/sermons.agony.html',
      contextNote:
        'Edwards meditates on the spiritual weight Christ bore in Gethsemane on Luke 22:44.',
      specificity: 'chapter',
    });
  } else if ((normBook === 'john' && chapter === 14) || (normBook === 'revelation' && chapter === 21)) {
    links.push({
      id: 'je-many-mansions',
      speakerOrMinistry: 'Edwards',
      ministryLabel: 'CCEL · Classic Sermon',
      title: 'Many Mansions in My Father’s House (John 14:2)',
      year: '1730s–1740s',
      format: 'Full Sermon Text',
      url: 'https://www.ccel.org/ccel/edwards/sermons.mansions.html',
      contextNote:
        'Edwards expounds Christ’s promise of the eternal home prepared for believers.',
      specificity: 'chapter',
    });
  } else if (normBook === '1-peter' && chapter === 1) {
    links.push({
      id: 'je-religious-affections',
      speakerOrMinistry: 'Edwards',
      ministryLabel: 'CCEL · Awakening Classic (1746)',
      title: 'A Treatise Concerning Religious Affections (1 Pet. 1:8)',
      year: '1746',
      format: 'Treatise Text',
      url: 'https://www.ccel.org/ccel/edwards/affections/affections.toc.html',
      contextNote:
        'Edwards’s masterwork on spiritual discernment, built directly on 1 Peter 1:8 (“Whom having not seen, ye love”).',
      specificity: 'chapter',
    });
  } else if (normBook === 'ruth') {
    links.push({
      id: 'je-ruth-discourse',
      speakerOrMinistry: 'Edwards',
      ministryLabel: 'CCEL · Works Vol. 1',
      title: 'Discourse on Ruth 1:16',
      year: '1738',
      format: 'Full Sermon Text',
      url: 'https://www.ccel.org/ccel/edwards/works1/works1.xiii.v.html',
      contextNote:
        'Edwards’s searching discourse on Ruth’s steadfast resolve (“Your people shall be my people, and your God my God”).',
      specificity: chapter === 1 ? 'chapter' : 'book',
    });
  }

  const sectionRoman = EDWARDS_BIBLE_NOTES_SECTION[normBook];
  if (sectionRoman) {
    links.push({
      id: `je-notes-${normBook}`,
      speakerOrMinistry: 'Edwards',
      ministryLabel: `CCEL · Notes on ${bookName}`,
      title: `Jonathan Edwards: Notes on ${bookName}`,
      year: '1720s–1758',
      format: 'Study Notes',
      url: `https://www.ccel.org/ccel/edwards/works2/works2.xiv.${sectionRoman}.html`,
      contextNote: `Edwards’s personal exegetical and typological notes compiled across ${bookName}.`,
      specificity: 'book',
    });
  }

  return links;
}

export function getLloydJonesLinkForPassage(
  bookId: string,
  chapter: number,
): LivingEchoLink | null {
  const normBook = bookId.trim().toLowerCase();
  const safeCh = Math.max(1, Math.floor(chapter || 1));
  const bookName = BOOK_LINK_META[normBook]?.name ?? normBook;
  const chLabel = normBook === 'psalms' ? `Psalm ${safeCh}` : `${bookName} ${safeCh}`;

  // Special series pages for Sermon on the Mount & Isaiah 53
  if (normBook === 'matthew' && safeCh >= 5 && safeCh <= 7) {
    return {
      id: `mlj-sotm-matt-${safeCh}`,
      speakerOrMinistry: 'Lloyd-Jones',
      ministryLabel: 'MLJ Trust · Westminster Chapel (1950–51)',
      title: 'Studies in the Sermon on the Mount (Matthew 5–7)',
      year: '1950–1951',
      format: 'Series Guide & Audio',
      url: 'https://www.mljtrust.org/blog/sermon-on-the-mount-lloyd-jones/',
      contextNote:
        'Dr. Martyn Lloyd-Jones’s celebrated sixty-sermon exposition walking phrase-by-phrase through Matthew 5–7 at Westminster Chapel.',
      specificity: 'chapter',
    };
  }

  if (normBook === 'isaiah' && safeCh === 53) {
    return {
      id: 'mlj-cross-isa53',
      speakerOrMinistry: 'Lloyd-Jones',
      ministryLabel: 'MLJ Trust · Sermons on the Cross',
      title: 'Martyn Lloyd-Jones on the Cross & Atonement',
      year: '1940s–1968',
      format: 'Audio Sermon Collection',
      url: 'https://www.mljtrust.org/topic/sermons-on-the-cross/',
      contextNote:
        'Collected audio sermons by Martyn Lloyd-Jones expounding Christ’s substitutionary suffering and the atonement.',
      specificity: 'chapter',
    };
  }

  const chList = MLJ_VERIFIED_CHAPTERS[normBook];
  if (chList && chList.includes(safeCh)) {
    return {
      id: `mlj-${normBook}-${safeCh}`,
      speakerOrMinistry: 'Lloyd-Jones',
      ministryLabel: `MLJ Trust · ${chLabel}`,
      title: `Martyn Lloyd-Jones Sermons on ${chLabel}`,
      year: '1940s–1968',
      format: 'Audio Sermon Archive',
      url: `https://www.mljtrust.org/scripture/${normBook}/${safeCh}/`,
      contextNote: `Free Westminster Chapel audio sermons by Dr. Martyn Lloyd-Jones preaching through ${chLabel}.`,
      specificity: 'chapter',
    };
  }

  if (MLJ_VERIFIED_BOOK_SLUGS.has(normBook)) {
    return {
      id: `mlj-${normBook}`,
      speakerOrMinistry: 'Lloyd-Jones',
      ministryLabel: `MLJ Trust · ${bookName}`,
      title: `Martyn Lloyd-Jones Sermons on ${bookName}`,
      year: '1940s–1968',
      format: 'Audio Sermon Archive',
      url: `https://www.mljtrust.org/scripture/${normBook}/`,
      contextNote: `Expository audio sermons by Dr. Martyn Lloyd-Jones on ${bookName} from Westminster Chapel, London.`,
      specificity: 'book',
    };
  }

  return null;
}

export function getCSLewisLinksForPassage(
  bookId: string,
  chapter: number,
): LivingEchoLink[] {
  const normBook = bookId.trim().toLowerCase();
  const safeCh = Math.max(1, Math.floor(chapter || 1));
  const links: LivingEchoLink[] = [];

  if (normBook === 'psalms') {
    links.push({
      id: 'csl-reflections-psalms',
      speakerOrMinistry: 'C.S. Lewis',
      ministryLabel: 'C.S. Lewis Institute · Reflections on the Psalms',
      title: 'C.S. Lewis: Reflections on the Psalms',
      year: '1958',
      format: 'Essay & Book Guide',
      url: 'https://www.cslewisinstitute.org/resources/reflections-march-2014/',
      contextNote:
        'In Reflections on the Psalms (1958), C.S. Lewis explores delight, judgment, and praise across the Psalter as poetry meant to be sung.',
      specificity: 'book',
    });
    if (safeCh === 22 || safeCh === 42 || safeCh === 51 || safeCh === 88) {
      links.push({
        id: 'csl-grief-observed-ps',
        speakerOrMinistry: 'C.S. Lewis',
        ministryLabel: 'C.S. Lewis Institute · A Grief Observed',
        title: 'A Grief Observed — Wrestling with Lament & Faith',
        year: '1961',
        format: 'Book Study Essay',
        url: 'https://www.cslewisinstitute.org/resources/a-grief-observed/',
        contextNote:
          'Written after his wife Joy Davidman’s death, Lewis’s A Grief Observed echoes the raw lament of Psalms 22 and 88.',
        specificity: 'chapter',
      });
    }
  } else if (normBook === 'lamentations') {
    links.push({
      id: 'csl-grief-observed-lam',
      speakerOrMinistry: 'C.S. Lewis',
      ministryLabel: 'C.S. Lewis Institute · A Grief Observed',
      title: 'A Grief Observed — Honesty in Bereavement',
      year: '1961',
      format: 'Book Study Essay',
      url: 'https://www.cslewisinstitute.org/resources/a-grief-observed/',
      contextNote:
        'C.S. Lewis’s A Grief Observed traces honest grief toward quiet trust in God’s unchanging faithfulness.',
      specificity: 'book',
    });
  } else if (normBook === 'ephesians' && safeCh === 1) {
    links.push({
      id: 'csl-weight-of-glory-eph1',
      speakerOrMinistry: 'C.S. Lewis',
      ministryLabel: 'C.S. Lewis Institute · The Weight of Glory',
      title: '“The Weight of Glory” & Ephesians 1:10',
      year: '1941',
      format: 'Study Essay',
      url: 'https://www.cslewisinstitute.org/resources/the-weight-of-glory-and-the-fullness-of-time-where-paul-and-c-s-lewis-meet/',
      contextNote:
        'Explores how C.S. Lewis’s Oxford sermon The Weight of Glory resonates with Paul’s vision of cosmic renewal in Ephesians 1.',
      specificity: 'chapter',
    });
  } else if (
    (normBook === '2-corinthians' && safeCh === 4) ||
    (normBook === '1-corinthians' && safeCh === 2) ||
    (normBook === 'revelation' && (safeCh === 2 || safeCh === 21))
  ) {
    links.push({
      id: 'csl-bearing-weight-glory',
      speakerOrMinistry: 'C.S. Lewis',
      ministryLabel: 'C.S. Lewis Institute · The Weight of Glory',
      title: 'Bearing the Weight of Glory (1941 Address)',
      year: '1941',
      format: 'Essay & Study Guide',
      url: 'https://www.cslewisinstitute.org/resources/bearing-the-weight-of-glory/',
      contextNote:
        'Lewis’s celebrated 1941 Oxford sermon draws on 2 Corinthians 4:17 and Revelation 2:17 to show every neighbor as an everlasting splendor.',
      specificity: 'chapter',
    });
  } else if (
    (normBook === '1-corinthians' && safeCh === 13) ||
    (normBook === '1-john' && (safeCh === 3 || safeCh === 4)) ||
    (normBook === 'john' && safeCh === 15)
  ) {
    links.push({
      id: 'csl-four-loves',
      speakerOrMinistry: 'C.S. Lewis',
      ministryLabel: 'C.S. Lewis Institute · The Four Loves',
      title: 'C.S. Lewis on Agapē & The Four Loves',
      year: '1960',
      format: 'Study Essay',
      url: 'https://www.cslewisinstitute.org/resources/c-s-lewis-on-love/',
      contextNote:
        'In The Four Loves (1960), C.S. Lewis distinguishes natural affection, friendship, and romance from divine Charity (agapē).',
      specificity: 'chapter',
    });
  } else if (
    normBook === 'job' ||
    (normBook === 'isaiah' && safeCh === 53) ||
    (normBook === 'romans' && safeCh === 8) ||
    (normBook === 'hebrews' && safeCh === 12) ||
    (normBook === 'james' && safeCh === 1)
  ) {
    links.push({
      id: 'csl-problem-of-pain',
      speakerOrMinistry: 'C.S. Lewis',
      ministryLabel: 'C.S. Lewis Institute · The Problem of Pain',
      title: 'C.S. Lewis on Suffering: The Problem of Pain',
      year: '1940',
      format: 'Study Guide',
      url: 'https://www.cslewisinstitute.org/resources/the-problem-of-pain-bill-kynes/',
      contextNote:
        'C.S. Lewis’s The Problem of Pain (1940) addresses divine goodness, human freedom, and redemptive suffering.',
      specificity: normBook === 'job' ? 'book' : 'chapter',
    });
  } else if (
    (normBook === 'ephesians' && safeCh === 6) ||
    (normBook === '1-peter' && safeCh === 5) ||
    (normBook === 'genesis' && safeCh === 3)
  ) {
    links.push({
      id: 'csl-screwtape',
      speakerOrMinistry: 'C.S. Lewis',
      ministryLabel: 'C.S. Lewis Institute · The Screwtape Letters',
      title: 'The Screwtape Letters — Spiritual Vigilance',
      year: '1942',
      format: 'Background & Study Guide',
      url: 'https://www.cslewisinstitute.org/resources/the-screwtape-letters-background/',
      contextNote:
        'In The Screwtape Letters (1942), Lewis uses satirical epistles to expose everyday spiritual temptation and pride.',
      specificity: 'chapter',
    });
  } else if (
    normBook === 'matthew' ||
    normBook === 'mark' ||
    normBook === 'luke' ||
    normBook === 'john' ||
    normBook === 'acts' ||
    (normBook === '1-corinthians' && safeCh === 15)
  ) {
    links.push({
      id: 'csl-miracles',
      speakerOrMinistry: 'C.S. Lewis',
      ministryLabel: 'C.S. Lewis Institute · Miracles',
      title: 'C.S. Lewis on Miracles & the Incarnation',
      year: '1947',
      format: 'Study Essay',
      url: 'https://www.cslewisinstitute.org/resources/c-s-lewis-on-miracles-why-they-are-possible-and-significant/',
      contextNote:
        'In Miracles (1947), Lewis argues that the Incarnation and Resurrection are the Grand Miracle illuminating all Gospel signs.',
      specificity: normBook === '1-corinthians' ? 'chapter' : 'book',
    });
  }

  if (
    normBook === 'romans' ||
    (normBook === 'matthew' && safeCh >= 5 && safeCh <= 7) ||
    (normBook === 'galatians' && safeCh === 2) ||
    (normBook === 'philippians' && safeCh === 2)
  ) {
    links.push({
      id: 'csl-mere-christianity',
      speakerOrMinistry: 'C.S. Lewis',
      ministryLabel: 'C.S. Lewis Institute · Mere Christianity',
      title: 'Mere Christianity — Study Course & Guide',
      year: '1952',
      format: 'Study Course',
      url: 'https://www.cslewisinstitute.org/mere-christianity/',
      contextNote:
        'C.S. Lewis’s BBC broadcast talks in Mere Christianity explore moral law, forgiveness, humility, and new life in Christ.',
      specificity: normBook === 'romans' ? 'book' : 'chapter',
    });
  }

  return links;
}

export function getBonhoefferLinksForPassage(
  bookId: string,
  chapter: number,
): LivingEchoLink[] {
  const normBook = bookId.trim().toLowerCase();
  const safeCh = Math.max(1, Math.floor(chapter || 1));
  const links: LivingEchoLink[] = [];

  if (normBook === 'genesis' && safeCh >= 1 && safeCh <= 3) {
    links.push({
      id: 'db-creation-and-fall',
      speakerOrMinistry: 'Bonhoeffer',
      ministryLabel: 'Internet Archive · Berlin Lectures (1932–33)',
      title: 'Creation and Fall: Theological Exposition of Genesis 1–3',
      year: '1933',
      format: 'Book Archive',
      url: 'https://archive.org/stream/creationandtemptation/Creation%20and%20Temptation%20-%20Dietrich%20Bonhoeffer_djvu.txt',
      contextNote:
        'Dietrich Bonhoeffer’s 1932–33 Berlin university lectures expounding Genesis 1–3 as the church’s book of beginnings.',
      specificity: 'chapter',
    });
  } else if (normBook === 'psalms') {
    links.push({
      id: 'db-psalms-prayerbook',
      speakerOrMinistry: 'Bonhoeffer',
      ministryLabel: 'The Gospel Coalition · Bonhoeffer on Psalms',
      title: 'Psalms: The Prayer Book of the Bible',
      year: '1940',
      format: 'Study Essay',
      url: 'https://www.thegospelcoalition.org/article/every-psalm-belongs-jesus/',
      contextNote:
        'In his 1940 book Psalms: The Prayer Book of the Bible, Bonhoeffer shows how Christ prays the Psalter with and for His church.',
      specificity: 'book',
    });
  } else if (
    (normBook === 'matthew' && safeCh >= 5 && safeCh <= 7) ||
    (normBook === 'mark' && safeCh === 8) ||
    (normBook === 'luke' && (safeCh === 9 || safeCh === 14)) ||
    (normBook === 'romans' && safeCh >= 3 && safeCh <= 6) ||
    (normBook === 'ephesians' && safeCh === 2)
  ) {
    links.push({
      id: 'db-cost-of-discipleship',
      speakerOrMinistry: 'Bonhoeffer',
      ministryLabel: 'The Gospel Coalition · Nachfolge (1937)',
      title: 'The Cost of Discipleship — Sermon on the Mount & Grace',
      year: '1937',
      format: 'Book Guide',
      url: 'https://www.thegospelcoalition.org/article/great-books-friday-bonhoeffer-cost-of-discipleship/',
      contextNote:
        'In The Cost of Discipleship (1937), Bonhoeffer contrasts “cheap grace” with “costly grace” across the Sermon on the Mount and Romans.',
      specificity: 'chapter',
    });
  } else if (
    (normBook === 'ephesians' && safeCh === 4) ||
    (normBook === 'philippians' && safeCh === 2) ||
    (normBook === 'colossians' && safeCh === 3) ||
    (normBook === '1-john' && safeCh === 1)
  ) {
    links.push({
      id: 'db-life-together',
      speakerOrMinistry: 'Bonhoeffer',
      ministryLabel: 'The Gospel Coalition · Finkenwalde (1939)',
      title: 'Life Together — Christian Community in Scripture',
      year: '1939',
      format: 'Book Review & Guide',
      url: 'https://au.thegospelcoalition.org/book-review/review-d-bonhoeffer-life-together/',
      contextNote:
        'Bonhoeffer’s 1939 classic Life Together reflects on shared Scripture, confession, and service from his underground seminary.',
      specificity: 'chapter',
    });
  } else if (
    (normBook === 'isaiah' && (safeCh === 6 || safeCh === 53)) ||
    (normBook === 'romans' && safeCh === 8) ||
    (normBook === 'mark' && (safeCh === 14 || safeCh === 15)) ||
    (normBook === '2-corinthians' && (safeCh === 4 || safeCh === 5))
  ) {
    links.push({
      id: 'db-bible-scholar',
      speakerOrMinistry: 'Bonhoeffer',
      ministryLabel: 'Themelios · Biblical Interpretation',
      title: 'Dietrich Bonhoeffer as Bible Scholar & Witness',
      year: '1933–1945',
      format: 'Scholarly Study',
      url: 'https://www.thegospelcoalition.org/themelios/article/bonhoeffer-as-bible-scholar/',
      contextNote:
        'Examines Bonhoeffer’s Christological reading of Isaiah, the Gospels, and Paul from Finkenwalde through Letters and Papers from Prison.',
      specificity: 'chapter',
    });
  }

  return links;
}

export function getPreacherAndScholarLinksForPassage(
  bookId: string,
  chapter: number,
): LivingEchoLink[] {
  return [
    ...getSpurgeonLinksForPassage(bookId, chapter),
    ...getEdwardsLinksForPassage(bookId, chapter),
    ...((): LivingEchoLink[] => {
      const mlj = getLloydJonesLinkForPassage(bookId, chapter);
      return mlj ? [mlj] : [];
    })(),
    ...getCSLewisLinksForPassage(bookId, chapter),
    ...getBonhoefferLinksForPassage(bookId, chapter),
  ];
}
