# Impressão das primeiras páginas

Página que imprime, de uma vez só, as **4 primeiras páginas** de vários PDFs, **2 páginas por folha** A4 deitada. Feita para as propostas e apólices do escritório.

Tudo acontece no seu computador: nenhum arquivo é enviado para a internet, e a página funciona até sem conexão.

## Como usar

1. Abra o arquivo `index.html` com dois cliques (Chrome ou Edge).
2. Arraste os PDFs para a área tracejada, ou clique nela para escolher os arquivos.
3. Confira a lista e o total de folhas. Arquivos com problema aparecem em vermelho e não são impressos.
4. Clique em **Imprimir**. No diálogo, confira se está em **só frente** e **tamanho real**, e imprima.

Cada arquivo ocupa até 2 folhas: a folha 1 traz as páginas 1 e 2, e a folha 2 traz as páginas 3 e 4. Um arquivo com menos de 4 páginas imprime só o que tiver.

## Para quem mantém

Requer Node 20+.

```bash
npm install
npm test         # testes
npm run dev      # desenvolvimento com recarga automática
npm run build    # gera dist/index.html
```

Para distribuir, copie `dist/index.html` para a pasta compartilhada. Esse arquivo é a aplicação inteira.

`node scripts/make-fixtures.mjs` gera PDFs de teste em `test/fixtures/` (páginas numeradas, uma girada, uma deitada, um arquivo corrompido) para conferir o resultado no navegador.
