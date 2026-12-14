import { defineConfig } from 'vite';

export default defineConfig({
  base: '/china-in-time/',
  build: { target: 'es2022', modulePreload: false },
});
