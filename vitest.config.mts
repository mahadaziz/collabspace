import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Deliberately not DATABASE_URL, which may point at a database with real
// documents in it. The default matches docker-compose.yml.
const databaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://postgres:postgres@localhost:5432/collabspace_test?schema=public';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: './tests/global-setup.ts',
    env: {
      DATABASE_URL: databaseUrl,
      DATABASE_URL_UNPOOLED: databaseUrl,
      AUTH_SECRET: 'only-used-by-the-tests',
    },
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
