# Impressão das primeiras páginas — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gerar um único arquivo `index.html`, que funcione offline, em que a pessoa solta vários PDFs e imprime, de uma só vez, as 4 primeiras páginas de cada um, 2 por folha A4 deitada.

**Architecture:** A lógica pura (geometria das folhas, estado da lista) fica separada do que depende do navegador. O pdf.js renderiza cada página como JPEG. O pdf-lib monta essas imagens num PDF de folhas A4 paisagem. Esse PDF é impresso pelo leitor de PDF do navegador, através de um iframe oculto. O Vite com `vite-plugin-singlefile` embute tudo num HTML só.

**Tech Stack:** TypeScript, Vite, vite-plugin-singlefile, pdfjs-dist, pdf-lib, Vitest (+ jpeg-js só nos testes), Node 20 / npm.

**Spec:** `docs/superpowers/specs/2026-12-08-impressao-primeiras-paginas-design.md`

## Global Constraints

- Saída: **um único `dist/index.html`**, sem nenhum arquivo ou URL externa. Precisa abrir por `file://` no Chrome e no Edge, sem internet.
- Nenhum dado sai do computador: nada de `fetch` ou envio de dados.
- Número de páginas por arquivo **fixo em 4**.
- Folha A4 paisagem: **841.89 × 595.28 pt**. Margem **10 mm = 28.3465 pt** em volta. Espaço central **8 mm = 22.6772 pt**.
- Páginas renderizadas como imagem em **200 dpi** na escala final, JPEG com qualidade **0.85**.
- Toda a interface em português. Textos exatos:
  - título: `Impressão das primeiras páginas`
  - área de soltar: `Arraste os PDFs aqui` / `ou clique para escolher`
  - páginas: `1 pág` / `N págs`
  - item ainda sendo lido: `lendo…`
  - total: `Total: 1 folha` / `Total: N folhas`
  - botão: `Imprimir`, e `Preparando…` durante a geração
  - dica: `No diálogo, confira: só frente e tamanho real`
- Mensagens de problema: `Não é um arquivo PDF`, `Protegido por senha`, `Arquivo corrompido ou inválido`, `Não foi possível ler o arquivo`.
- pdf.js precisa rodar **sem worker separado**: importar `pdfjs-dist/build/pdf.worker.mjs` no bundle, o que define `globalThis.pdfjsWorker`, e o pdf.js usa o "fake worker" na thread principal. Um worker carregado por URL falha em `file://`.
- Commits terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **O mesmo arquivo solto duas vezes** (por engano). Esperado: a segunda cópia é ignorada, porque um arquivo com o mesmo nome, tamanho e `lastModified` já está na lista. Teste na Task 2.
2. **Arquivo que não é PDF, ou PDF com extensão maiúscula `.PDF`**. Esperado: o não-PDF entra em vermelho com `Não é um arquivo PDF`, e o `.PDF` é aceito normalmente. Teste na Task 2.
3. **Clicar em Imprimir enquanto algum arquivo ainda está `lendo…`, ou clicar duas vezes seguidas**. Esperado: o botão fica desabilitado nesses casos, sem impressão dupla nem parcial. Teste de `canPrint` na Task 2.
4. **Imprimir de novo o mesmo lote**, por exemplo porque a primeira impressão falhou. Esperado: funciona. O pdf.js "consome" o ArrayBuffer que recebe, então os dados precisam ser relidos do `Blob` a cada chamada, nunca guardados. Teste na Task 4.
5. **Páginas giradas ou deitadas dentro do PDF**. Esperado: a página aparece em pé, como no leitor, encaixada na metade sem distorcer nem passar da área. Testes de `fitInto` na Task 1 e verificação com fixture na Task 5.

---

