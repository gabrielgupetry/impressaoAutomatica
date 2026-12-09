import { PDFDocument } from 'pdf-lib';
import { SHEET_HEIGHT, SHEET_WIDTH, fitInto, slotRect } from './layout';

export interface RenderedPage {
  jpeg: Uint8Array;
  /** Tamanho da página como ela aparece (rotação já aplicada), em pontos. */
  widthPt: number;
  heightPt: number;
}

/** Monta folhas A4 paisagem, 2 páginas por folha; cada arquivo começa numa folha nova. */
export async function composeSheets(files: RenderedPage[][]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (const pages of files) {
    for (let i = 0; i < pages.length; i += 2) {
      const sheet = doc.addPage([SHEET_WIDTH, SHEET_HEIGHT]);
      for (const slot of [0, 1] as const) {
        const page = pages[i + slot];
        if (!page) continue;
        const image = await doc.embedJpg(page.jpeg);
        sheet.drawImage(image, fitInto(slotRect(slot), page.widthPt, page.heightPt));
      }
    }
  }
  return doc.save();
}
