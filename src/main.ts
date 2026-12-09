import './styles.css';
import { addFiles, canPrint, markFailed, markLoaded, removeEntry, totalSheets, type FileEntry } from './fileList';
import { PdfProblem, classifyLoadError, inspectPdf, renderFirstPages, type RenderedPage } from './pdfSource';
import { leftOutMessage } from './messages';
import { printSheets } from './print';

const drop = document.querySelector<HTMLLabelElement>('#drop')!;
const picker = document.querySelector<HTMLInputElement>('#picker')!;
const list = document.querySelector<HTMLOListElement>('#files')!;
const total = document.querySelector<HTMLSpanElement>('#total')!;
const printButton = document.querySelector<HTMLButtonElement>('#print')!;
const status = document.querySelector<HTMLParagraphElement>('#status')!;

let entries: FileEntry[] = [];
const files = new Map<string, File>();
let busy = false;
let nextId = 0;
let queue: Promise<void> = Promise.resolve();

const problemOf = (err: unknown) => (err instanceof PdfProblem ? err.message : classifyLoadError(err));
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function render(): void {
  list.replaceChildren(
    ...entries.map((entry, i) => {
      const li = document.createElement('li');
      li.className = entry.status;
      const n = document.createElement('span');
      n.className = 'n';
      n.textContent = `${i + 1}.`;
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = entry.name;
      name.title = entry.name;
      const info = document.createElement('span');
      info.className = 'info';
      info.textContent =
        entry.status === 'lendo' ? 'lendo…'
        : entry.status === 'erro' ? entry.problem ?? ''
        : plural(entry.pageCount ?? 0, 'pág', 'págs');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '✕';
      remove.title = 'Remover';
      remove.disabled = busy;
      remove.onclick = () => {
        entries = removeEntry(entries, entry.id);
        files.delete(entry.id);
        render();
      };
      li.append(n, name, info, remove);
      return li;
    }),
  );
  const sheets = totalSheets(entries);
  total.textContent = entries.length ? `Total: ${plural(sheets, 'folha', 'folhas')}` : '';
  printButton.disabled = !canPrint(entries, busy);
  printButton.textContent = busy ? 'Preparando…' : 'Imprimir';
}

/** Mostra avisos abaixo do botão. */
function showStatus(lines: string[]): void {
  status.replaceChildren();
  for (const line of lines) {
    const p = document.createElement('span');
    p.textContent = line;
    status.append(p);
  }
  status.hidden = status.childElementCount === 0;
}

function add(incoming: File[]): void {
  if (busy) return;
  const byKey = new Map(incoming.map((f) => [`${f.name}|${f.size}|${f.lastModified}`, f]));
  const result = addFiles(entries, incoming, () => `f${++nextId}`);
  entries = result.entries;
  for (const entry of result.added) files.set(entry.id, byKey.get(`${entry.name}|${entry.size}|${entry.lastModified}`)!);
  render();
  // Um arquivo de cada vez, para não estourar a memória com lotes grandes.
  for (const entry of result.added) {
    queue = queue.then(async () => {
      const file = files.get(entry.id);
      if (!file) return; // removido antes de ser lido
      try {
        entries = markLoaded(entries, entry.id, await inspectPdf(file));
      } catch (err) {
        entries = markFailed(entries, entry.id, problemOf(err));
      }
      render();
    });
  }
}

async function print(): Promise<void> {
  if (!canPrint(entries, busy)) return;
  busy = true;
  showStatus([]);
  render();
  const leftOut: string[] = [];
  const problems: string[] = [];
  try {
    const rendered: RenderedPage[][] = [];
    for (const entry of entries.filter((e) => e.status === 'ok')) {
      try {
        rendered.push(await renderFirstPages(files.get(entry.id)!));
      } catch (err) {
        entries = markFailed(entries, entry.id, problemOf(err));
        leftOut.push(entry.name);
        render();
      }
    }
    // O botão só volta quando o diálogo de impressão já foi aberto (evita imprimir duas vezes).
    if (rendered.length) await printSheets(rendered);
  } catch {
    problems.push('Não foi possível preparar a impressão. Tente com menos arquivos de uma vez.');
  } finally {
    busy = false;
    const leftOutText = leftOutMessage(leftOut);
    showStatus(leftOutText ? [leftOutText, ...problems] : problems);
    render();
  }
}

picker.addEventListener('change', () => {
  add([...(picker.files ?? [])]);
  picker.value = '';
});
drop.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    picker.click();
  }
});
for (const type of ['dragenter', 'dragover'] as const) {
  drop.addEventListener(type, (e) => {
    e.preventDefault();
    drop.classList.add('over');
  });
}
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  add([...(e.dataTransfer?.files ?? [])]);
});
// Evita que soltar fora da área abra o PDF no lugar da página.
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => e.preventDefault());
printButton.addEventListener('click', () => void print());

render();
