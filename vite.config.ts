import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// No Windows, um terminal que informa a pasta como "c:\..." (minúsculo, como o do VS Code)
// faz o Vitest carregar módulos duas vezes e falhar. Normaliza a letra do drive.
const root = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());

export default defineConfig({
  root,
  base: './',
  // Permite importar .wasm como data URL (?inline) para embutir no HTML.
  assetsInclude: ['**/*.wasm'],
  plugins: [viteSingleFile()],
});
