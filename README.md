# Anime Finder

Annictで「見た」にした作品を同期し、10個の質問へのON/OFF回答と作品タグの一致率でおすすめを並べる個人向けサイトです。データはNext.jsサーバーからSupabaseに保存し、Cloudflare Workersで公開します。

## 構成とデータ保護

- Next.js App RouterをCloudflare WorkersへOpenNextアダプター経由で配置します。WorkersがAPIと画面を実行し、Supabaseを共有データと管理者認証に使います。
- `works` はAnnictが返す作品情報、`manual_settings` は表示/非表示、続編除外、質問タグを保存します。`annict_id` を安定キーにし、同期は作品情報だけを upsert します。既存の手動設定は触らず、新規作品だけ初期設定を作ります。同期から消えた作品も削除しません。
- 管理者はSupabase Authのパスワード認証を使います。サーバーは`ADMIN_EMAIL`と照合し、APIごとに認証を確認します。
- Annict OAuthの秘密情報とアクセストークンはサーバー環境変数とRLSで保護された`app_settings`に保管します。ブラウザーにサービスロールキーやAnnictトークンを返しません。
- 続編らしいタイトル（「2期」「第2…」「Season 2」など）は初回同期で除外候補としてマークします。判定は簡易なので、管理画面で各作品を調整してください。

## セットアップ

1. Supabaseでプロジェクトを作り、SQL Editorで [`supabase/schema.sql`](supabase/schema.sql) を実行します。
   既存のデータベースでは [`supabase/migrations/20261206_add_work_image_url.sql`](supabase/migrations/20261206_add_work_image_url.sql) も実行してください。
2. Supabase Authで管理者ユーザーを1件作成し、パスワードを設定します。一般向けの新規登録は有効にしません。
3. Annictの開発者ページでOAuthアプリを登録し、コールバックURLを `https://あなたのホスト/api/annict/callback` に設定します。ローカルでは `http://localhost:3000/api/annict/callback` を使います。
4. GitHubのリポジトリをCloudflare Workers Buildsに接続します。プロダクションブランチを `codex/animefinder-rebuild`（またはデプロイするブランチ）にし、ビルドコマンドを `npx opennextjs-cloudflare build`、デプロイコマンドを `npx opennextjs-cloudflare deploy` にします。ルートディレクトリはリポジトリのルート（`package.json`のある階層）、Worker名は `animefinder` です。
5. Cloudflare Workers BuildsのBuild variables and secretsと、WorkerのSettings > Variables and Secretsに必要な値を登録します。Workers Buildsには `NEXT_PUBLIC_` の2つをビルド変数として登録します。サービスロールキー・AnnictクライアントシークレットはWorkerの実行時Secret、管理者メールとAnnict設定はWorkerの実行時変数/Secretに登録します。

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY (Secret)
ANNICT_CLIENT_ID
ANNICT_CLIENT_SECRET (Secret)
ANNICT_REDIRECT_URI
ADMIN_EMAIL
```

6. 初回デプロイで `https://animefinder.<あなたのWorkersサブドメイン>.workers.dev` が割り当てられたら、Annict OAuthアプリのコールバックURLを `https://animefinder.<あなたのWorkersサブドメイン>.workers.dev/api/annict/callback` に設定します。設定後、Workers Buildsから再デプロイします。

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<server-only-service-role-key>
ANNICT_CLIENT_ID=<oauth-client-id>
ANNICT_CLIENT_SECRET=<oauth-client-secret>
ANNICT_REDIRECT_URI=https://animefinder.<workers-subdomain>.workers.dev/api/annict/callback
ADMIN_EMAIL=<supabase-admin-user-email>
```

`SUPABASE_SERVICE_ROLE_KEY`, `ANNICT_CLIENT_SECRET`, `ADMIN_EMAIL`はサーバー専用です。`NEXT_PUBLIC_`付きの値だけがブラウザーにも公開されます。

7. Supabase Authで作成した管理者でログインし、「Annictを連携」からAnnictの読み取り許可を行って「Annictから同期」を押します。ローカル開発には `npm install` と `npm run dev`、Workers上での事前確認には `npm run preview` を使います。

Annict連携は読み取り専用の`read`スコープで`GET /v1/me/works`を取得し、`filter_status=watched`で視聴済み作品だけを読み込みます。Annictのアクセストークンは期限切れせず、リフレッシュトークンも発行されません。利用者がAnnict側で連携を取り消した場合は、管理画面から再連携してください。Annict OAuthアプリのクライアントシークレットはホスティング環境のシークレット設定に入れます。

## 質問と一致率

10個の初期質問はSF、アクション、仲間との絆、恋愛、コメディ、ミステリー、ファンタジー、スポーツ、2000年代以前、1クール程度です。質問ごとに対応タグを管理画面から編集できます。作品の質問タグは作品設定で複数選択します。作品とON/OFF回答が一致した質問数を10で割り、一致率として表示します。データ同期は質問タグを変更しません。

Annict API利用時は[Annict API利用規約](https://annict.com/terms/api)を確認してください。作品画像はAnnictが返す画像URLを使います。作品によって画像が提供されない場合があります。Annictの名称はデータソース表示のみに使い、公式サービスと誤認される表示を避けます。
