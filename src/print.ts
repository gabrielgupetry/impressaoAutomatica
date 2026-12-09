import { SHEET_HEIGHT, SHEET_WIDTH, planSheets } from './layout';
import type { RenderedPage } from './pdfSource';

const pct = (value: number, total: number) => `${(value / total) * 100}%`;

let cleanup: (() => void) | null = null;

/**
 * Imprime a própria página: monta as folhas A4 deitadas como imagens num bloco
 * que só aparece na impressão (ver styles.css) e abre o diálogo do navegador.
 * Imprimir um PDF num iframe não funciona em file:// (o navegador bloqueia o acesso).
 * Só termina quando window.print() volta, isto é, depois que o diálogo fecha.
 */
export async function printSheets(files: RenderedPage[][]): Promise<void> {
  cleanup?.();
  const urls: string[] = [];
  const area = document.createElement('div');
  area.id = 'print-area';
  const images: HTMLImageElement[] = [];
  for (const placed of planSheets(files)) {
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    for (const { page, rect } of placed) {
      const url = URL.createObjectURL(new Blob([page.jpeg as BlobPart], { type: 'image/jpeg' }));
      urls.push(url);
      const img = document.createElement('img');
      img.src = url;
      img.alt = '';
      img.style.left = pct(rect.x, SHEET_WIDTH);
      img.style.top = pct(SHEET_HEIGHT - rect.y - rect.height, SHEET_HEIGHT); // PDF conta de baixo para cima
      img.style.width = pct(rect.width, SHEET_WIDTH);
      img.style.height = pct(rect.height, SHEET_HEIGHT);
      sheet.append(img);
      images.push(img);
    }
    area.append(sheet);
  }
  document.body.append(area);

  const remove = () => {
    window.removeEventListener('afterprint', remove);
    area.remove();
    urls.forEach((u) => URL.revokeObjectURL(u));
    if (cleanup === remove) cleanup = null;
  };
  cleanup = remove;
  window.addEventListener('afterprint', remove);

  // Garante que todas as imagens estão prontas antes de abrir o diálogo.
  await Promise.all(images.map((img) => (img.decode ? img.decode().catch(() => {}) : undefined)));
  window.print();
}
