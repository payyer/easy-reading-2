import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'es2022',
  noExternal: ['@easyreading/shared'],
  clean: true,
  sourcemap: true,
});
