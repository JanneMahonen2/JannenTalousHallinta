import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  root: 'Frontend',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: ['Frontend/index.html', 'Frontend/classic.html'],
    },
  },
});
