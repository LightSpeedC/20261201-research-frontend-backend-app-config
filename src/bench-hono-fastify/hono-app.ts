import { OpenAPIHono, createRoute } from '@hono/zod-openapi';
import { swaggerUI } from '@hono/swagger-ui';
import {
	EXCEL_DUMMY_BUFFER,
	LIST_100_RESPONSE,
	SINGLE_ORDER_RESPONSE,
	SearchRequestSchema,
	SearchResponseSchema,
} from './shared.ts';

export function createHonoApp() {
	const app = new OpenAPIHono();

	const searchRoute = createRoute({
		method: 'post',
		path: '/orders/search',
		request: {
			body: {
				content: {
					'application/json': {
						schema: SearchRequestSchema,
					},
				},
			},
		},
		responses: {
			200: {
				description: '1件検索結果',
				content: {
					'application/json': {
						schema: SearchResponseSchema,
					},
				},
			},
		},
	});

	const searchListRoute = createRoute({
		method: 'post',
		path: '/orders/search-list',
		request: {
			body: {
				content: {
					'application/json': {
						schema: SearchRequestSchema,
					},
				},
			},
		},
		responses: {
			200: {
				description: '100件一覧検索結果',
				content: {
					'application/json': {
						schema: SearchResponseSchema,
					},
				},
			},
		},
	});

	app.openapi(searchRoute, (c) => {
		c.req.valid('json');
		return c.json(SINGLE_ORDER_RESPONSE, 200);
	});

	app.openapi(searchListRoute, (c) => {
		c.req.valid('json');
		return c.json(LIST_100_RESPONSE, 200);
	});

	app.get('/orders/export', () => {
		return new Response(EXCEL_DUMMY_BUFFER, {
			headers: {
				'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
				'Content-Disposition': 'attachment; filename="orders.xlsx"',
			},
		});
	});

	app.doc('/openapi.json', {
		openapi: '3.0.3',
		info: { title: 'sv-ap1 Hono Bench API', version: '1.0.0' },
		servers: [{ url: './' }],
	});

	app.get('/docs', swaggerUI({ url: './openapi.json' }));

	return app;
}
