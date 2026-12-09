export interface StoryWitnessPlate {
  manuscriptId: string;
  label: string;
  era: string;
  imagePath: string;
  imageWidth: number;
  imageHeight: number;
  verseBoxPct: { x: number; y: number; w: number; h: number };
  targetBoxPct: { x: number; y: number; w: number; h: number };
  targetLetters: string;
  targetNote: string;
  openChapter?: number;
  openVerse?: number;
  wordParam?: string;
}

export interface StoryManuscriptExample {
  id: string;
  bookId: string;
  chapter: number;
  verse: number;
  reference: string;
  title: string;
  eyebrow: string;
  question: string;
  insightSummary: string;
  witnesses: StoryWitnessPlate[];
}

export const STORY_MANUSCRIPT_EXAMPLES: StoryManuscriptExample[] = [
  {
    id: 'isaiah-53-11',
    bookId: 'isaiah',
    chapter: 53,
    verse: 11,
    reference: 'Isaiah 53:11',
    title: 'He Shall See "Light" — Lost & Rediscovered in Qumran',
    eyebrow: 'Example I · Dead Sea Scrolls vs. Masoretic Text',
    question:
      'Why do modern Bibles read "he shall see light and be satisfied" when the KJV only says "he shall see [of the travail of his soul] and be satisfied"?',
    insightSummary:
      'In the medieval Leningrad Codex (1008 CE), יראה ("he will see") jumps straight to ישבע ("he will be satisfied") with no object. In 1947, the Great Isaiah Scroll (1QIsaᵃ, ~125 BCE) revealed the missing noun אור ("light") — matching the ancient Greek Septuagint (φῶς).',
    witnesses: [
      {
        manuscriptId: '1qisa-a',
        label: 'Great Isaiah Scroll (1QIsaᵃ, Col. 44)',
        era: 'c. 125 BCE',
        imagePath: '/images/dss/1qisa-a/col_44.jpg',
        imageWidth: 747,
        imageHeight: 1600,
        verseBoxPct: { x: 11.51, y: 61.5, w: 78.98, h: 4.62 },
        targetBoxPct: { x: 42.03, y: 61.5, w: 5.35, h: 2.31 },
        targetLetters: 'אור',
        targetNote: 'Includes אור ("light") right after יראה ("he will see")',
        wordParam: '3',
      },
      {
        manuscriptId: 'leningrad-codex',
        label: 'Leningrad Codex B19A (Fol. 241r, Col. 2)',
        era: '1008 CE',
        imagePath: '/images/leningrad/folio_241r.jpg',
        imageWidth: 880,
        imageHeight: 972,
        verseBoxPct: { x: 43.18, y: 45.27, w: 19.89, h: 6.58 },
        targetBoxPct: { x: 48.75, y: 45.27, w: 4.43, h: 2.26 },
        targetLetters: 'יראה → ישבע',
        targetNote: 'יראה ("he will see") moves immediately to ישבע ("be satisfied") without אור',
        wordParam: '2',
      },
    ],
  },
  {
    id: 'john-7-52-8-12',
    bookId: 'john',
    chapter: 8,
    verse: 12,
    reference: 'John 7:52 → 8:12',
    title: 'Where Is the Woman Caught in Adultery?',
    eyebrow: 'Example II · 4th-Century Great Uncials',
    question:
      'In the oldest complete Greek New Testaments, does the story of John 7:53–8:11 appear between 7:52 and 8:12?',
    insightSummary:
      'Look at the physical parchment columns in both Codex Sinaiticus and Codex Vaticanus (~325–360 CE): John 7:52 (ΕΓΕΙΡΕΤΑΙ) flows straight into John 8:12 (ΠΑΛΙΝ) on the very same or next line with zero space for the 12-verse pericope, which entered mainstream Greek manuscripts centuries later.',
    witnesses: [
      {
        manuscriptId: 'codex-sinaiticus',
        label: 'Codex Sinaiticus (Fol. 252r, Col. 1)',
        era: 'c. 330–360 CE',
        imagePath: '/images/sinaiticus/folio_252r.jpg',
        imageWidth: 1000,
        imageHeight: 1050,
        verseBoxPct: { x: 9.1, y: 22.19, w: 13.6, h: 17.9 },
        targetBoxPct: { x: 18.9, y: 29.9, w: 3.5, h: 1.14 },
        targetLetters: 'ΠΑΛΙΝ',
        targetNote: 'John 8:12 (ΠΑΛΙΝ) starts on the exact same line (y: 29.9%) as the end of 7:52',
        openChapter: 8,
        openVerse: 12,
        wordParam: '0',
      },
      {
        manuscriptId: 'codex-vaticanus',
        label: 'Codex Vaticanus (p. 1361, Col. 3)',
        era: 'c. 325–350 CE',
        imagePath: '/images/vaticanus/p_1361.jpg',
        imageWidth: 1000,
        imageHeight: 1088,
        verseBoxPct: { x: 60.8, y: 17.0, w: 21.0, h: 11.6 },
        targetBoxPct: { x: 60.8, y: 18.75, w: 5.3, h: 1.29 },
        targetLetters: 'ΠΑΛΙΝ',
        targetNote: 'John 8:12 begins immediately on the line below 7:52 (ΕΓΕΙΡΕΤΑΙ)',
        openChapter: 8,
        openVerse: 12,
        wordParam: '0',
      },
    ],
  },
  {
    id: 'mark-16-8',
    bookId: 'mark',
    chapter: 16,
    verse: 8,
    reference: 'Mark 16:8 vs. 16:15',
    title: 'The Abrupt Ending & Vaticanus’s Famous Blank Column',
    eyebrow: 'Example III · Gospel Endings',
    question:
      'Why do modern footnotes mark Mark 16:9–20 as absent from the earliest manuscripts?',
    insightSummary:
      'On page 1303 of Codex Vaticanus (~325–350 CE), Mark stops abruptly at 16:8 (ΕΦΟΒΟΥΝΤΟ ΓΑΡ — "for they were afraid") and the scribe leaves an entire blank column before Luke — the only blank column in the New Testament. By ~400 CE, Codex Washingtonianus preserves not only vv. 9–20 but also the expanded "Freer Logion."',
    witnesses: [
      {
        manuscriptId: 'codex-vaticanus',
        label: 'Codex Vaticanus (p. 1303, Col. 2 + Blank Col. 3)',
        era: 'c. 325–350 CE',
        imagePath: '/images/vaticanus/p_1303.jpg',
        imageWidth: 1000,
        imageHeight: 1049,
        verseBoxPct: { x: 40.3, y: 49.29, w: 33.0, h: 11.5 },
        targetBoxPct: { x: 42.1, y: 57.29, w: 5.3, h: 1.33 },
        targetLetters: 'ΕΦΟΒΟΥΝΤΟ ΓΑΡ',
        targetNote: 'Mark 16:8 ends mid-column beside an uncharacteristic blank Column 3',
        openChapter: 16,
        openVerse: 8,
        wordParam: '20',
      },
      {
        manuscriptId: 'codex-washingtonianus',
        label: 'Codex Washingtonianus (Mark 16:15)',
        era: 'c. 400 CE',
        imagePath: '/images/manuscripts/folios/washingtonianus-mk16.jpg',
        imageWidth: 912,
        imageHeight: 1400,
        verseBoxPct: { x: 8.0, y: 76.5, w: 77.96, h: 9.5 },
        targetBoxPct: { x: 8.0, y: 76.5, w: 77.96, h: 9.5 },
        targetLetters: 'Mark 16:15',
        targetNote: 'Preserves the Longer Ending (vv. 9–20) alongside the rare Freer Logion',
        openChapter: 16,
        openVerse: 15,
        wordParam: '0',
      },
    ],
  },
  {
    id: 'romans-5-1',
    bookId: 'romans',
    chapter: 5,
    verse: 1,
    reference: 'Romans 5:1',
    title: 'One Vowel Sound: "Let Us Have" (ΕΧΩΜΕΝ) vs. "We Have" (ΕΧΟΜΕΝ)',
    eyebrow: 'Example IV · Scribe Dictation & Vowel Shifts',
    question:
      'How does a single Greek vowel — long Ω vs. short Ο — change a statement into an exhortation?',
    insightSummary:
      'In late antique Greek pronunciation, omega (Ω) and omicron (Ο) sounded nearly identical. Earliest uncials including Vaticanus and Sinaiticus write ΕΧΩΜΕΝ ("let us have peace with God"), whereas later copies and most modern translations adopt ΕΧΟΜΕΝ ("we have peace") from the context of justification.',
    witnesses: [
      {
        manuscriptId: 'codex-vaticanus',
        label: 'Codex Vaticanus (p. 1449, Col. 2)',
        era: 'c. 325–350 CE',
        imagePath: '/images/vaticanus/p_1449.jpg',
        imageWidth: 1000,
        imageHeight: 1077,
        verseBoxPct: { x: 38.0, y: 16.99, w: 21.0, h: 7.15 },
        targetBoxPct: { x: 45.3, y: 19.78, w: 8.2, h: 1.3 },
        targetLetters: 'ΕΧΩΜΕΝ',
        targetNote: 'Reads Ω ("let us have peace") in clear uncial script',
        wordParam: 'G2192',
      },
      {
        manuscriptId: 'codex-sinaiticus',
        label: 'Codex Sinaiticus (Fol. 262v, Col. 2)',
        era: 'c. 330–360 CE',
        imagePath: '/images/sinaiticus/folio_262v.jpg',
        imageWidth: 1000,
        imageHeight: 1061,
        verseBoxPct: { x: 52.2, y: 60.23, w: 12.3, h: 5.28 },
        targetBoxPct: { x: 56.1, y: 62.3, w: 7.4, h: 1.13 },
        targetLetters: 'ΕΧΩΜΕΝ',
        targetNote: 'Also preserves ΕΧΩΜΕΝ ("let us have") in the 4th century',
        wordParam: 'G2192',
      },
    ],
  },
  {
    id: '1-timothy-3-16',
    bookId: '1-timothy',
    chapter: 3,
    verse: 16,
    reference: '1 Timothy 3:16',
    title: 'Two Tiny Ink Strokes: ΟΣ ("He Who") vs. ΘΣ ("God")',
    eyebrow: 'Example V · Nomina Sacra Paleography',
    question:
      'Why does the KJV read "God was manifest in the flesh" while BSB, WEB, and ESV read "He was manifested"?',
    insightSummary:
      'In Greek uncial handwriting, the pronoun ΟΣ ("who") and the sacred abbreviation ΘΣ (nomen sacrum for ΘΕΟΣ, "God") differ by just a horizontal crossbar inside Ο and a contraction bar above. Codex Sinaiticus clearly writes the original ΟΣ ("He who"); a much later medieval corrector added ink above it.',
    witnesses: [
      {
        manuscriptId: 'codex-sinaiticus',
        label: 'Codex Sinaiticus (Fol. 294v, Col. 2–3)',
        era: 'c. 330–360 CE',
        imagePath: '/images/sinaiticus/folio_294v.jpg',
        imageWidth: 1000,
        imageHeight: 1062,
        verseBoxPct: { x: 65.6, y: 21.0, w: 13.1, h: 11.3 },
        targetBoxPct: { x: 75.0, y: 22.13, w: 1.8, h: 0.94 },
        targetLetters: 'ΟΣ',
        targetNote: 'Original 4th-century hand writes ΟΣ ("He who")',
        wordParam: 'G3739',
      },
    ],
  },
  {
    id: 'revelation-13-18',
    bookId: 'revelation',
    chapter: 13,
    verse: 18,
    reference: 'Revelation 13:18',
    title: '616 vs. 666 on 3rd-Century Egyptian Papyrus',
    eyebrow: 'Example VI · Earliest Papyri Discovery',
    question:
      'Why did ancient church father Irenaeus already know of manuscripts reading 616 instead of 666?',
    insightSummary:
      'Discovered in the Oxyrhynchus rubbish mounds of Egypt, 3rd-century papyrus 𝔓115 writes the Beast’s number with Greek alphabetic numerals ΧΙϚ (616 — matching Nero Caesar spelled in Latin/Greek without the final -n), while Chester Beatty 𝔓47 (~250–300 CE) writes ΧΞϚ (666).',
    witnesses: [
      {
        manuscriptId: 'p115',
        label: 'Papyrus 𝔓115 (P.Oxy. 4499 Plate 3v)',
        era: 'c. 225–275 CE',
        imagePath: '/images/manuscripts/folios/p115-rev13.jpg',
        imageWidth: 1074,
        imageHeight: 1400,
        verseBoxPct: { x: 27.0, y: 41.0, w: 13.04, h: 5.0 },
        targetBoxPct: { x: 28.96, y: 43.5, w: 9.96, h: 2.5 },
        targetLetters: 'ΗΧΙC',
        targetNote: 'Greek numerals ΧΙϚ = 616',
        wordParam: 'G5516',
      },
      {
        manuscriptId: 'p47',
        label: 'Papyrus 𝔓47 (Chester Beatty III, fol. 7r)',
        era: 'c. 250–300 CE',
        imagePath: '/images/manuscripts/p47.jpg',
        imageWidth: 827,
        imageHeight: 1200,
        verseBoxPct: { x: 23.94, y: 21.5, w: 54.05, h: 13.83 },
        targetBoxPct: { x: 23.94, y: 31.5, w: 23.94, h: 3.83 },
        targetLetters: 'ΕΣΤΙΝΔΕΧΞϚ',
        targetNote: 'Reads ΧΞϚ = 666',
        wordParam: 'G5516',
      },
    ],
  },
];

export function getStoryExampleForBook(bookId: string): StoryManuscriptExample | undefined {
  const norm = (bookId || '').trim().toLowerCase();
  return STORY_MANUSCRIPT_EXAMPLES.find((ex) => ex.bookId === norm);
}
