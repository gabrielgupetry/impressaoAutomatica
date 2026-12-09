import { sheetsForPageCount } from './layout';

export type FileStatus = 'lendo' | 'ok' | 'erro';

export interface FileEntry {
  id: string;
  name: string;
  size: number;
  lastModified: number;
  status: FileStatus;
  pageCount?: number;
  problem?: string;
}

/** Compatível com File. */
export interface IncomingFile {
  name: string;
  size: number;
  lastModified: number;
  type: string;
}

const NOT_PDF = 'Não é um arquivo PDF';

function isPdf(file: IncomingFile): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
}

function sameFile(a: { name: string; size: number; lastModified: number }, b: IncomingFile): boolean {
  return a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
}

export function addFiles(
  entries: FileEntry[],
  incoming: IncomingFile[],
  newId: () => string,
): { entries: FileEntry[]; added: FileEntry[] } {
  const result = [...entries];
  const added: FileEntry[] = [];
  for (const file of incoming) {
    if (result.some((e) => sameFile(e, file))) continue;
    const base = { id: newId(), name: file.name, size: file.size, lastModified: file.lastModified };
    if (isPdf(file)) {
      const entry: FileEntry = { ...base, status: 'lendo' };
      result.push(entry);
      added.push(entry);
    } else {
      result.push({ ...base, status: 'erro', problem: NOT_PDF });
    }
  }
  return { entries: result, added };
}

function update(entries: FileEntry[], id: string, patch: Partial<FileEntry>): FileEntry[] {
  return entries.map((e) => (e.id === id ? { ...e, ...patch } : e));
}

export function markLoaded(entries: FileEntry[], id: string, pageCount: number): FileEntry[] {
  return update(entries, id, { status: 'ok', pageCount, problem: undefined });
}

export function markFailed(entries: FileEntry[], id: string, problem: string): FileEntry[] {
  return update(entries, id, { status: 'erro', problem });
}

export function removeEntry(entries: FileEntry[], id: string): FileEntry[] {
  return entries.filter((e) => e.id !== id);
}

export function totalSheets(entries: FileEntry[]): number {
  return entries.reduce((sum, e) => (e.status === 'ok' ? sum + sheetsForPageCount(e.pageCount ?? 0) : sum), 0);
}

export function canPrint(entries: FileEntry[], busy: boolean): boolean {
  return !busy && entries.some((e) => e.status === 'ok') && !entries.some((e) => e.status === 'lendo');
}
