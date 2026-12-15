import { startServer } from './index.ts';

startServer().catch((e) => {
  console.error(e);
  process.exit(1);
});
