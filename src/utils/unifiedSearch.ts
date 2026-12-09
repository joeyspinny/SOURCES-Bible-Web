import { getTraditionLabel } from '../constants/traditions';
import type { BookAnalysis, Manuscript } from '../types/bible';
import { BOOK_ALIAS_TO_ID, resolveBookAlias } from './commentaryRefs';

export interface DirectPassageMatch {
  book: BookAnalysis;
  chapter: number;
  verse?: number;
  label: string;
}

export function normalizeUnifiedSearchText(value: string): string {
  return value
    .replace(/\u{1D513}/gu, 'p')
    .replace(/ᵠ/g, 'q')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function compactSearchText(value: string): string {
  return normalizeUnifiedSearchText(value).replace(/[^a-z0-9]/g, '');
}

/**
 * Parse direct passage or chapter references like:
 * - "John 3:16", "Isa 53:11", "Isaiah 53:11", "Eph 1:2", "Rom 8:28", "1 Tim 3:16"
 * - "1Tim 3:16", "Song of Solomon 2:1", "Isaiah 53:11-12", "Ps 23"
 */
export function parseDirectPassageQuery(
  rawQuery: string,
  books: BookAnalysis[],
  booksById: Record<string, BookAnalysis>,
): DirectPassageMatch | null {
  const trimmed = rawQuery.trim();
  if (!trimmed) return null;

  // Pattern 1: "<book> <chapter>[:.<verse>][-endVerse]" (or "<book> <chapter> <verse>")
  // Pattern 2: "<book><chapter>[:.]<verse>" (e.g. "Gen1:1", "1Tim3:16")
  const spacedMatch =
    /^([1-3]?\s*[A-Za-z][A-Za-z.\s]*?)\s+(\d{1,3})(?:[:.\s]+(\d{1,3}))?(?:\s*[-–]\s*\d{1,3})?$/.exec(
      trimmed,
    );
  const compactMatch =
    !spacedMatch
      ? /^([1-3]?\s*[A-Za-z][A-Za-z.\s]*?)(\d{1,3})[:.](\d{1,3})(?:\s*[-–]\s*\d{1,3})?$/.exec(
          trimmed,
        )
      : null;

  const match = spacedMatch ?? compactMatch;
  if (!match) return null;

  const rawBook = match[1].trim().replace(/\.+$/, '');
  const chapter = Number.parseInt(match[2], 10);
  const verse = match[3] ? Number.parseInt(match[3], 10) : undefined;

  if (!Number.isFinite(chapter) || chapter < 1) return null;
  if (verse !== undefined && (!Number.isFinite(verse) || verse < 1 || verse > 176)) {
    return null;
  }

  let bookId = resolveBookAlias(rawBook);

  // Also try compact alias matching (e.g. "1tim" or "1cor")
  if (!bookId) {
    const compactBook = rawBook.toLowerCase().replace(/\s+/g, '');
    bookId = BOOK_ALIAS_TO_ID[compactBook] ?? null;
  }

  // Fallback: prefix match on full book name when rawBook has >= 3 chars (e.g. "Ephes 1:2")
  if (!bookId && rawBook.length >= 3) {
    const normRaw = normalizeUnifiedSearchText(rawBook);
    const prefixCandidates = books.filter(
      (b) =>
        normalizeUnifiedSearchText(b.name).startsWith(normRaw) ||
        normalizeUnifiedSearchText(b.abbreviation).startsWith(normRaw),
    );
    if (prefixCandidates.length === 1) {
      bookId = prefixCandidates[0].id;
    }
  }

  if (!bookId) return null;
  const book = booksById[bookId];
  if (!book || chapter > book.chapterCount) return null;

  return {
    book,
    chapter,
    verse,
    label: verse !== undefined ? `${book.name} ${chapter}:${verse}` : `${book.name} ${chapter}`,
  };
}

export function searchBooks(rawQuery: string, books: BookAnalysis[], limit = 5): BookAnalysis[] {
  const q = normalizeUnifiedSearchText(rawQuery.trim());
  if (!q) return [];
  const qCompact = compactSearchText(q);
  const aliasId = resolveBookAlias(q) ?? (qCompact ? BOOK_ALIAS_TO_ID[qCompact] ?? null : null);

  const scored: Array<{ book: BookAnalysis; score: number }> = [];

  for (const book of books) {
    const nameNorm = normalizeUnifiedSearchText(book.name);
    const abbrNorm = normalizeUnifiedSearchText(book.abbreviation);
    const idNorm = normalizeUnifiedSearchText(book.id);
    const catNorm = normalizeUnifiedSearchText(book.category);
    const nameCompact = compactSearchText(book.name);

    let score = 0;
    if (aliasId === book.id || nameNorm === q || idNorm === q || abbrNorm === q) {
      score = 100;
    } else if (nameNorm.startsWith(q) || abbrNorm.startsWith(q) || (qCompact && nameCompact.startsWith(qCompact))) {
      score = 80;
    } else if (
      nameNorm
        .split(/\s+/)
        .some((word) => word.startsWith(q))
    ) {
      score = 65;
    } else if (
      nameNorm.includes(q) ||
      abbrNorm.includes(q) ||
      idNorm.includes(q) ||
      (qCompact.length >= 2 && nameCompact.includes(qCompact))
    ) {
      score = 45;
    } else if (q.length >= 3 && catNorm.includes(q)) {
      score = 25;
    }

    if (score > 0) {
      scored.push({ book, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.book.order - b.book.order;
  });

  return scored.slice(0, limit).map((s) => s.book);
}

export function searchManuscripts(
  rawQuery: string,
  manuscripts: Manuscript[],
  limit = 5,
): Manuscript[] {
  const q = normalizeUnifiedSearchText(rawQuery.trim());
  if (!q) return [];
  const qCompact = compactSearchText(q);

  const scored: Array<{ ms: Manuscript; score: number }> = [];

  for (const ms of manuscripts) {
    const idNorm = normalizeUnifiedSearchText(ms.id);
    const nameNorm = normalizeUnifiedSearchText(ms.name);
    const sigNorm = normalizeUnifiedSearchText(ms.siglum);
    const sigCompact = compactSearchText(ms.siglum);
    const idCompact = compactSearchText(ms.id);
    const nameCompact = compactSearchText(ms.name);
    const tradNorm = normalizeUnifiedSearchText(getTraditionLabel(ms.tradition));
    const locNorm = normalizeUnifiedSearchText(ms.discoveryLocation);
    const langNorm = normalizeUnifiedSearchText(ms.language);

    let score = 0;
    if (
      idNorm === q ||
      sigNorm === q ||
      nameNorm === q ||
      (qCompact && (idCompact === qCompact || sigCompact === qCompact))
    ) {
      score = 100;
    } else if (
      sigNorm.startsWith(q) ||
      idNorm.startsWith(q) ||
      (qCompact.length >= 2 && (sigCompact.startsWith(qCompact) || idCompact.startsWith(qCompact)))
    ) {
      score = 86;
    } else if (
      nameNorm.startsWith(q) ||
      nameNorm.split(/[\s(/-]+/).some((part) => part.startsWith(q))
    ) {
      score = 74;
    } else if (
      sigNorm.includes(q) ||
      (qCompact.length >= 2 && (sigCompact.includes(qCompact) || idCompact.includes(qCompact))) ||
      nameNorm.includes(q) ||
      (qCompact.length >= 3 && nameCompact.includes(qCompact))
    ) {
      score = 56;
    } else if (
      (q.length >= 3 && (tradNorm.includes(q) || locNorm.includes(q) || langNorm.includes(q)))
    ) {
      score = 35;
    }

    if (score > 0) {
      scored.push({ ms, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.ms.ageYears2026 - a.ms.ageYears2026;
  });

  return scored.slice(0, limit).map((s) => s.ms);
}
