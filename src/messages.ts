/** Aviso sobre arquivos que não puderam ser incluídos na impressão. */
export function leftOutMessage(names: string[]): string | null {
  if (names.length === 0) return null;
  const head = names.length === 1 ? '1 arquivo ficou de fora' : `${names.length} arquivos ficaram de fora`;
  return `${head} da impressão: ${names.join(', ')}`;
}
