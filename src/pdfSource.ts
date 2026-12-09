import * as pdfjs from 'pdfjs-dist';
// Carrega o worker no próprio bundle: define globalThis.pdfjsWorker e o pdf.js usa o
// "fake worker" na thread principal (worker por URL não funciona em file://).
import 'pdfjs-dist/build/pdf.worker.mjs';
// Decodificador de imagens JPEG2000 (comuns em documentos digitalizados), embutido como data URL.
import openjpegDataUrl from 'pdfjs-dist/wasm/openjpeg.wasm?inline';
import { PAGES_PER_FILE, fitInto, slotRect } from './layout';

export interface RenderedPage {
  jpeg: Uint8Array;
  /** Tamanho da página como ela aparece (rotação já aplicada), em pontos. */
  widthPt: number;
  heightPt: number;
}

/** Erro cuja message é o texto mostrado para a pessoa. */
export class PdfProblem extends Error {}

export function classifyLoadError(err: unknown): string {
  const name = err instanceof Error ? err.name : '';
  if (name === 'PasswordException') return 'Protegido por senha';
  if (name === 'InvalidPDFException' || name === 'MissingPDFException') return 'Arquivo corrompido ou inválido';
  return 'Não foi possível ler o arquivo';
}

function dataUrlToBytes(url: string): Uint8Array {
  const binary = atob(url.slice(url.indexOf(',') + 1));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

/** Entrega ao pdf.js os .wasm embutidos no próprio HTML (nada é buscado por URL, que falha em file://). */
class InlineWasmFactory {
  constructor(_options: { baseUrl: string | null }) {}
  async fetch({ filename }: { filename: string }): Promise<Uint8Array> {
    if (filename === 'openjpeg.wasm') return dataUrlToBytes(openjpegDataUrl);
    throw new Error(`wasm não embutido: ${filename}`);
  }
}

type PdfDoc = Awaited<ReturnType<typeof pdfjs.getDocument>['promise']>;

/** Lê o arquivo do zero a cada chamada: o pdf.js transfere (esvazia) o buffer recebido. */
async function openPdf(file: Blob): Promise<PdfDoc> {
  try {
    const data = new Uint8Array(await file.arrayBuffer());
    return await pdfjs.getDocument({ data, WasmFactory: InlineWasmFactory, useWorkerFetch: false }).promise;
  } catch (err) {
    throw new PdfProblem(classifyLoadError(err));
  }
}

export async function inspectPdf(file: Blob): Promise<number> {
  const doc = await openPdf(file);
  try {
    return doc.numPages;
  } finally {
    await doc.destroy();
  }
}

function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) return reject(new PdfProblem('Não foi possível ler o arquivo'));
        blob.arrayBuffer().then((b) => resolve(new Uint8Array(b)), reject);
      },
      'image/jpeg',
      0.85,
    );
  });
}

export async function renderFirstPages(file: Blob, dpi = 200): Promise<RenderedPage[]> {
  const doc = await openPdf(file);
  try {
    const pages: RenderedPage[] = [];
    const count = Math.min(doc.numPages, PAGES_PER_FILE);
    for (let n = 1; n <= count; n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 }); // já considera a rotação da página
      const fit = fitInto(slotRect(0), base.width, base.height);
      const viewport = page.getViewport({ scale: (fit.width / base.width) * (dpi / 72) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new PdfProblem('Não foi possível ler o arquivo');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({
        canvas,
        canvasContext: ctx,
        viewport,
        // Como na impressão: desenha anotações imprimíveis e campos de formulário preenchidos.
        intent: 'print',
        annotationMode: pdfjs.AnnotationMode.ENABLE_STORAGE,
      }).promise;
      pages.push({ jpeg: await canvasToJpeg(canvas), widthPt: base.width, heightPt: base.height });
      page.cleanup();
    }
    return pages;
  } catch (err) {
    throw err instanceof PdfProblem ? err : new PdfProblem(classifyLoadError(err));
  } finally {
    await doc.destroy();
  }
}