## Estrutura de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore` | Projeto e build em arquivo único |
| `index.html` | Marcação da tela |
| `src/layout.ts` | Geometria pura: folhas por arquivo, áreas esquerda e direita, encaixe |
| `src/fileList.ts` | Estado puro da lista: adicionar, remover, marcar, totais, `canPrint` |
| `src/compose.ts` | pdf-lib: imagens das páginas → PDF de folhas |
| `src/pdfSource.ts` | pdf.js: contar páginas, renderizar as 4 primeiras, traduzir erros |
| `src/print.ts` | Abrir o diálogo de impressão para um PDF |
| `src/main.ts`, `src/styles.css` | Interface: liga tudo |
| `scripts/make-fixtures.mjs` | Gera PDFs de teste para verificação manual |
| `test/*.test.ts` | Testes Vitest |
| `README.md` | Como usar e como gerar e distribuir o HTML |

---

### Task 1: Projeto, build em arquivo único e geometria das folhas

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `index.html` (só o esqueleto: `<div id="app"></div>` e `<script type="module" src="/src/main.ts">`), `src/main.ts` (vazio por enquanto), `src/layout.ts`
- Test: `test/layout.test.ts`

**Interfaces:**
- Produces:
  - `export const SHEET_WIDTH = 841.89`, `SHEET_HEIGHT = 595.28`, `MARGIN = 28.3465`, `GAP = 22.6772`, `PAGES_PER_FILE = 4`
  - `export interface Rect { x: number; y: number; width: number; height: number }`
  - `export function sheetsForPageCount(pageCount: number): number`
  - `export function slotRect(slot: 0 | 1): Rect`: a área esquerda (0) ou direita (1), em pontos, com origem no canto inferior esquerdo, como no pdf-lib
  - `export function fitInto(box: Rect, width: number, height: number): Rect`: encaixa mantendo a proporção e centraliza

- [ ] **Step 1: Criar o projeto**

Rodar `npm init -y` e instalar `npm i pdfjs-dist pdf-lib` e `npm i -D typescript vite vite-plugin-singlefile vitest jpeg-js @types/jpeg-js`. Scripts: `"dev": "vite"`, `"build": "tsc --noEmit && vite build"`, `"test": "vitest run"`. Em `vite.config.ts`, usar `plugins: [viteSingleFile()]` e `base: './'`. No `tsconfig`: `strict: true`, `module: "ESNext"`, `moduleResolution: "bundler"`, `target: "ES2022"`, `lib: ["ES2023", "DOM"]`. No `.gitignore`: `node_modules/` e `dist/`.

- [ ] **Step 2: Escrever o teste que falha**

```ts
// test/layout.test.ts
import { describe, it, expect } from 'vitest';
import { sheetsForPageCount, slotRect, fitInto, SHEET_WIDTH, SHEET_HEIGHT, MARGIN } from '../src/layout';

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
```

- [ ] **Step 3: Rodar o teste e ver que falha**

Run: `npx vitest run test/layout.test.ts`
Expected: FAIL (módulo `../src/layout` não encontrado)

- [ ] **Step 4: Implementar `src/layout.ts`**

`sheetsForPageCount = Math.ceil(Math.min(n, PAGES_PER_FILE) / 2)`. A largura da área é `(SHEET_WIDTH - 2*MARGIN - GAP) / 2` e a altura é `SHEET_HEIGHT - 2*MARGIN`. `fitInto` usa a escala `min(box.width/width, box.height/height)` e centraliza.

- [ ] **Step 5: Rodar o teste e ver que passa**

Run: `npx vitest run test/layout.test.ts`
Expected: PASS

- [ ] **Step 6: Conferir o build**

