import { describe, it, expect } from 'vitest';
import { addFiles, markLoaded, markFailed, removeEntry, totalSheets, canPrint } from '../src/fileList';

const f = (name: string, type = 'application/pdf', size = 100, lastModified = 1) => ({ name, type, size, lastModified });
const ids = () => { let i = 0; return () => `id${++i}`; };

describe('addFiles', () => {
  it('mantém a ordem e acrescenta ao fim', () => {
    const newId = ids();
    let { entries } = addFiles([], [f('a.pdf'), f('b.pdf', 'application/pdf', 200)], newId);
    ({ entries } = addFiles(entries, [f('c.pdf', 'application/pdf', 300)], newId));
    expect(entries.map(e => e.name)).toEqual(['a.pdf', 'b.pdf', 'c.pdf']);
    expect(entries.every(e => e.status === 'lendo')).toBe(true);
  });
  it('ignora o mesmo arquivo solto duas vezes', () => {
    const newId = ids();
    const first = addFiles([], [f('a.pdf')], newId);
    const second = addFiles(first.entries, [f('a.pdf'), f('a.pdf')], newId);
    expect(second.entries).toHaveLength(1);
    expect(second.added).toHaveLength(0);
  });
  it('aceita mesmo nome com conteúdo diferente', () => {
    const { entries } = addFiles([], [f('a.pdf', 'application/pdf', 100), f('a.pdf', 'application/pdf', 999)], ids());
    expect(entries).toHaveLength(2);
  });
  it('marca não-PDF como erro e aceita .PDF maiúsculo sem tipo', () => {
    const { entries, added } = addFiles([], [f('nota.docx', 'application/msword'), f('APOLICE.PDF', '')], ids());
    expect(entries[0]).toMatchObject({ status: 'erro', problem: 'Não é um arquivo PDF' });
    expect(entries[1].status).toBe('lendo');
    expect(added.map(e => e.name)).toEqual(['APOLICE.PDF']);
  });
});

describe('totais e canPrint', () => {
  const base = addFiles([], [f('a.pdf'), f('b.pdf', 'application/pdf', 2), f('c.pdf', 'application/pdf', 3)], ids()).entries;
  it('soma folhas só dos ok', () => {
    let e = markLoaded(base, 'id1', 12);   // 2 folhas
    e = markLoaded(e, 'id2', 1);           // 1 folha
    e = markFailed(e, 'id3', 'Protegido por senha');
    expect(totalSheets(e)).toBe(3);
  });
  it('não deixa imprimir enquanto algo está lendo', () => {
    const e = markLoaded(base, 'id1', 4);
    expect(canPrint(e, false)).toBe(false);
  });
  it('não deixa imprimir durante a geração nem sem arquivos ok', () => {
    let e = markLoaded(base, 'id1', 4);
    e = markFailed(e, 'id2', 'x'); e = markFailed(e, 'id3', 'x');
    expect(canPrint(e, false)).toBe(true);
    expect(canPrint(e, true)).toBe(false);
    expect(canPrint(removeEntry(e, 'id1'), false)).toBe(false);
  });
});
