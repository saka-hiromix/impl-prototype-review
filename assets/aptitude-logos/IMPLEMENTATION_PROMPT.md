# ダッシュボード(index.html)更新 — セクション入れ替え + 適性検査ロゴ6案の追加

## 0. 対象
- ファイル: `Cuolega-Site/index.html`(ハブページ)
- Figma: fileKey `eJQQbsQl2CVvtZpALeddfX` / node `584:11694`(Hub / 1440)
- Figmaフレーム高さが **1968 → 2268** に変わっている(適性検査セクションが2段になったため)

## 1. セクションの並び順を入れ替える
現在の実装は上から次の4セクション:

1. Corporate Website Design
2. Corporate Logomark / Logotype
3. **Aptitude Test Logomark / Logotype** ← これを一番下へ
4. **Recruitment Site Design** ← これを3番目へ

これを Figma のとおり **3と4を入れ替える**:

1. Corporate Website Design(変更なし)
2. Corporate Logomark / Logotype(変更なし)
3. **Recruitment Site Design**(空パネル3枚のまま・変更なし)
4. **適性検査 Logomark / Logotype**(最下段・6案を反映)

## 2. 見出しの文言を変更
`Aptitude Test Logomark / Logotype` → **`適性検査 Logomark / Logotype`**

- Figma実測(node 587:12425): 「適性検査」だけ日本語、`LOGOMARK / LOGOTYPE` の部分は英語のまま
- 見出しのスタイル(12px / letter-spacing 0.22em / uppercase / semibold)は他セクションと共通のまま変えない
- **注意**: 既存CSSの `.logos h2` は `text-transform: uppercase` が効いている。日本語部分には影響しないのでそのままでよいが、英字部分が大文字化される前提の文言にすること
  (HTMLには `適性検査 Logomark / Logotype` と書けば `適性検査 LOGOMARK / LOGOTYPE` と表示される)

## 3. 適性検査セクションを2段グリッドにする(6案)
これまで空パネル3枚だったが、**3列×2段=6枚**に変更する。

### レイアウト(Figma実測 node 587:12424)
- セクション全体の高さ: **615**(従来315)
- 1段目 logo-grid: y=43、高さ272
- 2段目 logo-grid: y=343、高さ272
- **段間の余白: 28px**(343 − 315)
- 列構成・パネル寸法は既存の `.logo-grid` と完全に同じ(3列 / gap 20 / パネル高さ272 / 角丸12 / 背景 `--pane`)

→ 既存の `.logo-grid` をそのまま2つ並べ、間に28pxの余白を入れる形でよい。

### 配置する画像(取得・保存済み — 再フェッチ不要)
`Cuolega-Site/assets/aptitude-logos/` に3x解像度で配置済み:

| ファイル | 内容 | 表示サイズ(Figma実測) |
|---|---|---|
| `apt-a1-cuoport-italic.png` | 1段目左: **Cuoport**(イタリック) | 178 × 67 |
| `apt-a2-cuolabo-italic.png` | 1段目中: **Cuolabo**(イタリック) | 178 × 67 |
| `apt-a3-cuoshiken-italic.png` | 1段目右: **Cuo適性検査**(イタリック) | 240 × 67 |
| `apt-b1-cuoport.png` | 2段目左: **Cuoport**(正体) | 176 × 75 |
| `apt-b2-cuolabo.png` | 2段目中: **Cuolabo**(正体) | 178 × 76 |
| `apt-b3-cuoshiken.png` | 2段目右: **Cuo適性検査**(正体) | 236 × 67 |

- 1段目=イタリック(斜体)、2段目=正体、の2スタイル × 3ネーミング(Cuoport / Cuolabo / Cuo適性検査)という構成
- いずれも「Cuo」がティール `#00A9AD`、続く文字が黒
- **3x書き出しのラスター画像**なので、CSSでは上表の表示サイズを指定し、`width`/`height` を明示して縮小表示させること(Retinaで滲まない)

### パネル内の配置
各パネル(325×272)の中で **中央配置**。Figma実測の縦位置は上から105px(パネル高さ272に対し、ロゴ高さ67なら上下余白がほぼ均等=中央)なので、既存の `.logo-grid .pane img` と同じ「中央配置」の考え方でよい。

### リンクの扱い
**リンクにしない。** 既存のコーポレートロゴ3枚(`.pane-1/2/3`)は詳細ページへの `<a>` だが、適性検査ロゴには遷移先が無いため、Recruitment Siteの空パネルと同様 `<div class="pane">` にする。
→ 結果として、**ホバー時のズーム演出も適用されない**(`.logo-grid .pane:hover img` は `<a>` 前提ではないので、必要なら適性検査パネルだけホバーを無効化する）。ホバー演出を付けるかどうかは実装時に見た目で判断してよい。

## 4. 扱いについての補足
適性検査のロゴ案は「一旦インナー(内部レビューサイト)に載せる」もの。ただし**現行サイト自体が内部レビュー用ビルド**(ハブにInternalタグ、タイトルに `[INTERNAL]`)なので、**他セクションと同様に普通に追加すればよい**。`INTERNAL-ONLY` マーカーで囲うなどの特別な出し分けは不要(ユーザー確認済み)。

## 5. 確認事項
- セクション順が Corporate Website → Corporate Logomark → Recruitment Site → 適性検査 になっていること
- 見出しが `適性検査 LOGOMARK / LOGOTYPE` と表示されていること
- 適性検査セクションが3列×2段=6枚で、段間28pxになっていること
- 6枚のロゴが上表の寸法どおりに表示され、ぼやけていないこと(3x画像の縮小表示)
- **ページ全高が 2268px になること**(Figmaフレーム高さと一致するかが、余白・セクション高さが正しいことの裏付けになる。従来は1968pxで一致を確認済み)
- `?v=` キャッシュバスターをインクリメントする
- 他3セクション(特にRecruitment Siteの空パネル)の見た目が変わっていないこと
