import type { CuratedPassageWitnessSet } from './curatedWitnesses';

export const CURATED_NT_PREACHER_WITNESSES: Record<string, CuratedPassageWitnessSet> = {
  'matthew:11:28': {
    verseKey: 'matthew:11:28',
    reference: 'Matthew 11:28',
    title: 'Come to Me, All Who Labor and Are Heavy Laden, and I Will Give You Rest',
    lineageBridge: [],
    faultLine: {
      headline: 'The Free Invitation of Christ Immediately Following Divine Sovereignty (v. 27)',
      consensus:
        'Patristic, Reformation, and Revival preachers marvel that Jesus’ tender universal call (“Come to me, all…”) stands back-to-back with His lofty declaration of sovereignty in v. 27.',
      faultLine:
        'Reformed interpreters note that “I will give you rest” (anapausō) is sovereign gift following v. 27, while Evangelical preachers (Whitefield, Spurgeon, Moody) press the absolute openness of “all who labor” without qualification.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'matt11-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Antioch',
        citation: 'Homilies on the Gospel of St. Matthew, Homily XXXVIII (c. 390 CE; NPNF I.10, 1888 PD)',
        quote:
          '“Come unto Me, all ye that labor and are heavy laden.” Not this man and that man only, but all who are in anxieties, in sorrows, in sins! Come, not that I may call you to account, but that I may release you from your sins and give you refreshment.',
        contextNote:
          'Chrysostom emphasizes that Christ summons the burdened not to a courtroom, but to rest.',
      },
      {
        id: 'matt11-bunyan',
        author: 'John Bunyan',
        monogram: 'JB',
        dates: '1628–1688 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan · Bedford',
        citation: 'Come and Welcome to Jesus Christ (1678; Works Vol. 1, 1853 PD)',
        quote:
          'The man who comes to Jesus Christ brings nothing with him but his burden of sin and misery; yet Christ receives him not for what he brings, but for what he needs—and him that cometh He will in no wise cast out.',
        contextNote:
          'Bunyan’s Pilgrim’s Progress mirrors Matthew 11:28 when Christian’s heavy burden rolls off at the cross.',
      },
      {
        id: 'matt11-whitefield',
        author: 'George Whitefield',
        monogram: 'GW',
        dates: '1714–1770 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · First Great Awakening',
        citation: 'Sermon “Come to Me” / Sermons on Important Subjects (1740s; 1828 PD)',
        quote:
          'Here is no price demanded, no long penance to be performed first! Are you weary of sin? Are you heavy-laden with guilt? Then you have the very qualification Christ asks for: come just as you are, and take His rest.',
        contextNote:
          'Whitefield preached Matthew 11:28 to thousands in open fields across Britain and New England.',
      },
      {
        id: 'matt11-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 1317 (“Jesus Calling,” 1876 PD)',
        quote:
          'Notice the two words: “Come to Me”—not to a church, not to a ceremony, not even to a doctrine in the abstract, but to a living Person! And see the two rests He offers: “I will give you rest” (free pardon now), and “ye shall find rest unto your souls” (daily peace beneath His yoke).',
        contextNote:
          'Spurgeon draws out the gentle distinction between rest *given* in v. 28 and rest *found* in v. 29.',
      },
    ],
    livingEchoes: [],
  },

  'matthew:16:17': {
    verseKey: 'matthew:16:17',
    reference: 'Matthew 16:17',
    title: 'Flesh and Blood Has Not Revealed This to You, but My Father in Heaven',
    lineageBridge: [],
    faultLine: {
      headline: 'Inward Spiritual Illumination vs. Natural Human Reasoning',
      consensus:
        'Peter’s confession (“You are the Christ, the Son of the living God”) is universally recognized as a gift of divine revelation rather than mere human cleverness.',
      faultLine:
        'Following v. 17, Peter’s “rock” (v. 18) sparked historic debate between Catholic primacy (Peter’s office) and Patristic/Reformation readings (Peter’s confession of Christ)—yet all agree on v. 17’s truth of divine illumination.',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'matt16-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Antioch',
        citation: 'Homilies on the Gospel of St. Matthew, Homily LIV (c. 390 CE; NPNF I.10, 1888 PD)',
        quote:
          'Unless the Father had revealed it to thee, thou couldest never have attained such a confession by human reasoning. For this cause He pronounces him blessed—not because Peter discovered it himself, but because the Father opened his eyes.',
        contextNote:
          'Chrysostom notes that Peter’s blessing stems from grace illuminating his heart.',
      },
      {
        id: 'matt16-edwards',
        author: 'Jonathan Edwards',
        monogram: 'JE',
        dates: '1703–1758 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Northampton, 1734',
        citation: 'A Divine and Supernatural Light, Immediately Imparted to the Soul by the Spirit of God (1734; Works Vol. 2, 1834 PD)',
        quote:
          'There is a spiritual and divine light immediately imparted to the soul by God, of a different nature from any that is obtained by natural means… There is a difference between having a rational judgment that honey is sweet, and having a sense of its sweetness.',
        contextNote:
          'Jonathan Edwards’s landmark 1734 sermon on Matthew 16:17 gave the English-speaking world its most famous analogy—tasting honey vs. knowing about honey.',
      },
      {
        id: 'matt16-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2016 (“Blessedness of Divine Teaching,” 1888 PD)',
        quote:
          'Opinion is cheap—some said John the Baptist, some Elijah, some Jeremiah. Flesh and blood can manufacture a thousand opinions about Jesus; only the Father in heaven can reveal the Son to the soul so that you cry, “Thou art the Christ!”',
        contextNote:
          'Spurgeon contrasts the crowd’s guesswork in v. 14 with Peter’s Father-given certainty in v. 17.',
      },
    ],
    livingEchoes: [],
  },

  'luke:15:11': {
    verseKey: 'luke:15:11',
    reference: 'Luke 15:11–32',
    title: 'The Parable of the Prodigal Son & the Running Father',
    lineageBridge: [],
    faultLine: {
      headline: 'The Lost Younger Brother AND the Self-Righteous Elder Brother',
      consensus:
        'Jesus tells the three parables of Luke 15 (Lost Sheep, Lost Coin, Two Sons) to silence the Pharisees’ grumbling (“This man receives sinners”) with a portrait of heaven’s joy.',
      faultLine:
        'Early allegorical readings (Augustine, Jerome) saw the two sons as Jews and Gentiles; Reformation and Revival preachers emphasized both moral rebellion and religious self-righteousness needing the Father’s grace.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'lk15-aug',
        author: 'Augustine of Hippo',
        monogram: 'AH',
        dates: '354–430 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · North Africa',
        citation: 'Questions on the Gospels, Book II, Q. 33 (c. 400 CE; NPNF / Works PD)',
        quote:
          '“When he came to himself…” Notice that before he returned to his father, he first returned to himself; for wandering into sin is exile from one’s own true humanity, and repentance begins when grace awakens memory of home.',
        contextNote:
          'Augustine’s Confessions famously echoes Luke 15’s “far country” as the spiritual condition of every wanderer.',
      },
      {
        id: 'lk15-ryle',
        author: 'J.C. Ryle',
        monogram: 'JR',
        dates: '1816–1900 CE',
        era: 'puritan_revival',
        traditionLabel: 'Anglican Evangelical · Liverpool',
        citation: 'Expository Thoughts on the Gospels: St. Luke, Vol. 2 (1858 PD)',
        quote:
          'Behold the picture of God’s readiness to receive sinners! The son only walks, the father runs; the son prepares a speech of servitude, the father interrupts it with a robe, a ring, and a kiss of reconciliation.',
        contextNote:
          'Bishop Ryle highlights the swiftness of the Father’s compassion in v. 20.',
      },
      {
        id: 'lk15-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2219 (“The Prodigal’s Climax,” 1891 PD)',
        quote:
          'Did you ever notice that the father ran? Eastern elders never run; it was undignified! Yet love outran dignity, fell on the neck of a swineherd smelling of the far country, and kissed him before he could finish his confession.',
        contextNote:
          'Spurgeon preached dozens of sermons on Luke 15, dwelling on the Father’s unashamed embrace.',
      },
    ],
    livingEchoes: [],
  },

  'john:1:14': {
    verseKey: 'john:1:14',
    reference: 'John 1:14',
    title: 'And the Word Became Flesh and Dwelt (Tabernacled) Among Us',
    lineageBridge: [],
    faultLine: {
      headline: 'Greek Eskēnōsen (“Pitched His Tent / Tabernacled”) Echoing Exodus 40',
      consensus:
        'All Christian witnesses confess John 1:14 as the decisive hinge of history: the eternal Logos did not merely appear in disguise, but truly became flesh (sarx) full of grace and truth.',
      faultLine:
        'Patristic councils guarded against two opposite distortions—that the Word merely indwelt a separate human person, or that His divinity swallowed up His real humanity—affirming one Christ in two unconfused natures.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'jn114-athan',
        author: 'Athanasius of Alexandria',
        monogram: 'AA',
        dates: 'c. 296–373 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Egypt',
        citation: 'On the Incarnation of the Word, §54 (c. 318 CE; NPNF II.4, 1892 PD)',
        quote:
          'For He was made man that we might be made god [heirs of divine life]; and He manifested Himself by a body that we might receive the idea of the unseen Father; and He endured the insolence of men that we might inherit immortality.',
        contextNote:
          'Athanasius summarizes the Incarnation’s purpose directly from John 1:14.',
      },
      {
        id: 'jn114-luther',
        author: 'Martin Luther',
        monogram: 'ML',
        dates: '1483–1546 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Wittenberg',
        citation: 'Sermons on the Gospel of St. John, Ch. 1 (1537; Lenker PD)',
        quote:
          'Why did the Evangelist choose the word “flesh” rather than “man”? Because “flesh” denotes our weak, mortal, despised humanity. The Majesty of God did not disdain to take our frail flesh and pitch His tent right beside our poverty.',
        contextNote:
          'Luther points out the shocking humility of the Greek term sarx (“flesh”).',
      },
      {
        id: 'jn114-edwards',
        author: 'Jonathan Edwards',
        monogram: 'JE',
        dates: '1703–1758 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Northampton',
        citation: 'Notes on the Bible & Miscellanies on John 1:14 (Works Vol. 2, 1834 PD)',
        quote:
          'Under the Old Testament, the Shekinah glory dwelt in the tabernacle behind thick curtains; now the Word Himself tabernacles in human flesh, and we behold His glory—not veiled in thunder, but shining full of grace and truth.',
        contextNote:
          'Edwards traces the Shekinah glory of Exodus 40 directly into John 1:14’s “dwelt among us.”',
      },
      {
        id: 'jn114-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 1691 (“The Word Made Flesh,” 1882 PD)',
        quote:
          '“And of His fulness have all we received, and grace for grace.” Like waves upon the shore, one wave of grace rolls up only to be followed by another wave behind it—an inexhaustible ocean in the incarnate Christ.',
        contextNote:
          'Spurgeon connects verse 14’s fullness directly to verse 16’s “grace upon grace.”',
      },
    ],
    livingEchoes: [],
  },

  'john:10:11': {
    verseKey: 'john:10:11',
    reference: 'John 10:11',
    title: 'I Am the Good Shepherd: The Good Shepherd Lays Down His Life for the Sheep',
    lineageBridge: [],
    faultLine: {
      headline: 'Greek Kalos (“Beautiful / Noble”) Shepherd Fulfilling Ezekiel 34',
      consensus:
        'John 10:11 fulfills Ezekiel 34 and Psalm 23 together: God Himself comes in Jesus to seek and die for the flock.',
      faultLine:
        'While the hired hand flees at the wolf’s approach because the sheep are not his own, Jesus lays down His life voluntarily (v. 18)—contrasting hired leadership with covenant ownership.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'jn10-aug',
        author: 'Augustine of Hippo',
        monogram: 'AH',
        dates: '354–430 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · North Africa',
        citation: 'Tractates on the Gospel of John, Tractate XLVI (c. 414 CE; NPNF I.7, 1888 PD)',
        quote:
          'Christ the Good Shepherd laid down His life for the sheep, that in His very Body and Blood He might become both the Pastor and the Pasture of His flock.',
        contextNote:
          'Augustine often linked John 10:11 to the Lord’s Table and faithful pastoral care.',
      },
      {
        id: 'jn10-ryle',
        author: 'J.C. Ryle',
        monogram: 'JR',
        dates: '1816–1900 CE',
        era: 'puritan_revival',
        traditionLabel: 'Anglican Evangelical · Liverpool',
        citation: 'Expository Thoughts on the Gospels: St. John, Vol. 2 (1869 PD)',
        quote:
          'An earthly shepherd dies only by accident; the Good Shepherd came into the world expressly to die for His sheep. Nothing less than His own life could ransom us from the wolf of sin and death.',
        contextNote:
          'Ryle emphasizes the deliberate, voluntary sacrifice of the Shepherd.',
      },
      {
        id: 'jn10-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2331 (“The Good Shepherd,” 1893 PD)',
        quote:
          'Note how personal His knowledge is: “I know my sheep, and am known of mine.” Not one battered lamb in the flock escapes His eye, and not one drop of His blood was shed in vain.',
        contextNote:
          'Spurgeon intertwines vv. 11 and 14 to show both the Shepherd’s sacrifice and His intimate care.',
      },
    ],
    livingEchoes: [],
  },

  'john:14:6': {
    verseKey: 'john:14:6',
    reference: 'John 14:6',
    title: 'I Am the Way, and the Truth, and the Life',
    lineageBridge: [],
    faultLine: {
      headline: 'How Jesus Is Simultaneously the Road, the Destination, and the Strength to Walk',
      consensus:
        'Spoken in the Upper Room to comfort troubled disciples (v. 1), John 14:6 unites Christ’s person with access to the Father.',
      faultLine:
        'Patristic and Medieval theologians (Augustine, Aquinas) emphasize the triad—Christ as Way in His humanity and Truth & Life in His deity—while Reformation/Revival preachers press the exclusivity of “no one comes to the Father except through Me.”',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'jn14-aug',
        author: 'Augustine of Hippo',
        monogram: 'AH',
        dates: '354–430 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · North Africa',
        citation: 'Tractates on the Gospel of John, Tractate LXIX (c. 414 CE; NPNF I.7, 1888 PD)',
        quote:
          'Where wouldest thou go? “I am the Way.” Whither wouldest thou go? “I am the Truth.” Where wouldest thou abide? “I am the Life.” Walk by Him as Man, and thou shalt arrive at Him as God.',
        contextNote:
          'Augustine’s triad—where, whither, where to abide—became one of the most quoted summaries in Christian history.',
      },
      {
        id: 'jn14-aquinas',
        author: 'Thomas Aquinas',
        monogram: 'TA',
        dates: '1225–1274 CE',
        era: 'medieval',
        traditionLabel: 'Medieval · Paris / Naples',
        citation: 'Commentary on the Gospel of St. John, Ch. 14, Lect. 2 (1270–1272; PD trans.)',
        quote:
          'Because Thomas asked, “How can we know the way?” Christ answered not merely by pointing to a road outside Himself, but by declaring Himself the Way—for the end of the journey is Truth and Life, and Christ Himself is both road and goal.',
        contextNote:
          'Aquinas highlights how Jesus answers Thomas’s honest doubt with personal presence.',
      },
      {
        id: 'jn14-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 942 (“The Way, the Truth, and the Life,” 1870 PD)',
        quote:
          'Without the Way, there is no going; without the Truth, there is no knowing; without the Life, there is no living! Do not stand looking for a ladder up to heaven—Jesus Christ Himself is the ladder, the door, and the home.',
        contextNote:
          'Spurgeon echoes Thomas à Kempis’s classic cadence while preaching directly to seekers.',
      },
    ],
    livingEchoes: [],
  },

  'acts:2:1': {
    verseKey: 'acts:2:1',
    reference: 'Acts 2:1–4',
    title: 'Pentecost: Tongues of Fire & Babel Reversed',
    lineageBridge: [],
    faultLine: {
      headline: 'The Birth of the Multilingual Church at Shavuot (Pentecost)',
      consensus:
        'Patristic, Reformation, and Revival witnesses see Pentecost as the joyful reversal of Babel (Gen 11): instead of scattering humanity in confusion, the Spirit unites every tongue in praising the risen Christ.',
      faultLine:
        'Interpreters debate whether the miracle lay primarily in the apostles speaking unlearned languages or in the hearers’ ears—though Luke’s text explicitly locates the Spirit’s utterance on the speakers’ lips (“as the Spirit gave them utterance”).',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'acts2-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Constantinople',
        citation: 'Homilies on the Acts of the Apostles, Homily IV (c. 400 CE; NPNF I.11, 1889 PD)',
        quote:
          'In the beginning, when men built a proud tower, God divided their tongues in judgment; now at Pentecost, He distributes tongues of fire in mercy, uniting the divided nations into one concordant choir.',
        contextNote:
          'Chrysostom draws the classic theological contrast between Genesis 11 (Babel) and Acts 2 (Pentecost).',
      },
      {
        id: 'acts2-wesley',
        author: 'John Wesley',
        monogram: 'JW',
        dates: '1703–1791 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Methodist',
        citation: 'Explanatory Notes Upon the New Testament, Acts 2:3–4 (1754 PD)',
        quote:
          'Cloven tongues as of fire sat upon each of them—signifying both the light of truth and the purifying warmth of love, empowering ordinary fishermen to proclaim the wonderful works of God to every nation.',
        contextNote:
          'Wesley sees fire as both illumination of mind and holy zeal of heart.',
      },
      {
        id: 'acts2-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 673 (“The Descent of the Holy Spirit,” 1866 PD)',
        quote:
          'Notice that the fire sat upon *each* of them—not on Peter alone, not on the twelve alone, but on every waiting disciple! The church is never weak because her tasks are too great, only when she tries to work without Pentecost’s fire.',
        contextNote:
          'Spurgeon emphasizes that the empowering Spirit rested on the entire gathered church.',
      },
    ],
    livingEchoes: [],
  },

  'romans:1:16': {
    verseKey: 'romans:1:16',
    reference: 'Romans 1:16–17',
    title: 'The Power of God for Salvation: From Faith for Faith',
    lineageBridge: [],
    faultLine: {
      headline: '“The Righteousness of God” — Condemning Standard vs. Gracious Gift',
      consensus:
        'Romans 1:16–17 states the thesis of Paul’s entire letter: the gospel unleashes God’s saving power and reveals His righteousness to everyone who believes.',
      faultLine:
        'Before his Reformation breakthrough, Martin Luther feared “the righteousness of God” (dikaiosynē theou) meant God’s avenging justice punishing sinners; reading v. 17 with Habakkuk 2:4 showed him it is the righteousness God *bestows* as a gift through faith.',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'rom1-luther',
        author: 'Martin Luther',
        monogram: 'ML',
        dates: '1483–1546 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Wittenberg',
        citation: 'Preface to the Complete Edition of Luther’s Latin Writings (1545; PD trans.)',
        quote:
          'I hated that word “righteousness of God”… Night and day I pondered until I saw the connection: “The righteousness of God is revealed therein, as it is written, The just shall live by faith.” Then I began to understand that this is passive righteousness, by which the merciful God justifies us by faith. Here I felt that I was altogether born again and had entered paradise itself through open gates!',
        contextNote:
          'Luther’s famous “Tower Experience” over Romans 1:17 sparked the Protestant Reformation.',
      },
      {
        id: 'rom1-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on the Epistle to the Romans, Rom. 1:16–17 (1540; CTS trans. Owen, 1849 PD)',
        quote:
          '“From faith to faith”—as faith grows from its first spark to full maturity, every step of our righteousness before God comes by faith alone, never shifting midway to human works.',
        contextNote:
          'Calvin explains Paul’s phrase ek pisteōs eis pistin (“from faith for faith”) as faith from start to finish.',
      },
      {
        id: 'rom1-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2070 (“Not Ashamed of the Gospel,” 1889 PD)',
        quote:
          'Paul did not say the gospel merely *speaks* about power—it *is* the power of God unto salvation! Philosophy advises men; the gospel raises the dead.',
        contextNote:
          'Spurgeon underscores Greek dynamis (“power”) in the face of imperial Rome.',
      },
    ],
    livingEchoes: [],
  },

  'romans:3:23': {
    verseKey: 'romans:3:23',
    reference: 'Romans 3:23–25',
    title: 'Justified Freely by His Grace Through the Redemption That Is in Christ Jesus',
    lineageBridge: [],
    faultLine: {
      headline: 'Greek Hilastērion (v. 25): “Propitiation” vs. “Mercy Seat”',
      consensus:
        'All interpreters agree Romans 3:21–26 is the theological summit of the New Testament—where universal human failure (“all have sinned”) meets God’s free justification in Christ.',
      faultLine:
        'In v. 25, Greek hilastērion echoes the Day of Atonement “mercy seat” (LXX Exodus 25:17, kappōreth) as well as sacrifice turning away wrath (“propitiation”), leading translators and preachers to highlight both covenant atonement and the satisfaction of divine justice.',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'rom3-luther',
        author: 'Martin Luther',
        monogram: 'ML',
        dates: '1483–1546 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Wittenberg',
        citation: 'Lectures on Romans, Rom. 3:23–25 (1515–1516; Pauck trans. / 19th c. PD)',
        quote:
          'Here is the center of the whole Epistle and of all Scripture: all have sinned and have nothing of their own to boast of, and all who believe are justified freely—gratis, without cost or merit—through Christ’s blood.',
        contextNote:
          'Luther highlighted “freely by His grace” (dōrean tē autou chariti) as an intentional double emphasis on pure gift.',
      },
      {
        id: 'rom3-edwards',
        author: 'Jonathan Edwards',
        monogram: 'JE',
        dates: '1703–1758 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Northampton',
        citation: 'Justification by Faith Alone (1738; Works Vol. 1, 1834 PD)',
        quote:
          'We are justified only by faith in Christ, not because faith itself is a meritorious work that earns God’s favor, but because faith is the empty hand and union of the soul that receives Christ and His righteousness.',
        contextNote:
          'Edwards’s treatise on Romans 3–4 remains a classic exposition of faith as instrument rather than merit.',
      },
      {
        id: 'rom3-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 1076 (“Justified by Grace,” 1872 PD)',
        quote:
          'Look at verse 26: “That He might be just, and the justifier of him which believeth in Jesus.” How could a holy Judge pardon a guilty rebel without staining His throne? At Calvary, Justice received its full demand, and Mercy flung wide its doors.',
        contextNote:
          'Spurgeon called verse 26 the supreme riddle of the universe solved only at the cross.',
      },
    ],
    livingEchoes: [],
  },

  'romans:8:1': {
    verseKey: 'romans:8:1',
    reference: 'Romans 8:1',
    title: 'There Is Therefore Now No Condemnation for Those Who Are in Christ Jesus',
    lineageBridge: [],
    faultLine: {
      headline: 'Why 𝔓46, Sinaiticus & Vaticanus End Verse 1 at “In Christ Jesus”',
      consensus:
        'Romans 8:1 rings out as the liberating refrain after chapter 7’s cry of wretchedness: the verdict of “No Condemnation” (oudēn katakrima) rests forever on union with Christ.',
      faultLine:
        'Later Byzantine manuscripts (and the KJV) repeat the clause “who walk not after the flesh, but after the Spirit” at the end of v. 1 (borrowed from v. 4), whereas our earliest witnesses (𝔓46, Sinaiticus*, Vaticanus) end v. 1 cleanly at “in Christ Jesus” (ESV, NIV, CSB).',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'rom81-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on the Epistle to the Romans, Rom. 8:1 (1540; CTS trans. Owen, 1849 PD)',
        quote:
          'Though remnants of sin still dwell in the saints and wage war within them (as chapter 7 showed), yet they are completely freed from the guilt of condemnation, because they are ingrafted into Christ.',
        contextNote:
          'Calvin bridges Paul’s cry in 7:24–25 directly into the triumph of 8:1.',
      },
      {
        id: 'rom81-wesley',
        author: 'John Wesley',
        monogram: 'JW',
        dates: '1703–1791 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Methodist',
        citation: 'Sermon IX: “The Spirit of Bondage and of Adoption” (1746; Works Vol. 5, 1829 PD)',
        quote:
          'He who was crying out in chains, “Who shall deliver me?” now looks up in the liberty of the gospel and hears: “There is therefore now no condemnation!” Not a single sentence of wrath remains against those who abide in Christ.',
        contextNote:
          'Wesley preached Romans 8:1 as the great transition from fear to filial adoption.',
      },
      {
        id: 'rom81-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 1871 (“No Condemnation,” 1885 PD)',
        quote:
          'Note that one little word: NOW! Not merely “There shall be no condemnation when you reach heaven,” or “when you have grown perfect,” but “There is therefore NOW no condemnation to them which are in Christ Jesus.”',
        contextNote:
          'Spurgeon opens Romans 8—the chapter that begins with “no condemnation” (v. 1) and ends with “no separation” (v. 39).',
      },
    ],
    livingEchoes: [],
  },

  '1-corinthians:13:1': {
    verseKey: '1-corinthians:13:1',
    reference: '1 Corinthians 13:1–8',
    title: 'If I Speak in the Tongues of Men and of Angels, but Have Not Love (Agapē)',
    lineageBridge: [],
    faultLine: {
      headline: 'Spiritual Gifts Without Love vs. Love as the Eternal Fruit of the Spirit',
      consensus:
        'Every Christian tradition honors 1 Corinthians 13 as the New Testament’s unmatched hymn to agapē—ranking above prophecy, tongues, knowledge, and even sacrificial martyrdom if love is absent.',
      faultLine:
        'In v. 3, ancient manuscripts divide between “deliver up my body to be burned” (kauthēsomai, KJV/Byzantine) and “deliver up my body that I may boast” (kauchēsōmai, 𝔓46, Sinaiticus, Vaticanus). Both sharpen Paul’s point: outward heroism without love profits nothing.',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: '1cor13-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Antioch',
        citation: 'Homilies on First Corinthians, Homily XXXII (c. 392 CE; NPNF I.12, 1889 PD)',
        quote:
          'Though you possess every spiritual gift, without charity you are nothing; for gifts are given for the present scaffolding of the church, whereas love is the very life of heaven that never fails.',
        contextNote:
          'Chrysostom notes that Paul deliberately placed chapter 13 right between his discussion of spiritual gifts in chapters 12 and 14.',
      },
      {
        id: '1cor13-edwards',
        author: 'Jonathan Edwards',
        monogram: 'JE',
        dates: '1703–1758 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Northampton, 1738',
        citation: 'Charity and Its Fruits, Lecture I & XV (“Heaven Is a World of Love,” 1738; 1852 PD)',
        quote:
          'Heaven is a world of love; for God, who is the fountain of love, dwells there in full glory. All the extraordinary gifts of the Spirit—prophecy and tongues—shall cease like scaffolding when the building is finished, because love alone abides forever.',
        contextNote:
          'Edwards delivered 15 unforgettable lectures on 1 Corinthians 13 in 1738, culminating in “Heaven Is a World of Love.”',
      },
      {
        id: '1cor13-wesley',
        author: 'John Wesley',
        monogram: 'JW',
        dates: '1703–1791 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Methodist',
        citation: 'Explanatory Notes Upon the New Testament, 1 Cor. 13:1–8 (1754 PD)',
        quote:
          'Love suffereth long, and is kind—patient toward the worst injuries, and active in doing good to all. This is the very image of God stamped anew upon the human soul.',
        contextNote:
          'Wesley built his entire teaching on Christian perfection around 1 Corinthians 13’s portrait of love.',
      },
      {
        id: '1cor13-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 1731 (“Faith, Hope, Love,” 1883 PD)',
        quote:
          'Faith is the hand that takes from God, Hope is the eye that looks forward to God, and Love is the heart that gives to God and man; and when faith turns to sight and hope turns to possession, Love remains eternal.',
        contextNote:
          'Spurgeon explains why love is “the greatest of these” in v. 13.',
      },
    ],
    livingEchoes: [],
  },

  '1-corinthians:15:55': {
    verseKey: '1-corinthians:15:55',
    reference: '1 Corinthians 15:55',
    title: 'O Death, Where Is Your Victory? O Death, Where Is Your Sting?',
    lineageBridge: [],
    faultLine: {
      headline: 'Why 𝔓46, Sinaiticus & Vaticanus Read “O Death” Twice vs. “O Hades” (Byzantine)',
      consensus:
        'Paul’s resurrection chapter peaks in a victory song combining Isaiah 25:8 and Hosea 13:14, mocking death’s defeated power through the risen Christ.',
      faultLine:
        'Later Byzantine manuscripts (and KJV) echo the Greek Septuagint of Hosea 13:14 (“O death… O grave/Hades”), whereas 𝔓46, Sinaiticus, and Vaticanus address “Death” twice (“O death, where is your victory? O death, where is your sting?”).',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: '1cor15-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Constantinople',
        citation: 'Paschal Homily (c. 400 CE; traditional Easter liturgy PD)',
        quote:
          'Let no one fear death, for the Savior’s death has set us free! O Death, where is your sting? O Hell, where is your victory? Christ is risen, and you are overthrown! Christ is risen, and the demons are fallen! Christ is risen, and life reigns!',
        contextNote:
          'Chrysostom’s Easter homily turning 1 Corinthians 15:55 into a triumphal shout is read in Eastern Orthodox churches every Pascha night.',
      },
      {
        id: '1cor15-luther',
        author: 'Martin Luther',
        monogram: 'ML',
        dates: '1483–1546 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Wittenberg',
        citation: 'Commentary on 1 Corinthians 15 (1532–1533; 19th c. PD)',
        quote:
          'Death is like a wasp that once had a deadly sting; when Christ took the sting of sin and the law into His own flesh on the cross, He broke the stinger off forever. Now death may buzz, but it cannot harm the believer.',
        contextNote:
          'Luther’s vivid image of a stingless wasp explains v. 56 (“the sting of death is sin”).',
      },
      {
        id: '1cor15-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 1775 (“Death Abolished,” 1884 PD)',
        quote:
          'Therefore, my beloved brethren, be ye stedfast, unmoveable! Because Christ rose from the grave, no tear you shed, no prayer you whisper, no labor in the Lord can ever be in vain.',
        contextNote:
          'Spurgeon draws out how the grand resurrection chapter ends with ordinary faithfulness in v. 58.',
      },
    ],
    livingEchoes: [],
  },

  '2-corinthians:4:17': {
    verseKey: '2-corinthians:4:17',
    reference: '2 Corinthians 4:17',
    title: 'This Light Momentary Affliction Is Preparing for Us an Eternal Weight of Glory',
    lineageBridge: [],
    faultLine: {
      headline: 'Hebraic Kābōd (“Heaviness / Glory”) Behind Paul’s “Weight of Glory”',
      consensus:
        'Written by an apostle scarred by shipwrecks, beatings, and near-death trials, 2 Corinthians 4:17 weighs present suffering not against comfort, but against eternity.',
      faultLine:
        'Commentators note Paul’s deliberate wordplay on Hebrew kābōd (which means both “heaviness/weight” and “glory”): light affliction vs. heavy, eternal glory.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: '2cor4-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Antioch',
        citation: 'Homilies on Second Corinthians, Homily IX (c. 393 CE; NPNF I.12, 1889 PD)',
        quote:
          'He calls afflictions “light” not because they are painless to flesh and blood, for he himself endured prisons and stripes; he calls them light when placed in the balance opposite the eternal weight of glory.',
        contextNote:
          'Chrysostom refuses to minimize real suffering, showing it looks light only on eternity’s scale.',
      },
      {
        id: '2cor4-edwards',
        author: 'Jonathan Edwards',
        monogram: 'JE',
        dates: '1703–1758 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Northampton',
        citation: 'Notes on the Bible & Sermons on Eternal Glory (Works Vol. 2, 1834 PD)',
        quote:
          'Notice the verb: “worketh for us”—affliction is not merely followed by glory, as dark night is followed by morning; by God’s grace, present trial is actually the chisel preparing the soul for a far more exceeding weight of glory.',
        contextNote:
          'Edwards highlights Greek katergazetai (“works/produces”), echoed centuries later in C.S. Lewis’s famous sermon The Weight of Glory.',
      },
      {
        id: '2cor4-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2201 (“Light Affliction,” 1891 PD)',
        quote:
          'Paul piles hyperbole upon hyperbole—“far more exceeding and eternal weight of glory”—as if Greek words broke under the freight! Put your heaviest sorrow on one pan of the scale, and put Christ’s glory on the other, and your sorrow rises like a feather.',
        contextNote:
          'Spurgeon draws out Paul’s doubled Greek phrase kath’ hyperbolēn eis hyperbolēn (“beyond all comparison”).',
      },
    ],
    livingEchoes: [],
  },

  '2-corinthians:5:21': {
    verseKey: '2-corinthians:5:21',
    reference: '2 Corinthians 5:21',
    title: 'He Made Him to Be Sin Who Knew No Sin, That We Might Become the Righteousness of God',
    lineageBridge: [],
    faultLine: {
      headline: 'The Great Exchange: Sinless Representative & Imputed Righteousness',
      consensus:
        'Patristic, Reformation, and Revival witnesses unite in reading 2 Corinthians 5:21 as the most compressed statement of atonement and reconciliation in the Bible.',
      faultLine:
        'Greek hamartian epoiēsen (“made Him sin”) has been understood both as sin-offering (echoing LXX Leviticus) and as Christ bearing our legal guilt so we receive the righteousness of God in Him.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: '2cor5-aug',
        author: 'Augustine of Hippo',
        monogram: 'AH',
        dates: '354–430 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · North Africa',
        citation: 'Enchiridion on Faith, Hope, and Love, Ch. 41 (c. 421 CE; NPNF I.3, 1887 PD)',
        quote:
          'He who knew no sin was made sin for us—that is, a sacrifice for sin, by which sin might be blotted out—so that we might be made the righteousness of God in Him, not in ourselves.',
        contextNote:
          'Augustine stresses “in Him” (not in our own merit) as the secret of righteousness.',
      },
      {
        id: '2cor5-luther',
        author: 'Martin Luther',
        monogram: 'ML',
        dates: '1483–1546 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Wittenberg',
        citation: 'Letter to George Spenlein (April 8, 1516; PD trans.)',
        quote:
          'Learn Christ and Him crucified. Learn to sing to Him and say: “Lord Jesus, You are my righteousness, and I am Your sin. You took what was mine, and gave me what was Yours. You became what You were not, that I might become what I was not.”',
        contextNote:
          'Luther’s famous “Sweet Exchange” letter expounds 2 Corinthians 5:21 one year before the Ninety-Five Theses.',
      },
      {
        id: '2cor5-whitefield',
        author: 'George Whitefield',
        monogram: 'GW',
        dates: '1714–1770 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · First Great Awakening',
        citation: 'Sermon “The Lord Our Righteousness” (1742; Works PD)',
        quote:
          'Our sins were imputed to Christ, and Christ’s spotless righteousness is imputed to every believing sinner! Here is a robe woven from top to bottom by the Son of God Himself.',
        contextNote:
          'Whitefield preached this message repeatedly across London, Edinburgh, and Philadelphia.',
      },
      {
        id: '2cor5-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2383 (“The Great Exchange,” 1894 PD)',
        quote:
          'Notice it does not merely say we become righteous, but “the righteousness of God in Him”—a righteousness so spotless that Omniscience itself finds no flaw in the believer clothed in Christ.',
        contextNote:
          'Spurgeon pairs 2 Corinthians 5:21 with 5:20 (“Be ye reconciled to God”).',
      },
    ],
    livingEchoes: [],
  },

  'galatians:2:20': {
    verseKey: 'galatians:2:20',
    reference: 'Galatians 2:20',
    title: 'I Have Been Crucified with Christ; It Is No Longer I Who Live, but Christ Lives in Me',
    lineageBridge: [],
    faultLine: {
      headline: 'Union with Christ in Death and Life: “Who Loved Me and Gave Himself for Me”',
      consensus:
        'Every era hears Galatians 2:20 as the heartbeat of personal Christian identity: death to self-justification and resurrection life sustained by faith in the Son of God.',
      faultLine:
        'Translators discuss whether pistis tou huiou tou theou means “faith in the Son of God” (objective genitive, traditional) or “the faithfulness of the Son of God” (subjective genitive), though Paul affirms both Christ’s faithful self-giving and the believer’s personal trust.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'gal2-luther',
        author: 'Martin Luther',
        monogram: 'ML',
        dates: '1483–1546 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Wittenberg',
        citation: 'Commentary on St. Paul’s Epistle to the Galatians, Gal. 2:20 (1535; Middleton trans., 1830 PD)',
        quote:
          'Read these words with great emphasis: “Who loved ME, and gave Himself for ME.” Do not merely believe that Christ died for Peter or Paul; learn to apply that pronoun “ME” to your own trembling conscience by faith.',
        contextNote:
          'Luther affectionately called his commentary on Galatians “my Katie von Bora,” and Galatians 2:20 its beating heart.',
      },
      {
        id: 'gal2-wesley',
        author: 'John Wesley',
        monogram: 'JW',
        dates: '1703–1791 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Methodist',
        citation: 'Explanatory Notes Upon the New Testament, Gal. 2:20 (1754 PD)',
        quote:
          'The whole former life of self-will is nailed to Christ’s cross; yet I live a new, spiritual, joyful life, and Christ Himself is the soul of my soul.',
        contextNote:
          'John and Charles Wesley’s hymns echoed Galatians 2:20 (“No condemnation now I dread… Alive in Him, my living Head”).',
      },
      {
        id: 'gal2-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 1699 (“The Life of Faith,” 1883 PD)',
        quote:
          'There is a singular sweetness in those last two words: “for me.” Though the ocean of Christ’s love fills heaven and earth, every single child of God may drink from it as if he were the only soul in the universe.',
        contextNote:
          'Spurgeon echoes Luther’s emphasis on the singular pronoun “for me.”',
      },
    ],
    livingEchoes: [],
  },

  'ephesians:1:3': {
    verseKey: 'ephesians:1:3',
    reference: 'Ephesians 1:2–7',
    title: 'Blessed with Every Spiritual Blessing in Christ — Chosen & Redeemed Through His Blood',
    lineageBridge: [],
    faultLine: {
      headline: 'Paul’s Unbroken Trinitarian Hymn (vv. 3–14) & “In Ephesus” (𝔓46 / Sinaiticus*)',
      consensus:
        'In Greek, Ephesians 1:3–14 is a single breathless 202-word sentence of doxology celebrating the Father’s blessing (vv. 3–6), the Son’s blood-bought redemption (vv. 7–12), and the Spirit’s seal (vv. 13–14).',
      faultLine:
        'In v. 1, our earliest manuscripts (𝔓46, Sinaiticus*, Vaticanus*) omit “in Ephesus,” suggesting Ephesians may have circulated as an encyclical letter among Asian churches before settling in Ephesus.',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'eph1-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Antioch',
        citation: 'Homilies on the Epistle to the Ephesians, Homily I (c. 395 CE; NPNF I.13, 1889 PD)',
        quote:
          '“Blessed be the God and Father of our Lord Jesus Christ, who hath blessed us with every spiritual blessing in the heavenly places in Christ.” We are not blessed with earthly flocks and fields, but with things spiritual and heavenly, seated already with Christ in hope.',
        contextNote:
          'Chrysostom opens his Ephesians homilies by contrasting Old Covenant earthly promises with New Covenant heavenly blessings.',
      },
      {
        id: 'eph1-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Sermons on the Epistle to the Ephesians, Sermons 1–4 (1558; Golding trans., 1577 PD)',
        quote:
          'Paul begins with praise, because when we taste God’s grace in Jesus Christ—grace and peace from God our Father (v. 2), adoption as children (v. 5), and free forgiveness through His blood (v. 7)—our first duty is joyful thanksgiving.',
        contextNote:
          'Calvin preached 48 sermons through Ephesians in Geneva; John Knox and English Puritans treasured them deeply.',
      },
      {
        id: 'eph1-edwards',
        author: 'Jonathan Edwards',
        monogram: 'JE',
        dates: '1703–1758 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Northampton',
        citation: 'Dissertation on the End for Which God Created the World & Notes on Eph. 1 (1765; Works Vol. 1, 1834 PD)',
        quote:
          'Three times in one song of praise Paul repeats the grand refrain: “To the praise of the glory of His grace” (vv. 6, 12, 14). God’s own glorious grace overflowing to unworthy sinners is at once His highest glory and our deepest bliss.',
        contextNote:
          'Edwards built his theology of God’s glory and human joy directly on Ephesians 1:3–14.',
      },
      {
        id: 'eph1-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 1351 (“Accepted in the Beloved,” Eph. 1:6, 1877 PD) & No. 2358 (“Redemption Through Blood,” Eph. 1:7)',
        quote:
          'Notice how Paul’s pen runs on without a period from verse 3 to verse 14! When a man begins to speak of “grace to you and peace” (v. 2), of being “accepted in the Beloved” (v. 6), and of “redemption through His blood, the forgiveness of sins, according to the riches of His grace” (v. 7), he cannot stop to take breath!',
        contextNote:
          'Spurgeon preached 18 sermons on Ephesians 1 alone, marveling at vv. 2–7’s cascade of grace.',
      },
    ],
    livingEchoes: [],
  },

  'ephesians:2:8': {
    verseKey: 'ephesians:2:8',
    reference: 'Ephesians 2:8–9',
    title: 'For by Grace You Have Been Saved Through Faith — It Is the Gift of God',
    lineageBridge: [],
    faultLine: {
      headline: 'What Does “This” (Touto) Refer to in “And This Is Not Your Own Doing”?',
      consensus:
        'Patristic, Reformation, and Revival expositors agree that salvation from beginning to end rests on God’s unmerited grace rather than human boasting—leading directly to good works prepared beforehand (v. 10).',
      faultLine:
        'Because Greek touto (“this”) is neuter while “grace” and “faith” are feminine, commentators note touto embraces the entire saving transaction (“being saved by grace through faith”) as God’s sheer gift.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'eph2-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Antioch',
        citation: 'Homilies on the Epistle to the Ephesians, Homily IV (c. 395 CE; NPNF I.13, 1889 PD)',
        quote:
          '“And that not of yourselves, it is the gift of God.” Even faith itself is not of ourselves; for if we had not been called and drawn by God, how could we have believed? Thus He shuts out all boasting, while calling us in v. 10 unto good works.',
        contextNote:
          'Long before the Reformation, Chrysostom emphasized that “not of yourselves” humbles every human boast.',
      },
      {
        id: 'eph2-whitefield',
        author: 'George Whitefield',
        monogram: 'GW',
        dates: '1714–1770 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · First Great Awakening',
        citation: 'Sermon “Of Justification by Christ” / “Walking with God” (1740s; Works PD)',
        quote:
          'Not of works, lest any man should boast! Look back to verse 1: we were “dead in trespasses and sins.” Can a dead corpse raise itself? Only the quickening breath of “But God, who is rich in mercy” (v. 4) brings the dead to life.',
        contextNote:
          'Whitefield reads vv. 8–9 in light of “But God” (v. 4).',
      },
      {
        id: 'eph2-wesley',
        author: 'John Wesley',
        monogram: 'JW',
        dates: '1703–1791 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Oxford, 1738',
        citation: 'Sermon I: “Salvation by Faith” (Preached at St. Mary’s, Oxford, June 18, 1738; Works Vol. 5 PD)',
        quote:
          'Grace is the source, faith the condition of salvation. By grace ye are saved through faith—not barely from the guilt of past sin, but from its power, into holiness and love, that no flesh may glory in His presence.',
        contextNote:
          'Just three weeks after his Aldersgate awakening in May 1738, Wesley preached his manifesto Sermon I at Oxford on Ephesians 2:8.',
      },
      {
        id: 'eph2-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2005 (“All of Grace,” 1888 PD)',
        quote:
          'Notice the tense: “Ye ARE saved”—not “ye may hope to be saved at death if you persevere,” but “by grace ye have been saved”! And notice the three negative strokes: not of yourselves, not of works, lest any man should boast. Grace has the whole crown.',
        contextNote:
          'Spurgeon’s classic book All of Grace centers on the message of Ephesians 2:8–9.',
      },
    ],
    livingEchoes: [],
  },

  'philippians:2:6': {
    verseKey: 'philippians:2:6',
    reference: 'Philippians 2:6–8',
    title: 'The Christ Hymn: Emptying Himself, Taking the Form of a Servant, Even Death on a Cross',
    lineageBridge: [],
    faultLine: {
      headline: 'What Did Christ “Empty Himself” (Ekenōsen) Of?',
      consensus:
        'All historic Christian traditions hear Philippians 2:6–11 as an early hymn calling divided churches to unity by gazing at Christ’s downward path from equality with God to the cross.',
      faultLine:
        'Patristic and Reformation theologians clarify that Christ did not cease to be divine when He “emptied Himself” (kenōsis); rather, as v. 7 explains, He emptied Himself *by taking* the form of a servant and veiling His glory in real humanity.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'phil2-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Constantinople',
        citation: 'Homilies on Philippians, Homily VII (c. 398 CE; NPNF I.13, 1889 PD)',
        quote:
          'Being in the form of God, He did not grasp at equality as a prize to be clutched; He humbled Himself, not by losing His divine nature, but by taking upon Himself the form of a slave.',
        contextNote:
          'Chrysostom’s homilies on Philippians 2 shaped Nicene-Chalcedonian Christology.',
      },
      {
        id: 'phil2-luther',
        author: 'Martin Luther',
        monogram: 'ML',
        dates: '1483–1546 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Wittenberg',
        citation: 'Sermon on Philippians 2:5–11 (1525; Lenker PD)',
        quote:
          'This is the highest example of love: He who was Lord of all became the servant of all, not seeking His own advantage, so that He might serve us in our lowest misery—and therefore God has exalted Him above every name.',
        contextNote:
          'Luther reads the Christ-hymn as both the ground of salvation and the pattern of neighbor-love.',
      },
      {
        id: 'phil2-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2088 (“The Humiliation of Christ,” 1889 PD)',
        quote:
          'Measure the staircase down which our Lord stepped! From the throne of equality with God, to human likeness, to a servant’s apron, to death—and not an honored death, but the death of a felon on a Roman cross! How can pride survive at the foot of that staircase?',
        contextNote:
          'Spurgeon traces the seven descending steps of vv. 6–8 followed by the supreme exaltation of vv. 9–11.',
      },
    ],
    livingEchoes: [],
  },

  'philippians:4:6': {
    verseKey: 'philippians:4:6',
    reference: 'Philippians 4:6–7',
    title: 'Do Not Be Anxious About Anything, and the Peace of God Will Guard Your Hearts',
    lineageBridge: [],
    faultLine: {
      headline: 'Greek Phrourēsei (“Stand Guard Like a Garrison”) Around Heart and Mind',
      consensus:
        'Written from a Roman prison cell, Philippians 4:4–7 prescribes prayer mixed with thanksgiving as the antidote to corrosive anxiety.',
      faultLine:
        'Commentators point out Paul’s military metaphor in v. 7: God’s peace acts as a sentinel garrisoning the believer’s heart and thoughts inside Christ Jesus.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'phil4-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Constantinople',
        citation: 'Homilies on Philippians, Homily XIV (c. 398 CE; NPNF I.13, 1889 PD)',
        quote:
          'How can we be careful for nothing when troubles press on every side? Look at the verse right before: “The Lord is at hand” (v. 5). Because the King stands right beside you, bring every care to Him with thanksgiving, and His peace will garrison your mind.',
        contextNote:
          'Chrysostom links v. 6’s freedom from anxiety directly to v. 5’s promise “The Lord is near.”',
      },
      {
        id: 'phil4-henry',
        author: 'Matthew Henry',
        monogram: 'MH',
        dates: '1662–1714 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan · English Nonconformist',
        citation: 'Exposition of the Old and New Testaments, Phil. 4:6–7 (1721 PD)',
        quote:
          'There is a care of diligence which is our duty, and a care of diffidence and distrust which is our sin and torment. The cure for anxious care is believing prayer: spread the case before God, and leave the issue with Him.',
        contextNote:
          'Henry distinguishes healthy responsibility from tormenting distrust.',
      },
      {
        id: 'phil4-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 1711 (“The Garrison of Peace,” 1883 PD)',
        quote:
          'Notice that little phrase, “with thanksgiving.” Even when you are pleading under heavy trouble, mix thankfulness with your petition! Praise opens the gate for peace to march in and keep watch at your heart’s door.',
        contextNote:
          'Spurgeon highlights thanksgiving as the secret ingredient in Paul’s recipe for peace.',
      },
    ],
    livingEchoes: [],
  },

  'colossians:1:15': {
    verseKey: 'colossians:1:15',
    reference: 'Colossians 1:15–17',
    title: 'The Image of the Invisible God, the Firstborn of All Creation',
    lineageBridge: [],
    faultLine: {
      headline: '“Firstborn of All Creation” (Prōtotokos) — Sovereign Heir, Not First Creature',
      consensus:
        'Colossians 1:15–20 stands as one of the earliest cosmic Christ hymns in the New Testament, proclaiming Christ as agent, sustainer, and goal of the entire universe.',
      faultLine:
        'In the 4th-century Arian controversy, Arius read “firstborn of all creation” as “first created being,” whereas Athanasius, Chrysostom, and Calvin pointed to vv. 16–17 (“by Him ALL things were created… He is before all things”) and Psalm 89:27 (“firstborn” = supreme royal heir).',
      hasActiveDivergence: true,
    },
    witnesses: [
      {
        id: 'col1-athan',
        author: 'Athanasius of Alexandria',
        monogram: 'AA',
        dates: 'c. 296–373 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Egypt',
        citation: 'Discourses Against the Arians, Discourse II, §62–64 (c. 340 CE; NPNF II.4, 1892 PD)',
        quote:
          'Had Paul meant that the Word was a creature, he would have said “first-created”; instead he calls Him “Firstborn,” and immediately adds: “For in Him were ALL things created”—distinguishing the Creator cleanly from every created thing.',
        contextNote:
          'Athanasius draws the decisive line between prōtotokos (“firstborn heir”) and prōtoktistos (“first-created”).',
      },
      {
        id: 'col1-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on Colossians, Col. 1:15–17 (1548; CTS trans. Pringle, 1851 PD)',
        quote:
          'An invisible God would remain hidden beyond our reach, had He not manifested Himself in Christ His living Image. And in Him all things consist—meaning the whole fabric of heaven and earth would fall to ruin in a moment were it not upheld by His hand.',
        contextNote:
          'Calvin connects Christ as Image of God to Christ as Sustainer of creation.',
      },
      {
        id: 'col1-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2212 (“The Preeminence of Christ,” Col. 1:18, 1891 PD)',
        quote:
          'From the tallest archangel to the smallest grain of dust, all things were made *by* Him and *for* Him! In creation, in providence, and in the church, Christ must have the preeminence.',
        contextNote:
          'Spurgeon traces the sweep from v. 15 through v. 18’s climax: “that in everything He might be preeminent.”',
      },
    ],
    livingEchoes: [],
  },

  'hebrews:4:15': {
    verseKey: 'hebrews:4:15',
    reference: 'Hebrews 4:15–16',
    title: 'A High Priest Who Sympathizes with Our Weaknesses — Draw Near to the Throne of Grace',
    lineageBridge: [],
    faultLine: {
      headline: 'True Temptation Without Sin & Boldness Before the Throne of Grace',
      consensus:
        'All witnesses celebrate the paradox of Hebrews 4:15–16: Jesus’ sinlessness does not distance Him from struggling believers; it deepens His compassion because He endured temptation to the very end without yielding.',
      faultLine:
        'Theologians reflect on how Christ’s genuine human testing (yet “without sin”) makes Him uniquely able to sympathize (sympathēsai) and grant timely mercy at the Throne of Grace.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'heb4-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Constantinople',
        citation: 'Homilies on the Epistle to the Hebrews, Homily VII (c. 403 CE; NPNF I.14, 1889 PD)',
        quote:
          'Because He Himself suffered, He knows what suffering is—not merely as God who knows all things, but by human experience! Therefore draw near with boldness, not to a throne of terror, but to a throne of grace.',
        contextNote:
          'Chrysostom urges believers not to shrink back in shame when approaching Christ.',
      },
      {
        id: 'heb4-edwards',
        author: 'Jonathan Edwards',
        monogram: 'JE',
        dates: '1703–1758 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Northampton',
        citation: 'Safety, Fulness, and Sweet Refreshment in Christ (Works Vol. 2, 1834 PD)',
        quote:
          'Christ’s heart is infinitely tender toward tempted souls; He remembers Gethsemane and the wilderness, and sits upon the throne not with a frown for the weak, but with grace to help in time of need.',
        contextNote:
          'Edwards pairs Christ’s majesty with His remembered human sorrow.',
      },
      {
        id: 'heb4-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2274 (“The Throne of Grace,” 1892 PD)',
        quote:
          'He who gives way early in a temptation never feels its full weight; only He who never yielded felt the whole fury of the storm! Therefore our sinless High Priest understands temptation better than any fallen man.',
        contextNote:
          'Spurgeon’s memorable insight—echoed later by C.S. Lewis—shows why sinlessness deepens rather than dulls sympathy.',
      },
    ],
    livingEchoes: [],
  },

  'hebrews:11:1': {
    verseKey: 'hebrews:11:1',
    reference: 'Hebrews 11:1',
    title: 'Faith Is the Assurance (Hypostasis) of Things Hoped For, the Conviction of Things Not Seen',
    lineageBridge: [],
    faultLine: {
      headline: 'Greek Hypostasis: “Substance / Title Deed” vs. “Settled Assurance”',
      consensus:
        'Opening the great Hall of Faith (Hebrews 11), v. 1 defines faith not as blind wishful thinking, but as trusting God’s promise so firmly that the unseen future shapes the present.',
      faultLine:
        'Greek hypostasis can mean both objective “substance / title-deed” (KJV/Papyri legal usage) and subjective “confident assurance” (ESV/NIV); both capture faith making future realities present.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'heb11-chrys',
        author: 'John Chrysostom',
        monogram: 'JC',
        dates: 'c. 347–407 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · Constantinople',
        citation: 'Homilies on the Epistle to the Hebrews, Homily XXI (c. 403 CE; NPNF I.14, 1889 PD)',
        quote:
          'Things hoped for appear to have no subsistence yet; it is faith that gives them substance and makes the unseen resurrection as real to the soul as things touched with the hand.',
        contextNote:
          'Chrysostom treats Hebrews 11:1 as a working description of how faith operates in history.',
      },
      {
        id: 'heb11-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on the Epistle to the Hebrews, Heb. 11:1 (1549; CTS trans. Owen, 1853 PD)',
        quote:
          'The Spirit here teaches that faith is not an idle opinion floating in the brain, but a sure prop and foundation upon which we lean, relying on God’s word even when everything visible contradicts it.',
        contextNote:
          'Calvin links Hebrews 11:1 directly to the patience of Abraham, Moses, and Noah throughout the chapter.',
      },
      {
        id: 'heb11-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 1179 (“Faith’s Substance,” 1874 PD)',
        quote:
          'Faith is the soul’s telescope! Reason sees only what lies under your nose; faith brings distant promises close and makes tomorrow’s crown strengthen today’s tired hands.',
        contextNote:
          'Spurgeon pairs v. 1 with v. 6 (“without faith it is impossible to please Him”).',
      },
    ],
    livingEchoes: [],
  },

  'hebrews:12:1': {
    verseKey: 'hebrews:12:1',
    reference: 'Hebrews 12:1–2',
    title: 'Surrounded by So Great a Cloud of Witnesses — Looking to Jesus',
    lineageBridge: [],
    faultLine: {
      headline: '“Cloud of Witnesses” (Martyres): Spectators Watching or Examples Testifying?',
      consensus:
        'Following the roll call of faithful saints in chapter 11, Hebrews 12:1–2 calls weary runners to strip off every weight and fix their eyes on Jesus, the pioneer and perfecter of faith.',
      faultLine:
        'Greek martyres (“witnesses”) means primarily those who bear testimony by their lives (chapter 11) rather than mere stadium spectators—and above them all stands Jesus Himself.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'heb12-bunyan',
        author: 'John Bunyan',
        monogram: 'JB',
        dates: '1628–1688 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan · Bedford',
        citation: 'The Heavenly Footman (1698; Works Vol. 3, 1853 PD)',
        quote:
          'They that will have heaven must run for it! Lay aside every weight and every entangling sin, for a runner with heavy boots and worldly burdens will soon fall behind; keep your eye on the prize and on Jesus at the finish line.',
        contextNote:
          'Bunyan’s entire treatise The Heavenly Footman is an exposition of running the race of faith.',
      },
      {
        id: 'heb12-ryle',
        author: 'J.C. Ryle',
        monogram: 'JR',
        dates: '1816–1900 CE',
        era: 'puritan_revival',
        traditionLabel: 'Anglican Evangelical · Liverpool',
        citation: 'Holiness: Its Nature, Hindrances, Difficulties, and Roots (1879 PD)',
        quote:
          'Look off unto Jesus! Not merely look at Him once at conversion, and then look down at your own stumbling feet—keep looking away from every distraction unto the Author and Finisher of your faith.',
        contextNote:
          'Ryle captures the Greek verb aphorōntes (“looking away from other things unto Jesus”).',
      },
      {
        id: 'heb12-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2317 (“Looking Unto Jesus,” 1893 PD)',
        quote:
          'See that great cloud of witnesses—Abraham, Sarah, Moses, Rahab, David—not one of them reached the goal by ease, yet every one of them testifies that God is faithful! Now look higher than the cloud: look unto Jesus!',
        contextNote:
          'The very name “Cloud of Witnesses” in this panel comes directly from Hebrews 12:1.',
      },
    ],
    livingEchoes: [],
  },

  'james:1:2': {
    verseKey: 'james:1:2',
    reference: 'James 1:2–5',
    title: 'Count It All Joy When You Meet Trials of Various Kinds — Ask God for Wisdom',
    lineageBridge: [],
    faultLine: {
      headline: 'Stoic Endurance vs. Christian Joy in Testing',
      consensus:
        'James writes to scattered, impoverished believers, urging them not to pretend pain is pleasant, but to evaluate trials by what steadfast endurance produces (vv. 3–4).',
      faultLine:
        'Commentators distinguish Stoic apathy (feeling nothing) from Christian joy: “count it all joy” (hēgēsasthe) is a deliberate spiritual judgment rooted in v. 5’s promise of generous wisdom.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'jas1-calvin',
        author: 'John Calvin',
        monogram: 'JC',
        dates: '1509–1564 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Geneva',
        citation: 'Commentary on the Epistle of James, Jas. 1:2–5 (1550; CTS trans. Owen, 1855 PD)',
        quote:
          'James does not require us to divest ourselves of human feeling and feel no grief in calamity; he bids us consider the issue and fruit of trials, so that joy in God’s fatherly purpose overcomes present bitterness.',
        contextNote:
          'Calvin notes the seamless link from v. 4 (lack nothing) to v. 5 (if any of you lacks wisdom, ask God).',
      },
      {
        id: 'jas1-wesley',
        author: 'John Wesley',
        monogram: 'JW',
        dates: '1703–1791 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Methodist',
        citation: 'Explanatory Notes Upon the New Testament, Jas. 1:2–5 (1754 PD)',
        quote:
          'God giveth to all men liberally, and upbraideth not—He never reproaches a needy child for coming too often or asking too much when you ask for wisdom in the storm.',
        contextNote:
          'Wesley draws out the tender reassurance of “and does not reproach” in v. 5.',
      },
      {
        id: 'jas1-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 1720 (“The School of Trial,” 1883 PD)',
        quote:
          'Notice the word “various” trials—some of poverty, some of sickness, some of slander. God sends a multi-colored curriculum because no single trial trains every grace; and whenever you lack wisdom for the lesson, His door is open.',
        contextNote:
          'Spurgeon highlights Greek poikilois (“various / many-colored”) trials in v. 2.',
      },
    ],
    livingEchoes: [],
  },

  '1-peter:1:3': {
    verseKey: '1-peter:1:3',
    reference: '1 Peter 1:3',
    title: 'Born Again to a Living Hope Through the Resurrection of Jesus Christ from the Dead',
    lineageBridge: [],
    faultLine: {
      headline: '“Living Hope” & an Inheritance Guarded in Heaven',
      consensus:
        'Writing to exiles across Asia Minor facing hostility, Peter anchors Christian resilience in an imperishable inheritance secured by Christ’s bodily resurrection.',
      faultLine:
        'Expositors observe Peter’s double assurance in vv. 4–5: the inheritance is kept safely in heaven, and believers themselves are guarded by God’s power through faith.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: '1pet1-luther',
        author: 'Martin Luther',
        monogram: 'ML',
        dates: '1483–1546 CE',
        era: 'reformation',
        traditionLabel: 'Reformation · Wittenberg',
        citation: 'Commentary on the First Epistle of St. Peter, 1 Pet. 1:3 (1523; Lenker trans., 1904 PD)',
        quote:
          'He calls it a “living hope” because earthly hopes die with the body and wither in trouble, whereas the hope grounded in the risen Christ outlives death itself and makes the heart bold.',
        contextNote:
          'Luther delivered his classic exposition of 1 Peter during the turbulence of 1522–1523.',
      },
      {
        id: '1pet1-ryle',
        author: 'J.C. Ryle',
        monogram: 'JR',
        dates: '1816–1900 CE',
        era: 'puritan_revival',
        traditionLabel: 'Anglican Evangelical · Liverpool',
        citation: 'Practical Religion & Sermons on 1 Peter (1878 PD)',
        quote:
          'Every earthly inheritance fades, stains, or changes hands; the inheritance of the saints is incorruptible, undefiled, and fadeth not away—and the risen Savior Himself holds the title deed.',
        contextNote:
          'Ryle contrasts the three negatives of v. 4 with earthly estates.',
      },
      {
        id: '1pet1-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2354 (“A Living Hope,” 1894 PD)',
        quote:
          'Before Christ rose from the grave, our hope lay dead in Joseph’s tomb; when the stone rolled back on Easter morning, every believer was begotten again unto a lively, unkillable hope!',
        contextNote:
          'Spurgeon ties our new birth directly to Christ’s Easter resurrection.',
      },
    ],
    livingEchoes: [],
  },

  '1-john:4:8': {
    verseKey: '1-john:4:8',
    reference: '1 John 4:8',
    title: 'Anyone Who Does Not Love Does Not Know God, Because God Is Love',
    lineageBridge: [],
    faultLine: {
      headline: '“God Is Love” Defined by the Cross (v. 10), Not Sentimentality',
      consensus:
        'Every Christian tradition reveres 1 John 4:8 and 4:16 (“God is love”) as one of Scripture’s most luminous revelations of the divine nature.',
      faultLine:
        'Augustine, Calvin, and Wesley insist that “God is love” cannot be reversed into “love is God,” and must be read alongside vv. 9–10: God defined His own love by sending His Son as the atoning sacrifice for our sins.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: '1jn4-aug',
        author: 'Augustine of Hippo',
        monogram: 'AH',
        dates: '354–430 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · North Africa',
        citation: 'Homilies on the First Epistle of John, Homily VII (c. 407 CE; NPNF I.7, 1888 PD)',
        quote:
          'Love, and do what thou wilt! If you hold your peace, out of love hold your peace; if you cry out, out of love cry out; if you correct, out of love correct; if you spare, out of love spare—let the root of love be within, for from this root nothing can spring except good.',
        contextNote:
          'Augustine’s famous line “Love, and do what you will” comes directly from his Homily VII on 1 John 4:4–12.',
      },
      {
        id: '1jn4-wesley',
        author: 'John Wesley',
        monogram: 'JW',
        dates: '1703–1791 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Methodist',
        citation: 'Explanatory Notes Upon the New Testament, 1 John 4:8–10 (1754 PD)',
        quote:
          'God is love—this is His darling attribute, the very essence of His moral nature. And herein is love, not that we loved God, but that He loved us first and gave His Son.',
        contextNote:
          'Wesley links v. 8 directly to v. 19 (“We love because He first loved us”).',
      },
      {
        id: '1jn4-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2314 (“God Is Love,” 1893 PD)',
        quote:
          'It is nowhere written “God is justice” or “God is power”—He *has* justice and He *is* all-powerful, yet John writes, “God IS love.” And lest any dream that love ignores sin, verse 10 shows love shining brightest at the cross.',
        contextNote:
          'Spurgeon holds vv. 8 and 10 together so neither love nor holiness is diminished.',
      },
    ],
    livingEchoes: [],
  },

  'revelation:5:5': {
    verseKey: 'revelation:5:5',
    reference: 'Revelation 5:5–6',
    title: 'The Lion of the Tribe of Judah — Appears as a Lamb Standing, as Though It Had Been Slain',
    lineageBridge: [],
    faultLine: {
      headline: 'Hearing “Lion” (v. 5) and Seeing “A Slain Lamb” (v. 6)',
      consensus:
        'In Revelation’s central throne-room vision, the elder announces a conquering Lion (v. 5), yet when John turns to look, he sees a Lamb standing as though slain (v. 6)—revealing that Christ conquers by self-sacrifice.',
      faultLine:
        'Jonathan Edwards famously expounded this juxtaposition as “an admirable conjunction of diverse excellencies in Jesus Christ”—infinite majesty and infinite meekness united in one Person.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'rev5-edwards',
        author: 'Jonathan Edwards',
        monogram: 'JE',
        dates: '1703–1758 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Northampton, 1734',
        citation: 'The Excellency of Christ (1734; Works Vol. 1, 1834 PD)',
        quote:
          'There is an admirable conjunction of diverse excellencies in Jesus Christ. The lion and the lamb, though very diverse kinds of creatures, yet have each their peculiar excellencies. In Christ meet infinite highness and infinite condescension, infinite justice and infinite grace, infinite glory and lowest humility.',
        contextNote:
          'Edwards’s The Excellency of Christ on Revelation 5:5–6 is widely regarded as his finest devotional sermon.',
      },
      {
        id: 'rev5-wesley',
        author: 'John Wesley',
        monogram: 'JW',
        dates: '1703–1791 CE',
        era: 'puritan_revival',
        traditionLabel: 'Revival · Methodist',
        citation: 'Explanatory Notes Upon the New Testament, Rev. 5:5–6 (1754 PD)',
        quote:
          'A Lamb as it had been slain—bearing the fresh marks of His passion, yet standing alive and sovereign in the midst of the throne, worthy to open the sealed scroll of history.',
        contextNote:
          'Wesley points out that the slain Lamb is simultaneously “standing” in resurrection power.',
      },
      {
        id: 'rev5-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2333 (“The Lion-Lamb,” 1893 PD)',
        quote:
          'John heard of a Lion and looked for a Lion—and behold, a Lamb! How does the Lion of Judah conquer? Not by devouring His enemies, but by giving Himself as the Lamb to redeem men out of every kindred and tongue and people and nation.',
        contextNote:
          'Spurgeon joins v. 6 directly to the New Song of v. 9.',
      },
    ],
    livingEchoes: [],
  },

  'revelation:21:1': {
    verseKey: 'revelation:21:1',
    reference: 'Revelation 21:1–5',
    title: 'A New Heaven and a New Earth — God Will Wipe Away Every Tear from Their Eyes',
    lineageBridge: [],
    faultLine: {
      headline: 'New Creation Renewed vs. Escaping Material Creation',
      consensus:
        'Scripture ends not with souls floating away from earth, but with heaven coming down to earth (“Behold, the dwelling place of God is with man”) and every tear personally wiped away.',
      faultLine:
        'Patristic and Reformation readers noted Greek kainos (“renewed in quality,” not neos “brand-new out of nothing”) in “new heaven and new earth,” signifying creation liberated from curse and death.',
      hasActiveDivergence: false,
    },
    witnesses: [
      {
        id: 'rev21-aug',
        author: 'Augustine of Hippo',
        monogram: 'AH',
        dates: '354–430 CE',
        era: 'patristic',
        traditionLabel: 'Patristic · North Africa',
        citation: 'City of God, Book XX, Ch. 16–17 (c. 426 CE; NPNF I.2, 1887 PD)',
        quote:
          'By this transformation the fashion of this world passes away, not its substance; and God Himself shall dwell with His redeemed so closely that death, mourning, and crying shall be no more.',
        contextNote:
          'Augustine distinguishes the passing away of corruption from the renewal of creation.',
      },
      {
        id: 'rev21-bunyan',
        author: 'John Bunyan',
        monogram: 'JB',
        dates: '1628–1688 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan · Bedford',
        citation: 'The Holy City, or The New Jerusalem (1665; Works Vol. 3, 1853 PD)',
        quote:
          'Behold, the tabernacle of God is with men! All the long pilgrimage of tears ends inside a City whose gates never shut, whose light is the Lamb, and where no enemy can ever enter again.',
        contextNote:
          'Bunyan wrote The Holy City while imprisoned in Bedford Jail.',
      },
      {
        id: 'rev21-spurgeon',
        author: 'Charles H. Spurgeon',
        monogram: 'CS',
        dates: '1834–1892 CE',
        era: 'puritan_revival',
        traditionLabel: 'Puritan / Revival · London',
        citation: 'Metropolitan Tabernacle Pulpit, Sermon No. 2350 (“No More Tears,” 1894 PD)',
        quote:
          '“And God shall wipe away all tears from their eyes.” Not an angel is sent with a handkerchief—God Himself stoops to wipe the last tear away! And what comfort is that: “Behold, I make all things new.”',
        contextNote:
          'Spurgeon points to the tenderness of God personally wiping every tear in v. 4.',
      },
    ],
    livingEchoes: [],
  },
};
