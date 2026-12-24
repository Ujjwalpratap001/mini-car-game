import { defineConfig } from 'vite';

// base './' makes every asset path relative, so the build works on
// https://USERNAME.github.io/REPOSITORY-NAME/ without any changes.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500
  }
});
