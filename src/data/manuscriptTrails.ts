export type TrailId = 'dss' | 'gospels' | 'letters';

export interface TrailWitness {
  label: string;
  folio: string;
  tradition: string;
  color: string;
  surface: 'dss' | 'vellum' | 'mt';
  caption: string;
  badgeText: string;
}

export interface ManuscriptTrailStop {
  id: string;
  bookId: string;
  chapter: number;
  verse: number;
  reference: string;
  title: string;
  curiosityPrompt: string;
  docentDecoyHint: string;
  witnessA: TrailWitness;
  witnessB: TrailWitness;
  foundText: string;
  kjvLabel: string;
  kjvQuote: string;
  kjvHighlight: string;
  bsbLabel: string;
  bsbQuote: string;
  bsbHighlight: string;
}

export interface ManuscriptTrail {
  id: TrailId;
  number: number;
  eyebrow: string;
  title: string;
  duration: string;
  accent: string;
  traditionLabel: string;
  intro: string;
  reflection: string;
  nextTrailId: TrailId;
  stops: ManuscriptTrailStop[];
}

export const MANUSCRIPT_TRAILS: ManuscriptTrail[] = [
  {
    id: 'dss',
    number: 1,
    eyebrow: 'Trail 1 · Hebrew & LXX',
    title: 'Dead Sea Scrolls & Modern Bibles',
    duration: '3 stops · ~3 min',
    accent: '#A85A32',
    traditionLabel: 'Qumran · Septuagint · Masoretic Text',
    intro:
      'For centuries, our oldest complete Hebrew Bible was the Leningrad Codex (1008 CE). Then the Dead Sea Scrolls emerged from Judean caves — 1,100 years older — quietly confirming almost every line while illuminating a handful of ancient words.',
    reflection:
      'Across Isaiah, the Psalms, and the Song of Moses, the Judean desert scrolls did not rewrite Scripture — they acted like a gentle lamp, restoring a lost word of light, clarifying a single worn letter stroke, and recovering an ancient poetic line.',
    nextTrailId: 'gospels',
    stops: [
      {
        id: 'isa-53-11',
        bookId: 'isaiah',
        chapter: 53,
        verse: 11,
        reference: 'Isaiah 53:11',
        title: 'The Missing Word of Light',
        curiosityPrompt:
          'Tap the 3-letter Hebrew word present in the 125 BCE scroll that disappeared 1,100 years later.',
        docentDecoyHint:
          'Those consonants match across eleven centuries — look right after "he shall see" (יראה) in the Qumran scroll.',
        witnessA: {
          label: 'Great Isaiah Scroll (1QIsaᵃ)',
          folio: 'Col. XLIV · c. 125 BCE',
          tradition: 'DSS',
          color: '#A85A32',
          surface: 'dss',
          caption: 'Unpointed Hasmonean Hebrew on tanned leather',
          badgeText: '125 BCE',
        },
        witnessB: {
          label: 'Leningrad Codex (MT)',
          folio: 'Fol. 241r · 1008 CE',
          tradition: 'MT',
          color: '#2F4F6F',
          surface: 'mt',
          caption: 'Tiberian Masoretic Hebrew with vowel dots',
          badgeText: '1008 CE',
        },
        foundText:
          'In 1QIsaᵃ (125 BCE), the Servant clearly "shall see light" (יִרְאֶה אוֹר) — supported independently by 1QIsaᵇ and the ancient Greek Septuagint (φῶς). By 1008 CE, the three-letter word אוֹר ("light") had dropped out of the Masoretic copy, leaving "he shall see" without an object.',
        kjvLabel: 'KJV (1611/1769 · follows MT)',
        kjvQuote:
          'He shall see of the travail of his soul, and shall be satisfied: by his knowledge shall my righteous servant justify many; for he shall bear their iniquities.',
        kjvHighlight: 'see of the travail of his soul',
        bsbLabel: 'BSB (CC0 · restores 1QIsaᵃ / LXX)',
        bsbQuote:
          'After the anguish of His soul, He will see the light of life and be satisfied. By His knowledge My righteous Servant will justify many, and He will bear their iniquities.',
        bsbHighlight: 'see the light of life',
      },
      {
        id: 'ps-22-16',
        bookId: 'psalms',
        chapter: 22,
        verse: 16,
        reference: 'Psalm 22:16',
        title: 'One Pen Stroke Between Two Meanings',
        curiosityPrompt:
          'Tap the single final Hebrew stroke where 5/6ḤevPs (c. 50 CE) lengthens into "pierced" instead of "like a lion."',
        docentDecoyHint:
          'Both witnesses share "my hands and my feet" (ידי ורגלי) — look at the final stroke of the word just before them.',
        witnessA: {
          label: 'Naḥal Ḥever Psalms (5/6ḤevPs)',
          folio: 'Frag. 11 · c. 50 CE',
          tradition: 'DSS',
          color: '#A85A32',
          surface: 'dss',
          caption: 'Herodian scroll reading כארו + Septuagint ὤρυξαν',
          badgeText: 'c. 50 CE',
        },
        witnessB: {
          label: 'Leningrad Codex (MT)',
          folio: 'Fol. 369v · 1008 CE',
          tradition: 'MT',
          color: '#2F4F6F',
          surface: 'mt',
          caption: 'Masoretic text reading כָּאֲרִי ("like a lion")',
          badgeText: '1008 CE',
        },
        foundText:
          'In ancient Jewish bookhand, a short yod (י) and a slightly longer waw (ו) differ by a single downward pen stroke. The 1st-century Naḥal Ḥever scroll writes כארו ("they pierced," matching the Septuagint "they dug/pierced"), while Leningrad preserves כארי ("like a lion").',
        kjvLabel: 'KJV (1611/1769 · follows LXX / Vulgate)',
        kjvQuote:
          'For dogs have compassed me: the assembly of the wicked have inclosed me: they pierced my hands and my feet.',
        kjvHighlight: 'they pierced my hands and my feet',
        bsbLabel: 'BSB (CC0 · follows 5/6ḤevPs / LXX)',
        bsbQuote:
          'For dogs surround me; a band of evil men encircles me; they have pierced my hands and feet.',
        bsbHighlight: 'they have pierced my hands and feet',
      },
      {
        id: 'deut-32-8',
        bookId: 'deuteronomy',
        chapter: 32,
        verse: 8,
        reference: 'Deuteronomy 32:8',
        title: 'Sons of God & the Song of Moses',
        curiosityPrompt:
          'Tap the closing Hebrew phrase in the Qumran fragment that reads "sons of God" rather than "sons of Israel."',
        docentDecoyHint:
          'Look at the final two words of verse 8 — "according to the number of the..."',
        witnessA: {
          label: 'Qumran Deuteronomy (4QDeut^q / 4QDeutʲ)',
          folio: 'Cave 4 · 1st c. BCE–CE',
          tradition: 'DSS & LXX',
          color: '#4D6B53',
          surface: 'dss',
          caption: 'Reads בני אלהים ("sons of God"), matching LXX',
          badgeText: 'Qumran & LXX',
        },
        witnessB: {
          label: 'Leningrad Codex (MT)',
          folio: 'Fol. 118v · 1008 CE',
          tradition: 'MT',
          color: '#2F4F6F',
          surface: 'mt',
          caption: 'Reads בְּנֵי יִשְׂרָאֵל ("sons of Israel")',
          badgeText: '1008 CE',
        },
        foundText:
          'At the close of Deuteronomy 32:8, Qumran fragments and the Septuagint independently read "according to the number of the sons of God" (בני אלהים / υἱῶν θεοῦ). Later Hebrew scribes likely altered the phrase to "sons of Israel" (בני ישראל) to avoid any misunderstanding about heavenly beings.',
        kjvLabel: 'KJV (1611/1769 · follows MT)',
        kjvQuote:
          'When the most High divided to the nations their inheritance, when he separated the sons of Adam, he set the bounds of the people according to the number of the children of Israel.',
        kjvHighlight: 'children of Israel',
        bsbLabel: 'BSB (CC0 · restores Qumran / LXX)',
        bsbQuote:
          'When the Most High gave the nations their inheritance, when He divided the sons of man, He set the boundaries of the peoples according to the number of the sons of God.',
        bsbHighlight: 'sons of God',
      },
    ],
  },
  {
    id: 'gospels',
    number: 2,
    eyebrow: 'Trail 2 · Uncials & Papyri',
    title: 'The Missing Passages of the Gospels',
    duration: '3 stops · ~3 min',
    accent: '#6E3B4B',
    traditionLabel: 'Sinaiticus · Vaticanus · 𝔓75',
    intro:
      'Why do modern Bibles place brackets or footnotes around a few famous Gospel verses? Stepping up to the 4th-century parchment codices lets you see the exact column breaks, blank spaces, and scribal marks with your own eyes.',
    reflection:
      'Far from hiding questions, early Christian scribes left visible footprints on the vellum — blank columns, seam jumps, and marginal brackets — giving modern readers honest transparency alongside enduring Gospel witness.',
    nextTrailId: 'letters',
    stops: [
      {
        id: 'john-7-53',
        bookId: 'john',
        chapter: 7,
        verse: 53,
        reference: 'John 7:53–8:11',
        title: 'The Seamless Jump Across John 7:52 to 8:12',
        curiosityPrompt:
          'Tap the exact line boundary in Codex Sinaiticus where John 7:52 moves directly into 8:12 without 7:53–8:11.',
        docentDecoyHint:
          'Read down the column past "no prophet arises from Galilee" — notice what immediately begins on the very next line.',
        witnessA: {
          label: 'Codex Sinaiticus (א)',
          folio: 'Fol. 252r · c. 350 CE',
          tradition: 'Uncial',
          color: '#6E3B4B',
          surface: 'vellum',
          caption: 'Jumps straight from John 7:52 to 8:12',
          badgeText: 'c. 350 CE',
        },
        witnessB: {
          label: 'Codex Bezae (D) & Later Tradition',
          folio: 'Fol. 139v · c. 400 CE',
          tradition: 'Western / Later',
          color: '#2F4F6F',
          surface: 'mt',
          caption: 'Earliest Greek witness containing 7:53–8:11',
          badgeText: 'c. 400 CE+',
        },
        foundText:
          'On Codex Sinaiticus Fol. 252r (as well as 𝔓66, 𝔓75, and Codex Vaticanus), John 7:52 ("No prophet arises from Galilee") is followed on the very next line by John 8:12 ("Again Jesus spoke to them..."). The story of the woman caught in adultery enters Greek manuscripts later, first appearing in Codex Bezae around 400 CE.',
        kjvLabel: 'KJV (1611/1769 · unbracketed)',
        kjvQuote:
          '7:53 And every man went unto his own house. 8:1 Jesus went unto the mount of Olives... 8:11 ...Neither do I condemn thee: go, and sin no more.',
        kjvHighlight: 'And every man went unto his own house.',
        bsbLabel: 'BSB (CC0 · notes earliest absence)',
        bsbQuote:
          '[[Early manuscripts do not contain John 7:53–8:11.]] “Then neither do I condemn you,” Jesus declared. “Now go and sin no more.”',
        bsbHighlight: 'Early manuscripts do not contain John 7:53–8:11.',
      },
      {
        id: 'mark-16-9',
        bookId: 'mark',
        chapter: 16,
        verse: 9,
        reference: 'Mark 16:9–20',
        title: 'The Famous Blank Column in Vaticanus',
        curiosityPrompt:
          'Tap the empty vellum column beside Mark 16:8 in Codex Vaticanus — a silent clue left by a 4th-century scribe.',
        docentDecoyHint:
          'Notice where Mark stops at ΕΦΟΒΟΥΝΤΟ ΓΑΡ ("for they were afraid") — look at the column space right beside it.',
        witnessA: {
          label: 'Codex Vaticanus (B)',
          folio: 'Page 1303 · c. 325–350 CE',
          tradition: 'Uncial',
          color: '#6E3B4B',
          surface: 'vellum',
          caption: 'Ends at Mark 16:8 and leaves an entire column blank',
          badgeText: 'c. 325–350 CE',
        },
        witnessB: {
          label: 'Codex Alexandrinus (A)',
          folio: 'Fol. 41v · c. 425 CE',
          tradition: '5th-c. Uncial',
          color: '#2F4F6F',
          surface: 'mt',
          caption: 'Continues smoothly into Mark 16:9–20',
          badgeText: 'c. 425 CE',
        },
        foundText:
          'Both Codex Vaticanus and Codex Sinaiticus end Mark’s Gospel abruptly at 16:8 ("for they were afraid"). Uniquely in the New Testament, the Vaticanus scribe left the entire next column blank before beginning Luke — showing awareness that longer endings circulated elsewhere while withholding them from his copy.',
        kjvLabel: 'KJV (1611/1769 · continuous)',
        kjvQuote:
          '16:8 ...neither said they any thing to any man; for they were afraid. 16:9 Now when Jesus was risen early the first day of the week, he appeared first to Mary Magdalene...',
        kjvHighlight: 'Now when Jesus was risen early',
        bsbLabel: 'BSB (CC0 · bracketed / annotated)',
        bsbQuote:
          '16:8 ...And in their fear they did not say a word to anyone. [[The earliest manuscripts and some other ancient witnesses do not have Mark 16:9–20.]]',
        bsbHighlight: 'And in their fear they did not say a word to anyone.',
      },
      {
        id: 'luke-23-34',
        bookId: 'luke',
        chapter: 23,
        verse: 34,
        reference: 'Luke 23:34a',
        title: 'Bracketed, Removed, and Restored in Sinaiticus',
        curiosityPrompt:
          'Tap the scribal brackets in Codex Sinaiticus where a later hand marked "Father, forgive them" for omission — before another hand restored it.',
        docentDecoyHint:
          'Look at the opening words "ΠΡ ΑΦΕΣ ΑΥΤΟΙΣ" ("Father, forgive them") and the curved dots and marks framing them.',
        witnessA: {
          label: 'Codex Sinaiticus (א)',
          folio: 'Fol. 245v · c. 350 CE',
          tradition: 'Original + Corrector',
          color: '#6E3B4B',
          surface: 'vellum',
          caption: 'Original text bracketed by a later corrector, then restored',
          badgeText: 'Brackets & Margin',
        },
        witnessB: {
          label: 'Papyrus 𝔓75 & Codex Vaticanus (B)',
          folio: '𝔓75 (c. 200 CE) / p. 1347',
          tradition: 'Early Alexandrian',
          color: '#2F4F6F',
          surface: 'mt',
          caption: 'Moves directly from crucifixion to casting lots',
          badgeText: 'c. 200–350 CE',
        },
        foundText:
          'Jesus’ prayer "Father, forgive them, for they do not know what they are doing" is absent from 𝔓75 (c. 200 CE) and Vaticanus. In Codex Sinaiticus, the original scribe wrote it with the sacred contraction ΠΡ ("Father"), a later corrector placed deletion brackets around it, and another corrector erased the brackets to keep the prayer.',
        kjvLabel: 'KJV (1611/1769)',
        kjvQuote:
          'Then said Jesus, Father, forgive them; for they know not what they do. And they parted his raiment, and cast lots.',
        kjvHighlight: 'Father, forgive them; for they know not what they do.',
        bsbLabel: 'BSB (CC0 · retains with witness note)',
        bsbQuote:
          'Then Jesus said, “Father, forgive them, for they do not know what they are doing.” And they divided up His garments by casting lots.',
        bsbHighlight: 'Father, forgive them, for they do not know what they are doing.',
      },
    ],
  },
  {
    id: 'letters',
    number: 3,
    eyebrow: 'Trail 3 · Greek Orthography',
    title: 'One Letter, Different Meaning',
    duration: '2 stops · ~2 min',
    accent: '#2F4F6F',
    traditionLabel: 'Paleography & Sacred Contractions',
    intro:
      'In ancient Greek uncials written without spaces or punctuation, the slightest curve of a pen — a single vowel sound or two tiny strokes inside an oval — could shift a sentence from an exhortation to a statement, or turn a pronoun into a sacred title.',
    reflection:
      'Zooming in to a single Greek letter reveals how human copyists actually worked: listening to vowels that sounded alike in Roman-era Greek, and handling sacred abbreviations with trembling care.',
    nextTrailId: 'dss',
    stops: [
      {
        id: 'rom-5-1',
        bookId: 'romans',
        chapter: 5,
        verse: 1,
        reference: 'Romans 5:1',
        title: 'One Vowel: "We Have" vs. "Let Us Have"',
        curiosityPrompt:
          'Tap the single Greek vowel Ω inside ΕΧΩΜΕΝ in Sinaiticus & Vaticanus that turns "we have" into "let us have."',
        docentDecoyHint:
          'Both witnesses spell peace (ΕΙΡΗΝΗΝ) identically — look at the verb right beside it: ΕΧΩΜΕΝ vs. ΕΧΟΜΕΝ.',
        witnessA: {
          label: 'Sinaiticus & Vaticanus (א, B)',
          folio: 'Fol. 262v / p. 1449 · 4th c. CE',
          tradition: 'Uncial Subjunctive',
          color: '#6E3B4B',
          surface: 'vellum',
          caption: 'Writes ΕΧΩΜΕΝ ("let us have peace") with omega (Ω)',
          badgeText: 'ΕΧΩΜΕΝ',
        },
        witnessB: {
          label: 'Later Correctors & Majority Text',
          folio: 'Uncial & Minuscule Tradition',
          tradition: 'Indicative Reading',
          color: '#2F4F6F',
          surface: 'mt',
          caption: 'Writes ΕΧΟΜΕΝ ("we have peace") with omicron (Ο)',
          badgeText: 'ΕΧΟΜΕΝ',
        },
        foundText:
          'By the 4th century, Greek omega (Ω) and omicron (Ο) were pronounced virtually alike when read aloud in a scriptorium. Even though Sinaiticus and Vaticanus write ΕΧΩΜΕΝ ("let us have peace"), Paul’s logic ("since we have been justified...") favors ΕΧΟΜΕΝ ("we have peace").',
        kjvLabel: 'KJV (1611/1769 · indicative)',
        kjvQuote:
          'Therefore being justified by faith, we have peace with God through our Lord Jesus Christ:',
        kjvHighlight: 'we have peace with God',
        bsbLabel: 'BSB (CC0 · indicative + uncial note)',
        bsbQuote:
          'Therefore, since we have been justified through faith, we have peace with God through our Lord Jesus Christ,',
        bsbHighlight: 'we have peace with God',
      },
      {
        id: '1-tim-3-16',
        bookId: '1-timothy',
        chapter: 3,
        verse: 16,
        reference: '1 Timothy 3:16',
        title: 'Two Ink Strokes Inside a Nomen Sacrum',
        curiosityPrompt:
          'Tap the two tiny strokes inside and above ΟΣ in Sinaiticus that transform "who" into the sacred contraction ΘΣ ("God").',
        docentDecoyHint:
          'Look right before ΕΦΑΝΕΡΩΘΗ ("was revealed in the flesh") — compare the open circle of ΟΣ with the barred ΘΣ.',
        witnessA: {
          label: 'Codex Sinaiticus (א*) & Alexandrinus (A*)',
          folio: 'Fol. 294v · c. 350 CE',
          tradition: 'Original Hand',
          color: '#6E3B4B',
          surface: 'vellum',
          caption: 'Original hand writes ΟΣ ("He who was revealed")',
          badgeText: 'ΟΣ · Original',
        },
        witnessB: {
          label: 'Later Corrector (אᶜ) & Byzantine Text',
          folio: 'Fol. 294v (retouched) · Medieval',
          tradition: 'Nomen Sacrum',
          color: '#2F4F6F',
          surface: 'mt',
          caption: 'Adds crossbar + overbar to make ΘΣ ("God")',
          badgeText: 'ΘΣ · Corrector',
        },
        foundText:
          'Early Christian scribes contracted Θεός ("God") to ΘΣ with a horizontal overbar. On Codex Sinaiticus Fol. 294v (and Alexandrinus), the original hand wrote ΟΣ ("He who was revealed in the flesh"), and centuries later a corrector added a tiny horizontal stroke inside the Ο plus a bar overhead to read ΘΣ ("God").',
        kjvLabel: 'KJV (1611/1769 · follows ΘΣ)',
        kjvQuote:
          'And without controversy great is the mystery of godliness: God was manifest in the flesh, justified in the Spirit, seen of angels...',
        kjvHighlight: 'God was manifest in the flesh',
        bsbLabel: 'BSB (CC0 · follows earliest ΟΣ)',
        bsbQuote:
          'By common confession, the mystery of godliness is great: He appeared in the flesh, was vindicated by the Spirit, was seen by angels...',
        bsbHighlight: 'He appeared in the flesh',
      },
    ],
  },
];

export function getTrailById(id: TrailId): ManuscriptTrail {
  return MANUSCRIPT_TRAILS.find((t) => t.id === id) ?? MANUSCRIPT_TRAILS[0];
}

export interface BookTrailMatch {
  trail: ManuscriptTrail;
  stop: ManuscriptTrailStop;
  stopIndex: number;
}

export function getTrailStopsForBook(bookId: string | null | undefined): BookTrailMatch[] {
  if (!bookId) return [];
  const norm = bookId.trim().toLowerCase();
  const matches: BookTrailMatch[] = [];
  for (const trail of MANUSCRIPT_TRAILS) {
    trail.stops.forEach((stop, stopIndex) => {
      if (stop.bookId === norm) {
        matches.push({ trail, stop, stopIndex });
      }
    });
  }
  return matches;
}
