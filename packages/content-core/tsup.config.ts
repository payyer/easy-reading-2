import { defineConfig } from 'tsup';
export default defineConfig({
  entry: [
    'src/index.ts',
    'src/prompts.ts',
    'src/validator.ts',
    'src/schemas.ts',
    'src/providers/types.ts',
    'src/providers/claude.ts',
    'src/providers/factory.ts',
    'src/providers/errors.ts',
  ],
  format: ['esm'],
  platform: 'node',
  target: 'es2022',
  splitting: false,
  clean: true,
  noExternal: ['@easyreading/shared'],
});
