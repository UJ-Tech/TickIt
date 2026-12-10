import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

const resolve = (path) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [tailwindcss()],
  build: {
    rolldownOptions: {
      input: {
        home: resolve('./index.html'),
        privacy: resolve('./privacy/index.html'),
        terms: resolve('./terms/index.html'),
      },
    },
  },
});
