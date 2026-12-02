import { useEffect, useState } from 'react';
import { HashRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { apiClient } from './api/client';
import type { components } from './api/schema';

type Order = {
	id: string;
	orderDate: string;
	customerCode: string;
	customerName: string;
	amount: string;
	status: 'DRAFT' | 'CONFIRMED' | 'SHIPPED';
};

// components 型が未使用にならないよう参照 (schema.d.ts 生成確認用)
export type _SchemaCheck = components;

function OrderListPage() {
	const [customerCode, setCustomerCode] = useState('');
	const [orders, setOrders] = useState<Order[]>([]);
	const [envLabel, setEnvLabel] = useState('');
	const [error, setError] = useState('');

	async function handleSearch() {
		setError('');
		const { data, error: apiErr } = await apiClient.POST('/orders/search', {
			body: {
				customerCode: customerCode || undefined,
				page: 1,
			},
		});
		if (apiErr || !data) {
			setError('検索に失敗しました');
			return;
		}
		setOrders(data.items);
		setEnvLabel(data.envLabel);
	}

	useEffect(() => {
		void handleSearch();
	}, []);

	return (
		<div>
			<h2>注文一覧 (接続先: {envLabel || '未取得'})</h2>
			<div style={{ marginBottom: 12 }}>
				<input
					value={customerCode}
					onChange={(e) => setCustomerCode(e.target.value)}
					placeholder="顧客コード (例: CUST-1001)"
				/>
				<button type="button" onClick={() => void handleSearch()} style={{ marginLeft: 8 }}>
					検索 (POST)
				</button>
				<a href="../sv-ap1/orders/export" style={{ marginLeft: 12 }}>
					CSV ダウンロード (GET)
				</a>
			</div>
			{error && <p style={{ color: 'crimson' }}>{error}</p>}
			<table border={1} cellPadding={6} style={{ borderCollapse: 'collapse' }}>
				<thead>
					<tr>
						<th>ID</th>
						<th>日付</th>
						<th>顧客コード</th>
						<th>顧客名</th>
						<th>金額</th>
						<th>状態</th>
					</tr>
				</thead>
				<tbody>
					{orders.map((o) => (
						<tr key={o.id}>
							<td>{o.id}</td>
							<td>{o.orderDate}</td>
							<td>{o.customerCode}</td>
							<td>{o.customerName}</td>
							<td style={{ textAlign: 'right' }}>{o.amount}</td>
							<td>{o.status}</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

function OrderCreatePage() {
	const [customerCode, setCustomerCode] = useState('CUST-1003');
	const [customerName, setCustomerName] = useState('新規取引先株式会社');
	const [amount, setAmount] = useState('50000');
	const [message, setMessage] = useState('');

	async function handleCreate() {
		setMessage('');
		const { data, error } = await apiClient.POST('/orders/create', {
			body: { customerCode, customerName, amount },
		});
		if (error || !data) {
			setMessage('登録に失敗しました');
			return;
		}
		setMessage(`登録しました: ${data.id}`);
	}

	return (
		<div>
			<h2>注文登録</h2>
			<div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 360 }}>
				<input value={customerCode} onChange={(e) => setCustomerCode(e.target.value)} placeholder="顧客コード" />
				<input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="顧客名" />
				<input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="金額 (数字)" />
				<button type="button" onClick={() => void handleCreate()}>
					登録 (POST)
				</button>
			</div>
			{message && <p>{message}</p>}
		</div>
	);
}

export function App() {
	return (
		<HashRouter>
			<div style={{ fontFamily: 'sans-serif', padding: 20 }}>
				<h1>受注管理 PoC (Vite base: &apos;./&apos; ＋ HashRouter ＋ OpenAPI)</h1>
				<nav style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
					<Link to="/orders">注文一覧</Link>
					<Link to="/new">注文登録</Link>
					<a href="../sv-ap1/docs" target="_blank" rel="noreferrer">
						Swagger UI
					</a>
				</nav>
				<Routes>
					<Route path="/orders" element={<OrderListPage />} />
					<Route path="/new" element={<OrderCreatePage />} />
					<Route path="*" element={<Navigate to="/orders" replace />} />
				</Routes>
			</div>
		</HashRouter>
	);
}
