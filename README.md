# Anime Finder

Annictで「見た」にした作品を同期し、10個の質問へのON/OFF回答と作品タグの一致率でおすすめを並べる個人向けサイトです。データはNext.jsサーバーからSupabaseに保存し、Cloudflare Workersで公開します。

## 構成とデータ保護

- Next.js App RouterをCloudflare WorkersへOpenNextアダプター経由で配置します。WorkersがAPIと画面を実行し、Supabaseを共有データと管理者認証に使います。
- `works` はAnnictが返す作品情報、`manual_settings` は表示/非表示、続編除外、質問タグを保存します。同期は作品情報だけをupsertし、既存の手動設定を維持します。
- 管理者はSupabase Authのパスワード認証を使います。サーバーは`ADMIN_EMAIL`と照合し、APIごとに認証を確認します。
- Annict OAuthの秘密情報とアクセストークンはサーバー環境変数とRLSで保護された`app_settings`に保管します。
- 続編らしいタイトルは初回同期で除外候補にします。管理画面で調整できます。

## セットアップ

1. Supabaseでプロジェクトを作り、SQL Editorで [`supabase/schema.sql`](supabase/schema.sql) を実行します。既存DBでは [`supabase/migrations/20261206_add_work_image_url.sql`](supabase/migrations/20261206_add_work_image_url.sql) も実行してください。
2. Supabase Authで管理者ユーザーを作成します。
3. Annictの開発者ページでOAuthアプリを登録します。
4. Cloudflare Workers BuildsでこのGitHubリポジトリを接続し、プロダクションブランチを `main` にします。ビルドコマンドは `npx opennextjs-cloudflare build`、デプロイコマンドは `npx opennextjs-cloudflare deploy -- --keep-vars`、ルートディレクトリは `/`、Worker名は `animefinder` にします。Worker Routesには `sub.itsuki-campuslife.com/animefinder*` を設定します。
5. Workers Buildsに `NEXT_PUBLIC_SUPABASE_URL` と `NEXT_PUBLIC_SUPABASE_ANON_KEY` をビルド変数として登録します。Workerの実行時設定にはSupabaseサービスロールキー、AnnictクライアントID/シークレット、コールバックURL、管理者メールを登録します。
6. 公開URLが割り当てられたら、Annict OAuthのコールバックURLを `https://sub.itsuki-campuslife.com/animefinder/api/annict/callback` に設定します。

必要な設定名:

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY (Secret)
ANNICT_CLIENT_ID
ANNICT_CLIENT_SECRET (Secret)
ANNICT_REDIRECT_URI
ADMIN_EMAIL
```

`SUPABASE_SERVICE_ROLE_KEY` と `ANNICT_CLIENT_SECRET` はサーバー専用です。ローカル開発には `npm install` と `npm run dev`、Workers上での事前確認には `npm run preview` を使います。

Annict連携は読み取り専用の`read`スコープで視聴済み作品を取得します。Annict側で連携を取り消した場合は管理画面から再連携してください。

## 質問と一致率

10個の質問はSF、アクション、仲間との絆、恋愛、コメディ、ミステリー、ファンタジー、スポーツ、2000年代以前、1クール程度です。管理画面で質問と作品ごとの回答タグを編集できます。作品画像はAnnictが返すURLを使い、画像が提供されない作品もあります。

Annict API利用時は[Annict API利用規約](https://annict.com/terms/api)を確認してください。Annictの名称はデータソース表示のみに使い、公式サービスと誤認される表示を避けます。
