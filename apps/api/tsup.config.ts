import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'es2022',
  noExternal: ['@easyreading/shared'],
  // Keep import.meta.url anchored in content-core so its licensed wordlists resolve.
  external: ['@easyreading/content-core'],
  clean: true,
  sourcemap: true,
});
