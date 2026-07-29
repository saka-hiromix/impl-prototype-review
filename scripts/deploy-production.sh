#!/usr/bin/env bash
# 本番(Netlify)デプロイ用ラッパー。
# index.html の [INTERNAL] タイトルプレフィックス / Internal ピルバッジは
# ローカルプレビュー確認用のマーカーであり、本番には絶対に含めない。
# このスクリプトは Cuolega-Site を直接デプロイせず、必ず一時コピーを作って
# そこからマーカーを取り除いた上でデプロイする(手動での消し忘れが起きない
# ようにするための自動化)。
set -euo pipefail
SRC="$(cd "$(dirname "$0")/.." && pwd)"      # Cuolega-Site/(読み取り専用)
SITE_ID="${NETLIFY_SITE_ID:-}"               # 必要なら環境変数で指定
TMP="$(mktemp -d /tmp/cuolega-deploy-XXXXXX)"

cleanup() { rm -rf "$TMP"; }
trap cleanup EXIT

echo "==> $SRC を一時ディレクトリにコピー: $TMP"
rsync -a --exclude='.netlify' --exclude='.DS_Store' --exclude='.git' \
  --exclude='scripts' --exclude='*.md' "$SRC/" "$TMP/"

echo "==> index.html から内部レビュー用マーカーを除去"
perl -pi -e 's/<title>\[INTERNAL\] /<title>/' "$TMP/index.html"
perl -pi -e 's{\s*<span class="internal-tag">Internal</span>}{}' "$TMP/index.html"
# CSSは INTERNAL-ONLY:START 〜 END のマーカー間を丸ごと除去する
# (個々のセレクタ名に依存しないので、タグのデザインを変えても壊れない)
perl -0777 -pi -e 's{\s*/\* INTERNAL-ONLY:START.*?INTERNAL-ONLY:END \*/}{}s' "$TMP/index.html"

echo "==> 除去後の確認(ここで何か出力されたら中断)"
if grep -rn "INTERNAL\]\|internal-tag" "$TMP"/*.html; then
  echo "!! Internalマーカーが除去しきれていません。デプロイを中止します。" >&2
  exit 1
fi
echo "   OK: マーカーは検出されませんでした。"

echo "==> Netlifyへデプロイ($TMP から)"
export PATH="$HOME/.local/node/bin:$PATH"
if [ -n "$SITE_ID" ]; then
  netlify deploy --prod --dir "$TMP" --no-build --site "$SITE_ID"
else
  netlify deploy --prod --dir "$TMP" --no-build
fi
