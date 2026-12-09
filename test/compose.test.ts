import { describe, it, expect } from 'vitest';
import jpeg from 'jpeg-js';
import { PDFDocument } from 'pdf-lib';
import { composeSheets, type RenderedPage } from '../src/compose';

const img = jpeg.encode({ data: new Uint8Array(4 * 4 * 4).fill(200), width: 4, height: 4 }, 80).data;
const page = (w = 595.28, h = 841.89): RenderedPage => ({ jpeg: new Uint8Array(img), widthPt: w, heightPt: h });

describe('composeSheets', () => {
  it('4 + 3 + 1 páginas → 2 + 2 + 1 folhas', async () => {
    const out = await composeSheets([[page(), page(), page(), page()], [page(), page(), page()], [page()]]);
    const doc = await PDFDocument.load(out);
    expect(doc.getPageCount()).toBe(5);
  });
  it('toda folha é A4 paisagem', async () => {
    const doc = await PDFDocument.load(await composeSheets([[page(), page(841.89, 595.28)]]));
    const { width, height } = doc.getPage(0).getSize();
    expect(width).toBeCloseTo(841.89, 1);
    expect(height).toBeCloseTo(595.28, 1);
  });
});
