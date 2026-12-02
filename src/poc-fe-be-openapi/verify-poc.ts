import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const distDir = resolve(__dirname, 'dist-ap1', 'dist');

async function waitForReady(url: string, timeoutMs = 15000): Promise<void> {
	const start = Date.now();
	while (Date.now() - start < timeoutMs) {
		try {
			const res = await fetch(url);
			if (res.ok) return;
		} catch {
			// retry
		}
		await new Promise((r) => setTimeout(r, 150));
	}
	throw new Error(`Timeout waiting for ${url}`);
}

const mimeTypes: Record<string, string> = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'application/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
};

// /prod/sv-ap1 -> Node.js (3211, ENV_LABEL=prod-node)
// /test/sv-ap1 -> Bun     (3212, ENV_LABEL=test-bun)
// /prod/dist-ap1 と /test/dist-ap1 は完全に同一の dist-ap1/dist/ を配信
const prodBe = spawn('node', ['sv-ap1/src/server-node.ts'], {
	cwd: __dirname,
	env: { ...process.env, PORT: '3211', ENV_LABEL: 'prod-node' },
	stdio: ['ignore', 'pipe', 'pipe'],
});

const testBe = spawn('bun', ['run', 'sv-ap1/src/server-bun.ts'], {
	cwd: __dirname,
	env: { ...process.env, PORT: '3212', ENV_LABEL: 'test-bun' },
	stdio: ['ignore', 'pipe', 'pipe'],
});

const proxy = createServer(async (req, res) => {
	const url = req.url ?? '/';

	// 静的配信: /prod/dist-ap1/... および /test/dist-ap1/... を同一 distDir へ
	const staticMatch = url.match(/^\/(prod|test)\/dist-ap1\/(.*)$/);
	if (staticMatch) {
		const rel = staticMatch[2] || 'index.html';
		const filePath = join(distDir, rel);
		if (!existsSync(filePath)) {
			res.writeHead(404);
			res.end('Not Found');
			return;
		}
		const content = readFileSync(filePath);
		res.writeHead(200, { 'Content-Type': mimeTypes[extname(filePath)] ?? 'application/octet-stream' });
		res.end(content);
		return;
	}

	// API 転送 (プレフィックス除去): /prod/sv-ap1/... -> 3211, /test/sv-ap1/... -> 3212
	const apiMatch = url.match(/^\/(prod|test)\/sv-ap1(\/.*)$/);
	if (apiMatch) {
		const targetPort = apiMatch[1] === 'prod' ? 3211 : 3212;
		const forwardUrl = `http://127.0.0.1:${targetPort}${apiMatch[2]}`;
		const chunks: Buffer[] = [];
		for await (const c of req) chunks.push(Buffer.from(c));
		const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;
		const upstream = await fetch(forwardUrl, {
			method: req.method,
			headers: req.headers['content-type'] ? { 'content-type': String(req.headers['content-type']) } : undefined,
			body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
		});
		const buf = Buffer.from(await upstream.arrayBuffer());
		res.writeHead(upstream.status, {
			'Content-Type': upstream.headers.get('content-type') ?? 'application/octet-stream',
		});
		res.end(buf);
		return;
	}

	res.writeHead(404);
	res.end('Not Found');
});

try {
	await waitForReady('http://127.0.0.1:3211/openapi.json');
	await waitForReady('http://127.0.0.1:3212/openapi.json');
	await new Promise<void>((r) => proxy.listen(3210, '127.0.0.1', () => r()));

	// 1. ビルド済み index.html の相対パス確認 (./assets/...)
	const prodHtml = await (await fetch('http://127.0.0.1:3210/prod/dist-ap1/index.html')).text();
	const testHtml = await (await fetch('http://127.0.0.1:3210/test/dist-ap1/index.html')).text();
	const assetMatch = prodHtml.match(/src="(\.\/assets\/[^"]+)"/);
	if (!assetMatch || prodHtml !== testHtml) {
		throw new Error('ビルド済み index.html が相対パス ./assets/ になっていません');
	}
	console.log(`OK 1. 同一ビルド index.html 相対アセット参照を確認: ${assetMatch[1]}`);

	// 2. /prod/dist-ap1/ と /test/dist-ap1/ から相対解決したアセット JS が両方 200 で取得できる
	const prodAssetUrl = new URL(assetMatch[1], 'http://127.0.0.1:3210/prod/dist-ap1/index.html').href;
	const testAssetUrl = new URL(assetMatch[1], 'http://127.0.0.1:3210/test/dist-ap1/index.html').href;
	const prodAssetStatus = (await fetch(prodAssetUrl)).status;
	const testAssetStatus = (await fetch(testAssetUrl)).status;
	if (prodAssetStatus !== 200 || testAssetStatus !== 200) {
		throw new Error(`アセット取得失敗: prod=${prodAssetStatus}, test=${testAssetStatus}`);
	}
	console.log(`OK 2. 相対解決アセット取得: prod=${prodAssetStatus}, test=${testAssetStatus}`);

	// 3. ../sv-ap1/orders/search を /prod と /test のそれぞれの基準 URL から相対解決して POST
	const prodApiUrl = new URL('../sv-ap1/orders/search', 'http://127.0.0.1:3210/prod/dist-ap1/index.html').href;
	const testApiUrl = new URL('../sv-ap1/orders/search', 'http://127.0.0.1:3210/test/dist-ap1/index.html').href;

	const prodRes = (await (
		await fetch(prodApiUrl, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ page: 1 }),
		})
	).json()) as { envLabel: string; total: number };

	const testRes = (await (
		await fetch(testApiUrl, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ page: 1 }),
		})
	).json()) as { envLabel: string; total: number };

	if (prodRes.envLabel !== 'prod-node' || testRes.envLabel !== 'test-bun') {
		throw new Error(`環境分離失敗: prod=${prodRes.envLabel}, test=${testRes.envLabel}`);
	}
	console.log(`OK 3. 相対パス POST 解決: /prod -> ${prodRes.envLabel} (${prodRes.total}件), /test -> ${testRes.envLabel} (${testRes.total}件)`);

	// 4. CSV ダウンロード (GET) と OpenAPI JSON
	const exportRes = await fetch(new URL('../sv-ap1/orders/export', 'http://127.0.0.1:3210/prod/dist-ap1/index.html').href);
	const csvText = await exportRes.text();
	if (exportRes.status !== 200 || !csvText.includes('ORD-0001')) {
		throw new Error('CSV ダウンロード検証失敗');
	}
	console.log(`OK 4. 相対パス GET ダウンロード: status=${exportRes.status}, bytes=${Buffer.byteLength(csvText)}`);

	console.log('=== ALL POC VERIFICATIONS PASSED ===');
} finally {
	proxy.close();
	prodBe.kill();
	testBe.kill();
}
