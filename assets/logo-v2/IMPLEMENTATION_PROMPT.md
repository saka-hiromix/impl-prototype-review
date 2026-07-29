# CUOLEGAロゴ(A/B/C)刷新 + アイソレーション図解 全面刷新

## 0. 背景
Figma「Cuolega Rebranding — Design Directions」ファイルに、A/B/C共通フォーマットの
新しい「LOGOMARK / LOGOTYPE」ブランドガイドラインページが確定した。このページの内容
(マーク・ワードマーク・マーク⇄ワードマーク間隔・アイソレーション図解のレイアウト)を
正として、現行サイトのロゴ関連ページ(ハブ・logo-detail-1/2/3.html・各案ヘッダー)を
更新する。

参照Figmaノード(fileKey: `eJQQbsQl2CVvtZpALeddfX`):
- Design A: ガイドライン全体=584:11768 / マーク単体=584:11774 / ロックアップ全体(間隔確認用)=584:11773 / アイソレーション図解単体=584:11786
- Design B: ガイドライン全体=584:11809 / マーク単体=584:11815 / ロックアップ全体=584:11814 / アイソレーション図解単体=584:11826
- Design C: ガイドライン全体=584:11788 / マーク単体=584:11793 / ロックアップ全体=584:11792 / アイソレーション図解単体=584:11807

## 実装範囲(フェーズ1)
**まずDesign Aのみを対象に実装する。**B・Cは同一構成であることを確認済み(節4参照)なので、
Aで実装したロジック(SVG構築・アニメーション)をB/Cにもそのまま横展開できるはずだが、
今回のフェーズではA(logo-detail-1.html + ハブのAパネル + a-top.html等のヘッダー)の
完成・動作確認を優先し、B/Cへの反映は次フェーズで行う。

## フェーズ2(B/Cへの横展開・現在の対応事項)
フェーズ1(Design A)は実装済みで確認できた: logo-detail-1.htmlは
`.ld-card--guide-v2` + `.lg2-mount`(js/logo-guide-v2.js)の新方式に移行済み、
`assets/logo-v2/a-mark.svg` / `a-word.svg` を参照、data-gap-ratio="0.4"
data-angle="30" などフェーズ1プロンプトどおりの実装になっている。

一方 **logo-detail-2.html(B)/ logo-detail-3.html(C)はまだ旧方式(v1、
js/logo-detail-guide.js + `.ld-guide-mount`)のまま**で、マーク・ワードマークも
旧アセット(`images/logo-mark-2.png` / `images/logo-mark-3.png` などの
**ラスター画像**、`assets/shared/logoCuolegaB.svg` / `logoCuolegaC.svg` の
旧書体)を参照している。**Figma上は全てSVG(ベクター)であり、ラスター画像は
一切使うべきではない**ので、B/CともAと同じv2方式・同じSVGアセットに揃える。

具体的にlogo-detail-2.html / logo-detail-3.htmlを、実装済みのlogo-detail-1.html
と同じ構造に書き換える:

```html
<!-- logo-detail-2.html(Design B)の例 -->
<section class="ld-card ld-card--lockup">
  <div class="ld-lockup" style="--lockup-gap: 0.32;">
    <img class="ld-lockup-mark" src="assets/logo-v2/b-mark.svg?v=267" alt="" aria-hidden="true" />
    <img class="ld-lockup-word" src="assets/logo-v2/b-word.svg?v=267" alt="CUOLEGA ロゴマーク・ロゴタイプ(Design B)" />
  </div>
</section>
<section class="ld-card ld-card--guide-v2">
  <div
    class="lg2-mount"
    data-mark-src="assets/logo-v2/b-mark.svg?v=267"
    data-word-src="assets/logo-v2/b-word.svg?v=267"
    data-gap-ratio="0.32" data-angle="42"
    data-mark-label="1.6X" data-word-label="11.8X"
    data-min-print-label="8mm" data-min-digital-label="24px"
  ></div>
</section>
<script src="js/logo-guide-v2.js?v=267"></script>
```

logo-detail-3.html(Design C)も同様に、`c-mark.svg` / `c-word.svg`、
`data-gap-ratio="0.839"` `data-angle="45"` に差し替える。

**この際`.ld-lockup-word`のCSS(`margin-left: calc(72px * var(--lockup-gap, 0.4))`)
がstyle属性の`--lockup-gap`を必ず参照するので、B=0.32 / C=0.839を
インラインstyleで明示しないとAのデフォルト値0.4のままズレる**点に注意。

### 追加で見つかった旧アセット参照の除去
- **ハブページ(index.html)**: `.pane-2` / `.pane-3` がまだ
  `images/logo-mark-2.png` / `images/logo-mark-3.png`(ラスター)を参照している。
  `.pane-1`が既に`assets/logo-v2/a-mark.svg`(SVG)に切り替わっている
  のと同じ形に、B/CもSVGへ差し替える。
