# Oracle・PostgreSQL・SQLite3 対応 ORM / クエリビルダ選定

本番 DB として Oracle / PostgreSQL、開発用として SQLite3 を選べるようにしつつ、SQL を書けるメンバーが多い体制に合う ORM・クエリビルダを絞り込む。

> 📅 作成: 2026-12-02 / 更新: 2026-12-02

[⌂](../../README.md)

## 目次

1. [追加された前提条件と経緯](#1-追加された前提条件と経緯)
2. [候補から外れる主要 ORM](#2-候補から外れる主要-orm)
3. [残る ORM・クエリビルダ候補の比較](#3-残る-ormクエリビルダ候補の比較)
4. [絞り込みの結論と更新された構成案](#4-絞り込みの結論と更新された構成案)
5. [3 DB 共存の設計ポイントと落とし穴](#5-3-db-共存の設計ポイントと落とし穴)
6. [実機検証で確認したい項目](#6-実機検証で確認したい項目)

## 1. 追加された前提条件と経緯

[閉域・複数拠点向け業務アプリの構成候補](r261202-02-閉域業務アプリ向け構成候補.md)では PostgreSQL を主軸に Drizzle ORM / Kysely を挙げたが、さらに次の 2 条件が確定した。

- **DB の選択要件:** 本番で **Oracle** または **PostgreSQL** を選択でき、さらに少人数の開発環境では **SQLite3** も選べる構成にしたい
- **チームのスキル特性:** **SQL を直接書けるメンバーが多い**

検討の経緯を残すため、前資料を上書きせず本資料で ORM / クエリビルダと DB 層を再絞り込みする。

## 2. 候補から外れる主要 ORM

「Oracle を選べる」という要件が加わったことで、Node.js / TypeScript 界隈で人気の主要 ORM の多くは対象外になる。

| 候補 | 判定 | 外れる理由 |
|---|---|---|
| Drizzle ORM | ❌ **除外** | PostgreSQL / MySQL / SQLite が中心で、Oracle Database の公式サポートがない |
| Prisma | ❌ **除外** | Oracle の標準サポートがなく、閉域環境でのエンジンバイナリ・アダプタ管理も負担が大きい |
| MikroORM | ❌ **除外** | PostgreSQL / MySQL / SQL Server / SQLite 向けであり、Oracle のネイティブサポートがない |

## 3. 残る ORM・クエリビルダ候補の比較

Oracle・PostgreSQL・SQLite3 の 3 つを扱え、SQL を書けるメンバーが多い体制で検討対象に残るのは次の 3 候補となる。

| 候補 | 種別 | PostgreSQL | SQLite3 | Oracle | 評価 | 特徴と適性 |
|---|---|---|---|---|---|---|
| Kysely | 型安全クエリビルダ | ✅ **公式** | ✅ **公式** | ⚠️ **コミュニティ** | ✅ **第 1 候補** | TypeScript の型推論が最も強力で SQL に近い書き味。純 JS/TS で閉域持ち込みが軽い。Oracle は `kysely-oracledb` (公式ドキュメント掲載のコミュニティ Dialect) を使用するため実機検証が前提 |
| Knex.js | クエリビルダ (＋マイグレーション) | ✅ **公式** | ✅ **公式** | ✅ **公式** | ✅ **第 2 候補** | 3 DB すべて公式 (ビルトイン) サポートで運用実績が最も長い。SQL 経験者が直感的に書け、生 SQL (`knex.raw`) も自然。TypeScript の型安全性は Kysely より弱い |
| TypeORM | フル ORM | ✅ **公式** | ✅ **公式** | ✅ **公式** | ⬜ **対抗** | 3 DB 公式対応のフル ORM (Entity / Decorator ベース)。ただし SQL を書けるメンバーが多い場合、自動生成 SQL や Entity 状態管理、3 DB 間の暗黙の挙動差が足かせになりやすい |

## 4. 絞り込みの結論と更新された構成案

SQL を書けるメンバーが多い強みを活かし、フル ORM の自動生成に頼らず SQL を見通せる **クエリビルダ 2 択 (Kysely / Knex.js)** に絞るのが最も合理的である。

- **型安全性・モダンな TypeScript 開発を重視 → Kysely** (`kysely-oracledb` の実機検証が通れば本命)
- **3 DB すべて公式サポートの安心感・枯れた実績を重視 → Knex.js**

### 更新された全体スタック案 (3 DB 対応版)

| レイヤ | 候補スタック | 補足 |
|---|---|---|
| FE | Vite ＋ React (または Vue 3) ＋ TanStack Query / Table | 静的ビルドをリバースプロキシから配信 (ハッシュ付き資産は長期キャッシュ、`index.html` は `no-cache`) |
| BE | Hono (Node.js では `@hono/node-server`) または Fastify | Zod ＋ OpenAPI で型・仕様を共有。ステートレス構成で水平スケール |
| データアクセス | **Kysely** (第 1 候補) または **Knex.js** (第 2 候補) | SQL マイグレーションはツール (Knex migrations / 自前 SQL / Flyway 等) で DB 別に管理 |
| DB ドライバ | Oracle: `oracledb` (**Thin モード**) / PostgreSQL: `pg` / SQLite3 (開発用): `better-sqlite3` (ネイティブ依存あり) または組み込み `node:sqlite` ・ `bun:sqlite` (対応 Dialect / アダプタ経由) | `node-oracledb` v6 以降の既定 Thin モードは純 JS で Oracle Instant Client 不要 (Oracle 12.1 以降前提) |
| ランタイム | 本番: Node.js LTS (版を固定) / 開発・補助: Bun も併用可 | 開発に Bun を使う場合も、CI と本番相当検証は必ず本番と同じ Node.js LTS・本番 OS 上で実行する |

## 5. 3 DB 共存の設計ポイントと落とし穴

Oracle・PostgreSQL・SQLite3 は SQL の方言やデータ型の挙動が大きく異なるため、クエリビルダだけに頼らず設計ルールを決めておく必要がある。

| 違いが出る領域 | 具体的な差異の例 | 設計上の対策 |
|---|---|---|
| 空文字と NULL | Oracle は空文字 `''` を `NULL` として扱うが、PostgreSQL / SQLite3 は別物 | アプリ層で空文字の扱い (保存前に `NULL` 正規化する等) を規約で統一する |
| 識別子の大小文字・長さ | Oracle は引用符なしの識別子を大文字、PostgreSQL は小文字に正規化する。Oracle 12.1 以前は識別子長 30 バイト制限あり (12.2 以降は 128 バイト) | テーブル名・列名は小文字スネークケースで統一し、対象 Oracle 版の識別子長制限と返却マッピングを Dialect / Repository 層で揃える |
| 型 (真偽値・日時・数値) | Oracle 23ai 未満は `BOOLEAN` 列がなく `NUMBER(1)` 等を使用。SQLite3 は動的型付け | アプリ共通の TypeScript 型 (`Database` 定義) を正とし、論理型・日時・数値精度の差異は Dialect プラグインや Repository 変換層で吸収する |
| 構文差 (ページング・UPSERT・ロック) | `OFFSET ... FETCH` (Oracle 12.1 以降) vs `LIMIT / OFFSET`、`MERGE` vs `ON CONFLICT`、`FOR UPDATE` の有無 | 標準 CRUD・バインド変数 (`:1` / `$1` / `?`) はクエリビルダで吸収し、方言が出る複雑なクエリは **Repository 層で DB 別に差し替えられる構造**にする |
| 開発 SQLite3 と本番 DB の差 | SQLite3 では通った SQL や型が Oracle / PostgreSQL でエラーになる | SQLite3 はローカル高速開発・単体検証用と割り切り、**CI・結合テストでは必ず本番対象の Oracle / PostgreSQL コンテナでも全テストを流す** |

> [!IMPORTANT]
> **`node-oracledb` の Thin モード前提と制約確認:** Thick モードは Oracle Instant Client (ネイティブライブラリ) の閉域持ち込みが必要になり、Bun 環境でも動作不安定・クラッシュのリスクがある。対象 Oracle が 12c (12.1) 以降であること、および DB 接続に Kerberos 等の特殊認証・旧式暗号化が不要であることを確認のうえ、純 JS の Thin モードを前提にする。

## 6. 実機検証で確認したい項目

次のフェーズで Kysely と Knex.js の最終決定を行うため、最小 PoC で以下を実測する。

1. **Kysely ＋ `kysely-oracledb` の動作検証:** 対象となる Oracle バージョン (12c 以降、推奨 19c 以上) に対して、Thin モードで CRUD・JOIN・ページネーション・トランザクション・共通型との整合が問題なく動くか
2. **Knex.js ＋ `oracledb` / `pg` / SQLite3 の比較:** 同じ画面 API を両方で書き、TypeScript の補完・保守性・コード量の差を評価する
3. **Node.js LTS と Bun でのドライバ互換性:** `oracledb` (Thin モード)・`pg`、および開発用 SQLite3 ドライバ (`better-sqlite3` の閉域導入または `node:sqlite` / `bun:sqlite` アダプタ) が安定動作するか
4. **マイグレーションとテスト基盤:** SQLite3 (ローカル) と PostgreSQL / Oracle (CI・検証環境) で同じテストスイートを回す構成の組み立てやすさ

[⌂](../../README.md)