Run: `npm run build`
Expected: termina sem erro e `dist/` contém **apenas** `index.html`, sem `assets/`.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts .gitignore index.html src test
git commit -m "feat: projeto Vite em arquivo único e geometria das folhas"
```

---

### Task 2: Estado da lista de arquivos

**Files:**
- Create: `src/fileList.ts`
- Test: `test/fileList.test.ts`

**Interfaces:**
- Consumes: `sheetsForPageCount` (Task 1)
- Produces:
  - `export type FileStatus = 'lendo' | 'ok' | 'erro'`
  - `export interface FileEntry { id: string; name: string; size: number; lastModified: number; status: FileStatus; pageCount?: number; problem?: string }`
  - `export interface IncomingFile { name: string; size: number; lastModified: number; type: string }`, que é compatível com `File`
  - `export function addFiles(entries: FileEntry[], incoming: IncomingFile[], newId: () => string): { entries: FileEntry[]; added: FileEntry[] }`. Ignora duplicados (mesmo `name`, `size` e `lastModified` de algo já na lista ou do mesmo lote). Um não-PDF entra com `status: 'erro'` e `problem: 'Não é um arquivo PDF'`. Um PDF entra com `status: 'lendo'`. `added` traz só os novos com `status: 'lendo'`.
  - `export function markLoaded(entries: FileEntry[], id: string, pageCount: number): FileEntry[]`
  - `export function markFailed(entries: FileEntry[], id: string, problem: string): FileEntry[]`
  - `export function removeEntry(entries: FileEntry[], id: string): FileEntry[]`
  - `export function totalSheets(entries: FileEntry[]): number`: soma só os arquivos `ok`
  - `export function canPrint(entries: FileEntry[], busy: boolean): boolean`: verdadeiro quando há pelo menos um `ok`, nenhum `lendo` e `!busy`
  - Todas as funções são imutáveis: devolvem um array novo e preservam a ordem.

Um arquivo é PDF quando `type === 'application/pdf'` ou o nome termina em `.pdf`, sem diferenciar maiúsculas.

- [ ] **Step 1: Escrever o teste que falha**

```ts
// test/fileList.test.ts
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
```

- [ ] **Step 2: Rodar e ver que falha**

Run: `npx vitest run test/fileList.test.ts`
Expected: FAIL (módulo não encontrado)

- [ ] **Step 3: Implementar `src/fileList.ts`** com as assinaturas acima.

- [ ] **Step 4: Rodar e ver que passa**

Run: `npx vitest run test/fileList.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/fileList.ts test/fileList.test.ts
git commit -m "feat: estado da lista de arquivos"
```

---

### Task 3: Montagem do PDF de folhas (pdf-lib)

**Files:**
- Create: `src/compose.ts`
- Test: `test/compose.test.ts`

**Interfaces:**
- Consumes: `SHEET_WIDTH`, `SHEET_HEIGHT`, `slotRect`, `fitInto` (Task 1)
- Produces:
  - `export interface RenderedPage { jpeg: Uint8Array; widthPt: number; heightPt: number }`. `widthPt` e `heightPt` são o tamanho da página como ela aparece, já com a rotação aplicada.
  - `export async function composeSheets(files: RenderedPage[][]): Promise<Uint8Array>`. Cada arquivo começa numa folha nova. As páginas vão de 2 em 2: a de índice par fica na área esquerda (`slotRect(0)`) e a de índice ímpar na direita (`slotRect(1)`). Cada imagem é desenhada em `fitInto(slot, widthPt, heightPt)`.

- [ ] **Step 1: Escrever o teste que falha**

```ts
// test/compose.test.ts
import { describe, it, expect } from 'vitest';
import jpeg from 'jpeg-js';
import { PDFDocument } from 'pdf-lib';
import { composeSheets, type RenderedPage } from '../src/compose';

