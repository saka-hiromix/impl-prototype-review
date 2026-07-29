# ハブページ「Internal」表示 — 実装済み・運用メモ

## 現状(実装済み)
ローカルプレビュー全体(本体 `Cuolega-Site/` を直接見るトンネル・
内部レビュー用複製 `cuolega_internal` の両方)で、ハブページに
以下が表示される:

- h1見出し「Branding Design / Implementation Prototype」の直後に、
  グレー背景(`#D9D9D9`)+白文字のピル型バッジで「Internal」
  (Figma node 587:12347/587:12341実測のスタイルを再現。
  `Cuolega-Site/index.html` の `.internal-tag` クラス)
- ブラウザタブタイトル: `[INTERNAL] Branding Design / Implementation Prototype`

これらは **`Cuolega-Site/index.html` に直接実装済み**(以前は複製側のみに
入れる設計だったが、ローカルプレビュー全体に出したいとのユーザー要望により
本体へ移設した)。

## 本番デプロイ時の安全策
本体に直接「Internal」表記が入っているため、**素の`netlify deploy --dir .`
を使うと本番にもそのまま漏れる。** これを防ぐため、必ず
`scripts/deploy-production.sh` 経由でデプロイすること(直接
`netlify deploy` を叩かない):

```bash
Cuolega-Site/scripts/deploy-production.sh
```

このスクリプトは:
1. `Cuolega-Site/` を一時ディレクトリ(`/tmp/cuolega-deploy-*`)へコピー
   (本体は読み取り専用、一切書き換えない)
2. 一時コピー側の `index.html` から `[INTERNAL] ` プレフィックスと
   `.internal-tag` ピル(span要素+CSSブロック)を除去
3. 除去後に `grep` で「INTERNAL]」「internal-tag」が残っていないか
   再確認し、万一残っていればデプロイを中止(fail-safe)
4. 一時コピーから(`Cuolega-Site/`本体からではなく)`netlify deploy --prod`
   を実行
5. 終了時に一時ディレクトリを自動削除

ストリップ処理は dry-run で動作確認済み(`Internal`関連の文字列が
一切残らないことを確認済み)。**実際の `netlify deploy` 実行はまだ
行っていない**(本番公開は影響が大きいため、実行前に必ずユーザーに確認する)。

## 関連ファイル
- `Cuolega-Site/index.html` — h1ピル・タイトルプレフィックスの実体
- `Cuolega-Site/scripts/sync-internal.sh` — `cuolega_internal`複製の同期
  (index.html由来のInternal表記はrsyncで自動伝播、他ページの
  `[INTERNAL]`タイトルプレフィックス+環境バッジ注入のみ個別に行う)
- `Cuolega-Site/scripts/deploy-production.sh` — 本番デプロイ用ラッパー
  (このスクリプト経由でのみデプロイする)
