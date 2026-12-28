# このリポジトリについて
iPad で使う PWA。Vite + TypeScript、フレームワークなし。開発は Windows 機、利用は家庭内の iPad。ストア配布はしない。

- 変更後は `npm test` と `npm run build` を通す
- `main` に入ると GitHub Actions が GitHub Pages へ自動公開する
- 操作はタッチと Apple Pencil が前提。押せる要素は 44px 以上、hover に依存しない
- 縦横両方の向き、ライト / ダーク両方で確認する
- 公開サイトに載るため、API キーなどの秘密情報をコードに入れない
