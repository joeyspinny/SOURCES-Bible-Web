export type WitnessEraId =
  | 'patristic'
  | 'medieval'
  | 'reformation'
  | 'puritan_revival'
  | 'jewish_tradition';

export interface CuratedWitnessEntry {
  id: string;
  author: string;
  monogram: string;
  dates: string;
  era: WitnessEraId;
  traditionLabel: string;
  citation: string;
  quote: string;
  contextNote: string;
}

export interface LineageBridgeStep {
  stage: string;
  label: string;
  detail: string;
  eraColor: string;
  manuscriptId?: string;
}

export interface ConsensusFaultLine {
  headline: string;
  consensus: string;
  faultLine: string;
  hasActiveDivergence: boolean;
}

export interface LivingEchoLink {
  id: string;
  speakerOrMinistry: string;
  ministryLabel: string;
  title: string;
  year: string;
  format: string;
  url: string;
}

export interface CuratedPassageWitnessSet {
  verseKey: string;
  reference: string;
  title: string;
  lineageBridge: LineageBridgeStep[];
  faultLine: ConsensusFaultLine;
  witnesses: CuratedWitnessEntry[];
  livingEchoes: LivingEchoLink[];
}

export const WITNESS_ERA_META: Record<
  WitnessEraId,
  { label: string; shortLabel: string; color: string }
> = {
  patristic: {
    label: 'Patristic',
    shortLabel: 'Patristic (c. 100–450 CE)',
    color: '#6E3B4B',
  },
  medieval: {
    label: 'Medieval',
    shortLabel: 'Medieval (c. 500–1500 CE)',
    color: '#2F4F6F',
  },
  reformation: {
    label: 'Reformation',
    shortLabel: 'Reformation (16th c.)',
    color: '#8B4A2B',
  },
  puritan_revival: {
    label: 'Puritan / Revival',
    shortLabel: 'Puritan & Revival (17th–19th c.)',
    color: '#9E6C14',
  },
  jewish_tradition: {
    label: 'Jewish Tradition',
    shortLabel: 'Jewish Tradition (Classical & Medieval)',
    color: '#4D6B53',
  },
};

