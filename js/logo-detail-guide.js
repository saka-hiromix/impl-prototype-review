/* ============ ロゴ詳細ページ:アイソレーション(クリアスペース)構築図解 ============
   .ld-guide-mount の data-* から実測値を読み、SVGを組み立てて
   スクロールインで一度だけ製図アニメーションを再生する(A/B/C共通)。
   線はすべて丸ドットの点線(stroke-dasharray:0.1 6 + round linecap)。
   点線のまま「描画」させるため、各線には実線のreveal用maskを重ね、
   maskの stroke-dashoffset を0.8〜1.2s/線でアニメさせて可視域を伸ばす
   (可視ストローク自体のdasharrayは静的なドットパターンのまま保つ)。
   フェーズ(基準線→斜線→枠→矢印→マーク→X矢印)は前フェーズの
   約70%が進んだ時点で次フェーズを始める「重なりのある」構成にし、
   1本ずつは0.8〜1.2s・時差0.2〜0.35sでゆったり見せつつ、
   全体の再生時間を4〜5.5s程度に収める。
   prefers-reduced-motion時は最初から完成状態で静的表示。 */
(() => {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let maskSeq = 0;
  let clipSeq = 0;

  /* ワードマークは各案の実SVG(data-word-src)を実行時にfetchしてインライン展開する。
     パスデータ・viewBox・fill色をJS側に持たない=SVGファイルが唯一の正とすることで、
     書体差し替え時にJSを触らなくても自動で反映される。 */
  /* fill="var(--fill-0, #111112)" のようなFigma書き出し形式からフォールバック色を取り出す */
  const resolveFill = (v) => {
    if (!v) return null;
    const m = v.match(/var\(\s*--[\w-]+\s*,\s*([^)]+)\)/);
    return (m ? m[1] : v).trim();
  };
  const loadWordmark = async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`wordmark fetch failed: ${res.status}`);
    const doc = new DOMParser().parseFromString(await res.text(), "image/svg+xml");
    const root = doc.documentElement;
    if (!root || root.nodeName === "parsererror") throw new Error("wordmark parse failed");
    const vb = (root.getAttribute("viewBox") || "").split(/[\s,]+/).map(Number);
    if (vb.length < 4 || !vb[2] || !vb[3]) throw new Error("wordmark viewBox missing");
    return { root, vbW: vb[2], vbH: vb[3] };
  };

  const svgEl = (tag, attrs) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  };
  const len2 = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);

  /* 点線のストローク(line/rect)にreveal用maskを仕込み、maskの中身だけを
     stroke-dashoffsetでアニメさせる。可視要素自体のdasharrayはCSSの
     ドットパターン(0.1 6)のまま変えない。
     maskUnits="userSpaceOnUse" は明示的な x/y/width/height を必ず添える
     こと(省略するとデフォルトの -10%/120% がビューポート基準で解決され、
     原点から離れた小さい図形—特に上側の1X矢印のような負のY座標にある
     要素—がmask領域からはみ出して欠けて見える。reveal自体の実座標+
     余裕を持たせた矩形を自前で計算し、常にreveal全体を包含させる)。 */
  const armDraw = (defs, el, length, delay, dur) => {
    if (reduced) return;
    const tag = el.tagName.toLowerCase();
    let reveal, minX, minY, maxX, maxY;
    const STROKE_W = 24, PAD = 20; // PAD > STROKE_W/2 で丸linecapの張り出しも確実に包含
    if (tag === "line") {
      const x1 = +el.getAttribute("x1"), y1 = +el.getAttribute("y1");
      const x2 = +el.getAttribute("x2"), y2 = +el.getAttribute("y2");
      reveal = svgEl("line", { x1, y1, x2, y2, stroke: "#fff", "stroke-width": STROKE_W, "stroke-linecap": "round" });
      minX = Math.min(x1, x2); maxX = Math.max(x1, x2);
      minY = Math.min(y1, y2); maxY = Math.max(y1, y2);
    } else {
      const x = +el.getAttribute("x"), y = +el.getAttribute("y");
      const w = +el.getAttribute("width"), h = +el.getAttribute("height");
      reveal = svgEl("rect", { x, y, width: w, height: h, fill: "none", stroke: "#fff", "stroke-width": STROKE_W });
      minX = x; maxX = x + w; minY = y; maxY = y + h;
    }
    reveal.style.strokeDasharray = `${length} ${length}`;
    reveal.style.strokeDashoffset = String(length);
    reveal.style.setProperty("--d", `${delay}s`);
    reveal.style.setProperty("--dur", `${dur}s`);
    reveal.setAttribute("data-ld-draw", "");

    const id = `ldmask${maskSeq++}`;
    const mask = svgEl("mask", {
      id, maskUnits: "userSpaceOnUse",
      x: minX - PAD, y: minY - PAD,
      width: (maxX - minX) + PAD * 2,
      height: (maxY - minY) + PAD * 2,
    });
    mask.appendChild(reveal);
    defs.appendChild(mask);
    el.setAttribute("mask", `url(#${id})`);
  };
  const armFade = (el, delay, dur) => {
    if (reduced) return;
    el.style.opacity = "0";
    el.style.setProperty("--d", `${delay}s`);
    el.style.setProperty("--dur", `${dur}s`);
    el.setAttribute("data-ld-fade", "");
  };
  const armRise = (el, delay, dur) => {
    if (reduced) return;
    el.style.opacity = "0";
    el.style.transform = "translateY(10px)";
    el.style.setProperty("--d", `${delay}s`);
    el.style.setProperty("--dur", `${dur}s`);
    el.setAttribute("data-ld-rise", "");
  };
  /* ワードマーク1文字: アウトライン(stroke)を既存ldDrawと同じdashoffset技法で
     一筆書きに描画する。複雑な曲線パスなので長さは実測(getTotalLength)する
     ため、pathは呼び出し時点で既にsvgへappend済みであること。
     reduced時はアニメを組まず、静的な完成状態(stroke非表示)にする。 */
  const armWordDraw = (path, delay, dur) => {
    if (reduced) { path.style.strokeOpacity = "0"; return; }
    const length = path.getTotalLength();
    path.style.strokeDasharray = `${length} ${length}`;
    path.style.strokeDashoffset = String(length);
    path.style.setProperty("--d-draw", `${delay}s`);
    path.style.setProperty("--dur-draw", `${dur}s`);
    path.setAttribute("data-ld-word-draw", "");
  };
  /* アウトライン描画完了後、塗り用path(ld-g-word-fill)がfill-opacity 0→1で
     フェードインして文字が完成する(strokeの穴あき文字用pathとは別要素)。
     reduced時はアニメを組まず、静的な完成状態(fill表示)にする。 */
  const armWordFill = (path, delay, dur) => {
    if (reduced) { path.style.fillOpacity = "1"; return; }
    path.style.setProperty("--d-fill", `${delay}s`);
    path.style.setProperty("--dur-fill", `${dur}s`);
    path.setAttribute("data-ld-word-fill", "");
  };
  /* マーク記号(ラスター)はベクターが無いためclipPathのwidthを0→実寸へ
     アニメさせてワイプ出現させる(freeeの「文字が現れる」体感の近似)。 */
  const armWipe = (defs, img, iconW, iconH, delay, dur) => {
    if (reduced) return;
    const rect = svgEl("rect", { x: 0, y: 0, width: 0, height: iconH, class: "ld-g-icon-clip-rect" });
    rect.style.setProperty("--iconw", `${iconW}px`);
    rect.style.setProperty("--d", `${delay}s`);
    rect.style.setProperty("--dur", `${dur}s`);
    rect.setAttribute("data-ld-wipe", "");
    const id = `ldclip${clipSeq++}`;
    const clip = svgEl("clipPath", { id, clipPathUnits: "userSpaceOnUse" });
    clip.appendChild(rect);
    defs.appendChild(clip);
    img.setAttribute("clip-path", `url(#${id})`);
  };

  /* tipX,tipY: 矢印の先端。dirX,dirY: 先端が向く方向(単位ベクトル) */
  const arrowHead = (tipX, tipY, dirX, dirY, size) => {
    const baseX = tipX - dirX * size, baseY = tipY - dirY * size;
    const perpX = -dirY * size * 0.5, perpY = dirX * size * 0.5;
    return `${tipX},${tipY} ${baseX + perpX},${baseY + perpY} ${baseX - perpX},${baseY - perpY}`;
  };

  const buildDoubleArrow = (defs, group, x1, y1, x2, y2, delay, dur) => {
    const length = len2(x1, y1, x2, y2);
    const line = svgEl("line", { x1, y1, x2, y2, class: "ld-g-arrow-line" });
    group.appendChild(line);
    armDraw(defs, line, length, delay, dur);

    const dx = (x2 - x1) / length, dy = (y2 - y1) / length;
    const h1 = svgEl("polygon", { points: arrowHead(x1, y1, -dx, -dy, 5), class: "ld-g-arrow-head" });
    const h2 = svgEl("polygon", { points: arrowHead(x2, y2, dx, dy, 5), class: "ld-g-arrow-head" });
    armFade(h1, delay, 0.5);
    armFade(h2, delay, 0.5);
    group.appendChild(h1);
    group.appendChild(h2);
  };

  const addLabel = (parent, x, y, text, delay, dur) => {
    const t = svgEl("text", { x, y, class: "ld-g-label", "text-anchor": "middle" });
    t.textContent = text;
    armFade(t, delay, dur);
    parent.appendChild(t);
    return t;
  };

  function buildGuide(mount, wordmark) {
    const d = mount.dataset;
    const W = parseFloat(d.w), H = parseFloat(d.h), X = parseFloat(d.x);
    const angle = parseFloat(d.angle);
    const baselines = d.baselines.split(",").map(Number);
    const diagMode = d.diagMode;
    const diagOffsets = d.diagOffsets ? d.diagOffsets.split(",").map(Number) : [];
    const markSrc = d.markSrc;
    const markNatW = parseFloat(d.markW), markNatH = parseFloat(d.markH);
    const textStart = parseFloat(d.textStart);

    const outerLeft = -X, outerTop = -X, outerRight = W + X, outerBottom = H + X;
    const outerW = W + 2 * X, outerH = H + 2 * X;

    const gap1 = 32, gap2 = 14, labelSpace = 20;
    const markH = H;
    const markW = markH * (markNatW / markNatH);
    const markX = W / 2 - markW / 2;
    const markY = outerBottom + gap1;
    const xArrowY = markY + markH + gap2;
    const xArrowX1 = markX, xArrowX2 = markX + markW;
    const contentBottom = xArrowY + labelSpace;

    const pad = 10;
    const vbX = outerLeft - pad, vbY = outerTop - pad;
    const vbW = outerW + pad * 2, vbH = (contentBottom - outerTop) + pad;

    const svg = svgEl("svg", { viewBox: `${vbX} ${vbY} ${vbW} ${vbH}` });
    const defs = svgEl("defs", {});
    svg.appendChild(defs);
    /* getBBox()は要素がライブDOMに接続されていないと正しい値を返さない
       (未接続時は全要素が同一値=0を返し、後段のsortが無効化される)ため、
       ここで先にmountへ接続してから残りの要素を追加していく */
    mount.appendChild(svg);

    /* ガイド線"内部"の各フェーズは少し重ねてテンポを出す。
       ただし「ガイド線全体 → ロゴ」の区切りだけは重ねず、完全に完了させてから移る。 */
    const OVERLAP = 0.55;
    const LABEL_FADE = 0.4;

    /* --- ロゴ本体の要素だけ先に"生成"する(再生はまだ) ---
       SVGは後から追加した要素ほど前面に描かれるため、ロゴはガイド線より
       背面に置く必要があり、生成はこの位置でなければならない。
       一方で再生タイミングはガイド線が全部終わったあと(guideEnd)なので、
       arm*(アニメの仕込み)は後段でまとめて呼ぶ。 */
    const iconW = H * (markNatW / markNatH);
    const iconImg = svgEl("image", { x: 0, y: 0, width: iconW, height: H, href: markSrc });
    svg.appendChild(iconImg);

    /* ワードマーク: 入れ子<svg>にソースのviewBoxをそのまま持たせ、中身を丸ごと
       取り込む。グループのtransformや座標系を解釈し直す必要がなく、SVG側の
       寸法(A/B/Cで異なる)が変わっても配置・スケールが自動追従する。 */
    /* O/Aのような「穴あき文字」は1つのd属性に複数のサブパス(M..Z M..Z)を
       持つ。これを1本のstroke-dashoffsetで描画しようとすると、ブラウザが
       サブパスの境目でダッシュパターンを再スタートさせるため、外周と内周
       (穴)の描画長の配分が崩れて千切れた線に見える。サブパスごとに独立した
       <path>へ分割し、同じdelay/durで同時に描かせることでこれを回避する。
       一方、塗り(fill)は分割すると穴が塗り潰されて黒い塊になってしまう
       (fill-ruleによる中抜きは同一path内の複数サブパスでのみ成立するため)。
       そのため文字1つにつき「未分割のdで作る塗り用path(ld-g-word-fill)」
       と「サブパス分割したstroke専用path群(ld-g-word-stroke)」を別々に
       生成し、描画完了後に塗り用がフェードインしつつstroke群がフェード
       アウトする(前者が後者を覆って完成する)。 */
    const splitCompoundPathData = (d) => {
      const parts = d.match(/M[^Mm]*?Z/gi);
      return parts && parts.length > 1 ? parts : null;
    };
    const WORDMARK_INK = "#0D0D0E"; // ロゴタイプは案によらず常に黒(Figma上の色分けは踏襲しない)
    const wordPaths = [];
    if (wordmark) {
      const wordW = W - textStart;
      const wordH = wordW * (wordmark.vbH / wordmark.vbW);
      const wordSvg = svgEl("svg", {
        x: textStart, y: (H - wordH) / 2, width: wordW, height: wordH,
        viewBox: `0 0 ${wordmark.vbW} ${wordmark.vbH}`,
        preserveAspectRatio: "xMinYMid meet", overflow: "visible",
      });
      svg.appendChild(wordSvg);
      Array.prototype.forEach.call(wordmark.root.childNodes, (n) => {
        if (n.nodeType === 1) wordSvg.appendChild(document.importNode(n, true));
      });
      Array.prototype.forEach.call(wordSvg.querySelectorAll("path"), (p) => {
        const f = resolveFill(p.getAttribute("fill"));
        if (f === "none") return; // 塗り無しのパスは文字ではないので対象外
        /* getBBox()はpath自身のローカル座標系(親<g transform="translate(x,y)">の
           平行移動を含まない)を返す。各文字のd座標はどれもほぼ0付近から
           始まるため、ローカルbboxだけでは左→右の並び順の判定に使えず
           (実際には親のtranslate量だけがX方向のズレ)、これで並べ替えると
           文字の描画順がバラバラになる(Oが抜けて見える等)。親<g>の
           translate分を加算した"実座標"で比較する。 */
        const gTransform = p.parentNode.getAttribute("transform") || "";
        const tx = parseFloat((gTransform.match(/translate\(\s*(-?[\d.eE+-]+)/) || [])[1]) || 0;
        const bboxX = tx + p.getBBox().x; // 削除の前に測っておく
        const dAttr = p.getAttribute("d");

        const fillPath = svgEl("path", { d: dAttr, class: "ld-g-word-fill", fill: WORDMARK_INK });
        p.parentNode.insertBefore(fillPath, p);

        const subpaths = splitCompoundPathData(dAttr);
        const strokePaths = (subpaths || [dAttr]).map((sub) => {
          const clone = svgEl("path", { d: sub, class: "ld-g-word-stroke" });
          p.parentNode.insertBefore(clone, p);
          return clone;
        });

        p.remove();
        wordPaths.push({ x: bboxX, fillPath, strokePaths });
      });
      /* 文字の実際のx位置(getBBox)で並べ替えて左→右の描画順にする
         (ソースSVGのpath順=見た目の左右順とは限らないため) */
      wordPaths.sort((a, b) => a.x - b.x);
    }

    /* ===== ガイド線フェーズ(0秒から開始) ===== */
    /* 1) 水平の基準線: 左→右へ描画 */
    const BASE_DUR = 0.85, BASE_STAG = 0.22;
    baselines.forEach((y, i) => {
      const ln = svgEl("line", { x1: outerLeft, y1: y, x2: outerRight, y2: y, class: "ld-g-line" });
      svg.appendChild(ln);
      armDraw(defs, ln, outerW, i * BASE_STAG, BASE_DUR);
    });
    const baseSpan = (baselines.length - 1) * BASE_STAG + BASE_DUR;

    /* 2) 斜めのガイド線+角度ラベル(実測角度) */
    const DIAG_DUR = 0.85, DIAG_STAG = 0.26;
    const diagStart = baseSpan * OVERLAP;
    const diagLines = [];
    if (diagMode === "parallel") {
      const diagExtend = X * 0.4;
      const slope = -Math.tan((angle * Math.PI) / 180);
      diagOffsets.forEach((offset, i) => {
        const y1 = -diagExtend, y2 = H + diagExtend;
        const x1 = offset + slope * (y1 - H / 2), x2 = offset + slope * (y2 - H / 2);
        const ln = svgEl("line", { x1, y1, x2, y2, class: "ld-g-diagonal" });
        svg.appendChild(ln);
        const delay = diagStart + i * DIAG_STAG;
        armDraw(defs, ln, len2(x1, y1, x2, y2), delay, DIAG_DUR);
        diagLines.push({ x1, y1, x2, y2 });
      });
    } else {
      const cx = X / 2, cy = H / 2, L = X * 0.9;
      [angle, angle + 90].forEach((a, i) => {
        const rad = (a * Math.PI) / 180;
        const dx = Math.cos(rad), dy = -Math.sin(rad);
        const x1 = cx - dx * L, y1 = cy - dy * L, x2 = cx + dx * L, y2 = cy + dy * L;
        const ln = svgEl("line", { x1, y1, x2, y2, class: "ld-g-diagonal" });
        svg.appendChild(ln);
        const delay = diagStart + i * DIAG_STAG;
        armDraw(defs, ln, len2(x1, y1, x2, y2), delay, DIAG_DUR);
        diagLines.push({ x1, y1, x2, y2 });
      });
    }
    const diagSpan = (diagLines.length - 1) * DIAG_STAG + DIAG_DUR;

    const primary = diagLines[0];
    const top = primary.y1 < primary.y2 ? { x: primary.x1, y: primary.y1 } : { x: primary.x2, y: primary.y2 };
    /* ラベルは対応する線の描画完了に同期してフェードイン */
    addLabel(svg, top.x, top.y - 6, `${Math.round(angle)}°`, diagStart + DIAG_DUR, LABEL_FADE);

    /* 3)4) 外側/内側の破線ボックス(内側は外側よりわずかに遅れて) */
    const OUTER_DUR = 1.0, INNER_DUR = 0.9, INNER_OFFSET = 0.25;
    const outerStart = diagStart + diagSpan * OVERLAP;
    const innerStart = outerStart + INNER_OFFSET;
    const outerRect = svgEl("rect", { x: outerLeft, y: outerTop, width: outerW, height: outerH, class: "ld-g-box ld-g-outer" });
    svg.appendChild(outerRect);
    armDraw(defs, outerRect, 2 * (outerW + outerH), outerStart, OUTER_DUR);

    /* 内側ボックス(ロゴ実寸)は4辺を個別に描く。上下の水平基準線と
       同じy座標(0またはH)の辺は、基準線と全く同じ位置に重なって
       二重線に見えるため、その辺だけは描かない(基準線がその役目を兼ねる)。
       これにより外側との1Xマージンは上下左右とも均等(既存の座標計算どおり)
       に保たれたまま、上下だけ線が二重に濃く見える問題を解消する。 */
    const hasBaselineAt = (y) => baselines.some((b) => Math.abs(b - y) < 0.01);
    const innerEdges = [];
    if (!hasBaselineAt(0)) innerEdges.push({ x1: 0, y1: 0, x2: W, y2: 0, len: W });
    if (!hasBaselineAt(H)) innerEdges.push({ x1: 0, y1: H, x2: W, y2: H, len: W });
    innerEdges.push({ x1: 0, y1: 0, x2: 0, y2: H, len: H });
    innerEdges.push({ x1: W, y1: 0, x2: W, y2: H, len: H });
    innerEdges.forEach((e) => {
      const ln = svgEl("line", { x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, class: "ld-g-box ld-g-inner" });
      svg.appendChild(ln);
      armDraw(defs, ln, e.len, innerStart, INNER_DUR);
    });
    const boxSpan = Math.max(OUTER_DUR, INNER_OFFSET + INNER_DUR);

    /* 5) 四辺の1X矢印(上→右→下→左) */
    const ARROW_STAG = 0.22, ARROW_DUR = 0.7;
    const arrowStart = outerStart + boxSpan * OVERLAP;
    const arrowGroup = svgEl("g", {});
    svg.appendChild(arrowGroup);

    const arrowDelays = [0, ARROW_STAG, ARROW_STAG * 2, ARROW_STAG * 3].map((o) => arrowStart + o);
    buildDoubleArrow(defs, arrowGroup, W / 2, outerTop, W / 2, 0, arrowDelays[0], ARROW_DUR);
    addLabel(arrowGroup, W / 2 + 16, outerTop + X / 2, "1X", arrowDelays[0] + ARROW_DUR, LABEL_FADE);
    buildDoubleArrow(defs, arrowGroup, W, H / 2, outerRight, H / 2, arrowDelays[1], ARROW_DUR);
    addLabel(arrowGroup, W + X / 2, H / 2 - 10, "1X", arrowDelays[1] + ARROW_DUR, LABEL_FADE);
    buildDoubleArrow(defs, arrowGroup, W / 2, H, W / 2, outerBottom, arrowDelays[2], ARROW_DUR);
    addLabel(arrowGroup, W / 2 + 16, H + X / 2, "1X", arrowDelays[2] + ARROW_DUR, LABEL_FADE);
    buildDoubleArrow(defs, arrowGroup, 0, H / 2, outerLeft, H / 2, arrowDelays[3], ARROW_DUR);
    addLabel(arrowGroup, outerLeft + X / 2, H / 2 - 10, "1X", arrowDelays[3] + ARROW_DUR, LABEL_FADE);

    /* ===== ここまでがガイド線。"最後の1本が終わる時刻"を実際に集計する ===== */
    const guideEnd = Math.max(
      baseSpan,                                             // 基準線
      diagStart + diagSpan,                                 // 斜線
      diagStart + DIAG_DUR + LABEL_FADE,                    // 角度ラベル
      outerStart + boxSpan,                                 // 外枠/内枠
      arrowStart + ARROW_STAG * 3 + ARROW_DUR + LABEL_FADE  // 1X矢印+ラベル
    );

    /* ===== ロゴフェーズ: ガイド線とは重ねず、完全に終わってから開始 ===== */
    const LOGO_GAP = 0.2; // 区切りが伝わる程度の"間"
    const WORD_STAG = 0.18, WORD_DRAW_DUR = 0.5, WORD_FILL_DUR = 0.4;
    const wordStart = guideEnd + LOGO_GAP;
    /* 塗りはアウトライン完成の少し手前(85%地点)から重ねてクロスフェードする。
       完全に直列につなぐと「線が止まる→塗りが始まる」の段付きが見えるため。 */
    const FILL_LEAD = WORD_DRAW_DUR * 0.85;
    wordPaths.forEach((letter, i) => {
      const drawDelay = wordStart + i * WORD_STAG;
      const fillDelay = drawDelay + FILL_LEAD;
      letter.strokePaths.forEach((path) => {
        armWordDraw(path, drawDelay, WORD_DRAW_DUR);
        // ld-g-word-strokeは既存の[data-ld-word-draw]併記ルールが
        // --d-fill/--dur-fillも読むため、属性(data-ld-word-fill)は付けず
        // カスタムプロパティだけ設定してフェードアウトさせる。
        path.style.setProperty("--d-fill", `${fillDelay}s`);
        path.style.setProperty("--dur-fill", `${WORD_FILL_DUR}s`);
      });
      armWordFill(letter.fillPath, fillDelay, WORD_FILL_DUR);
    });
    const wordEnd = wordPaths.length
      ? wordStart + (wordPaths.length - 1) * WORD_STAG + FILL_LEAD + WORD_FILL_DUR
      : wordStart;

    /* ワードマークが出揃う直前にマーク記号がワイプで入り、ロックアップが完成 */
    const ICON_WIPE_DUR = 0.6;
    const iconStart = wordEnd - 0.2;
    armWipe(defs, iconImg, iconW, H, iconStart, ICON_WIPE_DUR);

    /* 下段:単体マークがフェード+せり上がり */
    const MARK_DUR = 0.55;
    const markStart = iconStart + ICON_WIPE_DUR * 0.7;
    const markImg = svgEl("image", { x: markX, y: markY, width: markW, height: markH, href: markSrc });
    svg.appendChild(markImg);
    armRise(markImg, markStart, MARK_DUR);

    /* 単体マーク下のX矢印(幅の実寸) */
    const XARROW_DUR = 0.8;
    const xArrowStart = markStart + MARK_DUR * 0.7;
    buildDoubleArrow(defs, arrowGroup, xArrowX1, xArrowY, xArrowX2, xArrowY, xArrowStart, XARROW_DUR);
    addLabel(svg, (xArrowX1 + xArrowX2) / 2, xArrowY + 16, "X", xArrowStart + XARROW_DUR, LABEL_FADE);
  }

  async function initGuide(mount) {
    let wordmark = null;
    try {
      wordmark = await loadWordmark(mount.dataset.wordSrc);
    } catch (err) {
      /* fetch/parse失敗時(file://での直接オープン等)はワードマークだけ省き、
         ガイド線・マークは通常どおり描く(ページ全体を壊さない) */
      console.warn("[logo-detail-guide] wordmark skipped:", err.message);
    }
    buildGuide(mount, wordmark);
    if (reduced) return;

    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          mount.classList.add("is-play");
          io.unobserve(mount);
        }
      });
    }, { threshold: 0.3 });
    io.observe(mount);
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".ld-guide-mount").forEach(initGuide);
  });
})();
