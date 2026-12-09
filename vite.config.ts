import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  base: './',
  // Permite importar .wasm como data URL (?inline) para embutir no HTML.
  assetsInclude: ['**/*.wasm'],
  plugins: [viteSingleFile()],
});
