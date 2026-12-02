import { serve } from '@hono/node-server';
import { createHonoApp } from './hono-app.ts';

const port = Number(process.env.PORT ?? 3101);
const app = createHonoApp();

serve({ fetch: app.fetch, port, hostname: '127.0.0.1' }, () => {
	console.log(`READY hono-node ${port}`);
});
