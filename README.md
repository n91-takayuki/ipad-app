# iPad App

iPad のホーム画面から使う Web アプリ（PWA）。

## 公開の設定（最初に1回）
Settings → Pages → Build and deployment → Source を **GitHub Actions** にする。
その後 Actions → Deploy → Run workflow を実行する。以後は `main` への反映で自動公開される。

## iPad に入れる
公開 URL を Safari で開き、共有 → ホーム画面に追加。

## 開発（Windows）
最初に1回、PowerShell で必要なものを入れて、開き直す。

```powershell
winget install OpenJS.NodeJS.LTS
winget install Git.Git
winget install Microsoft.VisualStudioCode
```

リポジトリを clone したフォルダで実行する。PowerShell で `npm` がスクリプト実行エラーになるときは `npm.cmd` と打つ。

| コマンド | 内容 |
| --- | --- |
| `npm ci` | 依存パッケージを入れる |
| `npm run dev` | 開発サーバー。表示される Network の URL を同じ Wi-Fi の iPad で開くと、保存のたびに反映される |
| `npm test` | テスト |
| `npm run build` | 型チェックとビルド |

iPad から開けないときは、Windows ファイアウォールで Node.js のプライベートネットワーク通信を許可する。
開発サーバーは HTTP なので、オフライン動作は公開 URL（HTTPS）で確認する。

GitHub Codespaces でも開ける（`.devcontainer`）。
