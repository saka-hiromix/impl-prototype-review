#!/usr/bin/env bash
set -euo pipefail
SRC="$(cd "$(dirname "$0")/.." && pwd)"          # Cuolega-Site/
DEST="/private/tmp/claude-501/cuolega_internal"   # 内部レビュー用複製

# 1) 本体をそのまま複製(本体側は読み取りのみ、一切書き込まない)
rsync -a --exclude='.netlify' --exclude='.DS_Store' --exclude='.git' \
  --exclude='scripts' "$SRC/" "$DEST/"

# 2) 複製側にのみ「内部向け」印を後付けする(以下すべて $DEST 配下が対象)
BADGE_BLOCK='
<!-- INTERNAL REVIEW ENV BADGE (internal deploy only) -->
<style>
#env-badge{position:fixed;left:12px;bottom:12px;z-index:99999;display:flex;align-items:center;gap:6px;
padding:6px 10px;border-radius:999px;background:rgba(20,20,22,.82);color:#fff;
font-family:"Inter",system-ui,sans-serif;font-size:10px;font-weight:600;letter-spacing:.14em;
text-transform:uppercase;line-height:1;pointer-events:none;backdrop-filter:blur(6px);
box-shadow:0 2px 10px rgba(0,0,0,.25)}
#env-badge::before{content:"";width:6px;height:6px;border-radius:50%;background:#ffb020}
@media (prefers-reduced-motion:no-preference){#env-badge{transition:opacity .3s}}
</style>
<div id="env-badge" aria-hidden="true">Internal Review</div>
'
export BADGE_BLOCK

cd "$DEST"
for f in *.html; do
  # title先頭に [INTERNAL] を付与(既存分は二重付与しない。index.htmlは
  # 本体側が既に[INTERNAL]付きtitleを持つためスキップされる)
  if ! grep -q '<title>\[INTERNAL\]' "$f"; then
    perl -0777 -pi -e 's/<title>(?!\[INTERNAL\])/<title>[INTERNAL] /' "$f"
  fi
  # bodyの直前に環境バッジを注入(既存分は二重挿入しない)
  if ! grep -q 'id="env-badge"' "$f"; then
    perl -0777 -pi -e 'BEGIN{$b=$ENV{BADGE_BLOCK}} s{</body>}{$b</body>}' "$f"
  fi
done
# 注: index.htmlの「Internal」ピルバッジ・[INTERNAL]タイトルは、現在は
# 本体(Cuolega-Site/index.html)側に直接実装されているため、rsyncで
# 自動的に複製に反映される(このスクリプト側での個別注入は不要)。
