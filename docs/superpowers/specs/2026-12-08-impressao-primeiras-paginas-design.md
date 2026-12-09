# Impressão das primeiras páginas — Design

Data: 2026-12-08

## Intenção e porquê

No trabalho, é preciso imprimir muitos PDFs, mas só as primeiras páginas de cada um importam. Hoje isso é feito arquivo por arquivo: abrir, definir o intervalo 1–4, configurar 2 páginas por folha e imprimir. É lento e repetitivo, e cada pessoa do escritório tem a impressora configurada de um jeito, então é fácil errar.

A aplicação permite escolher vários PDFs de uma vez e imprimir **as 4 primeiras páginas de cada um, 2 páginas por folha**, com um único clique em Imprimir. Ela deve ser simples o bastante para qualquer pessoa do escritório usar sem instalar nada.

## Objetivos

- Selecionar vários PDFs de uma vez (arrastar e soltar ou escolher pelo explorador de arquivos).
- Para cada PDF, pegar as páginas 1 a 4 e montar folhas A4 **deitadas (paisagem)** com 2 páginas lado a lado:
  - folha 1: página 1 (esquerda) e página 2 (direita);
  - folha 2: página 3 (esquerda) e página 4 (direita).
- Juntar as folhas de todos os arquivos num **único PDF**, na ordem da lista, e abrir a impressão do navegador uma vez só.
- Não depender de configuração da impressora: o "2 por folha" já vem montado no PDF gerado.
- Uso por qualquer pessoa do escritório, sem instalação.

## Fora do escopo (por enquanto)

- Escolher o número de páginas: fica **fixo em 4**.
- Reordenar a lista arrastando os itens.
- Rodapé ou etiqueta com o nome do arquivo: os documentos já são fáceis de identificar pela primeira página, então as folhas saem limpas, iguais ao original.
- Impressão silenciosa, sem diálogo. O navegador não permite, e o clique em Imprimir no diálogo do sistema é aceito.
- Frente e verso. A impressão é só na frente.

## O que seria um fracasso, mesmo funcionando

- Enviar os arquivos para algum servidor ou para a internet. Os documentos são de trabalho e precisam ficar no computador de quem usa.
- Exigir que alguém configure a impressora (2 por folha, intervalo de páginas) para que o resultado saia certo.
- Exigir instalação, conta ou permissão da TI para começar a usar.
- Um PDF problemático (com senha ou corrompido) travar o lote inteiro.

## Restrições

- Os computadores do escritório usam Windows, com Chrome ou Edge.
- A aplicação é **um único arquivo `.html`**, aberto com dois cliques a partir de uma pasta compartilhada ou de um anexo de e-mail (`file://`). Ela precisa funcionar **sem internet**, então qualquer biblioteca vai embutida no próprio arquivo, nada de CDN.
- Todo o processamento acontece no navegador.

## Abordagens consideradas

1. **Página no navegador (escolhida).** Um único HTML que monta o PDF final no próprio navegador e abre a impressão. Não precisa instalar nada, funciona em qualquer PC, os arquivos não saem da máquina e, para atualizar, basta trocar um arquivo. Custo: a pessoa precisa clicar em Imprimir no diálogo.
2. **Programa `.exe` numa pasta compartilhada.** Imprime direto, sem diálogo. Descartado porque antivírus e SmartScreen costumam barrar executáveis caseiros, e a distribuição e as atualizações dão mais trabalho.
3. **"Pasta mágica" na rede, vigiada por um PC sempre ligado.** Descartado por ser frágil: depende de uma máquina específica e de uma impressora fixa.

O usuário escolheu a abordagem 1.

## Como funciona (decidido na conversa)

### Tela

```
┌──────────────────────────────────────────────┐
│  Impressão das primeiras páginas             │
│                                              │
│   ┌──────────────────────────────────────┐   │
│   │  Arraste os PDFs aqui                │   │
│   │  ou clique para escolher             │   │
│   └──────────────────────────────────────┘   │
│                                              │
│   1. contrato_silva.pdf      12 págs   ✕     │
│   2. contrato_souza.pdf       3 págs   ✕     │
│   3. contrato_lima.pdf        8 págs   ✕     │
│                                              │
│   Total: 6 folhas            [ Imprimir ]    │
└──────────────────────────────────────────────┘
```

- Área de soltar arquivos, que também abre o seletor ao clicar (com seleção múltipla, aceitando só PDF).
- Lista na **ordem em que os arquivos foram adicionados**, com o número de páginas de cada um e um botão ✕ para remover. Adicionar mais arquivos depois acrescenta ao fim da lista.
- **Total de folhas** visível antes de imprimir.
- Botão **Imprimir**, desabilitado quando não há nenhum arquivo válido.
- Interface em português.

### Os documentos

Os arquivos são **propostas e apólices de seguro**, geradas pelos sistemas das seguradoras. Esses PDFs costumam ter assinaturas visíveis, carimbos, campos de formulário preenchidos e, às vezes, restrições de cópia ou edição, mesmo abrindo sem senha. A impressão precisa sair **idêntica ao que se vê ao abrir o arquivo**, com todos esses elementos.

### Como as páginas são lidas (decisão minha)

