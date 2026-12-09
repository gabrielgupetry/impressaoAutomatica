/** Geometria das folhas A4 paisagem, em pontos PDF (origem no canto inferior esquerdo). */

export const SHEET_WIDTH = 841.89;
export const SHEET_HEIGHT = 595.28;
/** 10 mm */
export const MARGIN = 28.3465;
/** 8 mm */
export const GAP = 22.6772;
export const PAGES_PER_FILE = 4;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function sheetsForPageCount(pageCount: number): number {
  return Math.ceil(Math.min(pageCount, PAGES_PER_FILE) / 2);
}

export function slotRect(slot: 0 | 1): Rect {
  const width = (SHEET_WIDTH - 2 * MARGIN - GAP) / 2;
  return {
    x: MARGIN + slot * (width + GAP),
    y: MARGIN,
    width,
    height: SHEET_HEIGHT - 2 * MARGIN,
  };
}

/** Encaixa um retângulo width×height dentro de box, mantendo a proporção, centralizado. */
export function fitInto(box: Rect, width: number, height: number): Rect {
  const scale = Math.min(box.width / width, box.height / height);
  const w = width * scale;
  const h = height * scale;
  return { x: box.x + (box.width - w) / 2, y: box.y + (box.height - h) / 2, width: w, height: h };
}

export interface PlacedPage<T> {
  page: T;
  rect: Rect;
}

/** Distribui as páginas em folhas: 2 por folha, cada arquivo começando numa folha nova. */
export function planSheets<T extends { widthPt: number; heightPt: number }>(files: T[][]): PlacedPage<T>[][] {
  const sheets: PlacedPage<T>[][] = [];
  for (const pages of files) {
    for (let i = 0; i < pages.length; i += 2) {
      sheets.push(
        pages.slice(i, i + 2).map((page, slot) => ({
          page,
          rect: fitInto(slotRect(slot as 0 | 1), page.widthPt, page.heightPt),
        })),
      );
    }
  }
  return sheets;
}
