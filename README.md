# ぷにぷにタワー

ハムスターの「ぷに」が、季節のスクイーズにのって、タワーのまわりを回りながら登る3Dゲーム（PWA）。1人用。絵、音、BGMはすべてプログラムで作っていて、素材ファイルは使っていない。

## モード
- **コース：** 好きな季節のタワーをのぼる。
- **おたすけタワー：** 全15ステージ。おもちゃ箱のスクイーズを助けると、次のステージから足場になる。
- **ずかん：** 助けたスクイーズを指でさわって遊ぶ。

記録は iPad の中（localStorage の `punipuni-save-v1`）だけに残る。ホーム画面のアプリを削除すると記録も消える。

## ファイル
| ファイル | 内容 |
| --- | --- |
| `src/items.ts` | スクイーズ50種類の形・色・音・エフェクト。種類を増やすときはここ |
| `src/courses.ts` | コースの空、タワー、木、飾り |
| `src/sim.ts` | ジャンプの強さ、足場の間隔、しかけ（`ZONES`）、点数 |
| `src/rescue.ts` | おたすけタワーのステージ、図鑑の一覧、記録 |
| `src/touch.ts` | 図鑑でさわって遊ぶ画面 |
| `src/sound.ts` / `src/music.ts` | スクイーズの音 / BGM |
| `src/effects.ts` | 着地のエフェクトと文字 |
| `src/kit.ts` | 立体の部品、材質、顔 |
| `src/hamster.ts` / `src/world.ts` / `src/game.ts` | ハムスター / タワーと景色 / 遊ぶ画面 |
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
