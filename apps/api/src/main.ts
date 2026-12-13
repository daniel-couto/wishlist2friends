import 'reflect-metadata';
import { loadEnv } from './config/env.js';
import { createHttpApp } from './http-app.js';
import { runTick } from './worker/tick.js';
import { runWorker } from './worker/worker.js';

// One codebase, one image (ADR-0006): ROLE=api serves HTTP, ROLE=worker runs jobs, ROLE=tick runs
// every job once and exits (ADR-0036, for hosts without an always-on process).
const env = loadEnv();

if (env.ROLE === 'tick') {
  await runTick(env);
  process.exit();
} else if (env.ROLE === 'worker') {
  await runWorker(env);
} else {
  const app = await createHttpApp(env);
  await app.listen({ port: env.PORT, host: env.HOST });
}
