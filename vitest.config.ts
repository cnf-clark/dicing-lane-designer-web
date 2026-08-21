import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // See vite.config.ts for why this cache lives outside the Dropbox-synced tree.
  cacheDir: join(tmpdir(), 'vite-cache-dicing-lane-designer-web'),
  test: {
    environment: 'node',
    globals: true,
  },
});
