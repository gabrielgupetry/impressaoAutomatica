// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { printSheets } from '../src/print';
import { SHEET_HEIGHT, SHEET_WIDTH, fitInto, slotRect } from '../src/layout';
import type { RenderedPage } from '../src/pdfSource';

const page = (w = 595.28, h = 841.89): RenderedPage => ({ jpeg: new Uint8Array([0xff, 0xd8, 0xff]), widthPt: w, heightPt: h });
// happy-dom não implementa window.print
const stubPrint = (fn: () => void) => { window.print = vi.fn(fn); };
const area = () => document.querySelector('#print-area');

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('printSheets', () => {
  it('monta as folhas antes de abrir o diálogo e só termina depois dele', async () => {
    const seen: number[] = [];
    stubPrint(() => {
      seen.push(document.querySelectorAll('#print-area .sheet').length, document.querySelectorAll('#print-area img').length);
    });
    await printSheets([[page(), page(), page()], [page()]]);
    expect(seen).toEqual([3, 4]);
  });

  it('posiciona cada imagem pela geometria da folha (origem no topo)', async () => {
    stubPrint(() => {});
    await printSheets([[page(), page(841.89, 595.28)]]);
    const [left, right] = [...document.querySelectorAll<HTMLImageElement>('#print-area img')];
    const a = fitInto(slotRect(0), 595.28, 841.89);
    const b = fitInto(slotRect(1), 841.89, 595.28);
    expect(parseFloat(left.style.left)).toBeCloseTo((a.x / SHEET_WIDTH) * 100, 3);
    expect(parseFloat(left.style.width)).toBeCloseTo((a.width / SHEET_WIDTH) * 100, 3);
    expect(parseFloat(right.style.top)).toBeCloseTo(((SHEET_HEIGHT - b.y - b.height) / SHEET_HEIGHT) * 100, 3);
    expect(parseFloat(right.style.height)).toBeCloseTo((b.height / SHEET_HEIGHT) * 100, 3);
  });

  it('remove as folhas depois que a impressão fecha', async () => {
    stubPrint(() => {});
    await printSheets([[page()]]);
    expect(area()).not.toBeNull();
    window.dispatchEvent(new Event('afterprint'));
    expect(area()).toBeNull();
  });

  it('uma nova impressão substitui as folhas da anterior', async () => {
    stubPrint(() => {});
    await printSheets([[page()]]);
    await printSheets([[page(), page(), page()]]);
    expect(document.querySelectorAll('#print-area').length).toBe(1);
    expect(document.querySelectorAll('#print-area .sheet').length).toBe(2);
  });
});
