# iPad App

iPad のホーム画面から使う Web アプリ（PWA）。

## 公開の設定（最初に1回）
Settings → Pages → Build and deployment → Source を **GitHub Actions** にする。
その後 Actions → Deploy → Run workflow を実行する。以後は `main` への反映で自動公開される。

## iPad に入れる
公開 URL を Safari で開き、共有 → ホーム画面に追加。

## 開発
| コマンド | 内容 |
| --- | --- |
| `npm ci` | 依存パッケージを入れる |
| `npm run dev` | 開発サーバー |
| `npm test` | テスト |
| `npm run build` | 型チェックとビルド |

GitHub Codespaces でも開ける（`.devcontainer`）。
