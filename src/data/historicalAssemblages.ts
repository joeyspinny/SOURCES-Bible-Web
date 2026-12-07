import type { BookAnalysis, ManuscriptTradition } from '../types/bible';

export type AssemblageBookStatus = 'bound' | 'separate' | 'absent';

export interface EraArtifactNote {
  manuscriptId: string;
  eraCaption: string;
}

export interface HistoricalEra {
  id: string;
  stepNumber: number;
  dateSpan: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  narrative: string;
  assemblageInsight: string;
  bookletHighlights?: string[];
  traditions: ManuscriptTradition[];
  whatReaderHeld: {
    format: string;
    material: string;
    languages: string;
    typicalSize: string;
    howItSurvived: string;
  };
  featuredArtifacts: EraArtifactNote[];
  getBookStatus: (book: BookAnalysis) => AssemblageBookStatus;
}

export interface BigPictureStep {
  step: number;
  title: string;
  tag: string;
  summary: string;
}

export interface SurvivalFactor {
  id: string;
  title: string;
  regionExample: string;
  explanation: string;
}

export interface GlossaryEntry {
  term: string;
  pronunciationOrAbbr?: string;
  plainDefinition: string;
  whyItMatters: string;
}

export const BIG_PICTURE_STEPS: BigPictureStep[] = [
  {
    step: 1,
    title: 'Ancient Originals',
    tag: 'Lost to time',
    summary:
      'Prophets and apostles wrote on perishable papyrus and animal skin. None of the original handwritten pages survive today.',
  },
  {
    step: 2,
    title: 'Thousands of Hand-Copies',
    tag: 'Preserved',
    summary:
      'Scribes carefully copied each scroll and booklet by hand across Judea, Egypt, Syria, and Europe in Hebrew, Aramaic, Greek, Syriac, and Latin.',
  },
  {
    step: 3,
    title: 'Scholars Compare Witnesses',
    tag: 'Critical texts',
    summary:
      'Today scholars compare thousands of surviving manuscripts side by side to reconstruct the earliest wording (BHS & NA28), noting variants openly.',
  },
  {
    step: 4,
    title: 'Modern English (ESV)',
    tag: 'Translated',
    summary:
      'Translators turn those scholarly Hebrew, Aramaic, and Greek editions into clear English—adding honest footnotes wherever ancient copies differ.',
  },
];

const QUMRAN_ABSENT_OT_IDS = new Set(['esther', 'nehemiah']);

