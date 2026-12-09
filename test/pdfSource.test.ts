import { describe, it, expect, vi } from 'vitest';

vi.mock('pdfjs-dist/build/pdf.worker.mjs', () => ({}));
vi.mock('pdfjs-dist', () => ({
  getDocument: ({ data }: { data: Uint8Array }) => {
    if (data.byteLength === 0) throw new Error('buffer reaproveitado');
    const head = new TextDecoder().decode(data.slice(0, 4));
    structuredClone(data, { transfer: [data.buffer] }); // simula o pdf.js consumindo o buffer
    const fail = (name: string) => ({ promise: Promise.reject(Object.assign(new Error(name), { name })) });
    if (head === 'SENH') return fail('PasswordException');
    if (head !== '%PDF') return fail('InvalidPDFException');
    return { promise: Promise.resolve({ numPages: 7, destroy: async () => {} }) };
  },
}));

import { classifyLoadError, inspectPdf, PdfProblem } from '../src/pdfSource';

describe('classifyLoadError', () => {
  it.each([
    ['PasswordException', 'Protegido por senha'],
    ['InvalidPDFException', 'Arquivo corrompido ou inválido'],
    ['MissingPDFException', 'Arquivo corrompido ou inválido'],
    ['Qualquer', 'Não foi possível ler o arquivo'],
  ])('%s → %s', (name, msg) => {
    expect(classifyLoadError(Object.assign(new Error('x'), { name }))).toBe(msg);
  });
  it('aceita algo que não é Error', () => {
    expect(classifyLoadError('boom')).toBe('Não foi possível ler o arquivo');
  });
});

describe('inspectPdf', () => {
  it('conta páginas e funciona duas vezes com o mesmo arquivo', async () => {
    const file = new Blob(['%PDF-1.7 ...']);
    expect(await inspectPdf(file)).toBe(7);
    expect(await inspectPdf(file)).toBe(7);
  });
  it('lança PdfProblem com a mensagem certa', async () => {
    await expect(inspectPdf(new Blob(['SENHA']))).rejects.toThrow(new PdfProblem('Protegido por senha'));
    await expect(inspectPdf(new Blob(['lixo']))).rejects.toThrow('Arquivo corrompido ou inválido');
  });
});
