# CUOLEGA サイト — URL一覧(定位置)

## ローカルプレビュー(この開発環境のみ)
ベース: **http://localhost:3000/**

| ページ | URL |
|---|---|
| ハブ(A/B/Cカード) | http://localhost:3000/index.html |
| C案 TOP | http://localhost:3000/c-top.html |
| C案 ABOUT | http://localhost:3000/c-about.html |
| A案 TOP | http://localhost:3000/a-top.html |
| A案 ABOUT | http://localhost:3000/a-about.html |
| B案 TOP | http://localhost:3000/b-top.html |
| B案 ABOUT | http://localhost:3000/b-about.html |

- localhost:3000 は launch.json のプロキシ → python http.server(8930, ルート=このディレクトリ)。
- 開けない場合: プレビュー再起動、または 8930 を `cd Cuolega-Site && python3 -m http.server 8930` で再起動。
- index.html はキャッシュされやすいので、最新確認時は `?fresh=1` を付ける。

## ステージング(非公開・noindex / Netlify)
ベース: **https://cuolega-staging.netlify.app/**
- 例: https://cuolega-staging.netlify.app/c-top.html
- Project ID: `d98c1605-ba66-4e97-b78a-384134657adb`
- デプロイ: `export PATH="$HOME/.local/node/bin:$PATH" && netlify deploy --prod --dir . --no-build --site d98c1605-ba66-4e97-b78a-384134657adb`
- ※ローカルの最新変更はデプロイするまでステージングに反映されない。

## 本番(一般公開・未使用のまま / v=41)
- https://cuolega-design-directions.netlify.app/ … **触らない**(公開は明示指示があるまで実施しない)。