export const HISTORICAL_ERAS: HistoricalEra[] = [
  {
    id: 'era-1-silver-scrolls',
    stepNumber: 1,
    dateSpan: 'c. 600–250 BCE',
    shortTitle: 'Scattered Scrolls & Silver',
    title: 'Scattered Scrolls & Silver Amulets',
    subtitle: 'Separate Hebrew scrolls before any single bound Bible existed',
    narrative:
      'In the final days of ancient Jerusalem before the Babylonian exile, nobody carried a single book called "the Bible." Scripture lived on individual rolled leather or papyrus scrolls—a scroll for Isaiah, a scroll for Deuteronomy, a scroll for Psalms—kept in temple treasuries or royal courts. Our oldest surviving biblical words are not on paper at all: they were scratched with a stylus onto two tiny rolled silver amulets worn around the neck in Jerusalem around 600 BCE.',
    assemblageInsight:
      'Every Old Testament book traveled independently as its own scroll. The New Testament lay more than six centuries in the future.',
    traditions: ['pre_dss_hebrew'],
    whatReaderHeld: {
      format: 'Individual rolled scrolls & tiny engraved silver amulets',
      material: 'Hammered silver sheet (amulets); animal leather & papyrus (scrolls)',
      languages: 'Biblical Hebrew (Paleo-Hebrew alphabet)',
      typicalSize: 'Amulets: ~1 inch tall rolled; full scrolls: 10–25 feet unrolled',
      howItSurvived:
        'Sealed inside a stone burial chamber at Ketef Hinnom in Jerusalem until archaeologists unrolled the silver in 1979.',
    },
    featuredArtifacts: [
      {
        manuscriptId: 'ketef-hinnom',
        eraCaption:
          'Earliest surviving words of Scripture anywhere on earth—preserving the Priestly Blessing of Numbers 6:24–26 four centuries before the Dead Sea Scrolls.',
      },
    ],
    getBookStatus: (book) => (book.testament === 'OT' ? 'separate' : 'absent'),
  },
  {
    id: 'era-2-septuagint',
    stepNumber: 2,
    dateSpan: 'c. 250–100 BCE',
    shortTitle: 'Greek Translation (LXX)',
    title: 'The Greek Translation Begins (Septuagint)',
    subtitle: 'The Jewish Scriptures enter everyday Mediterranean Greek',
    narrative:
      'After Alexander the Great, hundreds of thousands of Jewish families settled in Greek-speaking cities like Alexandria in Egypt. Many no longer read Hebrew fluently, so Jewish scholars began translating the five books of Moses (the Torah) into everyday Koine Greek—a translation later nicknamed the Septuagint (LXX). Over the next century, the Prophets and Writings followed on separate Greek scrolls, creating the Scriptures that Jesus and the apostles later quoted.',
    assemblageInsight:
      'The Torah was translated first, then the Prophets and Writings—still carried one scroll at a time, now in both Hebrew and Greek.',
    traditions: ['septuagint', 'pre_dss_hebrew'],
    whatReaderHeld: {
      format: 'Individual papyrus rolls in Greek (with Hebrew scrolls still copied in Judea)',
      material: 'Woven Nile reed papyrus & prepared animal skin',
      languages: 'Koine Greek (translated from early Hebrew texts)',
      typicalSize: 'A single scroll of Deuteronomy or Leviticus stretched 12–20 feet',
      howItSurvived:
        'Fragments survived in dry Egyptian sand—even reused inside ancient mummy cartonnage—and in Judean desert caves.',
    },
    featuredArtifacts: [
      {
        manuscriptId: 'p-rylands-458',
        eraCaption:
          'Oldest known fragment of the Greek Septuagint (Deuteronomy 23–28), recycled into mummy wrapping in Egypt around 150 BCE.',
      },
      {
        manuscriptId: 'p-fouad-266',
        eraCaption:
          'Early Greek Deuteronomy scroll from Egypt that remarkably writes God’s covenant name (YHWH) in square Hebrew letters inside a Greek sentence.',
      },
      {
        manuscriptId: '4qlxxlev-b',
        eraCaption:
          'Greek Leviticus fragment discovered in Qumran Cave 4, showing Greek-speaking readers even visited the Judean desert.',
      },
    ],
    getBookStatus: (book) => (book.testament === 'OT' ? 'separate' : 'absent'),
  },
  {
    id: 'era-3-qumran',
    stepNumber: 3,
    dateSpan: 'c. 250 BCE – 68 CE',
    shortTitle: 'Dead Sea Scrolls',
    title: 'The Qumran Cave Library (Dead Sea Scrolls)',
    subtitle: 'Hundreds of clay-jar scrolls hidden before the Roman siege',
    narrative:
      'In 1947, Bedouin shepherds looking for a lost goat tossed a stone into a cliffside cave above the Dead Sea and heard pottery shatter. Inside tall clay jars lay a 2,000-year-old Jewish library hidden around 68 CE before Roman legions destroyed Qumran. Over 200 biblical scrolls—preserving every Old Testament book except Esther (and the Nehemiah half of Ezra-Nehemiah)—showed both astonishing fidelity over a millennium and multiple ancient Hebrew editions coexisting side by side.',
    assemblageInsight:
      'This desert library held 37 of our 39 Old Testament books as separate scrolls (missing only Esther and Nehemiah). Meanwhile, the first New Testament letters were just being written far across the Mediterranean.',
    traditions: ['dead_sea_scrolls'],
    whatReaderHeld: {
      format: 'Separate hand-sewn leather scrolls stored vertically in tall clay jars',
      material: 'Tanned goat and calf parchment, plus occasional papyrus',
      languages: 'Biblical Hebrew (square & Paleo-Hebrew scripts) and Aramaic',
      typicalSize: 'The Great Isaiah Scroll unrolls to 24 feet (17 sewn leather sheets)',
      howItSurvived:
        'Sealed inside linen wrappers and earthenware jars in eleven bone-dry limestone caves overlooking the Dead Sea.',
    },
    featuredArtifacts: [
      {
        manuscriptId: '1qisa-a',
        eraCaption:
          'The only complete biblical book surviving from Qumran—all 66 chapters of Isaiah, roughly 1,000 years older than medieval Hebrew codices.',
      },
      {
        manuscriptId: '11qps-a',
        eraCaption:
          'A richly preserved Psalms scroll from Cave 11 showing how Psalm collections circulated in varied groupings during the Second Temple era.',
      },
      {
        manuscriptId: '1qphab',
        eraCaption:
          'Continuous scroll of Habakkuk 1–2 paired with verse-by-verse community commentary, writing God’s name in archaic Paleo-Hebrew script.',
      },
      {
        manuscriptId: '4qgen-g',
        eraCaption:
          'Our oldest surviving Hebrew fragment of Genesis 1:1 ("In the beginning, God created the heavens and the earth").',
      },
      {
        manuscriptId: '4qsam-a',
        eraCaption:
          'A vital Samuel scroll whose older Hebrew readings sometimes match the Greek Septuagint and are adopted directly in ESV footnotes and text.',
      },
      {
        manuscriptId: '4qdeut-q',
        eraCaption:
          'Small Song of Moses scroll preserving the fuller Hebrew ending of Deuteronomy 32:43 adopted by the ESV.',
      },
    ],
    getBookStatus: (book) => {
      if (book.testament === 'NT') return 'absent';
      if (QUMRAN_ABSENT_OT_IDS.has(book.id)) return 'absent';
      return 'separate';
    },
  },
  {
    id: 'era-4-early-codices',
    stepNumber: 4,
    dateSpan: 'c. 100–300 CE',
    shortTitle: 'Early Church Booklets',
    title: 'Early Church Papyrus Booklets (Codices)',
    subtitle: 'Christians pioneer the leafed codex in multi-book papyrus sets',
    narrative:
      'While the Roman world still read literature on long scrolls, early Christians rapidly adopted a newer technology: the codex—folded sheets stitched at the spine like a modern notebook! It was portable, cheap, easy to flip open in worship, and fit multiple short letters together. Still, no local congregation owned a single 66-book Bible. Instead, a church chest held several separate booklets alongside Greek Old Testament scrolls.',
    assemblageInsight:
      'All 66 books existed now, but traveled in portable clusters—a Gospels & Acts booklet, a Paul’s Letters booklet, a Peter & Jude booklet—not yet inside one cover.',
    bookletHighlights: [
      'Four Gospels & Acts booklet (𝔓45)',
      'Collected Letters of Paul booklet (𝔓46)',
      'Luke & John double-Gospel booklet (𝔓75)',
      'Peter & Jude letters booklet (𝔓72)',
      'Book of Revelation booklet (𝔓47)',
    ],
    traditions: ['nt_papyri', 'septuagint'],
    whatReaderHeld: {
      format: 'Folded papyrus notebooks (codices) holding 1 to 10 books each',
      material: 'Layered Egyptian papyrus reed sheets bound with linen thread',
      languages: 'Koine Greek (for both NT booklets and Septuagint OT)',
      typicalSize: 'Compact handbook size—roughly 5 × 8 to 6 × 10 inches, light enough for travel',
      howItSurvived:
        'Preserved beneath dry sands in Egyptian town rubbish mounds (Oxyrhynchus) and buried monastic caches (Chester Beatty & Bodmer collections).',
    },
    featuredArtifacts: [
      {
        manuscriptId: 'p52',
        eraCaption:
          'Credit-card-sized scrap of John 18 from c. 125 CE—our earliest surviving physical fragment of any New Testament book.',
      },
      {
        manuscriptId: 'p46',
        eraCaption:
          'Our oldest surviving collection of Paul’s Letters (c. 200 CE), binding Romans, Hebrews, 1–2 Corinthians, Ephesians, Galatians, Philippians, Colossians, and 1 Thessalonians together.',
      },
      {
        manuscriptId: 'p45',
        eraCaption:
          'First surviving codex to bind all four Gospels (Matthew, Mark, Luke, John) together with the Book of Acts in one volume.',
      },
      {
        manuscriptId: 'p66',
        eraCaption:
          'Nearly complete pocket codex of the Gospel of John copied around 200 CE with reader corrections in the margins.',
      },
      {
        manuscriptId: 'p75',
        eraCaption:
          'Early twin-Gospel codex pairing Luke and John side by side—remarkably close in wording to the later Codex Vaticanus.',
      },
      {
        manuscriptId: 'p47',
        eraCaption:
          'Earliest substantial booklet of Revelation (chapters 9–17), showing Apocalypse circulated as its own codex.',
      },
      {
        manuscriptId: 'p72',
        eraCaption:
          'Early Christian miscellany booklet binding Jude and 1–2 Peter alongside early hymns and church writings.',
      },
    ],
    getBookStatus: () => 'separate',
  },
  {
    id: 'era-5-great-pandects',
    stepNumber: 5,
    dateSpan: 'c. 325–450 CE',
    shortTitle: 'First Whole-Bible Volumes',
    title: 'The First Whole-Bible Volumes (Great Uncial Pandects)',
    subtitle: 'Imperial parchment pandects bind Old and New Testaments together',
    narrative:
      'Once Christianity became legal in the Roman Empire, wealthy scriptoria could finally afford to bind the entire Greek Old Testament and New Testament into a single monumental book—called a pandect ("all-receiving"). Each volume required the skins of hundreds of calves or sheep and teams of professional scribes. Early pandects also show the canon in its final settling phase: Codex Sinaiticus bound the Epistle of Barnabas and Shepherd of Hermas at the back, while Codex Alexandrinus included 1 and 2 Clement.',
    assemblageInsight:
      'For the first time in history, all 66 books appear together inside a single cover—huge, priceless lectern Bibles kept in major churches rather than personal homes.',
    traditions: ['alexandrian_uncials'],
    whatReaderHeld: {
      format: 'Giant multi-column parchment codices (pandects) in formal capital letters (uncials)',
      material: 'Ultra-fine calfskin and sheepskin vellum, stitched in leather-covered wood boards',
      languages: 'Koine Greek (Septuagint OT + Greek NT)',
      typicalSize: 'Massive lectern books (~15 × 13 inches, 700+ leaves, 30+ pounds)',
      howItSurvived:
        'Guarded for over 1,500 years inside stone monastery libraries like St. Catherine’s at Mount Sinai and the Vatican Library.',
    },
    featuredArtifacts: [
      {
        manuscriptId: 'codex-vaticanus',
        eraCaption:
          'One of the two oldest great whole-Bible codices (c. 325–350 CE); prized by modern scholars for its crisp, unembellished New Testament text.',
      },
      {
        manuscriptId: 'codex-sinaiticus',
        eraCaption:
          'Preserves the entire New Testament complete—the oldest complete NT in the world—alongside half the Greek OT and two extra early church books at the end.',
      },
      {
        manuscriptId: 'codex-alexandrinus',
        eraCaption:
          'A 5th-century whole-Bible pandect containing almost all 66 books, including the oldest surviving witness to large parts of Revelation.',
      },
    ],
    getBookStatus: () => 'bound',
  },
  {
    id: 'era-6-masoretic-versions',
    stepNumber: 6,
    dateSpan: 'c. 400–1008 CE',
    shortTitle: 'Empires & Masoretic Codices',
    title: 'Preservation Across Empires & The Masoretic Triumph',
    subtitle: 'Syriac, Latin, and Greek Bibles flourish while Masoretes safeguard Hebrew',
    narrative:
      'As the Roman Empire split and communities spoke different languages, whole Bibles were copied in Syriac (the Peshitta) across Mesopotamia, in Jerome’s Latin Vulgate across Western Europe, and in Byzantine Greek across Constantinople. Meanwhile, in Tiberias and Jerusalem, Jewish scholars called Masoretes perfected a genius system of tiny vowel dots, cantillation marks, and margin word-counts to lock down every consonant and pronunciation of the Hebrew Bible—producing the Aleppo Codex (~930 CE) and the Leningrad Codex (1008 CE).',
    assemblageInsight:
      'Complete bound Bibles now anchored every major tradition: 39-book Masoretic Hebrew codices for synagogues and 66-book Syriac, Latin, and Greek Bibles across churches.',
    traditions: ['masoretic', 'syriac_peshitta', 'latin_vulgate'],
    whatReaderHeld: {
      format: 'Illuminated whole-Bible parchment codices with marginal notes and vowel signs',
      material: 'Prepared vellum/parchment with oak-gall ink and careful ruling lines',
      languages: 'Vocalized Biblical Hebrew, Syriac, Latin, and Medieval Greek',
      typicalSize: 'Large study & sanctuary codices (Codex Amiatinus weighs 75 lbs across 1,030 leaves!)',
      howItSurvived:
        'Protected inside European abbey libraries, Middle Eastern monasteries, and guarded synagogue vaults in Aleppo, Cairo, and Damascus.',
    },
    featuredArtifacts: [
      {
        manuscriptId: 'peshitta-5b1',
        eraCaption:
          'The oldest explicitly dated biblical manuscript in any language (464 CE), preserving Genesis and Exodus in Syriac—a sister Semitic language to Hebrew.',
      },
      {
        manuscriptId: 'codex-amiatinus',
        eraCaption:
          'Copied in northern England around 700 CE as a gift for Rome—the oldest surviving complete manuscript of Jerome’s Latin Vulgate Bible.',
      },
      {
        manuscriptId: 'cairo-codex-prophets',
        eraCaption:
          'Dated 895 CE—the oldest dated Masoretic codex preserving Joshua through Malachi with full Tiberian vowel pointing.',
      },
      {
        manuscriptId: 'aleppo-codex',
        eraCaption:
          'The "Crown of Aleppo" (~930 CE), widely regarded as the most accurate Masoretic Hebrew Bible ever written (though partially lost in 1947).',
      },
      {
        manuscriptId: 'leningrad-codex',
        eraCaption:
          'Copied in Cairo in 1008 CE—the oldest complete Hebrew Bible surviving in full today, forming the direct base text of modern Old Testament editions (BHS).',
      },
    ],
    getBookStatus: () => 'bound',
  },
  {
    id: 'era-7-printing-press',
    stepNumber: 7,
    dateSpan: '1516–1611 CE',
    shortTitle: 'Printing Press & English',
    title: 'The Printing Press & First English Bibles',
    subtitle: 'Erasmus, Tyndale, and the King James Bible—before ancient finds were known',
    narrative:
      'Gutenberg’s printing press transformed rare church lectern volumes into affordable personal Bibles. In 1516, scholar Desiderius Erasmus printed the very first published Greek New Testament—relying on just a handful of late medieval Byzantine manuscripts sitting in Basel, Switzerland. From those printed Greek and Hebrew texts, William Tyndale (1526) and the King James translators (1611) forged English Scripture—three centuries before Sinaiticus, early Egyptian papyri, or the Dead Sea Scrolls were ever discovered!',
    assemblageInsight:
      'For the first time, everyday households could hold a single bound English Bible—yet scholars of 1611 worked without any manuscript older than the medieval period.',
    traditions: ['byzantine_western', 'masoretic'],
    whatReaderHeld: {
      format: 'Printed, mass-produced single-volume Bibles (and pocket Testaments)',
      material: 'Rag-linen printed paper bound in calf leather boards',
      languages: 'Printed Greek & Hebrew critical editions translated into English, German, and French',
      typicalSize: 'From folio pulpit Bibles down to portable pocket New Testaments',
      howItSurvived:
        'Preserved in European university libraries (like Basel), cathedrals, and thousands of printed household copies.',
    },
    featuredArtifacts: [
      {
        manuscriptId: 'minuscule-33',
        eraCaption:
          'Known as the "Queen of the Minuscules" (9th c.), a prized medieval Greek copy bridging early Alexandrian readings and Byzantine minuscule script.',
      },
      {
        manuscriptId: 'minuscule-2815',
        eraCaption:
          'One of the actual 12th-century manuscripts in Basel that Erasmus marked up by hand as printer’s copy for his 1516 Greek New Testament.',
      },
    ],
    getBookStatus: () => 'bound',
  },
  {
    id: 'era-8-modern-critical',
    stepNumber: 8,
    dateSpan: '1859–Today',
    shortTitle: 'Rediscovery & Critical Text',
    title: 'Archaeological Rediscovery & Modern Critical Editions',
    subtitle: '1,000-year leaps backward shape BHS, NA28, and the ESV Bible',
    narrative:
      'Between 1859 and 1956, modern archaeology turned the world of biblical manuscripts upside down. Codex Sinaiticus surfaced at Mount Sinai (1859), thousands of 2nd–3rd century Greek papyri emerged from Egyptian sands, and the Dead Sea Scrolls (1947) pushed our Hebrew witnesses back by a full millennium. Today, scholars assemble critical editions—Biblia Hebraica Stuttgartensia (BHS) and Nestle-Aland (NA28)—weighing every ancient witness openly and footnoting variants so ESV readers can see the whole manuscript evidence.',
    assemblageInsight:
      'Your single-volume ESV Bible rests on the richest manuscript evidence in human history—comparing medieval codices, 4th-century pandects, early papyri, and 2,200-year-old scrolls.',
    traditions: ['dead_sea_scrolls', 'nt_papyri', 'alexandrian_uncials', 'masoretic'],
    whatReaderHeld: {
      format: 'Single-volume printed & digital Bibles with transparent textual footnotes',
      material: 'Archival Bible paper & critical digital apparatuses (BHS, NA28/UBS5)',
      languages: 'Translated directly from critical Hebrew, Aramaic, and Greek into modern English',
      typicalSize: 'Portable single-volume Bible (~1,200 pages) backed by 5,800+ Greek & thousands of OT witnesses',
      howItSurvived:
        'Reunited in museums and digitized archives worldwide—from Jerusalem’s Shrine of the Book to St. Petersburg, London, Dublin, and the Vatican.',
    },
    featuredArtifacts: [
      {
        manuscriptId: '1qisa-a',
        eraCaption:
          'Rediscovered in 1947: confirmed remarkable Old Testament stability over 1,000 years while supplying older readings adopted in ESV Isaiah (e.g., Isa 53:11).',
      },
      {
        manuscriptId: 'p52',
        eraCaption:
          'Identified in Manchester in 1934: proved John’s Gospel was already circulating in provincial Egypt within decades of its writing.',
      },
      {
        manuscriptId: 'p46',
        eraCaption:
          'Acquired in 1930: gave translators a near-200 CE witness to Paul’s collected letters, centuries older than medieval copies.',
      },
      {
        manuscriptId: 'codex-sinaiticus',
        eraCaption:
          'Brought to light in 1859: helped shift modern New Testament editions from late medieval copies back to 4th-century Alexandrian witnesses.',
      },
      {
        manuscriptId: 'leningrad-codex',
        eraCaption:
          'Photographed and published as the base text of BHS—still the starting point for every modern English Old Testament translation including the ESV.',
      },
    ],
    getBookStatus: () => 'bound',
  },
];

