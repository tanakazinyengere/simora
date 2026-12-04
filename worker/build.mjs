/**
 * Bundle the Cloudflare Worker with esbuild.
 * Output: worker/dist/worker.js (referenced by wrangler.jsonc).
 */
import { build } from 'esbuild';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';

mkdirSync(new URL('./dist', import.meta.url), { recursive: true });

const result = await build({
  entryPoints: ['worker/src/index.js'],
  outfile: 'worker/dist/worker.js',
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  mainFields: ['browser', 'module', 'main'],
  conditions: ['worker', 'browser', 'import'],
  external: ['node:*'],
  minify: true,
  sourcemap: false,
  metafile: true,
  logLevel: 'warning',
});

const bytes = Object.values(result.metafile.outputs)[0]?.bytes ?? 0;
console.log(`[worker] bundled worker/dist/worker.js (${(bytes / 1024).toFixed(0)} kB)`);

// Cloudflare Pages runs the whole app from web/dist: the Worker goes in as _worker.js (API plus the site's files).
if (existsSync(new URL('../web/dist', import.meta.url))) {
  copyFileSync(new URL('./dist/worker.js', import.meta.url), new URL('../web/dist/_worker.js', import.meta.url));
  writeFileSync(new URL('../web/dist/.assetsignore', import.meta.url), '_worker.js\n'); // so a plain Worker deploy does not publish it as a file
}
