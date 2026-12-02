# FE・BE 比較と Java / Tomcat / Swagger からの移行観点

チームのスキル構成 (TS＋React 2016〜・react-bootstrap・Java/Tomcat/Swagger 経験) と HMR 開発要件を踏まえ、FE・BE 候補と Tomcat からの移行ポイントを整理する。

> 📅 作成: 2026-12-02 / 更新: 2026-12-02

[⌂](../../README.md)

## 目次

1. [追加されたチーム前提と移行背景](#1-追加されたチーム前提と移行背景)
2. [FE フレームワークと UI ライブラリの比較](#2-fe-フレームワークと-ui-ライブラリの比較)
3. [BE フレームワーク比較と OpenAPI 中心設計](#3-be-フレームワーク比較と-openapi-中心設計)
4. [Hono vs Fastify の詳細比較](#4-hono-vs-fastify-の詳細比較)
5. [Tomcat (Java) からの移行で押さえるべき違い](#5-tomcat-java-からの移行で押さえるべき違い)
6. [現時点の推奨スタックと次の検証テーマ](#6-現時点の推奨スタックと次の検証テーマ)

## 1. 追加されたチーム前提と移行背景

[Oracle・PostgreSQL・SQLite3 対応 ORM 選定](r261202-03-oracle-pg-sqlite対応orm選定.md)までに固まった条件 (閉域・複数拠点・同時利用者 2,000〜10,000 人・SSR 不要・3 DB 切替・SQL 経験者多数) に加え、チームと開発環境の前提が明確になった。

- **FE 経験:** TypeScript ＋ React 経験者 (2016 年〜) が多く、過去は `react-bootstrap` を使用していた
- **他 FE 枠への温度感:** Angular 経験者は Angular を嫌っている。Vue は経験者が少ない
- **FE 開発体験:** ソースを修正しながら **HMR (Hot Module Replacement)** で快適に開発したい
- **BE 背景:** 従来は **Java ＋ Tomcat ＋ Swagger (OpenAPI)** で開発しており、TS / JS の BE 経験は少ないが、今後そちらへ切り替えていく

## 2. FE フレームワークと UI ライブラリの比較

### FE フレームワーク比較

| 候補 | 評価 | HMR / 開発体験 | チーム適性・業務アプリ適性 |
|---|---|---|---|
| React 19 ＋ Vite (TypeScript) | ✅ **本命** | Vite ＋ React Fast Refresh による高速 HMR | 2016〜の TS＋React 経験者が多く即戦力。業務アプリ向け UI 部品・テーブル・フォーム資産が最大 |
| Vue 3 ＋ Vite (TypeScript) | ⬜ **参考** | 良好 (Vite HMR) | 経験者が少なく、既存の React 知見を捨てて乗り換える理由がない |
| Angular | ❌ **除外** | React＋Vite より重い | 経験者から不評であり、採用する理由がない |
| Svelte 5 ＋ Vite | ⬜ **参考** | 良好 | 軽量だが、チーム経験と大規模業務 UI 部品の厚みで React に譲る |

FE フレームワークは **React ＋ TypeScript ＋ Vite** でほぼ確定となる。

### React 前提での UI ライブラリ比較 (`react-bootstrap` 経験者向け)

| 候補 | 評価 | 特徴と移行のしやすさ |
|---|---|---|
| MUI (Material UI) ＋ MUI X DataGrid | ✅ **本命 A** | コンポーネントを並べる開発感が `react-bootstrap` に近く馴染みやすい。日付ピッカー・ダイアログ・業務データグリッドが充実 (高度なピン留め・複数列ソート・Excel エクスポート等は MUI X Pro / Premium 有償ライセンス範囲になる点に注意) |
| Ant Design (antd) | ✅ **本命 B** | 業務管理画面に特化 (検索条件フォーム・高機能テーブル・ツリー・ツリーセレクト等が標準装備)。統一デザインで速く作れる |
| shadcn/ui ＋ Tailwind CSS ＋ TanStack Table | ⬜ **対抗** | UI コードを自プロジェクトに同梱するため長期保守・カスタマイズに強い。ただし Tailwind 記法への慣れが必要 |
| React-Bootstrap (継続) | ⬜ **参考** | 既存経験がそのまま活きるが、高機能テーブルや日付ピッカー等の業務部品が不足し、別ライブラリ追加が必要になる |

- **React 周辺の定番セット:** ルーティングは **React Router (SPA モード)** (過去経験者に最も馴染みやすい) または **TanStack Router** (完全型安全)、API キャッシュは **TanStack Query**、フォームは **React Hook Form ＋ Zod**。

## 3. BE フレームワーク比較と OpenAPI 中心設計

### API 契約は OpenAPI (Swagger) 中心に統一

Java BE で Swagger 経験者が多い強みを活かし、TS 独自 RPC (tRPC / Hono RPC) ではなく **OpenAPI (Swagger) を中心に据える**のが最も移行しやすい。

- BE 側で **Zod スキーマからバリデーション・型推論・OpenAPI 仕様・Swagger UI を同時生成**し、仕様と実装の乖離を防ぐ
- FE (React) 側では `openapi-typescript` ＋ `openapi-fetch` 等で OpenAPI から型安全クライアントを自動生成し、**Swagger 開発体験のまま FE〜BE 間の型安全を両立**する
- 既存の Java / Tomcat システムやバッチと連携する際も、OpenAPI 仕様書がそのまま共通言語になる

### BE フレームワーク比較

| 候補 | 評価 | Node / Bun | 特徴とチーム適性 |
|---|---|---|---|
| Hono (`@hono/zod-openapi`) | ✅ **本命 A** | 両対応 (Node はアダプタ経由) | 依存が極端に少なく閉域持ち込みが最軽。コードが簡潔で TS BE 入門の負荷が低い。大規模時はレイヤ規約とログ (Pino 等) を最初に薄く決める |
| Fastify (`@fastify/swagger` ＋ Zod / TypeBox) | ✅ **本命 B** | Node.js 軸 | 構造化ログ (Pino)・Swagger・バリデーション・プラグイン隔離・ライフサイクルフックが充実し、大規模業務 API の実績が厚い (Zod 連携にはコミュニティ製 `fastify-type-provider-zod`、公式統一なら `@fastify/type-provider-typebox` を使用) |
| Express (v5) | ⬜ **対抗** | Node.js 軸 | 知名度は最も高いが、型安全・バリデーション・OpenAPI・構造化ログを自前で組み合わせる量が増える |
| NestJS | ⚠️ **非推奨寄り** | Node.js 軸 | **Angular 由来の設計 (Module / Decorator / DI)** のため、Angular を嫌うメンバーに敬遠されやすい。依存パッケージも多く閉域管理が重い |
| Elysia | ❌ **除外** | Bun 専用 | Node.js LTS へ退避できないため長期運用の業務アプリでは除外 |

## 4. Hono vs Fastify の詳細比較

TS / JS の BE 経験が少ないチームが Java ＋ Tomcat から移行する視点で、本命 2 候補を比べる。

| 観点 | Hono (`@hono/zod-openapi`) | Fastify (`@fastify/swagger` ＋ `fastify-type-provider-zod` / TypeBox) |
|---|---|---|
| 学習・入門のしやすさ | Web 標準 API ベースでコードが非常に素直。最初の一歩が軽い | プラグインとライフサイクルフック (Java の Filter / Interceptor に近い) の概念を押さえる必要がある |
| 本番基盤機能の揃い方 | 軽量な反面、構造化ログ (Pino 等)・エラー形式・ディレクトリ規約を雛形として最初に決める必要がある | 構造化ログ (Pino)・Swagger UI・バリデーション・Graceful Shutdown など基盤プラグインの多くが公式で揃う (Zod 連携時はコミュニティ製 Type Provider を併用) |
| ランタイム柔軟性 | Node.js LTS (`@hono/node-server`) と Bun の両方で同じアプリコードが動く | Node.js LTS に最適化 (Bun は補助扱い) |
| 選び方の目安 | Node / Bun 両対応とシンプルさを重視し、最初に薄い社内テンプレート (`routes / services / repositories / errors`) を用意できる場合 | Tomcat 並みに「サーバ基盤一式が公式で揃っている安心感」を重視し、本番 Node.js LTS 固定で堅実に運用したい場合 |

## 5. Tomcat (Java) からの移行で押さえるべき違い

Java / Tomcat 経験者が Node.js / Bun BE へ切り替える際、アーキテクチャの違いから最初につまずきやすい 7 点を整理する。

| 項目 | Java / Tomcat | Node.js / Bun BE での設計ポイント |
|---|---|---|
| 並列処理モデル | マルチスレッド (1 リクエスト＝1 スレッド) | **シングルスレッド・イベントループ (非同期 I/O)**。巨大な帳票・CSV / Excel 生成などの重い CPU 処理をメインスレッドで同期実行すると全利用者が止まるため、Worker Threads や別プロセスへ逃がす |
| マルチコア活用 | 1 JVM プロセス内のスレッドプールで複数コアを使用 | メインのイベントループが 1 スレッド (1 コア) で動作するため、2,000〜10,000 人規模では **複数プロセス / 複数コンテナ ＋ リバースプロキシ (Nginx 等) による負荷分散**が前提 |
| デプロイ・常駐運用 | 1 つの Tomcat に複数 WAR を載せ、Tomcat サービスで常駐管理 | **1 アプリ＝1 独立プロセス (または 1 コンテナ)** として起動し、前段リバースプロキシで振り分ける。常駐・死活監視・Graceful Shutdown はコンテナ基盤／systemd／Windows サービス側で設計する |
| コンテキスト・トランザクション | `ThreadLocal` で認証情報や相関 ID を伝播し、`@Transactional` で宣言的管理 | 非同期処理では `ThreadLocal` が使えないため、`AsyncLocalStorage` または引数の明示渡しを使う。トランザクションは Kysely / Knex の `transaction()` を Service / Repository 層で明示的に引き回す |
| セッション管理 | JVM 内の `HttpSession` (または Tomcat クラスタ複製) | 複数プロセス前提のためローカルメモリ内セッションは不可。社内 IdP (OIDC 等) ＋ Cookie セッションの共有ストア (Valkey / Redis または DB) で管理する |
| DB 接続プール | 1 JVM 内で HikariCP 等を共有 | プロセスごとに `pg.Pool` / `oracledb.createPool` を持つ。**「プロセス数 × プール上限」** が DB の最大接続数を超えないよう設計する (PostgreSQL では PgBouncer も有効) |
| 金額・高精度数値 | `BigDecimal` や 64bit `long` で精度を厳密に保持 | JS の `number` は倍精度浮動小数点のため、Oracle `NUMBER` の金額計算や 16 桁超 ID で丸め誤差・桁落ちが起きる。文字列受け渡しや `decimal.js` 等の利用ルールを最初に決める |

> [!IMPORTANT]
> **BE の開発時リロードと HMR:** FE (Vite) はブラウザの状態を保ったまま反映する HMR だが、BE 側はファイル保存で自動再起動する `tsx watch` / `node --watch` / `bun --watch` を使う。Vite の開発プロキシ (`server.proxy`) で `/api` を BE へ転送すれば、ローカルでも本番と同じ同一オリジン構成で快適に開発できる。

## 6. 現時点の推奨スタックと次の検証テーマ

| レイヤ | 現時点の最有力候補 |
|---|---|
| FE | Vite ＋ React 19 ＋ TypeScript (HMR 開発)、UI は MUI または Ant Design、状態管理は TanStack Query ＋ React Hook Form |
| API 契約 | OpenAPI (Swagger UI) 中心 ＋ FE 側 `openapi-typescript` / `openapi-fetch` による型安全クライアント生成 |
| BE | Hono (`@hono/zod-openapi`) または Fastify (`@fastify/swagger` ＋ `fastify-type-provider-zod` / TypeBox) |
| 認証・セッション | 社内 IdP (OIDC 等) ＋ Cookie セッション共有ストア (Valkey / Redis または DB) |
| データ層・DB | Kysely (第 1 候補) または Knex.js (第 2 候補) ＋ Oracle (`oracledb` Thin) / PostgreSQL (`pg`) / 開発用 SQLite3 |
| 本番ランタイム・配信 | Node.js LTS (複数プロセス / コンテナ) ＋ リバースプロキシ (FE 静的配信・API 振り分け) |

### 次に決める・検証するテーマ

1. **BE の最終選択 (Hono vs Fastify):** 同じ Swagger 付き API を 2〜3 本書いて、TS BE 未経験者にとっての読みやすさ・雛形の作りやすさを比較する
2. **UI ライブラリの選定 (MUI vs Ant Design vs shadcn/ui):** 業務画面で必要なグリッド・フォーム・帳票要件、商用ライセンス条件 (MUI X 等)、および React 19 対応状況を照合する
3. **最小 PoC の構築:** Vite (React HMR) ＋ OpenAPI 型生成 ＋ Hono/Fastify ＋ Kysely/Knex (開発用 SQLite3 ドライバ候補の決定を含む SQLite3 / PostgreSQL / Oracle 切替) の最小テンプレートで動作検証する

[⌂](../../README.md)
