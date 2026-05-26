import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      external: ['jsdom'],
    },
  },
  optimizeDeps: {
    include: ['mermaid', '@dagrejs/dagre'],
  },
});
