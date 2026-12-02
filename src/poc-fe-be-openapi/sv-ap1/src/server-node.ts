import { serve } from '@hono/node-server';
import { createApp } from './app.ts';

const port = Number(process.env.PORT ?? 3201);
const app = createApp(process.env.ENV_LABEL ?? 'node');

serve({ fetch: app.fetch, port, hostname: '127.0.0.1' }, () => {
	console.log(`READY sv-ap1 (node) port=${port}`);
});