- Cada uma das 4 primeiras páginas é **renderizada como imagem** em alta resolução, de 200 a 300 dpi na escala final, com pdf.js. Assim saem assinaturas, carimbos, formulários e anotações, e arquivos com restrição de cópia ou edição também funcionam.
- Foi descartado copiar as páginas como vetor (pdf-lib `embedPage`), porque esse caminho perde formulários e anotações e falha em arquivos criptografados.
- As imagens são posicionadas em folhas A4 paisagem montadas na **própria página** (CSS `@page { size: A4 landscape; margin: 0 }`), que é impressa com `window.print()`. *Revisado na implementação:* a ideia inicial era gerar um PDF com pdf-lib e imprimi-lo num iframe pelo leitor do navegador, mas, numa página aberta por `file://`, o navegador bloqueia o `print()` do iframe (origem nula, tratada como outro site). Imprimir a própria página não depende do leitor de PDF.
- Custo aceito: a geração leva alguns segundos a mais em lotes grandes e o PDF final fica maior. A nitidez continua adequada para leitura.

### Montagem das folhas

- Folha A4 em paisagem (842 × 595 pt), dividida em duas áreas, esquerda e direita.
- **Margem e espaço central (decisão minha):** uma margem de cerca de 10 mm em toda a volta e cerca de 8 mm entre as duas páginas, para que nada seja cortado em impressoras que não imprimem até a borda.
- Cada página do original é reduzida para caber na sua área **mantendo a proporção** e centralizada nela. Páginas horizontais dentro do PDF também são encaixadas na área, mantendo a proporção.
- A rotação própria da página deve ser respeitada, para que ela apareça como aparece num leitor de PDF. O pdf.js já trata isso ao renderizar.
- Arquivos com menos de 4 páginas imprimem o que houver:
  - 1 ou 2 páginas: 1 folha (com 1 página, a metade direita fica em branco);
  - 3 páginas: 2 folhas (a metade direita da segunda folha fica em branco).
- Cada arquivo sempre começa numa folha nova.

### Arquivos com problema

- Um PDF com senha, corrompido ou ilegível aparece **em vermelho na lista, com o motivo**, fica fora da impressão e não entra no total de folhas. O resto do lote segue normalmente.

### Impressão

- Ao clicar em Imprimir, a página gera um único PDF com as folhas de todos os arquivos válidos, na ordem da lista, e abre o diálogo de impressão do navegador para esse PDF.
- **Aviso na tela (decisão minha):** um lembrete curto perto do botão, como "No diálogo, confira: *só frente* e *tamanho real*". O navegador não consegue impedir uma impressora configurada para frente e verso, e o padrão de frente e verso colocaria a folha 2 de um arquivo no verso da folha 1.

## Stack (decisão minha)

| Parte | Escolha | Por quê |
|---|---|---|
| Linguagem | TypeScript | Os tipos pegam erros de cálculo de layout e de manipulação de PDF antes de rodar. |
| Interface | HTML + CSS + TypeScript puro, sem framework | A tela é pequena: uma área de soltar arquivos, uma lista e um botão. Um framework só aumentaria o arquivo final. |
| Build | Vite + `vite-plugin-singlefile` | Gera **um único `.html`** com todo o JS, CSS e as bibliotecas embutidos, que funciona offline por `file://`. |
| Renderização das páginas | `pdfjs-dist` (pdf.js, da Mozilla) | É o mesmo motor de leitura de PDF do Firefox. Renderiza assinaturas, carimbos, formulários e arquivos protegidos. O worker vai embutido (`?worker&inline`) ou o pdf.js roda sem worker. |
| Montagem das folhas | HTML + CSS de impressão | As folhas A4 paisagem são montadas na própria página e impressas com `window.print()`. O pdf-lib fica só para gerar os PDFs de teste. |
| Testes | Vitest, para a lógica: cálculo de folhas, encaixe e margens, tratamento de erros | Rápido e integrado ao Vite. |
| Ambiente de desenvolvimento | Node 20 e npm | Já instalados na máquina. |

O código-fonte e as ferramentas de build ficam só no repositório. Para o escritório vai apenas o arquivo `dist/index.html`.

## Deixado para quem for construir

- As bibliotecas (pdf.js para renderizar e, por exemplo, pdf-lib para montar o PDF final) vão **embutidas no HTML** e precisam funcionar offline por `file://`. O worker do pdf.js deve ser carregado de forma compatível com isso, por exemplo a partir de um Blob ou rodando sem worker.
- A resolução exata da renderização e o formato da imagem (JPEG ou PNG), equilibrando nitidez, tamanho e tempo.
- Como disparar a impressão do PDF gerado no Chrome e no Edge abrindo por `file://`: por exemplo, um iframe oculto com o PDF e `print()`, com a alternativa de abrir o PDF numa aba nova se isso falhar. Precisa ser testado nos dois navegadores.
- Garantir que o diálogo de impressão não reduza nem gire as folhas de forma inesperada. Se for preciso, adicionar uma dica curta na tela, por exemplo "use tamanho real / paisagem".
- Visual da página, desde que fique simples e claro.
- Desempenho com lotes grandes, por exemplo 50 arquivos: a tela não deve parecer travada. Um indicador de "preparando…" já basta.
