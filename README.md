# ぷにぷにタワー

ハムスターの「ぷに」が、季節のスクイーズをジャンプでのぼる、iPad用のゲーム（PWA）。1人用。音はすべてプログラムで合成している。

## ファイル
| ファイル | 内容 |
| --- | --- |
| `src/courses.ts` | コースとスクイーズの絵・音・色。種類を増やすときはここ |
| `src/sim.ts` | ジャンプの強さ、足場の間隔、点数、チェックポイント |
| `src/sound.ts` | スクイーズの音 |
| `src/hamster.ts` | ハムスターの絵 |
| `src/game.ts` / `src/poke.ts` | 遊ぶ画面 / 終わりの画面の描画 |
| `src/main.ts` / `index.html` / `src/style.css` | 画面の切りかえと操作ボタン |

PCでは、矢印キーで移動、スペースでジャンプ。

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
