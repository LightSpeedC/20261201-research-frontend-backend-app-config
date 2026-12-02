import { createHonoApp } from './hono-app.ts';

const port = Number(process.env.PORT ?? 3102);
const app = createHonoApp();

Bun.serve({
	fetch: app.fetch,
	port,
	hostname: '127.0.0.1',
});

console.log(`READY hono-bun ${port}`);
