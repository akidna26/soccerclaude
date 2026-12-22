import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// Everything is inlined into one index.html so the prototype runs from any static host or file share.
export default defineConfig({ base: './', plugins: [viteSingleFile()], build: { target: 'es2022', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 9000 } });