- **ヘッダーロゴ(方針確定: マーク+ワードマークのSVGに統一する)**: a-top.htmlの
  ヘッダーはテキストのみ(`.logo-word`、マークアイコンなし)、b-top.html/
  c-top.htmlのヘッダーは旧・小型のワードマーク単体SVG(`assets/shared/
  logoCuolegaB.svg` / `logoCuolegaC.svg`、132×14.185・マークアイコンなし)の
  ままで、いずれも新デザイン(マーク+太字ワードマーク)に未対応だった。
  ユーザー確認の結果、**ロゴタイプ・ロゴマークともFigmaに実データがあるので、
  必ずSVGで統一する**方針が確定した。

  実装は「マーク+ワードマークが正しい間隔で合体済みの単一SVG」
  (`a-lockup.svg` / `b-lockup.svg` / `c-lockup.svg`、取得・保存済み — 節1参照)
  をヘッダーロゴにそのまま使う。この合体済みSVGはFigmaの実測間隔
  (節2の比率)がすでに焼き込まれているため、CSSでgap比を計算し直す必要がない:

  ```html
  <!-- a/b/c-top.html 共通パターン(高さ基準でスケール、幅は自動) -->
  <a class="header-logo" href="a-top.html" aria-label="CUOLEGA">
    <img src="assets/logo-v2/a-lockup.svg?v=267" alt="" height="20" />
  </a>
  ```
  (b-top.html/c-top.htmlは`b-lockup.svg`/`c-lockup.svg`に差し替え。
  現行ヘッダーの見た目の高さ(旧`width="132" height="14.185"`相当)に
  合わせて`height`を調整してよい。a-top.htmlは現状テキストのみ(`.logo-word`)
  なので、この`<img>`パターンに置き換える)

## 確認事項(フェーズ2)
- logo-detail-2.html / -3.htmlがlogo-detail-1.htmlと同じv2構造になっていること
  (旧`.ld-guide-mount`/`js/logo-detail-guide.js`/data-baselines等が残っていないこと)
- B/Cのロックアップ・アイソレーション図解ともマーク⇄ワードマーク間隔が正しいこと
  (B=0.32H、C=0.839H。目視でCの間隔がBより明らかに広いことを確認)
- ハブページの3パネルが全てSVG参照になっていること(PNGが残っていないこと)
- O・Aの中抜き崩れ・文字描画順・斜めガイド(B=42°/C=45°)の有無を、
  フェーズ1のDesign Aと同様に確認する
- a-top.html/b-top.html/c-top.htmlのヘッダーロゴが、それぞれ
  `assets/logo-v2/a-lockup.svg` / `b-lockup.svg` / `c-lockup.svg` を使った
  マーク+ワードマーク表示になっていること(テキストのみ・旧小型SVGが
  残っていないこと)

## 1. 新アセット(取得・保存済み — 再フェッチ不要)
`Cuolega-Site/assets/logo-v2/` に以下を配置済み。実データそのまま使うこと:

