import { useMemo } from 'react';
import type { BibleDataset, BookAnalysis, Manuscript, VerseProvenance } from '../types/bible';
import { SEED_BIBLE_DATASET } from '../data/seedDataset';

const compiledModules = import.meta.glob<{ default: BibleDataset }>('../data/bibleDataset.json', {
  eager: true,
});

export interface UseBibleDataResult {
  dataset: BibleDataset;
  isUsingCompiledDataset: boolean;
  booksById: Record<string, BookAnalysis>;
  manuscriptsById: Record<string, Manuscript>;
  versesByBookId: Record<string, VerseProvenance[]>;
  versesById: Record<string, VerseProvenance>;
}

export function useBibleData(): UseBibleDataResult {
  return useMemo(() => {
    const compiledEntry = Object.values(compiledModules)[0];
    const dataset: BibleDataset = compiledEntry?.default ?? SEED_BIBLE_DATASET;
    const isUsingCompiledDataset = Boolean(compiledEntry?.default);

    const booksById: Record<string, BookAnalysis> = {};
    const orderedBooks = [...dataset.books].sort((a, b) => a.order - b.order);
    for (const book of orderedBooks) {
      booksById[book.id] = book;
    }

    const manuscriptsById: Record<string, Manuscript> = {};
    for (const ms of dataset.manuscripts) {
      manuscriptsById[ms.id] = ms;
    }

    const versesByBookId: Record<string, VerseProvenance[]> = {};
    const versesById: Record<string, VerseProvenance> = {};
    for (const verse of dataset.verseProvenances) {
      versesById[verse.id] = verse;
      if (!versesByBookId[verse.bookId]) {
        versesByBookId[verse.bookId] = [];
      }
      versesByBookId[verse.bookId].push(verse);
    }

    for (const bookId of Object.keys(versesByBookId)) {
      versesByBookId[bookId].sort((a, b) => a.chapter - b.chapter || a.verse - b.verse);
    }

    return {
      dataset: {
        ...dataset,
        books: orderedBooks,
      },
      isUsingCompiledDataset,
      booksById,
      manuscriptsById,
      versesByBookId,
      versesById,
    };
  }, []);
}
