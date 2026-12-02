import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { swaggerUI } from '@hono/swagger-ui';

export const OrderSchema = z.object({
	id: z.string(),
	orderDate: z.string(),
	customerCode: z.string(),
	customerName: z.string(),
	amount: z.string(),
	status: z.enum(['DRAFT', 'CONFIRMED', 'SHIPPED']),
});

export type Order = z.infer<typeof OrderSchema>;

export const SearchOrdersReqSchema = z.object({
	customerCode: z.string().optional(),
	page: z.number().int().min(1).default(1),
});

export const SearchOrdersResSchema = z.object({
	items: z.array(OrderSchema),
	total: z.number().int(),
	envLabel: z.string(),
});

export const CreateOrderReqSchema = z.object({
	customerCode: z.string().min(1),
	customerName: z.string().min(1),
	amount: z.string().regex(/^\d+$/),
});

export function createApp(envLabel = process.env.ENV_LABEL ?? 'local') {
	const app = new OpenAPIHono();

	const orders: Order[] = [
		{
			id: 'ORD-0001',
			orderDate: '2026-12-02',
			customerCode: 'CUST-1001',
			customerName: 'サンプル商事株式会社',
			amount: '125000',
			status: 'CONFIRMED',
		},
		{
			id: 'ORD-0002',
			orderDate: '2026-12-02',
			customerCode: 'CUST-1002',
			customerName: 'テスト工業株式会社',
			amount: '340000',
			status: 'DRAFT',
		},
	];

	const searchRoute = createRoute({
		method: 'post',
		path: '/orders/search',
		summary: '注文一覧を検索する',
		request: {
			body: {
				content: {
					'application/json': { schema: SearchOrdersReqSchema },
				},
			},
		},
		responses: {
			200: {
				description: '検索結果',
				content: {
					'application/json': { schema: SearchOrdersResSchema },
				},
			},
		},
	});

	const createOrderRoute = createRoute({
		method: 'post',
		path: '/orders/create',
		summary: '注文を新規登録する',
		request: {
			body: {
				content: {
					'application/json': { schema: CreateOrderReqSchema },
				},
			},
		},
		responses: {
			200: {
				description: '登録された注文',
				content: {
					'application/json': { schema: OrderSchema },
				},
			},
		},
	});

	app.openapi(searchRoute, (c) => {
		const { customerCode } = c.req.valid('json');
		const filtered = customerCode
			? orders.filter((o) => o.customerCode.includes(customerCode))
			: orders;
		return c.json({ items: filtered, total: filtered.length, envLabel }, 200);
	});

	app.openapi(createOrderRoute, (c) => {
		const body = c.req.valid('json');
		const next: Order = {
			id: `ORD-${String(orders.length + 1).padStart(4, '0')}`,
			orderDate: '2026-12-02',
			customerCode: body.customerCode,
			customerName: body.customerName,
			amount: body.amount,
			status: 'DRAFT',
		};
		orders.push(next);
		return c.json(next, 200);
	});

	app.get('/orders/export', () => {
		const csv = ['id,orderDate,customerCode,customerName,amount,status']
			.concat(
				orders.map(
					(o) => `${o.id},${o.orderDate},${o.customerCode},${o.customerName},${o.amount},${o.status}`,
				),
			)
			.join('\r\n');
		return new Response(new Uint8Array(Buffer.from('\uFEFF' + csv, 'utf8')), {
			headers: {
				'Content-Type': 'text/csv; charset=utf-8',
				'Content-Disposition': 'attachment; filename="orders.csv"',
			},
		});
	});

	app.doc('/openapi.json', {
		openapi: '3.0.3',
		info: { title: 'sv-ap1 API', version: '1.0.0' },
		servers: [{ url: './' }],
	});

	app.get('/docs', swaggerUI({ url: './openapi.json' }));

	return app;
}