| ファイル | 内容 |
|---|---|
| `a-mark.svg` | Design A 新マーク。平行四辺形の斜線2本(黒#040000 + エメラルド#00A9AD)、viewBox 0 0 100.152 74.9985 |
| `a-word.svg` | Design A 新ワードマーク。太めの幾何サンセリフ、viewBox 0 0 697.971 75、fill #0D0D0E統一 |
| `b-mark.svg` | Design B 新マーク。円を曲線で2分割(黒 + エメラルド#00A9AD)、viewBox 0 0 74.832 74.832 |
| `b-word.svg` | Design B 新ワードマーク(a-wordと同書体)、viewBox 0 0 462.153 75.0377、fill黒統一(Cも青くしない) |
| `c-mark.svg` | Design C マーク。既存踏襲のリング+ダイヤモンド柄(黒 + エメラルド#00A9AD)、viewBox 0 0 71.5372 71.553 |
| `c-word.svg` | Design C ワードマーク。細字書体、viewBox 0 0 712.795 71.0711、fill黒統一 |
| `a-lockup.svg` | Design A マーク+ワードマーク合体済み単一SVG(Figma実測間隔を焼き込み済み)、viewBox 0 0 829 75。ヘッダーロゴ用 |
| `b-lockup.svg` | Design B 合体済み単一SVG、viewBox 0 0 574 76。ヘッダーロゴ用 |
| `c-lockup.svg` | Design C 合体済み単一SVG、viewBox 0 0 845 72。ヘッダーロゴ用 |
| `reference-guideline-A/B/C.png` | Figma実物のスクリーンショット(ガイドラインページ全体=ロックアップ+アイソレーション図解) |
| `reference-isolation-A/B/C.png` | アイソレーション図解カード単体の高解像度スクリーンショット(要素の位置・ラベル文言の精読用、実装時はこちらを主に参照) |

いずれのワードマークも文字は C→U→O→L→E→G→A の順で個別pathになっている
(O・Aのみ穴(中抜き)ありの複合パス=1つのd属性内に2つのサブパス、他は単一パス)。

## 2. マーク⇄ワードマークの間隔(ロックアップ内、Figma実測値)
各案の「マーク幅 : 間隔 : ワードマーク幅」比率(マーク高さ≈ワードマーク高さを基準に換算可能):

- **Design A**: マーク幅 100.152 / 間隔 30.0 / ワードマーク幅 697.971 → 間隔はマーク高さ(≈75)の **0.4倍**
- **Design B**: マーク幅 74.832 / 間隔 24.0 / ワードマーク幅 462.153 → 間隔はマーク高さ(≈75)の **0.32倍**
- **Design C**: マーク幅 71.537 / 間隔 60.0 / ワードマーク幅 712.795 → 間隔はマーク高さ(≈71.545)の **0.839倍**(Cだけ間隔が広め、Figma仕様どおりなので詰めないこと)

実装では、現行のjs/logo-detail-guide.jsが使っているdata-text-start
(ロックアップ内でワードマークが始まるx位置)をこの比率で再計算する:

```
iconW = H * (markNatW / markNatH)   // 既存のマーク幅計算のまま
data-text-start = iconW + H * (該当案の間隔比率)   // A:×0.4 / B:×0.32 / C:×0.839
```

ハブページの3パネル画像や各logo-detail-N.htmlの静止ロックアップ画像
(images/logo-detail-N-lockup.png)も、この間隔比率で新規書き出しする。

## 3. マーク・ワードマークの差し替え箇所
- ハブページ(index.html)の3枚のLOGOMARK/LOGOTYPEパネル画像
- logo-detail-1.html(Design A)/ -2.html(B)/ -3.html(C)のロックアップ静止画カード
- 各ページのdata-mark-src(単体マーク画像)/data-word-src(ワードマークSVG、
  js/logo-detail-guide.jsがfetchして使う)を logo-v2/ の新SVGに向ける
- a-top.html等のヘッダーロゴ(assets/a-top/imgLogo.svg等)も同じ新マーク・
  新ワードマークに揃える(サイト全体でロゴが統一されていないと違和感が出るため、
  ヘッダー含め全箇所を対象とする)

## 4. アイソレーション図解(logo-detail-*.html)の全面刷新
Figma実物(reference-guideline-*.png / reference-isolation-*.png参照)のレイアウトを
骨格としつつ、**現行サイトの斜めガイド(角度十字線)は削除せず要素として残す**
(この斜めガイドはFigmaの仕様ではなく、現行サイトの見た目を活かしたいというユーザーの
明示的な希望による追加要素。誤って「Figmaにないので削除してよい」と案内していたが、
これは撤回する)。

a) **マーク単体カード(左)**: マークを囲む正方形の破線ボックス + 右側に高さ「X」の矢印、
   下側に幅「X」の矢印(マークは正方形=X×X)
b) **フルロックアップカード(右)**: マーク+ワードマークの外側に破線のクリアスペース
   ボックス、上下左右に「1X」の矢印(四辺の余白=マークの1辺=Xという定義を維持)
c) **下段の最小サイズ行**: 左からマーク単体(ラベル「1.6X」)/ フルロックアップ
   (ラベル「11.8X」)/ 印刷用最小サイズのミニロゴ(ラベル「8mm」)/ デジタル用
   最小サイズのミニロゴ(ラベル「24px」)の4点を横並び
d) **斜めガイド(追加要素・Figma外)**: b)のロックアップカード内、マーク部分に重ねる
   形で現行同様の角度十字線+角度ラベルを表示する。角度は現行のdata-angle値をそのまま
   踏襲(Design A=30° / B=42° / C=45°)。正確な位置・線の長さはFigma仕様ではなく
   現行サイトの見た目を踏襲する裁量事項でよいが、「マークの中心付近を通る十字線+
   角度の数値ラベル」という現行の見え方は維持すること
