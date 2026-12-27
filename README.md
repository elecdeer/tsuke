# Vite+ Monorepo Starter

A starter for creating a Vite+ monorepo.

## Development

- Check everything is ready:

```bash
vp run ready
```

- Run the tests:

```bash
vp run -r test
```

- Build the monorepo:

```bash
vp run -r build
```

- Run the development server:

```bash
vp run dev
```

## ledger

支払いは自前の台帳 `apps/ledger` に記録する（Zaim API が 2026-12-07 に提供を終えるため、Zaim から移行した）。[Void](https://void.cloud/) で作り、Cloudflare Workers 上の D1 と Drizzle を使う。登録したレシートの写真は R2 に置く。Worker `tsuke` にデプロイする。

- URL: `https://tsuke.<subdomain>.workers.dev`
- 拡張機能を台帳に切り替えた後に、Zaim と Cloudflare に残っているもの（`quick-zaim-server`・KV・Zaim のアプリなど）を消す。手順は [phase4-design.md](apps/ledger/docs/phase4-design.md) の「切り替えの後の手順」。2027-01-07 までに済ませる
- API は `routes/`、Web 画面は `pages/`、スキーマは `db/schema.ts`（`void db generate` でマイグレーションを作る）
- 拡張機能は台帳の API を `ledger/client` の `createLedgerClient` で型付きで呼ぶ。Void の `void/client` の fetch は `credentials` を指定できず Access の Cookie を送れないため使わない
- 拡張機能向けの型は `vp run ledger#build:types` で `dist/types` に出す（`vp pack` だと Void が生成する型を読めず `any` になる）。拡張機能の `build` は先にこれを実行する。型チェックの前にも必要なので、CI では `vp check` の前に実行している

### Web 画面

台帳の URL をブラウザで開くと、月ごとの集計（`/`）、取引の一覧と編集（`/transactions`）、口座の残高（`/accounts`）が見られる。設計は [phase3-design.md](apps/ledger/docs/phase3-design.md)。

集計の画面は「月 / 年」で切り替えられ、年（`/?year=2026`）では月ごとの支出と収入のグラフと、カテゴリ別の年の合計が見られる。グラフは [TanStack Charts](https://tanstack.com/charts) で描く。設計は [yearly-summary-design.md](apps/ledger/docs/yearly-summary-design.md)。

取引の一覧の検索欄では、店舗・品目・メモ・金額から取引を探せる。月や年の一覧から探すと、全期間が対象になる。設計は [transaction-search-design.md](apps/ledger/docs/transaction-search-design.md)。

登録されている店舗は設定の下の `/settings/places` で整理する（名前の変更・統合・未使用の店舗の削除、AI の読み取り用の別名とヒント）。設計は [places-design.md](apps/ledger/docs/places-design.md)。

口座は設定の下の `/settings/accounts`、カテゴリと内訳は `/settings/categories` で管理する（追加・名前の変更・並び替え・アーカイブ、口座の AI の読み取り用のヒント）。設計は [masters-design.md](apps/ledger/docs/masters-design.md)。

レシートのない取引は `/transactions/new` で手で入力して登録する。支出・収入・振替・残高調整のどれも登録できる。

取引には、通販の注文ページなどの URL を 1 つ残せる。拡張機能の「このページから自動入力」では、開いているページの URL が自動で入る。設計は [transaction-url-design.md](apps/ledger/docs/transaction-url-design.md)。

支出の一部を立替にでき、負担額だけを支出として集計する。記録済みの収入の編集画面から支出を紐付けると立替額が確定し、取引の一覧の「未入金」で返ってきていない立替を確かめられる。要件は [advance-payment-requirements.md](apps/ledger/docs/advance-payment-requirements.md)。

紙のレシートは `/receipts/new` で撮影して登録する。続けて何枚でも撮れ、AI が裏で順に読み取ったものを 1 枚ずつ確かめて登録する。読み取りに誤りが目立つときは、より正確なモデルでもう一度読み取れる。スマートフォンではホーム画面に追加すると、この画面から開く（PWA）。設計は [phase5-design.md](apps/ledger/docs/phase5-design.md)。

店舗の入力欄の地図のボタンから、現在地の周りの店舗を地図で選べる。店舗は [OpenPOI API](https://docs.openpoiapi.com/)（キー不要・CORS 可）をブラウザから直接呼んで探し、地図は Leaflet と OpenStreetMap のタイルで出す。OpenPOI のデータを出すときは「OpenPOI API」と書いて[出典のページ](https://openpoiapi.com/attribution.html)へリンクする決まりなので、地図の帰属表示に入れている。

新しい店舗を入れると、入力欄の下に登録済みの似た店舗と OpenPOI の候補を出す。候補は押したときだけ反映し、押さなければ入れた名前のまま登録する。OpenPOI には施設の ID がなく、同じチェーンでも表記が揺れるので、自動ではまとめない。店舗は支店ごとに持ち、`places.chain` で支店をまとめて見る（取引の一覧は、店舗の絞り込みで支店 1 つかチェーンの全店を選べる）。登録済みの店舗の整理と、拡張機能からの登録は対象外。

- UI 部品・色や書体のトークン・画面に共通の型は、拡張機能と共有のパッケージ `packages/ui`（`@tsuke/ui`）に置く。base-ui の部品に CSS Modules で見た目を付けている。クラスの名前は CEV（Component / Element / Variant）にそろえ、見た目の違いは className ではなく部品のバリアントとして用意する。見た目の方針は [design.md](packages/ui/docs/design.md)、見本は `pnpm --filter @tsuke/ui run storybook` で開く Storybook
- 表示するデータはページの `loader`、変更はページの `actions` で扱い、`/api/*`（拡張機能のための API）には足さない
- ローカルの D1 に本物の記録を取り込んでいる場合は、架空のデータで画面を確かめられる。`LEDGER_PERSIST_TO` に別の場所を指定して開発サーバーを起動すると、ローカルの D1 などがそこに作られる（マイグレーションも適用される）。そこに `scripts/sample-data.sql` を入れる

```bash
LEDGER_PERSIST_TO=/tmp/ledger-sample pnpm -F ledger exec vp dev
sqlite3 "$(ls /tmp/ledger-sample/v3/d1/miniflare-D1DatabaseObject/*.sqlite | grep -v metadata)" < apps/ledger/scripts/sample-data.sql
```

- 開発サーバーが新しい依存を見つけて最適化し直すと、React が 2 つ読み込まれて `Invalid hook call` で画面が出なくなることがある。開発サーバーを起動し直すと直る

### PR ごとの Storybook

ブランチに push すると、Worker `tsuke-storybook` に接続した Workers Builds が拡張機能と `@tsuke/ui` の Storybook をビルドし、[Worker Previews](https://developers.cloudflare.com/workers/previews/) に置く。PR には Cloudflare が URL をコメントする。設定は `tools/storybook-preview` にある。

Workers Builds の設定は次のとおり。トークンは Cloudflare 側で管理されるので、GitHub のシークレットには何も登録しない。

| 項目               | 値                        |
| ------------------ | ------------------------- |
| Worker の名前      | `tsuke-storybook`         |
| 本番ブランチ       | `main`                    |
| ルートディレクトリ | `tools/storybook-preview` |
| ビルドコマンド     | `pnpm run build:site`     |
| デプロイコマンド   | `npx wrangler deploy`     |
| Preview のコマンド | `npx wrangler preview`    |

- `main` のビルドもデプロイされるが、`workers_dev` を無効にしているので URL は付かない
- Preview の URL は、Access のアプリケーション `tsuke-storybook previews` で自分のメールアドレスだけに絞っている
- 設定は `cf builds workers get tsuke-storybook` で読める。ビルドのトークンは `tsuke` と同じものを使っている
- MSW の Service Worker はサイトの直下から読まれるので、`assemble` で直下にも置いている

### デプロイ

`main` に push すると、Worker `tsuke` に接続した Workers Builds が `pnpm -F ledger exec void deploy --platform cloudflare` でデプロイする（Workers Builds のプレビューは無効にしている）。

- API トークンは Workers Builds のビルド用トークンが使われる。D1 の書き込み権限がないとマイグレーションと復元ポイントの作成で失敗する。R2 のバケットを作るので、R2 の書き込み権限も要る
- レシートの写真にはカード番号の下 4 桁や購入内容が写っているので、R2 のバケットの公開アクセス（r2.dev・カスタムドメイン）は有効にしない
- デプロイ最後の準備確認を Access に通すため、ビルドのシークレットに Access のサービストークン（`CF_ACCESS_CLIENT_ID`・`CF_ACCESS_CLIENT_SECRET`）を入れている。Access アプリケーションには、そのトークンを許可する Service Auth のポリシーを付けている

手元からデプロイするときは次のコマンドを使う。

```bash
pnpm -F ledger exec void deploy
```

- 初回はチェックアウトごとに `pnpm -F ledger exec void connect --platform cloudflare` でデプロイ先を選ぶ（選択は `.void/` に保存され Git には入らない）
- デプロイ時に D1 のマイグレーションが適用される。適用前の復元ポイントと `void db restore` のコマンドが表示される
- Void は Workers Previews に対応していないため、ブランチごとの Preview はない
- Void は Worker の公開設定（`workers_dev`・`preview_urls`・`routes`）がダッシュボード側とずれているとデプロイを止めるので、`void.config.ts` に今の値を書いている
- 破壊的なマイグレーション（`DROP TABLE` など）は、ファイルに `-- void:allow-destructive` の行がないと適用されない
- デプロイの最後に Void が新しい版の準備確認をするが、Access に止められる。手元からデプロイするときは Access の短期トークンを渡す（取れないときは新しい版が有効にならず、前の版のまま動く）

```bash
cf access login https://tsuke.<subdomain>.workers.dev
CF_ACCESS_TOKEN="$(cf access token https://tsuke.<subdomain>.workers.dev)" pnpm -F ledger exec void deploy
```

### 認証

- 認証は Worker の手前の [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/applications/) が行う。Access アプリケーションは Worker 単位（destination の type が `worker`）で作り、ポリシーで自分のメールアドレスだけを許可する
- 拡張機能は Access のセッション Cookie（`CF_Authorization`）を送り、未ログイン時の Access のログイン画面へのリダイレクトを 401 として扱う（`apps/extension/src/lib/serverClient.ts`）
- `CF_Authorization` は SameSite=None で別サイトからのリクエストにも付くので、書き込みのリクエストは `Origin` が自分自身か許可先（拡張機能、`http://localhost`、`http://127.0.0.1`）でなければ 403 を返す（`apps/ledger/middleware/04.origin.ts`）
- ログインは拡張機能の設定オーバーレイから行う（`/auth/launch` を開くと Access のログインを経て拡張機能に戻る）。ログアウトは `/logout` から Access のログアウトへリダイレクトする
- Void のアプリは静的アセットを持つため、Access のルーターが `ctx.access` を Worker に渡さない。本番では常に `Cf-Access-Jwt-Assertion` の JWT 検証で認証するので、`ACCESS_AUD` シークレットが必須（未設定だと全リクエストが 401 になる）

```bash
pnpm -F ledger exec void secret put ACCESS_AUD
```

- ローカル開発では、開発サーバー（`import.meta.env.DEV`）のときだけ `dev@example.com` として通す。`void.config.ts` に `cloudflare.access.dev` を書く方法は、デプロイ時に Worker の設定としてアップロードされ、シークレットと一緒に送れずに失敗するため使わない
- コンテキスト変数の `user` は Void の認証機能（Better Auth）が型を予約しているため、`accessUser` を使う
- 自動入力（`POST /api/transactions/extract`）が使う Workers AI にはローカルの模擬環境がなく、開発サーバーは Access の後ろにある `tsuke` 経由でリモートの AI につなぐ。そのため Access のサービストークン（`CLOUDFLARE_ACCESS_CLIENT_ID` と `CLOUDFLARE_ACCESS_CLIENT_SECRET`）がないと開発サーバーが起動しない。AI 以外を試すだけなら、`void.config.ts` に一時的に `inference: { bindings: { ai: false } }` を足す

### MCP サーバー

- `/mcp` で MCP サーバー（Streamable HTTP）を公開する。台帳の参照（取引・集計・残高・マスタ）、取引の登録・編集・削除、口座・カテゴリ・内訳・店舗の編集を tool として持つ（`apps/ledger/src/mcp/server.ts`）
- `agents/mcp/server` の `createMcpHandler` でステートレスに動かし、リクエストごとに `McpServer` を作る。Durable Object は使わない
- 認証は他のルートと同じく Access に任せる。MCP クライアントは Access の [Managed OAuth](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/managed-oauth/) でログインし、Worker は Access が付けた JWT を `middleware/02.access.ts` で確かめる。使うには Access アプリケーションの Advanced settings で Managed OAuth を有効にする
- MCP クライアントには `https://<Worker のホスト>/mcp` を登録する。クライアントは RFC 8707（resource indicator）に対応している必要がある
- tool の入力は valibot のスキーマで検証する。`@valibot/to-json-schema` の `toStandardJsonSchema` は `v.trim` のような JSON Schema にできないアクションで例外を投げるので、変換できないアクションを無視して書き出す（`apps/ledger/src/mcp/toolSchema.ts`）

### 自動入力の評価

`scripts/eval-fixtures/` の事例を複数のモデルで台帳の抽出に通し、項目ごとの一致率・時間・トークン数を比べる。Workers AI は Cloudflare の AI の REST API で呼ぶので、Workers AI の権限を持つ API トークンとアカウント ID が要る。Workers AI の利用枠を実際に使う。

```bash
CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... pnpm -F ledger run eval:extract-payment -- --models openai/gpt-5.4-mini,@cf/moonshotai/kimi-k2.5
```
