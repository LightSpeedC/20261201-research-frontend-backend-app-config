import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import autocannon from 'autocannon';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..', '..');

type Target = {
	name: string;
	cmd: string;
	args: string[];
	port: number;
	openapiPath: string;
};

const targets: Target[] = [
	{ name: 'Hono (Node.js)', cmd: 'node', args: ['hono-node.ts'], port: 3101, openapiPath: '/openapi.json' },
	{ name: 'Hono (Bun)', cmd: 'bun', args: ['run', 'hono-bun.ts'], port: 3102, openapiPath: '/openapi.json' },
	{ name: 'Fastify (Node.js)', cmd: 'node', args: ['fastify-app.ts'], port: 3103, openapiPath: '/docs/json' },
	{ name: 'Fastify (Bun)', cmd: 'bun', args: ['run', 'fastify-app.ts'], port: 3104, openapiPath: '/docs/json' },
];

type Scenario = {
	id: string;
	label: string;
	method: 'GET' | 'POST';
	path: string;
	body?: string;
	headers?: Record<string, string>;
};

const scenarios: Scenario[] = [
	{
		id: 'post-small',
		label: 'POST /orders/search (1件 JSON + Zod検証)',
		method: 'POST',
		path: '/orders/search',
		body: JSON.stringify({ customerCode: 'CUST-1001', page: 1, pageSize: 20 }),
		headers: { 'content-type': 'application/json' },
	},
	{
		id: 'post-list100',
		label: 'POST /orders/search-list (100件 JSON + Zod検証)',
		method: 'POST',
		path: '/orders/search-list',
		body: JSON.stringify({ customerCode: 'CUST-1001', page: 1, pageSize: 100 }),
		headers: { 'content-type': 'application/json' },
	},
	{
		id: 'get-export',
		label: 'GET /orders/export (64KB バイナリ)',
		method: 'GET',
		path: '/orders/export',
	},
];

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

function runCannon(opts: autocannon.Options): Promise<autocannon.Result> {
	return new Promise((resolvePromise, rejectPromise) => {
		autocannon(opts, (err, res) => {
			if (err) rejectPromise(err);
			else resolvePromise(res);
		});
	});
}

type BenchRow = {
	target: string;
	scenario: string;
	rpsAvg: number;
	latencyAvgMs: number;
	latencyP99Ms: number;
	throughputMBs: number;
	errors: number;
	non2xx: number;
};

const results: BenchRow[] = [];

for (const target of targets) {
	console.log(`\n=== Starting ${target.name} (port ${target.port}) ===`);
	const child = spawn(target.cmd, target.args, {
		cwd: __dirname,
		env: { ...process.env, PORT: String(target.port) },
		stdio: ['ignore', 'pipe', 'pipe'],
	});

	let stderrBuf = '';
	child.stderr.on('data', (d) => {
		stderrBuf += d.toString();
	});

	try {
		await waitForReady(`http://127.0.0.1:${target.port}${target.openapiPath}`);

		for (const sc of scenarios) {
			const url = `http://127.0.0.1:${target.port}${sc.path}`;
			// Warmup 2s
			await runCannon({
				url,
				method: sc.method,
				body: sc.body,
				headers: sc.headers,
				connections: 50,
				duration: 2,
			});

			// Measure 5s
			const res = await runCannon({
				url,
				method: sc.method,
				body: sc.body,
				headers: sc.headers,
				connections: 50,
				duration: 5,
			});

			const row: BenchRow = {
				target: target.name,
				scenario: sc.id,
				rpsAvg: Math.round(res.requests.average),
				latencyAvgMs: Number(res.latency.average.toFixed(2)),
				latencyP99Ms: Number(res.latency.p99.toFixed(2)),
				throughputMBs: Number((res.throughput.average / (1024 * 1024)).toFixed(2)),
				errors: res.errors,
				non2xx: res.non2xx,
			};
			results.push(row);
			console.log(
				`  [${sc.id}] RPS: ${row.rpsAvg} req/s | avg: ${row.latencyAvgMs} ms | p99: ${row.latencyP99Ms} ms | ${row.throughputMBs} MB/s | err: ${row.errors} / non2xx: ${row.non2xx}`,
			);
		}
	} catch (err) {
		console.error(`Failed on ${target.name}:`, err, stderrBuf);
		throw err;
	} finally {
		child.kill();
		await new Promise((r) => setTimeout(r, 300));
	}
}

mkdirSync(resolve(projectRoot, 'tmp'), { recursive: true });
writeFileSync(
	resolve(projectRoot, 'tmp', 'bench-result.json'),
	JSON.stringify(
		{
			timestamp: new Date().toISOString(),
			nodeVersion: process.version,
			connections: 50,
			durationSec: 5,
			results,
		},
		null,
		2,
	),
	'utf8',
);

console.log('\n=== SUMMARY ===');
console.table(results);
