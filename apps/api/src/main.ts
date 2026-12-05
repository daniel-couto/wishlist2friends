import 'reflect-metadata';
import { loadEnv } from './config/env.js';
import { createHttpApp } from './http-app.js';
import { runWorker } from './worker/worker.js';

// One codebase, one image, two roles (ADR-0006): ROLE=api serves HTTP, ROLE=worker runs jobs.
const env = loadEnv();

if (env.ROLE === 'worker') {
  await runWorker(env);
} else {
  const app = await createHttpApp(env);
  await app.listen({ port: env.PORT, host: env.HOST });
}
