import { z } from 'zod';

export const OrderItemSchema = z.object({
	id: z.string(),
	orderDate: z.string(),
	customerCode: z.string(),
	customerName: z.string(),
	status: z.string(),
	amount: z.string(),
	tax: z.string(),
	memo: z.string(),
});

export const SearchRequestSchema = z.object({
	customerCode: z.string().optional(),
	page: z.number().int().min(1).default(1),
	pageSize: z.number().int().min(1).max(200).default(100),
});

export const SearchResponseSchema = z.object({
	items: z.array(OrderItemSchema),
	total: z.number().int(),
});

export type OrderItem = z.infer<typeof OrderItemSchema>;
export type SearchResponse = z.infer<typeof SearchResponseSchema>;

export const SINGLE_ORDER_RESPONSE: SearchResponse = {
	items: [
		{
			id: 'ORD-20261202-0001',
			orderDate: '2026-12-02',
			customerCode: 'CUST-1001',
			customerName: 'サンプル商事株式会社',
			status: 'CONFIRMED',
			amount: '125000',
			tax: '12500',
			memo: '通常配送',
		},
	],
	total: 1,
};

export const LIST_100_RESPONSE: SearchResponse = {
	items: Array.from({ length: 100 }, (_, i) => ({
		id: `ORD-20261202-${String(i + 1).padStart(4, '0')}`,
		orderDate: '2026-12-02',
		customerCode: `CUST-${1000 + (i % 50)}`,
		customerName: `取引先サンプル株式会社 第${(i % 20) + 1}営業所`,
		status: i % 3 === 0 ? 'CONFIRMED' : i % 3 === 1 ? 'SHIPPED' : 'DRAFT',
		amount: String((i + 1) * 12500),
		tax: String((i + 1) * 1250),
		memo: `業務注文明細サンプル #${i + 1}`,
	})),
	total: 100,
};

export const EXCEL_DUMMY_BUFFER = Buffer.alloc(65536, 0x50);
