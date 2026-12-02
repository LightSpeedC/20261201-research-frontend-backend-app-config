# FE・BE 連携最小 PoC 検証 (Vite base:'./' ＋ HashRouter ＋ OpenAPI)

Hono (sv-ap1) と React 19 ＋ Vite (dist-ap1) の最小連携テンプレートを構築し、OpenAPI 型生成と /prod・/test 同一ビルド相対パス配布を実測検証した結果をまとめる。

> 📅 作成: 2026-12-02 / 更新: 2026-12-02

[⌂](../../README.md)

## 目次

1. [PoC の目的とフォルダ構成](#1-poc-の目的とフォルダ構成)
2. [OpenAPI 型生成と型安全クライアント](#2-openapi-型生成と型安全クライアント)
3. [/prod・/test 同一ビルド相対パス配布の実測結果](#3-prodtest-同一ビルド相対パス配布の実測結果)
4. [ローカル HMR 開発と検証手順](#4-ローカル-hmr-開発と検証手順)
5. [確認できた点と次のステップ](#5-確認できた点と次のステップ)

## 1. PoC の目的とフォルダ構成

[Hono vs Fastify 比較とベンチマーク](r261202-05-hono-fastify比較とベンチマーク.md)で設計した「Vite 相対パスビルド (`base: './'`) ＋ `HashRouter` ＋ OpenAPI 型生成 ＋ Hono (Node.js / Bun 両対応)」が一連のワークフローとして破綻なく動くかを、実機コード (`src/poc-fe-be-openapi/`) で検証した。

```text
src/poc-fe-be-openapi/
├── package.json              # ルート実行スクリプト
├── verify-poc.ts             # /prod (Node.js) ・ /test (Bun) 模擬プロキシ自動検証
├── sv-ap1/                   # BE: Hono (@hono/zod-openapi + Swagger UI) — 依存 9 パッケージ
│   ├── package.json
│   └── src/
│       ├── app.ts            # POST /orders/search, POST /orders/create, GET /orders/export, /openapi.json, /docs
│       ├── server-node.ts    # Node.js 起動 (@hono/node-server)
│       └── server-bun.ts     # Bun 起動 (Bun.serve)
└── dist-ap1/                 # FE: Vite 6 + React 19 + HashRouter + openapi-fetch — 依存 101 パッケージ
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts        # base: './', server.proxy で /sv-ap1 を BE へ転送
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx           # 注文検索 (POST)・新規登録 (POST)・CSV ダウンロード (GET)
        └── api/
            ├── schema.d.ts   # openapi-typescript で自動生成
            └── client.ts     # createClient<paths>({ baseUrl: '../sv-ap1' })
```

## 2. OpenAPI 型生成と型安全クライアント

BE 側で Zod スキーマから生成した `/openapi.json` を入力に、FE 側で `openapi-typescript` を実行して型定義 (`src/api/schema.d.ts`) を自動生成し、`openapi-fetch` で型安全に POST リクエストを送信する。

```typescript
// dist-ap1/src/api/client.ts
import createClient from 'openapi-fetch';
import type { paths } from './schema';

export const apiClient = createClient<paths>({
	baseUrl: '../sv-ap1',
});
```

- **型生成の実測:** `openapi-typescript http://127.0.0.1:3201/openapi.json -o src/api/schema.d.ts` が **72.4ms** で完了
- **型チェックと本番ビルドの実測:** `tsc --noEmit && vite build` がエラー 0 件・**845ms** で完了 (`dist/index.html` 0.31 kB / `dist/assets/index-CCV5P29v.js` 273.20 kB、gzip 87.03 kB)
- BE 側でリクエスト・レスポンスの Zod スキーマを変更して `gen:api` を流せば、FE 側の不一致が `tsc --noEmit` で即座に検出される

## 3. /prod・/test 同一ビルド相対パス配布の実測結果

`verify-poc.ts` にて、同一のビルド成果物 (`dist-ap1/dist/`) を `/prod/dist-ap1/` と `/test/dist-ap1/` の両方へ配信し、`/prod/sv-ap1/` を Node.js (`v26.13.1`、`ENV_LABEL=prod-node`)、`/test/sv-ap1/` を Bun (`1.4.4`、`ENV_LABEL=test-bun`) へプレフィックス除去転送する模擬リバースプロキシで検証した。

| 検証項目 | 結果 | 確認内容 |
|---|---|---|
| 1. 相対アセット参照 | ✅ **合格** | ビルド済み `dist/index.html` のスクリプト参照が `./assets/index-CCV5P29v.js` になっていることを確認 |
| 2. 同一ビルドの相対取得 | ✅ **合格** | `/prod/dist-ap1/index.html`・`/test/dist-ap1/index.html` の両方から相対解決した JS が `200 OK` で取得完了 |
| 3. 相対パス POST 振り分け | ✅ **合格** | `../sv-ap1/orders/search` (POST) が `/prod` では `prod-node` (2 件)、`/test` では `test-bun` (2 件) へ正しく到達 |
| 4. 相対パス GET ダウンロード | ✅ **合格** | `../sv-ap1/orders/export` (GET) が `200 OK` で UTF-8 BOM 付き CSV (203 バイト) を返却 |

> [!IMPORTANT]
> **ローカル・試験・本番でコード変更ゼロになる設計と運用上の前提:** FE が `baseUrl: '../sv-ap1'` と `HashRouter` (`#/orders`) を使う設計により、ローカル Vite (`http://localhost:5173/`) では `/sv-ap1/...` へ解決して `server.proxy` が BE へ転送し、本番 (`/prod/dist-ap1/`) では `/prod/sv-ap1/...`、試験 (`/test/dist-ap1/`) では `/test/sv-ap1/...` に解決される (上記表の 4 項目は `verify-poc.ts` で実測済み。Vite `dev:fe` 経由のプロキシや実ブラウザでの `HashRouter` 遷移・Swagger UI 表示は未実測)。なお、本番リバースプロキシでは末尾スラッシュなし (`/prod/dist-ap1`) へのアクセスを `/prod/dist-ap1/` へ 301 リダイレクトする設定を必ず入れる。

## 4. ローカル HMR 開発と検証手順

`src/poc-fe-be-openapi/` での開発・検証コマンドは次のとおり (Node.js による `.ts` 直接実行を使用するため Node.js 22.18+ / 24+ が必要。検証時は `v26.13.1` を使用。旧版 Node.js では `tsx` 等で実行する)。

```powershell
# 1. BE 起動 (Node.js または Bun、どちらも既定ポート 3201)
npm --prefix src/poc-fe-be-openapi run dev:be
# または
npm --prefix src/poc-fe-be-openapi run dev:be:bun

# 2. FE 起動 (Vite HMR、ポート 5173。/sv-ap1 を 3201 へ転送)
npm --prefix src/poc-fe-be-openapi run dev:fe

# 3. BE (ポート 3201) を起動した状態で FE 型定義を再生成
npm --prefix src/poc-fe-be-openapi run gen:api

# 4. FE 型チェック・本番ビルドと /prod・/test 模擬プロキシ検証
npm --prefix src/poc-fe-be-openapi run build:fe
npm --prefix src/poc-fe-be-openapi run verify
```

## 5. 確認できた点と次のステップ

- **BE 依存の軽さ:** `sv-ap1` (Hono ＋ Zod OpenAPI ＋ Swagger UI ＋ Node アダプタ) は依存パッケージ合計 **9 個** に収まり、閉域環境への持ち込み・脆弱性確認の負担が極めて小さい
- **Node.js / Bun 両対応の実証:** `sv-ap1/src/app.ts` を 1 行も変えずに `server-node.ts` (Node.js) と `server-bun.ts` (Bun) の両方で起動・応答できた
- **次のステップ:** このテンプレートをベースに **Kysely / Knex.js による 3 DB (SQLite3 開発・PostgreSQL・Oracle Thin モード) 切替 PoC** を組み込み、実際の DB クエリ・トランザクション・マイグレーション運用を検証する

[⌂](../../README.md)
