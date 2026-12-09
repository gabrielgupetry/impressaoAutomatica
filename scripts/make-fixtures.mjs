// Gera PDFs de teste em test/fixtures/ para a verificação manual.
import {
  PDFDocument, PDFName, StandardFonts, concatTransformationMatrix, degrees, drawObject,
  popGraphicsState, pushGraphicsState, rgb,
} from 'pdf-lib';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const OUT = new URL('../test/fixtures/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const A4 = [595.28, 841.89];
const A4_LANDSCAPE = [841.89, 595.28];

async function make(name, pageCount, tweak = () => {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let n = 1; n <= pageCount; n++) {
    const size = tweak(n) === 'landscape' ? A4_LANDSCAPE : A4;
    const page = doc.addPage(size);
    const [w, h] = size;
    page.drawRectangle({ x: 1, y: 1, width: w - 2, height: h - 2, borderWidth: 2, borderColor: rgb(0.8, 0, 0) });
    page.drawText(`${name} - pag ${n}`, { x: 40, y: h / 2, size: 40, font });
    page.drawText('^ topo', { x: w / 2 - 40, y: h - 60, size: 28, font });
    if (tweak(n) === 'rotate') page.setRotation(degrees(90));
  }
  writeFileSync(new URL(`${name}.pdf`, OUT), await doc.save());
}

await make('um', 1);
await make('tres', 3);
await make('doze', 12, (n) => (n === 2 ? 'rotate' : n === 3 ? 'landscape' : undefined));
writeFileSync(new URL('corrompido.pdf', OUT), 'isto não é um pdf');

// Página com imagem JPEG2000 (JPXDecode), como em documentos digitalizados.
{
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage(A4);
  const jp2 = readFileSync(new URL('src/amostra.jp2', OUT));
  const image = doc.context.register(
    doc.context.stream(jp2, {
      Type: 'XObject', Subtype: 'Image', Width: 240, Height: 160,
      ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'JPXDecode',
    }),
  );
  page.node.setXObject(PDFName.of('Jpx'), image);
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(480, 0, 0, 320, 57, 400), drawObject('Jpx'), popGraphicsState());
  page.drawText('jpx - pag 1 (imagem JPEG2000 acima)', { x: 57, y: 360, size: 20, font });
  writeFileSync(new URL('jpx.pdf', OUT), await doc.save());
}
console.log('fixtures geradas em test/fixtures/');
