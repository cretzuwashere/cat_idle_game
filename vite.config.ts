import { defineConfig } from 'vitest/config';

// The base is the same for dev, preview and production, so path mistakes show up locally.
// Build URLs at runtime with import.meta.env.BASE_URL.
export default defineConfig({
  base: '/cat_idle_game/',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: { target: 'es2023', sourcemap: true },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30_000,
  },
});
