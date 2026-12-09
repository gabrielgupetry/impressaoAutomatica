let current: { iframe: HTMLIFrameElement; url: string } | null = null;

/** Abre o diálogo de impressão do navegador para o PDF, via iframe fora da tela. */
export function printPdf(pdf: Uint8Array): void {
  if (current) {
    current.iframe.remove();
    URL.revokeObjectURL(current.url);
    current = null;
  }
  const url = URL.createObjectURL(new Blob([pdf as BlobPart], { type: 'application/pdf' }));
  const iframe = document.createElement('iframe');
  // Não usar display:none: o Chrome não imprime iframes ocultos assim.
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;';
  iframe.title = 'impressão';
  iframe.onload = () => {
    setTimeout(() => {
      try {
        iframe.contentWindow!.focus();
        iframe.contentWindow!.print();
      } catch {
        window.open(url, '_blank');
      }
    }, 100);
  };
  iframe.src = url;
  document.body.appendChild(iframe);
  current = { iframe, url };
  setTimeout(() => {
    if (current?.url === url) return; // ainda em uso; será revogado na próxima impressão
    URL.revokeObjectURL(url);
  }, 60_000);
}