export const SURVIVAL_FACTORS: SurvivalFactor[] = [
  {
    id: 'desert-dryness',
    title: 'Desert Dryness',
    regionExample: 'Judean Desert (Qumran) & Egypt (Oxyrhynchus)',
    explanation:
      'Moisture and bacteria normally destroy papyrus and leather within decades. Bone-dry caves above the Dead Sea and arid Egyptian sands halted decay for 2,000 years.',
  },
  {
    id: 'monastery-vaults',
    title: 'Monastery Vaults',
    regionExample: "St. Catherine's (Sinai) & European Abbeys",
    explanation:
      'Remote stone libraries protected massive parchment Bibles—such as Codex Sinaiticus and Codex Amiatinus—from wars, fires, and humid coastal weather.',
  },
  {
    id: 'synagogue-genizot',
    title: 'Synagogue Genizot',
    regionExample: 'Cairo Ben Ezra Genizah',
    explanation:
      'Out of reverence for God’s written name, Jewish communities never threw worn scrolls away; they sealed them inside dedicated storerooms (genizot), preserving priceless medieval treasures.',
  },
  {
    id: 'continuous-recopying',
    title: 'Continuous Recopying',
    regionExample: 'Churches Across the Mediterranean',
    explanation:
      'In damp cities like Rome, Antioch, or Corinth, original papyri wore out quickly—but churches made thousands of fresh copies and translations, creating an unbroken textual web.',
  },
];