const img = jpeg.encode({ data: Buffer.alloc(4 * 4 * 4, 200), width: 4, height: 4 }, 80).data;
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
```

- [ ] **Step 2: Rodar e ver que falha**

Run: `npx vitest run test/compose.test.ts`
Expected: FAIL (módulo não encontrado)

- [ ] **Step 3: Implementar `src/compose.ts`** usando `PDFDocument.create()`, `embedJpg`, `addPage([SHEET_WIDTH, SHEET_HEIGHT])` e `drawImage(img, rect)`.

- [ ] **Step 4: Rodar e ver que passa**

Run: `npx vitest run test/compose.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/compose.ts test/compose.test.ts
git commit -m "feat: montagem das folhas 2 por página com pdf-lib"
```

---

### Task 4: Leitura e renderização das páginas (pdf.js)

**Files:**
- Create: `src/pdfSource.ts`
- Test: `test/pdfSource.test.ts`

**Interfaces:**
- Consumes: `PAGES_PER_FILE`, `slotRect`, `fitInto` (Task 1); `RenderedPage` (Task 3)
- Produces:
  - `export class PdfProblem extends Error {}`: a `message` é o texto que aparece para a pessoa
  - `export function classifyLoadError(err: unknown): string`. Um erro com `name === 'PasswordException'` vira `'Protegido por senha'`. `InvalidPDFException` ou `MissingPDFException` vira `'Arquivo corrompido ou inválido'`. Qualquer outro vira `'Não foi possível ler o arquivo'`.
  - `export async function inspectPdf(file: Blob): Promise<number>`: devolve o total de páginas e lança `PdfProblem` se o arquivo não puder ser lido
  - `export async function renderFirstPages(file: Blob, dpi = 200): Promise<RenderedPage[]>`: renderiza até `PAGES_PER_FILE` páginas e lança `PdfProblem` se o arquivo não puder ser lido

Regras de implementação:
- Topo do módulo: `import * as pdfjs from 'pdfjs-dist'` e `import 'pdfjs-dist/build/pdf.worker.mjs'`, para o fake worker (ver Global Constraints).
- As duas funções fazem `new Uint8Array(await file.arrayBuffer())` **a cada chamada** e passam o resultado a `pdfjs.getDocument({ data })`. Nunca guardar esse buffer, porque o pdf.js o transfere e ele fica vazio.
- Escala de cada página: `base = page.getViewport({ scale: 1 })`, que já considera a rotação, e `fit = fitInto(slotRect(0), base.width, base.height)`. A escala final é `(fit.width / base.width) * dpi / 72`. Renderizar num `<canvas>`, gerar JPEG com `canvas.toBlob(cb, 'image/jpeg', 0.85)` e preencher `widthPt: base.width, heightPt: base.height`.
- Chamar `doc.destroy()` num `finally`.

- [ ] **Step 1: Escrever o teste que falha**

O pdf.js é mockado. O mock imita o pdf.js e transfere o buffer recebido, para provar o item 4 do Review Focus.

```ts
// test/pdfSource.test.ts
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
```

- [ ] **Step 2: Rodar e ver que falha**

Run: `npx vitest run test/pdfSource.test.ts`
Expected: FAIL (módulo não encontrado)

- [ ] **Step 3: Implementar `src/pdfSource.ts`** com as assinaturas e regras acima.

- [ ] **Step 4: Rodar e ver que passa**

Run: `npx vitest run test/pdfSource.test.ts`
Expected: PASS

A renderização (`renderFirstPages`) depende de canvas e é verificada no navegador na Task 5.

- [ ] **Step 5: Commit**

```bash
git add src/pdfSource.ts test/pdfSource.test.ts
git commit -m "feat: leitura e renderização das páginas com pdf.js"
```

---

### Task 5: Tela, impressão e verificação no navegador

**Files:**
- Create: `src/print.ts`, `src/styles.css`, `scripts/make-fixtures.mjs`, `README.md`
- Modify: `index.html`, `src/main.ts`

**Interfaces:**
- Consumes: tudo de `fileList.ts` (Task 2), `composeSheets` (Task 3), `inspectPdf`, `renderFirstPages`, `PdfProblem`, `classifyLoadError` (Task 4)
- Produces: `export function printPdf(pdf: Uint8Array): void` em `src/print.ts`

Comportamento da tela, conforme o esboço do spec e os textos das Global Constraints:
- A área de soltar aceita arrastar e também abre o `<input type="file" multiple accept="application/pdf,.pdf" hidden>` ao clicar.
- O `main.ts` guarda `entries: FileEntry[]` e um `Map<string, File>` (id → File). Para cada item de `added`, chama `inspectPdf(file)` e depois `markLoaded` ou `markFailed(err instanceof PdfProblem ? err.message : classifyLoadError(err))`. Os arquivos são lidos **um de cada vez**, em sequência, para não estourar a memória com lotes grandes.
- Cada linha mostra número, nome, `N págs`, `lendo…` ou o problema em vermelho, e o botão ✕, que chama `removeEntry`.
- `Total: N folhas` usa `totalSheets`. O botão fica desabilitado quando `!canPrint(entries, busy)`. A dica fica visível ao lado do botão.
- Imprimir: `busy = true`, o botão mostra `Preparando…`, e os arquivos `ok` são renderizados **em sequência** com `renderFirstPages`. Se um arquivo falhar aqui, ele vira `markFailed` e o resto segue. Depois vêm `composeSheets` e `printPdf`. No `finally`, `busy = false`.
- `printPdf` cria um Blob URL (`application/pdf`) e um `<iframe>` fora da tela (`position:fixed; right:0; bottom:0; width:1px; height:1px; border:0`; **não** usar `display:none`, porque o Chrome não imprime iframes ocultos assim). No `onload`, chama `iframe.contentWindow.print()`. Se isso lançar erro, faz `window.open(url)`. Um iframe anterior é removido ao imprimir de novo, e o URL é revogado após 60 s.

- [ ] **Step 1: Gerar as fixtures de teste**

`scripts/make-fixtures.mjs` (com pdf-lib e `StandardFonts.Helvetica`) escreve em `test/fixtures/`:
- `um.pdf` com 1 página
- `tres.pdf` com 3 páginas
- `doze.pdf` com 12 páginas, sendo a página 2 com `setRotation(degrees(90))` e a página 3 com tamanho A4 deitado (841.89 × 595.28)
- `corrompido.pdf`, que contém só o texto `isto não é um pdf`

Cada página traz, em letras grandes, `<arquivo> — pág N`, mais uma seta "↑ topo" e uma borda de 2 pt rente à página, para conferir ordem, rotação e cortes.

Run: `node scripts/make-fixtures.mjs`
Expected: os 4 arquivos criados em `test/fixtures/`

- [ ] **Step 2: Implementar `src/print.ts`, a marcação em `index.html`, `src/styles.css` e `src/main.ts`** conforme o comportamento acima. Visual simples e limpo, centralizado e com largura máxima de ~640 px.

- [ ] **Step 3: Rodar todos os testes e o build**

Run: `npm test && npm run build`
Expected: todos os testes PASS. `dist/` contém só `index.html`, e `grep -c "http" dist/index.html` não aponta nenhum recurso externo (`<script src=` ou `<link href=`).

- [ ] **Step 4: Verificação manual no navegador, por `file://`**

