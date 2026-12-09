import { CURATED_OT_PREACHER_WITNESSES } from './curatedPreachersOT';
import { CURATED_NT_PREACHER_WITNESSES } from './curatedPreachersNT';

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
  contextNote?: string;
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
      {
        id: 'gen1-edwards',
        author: 'Jonathan Edwards',
        monogram: 'JE',
        dates: '1703–1758 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Northampton',
        citation: 'Dissertation Concerning the End for Which God Created the World (1765; Works Vol. 1, 1834 PD)',
        quote:
          'God created the world to communicate His own infinite fullness of light, holiness, and joy to creatures who might know and delight in Him; thus the emanation of His glory and the creature’s happiness are one and the same end.',
        contextNote:
          'Edwards reflects on why the self-sufficient Creator spoke the universe into being in Genesis 1:1.',
      },
      {
        id: 'gen1-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 1666 (“God the Creator,” 1882 PD)',
        quote:
          'How sublime is the simplicity of Moses! No preamble of apology, no trembling debate over eternal matter—simply “In the beginning God created the heaven and the earth.” And the same God who spoke light out of darkness in Genesis 1 is the God who speaks light into a darkened soul.',
        contextNote:
          'Spurgeon pairs Genesis 1:1–3 directly with Paul’s echo in 2 Corinthians 4:6.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-gen1-keller-sermon',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Genesis 1:1–3',
        title: 'Before the Beginning',
        year: '1989–2023',
        format: 'Sermon Audio',
        url: 'https://gospelinlife.com/sermon/before-the-beginning/',
      },
      {
        id: 'le-gen1-keller-ch',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Genesis 1',
        title: 'Tim Keller Sermons on Genesis 1',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=genesis-1',
      },
      {
        id: 'le-gen1-bp-commentary',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Creation Series',
        title: 'Genesis 1 Visual Commentary',
        year: '2021–2025',
        format: 'Video Commentary',
        url: 'https://bibleproject.com/videos/genesis-1/',
      },
      {
        id: 'le-gen1-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book Overview',
        title: 'Genesis 1–11 Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/genesis-1-11/',
      },
      {
        id: 'le-gen1-bp-heaven',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Biblical Themes',
        title: 'Heaven & Earth Biblical Theme',
        year: '2016–2025',
        format: 'Thematic Video',
        url: 'https://bibleproject.com/videos/heaven-and-earth/',
      },
      {
        id: 'le-gen1-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on Genesis 1',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/genesis/1/messages',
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
        id: 'le-deu32-bp-council',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Spiritual Beings',
        title: 'The Divine Council & Sons of God',
        year: '2018–2025',
        format: 'Thematic Video',
        url: 'https://bibleproject.com/videos/divine-council/',
      },
      {
        id: 'le-deu32-bp-elohim',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Spiritual Beings',
        title: 'Elohim — Spiritual Beings Word Study',
        year: '2018–2025',
        format: 'Word Study Video',
        url: 'https://bibleproject.com/videos/elohim/',
      },
      {
        id: 'le-deu32-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book Overview',
        title: 'Deuteronomy Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/deuteronomy/',
      },
      {
        id: 'le-deu32-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Deuteronomy',
        title: 'Tim Keller Sermons on Deuteronomy',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=deuteronomy',
      },
      {
        id: 'le-deu32-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on Deuteronomy 32',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/deuteronomy/32/messages',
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
        id: 'le-ps22-keller-sermon',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Psalm 22:1–31',
        title: 'The Doctrine of Salvation (Psalm 22)',
        year: '1989–2023',
        format: 'Sermon Audio',
        url: 'https://gospelinlife.com/sermon/the-doctrine-of-salvation/',
      },
      {
        id: 'le-ps22-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Psalm 22',
        title: 'Tim Keller Sermons on Psalm 22',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=psalm-22',
      },
      {
        id: 'le-ps22-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book Overview',
        title: 'Psalms Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/psalms/',
      },
      {
        id: 'le-ps22-bp-messiah',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Biblical Themes',
        title: 'The Messiah Biblical Theme',
        year: '2016–2025',
        format: 'Thematic Video',
        url: 'https://bibleproject.com/videos/messiah/',
      },
      {
        id: 'le-ps22-bp-poetry',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · How to Read the Bible',
        title: 'How to Read Biblical Poetry',
        year: '2018–2025',
        format: 'Literary Guide Video',
        url: 'https://bibleproject.com/videos/art-biblical-poetry/',
      },
      {
        id: 'le-ps22-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Resources & Articles on Psalm 22',
        year: '1980–2025',
        format: 'Study Archive',
        url: 'https://www.desiringgod.org/scripture/psalms/22',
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
        ministryLabel: 'BibleProject · Book Overview',
        title: 'Psalms Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/psalms/',
      },
      {
        id: 'le-ps23-bp-nephesh',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Shema Word Study',
        title: 'Soul (Nephesh) Word Study',
        year: '2017–2025',
        format: 'Word Study Video',
        url: 'https://bibleproject.com/videos/nephesh-soul/',
      },
      {
        id: 'le-ps23-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Psalms',
        title: 'Tim Keller Sermons on the Psalms',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=psalms',
      },
      {
        id: 'le-ps23-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on Psalm 23',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/psalms/23/messages',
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
        ministryLabel: 'BibleProject · Book Overview',
        title: 'Isaiah 1–39 Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/isaiah-1-39/',
      },
      {
        id: 'le-isa7-bp-messiah',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Biblical Themes',
        title: 'The Messiah Biblical Theme',
        year: '2016–2025',
        format: 'Thematic Video',
        url: 'https://bibleproject.com/videos/messiah/',
      },
      {
        id: 'le-isa7-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Isaiah',
        title: 'Tim Keller Sermons on Isaiah',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=isaiah',
      },
      {
        id: 'le-isa7-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on Isaiah',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/isaiah/messages',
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
      {
        id: 'isa53-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2060 (“The Satisfied Savior,” 1889 PD)',
        quote:
          'Think of what can satisfy the infinite soul of the Son of God after Gethsemane and Calvary! Nothing small could pay for such agony. Only a multitude that no man can number, washed white in His blood and shining in His likeness, shall satisfy the travail of His soul.',
        contextNote:
          'Spurgeon dwells on the immeasurable worth of “and shall be satisfied” in Isaiah 53:11.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-isa53-keller-gospel',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Isaiah 53:4–11',
        title: 'The Gospel (Isaiah 53:4–11)',
        year: '1989–2023',
        format: 'Sermon Audio',
        url: 'https://gospelinlife.com/sermon/the-gospel/',
      },
      {
        id: 'le-isa53-keller-pierced',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Isaiah 52:13–53:12',
        title: 'Pierced for Our Transgressions',
        year: '1989–2023',
        format: 'Sermon Audio',
        url: 'https://gospelinlife.com/sermon/pierced-for-our-transgressions/',
      },
      {
        id: 'le-isa53-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Isaiah 53',
        title: 'Tim Keller Sermons on Isaiah 53',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=isaiah-53',
      },
      {
        id: 'le-isa53-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book Overview',
        title: 'Isaiah 40–66 Book Overview & Suffering Servant',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/isaiah-40-66/',
      },
      {
        id: 'le-isa53-bp-atonement',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Biblical Themes',
        title: 'Sacrifice & Atonement Biblical Theme',
        year: '2016–2025',
        format: 'Thematic Video',
        url: 'https://bibleproject.com/videos/sacrifice-and-atonement/',
      },
      {
        id: 'le-isa53-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on Isaiah 53',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/isaiah/53/messages',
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
      {
        id: 'matt5-wesley',
        author: 'John Wesley',
        monogram: 'JW',
        dates: '1703–1791 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Methodist',
        citation: 'Upon Our Lord’s Sermon on the Mount, Discourse I (1748; Works Vol. 5 PD)',
        quote:
          'Who are the poor in spirit? They are not the proud who boast of religious merit, but those who know their own spiritual poverty, their helplessness and guilt, and come as beggars to the King of grace. Theirs—not merely shall be, but already is—the kingdom of heaven.',
        contextNote:
          'Wesley delivered thirteen landmark discourses on the Sermon on the Mount.',
      },
      {
        id: 'matt5-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'The Gospel of the Kingdom: Commentary on Matthew, Matt. 5:3 (1893 PD)',
        quote:
          'How low the King sets the first step of the golden ladder! Not “Blessed are the learned,” or “Blessed are the triumphant,” but “Blessed are the poor in spirit”—so that the most broken beginner in faith may put his foot upon the lowest rung and enter the kingdom today.',
        contextNote:
          'Spurgeon finished his commentary on Matthew—The Gospel of the Kingdom—during his final months in Menton.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-matt5-keller-sermon',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Matthew 5:1–5',
        title: 'Coming to Christ (Part 1) — Beatitudes',
        year: '1989–2023',
        format: 'Sermon Audio',
        url: 'https://gospelinlife.com/sermon/coming-to-christ/',
      },
      {
        id: 'le-matt5-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Matthew 5',
        title: 'Tim Keller Sermons on Matthew 5',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=matthew-5',
      },
      {
        id: 'le-matt5-bp-beatitudes',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Sermon on the Mount',
        title: 'Matthew 5:3–16: The Beatitudes',
        year: '2024–2025',
        format: 'Video Commentary',
        url: 'https://bibleproject.com/videos/matthew-5-3-16-beatitudes/',
      },
      {
        id: 'le-matt5-bp-intro',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Sermon on the Mount',
        title: 'Intro to the Sermon on the Mount',
        year: '2024–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/intro-to-sermon-on-the-mount/',
      },
      {
        id: 'le-matt5-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book Overview',
        title: 'Matthew 1–13 Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/matthew-1-13/',
      },
      {
        id: 'le-matt5-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on Matthew 5',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/matthew/5/messages',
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
        id: 'le-mk16-keller-sermon',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Mark 16:1–8',
        title: 'The Empty Tomb (Mark 16:1–8)',
        year: '1989–2023',
        format: 'Sermon Audio',
        url: 'https://gospelinlife.com/sermon/the-empty-tomb/',
      },
      {
        id: 'le-mk16-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Mark 16',
        title: 'Tim Keller Sermons on Mark 16',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=mark-16',
      },
      {
        id: 'le-mk16-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book Overview',
        title: 'Gospel of Mark Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/mark/',
      },
      {
        id: 'le-mk16-bp-gospel',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Word Study',
        title: 'Euangelion / Gospel Word Study',
        year: '2017–2025',
        format: 'Word Study Video',
        url: 'https://bibleproject.com/videos/euangelion-gospel/',
      },
      {
        id: 'le-mk16-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Resources & Articles on Mark 16',
        year: '1980–2025',
        format: 'Study Archive',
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
        id: 'le-lk23-keller-sermon',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Luke 23:26–43',
        title: 'The King Is Dying (Luke 23:26–43)',
        year: '1989–2023',
        format: 'Sermon Audio',
        url: 'https://gospelinlife.com/sermon/the-king-is-dying/',
      },
      {
        id: 'le-lk23-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Luke 23',
        title: 'Tim Keller Sermons on Luke 23',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=luke-23',
      },
      {
        id: 'le-lk23-bp-crucifixion',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Luke–Acts Series',
        title: 'The Crucifixion of Jesus (Luke 19–23)',
        year: '2017–2025',
        format: 'Series Video',
        url: 'https://bibleproject.com/videos/gospel-luke-4/',
      },
      {
        id: 'le-lk23-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book Overview',
        title: 'Luke 10–24 Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/luke-10-24/',
      },
      {
        id: 'le-lk23-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on Luke 23',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/luke/23/messages',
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
        id: 'le-jn1-keller-sermon',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · John 1:1–14',
        title: 'In the Beginning (John 1:1–14)',
        year: '1989–2023',
        format: 'Sermon Audio',
        url: 'https://gospelinlife.com/sermon/in-the-beginning/',
      },
      {
        id: 'le-jn1-keller-flesh',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · John 1:1–14',
        title: 'The Word Made Flesh (John 1:1–14)',
        year: '1989–2023',
        format: 'Sermon Audio',
        url: 'https://gospelinlife.com/sermon/the-word-made-flesh/',
      },
      {
        id: 'le-jn1-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · John 1',
        title: 'Tim Keller Sermons on John 1',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=john-1',
      },
      {
        id: 'le-jn1-bp-commentary',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Creation Series',
        title: 'John 1 Visual Bible Commentary',
        year: '2021–2025',
        format: 'Video Commentary',
        url: 'https://bibleproject.com/videos/john-1/',
      },
      {
        id: 'le-jn1-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book Overview',
        title: 'John 1–12 Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/john-1-12/',
      },
      {
        id: 'le-jn1-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on John 1',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/john/1/messages',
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
      {
        id: 'jn3-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 1848 (“The World’s Greatest Verse,” 1885 PD)',
        quote:
          'There is a tiny word of two letters in this text—“so”—“God SO loved the world.” It is the shortest word, yet it holds the boundless breadth and depth of Calvary, which eternity itself will never finish measuring.',
        contextNote:
          'Spurgeon focuses on the unfathomable depth packed into the adverb “so” (houtōs).',
      },
    ],
    livingEchoes: [
      {
        id: 'le-jn3-keller-sermon',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · John 3:1–15',
        title: 'The New Birth (John 3:1–15)',
        year: '1989–2023',
        format: 'Sermon Audio',
        url: 'https://gospelinlife.com/sermon/the-new-birth/',
      },
      {
        id: 'le-jn3-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · John 3',
        title: 'Tim Keller Sermons on John 3',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=john-3',
      },
      {
        id: 'le-jn3-bp-agape',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Word Study',
        title: 'Agape / Love Word Study',
        year: '2017–2025',
        format: 'Word Study Video',
        url: 'https://bibleproject.com/videos/agape-love/',
      },
      {
        id: 'le-jn3-bp-life',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Biblical Themes',
        title: 'Eternal Life Biblical Theme',
        year: '2018–2025',
        format: 'Thematic Video',
        url: 'https://bibleproject.com/videos/eternal-life/',
      },
      {
        id: 'le-jn3-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book Overview',
        title: 'John 1–12 Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/john-1-12/',
      },
      {
        id: 'le-jn3-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on John 3',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/john/3/messages',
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
        id: 'le-jn7-keller-sermon',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · John 8:2–11',
        title: 'The Gentleness of Jesus (John 8:2–11)',
        year: '1989–2023',
        format: 'Sermon Audio',
        url: 'https://gospelinlife.com/sermon/the-gentleness-of-jesus/',
      },
      {
        id: 'le-jn7-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · John 7',
        title: 'Tim Keller Sermons on John 7',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=john-7',
      },
      {
        id: 'le-jn7-bp-compassion',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Character of God',
        title: 'Compassion — Character of God',
        year: '2020–2025',
        format: 'Word Study Video',
        url: 'https://bibleproject.com/videos/character-of-god-compassion/',
      },
      {
        id: 'le-jn7-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book Overview',
        title: 'John 1–12 Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/john-1-12/',
      },
      {
        id: 'le-jn7-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on John 7',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/john/7/messages',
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
        id: 'le-jn812-keller-sermon',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · John 8:12–18',
        title: 'I Am the Light (John 8:12–18)',
        year: '1989–2023',
        format: 'Sermon Audio',
        url: 'https://gospelinlife.com/sermon/i-am-the-light/',
      },
      {
        id: 'le-jn812-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · John 8',
        title: 'Tim Keller Sermons on John 8',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=john-8',
      },
      {
        id: 'le-jn812-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book Overview',
        title: 'John 1–12 Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/john-1-12/',
      },
      {
        id: 'le-jn812-bp-humanity',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Spiritual Beings',
        title: 'The New Humanity Biblical Theme',
        year: '2018–2025',
        format: 'Thematic Video',
        url: 'https://bibleproject.com/videos/new-humanity/',
      },
      {
        id: 'le-jn812-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on John 8',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/john/8/messages',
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
        id: 'le-rom5-keller-sermon',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Romans 5:1–10',
        title: 'Cross: The Way to Forgiveness (Romans 5)',
        year: '1989–2023',
        format: 'Sermon Audio',
        url: 'https://gospelinlife.com/sermon/cross-the-way-to-forgiveness/',
      },
      {
        id: 'le-rom5-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Romans 5',
        title: 'Tim Keller Sermons on Romans 5',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=romans-5',
      },
      {
        id: 'le-rom5-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book Overview',
        title: 'Romans 5–16 Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/romans-5-16/',
      },
      {
        id: 'le-rom5-bp-peace',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Word Study',
        title: 'Peace (Shalom) Word Study',
        year: '2017–2025',
        format: 'Word Study Video',
        url: 'https://bibleproject.com/videos/shalom-peace/',
      },
      {
        id: 'le-rom5-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on Romans 5',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/romans/5/messages',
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
      {
        id: 'rom8-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 1396 (“All Things Working Together,” 1878 PD)',
        quote:
          'Notice it does not say all things are good in themselves—sickness is bitter, bereavement cuts deep, persecution stings—but they work *together* for good! Separate a poison from its apothecary’s compound and it kills; compounded by God’s wise hand, all things yield life.',
        contextNote:
          'Spurgeon underscores that evil remains evil, yet God weaves every thread into His good design.',
      },
    ],
    livingEchoes: [
      {
        id: 'le-rom8-keller-sermon',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Romans 8:28',
        title: 'Does God Control Everything? (Romans 8:28)',
        year: '1989–2023',
        format: 'Sermon Audio',
        url: 'https://gospelinlife.com/sermon/does-god-control-everything/',
      },
      {
        id: 'le-rom8-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Romans 8',
        title: 'Tim Keller Sermons on Romans 8',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=romans-8',
      },
      {
        id: 'le-rom8-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book Overview',
        title: 'Romans 5–16 Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/romans-5-16/',
      },
      {
        id: 'le-rom8-bp-spirit',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Biblical Themes',
        title: 'The Holy Spirit Biblical Theme',
        year: '2017–2025',
        format: 'Thematic Video',
        url: 'https://bibleproject.com/videos/holy-spirit/',
      },
      {
        id: 'le-rom8-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on Romans 8',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/romans/8/messages',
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
        id: 'le-1tim-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book Overview',
        title: '1 Timothy Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/1-timothy/',
      },
      {
        id: 'le-1tim-bp-letters',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · How to Read the Bible',
        title: 'How to Read New Testament Letters',
        year: '2018–2025',
        format: 'Literary Guide Video',
        url: 'https://bibleproject.com/videos/new-testament-letters-literary-context/',
      },
      {
        id: 'le-1tim-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · 1 Timothy',
        title: 'Tim Keller Sermons on 1 Timothy',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=1-timothy',
      },
      {
        id: 'le-1tim-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on 1 Timothy 3',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/1-timothy/3/messages',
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
        id: 'le-heb10-keller-sermon',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Hebrews 10:19–25',
        title: 'Hope for the Church (Hebrews 10)',
        year: '1989–2023',
        format: 'Sermon Audio',
        url: 'https://gospelinlife.com/sermon/hope-for-the-church/',
      },
      {
        id: 'le-heb10-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Hebrews 10',
        title: 'Tim Keller Sermons on Hebrews 10',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=hebrews-10',
      },
      {
        id: 'le-heb10-bp',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Book Overview',
        title: 'Hebrews Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/hebrews/',
      },
      {
        id: 'le-heb10-bp-priest',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Royal Priest Theme',
        title: 'Jesus the Royal Priest',
        year: '2021–2025',
        format: 'Thematic Video',
        url: 'https://bibleproject.com/videos/jesus-the-royal-priest/',
      },
      {
        id: 'le-heb10-bp-sacrifice',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Biblical Themes',
        title: 'Sacrifice & Atonement Biblical Theme',
        year: '2016–2025',
        format: 'Thematic Video',
        url: 'https://bibleproject.com/videos/sacrifice-and-atonement/',
      },
      {
        id: 'le-heb10-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on Hebrews 10',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/hebrews/10/messages',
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
        ministryLabel: 'BibleProject · Book Overview',
        title: 'Revelation 12–22 Book Overview',
        year: '2016–2025',
        format: 'Video Overview',
        url: 'https://bibleproject.com/videos/revelation-12-22/',
      },
      {
        id: 'le-rev13-bp-apocalyptic',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · How to Read the Bible',
        title: 'How to Read Apocalyptic Literature',
        year: '2018–2025',
        format: 'Literary Guide Video',
        url: 'https://bibleproject.com/videos/apocalyptic-literature/',
      },
      {
        id: 'le-rev13-bp-day',
        speakerOrMinistry: 'BibleProject',
        ministryLabel: 'BibleProject · Biblical Themes',
        title: 'Day of the Lord Biblical Theme',
        year: '2018–2025',
        format: 'Thematic Video',
        url: 'https://bibleproject.com/videos/day-of-the-lord/',
      },
      {
        id: 'le-rev13-keller',
        speakerOrMinistry: 'Tim Keller',
        ministryLabel: 'Gospel in Life · Revelation',
        title: 'Tim Keller Sermons on Revelation',
        year: '1989–2023',
        format: 'Audio Sermon Archive',
        url: 'https://gospelinlife.com/sermons/?ep_filter_speaker=tim-keller&ep_filter_book-of-the-bible=revelation',
      },
      {
        id: 'le-rev13-piper',
        speakerOrMinistry: 'John Piper',
        ministryLabel: 'Desiring God · Scripture Index',
        title: 'Messages on Revelation 13',
        year: '1980–2025',
        format: 'Sermon Archive',
        url: 'https://www.desiringgod.org/scripture/revelation/13/messages',
      },
    ],
  },
  ...CURATED_OT_PREACHER_WITNESSES,
  ...CURATED_NT_PREACHER_WITNESSES,
};

interface VerseRangeWitnessTarget {
  bookId: string;
  chapter: number;
  startVerse: number;
  endVerse: number;
  targetKey: string;
}

const VERSE_RANGE_WITNESS_TARGETS: VerseRangeWitnessTarget[] = [
  { bookId: 'genesis', chapter: 1, startVerse: 1, endVerse: 5, targetKey: 'genesis:1:1' },
  { bookId: 'psalms', chapter: 1, startVerse: 1, endVerse: 6, targetKey: 'psalms:1:1' },
  { bookId: 'psalms', chapter: 23, startVerse: 1, endVerse: 6, targetKey: 'psalms:23:1' },
  { bookId: 'psalms', chapter: 51, startVerse: 10, endVerse: 12, targetKey: 'psalms:51:10' },
  { bookId: 'psalms', chapter: 73, startVerse: 25, endVerse: 26, targetKey: 'psalms:73:25' },
  { bookId: 'psalms', chapter: 139, startVerse: 1, endVerse: 24, targetKey: 'psalms:139:1' },
  { bookId: 'isaiah', chapter: 6, startVerse: 1, endVerse: 5, targetKey: 'isaiah:6:1' },
  { bookId: 'isaiah', chapter: 53, startVerse: 4, endVerse: 6, targetKey: 'isaiah:53:5' },
  { bookId: 'matthew', chapter: 5, startVerse: 3, endVerse: 12, targetKey: 'matthew:5:3' },
  { bookId: 'luke', chapter: 15, startVerse: 1, endVerse: 32, targetKey: 'luke:15:11' },
  { bookId: 'john', chapter: 8, startVerse: 1, endVerse: 11, targetKey: 'john:7:53' },
  { bookId: 'acts', chapter: 2, startVerse: 1, endVerse: 47, targetKey: 'acts:2:1' },
  { bookId: 'romans', chapter: 1, startVerse: 16, endVerse: 17, targetKey: 'romans:1:16' },
  { bookId: 'romans', chapter: 3, startVerse: 23, endVerse: 26, targetKey: 'romans:3:23' },
  { bookId: '1-corinthians', chapter: 13, startVerse: 1, endVerse: 13, targetKey: '1-corinthians:13:1' },
  { bookId: '1-corinthians', chapter: 15, startVerse: 50, endVerse: 58, targetKey: '1-corinthians:15:55' },
  { bookId: '2-corinthians', chapter: 4, startVerse: 16, endVerse: 18, targetKey: '2-corinthians:4:17' },
  { bookId: 'ephesians', chapter: 1, startVerse: 2, endVerse: 7, targetKey: 'ephesians:1:3' },
  { bookId: 'ephesians', chapter: 2, startVerse: 8, endVerse: 10, targetKey: 'ephesians:2:8' },
  { bookId: 'philippians', chapter: 2, startVerse: 5, endVerse: 11, targetKey: 'philippians:2:6' },
  { bookId: 'philippians', chapter: 4, startVerse: 6, endVerse: 7, targetKey: 'philippians:4:6' },
  { bookId: 'colossians', chapter: 1, startVerse: 15, endVerse: 17, targetKey: 'colossians:1:15' },
  { bookId: 'hebrews', chapter: 4, startVerse: 14, endVerse: 16, targetKey: 'hebrews:4:15' },
  { bookId: 'hebrews', chapter: 12, startVerse: 1, endVerse: 3, targetKey: 'hebrews:12:1' },
  { bookId: 'james', chapter: 1, startVerse: 2, endVerse: 5, targetKey: 'james:1:2' },
  { bookId: 'revelation', chapter: 5, startVerse: 5, endVerse: 6, targetKey: 'revelation:5:5' },
  { bookId: 'revelation', chapter: 21, startVerse: 1, endVerse: 5, targetKey: 'revelation:21:1' },
];

const BOOK_PREACHER_FALLBACKS: Record<string, CuratedPassageWitnessSet> = {
  genesis: {
    verseKey: 'genesis:book',
    reference: 'Genesis',
    title: 'Book of Beginnings — Historic Voices on Genesis',
    lineageBridge: [],
    faultLine: {
      headline: 'Creation, Fall & Covenant Promise Across Genesis',
      consensus:
        'Historic interpreters read Genesis as the indispensable prologue to Scripture: God’s good creation, humanity’s fall, and the covenant promise to Abraham that blesses all nations.',
      faultLine:
        'Augustine, Luther, Calvin, and Edwards highlight how every thread in Genesis—from Eden’s promise (3:15) to Moriah’s ram (22:8) and Joseph’s reconciliation (50:20)—points toward redemption.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'gen-fb-luther',
        author: 'Martin Luther',
        monogram: 'ML',
        dates: '1483–1546 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Wittenberg',
        citation: 'Lectures on Genesis (1535–1545; Lenker trans., 1904 PD)',
        quote:
          'There is no book in the entire Bible more full of divine comfort and instruction for faith under trial than Genesis; for here we see the patriarchs living not by sight, but by the bare promise of God.',
        contextNote:
          'Luther spent the final ten years of his life lecturing through the Book of Genesis.',
      },
      {
        id: 'gen-fb-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermons on Genesis (1855–1892 PD)',
        quote:
          'Every doctrine of grace has its roots planted in the soil of Genesis: creation by God’s word, ruin by sin, the promised Seed, justification by faith in Abraham, and providence turning evil into good.',
        contextNote:
          'Spurgeon preached over 120 sermons across the chapters of Genesis.',
      },
    ],
    livingEchoes: [],
  },
  psalms: {
    verseKey: 'psalms:book',
    reference: 'Psalms',
    title: 'The Songbook of Israel & the Church — Historic Voices on the Psalms',
    lineageBridge: [],
    faultLine: {
      headline: 'Every Human Emotion Held Before God in Prayer',
      consensus:
        'From Augustine and Luther to Calvin and Spurgeon, the Psalter has been called “an anatomy of all parts of the soul”—teaching believers how to weep, confess, trust, and rejoice.',
      faultLine:
        'Note Psalm numbering differences: Hebrew and Protestant Bibles follow the Masoretic numbering, whereas the Septuagint and Latin Vulgate combine Psalms 9–10 and 114–115 (shifting most numbers by one).',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'psa-fb-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Preface to the Commentary on the Book of Psalms (1557; CTS 1845 PD)',
        quote:
          'I have been accustomed to call this book, I think not inappropriately, “An Anatomy of all the Parts of the Soul”; for there is not an emotion of which any one can be conscious that is not here represented as in a mirror.',
        contextNote:
          'Calvin’s famous “Anatomy of the Soul” preface remains one of the most celebrated introductions to the Psalms.',
      },
      {
        id: 'psa-fb-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'The Treasury of David, Preface (1870–1885 PD)',
        quote:
          'The Book of Psalms instructs us in the use of wings as well as words; it sets us both praying and singing, until sorrow itself becomes an instrument of praise in the sanctuary of God.',
        contextNote:
          'Spurgeon devoted twenty years to compiling The Treasury of David across all 150 Psalms.',
      },
    ],
    livingEchoes: [],
  },
  isaiah: {
    verseKey: 'isaiah:book',
    reference: 'Isaiah',
    title: 'The Fifth Evangelist — Historic Voices on Isaiah',
    lineageBridge: [],
    faultLine: {
      headline: 'Judgment on Pride & Consolation for the Remnant',
      consensus:
        'Found intact in the Great Isaiah Scroll (1QIsaᵃ, c. 125 BCE), Isaiah moves from holiness and warning (chs. 1–39) to comfort, the Suffering Servant, and New Creation (chs. 40–66).',
      faultLine:
        'Patristic, Reformation, and Revival expositors heard Isaiah’s prophecies of Immanuel (7:14), the Prince of Peace (9:6), and the Servant (53) as the clearest Old Testament portrait of Christ.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'isa-fb-edwards',
        author: 'Jonathan Edwards',
        monogram: 'JE',
        dates: '1703–1758 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Northampton',
        citation: 'Notes on Isaiah & History of Redemption (1739; Works Vol. 1–2 PD)',
        quote:
          'Isaiah above all the prophets lifts the veil from the glory of the Messiah’s kingdom—beholding at once the holiness that shakes the temple and the tender mercy that calls the thirsty without money and without price.',
        contextNote:
          'Edwards mined Isaiah 6, 40, 53, and 55 throughout his sermons on redemption and awakening.',
      },
      {
        id: 'isa-fb-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermons on Isaiah (1855–1892 PD)',
        quote:
          'Isaiah is the gospel prophet! Turn to whatever chapter you will, you are never far from the shadow of the cross or the river of God’s free mercy flowing out to the ends of the earth.',
        contextNote:
          'Spurgeon’s very conversion in January 1850 came through hearing Isaiah 45:22 (“Look unto Me, and be ye saved”).',
      },
    ],
    livingEchoes: [],
  },
  matthew: {
    verseKey: 'matthew:book',
    reference: 'Matthew',
    title: 'The Gospel of the Kingdom — Historic Voices on Matthew',
    lineageBridge: [],
    faultLine: {
      headline: 'The Teaching King Who Fulfills the Law and the Prophets',
      consensus:
        'Structured around five great discourses (chs. 5–7, 10, 13, 18, 24–25), Matthew presents Jesus as the promised Davidic King—Immanuel, “God with us,” from 1:23 to 28:20.',
      faultLine:
        'Patristic and Reformation expositors carefully harmonized Matthew’s Sermon on the Mount (5–7) with Paul’s gospel of grace, showing how Christ’s kingdom ethics flow from His saving cross.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'mat-fb-ryle',
        author: 'J.C. Ryle',
        monogram: 'JR',
        dates: '1816–1900 CE',
        era: 'puritan_revival',
        traditionLabel: 'Anglican Evangelical · Liverpool',
        citation: 'Expository Thoughts on the Gospels: St. Matthew, Preface (1856 PD)',
        quote:
          'Matthew’s Gospel is full of royal majesty and tender mercy: here stands the King who opens His mouth on the mount of Beatitudes, invites the weary in chapter 11, and gives His life a ransom for many.',
        contextNote:
          'Ryle’s Expository Thoughts on the Four Gospels became a classic devotional companion across the English-speaking world.',
      },
      {
        id: 'mat-fb-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'The Gospel of the Kingdom: Popular Exposition of Matthew (1893 PD)',
        quote:
          'From the manger where Wise Men worshiped the newborn King to the mountain in Galilee where He promised “Lo, I am with you alway,” Matthew reveals a Sovereign whose sceptre is grace.',
        contextNote:
          'Spurgeon’s exposition of Matthew was his final literary labor.',
      },
    ],
    livingEchoes: [],
  },
  john: {
    verseKey: 'john:book',
    reference: 'John',
    title: 'The Spiritual Gospel — Historic Voices on John',
    lineageBridge: [],
    faultLine: {
      headline: 'Seven Signs, Seven “I Am” Sayings, and Life in His Name',
      consensus:
        'Clement of Alexandria called John “the spiritual Gospel” because it reveals the inner mystery of the Word made flesh—written “so that you may believe that Jesus is the Christ, the Son of God” (20:31).',
      faultLine:
        'Patristic and Reformation witnesses treasure John’s simple Greek vocabulary (“light,” “life,” “love,” “abide”) that holds unfathomable Trinitarian depth.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'jhn-fb-aug',
        author: 'Augustine of Hippo',
        monogram: 'AH',
        dates: '354–430 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · North Africa',
        citation: 'Tractates on the Gospel of John, Tractate XXXVI (c. 414 CE; NPNF I.7, 1888 PD)',
        quote:
          'Among the four Evangelists, John soars like an eagle above the clouds of human weakness, gazing with steady eye upon the light of immutable truth in the Word who was with God.',
        contextNote:
          'Augustine preached 124 tractates walking verse-by-verse through the Gospel of John.',
      },
      {
        id: 'jhn-fb-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermons on John (1855–1892 PD)',
        quote:
          'John’s Gospel is shallow enough for a lamb to wade in, yet deep enough for an elephant to swim! Every chapter leads us straight into the heart of the Savior.',
        contextNote:
          'Spurgeon drew more texts from John and Psalms than from any other books of the Bible.',
      },
    ],
    livingEchoes: [],
  },
  romans: {
    verseKey: 'romans:book',
    reference: 'Romans',
    title: 'The Cathedral of Christian Doctrine — Historic Voices on Romans',
    lineageBridge: [],
    faultLine: {
      headline: 'From Universal Ruin (chs. 1–3) to Justification, Life in the Spirit & Mercy (chs. 4–16)',
      consensus:
        'Augustine, Chrysostom, Luther, Calvin, and Wesley all found in Romans the clearest map of God’s saving righteousness—turning the broken into worshippers and strangers into one family.',
      faultLine:
        'Historic debates over Romans 9–11 and 7:14–25 reflect deep reverence for Paul’s argument, yet every tradition unites around 1:16, 3:24, 5:1, and 8:1–39.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'rom-fb-luther',
        author: 'Martin Luther',
        monogram: 'ML',
        dates: '1483–1546 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Wittenberg',
        citation: 'Preface to the Epistle of St. Paul to the Romans (1522; PD trans.)',
        quote:
          'This Epistle is really the chief part of the New Testament and the very purest Gospel, well worth a Christian’s while not only to memorize word for word, but to occupy himself with it daily, as though it were the daily bread of the soul.',
        contextNote:
          'Reading Luther’s Preface to Romans aloud in Aldersgate Street in 1738 transformed John Wesley’s life.',
      },
      {
        id: 'rom-fb-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermons on Romans (1855–1892 PD)',
        quote:
          'Paul writes Romans like a master architect laying foundation stones of granite: sin exposed, grace enthroned, the Spirit indwelling, and every believer safe inside the love from which nothing in heaven or earth can separate us.',
        contextNote:
          'Spurgeon preached extensively across Romans 1, 3, 5, 8, and 10.',
      },
    ],
    livingEchoes: [],
  },
  ephesians: {
    verseKey: 'ephesians:book',
    reference: 'Ephesians',
    title: 'The Alps of the New Testament — Historic Voices on Ephesians',
    lineageBridge: [],
    faultLine: {
      headline: 'Seated with Christ in Heavenly Places (chs. 1–3) & Walking Worthily (chs. 4–6)',
      consensus:
        'Ephesians unfolds the cosmic sweep of God’s eternal purpose: uniting Jews and Gentiles as one new humanity in Christ (chs. 1–3), then showing how that grace reshapes marriage, speech, work, and spiritual warfare (chs. 4–6).',
      faultLine:
        'Preachers note the book’s exact architectural hinge between chapters 1–3 (who you are in Christ—not a single command!) and chapters 4–6 (“therefore walk in a manner worthy”).',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'eph-fb-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Antioch',
        citation: 'Homilies on the Epistle to the Ephesians, Argument (c. 395 CE; NPNF I.13, 1889 PD)',
        quote:
          'Paul writes to the Ephesians overflowing with the highest mysteries of the grace of Christ—how things in heaven and things on earth are gathered together in one under Christ the Head.',
        contextNote:
          'Chrysostom admired the lofty, rapturous style of Ephesians above almost every other letter.',
      },
      {
        id: 'eph-fb-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Sermons on the Epistle to the Ephesians (1558; Golding trans., 1577 PD)',
        quote:
          'Paul first lifts us above the clouds to see the eternal counsel of God’s love in Christ, so that when he afterward commands humility, forgiveness, and armor against evil, our obedience may spring from gratitude, never from slavish fear.',
        contextNote:
          'Calvin’s 48 Geneva sermons on Ephesians remain a pillar of Reformed exposition.',
      },
      {
        id: 'eph-fb-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermons on Ephesians (1855–1892 PD)',
        quote:
          'Ephesians begins in eternity past (“chosen in Him before the foundation of the world”), climbs to the heavenlies (“seated us with Him”), and equips the soldier in chapter 6 to stand fast in the evil day.',
        contextNote:
          'Spurgeon preached over 60 sermons across all six chapters of Ephesians.',
      },
    ],
    livingEchoes: [],
  },
  hebrews: {
    verseKey: 'hebrews:book',
    reference: 'Hebrews',
    title: 'Christ Our Great High Priest — Historic Voices on Hebrews',
    lineageBridge: [],
    faultLine: {
      headline: 'Shadow and Substance: Tabernacle Fulfilled in the Risen Son',
      consensus:
        'Hebrews holds together breathtaking Christology (the Son brighter than angels, Moses, and Aaron) with urgent pastoral encouragement for weary saints.',
      faultLine:
        'While the early church debated its human author (Paul, Barnabas, Apollos, or Luke), all received Hebrews as a towering “word of exhortation” (13:22) centering on Christ’s once-for-all sacrifice.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'heb-fb-edwards',
        author: 'Jonathan Edwards',
        monogram: 'JE',
        dates: '1703–1758 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Northampton',
        citation: 'Types of the Messiah & Notes on Hebrews (Works Vol. 2, 1834 PD)',
        quote:
          'Every sacrifice, priest, and veil of the Old Testament was a finger pointing toward Jesus Christ, who entered not a tabernacle made with hands, but heaven itself, now to appear in the presence of God for us.',
        contextNote:
          'Edwards’s Types of the Messiah draws heavily on Hebrews 7–10.',
      },
      {
        id: 'heb-fb-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermons on Hebrews (1855–1892 PD)',
        quote:
          'One word sums up the entire Epistle to the Hebrews: BETTER! A better revelation, a better High Priest, a better covenant, a better sacrifice, and a better country—all ours in Jesus Christ.',
        contextNote:
          'Spurgeon highlighted “better” (kreittōn, occurring 13 times) as the key to Hebrews.',
      },
    ],
    livingEchoes: [],
  },
  revelation: {
    verseKey: 'revelation:book',
    reference: 'Revelation',
    title: 'The Apocalypse of Jesus Christ — Historic Voices on Revelation',
    lineageBridge: [],
    faultLine: {
      headline: 'Apocalyptic Symbolism Revealing the Lamb Upon the Throne',
      consensus:
        'Written to seven persecuted churches in Roman Asia, Revelation unveils heavenly worship behind earthly empire—reassuring believers that history belongs to the slain and risen Lamb.',
      faultLine:
        'Christian traditions read Revelation’s symbols through preterist, historicist, futurist, or idealist lenses, yet all confess its clear climax: “The kingdom of the world has become the kingdom of our Lord and of His Christ.”',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'rev-fb-edwards',
        author: 'Jonathan Edwards',
        monogram: 'JE',
        dates: '1703–1758 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Northampton',
        citation: 'Notes on the Apocalypse & The Excellency of Christ (Works Vol. 1–2, 1834 PD)',
        quote:
          'Through all the seals, trumpets, and vials of history, one sight steadies the church: the Lamb standing in the midst of the throne, turning even the wrath of empires to the advance of His kingdom.',
        contextNote:
          'Edwards kept a lifelong notebook specifically on the Book of Revelation.',
      },
      {
        id: 'rev-fb-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermons on Revelation (1855–1892 PD)',
        quote:
          'Read Revelation not as a puzzle book for idle curiosity, but as a book of blessing for faithful witnesses! Every chapter echoes with Hallelujahs because the Lamb has already overcome.',
        contextNote:
          'Spurgeon pointed to Revelation 1:3 (“Blessed is he that readeth…”) as a promise for ordinary Christians.',
      },
    ],
    livingEchoes: [],
  },
};

