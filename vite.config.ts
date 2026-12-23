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
    // Whole games are played in some tests. A GitHub runner is about 4x slower than a desktop; time is measured elsewhere.
    testTimeout: 240_000,
    hookTimeout: 120_000,
  },
});
