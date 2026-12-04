# FE・BE アプリ構成の研究

フロントエンド (FE) とバックエンド (BE) を備える Web アプリケーションの構成パターン・技術選定・運用設計を整理・比較する研究リポジトリです。

> 📅 作成: 2026-12-01 / 更新: 2026-12-04

[⌂](../)

本リポジトリでは、フロントエンドとバックエンドを組み合わせたアプリケーションの構成について、代表的な設計パターン、責務分割、通信・認証方式、開発・ビルド・デプロイ構成を比較し、選定基準を資料としてまとめます。

### 研究の目的と対象

Web アプリケーションのフロントエンドとバックエンドは、モノリス・BFF・SPA＋API・フルスタックフレームワークなど多様な構成が選択できます。それぞれの長所・短所と適用条件を明確にし、用途に応じた妥当な構成を判断できるようにすることを目的とします。

- 小規模〜大規模の実務アプリを想定した現実的な構成の比較
- ローカル開発・テスト・ビルド・配布までを通した運用性の評価
- フレームワーク・ランタイム・DB の組み合わせによるトレードオフの整理

### 主な検討観点

| 観点 | 確認する内容 |
|---|---|
| 責務分割と配置 | モノレポ／マルチレポ、SPA＋REST/RPC API、SSR・フルスタック構成、BFF の有無 |
| 通信と型共有 | REST (OpenAPI)、GraphQL、tRPC・RPC、WebSocket・SSE、スキーマおよび型の共有方法 |
| 認証・認可 | Cookie セッション、JWT、OAuth 2.0 / OIDC、CSRF・CORS 対策 |
| 状態管理とデータ層 | サーバ状態キャッシュ、ORM・クエリビルダ、マイグレーション、トランザクション境界 |
| 開発体験とデプロイ | 開発サーバの連携、環境変数管理、テスト戦略、コンテナ・単一バイナリ・サーバレス配布 |

### リポジトリ構成

リポジトリに置いている主なファイル・フォルダは次のとおりです。

| パス | 役割 |
|---|---|
| `README.html` | 本リポジトリの概要 (正本) |
| `README.md` | `README.html` から `html2md` で生成する Markdown |
| `notes/01_research/` | 調査資料 (HTML 正本と生成 Markdown) |
| `src/bench-hono-fastify/` | Hono と Fastify の最小比較サンプルおよび Node.js / Bun ベンチマーク |
| `src/poc-fe-be-openapi/` | Hono (sv-ap1) ＋ React 19 / Vite (dist-ap1) の OpenAPI 型生成・相対パス同一配布 PoC |
| `.editorconfig` / `.gitattributes` | 文字コードと改行コードの共通設定 |
| `.gitignore` | 一時ファイル・ローカル専用ファイルの除外設定 |

## 目次

1. [Node.js / Bun 系 FE・BE・DB 選定の観点と進め方](#1-nodejs--bun-系-febedb-選定の観点と進め方)
2. [閉域・複数拠点向け業務アプリの FE・BE・ORM 構成候補](#2-閉域複数拠点向け業務アプリの-febeorm-構成候補)
3. [Oracle・PostgreSQL・SQLite3 対応 ORM / クエリビルダ選定](#3-oraclepostgresqlsqlite3-対応-orm--クエリビルダ選定)
4. [FE・BE 比較と Java / Tomcat / Swagger からの移行観点](#4-febe-比較と-java--tomcat--swagger-からの移行観点)
5. [Hono vs Fastify 比較・実測ベンチマークと従来運用の引き継ぎ設計](#5-hono-vs-fastify-比較実測ベンチマークと従来運用の引き継ぎ設計)
6. [FE・BE 連携最小 PoC 検証](#6-febe-連携最小-poc-検証-vite-base--hashrouter--openapi)

## 調査資料 (01_research)

### 1. Node.js / Bun 系 FE・BE・DB 選定の観点と進め方

[資料を開く](notes/01_research/r261202-01-fe-be-db選定の観点と進め方.md) — 前提条件・全体アーキテクチャ候補・レイヤ別の確認観点・進め方の整理

### 2. 閉域・複数拠点向け業務アプリの FE・BE・ORM 構成候補

[資料を開く](notes/01_research/r261202-02-閉域業務アプリ向け構成候補.md) — 同時利用者 2,000〜10,000 人・SSR 不要・外部ネット遮断 (複数拠点プライベート網あり) の条件での選択肢比較と推奨案

### 3. Oracle・PostgreSQL・SQLite3 対応 ORM / クエリビルダ選定

[資料を開く](notes/01_research/r261202-03-oracle-pg-sqlite対応orm選定.md) — 本番 Oracle / PostgreSQL・開発 SQLite3 切替と SQL 経験者中心の体制に向けた Kysely / Knex.js 絞り込みと 3 DB 共存の注意点

### 4. FE・BE 比較と Java / Tomcat / Swagger からの移行観点

[資料を開く](notes/01_research/r261202-04-fe-be比較とtomcat移行観点.md) — TS＋React 2016〜・HMR 開発・Java/Tomcat/Swagger 背景を踏まえた FE (React＋Vite・UI) / BE (Hono・Fastify) 比較と移行時の注意点

### 5. Hono vs Fastify 比較・実測ベンチマークと従来運用の引き継ぎ設計

[資料を開く](notes/01_research/r261202-05-hono-fastify比較とベンチマーク.md) — Node.js / Bun 実測ベンチマーク、POST＋Excel GET＋Swagger コード例、/prod・/test 同一配布の設計

### 6. FE・BE 連携最小 PoC 検証 (Vite base:'./' ＋ HashRouter ＋ OpenAPI)

[資料を開く](notes/01_research/r261202-06-fe-be-openapi連携poc検証.md) — Hono (sv-ap1) と React 19＋Vite (dist-ap1) での OpenAPI 型生成・/prod と /test 同一ビルド相対パス配布の実測検証

[⌂](../)