export const PLAIN_ENGLISH_GLOSSARY: GlossaryEntry[] = [
  {
    term: 'Scroll vs. Codex',
    plainDefinition:
      'A scroll is a long continuous sheet rolled around sticks; a codex is a stack of folded pages stitched along a spine—an early ancestor of the modern book.',
    whyItMatters:
      'Scrolls usually held one book at a time; the codex allowed Christians to bind four Gospels or Paul’s letters—and eventually the whole Bible—into one volume.',
  },
  {
    term: 'Papyrus vs. Parchment',
    plainDefinition:
      'Papyrus was woven from Nile river reeds (lighter, cheaper, more fragile); parchment (vellum) was scraped animal skin (durable enough to last a millennium).',
    whyItMatters:
      'Early church booklets used Egyptian papyrus; later whole-Bible pandects required hundreds of sheets of tough parchment.',
  },
  {
    term: 'Dead Sea Scrolls',
    plainDefinition:
      'Nearly 1,000 ancient Jewish manuscripts (including over 200 biblical scrolls) discovered in caves near Qumran between 1947 and 1956, dating from c. 250 BCE to 68 CE.',
    whyItMatters:
      'They pushed our oldest Hebrew Old Testament witnesses back by roughly 1,000 years in a single generation.',
  },
  {
    term: 'Septuagint (LXX)',
    plainDefinition:
      'The ancient Greek translation of the Old Testament begun by Jewish scholars in Alexandria around 250 BCE. "LXX" is the Roman numeral 70, after a legend of 70 translators.',
    whyItMatters:
      'New Testament writers frequently quote the Septuagint, and sometimes its Greek reflects an older Hebrew wording than later medieval Hebrew manuscripts.',
  },
  {
    term: 'Masoretic Text (MT)',
    plainDefinition:
      'The authoritative Hebrew text carefully preserved and vowel-pointed by Jewish scholar-scribes (Masoretes) between the 6th and 10th centuries CE.',
    whyItMatters:
      'Complete medieval codices like Aleppo (~930 CE) and Leningrad (1008 CE) still form the primary foundation for modern Old Testament translations.',
  },
  {
    term: 'Uncial vs. Minuscule',
    plainDefinition:
      'Uncials (4th–8th c.) were written in large, neat ALL-CAPS letters without spaces between words; minuscules (9th c. onward) used faster, smaller lowercase cursive.',
    whyItMatters:
      'Great uncial codices (Sinaiticus, Vaticanus) are much older, while thousands of later minuscules form the Byzantine majority behind the early KJV.',
  },
  {
    term: 'Textual Variant',
    plainDefinition:
      'Any place where two surviving ancient manuscripts differ in spelling, word order, or wording—usually tiny scribal slips, occasionally a notable phrase.',
    whyItMatters:
      'No major Christian doctrine hangs on a disputed variant, and modern Bibles like the ESV place honest footnotes at meaningful differences.',
  },
  {
    term: 'Critical Edition',
    plainDefinition:
      'A scholarly Hebrew (BHS) or Greek (NA28/UBS5) edition compiled by comparing all surviving ancient manuscripts rather than following just one late copy.',
    whyItMatters:
      'Critical editions give modern translators the closest possible reconstruction of the original wording, complete with footnotes showing alternative witnesses.',
  },
];
