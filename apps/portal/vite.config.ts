import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { courtAssets } from './haiyantang/assets.ts';

export default defineConfig({
  base: '/china-in-time/',
  plugins: [courtAssets('portal')],
  build: {
    target: 'es2022',
    // Start sibling modules together only when this entry is opened.
    modulePreload: { polyfill: false },
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'three-webgl',
              test: /three[\\/]build[\\/]three\.module\.js$/,
              includeDependenciesRecursively: false,
            },
            {
              name: 'three-core',
              test: /three[\\/]build[\\/]three\.core\.js$/,
              includeDependenciesRecursively: false,
            },
          ],
        },
      },
      input: {
        catalog: resolve(import.meta.dirname, 'index.html'),
        haiyantang: resolve(import.meta.dirname, 'haiyantang/index.html'),
      },
    },
  },
});
