import type { SpixDocument } from '../types/spix';

export function validateSpix(doc: SpixDocument): string[];

export function exportW3CWebAnnotation(
  doc: SpixDocument,
  baseUri?: string,
): Record<string, unknown>;

export function exportScriptureBurrito(doc: SpixDocument): Record<string, unknown>;

export function exportTeiXml(doc: SpixDocument): string;

export function exportAll(
  doc: SpixDocument,
  baseUri?: string,
): {
  w3c: Record<string, unknown>;
  burrito: Record<string, unknown>;
  tei: string;
  w3cText: string;
  burritoText: string;
  teiText: string;
};

export function downloadExport(
  filename: string,
  content: string,
  mimeType?: string,
): void;
