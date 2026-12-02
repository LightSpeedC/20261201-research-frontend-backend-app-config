# Hono vs Fastify 比較・実測ベンチマークと従来運用の引き継ぎ設計

Node.js (v26.13.1) と Bun (1.4.4) 上での実測ベンチマーク、コード例、および従来の相対パス配布 (/prod・/test) とほぼ全部 POST 運用の引き継ぎ方をまとめる。

> 📅 作成: 2026-12-02 / 更新: 2026-12-02

[⌂](../../README.md)

## 目次

1. [従来の運用構成と本資料の目的](#1-従来の運用構成と本資料の目的)
2. [Node.js / Bun 実測ベンチマーク結果](#2-nodejs--bun-実測ベンチマーク結果)
3. [実装コード例比較 (POST ＋ Excel GET ＋ Swagger)](#3-実装コード例比較-post--excel-get--swagger)
4. [/prod・/test 同一配布とほぼ全部 POST の引き継ぎ](#4-prodtest-同一配布とほぼ全部-post-の引き継ぎ)
5. [Hono vs Fastify の最終判断軸](#5-hono-vs-fastify-の最終判断軸)
6. [次の検証ステップ](#6-次の検証ステップ)

## 1. 従来の運用構成と本資料の目的

[FE・BE 比較と Tomcat 移行観点](r261202-04-fe-be比較とtomcat移行観点.md)で絞った **Hono** と **Fastify** について、実際の現場運用に即した形で比較・実測した。

- **通信スタイル:** FE は `./index.html` ベースで、API は `../sv-api/...` へ **POST (JSON-RPC 類似プロトコル)** を送信。画像や Excel ダウンロード以外はほぼすべて POST
- **環境分離と同一ビルド配布:** `http://server/prod/dist-ap1/index.html`・`/prod/sv-ap1/...` と `/test/dist-ap1/index.html`・`/test/sv-ap1/...` のように環境プレフィックスで分け、Tomcat では同一の `dist-ap1.war`・`sv-ap1.war` を本番と試験へ配布していた

## 2. Node.js / Bun 実測ベンチマーク結果

同じ 3 エンドポイントを実装した最小サンプル (`src/bench-hono-fastify/`) を Windows 実機で起動し、`autocannon` (並列接続 50・ウォームアップ 2 秒・本計測 5 秒・HTTP keep-alive) で 4 パターンを計測した。全パターンでエラー 0 件・非 2xx 応答 0 件を確認済み。

- **計測環境:** Windows / Node.js `v26.13.1` / Bun `1.4.4` / Fastify `logger: false` (Hono と条件を揃えるためログ無効)
- **シナリオ 1 (`post-small`):** `POST /orders/search` — リクエスト JSON を Zod 検証し、1 件の注文 JSON を返却
- **シナリオ 2 (`post-list100`):** `POST /orders/search-list` — リクエスト JSON を Zod 検証し、100 件の注文 JSON 配列を返却
- **シナリオ 3 (`get-export`):** `GET /orders/export` — 64KB のバイナリ (Excel 想定) を返却

### 実測値一覧

| 対象 | シナリオ | 平均 RPS (req/s) | 平均レイテンシ (ms) | p99 レイテンシ (ms) | スループット (MB/s) |
|---|---|---:|---:|---:|---:|
| Hono (Bun) | `post-small` (1 件 JSON) | **25,406** | 1.44 | 3 | 8.04 |
| Fastify (Node.js) | `post-small` (1 件 JSON) | **21,643** | 1.84 | 3 | 8.15 |
| Fastify (Bun) | `post-small` (1 件 JSON) | 18,190 | 2.22 | 4 | 6.85 |
| Hono (Node.js) | `post-small` (1 件 JSON) | 10,404 | 4.35 | 11 | 3.76 |
| Hono (Bun) | `post-list100` (100 件 JSON) | **8,857** | 5.14 | 8 | 203.69 |
| Hono (Node.js) | `post-list100` (100 件 JSON) | **5,923** | 7.95 | 17 | 136.44 |
| Fastify (Bun) | `post-list100` (100 件 JSON) | 4,420 | 10.80 | 14 | 101.88 |
| Fastify (Node.js) | `post-list100` (100 件 JSON) | 4,078 | 11.75 | 16 | 93.99 |
| Fastify (Node.js) | `get-export` (64KB バイナリ) | **14,738** | 2.87 | 6 | 924.75 |
| Hono (Bun) | `get-export` (64KB バイナリ) | **14,222** | 3.01 | 6 | 891.75 |
| Fastify (Bun) | `get-export` (64KB バイナリ) | 13,358 | 3.24 | 6 | 838.15 |
| Hono (Node.js) | `get-export` (64KB バイナリ) | 11,785 | 3.75 | 7 | 739.55 |

### 実測から分かった 3 つの重要ポイント

1. **小 JSON の Node.js 同士では Fastify が約 2.1 倍速い (21,643 vs 10,404 req/s):** Fastify は Node.js の `http` を直接扱うのに対し、Hono (Node.js) は `@hono/node-server` による Web 標準 `Request / Response` 変換オーバーヘッドが入る。一方、**Bun 上の Hono (25,406 req/s)** は `Bun.serve` が Web 標準をネイティブ処理するため全パターン中最速だった。
2. **100 件 JSON で Hono が Fastify を逆転した理由:** `fastify-type-provider-zod` の `serializerCompiler` は、レスポンスの 100 件すべての要素に対して毎回実行時 Zod 検証を行ってからシリアライズするためコストが乗る (一方、不要フィールドを自動除去できる安全性がある)。Hono (`@hono/zod-openapi`) はレスポンス側を型チェックのみとし実行時は直接 `JSON.stringify` する。Fastify 本来の高速シリアライズ (`fast-json-stringify`) を活かすなら TypeBox / JSON Schema を使う構成になる。
3. **実務上の余裕:** 4 パターンすべてが 1 プロセスだけで **4,000〜25,000 req/s・バイナリ 740〜925 MB/s** を処理できており、DB クエリ (10〜50ms) が支配的な 2,000〜10,000 人規模の業務アプリでは、いずれを選んでも HTTP 層がボトルネックになる可能性は極めて低い。

> [!IMPORTANT]
> **実測で見つかった Swagger 相対パスの挙動差とプロキシ配下の注意:** `@fastify/swagger` に `servers: [{ url: './' }]` を渡すと、`/docs/json` 取得時に内部の URL パーサが `ERR_INVALID_URL` (HTTP 500) を返した。`@hono/zod-openapi` は相対 URL `'./'` をそのまま受け付けた。また、プレフィックス除去を行うリバースプロキシ配下で Swagger UI を公開する場合は、`/docs` の末尾スラッシュ有無による `./` の解決ズレや静的アセットパスを含めてプロキシ経由で実機確認する (あるいは本番環境では Swagger UI を公開せず試験・開発環境のみ有効にする)。

## 3. 実装コード例比較 (POST ＋ Excel GET ＋ Swagger)

実測に使用したコード本体は `src/bench-hono-fastify/` に配置している。以下は書き方対比の抜粋である (実測時は Hono と条件を揃えるため Fastify も `logger: false` で計測。Excel GET を Swagger に載せる場合は `createRoute` / `schema` 付きで登録する)。

### Hono (`@hono/zod-openapi` ＋ `@hono/swagger-ui`)

```typescript
const app = new OpenAPIHono();

const searchRoute = createRoute({
	method: 'post',
	path: '/orders/search',
	request: { body: { content: { 'application/json': { schema: SearchRequestSchema } } } },
	responses: { 200: { description: '検索結果', content: { 'application/json': { schema: SearchResponseSchema } } } },
});

app.openapi(searchRoute, (c) => {
	const body = c.req.valid('json');
	return c.json(result, 200);
});

app.get('/orders/export', () => new Response(excelBuffer, {
	headers: {
		'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
		'Content-Disposition': 'attachment; filename="orders.xlsx"',
	},
}));

app.doc('/openapi.json', { openapi: '3.0.3', info: { title: 'sv-ap1', version: '1.0.0' }, servers: [{ url: './' }] });
app.get('/docs', swaggerUI({ url: './openapi.json' }));
```

### Fastify (`@fastify/swagger` ＋ `fastify-type-provider-zod`)

```typescript
const app = Fastify({ logger: true }); // Pino 構造化ログ内蔵
app.setValidatorCompiler(validatorCompiler);
app.setSerializerCompiler(serializerCompiler);

await app.register(swagger, { openapi: { info: { title: 'sv-ap1', version: '1.0.0' } }, transform: jsonSchemaTransform });
await app.register(swaggerUi, { routePrefix: '/docs' });

const typed = app.withTypeProvider<ZodTypeProvider>();

typed.post('/orders/search', {
	schema: { body: SearchRequestSchema, response: { 200: SearchResponseSchema } },
}, async (req) => result);

app.get('/orders/export', async (_req, reply) => reply
	.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
	.header('Content-Disposition', 'attachment; filename="orders.xlsx"')
	.send(excelBuffer));
```

## 4. /prod・/test 同一配布とほぼ全部 POST の引き継ぎ

Tomcat で行っていた `dist-ap1.war`・`sv-ap1.war` の同一ビルド配布と、ほぼ全部 POST の通信スタイルは、そのまま Node.js / Bun 構成へ無理なく移行できる。

| 対象 | 移行後の構成方法 |
|---|---|
| FE (`dist-ap1`) | `vite.config.ts` に **`base: './'`** を指定して相対パスでビルド。API 呼び出しも従来どおり `../sv-ap1/...` の相対パスにすれば、**同一の `dist/` を `/prod/dist-ap1/` と `/test/dist-ap1/` に再ビルドなしで配布可能** (この相対パス運用を成立させるには、SPA ルーティングは **`HashRouter` (`#/orders/123`)** 等で URL パス階層を変えない前提にする。BrowserHistory で深いパスにすると相対基準がずれて 404 になる) |
| BE (`sv-ap1`) | リバースプロキシ (Nginx / Apache / IIS) で `/prod/sv-ap1/` → `127.0.0.1:3001/`、`/test/sv-ap1/` → `127.0.0.1:4001/` のように**プレフィックスを剥がして転送**すれば、BE も本番・試験へ同一ビルド物を配布できる |
| ローカル HMR 開発 | Vite の `server.proxy` で `/sv-ap1` をローカル BE ポートへ転送し、本番と同じ相対パス構造のまま HMR 開発を行う |
| ほぼ全部 POST 運用 | 1 エンドポイントに全メソッドを集約すると Swagger UI が見にくくなるため、**`POST /orders/search`・`POST /orders/save` のように機能ごとにパスを分けた POST (RPC-over-POST)** にすると、従来の開発感覚を保ったまま Swagger UI・アクセスログ集計・`openapi-typescript` 型生成の恩恵をすべて受けられる |

## 5. Hono vs Fastify の最終判断軸

| 重視する方針 | 推奨 | 理由 |
|---|---|---|
| Node.js / Bun 両対応・最小依存・相対パス Swagger | **Hono** | Bun 上で全パターン最速 (25,406 req/s)、Node.js でも 100 件 JSON で 5,923 req/s。同一アプリコードで両ランタイム対応でき、相対パス `./` の OpenAPI も素直に動く |
| Node.js LTS 固定・Pino ログ内蔵・サーバ基盤一式 | **Fastify** | Node.js 上の小 JSON (21,643 req/s)・バイナリ (924.75 MB/s) が非常に速く、構造化ログ・プラグイン隔離・ライフサイクルフックが標準で揃う (大量 JSON 応答では TypeBox かシリアライザ設計を意識する) |

## 6. 次の検証ステップ

1. **FE ＋ BE 連携の最小テンプレート作成:** Vite (`base: './'` ＋ React HMR ＋ `server.proxy`) から `../sv-ap1/orders/search` へ POST し、`openapi-typescript` で型生成する一連の流れを確認する
2. **Kysely / Knex.js の DB 接続検証:** SQLite3 (開発) と PostgreSQL / Oracle (Thin モード) の切替コードを組み込み、Node.js LTS と Bun での動作を実測する

[⌂](../../README.md)