e) **マーク単体カードのX測定用ティール色リーダーライン(Figma node 585:12333参照、
   `reference-mark-x-leaderlines.png`として保存済み)**: a)のグレー破線ボックスの
   辺そのものからX矢印を引くのではなく、**マーク自体の実シルエット(輪郭)の角**から
   ティール色(`#00A9AD`)の点線でL字(段違い)にX矢印まで引き出す。具体的には:
   - 高さ側(右のX矢印): マークの右上端(シルエットの一番右上の角)から、まず右へ
     短い水平のティール点線→次に下へ垂直のティール点線、という段違いの経路で
     右側のX矢印(高さ計測線)の開始点まで繋ぐ
   - 幅側(下のX矢印): マークの左下端側から同様に段違いの経路で、下側のX矢印
     (幅計測線)の開始点まで繋ぐ
   - **マークの形に合わせて位置を調整する**こと=Design A(斜線2本)/B(円の分割)/
     C(リング+ダイヤ)でシルエットが全く異なるため、このリーダーラインの引き出し
     開始点(マークのどの角/どの辺から引くか)は各デザインごとに、その意匠の
     実際の外形に沿うよう個別に調整する(3案とも機械的に同じ相対座標を使い回すと
     マークの形とズレて不自然になる)
   - 色はティール`#00A9AD`、破線・線幅はグレーの破線ボックス(1px, dasharray)と
     揃えつつ色だけ変える。フルロックアップカード(b)の1X矢印・最小サイズ行(c)には
     このリーダーラインは追加しない(a)のマーク単体カードのみが対象)

**a〜eいずれの要素も省略せず実装すること**(「要素を増やして図解」= 単に箱と矢印
だけの簡略版にせず、cの4点セット・dの斜めガイド・eのリーダーラインを全て含める)。

現行の複数基準線(baseline)機構(data-baselines等、水平線を何本も引く仕組み)は
Figmaの新レイアウトには対応する要素がないため、これは削除してよい(斜めガイドの
十字線=dとは別物なので混同しないこと)。

## 5. アニメーション・モーションは現行の技法を踏襲(再現)
レイアウトは変わるが、動きの「作り方」は今のjs/logo-detail-guide.js/
css/logo-detail.cssにある以下の技法をそのまま新レイアウトに適用する:

- 破線(ドット柄)の描画: 可視要素のdasharrayは静的に保ちつつ、同座標に重ねた
  mask内の実線をstroke-dashoffsetでアニメさせるreveal手法(armDraw関数と同じ考え方)
- ワードマーク1文字ずつのアウトライン描画→塗りが入って完成(armWordDraw/armWordFill)。
  **O・Aのような穴あき文字は複合パスをサブパスごとに分割してstroke用に使い、塗りは
  未分割のdで別pathにする**という直近の不具合修正を必ず踏襲すること
- 文字の描画順は左→右(C→U→O→L→E→G→A)を親要素のtranslateオフセット込みで
  正しく判定すること(ローカルbbox.xだけで並べ替えると崩れる、という既知の罠に注意)
- 全体の再生はIntersectionObserver(threshold 0.3)で一度だけ発火、ガイド線→ロゴの順で
  重ねずに完了させてから次に進める、prefers-reduced-motionでは最初から完成状態を静的表示
- `--ld-ease: cubic-bezier(0.83,0,0.17,1)` による抑揚のあるイージング
- **ワードマーク(文字)は必ず最後に描画される**: a)マーク単体カード → b)フルロックアップの
  枠線・矢印 → d)斜めガイド十字線 → c)最小サイズ行の枠線・矢印、がすべて描き終わってから、
  b)のロックアップ内のワードマーク文字がC→U→O→L→E→G→Aの順でアウトライン描画→塗り完成
  する、という現行の時間順序(ガイド線が全部完了 → ロゴが最後に書き込まれる)を維持する
- 節4-d)の斜めガイド十字線も、既存のarmDraw(mask reveal)技法でそのまま描画アニメ
  させる(現行のdata-angle/data-diag-mode相当のロジックを流用してよい)

## 6. 確認事項(フェーズ1=Design Aのみ)
- ブラウザでlogo-detail-1.htmlを開き、新レイアウト(マーク単体+X、フルロックアップ+1X
  四方、斜めガイド十字線(30°)、最小サイズ4点)が表示され、スクロールで一度だけ
  アニメーションが再生されることを確認
- O・Aの中抜きが崩れていないこと、文字の描画順が正しいこと、ワードマークが全て黒
  (#0D0D0E系)で表示されること
- マーク⇄ワードマークの間隔が上記比率(A:0.4H / B:0.32H / C:0.839H)どおりであること
- 斜めガイド十字線が残っていること(削除しないこと)、角度がA=30°/B=42°/C=45°で
  現行と一致していること
- マーク単体カードに、ティール色(#00A9AD)のL字リーダーラインがマークの実シルエット
  から引き出されていること(`reference-mark-x-leaderlines.png`参照、グレーの
  破線ボックスの辺そのものから引かれていないか要確認)
- ハブページ・ヘッダーの新ロゴ表示、旧ロゴ画像の参照が残っていないこと
- css/js/htmlの?v=キャッシュバスターをインクリメントする