export const CURATED_PASSAGE_WITNESSES: Record<string, CuratedPassageWitnessSet> = {
  'genesis:1:1': {
    verseKey: 'genesis:1:1',
    reference: 'Genesis 1:1',
    title: 'In the Beginning God Created the Heavens and the Earth',
    lineageBridge: [
      {
        stage: 'Scroll',
        label: '4QGenᵍ (c. 50 BCE) & Leningrad Codex (1008 CE)',
        detail: 'Identical consonantal Hebrew בראשית ברא אלהים preserved across 1,050 years.',
        eraColor: '#A85A32',
        manuscriptId: 'leningrad-codex',
      },
      {
        stage: 'Jewish',
        label: 'Rashi (1040–1105)',
        detail: 'Reads Bereshit as covenant prologue declaring the Creator’s sovereignty over all nations.',
        eraColor: '#4D6B53',
      },
      {
        stage: 'Patristic',
        label: 'Augustine (397–426 CE)',
        detail: 'Explores how “In the Beginning” speaks of creation in the co-eternal Word.',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Medieval',
        label: 'Thomas Aquinas (1265–1274)',
        detail: 'Distinguishes creation ex nihilo known by revelation from philosophical proof.',
        eraColor: '#2F4F6F',
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1554)',
        detail: 'Anchors creation out of nothing against pagan theories of eternal matter.',
        eraColor: '#8B4A2B',
      },
    ],
    faultLine: {
      headline: 'Absolute Beginning vs. Construct Temporal Clause',
      consensus:
        'Every ancient Hebrew, Greek, and Aramaic witness preserves the identical consonants, affirming that the one God is the sovereign Creator of heaven and earth.',
      faultLine:
        'Without Masoretic vowels, Hebrew בְּרֵאשִׁית can be read either as an absolute opening (“In the beginning God created…”, LXX/Vulgate/ESV) or—as Rashi and Ibn Ezra noted grammatically—a temporal construct (“When God began to create…”).',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'gen1-aug-conf',
        author: 'Augustine of Hippo',
        monogram: 'AH',
        dates: '354–430 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · North Africa',
        citation: 'Confessions, Book XII, Ch. 20 (c. 397 CE; NPNF I.1, 1886 PD)',
        quote:
          'He taketh another, who saith, “In the beginning God created the heaven and the earth,”—that is, “In His Word, co-eternal with Himself, God made the intelligible and the sensible, or the spiritual and corporeal creature.”',
        contextNote:
          'Augustine links “In the beginning” (Gen 1:1) directly to John 1:1 (“In the beginning was the Word”).',
      },
      {
        id: 'gen1-rashi',
        author: 'Rashi (Rabbi Shlomo Yitzchaki)',
        monogram: 'RY',
        dates: '1040–1105 CE',
        era: 'jewish_tradition',
        traditionLabel: 'Jewish Tradition · Troyes',
        citation: 'Commentary on Genesis 1:1 (Silbermann trans., 1929 PD)',
        quote:
          'What is the reason, then, that it commences with the account of the Creation? Because of the thought expressed in the text (Psalms 111:6) “He declared to His people the strength of His works, in order that He might give them the heritage of the nations.” For should the peoples of the world say to Israel, “You are robbers”… Israel may reply to them, “All the earth belongs to the Holy One, blessed be He; He created it and gave it to whom He pleased.”',
        contextNote:
          'Quoting Rabbi Isaac, Rashi frames Genesis 1:1 as God’s universal deed of title over the whole earth.',
      },
      {
        id: 'gen1-aquinas',
        author: 'Thomas Aquinas',
        monogram: 'TA',
        dates: '1225–1274 CE',
        era: 'medieval',
        traditionLabel: 'Medieval · Scholastic',
        citation: 'Summa Theologiae, Part I, Q. 46, Art. 2 (1265–1274; Fathers of the English Dominican Province trans., 1912 PD)',
        quote:
          'Gregory says that Moses prophesied of the past, saying, “In the beginning God created heaven and earth”: in which words the newness of the world is stated. Therefore the newness of the world is known only by revelation; and therefore it cannot be proved demonstratively. By faith alone do we hold… that the world did not always exist.',
        contextNote:
          'Aquinas insists that the temporal beginning of creation is received from Scripture’s revelation rather than Aristotelian physics.',
      },
      {
        id: 'gen1-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on Genesis, Vol. 1 (1554; CTS trans. John King, 1847 PD)',
        quote:
          'To this is added the adverb “in the beginning,” which is not to be understood as if the world had existed from eternity, and had been merely reduced to order. For Moses plainly testifies that God did not merely adorn an already existing chaos, but brought into existence what had no prior being.',
        contextNote:
          'Calvin stresses the theological weight of bara (“created”) in opening Israel’s Scripture.',
      },
      {
        id: 'gen1-henry',
        author: 'Matthew Henry',
        monogram: 'MH',
        dates: '1662–1714 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan · English Nonconformist',
        citation: 'Exposition of the Old and New Testaments, Vol. 1 (1706 PD)',
        quote:
          'The first verse of the Bible gives us a surer and better, a more satisfying and useful, knowledge of the origin of the universe, than all the volumes of the philosophers. The lively faith of humble Christians understands this matter better than the elevated fancy of the greatest wits.',
        contextNote:
          'Henry sets the opening verse of Genesis beside the humility of faith.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-gen1-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Visual Commentary',
        title: 'Genesis 1–11 Overview & Creation Literary Design',
        year: '2016–2024',
        format: 'Video / Study Guide',
        url: 'https://bibleproject.com/explore/video/genesis-1-11/',
      },
      {
        id: 'le-gen1-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: Genesis 1 — Creation and the Glory of God',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/genesis/1',
      },
    ],
  },

  'deuteronomy:32:8': {
    verseKey: 'deuteronomy:32:8',
    reference: 'Deuteronomy 32:8',
    title: '“Sons of God” (4QDeutʲ & LXX) vs. “Sons of Israel” (Masoretic Text)',
    lineageBridge: [
      {
        stage: 'DSS',
        label: '4QDeutʲ (c. 50 CE) & LXX Vaticanus',
        detail: 'Preserves בני אלהים / ἀγγέλων θεοῦ (“sons of God” / “angels of God”).',
        eraColor: '#A85A32',
        manuscriptId: '4qdeut-j',
      },
      {
        stage: 'Masoretic',
        label: 'Leningrad Codex (1008 CE)',
        detail: 'Reads בני ישראל (“sons of Israel”), harmonizing the seventy nations with Genesis 46.',
        eraColor: '#2F4F6F',
        manuscriptId: 'leningrad-codex',
      },
      {
        stage: 'Jewish',
        label: 'Rashi (1040–1105 CE)',
        detail: 'Explains Masoretic “children of Israel” via the seventy souls descending to Egypt.',
        eraColor: '#4D6B53',
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1563)',
        detail: 'Reads Masoretic “children of Israel” before the discovery of 4QDeutʲ at Qumran.',
        eraColor: '#8B4A2B',
      },
      {
        stage: 'Puritan',
        label: 'John Gill (1746)',
        detail: 'Records both the Hebrew “children of Israel” and the Septuagint “angels of God.”',
        eraColor: '#9E6C14',
      },
    ],
    faultLine: {
      headline: 'The Famous 4QDeutʲ Discovery Behind Modern Translations',
      consensus:
        'All witnesses agree that the Most High sovereignly apportioned the nations of the earth while preserving Israel as His own covenant portion (v. 9).',
      faultLine:
        'Medieval Hebrew manuscripts read “sons of Israel” (70 souls matching 70 nations in Gen 10), whereas Dead Sea Scroll 4QDeutʲ and the Septuagint read “sons of God” / “angels of God”—leading ESV, NRSV, and CSB to restore “sons of God” after Qumran’s discovery.',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'deu32-rashi',
        author: 'Rashi (Rabbi Shlomo Yitzchaki)',
        monogram: 'RY',
        dates: '1040–1105 CE',
        era: 'jewish_tradition',
        traditionLabel: 'Jewish Tradition · Troyes',
        citation: 'Commentary on Deuteronomy 32:8 (Silbermann trans., 1929 PD)',
        quote:
          'ACCORDING TO THE NUMBER OF THE CHILDREN OF ISRAEL — i.e. because of the number of the children of Israel that were in future to descend from Shem’s sons, and in accordance with the number of seventy souls of the children of Israel who went down to Egypt He firmly established THE NATIONS ACCORDING TO THEIR BOUNDARIES — i.e. seventy separate nations (cf. Sifrei Devarim 311:5).',
        contextNote:
          'Rashi preserves the classical rabbinic reading of the Masoretic Text before Qumran Cave 4 was unearthed in 1952.',
      },
      {
        id: 'deu32-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Harmony of the Last Four Books of Moses (1563; CTS trans. C.W. Bingham, 1852 PD)',
        quote:
          'Moses here celebrates the singular privilege wherewith God had favoured the posterity of Abraham, in that, when He distributed the whole earth amongst the various nations, He had still respect to His chosen people, so as to assign to them a peculiar inheritance.',
        contextNote:
          'Writing 400 years before the Dead Sea Scrolls, Calvin expounded the Masoretic reading “children of Israel.”',
      },
      {
        id: 'deu32-gill',
        author: 'John Gill',
        monogram: 'JG',
        dates: '1697–1771 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Baptist · London',
        citation: 'Exposition of the Entire Bible on Deut. 32:8 (1746 PD)',
        quote:
          'The Septuagint version renders it, “according to the number of the angels of God”, which has led many of the ancient Christian writers into a notion of tutelar angels presiding over every nation… Yet the Hebrew text expressly has it, “according to the number of the children of Israel”.',
        contextNote:
          'Gill documented the LXX divergence two centuries before 4QDeutʲ confirmed a Hebrew Vorlage behind the Greek.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-deu32-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Spiritual Beings Series',
        title: 'Divine Council & the Sons of God in Deuteronomy 32',
        year: '2018–2024',
        format: 'Video / Podcast Study',
        url: 'https://bibleproject.com/explore/video/intro-spiritual-beings/',
      },
      {
        id: 'le-deu32-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: Deuteronomy 32',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/deuteronomy/32',
      },
    ],
  },

  'psalms:22:16': {
    verseKey: 'psalms:22:16',
    reference: 'Psalm 22:16',
    title: '“They Have Pierced My Hands and Feet” vs. “Like a Lion”',
    lineageBridge: [
      {
        stage: 'Scroll',
        label: '5/6HevPs (c. 50 CE) & LXX Vaticanus',
        detail: 'Nahal Hever scroll reads כארו (waw, “they pierced”), matching LXX ὤρυξαν.',
        eraColor: '#A85A32',
        manuscriptId: 'nahal-hever-ps',
      },
      {
        stage: 'Masoretic',
        label: 'Leningrad Codex (1008 CE)',
        detail: 'Spelled כָּאֲרִי (yod, “like a lion”), a single downstroke difference.',
        eraColor: '#2F4F6F',
        manuscriptId: 'leningrad-codex',
      },
      {
        stage: 'Patristic',
        label: 'Augustine (c. 392–418 CE)',
        detail: 'Reads “They pierced with nails My hands and feet,” uniting Psalm 22 to Calvary.',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1557)',
        detail: 'Analyzes the Hebrew yod/waw variant directly and defends the verb “digged/pierced.”',
        eraColor: '#8B4A2B',
      },
      {
        stage: 'Revival',
        label: 'Charles H. Spurgeon (1870)',
        detail: 'Calls Psalm 22 the “Psalm of the Cross” in The Treasury of David.',
        eraColor: '#9E6C14',
      },
    ],
    faultLine: {
      headline: 'One Pen Stroke: Yod (כָּאֲרִי “Like a Lion”) vs. Waw (כארו “Pierced”)',
      consensus:
        'Jewish and Christian interpreters alike hear Psalm 22 as an agonizing cry of mortal encirclement and God’s vindication of the righteous sufferer.',
      faultLine:
        'In early square Hebrew script, yod (י) and waw (ו) differ by millimeters. The Masoretic Text spells ka’ari (“like a lion,” leaving the clause without a verb), whereas Nahal Hever 5/6HevPs, the Septuagint, Syriac, and Vulgate preserve “they dug / pierced my hands and feet.”',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'ps22-aug',
        author: 'Augustine of Hippo',
        monogram: 'AH',
        dates: '354–430 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · North Africa',
        citation: 'Expositions on the Book of Psalms, Ps. XXII (NPNF I.8, 1888 PD)',
        quote:
          '“The council of the malignant besieged Me. They pierced My hands and feet.” They pierced with nails My hands and feet. “They numbered distinctly all My bones,” while extended on the wood of the Cross.',
        contextNote:
          'Reading the Old Latin and Septuagint tradition, Augustine sees the crucifixion foretold down to the nails.',
      },
      {
        id: 'ps22-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on the Book of Psalms, Ps. 22:16 (1557; CTS trans. James Anderson, 1845 PD)',
        quote:
          'The word caari, which we have translated, “they pierced,” is variously explained. Some translate it “as a lion,” because ari signifies a lion… Yet, as the verb “to pierce” or “dig” fits the passage best, and as the difference in the Hebrew letters is merely between vau and yod, we need not hesitate to adopt this rendering.',
        contextNote:
          'Calvin noted the exact yod/waw orthographic divergence centuries before 5/6HevPs was found in the Judean desert.',
      },
      {
        id: 'ps22-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'The Treasury of David, Vol. 1, Ps. 22:16 (1870 PD)',
        quote:
          'They pierced my hands and my feet. This can by no means refer to David, or to any one but Jesus of Nazareth, the once crucified but now exalted Son of God. Pause, dear reader, and view the wounds of thy Redeemer.',
        contextNote:
          'Spurgeon pauses his exposition at verse 16 to invite contemplative stillness before the cross.',
      },
      {
        id: 'ps22-gill-jewish',
        author: 'John Gill (citing Targum & Midrash)',
        monogram: 'JG',
        dates: '1697–1771 CE',
        era: 'jewish_tradition',
        traditionLabel: 'Jewish & Hebraic Tradition',
        citation: 'Exposition of the Entire Bible on Ps. 22:16 (1746 PD)',
        quote:
          'The Chaldee paraphrase renders it, “the wicked who are like to many dogs”… and some Jewish commentators read it “as a lion,” comparing it to Hezekiah’s complaint in Isaiah 38:13 (“like a lion, so will he break all my bones”), while the Masorah notes that the word occurs in two different senses.',
        contextNote:
          'Gill documents the medieval Jewish Masoretic reading (“like a lion”) alongside the Targumic tradition.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-ps22-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: Psalm 22 — My God, Why Have You Forsaken Me?',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/psalms/22',
      },
      {
        id: 'le-ps22-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life',
        title: 'Sermons on the Psalms & the Cross',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/',
      },
    ],
  },

  'psalms:23:1': {
    verseKey: 'psalms:23:1',
    reference: 'Psalm 23:1',
    title: 'The LORD Is My Shepherd; I Shall Not Want',
    lineageBridge: [
      {
        stage: 'Scroll',
        label: '4QPsᶜ & Leningrad Codex fol. 369v',
        detail: 'Unbroken stichometric Hebrew line יהוה רעי לא אחסר across two millennia.',
        eraColor: '#A85A32',
        manuscriptId: 'leningrad-codex',
      },
      {
        stage: 'Patristic',
        label: 'Augustine (c. 392–418 CE)',
        detail: 'Hears the Church answering Christ, “The Lord Jesus Christ is my Shepherd.”',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1557)',
        detail: 'Notes David’s confidence as both royal shepherd and sheep under God’s care.',
        eraColor: '#8B4A2B',
      },
      {
        stage: 'Puritan',
        label: 'Matthew Henry (1706)',
        detail: 'Draws out the security of trusting God’s providence in every season.',
        eraColor: '#9E6C14',
      },
      {
        stage: 'Revival',
        label: 'Charles H. Spurgeon (1870)',
        detail: 'Calls Psalm 23 “the pearl of Psalms” and “the nightingale among birds.”',
        eraColor: '#9E6C14',
      },
    ],
    faultLine: {
      headline: 'Remarkable Textual Unity Across All Ancient Witnesses',
      consensus:
        'Hebrew Dead Sea Scroll fragments, the Septuagint, Syriac Peshitta, Latin Vulgate, and Masoretic codices agree word-for-word on David’s opening confession.',
      faultLine:
        'Only Psalm numbering differs across Bibles: Hebrew and Protestant Bibles number it Psalm 23, whereas the Greek Septuagint and Latin Vulgate combine Psalms 9–10 and thus number it Psalm 22.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'ps23-aug',
        author: 'Augustine of Hippo',
        monogram: 'AH',
        dates: '354–430 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · North Africa',
        citation: 'Expositions on the Book of Psalms, Ps. XXIII (NPNF I.8, 1888 PD)',
        quote:
          'The Church speaks to Christ: “The Lord feedeth me, and I shall lack nothing.” The Lord Jesus Christ is my Shepherd, “and I shall lack nothing.” Yea, though I walk in the midst of this life, which is the shadow of death, I will fear no evil, for Thou dwellest in my heart by faith.',
        contextNote:
          'Notice Augustine follows the Septuagint/Vulgate numbering (Psalm 22 in his numbering) and reads it alongside John 10.',
      },
      {
        id: 'ps23-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on the Book of Psalms, Ps. 23:1 (1557; CTS trans. James Anderson, 1845 PD)',
        quote:
          'Although God, by the various benefits which he bestows upon us, declares himself to be a Father to us, David, in order more fully to express the watchful care of his providence, compares himself to a sheep, and God to a shepherd. Having himself been a shepherd, he knew from experience what the office requires.',
        contextNote:
          'Calvin connects David’s early life tending flocks in Bethlehem to his metaphor for YHWH’s care.',
      },
      {
        id: 'ps23-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'The Treasury of David, Vol. 1, Ps. 23:1 (1870 PD)',
        quote:
          'This is the pearl of Psalms whose soft and pure radiance delights every eye. It has been said that what the nightingale is among birds, that is this divine ode among the Psalms, for it has sung sweetly in the ear of many a mourner in his night of weeping, and has bidden him hope for a morning of joy.',
        contextNote:
          'Spurgeon’s classic preface to Psalm 23 remains one of the most celebrated passages in English devotional prose.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-ps23-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book of Psalms',
        title: 'The Book of Psalms Overview',
        year: '2016–2024',
        format: 'Video Overview',
        url: 'https://bibleproject.com/explore/video/psalms/',
      },
      {
        id: 'le-ps23-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: Psalm 23',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/psalms/23',
      },
    ],
  },

  'isaiah:7:14': {
    verseKey: 'isaiah:7:14',
    reference: 'Isaiah 7:14',
    title: 'Hebrew Almah (העלמה) & Greek Parthenos (παρθένος)',
    lineageBridge: [
      {
        stage: 'DSS',
        label: '1QIsaᵃ Col. 6 (c. 125 BCE)',
        detail: 'Preserves העלמה (“the young woman / maiden”) identically with the Masoretic Text.',
        eraColor: '#A85A32',
        manuscriptId: '1qisa-a',
      },
      {
        stage: 'LXX',
        label: 'Septuagint (Pre-Christian Jewish Greek)',
        detail: 'Pre-Christian Jewish translators rendered almah as παρθένος (“virgin”), quoted in Matt 1:23.',
        eraColor: '#4D6B53',
      },
      {
        stage: 'Patristic',
        label: 'Jerome (c. 390–408 CE)',
        detail: 'Examines Hebrew almah versus betulah and defends “virgin” in the Latin Vulgate.',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1551)',
        detail: 'Engages Jewish grammatical objections on almah and points to the miraculous sign.',
        eraColor: '#8B4A2B',
      },
    ],
    faultLine: {
      headline: 'Almah (“Young Woman”) in Hebrew vs. Parthenos (“Virgin”) in Greek',
      consensus:
        'Both 1QIsaᵃ (125 BCE) and Leningrad Codex (1008 CE) preserve the exact same Hebrew noun ha-almah and the same covenant promise Immanuel (“God with us”).',
      faultLine:
        'Jewish tradition (and Targum Jonathan’s “young woman”) emphasizes Hebrew almah as a young woman of marriageable age (not strictly the narrower term betulah), whereas the pre-Christian Septuagint and Christian exegetes (citing Matt 1:23) translate it “virgin” (parthenos).',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'isa7-targum',
        author: 'Targum Jonathan on the Prophets',
        monogram: 'TJ',
        dates: '2nd–4th c. CE (1871 trans.)',
        era: 'jewish_tradition',
        traditionLabel: 'Jewish Tradition · Aramaic Targum',
        citation: 'Targum Jonathan on Isaiah 7:14 (London “Chaldee Paraphrase,” 1871 PD)',
        quote:
          'Therefore the Lord Himself shall give you a sign; Behold, a young woman shall conceive, and bear a son, and she shall call His name Immanuel.',
        contextNote:
          'The classical Aramaic synagogue paraphrase preserves the exact wording “young woman” matching 1QIsaᵃ and the Masoretic Text.',
      },
      {
        id: 'isa7-iren',
        author: 'Irenaeus of Lyons',
        monogram: 'IL',
        dates: 'c. 130–202 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Asia Minor / Gaul',
        citation: 'Against Heresies, Book III, Ch. 21.1–4 (c. 180 CE; ANF I, 1885 PD)',
        quote:
          'Before the Romans had established their empire, while yet the Macedonians possessed Asia, Ptolemy the son of Lagos… caused the Scriptures to be interpreted into Greek. And thus the Seventy interpreted “Behold, a virgin shall conceive, and bring forth a son”—long before the Advent of our Lord.',
        contextNote:
          'Irenaeus appeals directly to the pre-Christian Septuagint translation as an independent witness to parthenos.',
      },
      {
        id: 'isa7-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on Isaiah, Isa. 7:14 (1551; CTS trans. William Pringle, 1850 PD)',
        quote:
          'What sort of sign would that be, if a young woman should conceive in the ordinary course of nature? For that takes place every day. But if a virgin shall conceive, this is a true miracle, worthy of being called a sign from heaven.',
        contextNote:
          'Calvin argues from the context of Ahaz’s “sign” as deep as Sheol or high as heaven (v. 11).',
      },
      {
        id: 'isa7-henry',
        author: 'Matthew Henry',
        monogram: 'MH',
        dates: '1662–1714 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan · English Nonconformist',
        citation: 'Exposition of the Old and New Testaments, Isa. 7:14 (1706 PD)',
        quote:
          'By the blessing of his presence with them, and his grace in them, God is with them—not only God with us in our nature, but God with us in our interests, a present help in time of need.',
        contextNote:
          'Henry ties the child’s name Immanuel directly to Judah’s immediate deliverance and the Messiah’s coming.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-isa7-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Isaiah 1–39',
        title: 'Isaiah 1–39 Book Overview & the Immanuel Sign',
        year: '2016–2024',
        format: 'Video Overview',
        url: 'https://bibleproject.com/explore/video/isaiah-1-39/',
      },
      {
        id: 'le-isa7-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: Isaiah 7 — Immanuel, God With Us',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/isaiah/7',
      },
    ],
  },

  'isaiah:53:11': {
    verseKey: 'isaiah:53:11',
    reference: 'Isaiah 53:11',
    title: 'Dead Sea Scrolls Restore “Light” (אוֹר): He Shall See Light & Be Satisfied',
    lineageBridge: [
      {
        stage: 'DSS',
        label: '1QIsaᵃ Col. 44 (c. 125 BCE) & 1QIsaᵇ',
        detail: 'Includes אור (“light”): “Out of the anguish of his soul he shall see light and be satisfied.”',
        eraColor: '#A85A32',
        manuscriptId: '1qisa-a',
      },
      {
        stage: 'Masoretic',
        label: 'Leningrad Codex fol. 241r (1008 CE)',
        detail: 'Omits אור, reading simply “he shall see and be satisfied.”',
        eraColor: '#2F4F6F',
        manuscriptId: 'leningrad-codex',
      },
      {
        stage: 'Jewish',
        label: 'Targum Jonathan (Classical Aramaic)',
        detail: 'Expands the Servant’s vindication: “He shall deliver their souls… and by His wisdom justify the righteous.”',
        eraColor: '#4D6B53',
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1551)',
        detail: 'Notes the absent object in the Hebrew (“shall see [fruit and efficacy]”).',
        eraColor: '#8B4A2B',
      },
      {
        stage: 'Puritan',
        label: 'John Gill & Matthew Henry (1706–1746)',
        detail: 'Reflect on the Servant’s soul-travail yielding abundant satisfaction in redemption.',
        eraColor: '#9E6C14',
      },
    ],
    faultLine: {
      headline: 'Why 1QIsaᵃ, 1QIsaᵇ, and LXX All Read “Light” (אוֹר)',
      consensus:
        'All manuscript traditions affirm that the Suffering Servant’s anguish is not wasted—he emerges victorious, sees the fruit of his offering, and justifies many.',
      faultLine:
        'The Masoretic Text lacks an object after “he shall see” (forcing translators to supply “the fruit” or “the result”). All three Qumran witnesses containing this line (1QIsaᵃ, 1QIsaᵇ, 4QIsaᵈ) plus the Septuagint preserve the noun “light” (אוֹר / φῶς).',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'isa53-targum',
        author: 'Targum Jonathan on the Prophets',
        monogram: 'TJ',
        dates: '2nd–4th c. CE (1871 trans.)',
        era: 'jewish_tradition',
        traditionLabel: 'Jewish Tradition · Aramaic Targum',
        citation: 'Targum Jonathan on Isaiah 53:11 (London “Chaldee Paraphrase,” 1871 PD)',
        quote:
          'He shall deliver their souls from the servitude of the nations, they shall see the vengeance upon their enemies; they shall be satisfied with the spoil of their kings. By His wisdom he shall justify the righteous, in order to make many to keep the law, and he shall pray for their sins.',
        contextNote:
          'Targum Jonathan explicitly applies Isaiah 53 to the Messiah, interpreting his victory in terms of deliverance and intercession.',
      },
      {
        id: 'isa53-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on Isaiah, Isa. 53:11 (1551; CTS trans. William Pringle, 1850 PD)',
        quote:
          'From the labor of his soul he shall see. Isaiah continues the same subject. He declares that Christ, after having suffered, shall obtain the fruit of his death in the salvation of men. When he says, “He shall see,” we must supply the words, “Fruit and Efficacy.” This is full of the sweetest consolation.',
        contextNote:
          'Writing before the Dead Sea Scrolls were found, Calvin noticed the missing object after “he shall see” and supplied “fruit and efficacy.”',
      },
      {
        id: 'isa53-henry',
        author: 'Matthew Henry',
        monogram: 'MH',
        dates: '1662–1714 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan · English Nonconformist',
        citation: 'Exposition of the Old and New Testaments, Isa. 53:11 (1706 PD)',
        quote:
          'He shall see of the travail of his soul, and shall be satisfied; he shall see the fruit of his sufferings in the conversion and salvation of precious souls, and shall think all his pains well bestowed.',
        contextNote:
          'Henry echoes the classic Puritan reading of “travail” as the birth-pangs of a redeemed people.',
      },
      {
        id: 'isa53-gill',
        author: 'John Gill',
        monogram: 'JG',
        dates: '1697–1771 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Baptist · London',
        citation: 'Exposition of the Entire Bible on Isa. 53:11 (1746 PD)',
        quote:
          '“The travail of his soul” is the toil and labour he endured, in working out the salvation of his people; his obedience and death, his sorrows and sufferings… Now the fruit of all this he sees with inexpressible pleasure, and which gives him an infinite satisfaction; namely, the complete redemption of his people.',
        contextNote:
          'Gill traces how the Septuagint adds “light” (“show him light”) to “he shall see.”',
      },
    ],
    livingEchoes: [
      {
        id: 'le-isa53-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Isaiah 40–66',
        title: 'Isaiah 40–66 Overview & the Suffering Servant',
        year: '2016–2024',
        format: 'Video Overview',
        url: 'https://bibleproject.com/explore/video/isaiah-40-66/',
      },
      {
        id: 'le-isa53-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: Isaiah 53 — Crushed for Our Iniquities',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/isaiah/53',
      },
      {
        id: 'le-isa53-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life',
        title: 'Sermons on Isaiah & the Suffering Servant',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/',
      },
    ],
  },

  'matthew:5:3': {
    verseKey: 'matthew:5:3',
    reference: 'Matthew 5:3',
    title: 'Blessed Are the Poor in Spirit, for Theirs Is the Kingdom of Heaven',
    lineageBridge: [
      {
        stage: 'Uncial',
        label: 'Codex Vaticanus & Codex Sinaiticus (4th c. CE)',
        detail: 'Agree identically on μακάριοι οἱ πτωχοὶ τῷ πνεύματι.',
        eraColor: '#6E3B4B',
        manuscriptId: 'codex-vaticanus',
      },
      {
        stage: 'Patristic',
        label: 'John Chrysostom (c. 390 CE)',
        detail: 'Defines “poor in spirit” as voluntary humility and contrition of soul.',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Medieval',
        label: 'Thomas Aquinas, Catena Aurea (1263)',
        detail: 'Gathers Augustine and Chrysostom on the Beatitudes’ royal doorway.',
        eraColor: '#2F4F6F',
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1555)',
        detail: 'Contrasts worldly self-sufficiency with spiritual bankruptcy before grace.',
        eraColor: '#8B4A2B',
      },
    ],
    faultLine: {
      headline: 'Matthew’s “Poor in Spirit” vs. Luke’s “Blessed Are You Who Are Poor”',
      consensus:
        'Every surviving Greek manuscript of Matthew reads “poor in spirit” (ptōchoi tō pneumati) without variation.',
      faultLine:
        'Comparing Matthew 5:3 with Luke 6:20 (“Blessed are you who are poor”) led Patristic and Medieval commentators—collected in Aquinas’s Catena Aurea—to reflect on how inward humility and outward detachment from wealth belong together.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'matt5-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Antioch / Constantinople',
        citation: 'Homilies on the Gospel of St. Matthew, Homily XV (c. 390 CE; NPNF I.10, 1888 PD)',
        quote:
          'What is meant by “the poor in spirit?” The humble and contrite in mind. For by “spirit” He hath here designated the soul, and the faculty of choice. That is, since many are humble not willingly, but compelled by stress of circumstances; letting these pass, He blesses them first, who by choice humble and contract themselves.',
        contextNote:
          'Chrysostom notes that Christ begins the Sermon on the Mount by overturning every earthly standard of honor.',
      },
      {
        id: 'matt5-aquinas',
        author: 'Thomas Aquinas (Catena Aurea)',
        monogram: 'TA',
        dates: '1225–1274 CE',
        era: 'medieval',
        traditionLabel: 'Medieval · Golden Chain',
        citation: 'Catena Aurea on St. Matthew, Ch. 5 (1263; 1841 Oxford PD trans.)',
        quote:
          'Aug. de Cons. Evan., ii, 19: He may be thought to have sought to shun the thickest crowd, and to have ascended the mountain that He might speak to His disciples alone. Pseudo-Chrys.: So the Lord seeing a great congregation of people was stirred to teach them… “Blessed are the poor in spirit: for theirs is the kingdom of heaven.”',
        contextNote:
          'In his Catena Aurea (“Golden Chain”), Aquinas wove Patristic voices verse-by-verse across all four Gospels.',
      },
      {
        id: 'matt5-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on a Harmony of the Evangelists, Matt. 5:3 (1555; CTS trans. Pringle, 1845 PD)',
        quote:
          'He only who is reduced to nothing in himself, and relies on the mercy of God, is poor in spirit. Those who are swollen with confidence in their own virtue, and think themselves rich, have no room for the grace of Christ.',
        contextNote:
          'Calvin links the first Beatitude directly to justification by grace.',
      },
      {
        id: 'matt5-henry',
        author: 'Matthew Henry',
        monogram: 'MH',
        dates: '1662–1714 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan · English Nonconformist',
        citation: 'Exposition of the Old and New Testaments, Matt. 5:3 (1706 PD)',
        quote:
          'Poverty in spirit is the first step to true happiness; to see our own emptiness and nothingness, and to have our wills brought into subjection to the will of God. Theirs is the kingdom of heaven—the kingdom of grace now, and of glory hereafter.',
        contextNote:
          'Henry treats poverty of spirit as the foundation of all Christian character.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-matt5-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Sermon on the Mount',
        title: 'The Beatitudes & Matthew 5–7',
        year: '2024',
        format: 'Video & Podcast Series',
        url: 'https://bibleproject.com/explore/video/sermon-on-the-mount-intro/',
      },
      {
        id: 'le-matt5-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life',
        title: 'The Kingdom of Heaven — Sermons on the Beatitudes',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/',
      },
    ],
  },

  'mark:16:8': {
    verseKey: 'mark:16:8',
    reference: 'Mark 16:8',
    title: 'The Abrupt Ending & Blank Column in Codex Vaticanus',
    lineageBridge: [
      {
        stage: 'Uncial',
        label: 'Codex Vaticanus p. 1303 & Sinaiticus fol. 228r (4th c. CE)',
        detail: 'Both terminate Mark at 16:8 (“for they were afraid”); Vaticanus leaves an entire column blank.',
        eraColor: '#6E3B4B',
        manuscriptId: 'codex-vaticanus',
      },
      {
        stage: 'Patristic',
        label: 'Jerome & Eusebius (4th–5th c. CE)',
        detail: 'Note that almost all Greek copies in their day ended at Mark 16:8, while some held vv. 9–20.',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Medieval',
        label: 'Thomas Aquinas, Catena Aurea (1263)',
        detail: 'Comments on the women fleeing in trembling awe while harmonizing Easter witnesses.',
        eraColor: '#2F4F6F',
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1555)',
        detail: 'Expounds Mark 16 alongside Matthew 28 and Luke 24 as a unified resurrection testimony.',
        eraColor: '#8B4A2B',
      },
    ],
    faultLine: {
      headline: 'Mark 16:8 Abrupt Ending vs. Longer Ending (16:9–20)',
      consensus:
        'All Christian traditions proclaim the bodily resurrection of Jesus announced by the angel at the empty tomb in Mark 16:6–7.',
      faultLine:
        'Codex Vaticanus, Codex Sinaiticus, early Syriac, and Eusebius/Jerome attest Mark ending at 16:8 (“for they were afraid”), whereas Irenaeus (c. 180 CE), Codex Alexandrinus, and Codex Washingtonianus preserve vv. 9–20 (which modern Bibles bracket cleanly).',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'mk16-jerome',
        author: 'Jerome of Stridon',
        monogram: 'JS',
        dates: 'c. 347–420 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Bethlehem',
        citation: 'Epistle CXX (To Hedibia), Q. 3 (c. 407 CE; NPNF II.6 / Vallarsi PD)',
        quote:
          'In nearly all Greek manuscripts this closing section [Mark 16:9–20] is wanting, and especially because it appears to tell different and contrary things to the other Evangelists.',
        contextNote:
          'Jerome candidly observed in 407 CE that most Greek codices he inspected ended at Mark 16:8—the exact phenomenon visible in Vaticanus and Sinaiticus.',
      },
      {
        id: 'mk16-aquinas',
        author: 'Thomas Aquinas (Catena Aurea)',
        monogram: 'TA',
        dates: '1225–1274 CE',
        era: 'medieval',
        traditionLabel: 'Medieval · Golden Chain',
        citation: 'Catena Aurea on St. Mark, Ch. 16 (1263; 1842 Oxford PD trans.)',
        quote:
          'Gloss: Fear and astonishment had taken hold of them, so that they said nothing to anyone as they fled from the sepulchre; yet Bede notes that their silence lasted only until they reached the disciples to whom the angel had sent them.',
        contextNote:
          'Medieval commentators reconciled the women’s stunned silence in v. 8 with their report in the other Gospels.',
      },
      {
        id: 'mk16-henry',
        author: 'Matthew Henry',
        monogram: 'MH',
        dates: '1662–1714 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan · English Nonconformist',
        citation: 'Exposition of the Old and New Testaments, Mark 16:8 (1706 PD)',
        quote:
          'They went out quickly, and fled from the sepulchre; for they trembled, and were amazed. Good news may sometimes be so surprising as to strike a terror at first, before we have time to recollect ourselves.',
        contextNote:
          'Henry observes how awe and trembling naturally accompany an encounter with the risen Lord.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-mk16-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Gospel of Mark',
        title: 'Gospel of Mark Overview — The Astonished Ending',
        year: '2016–2024',
        format: 'Video Overview',
        url: 'https://bibleproject.com/explore/video/mark/',
      },
      {
        id: 'le-mk16-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: Mark 16',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/mark/16',
      },
    ],
  },

  'luke:23:34': {
    verseKey: 'luke:23:34',
    reference: 'Luke 23:34',
    title: '“Father, Forgive Them”: Sinaiticus vs. 𝔓75 & Vaticanus',
    lineageBridge: [
      {
        stage: 'Uncial',
        label: 'Codex Sinaiticus fol. 245v (c. 350 CE)',
        detail: 'Includes Jesus’ prayer ΠΡ ΑΦΕΣ ΑΥΤΟΙΣ (“Father, forgive them”), omitted in 𝔓75 & Vaticanus.',
        eraColor: '#6E3B4B',
        manuscriptId: 'codex-sinaiticus',
      },
      {
        stage: 'Patristic',
        label: 'Irenaeus (c. 180 CE) & Origen',
        detail: 'Quote Jesus praying “Father, forgive them” two centuries before Sinaiticus.',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1555)',
        detail: 'Sees Christ fulfilling Isaiah 53:12 (“made intercession for the transgressors”) on the cross.',
        eraColor: '#8B4A2B',
      },
      {
        stage: 'Puritan',
        label: 'John Gill (1746)',
        detail: 'Traces Christ’s prayer in light of Acts 3:17 (“I know that you acted in ignorance”).',
        eraColor: '#9E6C14',
      },
    ],
    faultLine: {
      headline: 'Why 𝔓75 & Vaticanus Omit What Irenaeus & Sinaiticus Preserve',
      consensus:
        'Jesus’ intercession for those who crucified Him stands as one of the earliest and most beloved ethical memories of the Christian church, echoed by Stephen in Acts 7:60.',
      faultLine:
        'Absent from Papyrus 𝔓75 (c. 200 CE), Vaticanus, and Codex Bezae*, yet present in original Sinaiticus, Old Latin, Syriac, and quoted by Hegesippus and Irenaeus (c. 180 CE). Critical editions double-bracket the sentence while retaining it.',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'lk23-iren',
        author: 'Irenaeus of Lyons',
        monogram: 'IL',
        dates: 'c. 130–202 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Asia Minor / Gaul',
        citation: 'Against Heresies, Book III, Ch. 18.5 (c. 180 CE; ANF I, 1885 PD)',
        quote:
          'When He was suffering, He prayed for His murderers, saying, “Father, forgive them, for they know not what they do.” Thus He showed that both the command to love our enemies and His own example come from one and the same Father.',
        contextNote:
          'Irenaeus proves Luke 23:34a was already known in the second century—older than our surviving papyrus 𝔓75.',
      },
      {
        id: 'lk23-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Harmony of the Evangelists, Luke 23:34 (1555; CTS trans. Pringle, 1845 PD)',
        quote:
          'Thus was fulfilled the prophecy of Isaiah, that he made intercession for the transgressors (Isa. 53:12). Although he suffered the most cruel tortures from wicked men, he forgot his own pain and prayed for their pardon.',
        contextNote:
          'Calvin bridges Luke 23:34 directly back to Isaiah 53:12.',
      },
      {
        id: 'lk23-gill',
        author: 'John Gill',
        monogram: 'JG',
        dates: '1697–1771 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Baptist · London',
        citation: 'Exposition of the Entire Bible on Luke 23:34 (1746 PD)',
        quote:
          'When he was crucified between the two thieves, and as he hung upon the cross, and while insulted and abused by all sorts of men, and put to the greatest pain and torture, he addressed himself to God his Father… partly to express his faith of relation to him, and partly to set an example of forgiving enemies.',
        contextNote:
          'Gill notes how Jesus’ prayer was answered at Pentecost when thousands repented in Jerusalem.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-lk23-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Luke–Acts Series',
        title: 'Luke 19–24 Overview — The Crucified King',
        year: '2016–2024',
        format: 'Video Overview',
        url: 'https://bibleproject.com/explore/video/gospel-luke-2/',
      },
      {
        id: 'le-lk23-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: Luke 23 — Father, Forgive Them',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/luke/23',
      },
    ],
  },

  'john:1:1': {
    verseKey: 'john:1:1',
    reference: 'John 1:1',
    title: 'In the Beginning Was the Word (Ἐν ἀρχῇ ἦν ὁ λόγος)',
    lineageBridge: [
      {
        stage: 'Papyrus',
        label: '𝔓66 (c. 200 CE) & 𝔓75 (c. 200 CE)',
        detail: 'Unbroken scriptio continua ΕΝΑΡΧΗΗΝΟΛΟΓΟΣ with sacred nomen sacrum ΘΣ.',
        eraColor: '#9C7327',
        manuscriptId: 'p66',
      },
      {
        stage: 'Patristic',
        label: 'Augustine (c. 414 CE) & Chrysostom (c. 391 CE)',
        detail: 'Expound the eternal generation of the Logos who was both with God and was God.',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Medieval',
        label: 'Thomas Aquinas (1265–1274)',
        detail: 'Distinguishes “Word” as the Father’s eternal intellectual conception.',
        eraColor: '#2F4F6F',
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1553)',
        detail: 'Translates Logos as “Speech” / “Wisdom” to highlight eternal communication.',
        eraColor: '#8B4A2B',
      },
      {
        stage: 'Puritan',
        label: 'Matthew Henry (1706)',
        detail: 'Cites Augustine’s remark that even philosophers deemed John 1:1–5 worthy of letters of gold.',
        eraColor: '#9E6C14',
      },
    ],
    faultLine: {
      headline: 'Unbroken Manuscript Stability & Trinitarian Precision',
      consensus:
        '𝔓66, 𝔓75, Vaticanus, Sinaiticus, and Bezae agree down to every letter: “In the beginning was the Word, and the Word was with God, and the Word was God.”',
      faultLine:
        'While the Greek text is uncontested, 4th-century debates centered on grammar: the absence of the definite article before theos (“and the Word was God”) distinguishes the Person of the Word from the Father without reducing the Word to a creature.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'jn1-aug',
        author: 'Augustine of Hippo',
        monogram: 'AH',
        dates: '354–430 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · North Africa',
        citation: 'Tractates on the Gospel of John, Tractate I (c. 414 CE; NPNF I.7, 1888 PD)',
        quote:
          'I am in great difficulty how, as the Lord shall grant, I may be able to express, or in my small measure to explain, what has been read from the Gospel, “In the beginning was the Word, and the Word was with God, and the Word was God;” for this the natural man does not perceive.',
        contextNote:
          'Augustine urges his congregation in Hippo to rise above material images of spoken human words to contemplate the eternal Logos.',
      },
      {
        id: 'jn1-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Antioch',
        citation: 'Homilies on the Gospel of St. John, Homily III (c. 391 CE; NPNF I.14, 1889 PD)',
        quote:
          'Moses begins from below, saying, “In the beginning God created the heaven and the earth”; John begins from above, saying, “In the beginning was the Word.” The former relates things made, the latter declares the Maker who was before all creation.',
        contextNote:
          'Chrysostom sets Genesis 1:1 and John 1:1 side-by-side to highlight John’s heavenly starting point.',
      },
      {
        id: 'jn1-aquinas',
        author: 'Thomas Aquinas',
        monogram: 'TA',
        dates: '1225–1274 CE',
        era: 'medieval',
        traditionLabel: 'Medieval · Scholastic',
        citation: 'Summa Theologiae, Part I, Q. 34, Art. 1 (1265–1274; Dominican trans., 1912 PD)',
        quote:
          'The concept itself of the heart has of its own nature to proceed from something other than itself—namely, from the knowledge of the one conceiving. Hence “Word,” according as we use the term strictly of God, signifies something proceeding from another.',
        contextNote:
          'Aquinas uses the inner word of the mind as an analogy for how the Son proceeds eternally from the Father.',
      },
      {
        id: 'jn1-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on the Gospel of John, John 1:1 (1553; CTS trans. William Pringle, 1847 PD)',
        quote:
          'In the beginning was the Speech, and the Speech was with God, and the Speech was God. Before any thing was created, the Word already existed; so that, when time began, He was already eternal with the Father.',
        contextNote:
          'Calvin famously preferred “Speech” (Sermo) over “Word” (Verbum) to capture the dynamic wisdom of God.',
      },
      {
        id: 'jn1-henry',
        author: 'Matthew Henry',
        monogram: 'MH',
        dates: '1662–1714 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan · English Nonconformist',
        citation: 'Exposition of the Old and New Testaments, John 1:1 (1706 PD)',
        quote:
          'Austin says (de Civitate Dei, lib. 10, cap. 29) that his friend Simplicius told him he had heard a Platonic philosopher say that these first verses of St. John’s gospel were worthy to be written in letters of gold.',
        contextNote:
          'Henry recalls Augustine’s famous anecdote about how even pagan Platonists marveled at John’s prologue.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-jn1-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Word Study',
        title: 'Gospel of John 1–12 & The Word (Logos)',
        year: '2016–2024',
        format: 'Video Overview',
        url: 'https://bibleproject.com/explore/video/gospel-john-1/',
      },
      {
        id: 'le-jn1-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: John 1 — In the Beginning Was the Word',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/john/1',
      },
    ],
  },

  'john:3:16': {
    verseKey: 'john:3:16',
    reference: 'John 3:16',
    title: 'For God So Loved the World (Μονογενής — One & Only Son)',
    lineageBridge: [
      {
        stage: 'Papyrus',
        label: '𝔓66 & 𝔓75 (c. 200 CE)',
        detail: 'Agree verbatim with Vaticanus & Sinaiticus on every Greek word of John 3:16.',
        eraColor: '#9C7327',
        manuscriptId: 'codex-vaticanus',
      },
      {
        stage: 'Patristic',
        label: 'Athanasius & Augustine (4th–5th c. CE)',
        detail: 'Expound the Father’s self-giving love in sending His unique Son to conquer death.',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Reformation',
        label: 'Martin Luther & John Calvin (16th c.)',
        detail: 'Luther calls John 3:16 “the Gospel in miniature”; Calvin highlights “whosoever believeth.”',
        eraColor: '#8B4A2B',
      },
      {
        stage: 'Puritan',
        label: 'Matthew Henry (1706)',
        detail: 'Marries the greatness of God’s love (“so loved”) with the simplicity of faith.',
        eraColor: '#9E6C14',
      },
    ],
    faultLine: {
      headline: 'Zero Contested Words Across Two Millennia',
      consensus:
        'From 𝔓66 and 𝔓75 (c. 200 CE) through Vaticanus, Sinaiticus, and every major church tradition, John 3:16 stands completely uncontested in its Greek text.',
      faultLine:
        'Only translational nuance on Greek monogenēs differs slightly: older English translations (KJV, 1611) rendered it “only begotten” (following Jerome’s unigenitus), while modern translations (ESV, NIV, CSB) render it “only” or “one and only” (unique).',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'jn3-athan',
        author: 'Athanasius of Alexandria',
        monogram: 'AA',
        dates: 'c. 296–373 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Egypt',
        citation: 'On the Incarnation of the Word, §9 (c. 318 CE; NPNF II.4, 1892 PD)',
        quote:
          'It was impossible for the Word to suffer death, being immortal, and Son of the Father; to this end He takes to Himself a body capable of death, that it, by partaking of the Word Who is above all, might be worthy to die in the stead of all.',
        contextNote:
          'Athanasius unfolds the logic of John 3:16: why the Father sent the immortal Son in mortal flesh.',
      },
      {
        id: 'jn3-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on the Gospel of John, John 3:16 (1553; CTS trans. William Pringle, 1847 PD)',
        quote:
          'Christ has here employed the general term “whosoever,” both to invite all indiscriminately to partake of life, and to cut off every excuse from unbelievers. Such is also the import of the term “World,” which he formerly used; for though nothing will be found in the world that is worthy of the favor of God, yet he shows himself to be reconciled to the whole world.',
        contextNote:
          'Calvin stresses the universal invitation of “whosoever believes” in Christ’s words to Nicodemus.',
      },
      {
        id: 'jn3-henry',
        author: 'Matthew Henry',
        monogram: 'MH',
        dates: '1662–1714 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan · English Nonconformist',
        citation: 'Exposition of the Old and New Testaments, John 3:16 (1706 PD)',
        quote:
          'Here is gospel indeed, good news, the best news that ever came from heaven to earth. God so loved the world—so really, so richly. And his love is the fountain from which all our salvation flows.',
        contextNote:
          'Henry highlights the wonder of “so loved”—a measure that cannot be exhausted in words.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-jn3-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: John 3 — For God So Loved the World',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/john/3',
      },
      {
        id: 'le-jn3-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life',
        title: 'Nicodemus & New Birth — Sermons on John 3',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/',
      },
    ],
  },

  'john:7:53': {
    verseKey: 'john:7:53',
    reference: 'John 7:53–8:11',
    title: 'The Woman Caught in Adultery: Absent Before Codex Bezae (c. 400 CE)',
    lineageBridge: [
      {
        stage: 'Uncial',
        label: 'Codex Sinaiticus fol. 252r & Vaticanus p. 1361',
        detail: 'Jump straight from John 7:52 to John 8:12 with zero 7:53–8:11.',
        eraColor: '#6E3B4B',
        manuscriptId: 'codex-sinaiticus',
      },
      {
        stage: 'Uncial',
        label: 'Codex Bezae (c. 400 CE)',
        detail: 'First surviving Greek manuscript to preserve the Pericope Adulterae.',
        eraColor: '#6E3B4B',
        manuscriptId: 'codex-bezae',
      },
      {
        stage: 'Patristic',
        label: 'Augustine (c. 414 CE)',
        detail: 'Preaches on 7:53–8:11 and explains why timid copyists feared its misuse.',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1553)',
        detail: 'Notes the passage is missing from some Greek copies yet retains its edifying witness.',
        eraColor: '#8B4A2B',
      },
    ],
    faultLine: {
      headline: 'Absent in 𝔓66, 𝔓75, Sinaiticus, Vaticanus — First Appears in Codex Bezae',
      consensus:
        'Church historians and commentators widely view the story of Jesus and the adulterous woman as an authentic early oral tradition reflecting Jesus’ real mercy and wisdom.',
      faultLine:
        'Every earliest Greek papyrus and 4th-century uncial (𝔓66, 𝔓75, Sinaiticus, Vaticanus) skips directly from 7:52 to 8:12; later manuscripts place 7:53–8:11 here, at the end of John, or even in Luke 21.',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'jn7-aug',
        author: 'Augustine of Hippo',
        monogram: 'AH',
        dates: '354–430 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · North Africa',
        citation: 'Tractates on the Gospel of John, Tractate XXXIII (c. 414 CE; NPNF I.7, 1888 PD)',
        quote:
          'And the scribes and Pharisees brought to Him a woman just taken in adultery… Why accuse Him? Had they detected Himself in any misdeed?… They sought to trap Him between the severity of Moses’ law and His own renowned gentleness.',
        contextNote:
          'Elsewhere (De Adulterinis Conjugiis II.7) Augustine explicitly noted that some manuscripts lacked this story because certain readers feared it might encourage laxity.',
      },
      {
        id: 'jn7-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on the Gospel of John, John 8:1–11 (1553; CTS trans. Pringle, 1847 PD)',
        quote:
          'This narrative is wanting in some Greek copies… yet as it has always been received by the Latin churches, and is found in many old Greek manuscripts, and contains nothing unworthy of an Apostolic Spirit, there is no reason why we should refuse to apply it to our advantage.',
        contextNote:
          'Calvin demonstrates balanced textual candor: acknowledging the manuscript variation while welcoming the story’s pastoral truth.',
      },
      {
        id: 'jn7-henry',
        author: 'Matthew Henry',
        monogram: 'MH',
        dates: '1662–1714 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan · English Nonconformist',
        citation: 'Exposition of the Old and New Testaments, John 8:1–11 (1706 PD)',
        quote:
          'He that is without sin among you, let him first cast a stone at her. Those who are most forward to condemn others are often least acquainted with their own hearts. Christ neither excuses the sin nor usurps the magistrate’s sword.',
        contextNote:
          'Henry highlights how Jesus’ reply disarms self-righteousness while calling the woman to leave sin behind.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-jn7-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: John 8 — Neither Do I Condemn You',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/john/8',
      },
      {
        id: 'le-jn7-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Gospel of John',
        title: 'John 1–12 Literary Structure',
        year: '2016–2024',
        format: 'Video Overview',
        url: 'https://bibleproject.com/explore/video/gospel-john-1/',
      },
    ],
  },

  'john:8:12': {
    verseKey: 'john:8:12',
    reference: 'John 8:12',
    title: 'I Am the Light of the World (Follows Straight After 7:52 in Sinaiticus)',
    lineageBridge: [
      {
        stage: 'Uncial',
        label: 'Codex Sinaiticus fol. 252r & Vaticanus p. 1361',
        detail: 'John 8:12 (“I am the light of the world”) follows immediately on the line after 7:52.',
        eraColor: '#6E3B4B',
        manuscriptId: 'codex-sinaiticus',
      },
      {
        stage: 'Patristic',
        label: 'Augustine (c. 414 CE)',
        detail: 'Distinguishes the Uncreated Light from the physical sun at the Feast of Tabernacles.',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1553)',
        detail: 'Notes the seamless link between Jesus’ Feast of Tabernacles teaching and “light of life.”',
        eraColor: '#8B4A2B',
      },
      {
        stage: 'Puritan',
        label: 'Matthew Henry (1706)',
        detail: 'Points to Christ’s claim as the true Pillar of Fire guiding Israel out of darkness.',
        eraColor: '#9E6C14',
      },
    ],
    faultLine: {
      headline: 'How 8:12 Connects Directly to 7:52 in Our Oldest Manuscripts',
      consensus:
        'Jesus’ “I am the light of the world” declaration is preserved in every known witness of John’s Gospel (𝔓66, 𝔓75, Sinaiticus, Vaticanus, Alexandrinus).',
      faultLine:
        'In 4th-century manuscripts lacking 7:53–8:11, verse 8:12 (“Again Jesus spoke to them…”) flows straight out of the Feast of Tabernacles water-and-light ceremony in chapter 7.',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'jn812-aug',
        author: 'Augustine of Hippo',
        monogram: 'AH',
        dates: '354–430 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · North Africa',
        citation: 'Tractates on the Gospel of John, Tractate XXXIV (c. 414 CE; NPNF I.7, 1888 PD)',
        quote:
          'I think that what the Lord says, “I am the light of the world,” is clear to those that have eyes, by which they are made partakers of this light: but they who have not eyes except in the flesh alone, wonder at what is said by the Lord Jesus Christ.',
        contextNote:
          'Augustine invites readers to distinguish spiritual illumination from earthly sunlight.',
      },
      {
        id: 'jn812-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on the Gospel of John, John 8:12 (1553; CTS trans. Pringle, 1847 PD)',
        quote:
          'Those who walk in darkness wander uncertainly until death; but he who follows Christ is not merely shown the road from afar, but receives the living light of eternal life within himself.',
        contextNote:
          'Calvin emphasizes “light of life” as both guidance and inward renewal.',
      },
      {
        id: 'jn812-henry',
        author: 'Matthew Henry',
        monogram: 'MH',
        dates: '1662–1714 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan · English Nonconformist',
        citation: 'Exposition of the Old and New Testaments, John 8:12 (1706 PD)',
        quote:
          'Christ is the Sun of righteousness; one sun enlightens the whole world, so does one Christ, and there needs no more. If we follow him, we shall not walk in darkness, neither the darkness of ignorance nor the darkness of sin.',
        contextNote:
          'Henry contrasts Christ’s singular illumination with every human lamp.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-jn812-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: John 8 — The Light of the World',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/john/8',
      },
      {
        id: 'le-jn812-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life',
        title: 'Light of the World — Sermons on John',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/',
      },
    ],
  },

  'romans:5:1': {
    verseKey: 'romans:5:1',
    reference: 'Romans 5:1',
    title: 'One Greek Vowel: “We Have Peace” (ἔχομεν) vs. “Let Us Have Peace” (ἔχωμεν)',
    lineageBridge: [
      {
        stage: 'Uncial',
        label: 'Codex Vaticanus p. 1449 & Sinaiticus fol. 262v (4th c.)',
        detail: 'Both uncials spell ΕΧΩΜΕΝ (omega, “let us have peace”), differing by one vowel sound from ἔχομεν.',
        eraColor: '#6E3B4B',
        manuscriptId: 'codex-vaticanus',
      },
      {
        stage: 'Patristic',
        label: 'John Chrysostom (c. 391 CE)',
        detail: 'Preaches on the settled peace secured by justification, while the textual apparatus notes ἔχωμεν.',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Reformation',
        label: 'Martin Luther (1522) & John Calvin (1540)',
        detail: 'Anchor Christian assurance on faith’s settled peace with God (“we have peace”).',
        eraColor: '#8B4A2B',
      },
      {
        stage: 'Revival',
        label: 'John Wesley (1754)',
        detail: 'Contrasts inward conscience peace with ongoing spiritual warfare.',
        eraColor: '#9E6C14',
      },
    ],
    faultLine: {
      headline: 'Omicron (ἔχομεν “We Have”) vs. Omega (ἔχωμεν “Let Us Have”)',
      consensus:
        'Whether read as an indicative fact or an exhortation to enjoy that fact, peace with God rests solely on justification by faith through Jesus Christ.',
      faultLine:
        'Vaticanus*, Sinaiticus*, Alexandrinus, and Bezae write omega (ἔχωμεν, “let us have peace”), likely because short-O and long-O sounded identical when read aloud; Paul’s surrounding argument (vv. 1–2, 9–11) strongly favors the settled indicative “we have peace” (ESV, NIV, KJV).',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'rom5-luther',
        author: 'Martin Luther',
        monogram: 'ML',
        dates: '1483–1546 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Wittenberg',
        citation: 'Preface to the Epistle of St. Paul to the Romans (1522; trans. 19th/early 20th c. PD)',
        quote:
          'Faith is a living, unshakeable confidence in God’s grace; it is so certain, that someone would die a thousand times for it. This kind of trust in and knowledge of God’s grace makes a person joyful, confident, and happy with regard to God and all creatures.',
        contextNote:
          'Luther’s Preface to Romans sparked John Wesley’s Aldersgate awakening in 1738.',
      },
      {
        id: 'rom5-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on the Epistle to the Romans, Rom. 5:1 (1540; CTS trans. John Owen, 1849 PD)',
        quote:
          'The Apostle begins to illustrate by the effects, what he has hitherto said of the righteousness of faith… Peace with God means that our consciences are quieted, knowing that God is no longer an angry Judge but a reconciled Father.',
        contextNote:
          'Calvin distinguishes objective reconciliation with God from fleeting emotional calm.',
      },
      {
        id: 'rom5-wesley',
        author: 'John Wesley',
        monogram: 'JW',
        dates: '1703–1791 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Methodist',
        citation: 'Explanatory Notes Upon the New Testament, Rom. 5:1–5 (1754 PD)',
        quote:
          'We glory in this our hope, because the love of God is shed abroad in our hearts—the divine conviction of God’s love to us, and that love to God which is both the earnest and the beginning of heaven.',
        contextNote:
          'Wesley traces peace with God directly into joy and enduring hope under trial.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-rom5-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book of Romans',
        title: 'Romans 5–16 Overview — Peace Through Justification',
        year: '2016–2024',
        format: 'Video Overview',
        url: 'https://bibleproject.com/explore/video/romans-5-16/',
      },
      {
        id: 'le-rom5-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: Romans 5 — Peace With God',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/romans/5',
      },
    ],
  },

  'romans:8:28': {
    verseKey: 'romans:8:28',
    reference: 'Romans 8:28',
    title: 'Does “All Things Work” (Sinaiticus) or “God Work All Things” (𝔓46 & Vaticanus)?',
    lineageBridge: [
      {
        stage: 'Papyrus',
        label: '𝔓46 (c. 200 CE) & Codex Vaticanus p. 1453',
        detail: 'Include sacred contraction Ο ΘΣ (“God”): “God works all things together for good.”',
        eraColor: '#9C7327',
        manuscriptId: 'p46',
      },
      {
        stage: 'Uncial',
        label: 'Codex Sinaiticus fol. 264r (c. 350 CE)',
        detail: 'Omits “God,” yielding the classic “all things work together for good.”',
        eraColor: '#6E3B4B',
        manuscriptId: 'codex-sinaiticus',
      },
      {
        stage: 'Patristic',
        label: 'John Chrysostom (c. 391 CE)',
        detail: 'Shows how even tribulations and groaning become instruments of good for those who love God.',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1540)',
        detail: 'Traces the golden chain from v. 28 to v. 30—adversity cannot separate believers from God’s purpose.',
        eraColor: '#8B4A2B',
      },
    ],
    faultLine: {
      headline: '“All Things Work Together” vs. “God Works All Things Together”',
      consensus:
        'Every Christian tradition agrees that creation’s hardships do not rule those who love God—divine providence bends all things toward eternal good.',
      faultLine:
        'Papyrus 𝔓46 (c. 200 CE), Vaticanus, and Alexandrinus explicitly include ὁ θεός (“God works all things together for good”), whereas Sinaiticus and most later copies omit “God,” making “all things” the grammatical subject.',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'rom8-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Antioch',
        citation: 'Homilies on the Epistle to the Romans, Homily XV (c. 391 CE; NPNF I.11, 1889 PD)',
        quote:
          '“And we know that all things work together for good to them that love God.” Here he seems to me to have mooted this whole topic with a view to those who were in danger… For he instructs them not to choose just what they may think, themselves, to be useful, but what the Spirit may suggest.',
        contextNote:
          'Chrysostom reads v. 28 right alongside the Spirit’s groaning intercession in vv. 26–27.',
      },
      {
        id: 'rom8-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on the Epistle to the Romans, Rom. 8:28 (1540; CTS trans. John Owen, 1849 PD)',
        quote:
          'Though the elect and the reprobate are indiscriminately exposed to the same evils, yet there is a great difference between them; for God trains up the faithful by afflictions and thereby promotes their salvation.',
        contextNote:
          'Calvin refuses to promise an easy life, stressing that God overrules real affliction for salvation.',
      },
      {
        id: 'rom8-henry',
        author: 'Matthew Henry',
        monogram: 'MH',
        dates: '1662–1714 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan · English Nonconformist',
        citation: 'Exposition of the Old and New Testaments, Rom. 8:28 (1706 PD)',
        quote:
          'All the providences of God—both mercies and afflictions—are working together for the spiritual and eternal good of all true lovers of God, like several ingredients compounded by a wise physician.',
        contextNote:
          'Henry’s famous “wise physician” image captures the compound verb synergei (“works together”).',
      },
    ],
    livingEchoes: [
      {
        id: 'le-rom8-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: Romans 8 — All Things for Good',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/romans/8',
      },
      {
        id: 'le-rom8-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life',
        title: 'Romans 8 — More Than Conquerors',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/',
      },
    ],
  },

  '1-timothy:3:16': {
    verseKey: '1-timothy:3:16',
    reference: '1 Timothy 3:16',
    title: 'Watch a Scribe Change “He Who” (ΟΣ) to “God” (ΘΣ) on Sinaiticus fol. 294v',
    lineageBridge: [
      {
        stage: 'Uncial',
        label: 'Codex Sinaiticus fol. 294v* (c. 350 CE)',
        detail: 'Original hand writes ΟΣ (“He who was manifested in the flesh”); a later hand adds bar & crossbar to make ΘΣ.',
        eraColor: '#6E3B4B',
        manuscriptId: 'codex-sinaiticus',
      },
      {
        stage: 'Patristic',
        label: 'John Chrysostom (c. 397 CE)',
        detail: 'Preaches on the early Christian hymn as a six-line confession of the Incarnation.',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1548)',
        detail: 'Defends Christ’s full deity and genuine flesh as the heart of the mystery.',
        eraColor: '#8B4A2B',
      },
      {
        stage: 'Revival',
        label: 'Charles H. Spurgeon (1874)',
        detail: 'Preaches Sermon No. 1153 (“The Matchless Mystery”), calling it “this diamond of Revelation.”',
        eraColor: '#9E6C14',
      },
    ],
    faultLine: {
      headline: '“He Who Was Manifested” (ΟΣ) vs. “God Was Manifested” (ΘΣ)',
      consensus:
        'Whether introduced by the relative pronoun (“He who”) or the sacred title (“God”), the ancient hymn proclaims the pre-existent Christ manifested in human flesh and vindicated by the Spirit.',
      faultLine:
        'Our three oldest Greek uncials (Sinaiticus*, Alexandrinus*, Ephraemi*) originally read ΟΣ (“He who”), whereas later Byzantine copies (and a visible medieval corrector on Sinaiticus fol. 294v) added two strokes to turn ΟΣ into ΘΣ (“God”).',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: '1tim-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Constantinople',
        citation: 'Homilies on First Timothy, Homily XI (c. 397 CE; NPNF I.13, 1889 PD)',
        quote:
          'Great indeed was the mystery: God became Man, and Man became God; a man was seen without sin, was received up, was preached in the world, and with us Angels saw Him. This indeed is a mystery!',
        contextNote:
          'Chrysostom treats 1 Timothy 3:16 as an early six-stanza Christological confession sung by the church.',
      },
      {
        id: '1tim-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on First Timothy, 1 Tim. 3:16 (1548; CTS trans. William Pringle, 1856 PD)',
        quote:
          'He calls it “the mystery of godliness,” not because it is uncertain, but because it surpasses human comprehension… First he asserts that Christ was manifested in the flesh, and next that he was justified in the Spirit—that is, his divine majesty shone forth through his humble flesh.',
        contextNote:
          'Calvin walks line by line through the three antithetical couplets of the hymn (flesh/Spirit, angels/nations, world/glory).',
      },
      {
        id: '1tim-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 1153 (“The Matchless Mystery,” Jan. 1874 PD)',
        quote:
          'It is a text to be treated as the manna was that fell from Heaven, namely, to be tasted, to be eaten, to be digested and to be lived upon from day to day! It is a text for the quietude of your meditation, when you can sit still and turn it over and, like Mary, ponder it in your hearts. Long and loving should be your gaze upon the facets of this diamond of Truth, this diamond of Revelation.',
        contextNote:
          'Spurgeon urges readers not to reduce 1 Timothy 3:16 to dry controversy, but to gaze upon the mystery of the Incarnation.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-1tim-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: 1 Timothy 3 — The Mystery of Godliness',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/1-timothy/3',
      },
      {
        id: 'le-1tim-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · New Testament',
        title: '1 Timothy Book Overview',
        year: '2016–2024',
        format: 'Video Overview',
        url: 'https://bibleproject.com/explore/video/1-timothy/',
      },
    ],
  },

  'hebrews:10:5': {
    verseKey: 'hebrews:10:5',
    reference: 'Hebrews 10:5',
    title: '“A Body Have You Prepared for Me” (LXX/Hebrews) vs. “Ears You Have Dug” (Ps 40:6 MT)',
    lineageBridge: [
      {
        stage: 'Masoretic',
        label: 'Psalm 40:6 Hebrew (Leningrad Codex)',
        detail: 'Reads אזנים כרית לי (“ears you have dug/opened for me”).',
        eraColor: '#2F4F6F',
        manuscriptId: 'leningrad-codex',
      },
      {
        stage: 'LXX',
        label: 'Septuagint Psalm 39:7 & Papyrus 𝔓46 (c. 200 CE)',
        detail: 'Reads σῶμα δὲ κατηρτίσω μοι (“but a body you have prepared for me”), quoted verbatim in Hebrews 10:5.',
        eraColor: '#4D6B53',
        manuscriptId: 'p46',
      },
      {
        stage: 'Patristic',
        label: 'Athanasius (c. 318 CE)',
        detail: 'Expounds the prepared body as the true temple offered for all.',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Reformation',
        label: 'John Calvin (1549)',
        detail: 'Addresses the Septuagint vs. Hebrew difference in Psalm 40 directly and clearly.',
        eraColor: '#8B4A2B',
      },
      {
        stage: 'Revival',
        label: 'John Wesley (1754)',
        detail: 'Notes “into the world” signifies that all nations have a share in Christ’s once-for-all offering.',
        eraColor: '#9E6C14',
      },
    ],
    faultLine: {
      headline: 'How the Author of Hebrews Quoted the Greek Septuagint of Psalm 40',
      consensus:
        'All Christian witnesses affirm that animal sacrifices could never take away sin, and that Christ’s willing, embodied obedience fulfills God’s will once for all.',
      faultLine:
        'In Psalm 40:6, the Masoretic Hebrew says “ears you have dug/opened for me” (signifying attentive obedience), whereas the Greek Septuagint already translated that idiom as “a body you have prepared for me”—and Hebrews 10:5 (in 𝔓46, Sinaiticus, Vaticanus) quotes the Septuagint verbatim.',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'heb10-athan',
        author: 'Athanasius of Alexandria',
        monogram: 'AA',
        dates: 'c. 296–373 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Egypt',
        citation: 'On the Incarnation of the Word, §9 (c. 318 CE; NPNF II.4, 1892 PD)',
        quote:
          'Whence, by offering unto death the body He Himself had taken, as an offering and sacrifice free from any stain, straightway He put away death from all His peers by the offering of an equivalent.',
        contextNote:
          'Athanasius links the “body prepared” in Psalm 40 / Hebrews 10 directly to the Incarnation’s saving logic.',
      },
      {
        id: 'heb10-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on the Epistle to the Hebrews, Heb. 10:5 (1549; CTS trans. John Owen, 1853 PD)',
        quote:
          'The Apostle quotes the Greek version as it was commonly received… In Psalm 40 David literally says, “Mine ears hast thou opened,” meaning, thou hast framed me to obedience; and the Greek translators rendered it “a body hast thou prepared for me,” which the Apostle aptly applies to Christ’s incarnation.',
        contextNote:
          'Calvin models honest textual scholarship: recognizing both the Hebrew wording of Psalm 40:6 and the Apostle’s Septuagint quotation.',
      },
      {
        id: 'heb10-wesley',
        author: 'John Wesley',
        monogram: 'JW',
        dates: '1703–1791 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Methodist',
        citation: 'Explanatory Notes Upon the New Testament, Heb. 10:5 (1754 PD)',
        quote:
          'When he cometh into the world—in the fortieth Psalm the Messiah’s coming into the world is represented. It is said, into the world, not into the tabernacle, chap. ix. 1; because all the world is interested in his sacrifice. A body hast thou prepared for me—that I may offer up myself.',
        contextNote:
          'Wesley notices the contrast between the earthly tabernacle (Heb 9:1) and “into the world” (10:5).',
      },
    ],
    livingEchoes: [
      {
        id: 'le-heb10-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book of Hebrews',
        title: 'Hebrews Overview — The True Sacrifice',
        year: '2016–2024',
        format: 'Video Overview',
        url: 'https://bibleproject.com/explore/video/hebrews/',
      },
      {
        id: 'le-heb10-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: Hebrews 10 — A Body You Have Prepared',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/hebrews/10',
      },
    ],
  },

  'revelation:13:18': {
    verseKey: 'revelation:13:18',
    reference: 'Revelation 13:18',
    title: '666 (𝔓47 & Sinaiticus) vs. 616 (𝔓115 & Irenaeus)',
    lineageBridge: [
      {
        stage: 'Patristic',
        label: 'Irenaeus of Lyons (c. 180 CE)',
        detail: 'Explicitly records both 666 (“in all the most approved and ancient copies”) and the 616 variant.',
        eraColor: '#6E3B4B',
      },
      {
        stage: 'Papyrus',
        label: '𝔓115 (616: ΧΙΣ) & 𝔓47 (666: ΧΞϚ) (c. 275 CE)',
        detail: 'Third-century Egyptian papyri preserve both numerals side by side.',
        eraColor: '#9C7327',
        manuscriptId: 'p115',
      },
      {
        stage: 'Uncial',
        label: 'Codex Sinaiticus fol. 330r (c. 350 CE)',
        detail: 'Spells 666 out in full Greek words (ΕΞΑΚΟΣΙΟΙ ΕΞΗΚΟΝΤΑ ΕΞ).',
        eraColor: '#6E3B4B',
        manuscriptId: 'codex-sinaiticus',
      },
      {
        stage: 'Puritan',
        label: 'Matthew Henry (1706) & John Gill (1748)',
        detail: 'Counsel humility and sober calculation rather than speculative sensationalism.',
        eraColor: '#9E6C14',
      },
    ],
    faultLine: {
      headline: 'Why Two 3rd-Century Papyri Preserve Both 666 (𝔓47) and 616 (𝔓115)',
      consensus:
        'Early interpreters and modern historians alike recognize Revelation 13:18 as symbolic gematria calling believers to spiritual discernment (“Here is wisdom”), not panic.',
      faultLine:
        'Papyrus 𝔓115 (c. 275 CE) and Codex Ephraemi read 616 (ΧΙΣ), whereas 𝔓47, Sinaiticus, and Alexandrinus read 666 (ΧΞϚ). Remarkably, Hebrew gematria for “Neron Caesar” sums to 666, while Latin-spelled “Nero Caesar” (dropping the final n = 50) sums to 616!',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'rev13-iren',
        author: 'Irenaeus of Lyons',
        monogram: 'IL',
        dates: 'c. 130–202 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Asia Minor / Gaul',
        citation: 'Against Heresies, Book V, Ch. 30.1 (c. 180 CE; ANF I, 1885 PD)',
        quote:
          'Such, then, being the state of the case, and this number [666] being found in all the most approved and ancient copies, and those men who saw John face to face bearing their testimony to it… I do not know how it is that some have erred following the ordinary mode of speech, and have vitiated the middle number in the name, deducting the amount of fifty from it, so that instead of six decads they will have it that there is but one [616].',
        contextNote:
          'Writing just ~85 years after Revelation, Irenaeus already engaged the exact 666 vs. 616 manuscript variant seen later in 𝔓47 and 𝔓115!',
      },
      {
        id: 'rev13-henry',
        author: 'Matthew Henry',
        monogram: 'MH',
        dates: '1662–1714 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan · English Nonconformist',
        citation: 'Exposition of the Old and New Testaments, Rev. 13:18 (1706 PD)',
        quote:
          'Here is wisdom—it calls for spiritual discernment to understand the character and marks of tyrannical power, and patience to endure rather than receive its mark. God has left enough obscurity to exercise our humility and enough light to warn his church.',
        contextNote:
          'Henry turns readers away from curiosity toward faithfulness and discernment.',
      },
      {
        id: 'rev13-gill',
        author: 'John Gill',
        monogram: 'JG',
        dates: '1697–1771 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Baptist · London',
        citation: 'Exposition of the Entire Bible on Rev. 13:18 (1748 PD)',
        quote:
          '“Here is wisdom”—it requires much in men, and serves greatly to exercise all intellectual powers to discern it; and Irenaeus long ago observed both the common number 666 and the ancient reading 616, counselling believers not to rush into rash guesses.',
        contextNote:
          'Gill connects 18th-century scholarship directly back to Irenaeus’s testimony.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-rev13-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book of Revelation',
        title: 'Revelation 12–22 Overview — Symbolism & the Beast',
        year: '2016–2024',
        format: 'Video Overview',
        url: 'https://bibleproject.com/explore/video/revelation-12-22/',
      },
      {
        id: 'le-rev13-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God',
        title: 'Scripture Index: Revelation 13',
        year: '1980–2024',
        format: 'Sermon & Article Archive',
        url: 'https://www.desiringgod.org/scripture/revelation/13',
      },
    ],
  },
};

