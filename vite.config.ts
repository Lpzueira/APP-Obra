import { defineConfig } from 'vite';

export default defineConfig({
  // caminhos relativos: funciona em qualquer endereço (ex.: GitHub Pages em /nome-do-repositorio/)
  base: './',
  build: { outDir: 'dist', sourcemap: false, target: 'safari16.4' },
});
