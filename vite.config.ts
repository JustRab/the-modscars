import { defineConfig } from 'vite';

// base relativo: funciona en https://usuario.github.io/<repo>/ sin configurar nada.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