export function getCuratedWitnessesForVerse(
  bookId: string,
  chapter: number,
  verse: number,
): CuratedPassageWitnessSet | null {
  const normBook = bookId.trim().toLowerCase();
  const key = `${normBook}:${chapter}:${verse}`;
  if (CURATED_PASSAGE_WITNESSES[key]) {
    return CURATED_PASSAGE_WITNESSES[key];
  }
  // Map John 8:1–11 cleanly to the Pericope Adulterae ensemble (john:7:53)
  if (normBook === 'john' && chapter === 8 && verse >= 1 && verse <= 11) {
    return CURATED_PASSAGE_WITNESSES['john:7:53'] ?? null;
  }
  return null;
}

export function getCuratedWitnessCountForVerse(
  bookId: string,
  chapter: number,
  verse: number,
): number {
  const entry = getCuratedWitnessesForVerse(bookId, chapter, verse);
  return entry ? entry.witnesses.length : 0;
}

export function getCuratedWitnessVersesForBookChapter(
  bookId: string,
  chapter: number,
): number[] {
  const normBook = bookId.trim().toLowerCase();
  const prefix = `${normBook}:${chapter}:`;
  const verses: number[] = [];
  for (const key of Object.keys(CURATED_PASSAGE_WITNESSES)) {
    if (key.startsWith(prefix)) {
      const v = Number(key.slice(prefix.length));
      if (Number.isFinite(v)) verses.push(v);
    }
  }
  return verses.sort((a, b) => a - b);
}