function findExactOrRangeCuratedKey(
  normBook: string,
  chapter: number,
  verse: number,
): string | null {
  const exactKey = `${normBook}:${chapter}:${verse}`;
  if (CURATED_PASSAGE_WITNESSES[exactKey]) {
    return exactKey;
  }
  for (const r of VERSE_RANGE_WITNESS_TARGETS) {
    if (
      r.bookId === normBook &&
      r.chapter === chapter &&
      verse >= r.startVerse &&
      verse <= r.endVerse &&
      CURATED_PASSAGE_WITNESSES[r.targetKey]
    ) {
      return r.targetKey;
    }
  }
  return null;
}

export function getCuratedWitnessesForVerse(
  bookId: string,
  chapter: number,
  verse: number,
): CuratedPassageWitnessSet | null {
  const normBook = bookId.trim().toLowerCase();
  const matchedKey = findExactOrRangeCuratedKey(normBook, chapter, verse);
  if (matchedKey) {
    return CURATED_PASSAGE_WITNESSES[matchedKey];
  }

  // Chapter-level fallback: if this chapter has a landmark witness ensemble, adapt its header cleanly
  const chapterVerses = getCuratedWitnessVersesForBookChapter(normBook, chapter);
  if (chapterVerses.length > 0) {
    // Pick nearest preceding anchor in the chapter, or first anchor in the chapter
    let anchorVerse = chapterVerses[0];
    for (const v of chapterVerses) {
      if (v <= verse) anchorVerse = v;
      else break;
    }
    const anchor = CURATED_PASSAGE_WITNESSES[`${normBook}:${chapter}:${anchorVerse}`];
    if (anchor) {
      const bookTitle = anchor.reference.replace(/\s+\d+:\d+.*$/, '');
      return {
        ...anchor,
        verseKey: `${normBook}:${chapter}:${verse}`,
        reference: `${bookTitle} ${chapter}:${verse}`,
        title: `${anchor.title} (${anchor.reference} — Chapter Context)`,
      };
    }
  }

  // Book-level preacher fallback for major books
  const bookFallback = BOOK_PREACHER_FALLBACKS[normBook];
  if (bookFallback) {
    return {
      ...bookFallback,
      verseKey: `${normBook}:${chapter}:${verse}`,
      reference: `${bookFallback.reference} ${chapter}:${verse}`,
    };
  }

  return null;
}

export function getCuratedWitnessCountForVerse(
  bookId: string,
  chapter: number,
  verse: number,
): number {
  const normBook = bookId.trim().toLowerCase();
  const matchedKey = findExactOrRangeCuratedKey(normBook, chapter, verse);
  if (!matchedKey) return 0;
  return CURATED_PASSAGE_WITNESSES[matchedKey]?.witnesses.length ?? 0;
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
