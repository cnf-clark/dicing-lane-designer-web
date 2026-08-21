import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  // Relative asset paths + everything inlined into one index.html, so the
  // production build can be opened directly via file:// (double-click, no
  // server) -- Chrome refuses to load external type="module" scripts over
  // file://, and the default absolute "/assets/..." paths only resolve
  // correctly when served from a host root anyway.
  base: './',
  plugins: [react(), viteSingleFile()],
  // This project lives in a Dropbox-synced folder; Dropbox's file locking
  // races with Vite's atomic dep-cache renames inside node_modules/.vite,
  // causing intermittent "EBUSY: resource busy or locked" dev-server errors.
  // Keeping the cache outside the synced tree avoids the conflict.
  cacheDir: join(tmpdir(), 'vite-cache-dicing-lane-designer-web'),
});
