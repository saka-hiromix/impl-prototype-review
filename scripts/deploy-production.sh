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
# .wrangler は Cloudflare の account.name(メールアドレスを含む)が入るため必ず除外。
# assets/brand-icons は他社の公式ブランド素材パックで、サイトからは未参照。
# 再配布を避けるため公開対象に含めない(.gitignore と同じ方針)。
rsync -a --exclude='.netlify' --exclude='.DS_Store' --exclude='.git' \
  --exclude='scripts' --exclude='*.md' \
  --exclude='.wrangler' --exclude='__MACOSX' --exclude='._*' \
  --exclude='assets/brand-icons' "$SRC/" "$TMP/"

echo "==> index.html から内部レビュー用マーカーを除去"
perl -pi -e 's/<title>\[INTERNAL\] /<title>/' "$TMP/index.html"
perl -pi -e 's{\s*<span class="internal-tag">Internal</span>}{}' "$TMP/index.html"
# CSSは INTERNAL-ONLY:START 〜 END のマーカー間を丸ごと除去する
# (個々のセレクタ名に依存しないので、タグのデザインを変えても壊れない)
perl -0777 -pi -e 's{\s*/\* INTERNAL-ONLY:START.*?INTERNAL-ONLY:END \*/}{}s' "$TMP/index.html"

echo "==> 本番では出さないセクションを処理"
# 10th Anniversary Rebranding セクションを丸ごと除去
# (適性検査ロゴ6案は 2026-07-30 に本番公開が決まったため、
#  以前あった「空パネル3枚へ差し替え」処理は廃止した)
perl -0777 -pi -e 's{\s*<!-- PROD-STRIP:START.*?PROD-STRIP:END -->}{}s' "$TMP/index.html"

echo "==> 除去後の確認(ここで何か出力されたら中断)"
FAIL=0
if grep -rn "INTERNAL\]\|internal-tag" "$TMP"/*.html; then
  echo "!! Internalマーカーが残っています。" >&2; FAIL=1
fi
if grep -rn "PROD-STRIP" "$TMP"/*.html; then
  echo "!! 本番用マーカーが残っています。" >&2; FAIL=1
fi
if grep -rn "10th Anniversary" "$TMP/index.html"; then
  echo "!! 本番に出さないはずのコンテンツが残っています。" >&2; FAIL=1
fi
# 適性検査ロゴ6案は本番でも出す。欠けていたら異常として止める
APT=$(grep -c "aptitude-logos" "$TMP/index.html" || true)
if [ "$APT" -ne 6 ]; then
  echo "!! 適性検査ロゴが6点ありません(検出: $APT)。" >&2; FAIL=1
fi
# 認証情報・第三者素材が紛れ込んでいないか(公開ディレクトリ全体を走査)
if find "$TMP" \( -name '.wrangler' -o -name 'brand-icons' -o -name '*.pem' -o -name '.env*' \) -print | grep .; then
  echo "!! 公開してはいけないファイルが含まれています。" >&2; FAIL=1
fi
[ "$FAIL" -eq 0 ] || { echo "デプロイを中止します。" >&2; exit 1; }
echo "   OK: マーカー・非公開コンテンツとも検出されませんでした。"

echo "==> Netlifyへデプロイ($TMP から)"
export PATH="$HOME/.local/node/bin:$PATH"
if [ -n "$SITE_ID" ]; then
  netlify deploy --prod --dir "$TMP" --no-build --site "$SITE_ID"
else
  netlify deploy --prod --dir "$TMP" --no-build
fi