Abrir `dist/index.html` com dois cliques no Chrome e no Edge, com a **rede desligada** ou no DevTools → Offline, e conferir:
1. Soltar `um.pdf`, `tres.pdf`, `doze.pdf`, `corrompido.pdf` e um `.txt`. A lista mostra `1 pág`, `3 págs`, `12 págs`, `Arquivo corrompido ou inválido` e `Não é um arquivo PDF`, e o total é `Total: 5 folhas`.
2. Soltar `tres.pdf` de novo: não duplica.
3. Imprimir → **Salvar como PDF** no diálogo. O resultado tem 5 folhas deitadas, na ordem um → tres → doze. Nenhuma borda aparece cortada. A página 2 de `doze` aparece como no leitor (girada), e a página 3 aparece deitada, inteira, dentro da metade.
4. Clicar em Imprimir de novo: funciona outra vez (item 4 do Review Focus).
5. Remover `doze.pdf` com ✕: o total muda para `Total: 3 folhas`.
6. Com as propostas e apólices reais: assinaturas, carimbos e campos preenchidos aparecem na impressão.

Expected: todos os itens como descrito. Qualquer divergência deve ser corrigida antes do commit.

- [ ] **Step 5: README**

Escrever em português: o que a aplicação faz, como usar (abrir o `index.html`, soltar os PDFs, Imprimir, conferir *só frente* e *tamanho real*) e como gerar uma nova versão (`npm install`, `npm run build` e copiar `dist/index.html` para a pasta compartilhada).

- [ ] **Step 6: Commit**

```bash
git add index.html src scripts test/fixtures README.md
git commit -m "feat: tela, impressão e fixtures de verificação"
```
