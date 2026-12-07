export interface NarrativeChapter {
  id: string;
  number: number;
  roman: string;
  era: string;
  title: string;
  paragraphs: string[];
}

export const NARRATIVE_ESSAY_HEADER = {
  eyebrow: 'An Essay on Transmission',
  title: 'How the Bible Reached Your Hands',
  subtitle:
    'From desert scrolls and folded papyrus to parchment codices and modern English pages—told as one continuous story.',
};

export const NARRATIVE_ESSAY_CHAPTERS: NarrativeChapter[] = [
  {
    id: 'library-before-book',
    number: 1,
    roman: 'I',
    era: 'c. 1200 BCE – 100 CE',
    title: 'A Library Before It Was a Book',
    paragraphs: [
      'Before it was ever bound inside a single leather cover, the Bible was a small library—sixty-six distinct works composed across roughly fifteen centuries by prophets, poets, chroniclers, and apostles writing in Hebrew, Aramaic, and everyday Koine Greek.',
      'None of their original pages survive. Written on brittle Nile papyrus and cured animal skin, those first manuscripts passed from hand to hand in synagogues and house churches until the ink faded and the fibers wore thin. Yet no work from the ancient Mediterranean endures in anything like its abundance: across desert caves, monastery libraries, and dry Egyptian sands, thousands of early hand-copies allow us to trace the text back toward its earliest ink.',
    ],
  },
  {
    id: 'silver-and-scrolls',
    number: 2,
    roman: 'II',
    era: 'c. 600 – 100 BCE',
    title: 'Silver Amulets and Rolled Leather',
    paragraphs: [
      'In ancient Jerusalem, no reader carried a single bound volume called the Bible. Genesis, Isaiah, and the Psalms each lived apart on separate scrolls—stitched sheets of leather or papyrus wound around wooden rods, unrolled ten to twenty-five feet across a reader’s knees.',
      'Even older than any surviving parchment are two whisper-thin strips of pure silver discovered in a limestone tomb at Ketef Hinnom overlooking Jerusalem. Scratched by a craftsman’s stylus around 600 BCE—before the Babylonian exile—those tiny rolled amulets preserve the Priestly Blessing of Numbers 6:24–26, four centuries older than the Dead Sea Scrolls.',
    ],
  },
  {
    id: 'dead-sea-scrolls',
    number: 3,
    roman: 'III',
    era: 'c. 250 BCE – 70 CE',
    title: 'Clay Jars Above the Dead Sea',
    paragraphs: [
      'In 1947, a Bedouin shepherd tossed a stone into a cliffside cave near Qumran and heard pottery shatter in the dark. Inside tall linen-sealed jars lay a two-thousand-year-old Jewish library hidden before Roman legions marched on Jerusalem—more than two hundred and twenty-five biblical scrolls among nearly a thousand manuscripts.',
      'At their heart stood the twenty-four-foot Great Isaiah Scroll, copied around 125 BCE and preserving all sixty-six chapters of the prophet intact. When scholars placed it beside Hebrew Bibles copied a full millennium later, the continuity of the wording was unmistakable—while quiet ancient readings, such as the word “light” in Isaiah 53:11, stepped back into view.',
    ],
  },
  {
    id: 'greek-and-papyri',
    number: 4,
    roman: 'IV',
    era: 'c. 250 BCE – 300 CE',
    title: 'Into Greek and Folded Papyrus',
    paragraphs: [
      'As Jewish communities settled across the Greek-speaking Mediterranean, scholars in Alexandria began translating the Hebrew Scriptures into Greek around 250 BCE. Known as the Septuagint, this translation became the Old Testament most often quoted by Jesus and the Apostles, and at times preserves Hebrew readings older than medieval copies.',
      'Soon after the Apostles wrote, early Christians adopted a quiet revolution in bookmaking: the codex. By folding sheets of papyrus down the center and stitching the spine, congregations could gather four Gospels or Paul’s letters together and turn straight to a passage. Dry Egyptian sands preserved more than a hundred and twenty of these fragile papyri, including 𝔓52—a palm-sized fragment of John 18 copied around 125 CE—and 𝔓66, an almost complete Gospel of John from roughly 200 CE.',
    ],
  },
  {
    id: 'great-parchment-codices',
    number: 5,
    roman: 'V',
    era: 'c. 325 – 450 CE',
    title: 'The Great Parchment Bibles',
    paragraphs: [
      'Once Christianity became legal across the Roman Empire, skilled scriptoria could attempt what no scroll had ever held: binding the entire Greek Old and New Testaments inside one monumental parchment volume.',
      'Each grand lectern Bible demanded hundreds of fine calf and sheep skins, scraped luminous and ruled by hand before teams of scribes inked disciplined columns of capital letters. Two survivors from that fourth-century dawn—Codex Sinaiticus, guarded for fifteen hundred years at Mount Sinai and holding the oldest complete New Testament in existence, and Codex Vaticanus in Rome—still anchor modern translations today.',
    ],
  },
  {
    id: 'masoretes-and-margins',
    number: 6,
    roman: 'VI',
    era: 'c. 600 – 1008 CE',
    title: 'Vowels, Margins, and the Masoretes',
    paragraphs: [
      'For over a thousand years, Biblical Hebrew was written with consonants alone, its vowels carried by living recitation. Between 600 and 1000 CE, families of Jewish scholar-scribes known as the Masoretes perfected delicate vowel points and musical cantillation marks to lock in every syllable.',
      'Along the side and bottom margins of each vellum leaf, they added microscopic statistical safeguards—counting rare spellings, tracking word frequencies, and marking the middle verse of a book so scribal drift could never slip past unnoticed. Their crowning manuscripts, the Aleppo Codex of around 930 CE and the Leningrad Codex copied in Cairo in 1008 CE, remain the oldest complete Hebrew Bibles on earth.',
    ],
  },
  {
    id: 'variants-and-preservation',
    number: 7,
    roman: 'VII',
    era: 'Two Millennia of Witness',
    title: 'How Ink Survived—and Why Copies Differ',
    paragraphs: [
      'Papyrus and leather normally decay within a generation, yet four historical accidents kept the record intact: bone-dry desert caves at Qumran and in Egypt, remote stone monastery vaults, synagogue storerooms where worn sacred scrolls were reverently sealed away, and continuous recopying across Mediterranean churches.',
      'Because every manuscript before printing was copied letter by letter by hand, scribes left small human footprints—minor spelling shifts, transposed words, or an occasional margin note folded into the line by a later reader. Yet because copies multiplied independently across Egypt, Judea, Syria, and Europe, a slip in one city could never erase an earlier wording preserved elsewhere, giving textual scholars the cross-checks needed to trace changes openly.',
    ],
  },
  {
    id: 'ink-to-english-today',
    number: 8,
    roman: 'VIII',
    era: '1526 – Present',
    title: 'From Ancient Ink to Your Page',
    paragraphs: [
      'When William Tyndale translated the New Testament in 1526 and King James’s scholars produced their landmark English Bible in 1611, they worked faithfully from the handful of late medieval manuscripts available in Renaissance Europe. Three centuries later, archaeology transformed the library—from Sinai in 1859 and Egyptian papyrus digs in the 1930s to the Qumran caves in 1947.',
      'Rather than relying on one late copy, modern critical editions such as Biblia Hebraica Stuttgartensia and the Nestle-Aland Greek New Testament weigh thousands of ancient witnesses side by side, giving translations like the Berean Standard Bible and World English Bible access to manuscripts a thousand years older—and footnoting every meaningful difference transparently. As you explore the books, verses, and ancient manuscripts ahead, you can share a thought, question, or observation anytime using the Feedback button at the corner of your screen.',
    ],
  },
];
