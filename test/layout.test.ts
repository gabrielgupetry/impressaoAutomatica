import { describe, it, expect } from 'vitest';
import { sheetsForPageCount, slotRect, fitInto, SHEET_WIDTH, MARGIN } from '../src/layout';

describe('sheetsForPageCount', () => {
  it.each([[1, 1], [2, 1], [3, 2], [4, 2], [12, 2]])('%i páginas → %i folhas', (n, s) => {
    expect(sheetsForPageCount(n)).toBe(s);
  });
});

describe('slotRect', () => {
  it('área esquerda', () => {
    const r = slotRect(0);
    expect(r.x).toBeCloseTo(28.35, 1); expect(r.y).toBeCloseTo(28.35, 1);
    expect(r.width).toBeCloseTo(381.26, 1); expect(r.height).toBeCloseTo(538.59, 1);
  });
  it('área direita começa depois do espaço central e termina na margem', () => {
    const r = slotRect(1);
    expect(r.x).toBeCloseTo(432.29, 1);
    expect(r.x + r.width).toBeCloseTo(SHEET_WIDTH - MARGIN, 1);
  });
});

describe('fitInto', () => {
  const box = slotRect(0);
  it('A4 em pé ocupa a altura toda, centralizado na horizontal', () => {
    const r = fitInto(box, 595.28, 841.89);
    expect(r.height).toBeCloseTo(box.height, 1);
    expect(r.width).toBeLessThanOrEqual(box.width + 0.01);
    expect(r.x + r.width / 2).toBeCloseTo(box.x + box.width / 2, 1);
    expect(r.width / r.height).toBeCloseTo(595.28 / 841.89, 3);
  });
  it('página deitada ocupa a largura toda, centralizada na vertical', () => {
    const r = fitInto(box, 841.89, 595.28);
    expect(r.width).toBeCloseTo(box.width, 1);
    expect(r.height).toBeLessThan(box.height);
    expect(r.y + r.height / 2).toBeCloseTo(box.y + box.height / 2, 1);
  });
  it('nunca passa da área', () => {
    const r = fitInto(box, 100, 5000);
    expect(r.y).toBeGreaterThanOrEqual(box.y - 0.01);
    expect(r.y + r.height).toBeLessThanOrEqual(box.y + box.height + 0.01);
  });
});

import { planSheets } from '../src/layout';

describe('planSheets', () => {
  const p = (w = 595.28, h = 841.89) => ({ widthPt: w, heightPt: h });
  it('4 + 3 + 1 páginas → 2 + 2 + 1 folhas, cada arquivo em folha nova', () => {
    const sheets = planSheets([[p(), p(), p(), p()], [p(), p(), p()], [p()]]);
    expect(sheets.map((s) => s.length)).toEqual([2, 2, 2, 1, 1]);
  });
  it('par na esquerda, ímpar na direita, encaixado na área', () => {
    const a = p(), b = p(841.89, 595.28);
    const [[left, right]] = planSheets([[a, b]]);
    expect(left.page).toBe(a);
    expect(left.rect).toEqual(fitInto(slotRect(0), a.widthPt, a.heightPt));
    expect(right.page).toBe(b);
    expect(right.rect).toEqual(fitInto(slotRect(1), b.widthPt, b.heightPt));
  });
});
