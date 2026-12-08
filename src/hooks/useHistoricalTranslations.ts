import { useEffect, useState } from 'react';
import { fetchHelloAoChapter, getCachedLiveChapter } from '../utils/liveBibleApi';

export interface HistoricalEditionMeta {
  id: string;
  upstreamId: string;
  name: string;
  shortName: string;
  year: number;
  eraNote: string;
  license: string;
}

export interface HistoricalVerseExample {
  id: string;
  name: string;
  shortName: string;
  year: number;
  eraNote: string;
  license: string;
  text: string;
}

const HISTORICAL_LIVE_EDITIONS: HistoricalEditionMeta[] = [
  {
    id: 'kjv',
    upstreamId: 'eng_kjv',
    name: 'King James Version',
    shortName: 'KJV',
    year: 1769,
    eraNote:
      'Authorized Version (1611/1769) based on Masoretic Hebrew & Byzantine Textus Receptus before Sinaiticus, Vaticanus, or Dead Sea Scrolls were discovered.',
    license: 'Public Domain (UK Crown note)',
  },
  {
    id: 'dra',
    upstreamId: 'eng_dra',
    name: 'Douay-Rheims Bible',
    shortName: 'DRA',
    year: 1899,
    eraNote:
      'Historic English Catholic translation from Jerome’s Latin Vulgate (uses Vulgate/LXX Psalm numbering).',
    license: 'Public Domain',
  },
  {
    id: 'ylt',
    upstreamId: 'eng_ylt',
    name: "Young's Literal Translation",
    shortName: 'YLT',
    year: 1898,
    eraNote:
      'Hyper-literal 19th-century rendering preserving Hebrew & Greek verb tenses and grammatical structure.',
    license: 'Public Domain',
  },
  {
    id: 'asv',
    upstreamId: 'eng_asv',
    name: 'American Standard Version',
    shortName: 'ASV',
    year: 1901,
    eraNote:
      'First major English revision integrating 4th-century Codex Sinaiticus & Vaticanus — direct ancestor of the RSV and ESV.',
    license: 'Public Domain',
  },
];

function getCachedExamples(
  bookId: string | null | undefined,
  chapter: number | null | undefined,
  verse: number | null | undefined,
): HistoricalVerseExample[] | null {
  if (!bookId || !chapter || !verse || chapter < 1 || verse < 1) {
    return null;
  }
  const normBook = bookId.trim().toLowerCase();
  const normCh = Math.floor(chapter);
  const vKey = String(Math.floor(verse));

  const examples: HistoricalVerseExample[] = [];
  for (const ed of HISTORICAL_LIVE_EDITIONS) {
    const cached = getCachedLiveChapter(`helloao:${ed.upstreamId}`, normBook, normCh);
    if (!cached) return null;
    const text = cached.verses[vKey];
    if (typeof text === 'string' && text.trim().length > 0) {
      examples.push({
        id: ed.id,
        name: ed.name,
        shortName: ed.shortName,
        year: ed.year,
        eraNote: ed.eraNote,
        license: ed.license,
        text,
      });
    }
  }
  return examples;
}

export async function getHistoricalVerseExamples(
  bookId: string,
  chapter: number,
  verse: number,
): Promise<HistoricalVerseExample[]> {
  const normBook = bookId.trim().toLowerCase();
  const normCh = Math.floor(chapter);
  const vKey = String(Math.floor(verse));

  const settled = await Promise.allSettled(
    HISTORICAL_LIVE_EDITIONS.map(async (ed) => {
      const ch = await fetchHelloAoChapter(ed.upstreamId, normBook, normCh);
      return { ed, text: ch.verses[vKey] };
    }),
  );

  const examples: HistoricalVerseExample[] = [];
  for (const res of settled) {
    if (res.status === 'fulfilled' && res.value.text) {
      const { ed, text } = res.value;
      examples.push({
        id: ed.id,
        name: ed.name,
        shortName: ed.shortName,
        year: ed.year,
        eraNote: ed.eraNote,
        license: ed.license,
        text,
      });
    }
  }
  return examples;
}

export function useHistoricalVerseExamples(
  bookId: string | null | undefined,
  chapter: number | null | undefined,
  verse: number | null | undefined,
): {
  examples: HistoricalVerseExample[];
  loading: boolean;
  error: string | null;
} {
  const validRef =
    Boolean(bookId && bookId.trim()) &&
    typeof chapter === 'number' &&
    Number.isFinite(chapter) &&
    chapter >= 1 &&
    typeof verse === 'number' &&
    Number.isFinite(verse) &&
    verse >= 1;

  const normBookId = validRef && bookId ? bookId.trim().toLowerCase() : null;
  const normChapter = validRef && chapter ? Math.floor(chapter) : null;
  const normVerse = validRef && verse ? Math.floor(verse) : null;

  const [examples, setExamples] = useState<HistoricalVerseExample[]>(
    () => getCachedExamples(normBookId, normChapter, normVerse) ?? [],
  );
  const [loading, setLoading] = useState<boolean>(
    () => Boolean(validRef && getCachedExamples(normBookId, normChapter, normVerse) === null),
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!normBookId || normChapter === null || normVerse === null) {
      setExamples([]);
      setLoading(false);
      setError(null);
      return;
    }

    const hit = getCachedExamples(normBookId, normChapter, normVerse);
    if (hit !== null) {
      setExamples(hit);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    getHistoricalVerseExamples(normBookId, normChapter, normVerse)
      .then((list) => {
        if (!cancelled) {
          setExamples(list);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setExamples([]);
          setError(
            err instanceof Error ? err.message : 'Unable to load historical Bible translations',
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [normBookId, normChapter, normVerse]);

  return { examples, loading, error };
}
