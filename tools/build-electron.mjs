// Bundles the Electron main process and the stdio MCP bridge into dist-electron/.
// npm packages stay external (they ship in node_modules); our TypeScript is bundled.
import { build } from 'esbuild';

const common = {
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  external: ['electron'],
  sourcemap: true,
  logLevel: 'info',
  // ESM bundles need require() for any CommonJS that esbuild inlines
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
};
await build({ ...common, entryPoints: { main: 'electron/main.ts', mcp: 'server/mcp-stdio.ts' }, outdir: 'dist-electron', outExtension: { '.js': '.mjs' } });
