// Bundles the Electron main process and the stdio MCP bridge into dist-electron/.
// Plain-JS packages (Claude SDK, MCP SDK, express, zod) are bundled in, so the installer ships far
// fewer files. Packages with native code, binaries or their own file layout stay in node_modules.
import { build } from 'esbuild';

const common = {
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  external: ['electron', 'remotion', '@remotion/*', 'react', 'react-dom', 'kokoro-js', '@huggingface/transformers', 'onnxruntime-node', 'onnxruntime-web', 'sharp'],
  sourcemap: true,
  logLevel: 'info',
  // ESM bundles need require() for any CommonJS that esbuild inlines
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
};
await build({ ...common, entryPoints: { main: 'electron/main.ts', mcp: 'server/mcp-stdio.ts' }, outdir: 'dist-electron', outExtension: { '.js': '.mjs' } });
