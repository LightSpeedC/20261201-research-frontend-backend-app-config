import Fastify from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import {
	jsonSchemaTransform,
	serializerCompiler,
	validatorCompiler,
	type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import {
	EXCEL_DUMMY_BUFFER,
	LIST_100_RESPONSE,
	SINGLE_ORDER_RESPONSE,
	SearchRequestSchema,
	SearchResponseSchema,
} from './shared.ts';

const port = Number(process.env.PORT ?? 3103);
const app = Fastify({ logger: false });

app.setValidatorCompiler(validatorCompiler);
app.setSerializerCompiler(serializerCompiler);

await app.register(swagger, {
	openapi: {
		info: { title: 'sv-ap1 Fastify Bench API', version: '1.0.0' },
	},
	transform: jsonSchemaTransform,
});

await app.register(swaggerUi, { routePrefix: '/docs' });

const typed = app.withTypeProvider<ZodTypeProvider>();

typed.post(
	'/orders/search',
	{
		schema: {
			body: SearchRequestSchema,
			response: {
				200: SearchResponseSchema,
			},
		},
	},
	async () => SINGLE_ORDER_RESPONSE,
);

typed.post(
	'/orders/search-list',
	{
		schema: {
			body: SearchRequestSchema,
			response: {
				200: SearchResponseSchema,
			},
		},
	},
	async () => LIST_100_RESPONSE,
);

app.get('/orders/export', async (_req, reply) => {
	return reply
		.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
		.header('Content-Disposition', 'attachment; filename="orders.xlsx"')
		.send(EXCEL_DUMMY_BUFFER);
});

await app.listen({ port, host: '127.0.0.1' });
console.log(`READY fastify ${port}`);
