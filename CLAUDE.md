# このリポジトリについて
iPad で使うゲーム「ぷにぷにタワー」（PWA）。Vite + TypeScript + three.js。開発は Windows 機、利用は家庭内の iPad。ストア配布はしない。

- 変更後は `npm test` と `npm run build` を通す
- `main` に入ると GitHub Actions が GitHub Pages へ自動公開する
- 操作はタッチと Apple Pencil が前提。押せる要素は 44px 以上、hover に依存しない
- 縦横両方の向き、ライト / ダーク両方で確認する
- 公開サイトに載るため、API キーなどの秘密情報をコードに入れない
- ゲームのルールは `src/sim.ts`（描画なし・テスト対象）。難しさを変えたら、全コースでゴールできるテストを通す
- 3D は three.js。スクイーズの追加は `src/items.ts`（幅およそ140、上面が y=0、手前が +z）。既存作品のキャラクターは使わない
- 音と BGM は合成のみ。既存の曲のメロディーは使わない
- iPad で軽く動くよう、1種類あたりの三角形はおよそ2万までにする
- パッケージは `--ignore-scripts` で入れ、公開直後の版は避ける
