import { defineConfig } from 'vitest/config';

// Os testes em dados-privados/ usam a planilha real e só existem na máquina do dono
// (a pasta é ignorada pelo Git). Se ela não existir, só os testes públicos rodam.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts', 'dados-privados/**/*.test.ts'],
    globals: true,
  },
});
