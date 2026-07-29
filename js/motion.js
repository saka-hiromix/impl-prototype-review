/* ============================================================
   CUOLEGA — motion engine
   Scroll reveals / stagger / parallax / header behavior /
   marquee / count-up. All transform+opacity, 60fps-safe.

   Structure: every feature block runs inside safe() so a single
   failure can never stop the rest of the initialization, and a
   global 3s fallback force-reveals anything still hidden.
   ============================================================ */
(() => {
  "use strict";

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* one broken feature must never blank the page */
  const safe = (name, fn) => {
    try {
      fn();
    } catch (err) {
      console.error("[motion] section failed: " + name, err);
    }
  };

  /* shared across sections */
  let veil = null;
  let splash = null;
  let heroHold = null;

  /* ----------------------------------------------------------
     0v. Reduced motion: never autoplay videos (poster stays)
  ---------------------------------------------------------- */
  safe("video-reduced", () => {
    if (!reduced) return;
    document.querySelectorAll("video[autoplay]").forEach((v) => {
      v.removeAttribute("autoplay");
      v.pause();
    });
  });

  /* ----------------------------------------------------------
     0a. Char-split reveal — [data-chars] inside .line-reveal
         Splits each line's text into per-char spans that cascade.
  ---------------------------------------------------------- */
  safe("char-split", () => {
    document.querySelectorAll("[data-chars]").forEach((el) => {
      el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
      el.classList.add("char-reveal");
      let charIndex = 0;
      el.querySelectorAll(".line > span").forEach((lineSpan) => {
        const walk = (node) => {
          [...node.childNodes].forEach((child) => {
            if (child.nodeType === Node.TEXT_NODE) {
              const frag = document.createDocumentFragment();
              for (const ch of child.textContent) {
                const s = document.createElement("span");
                s.className = "char";
                s.textContent = ch;
                s.style.setProperty("--d", (charIndex++ * 0.026).toFixed(3) + "s");
                frag.appendChild(s);
              }
              child.replaceWith(frag);
            } else if (child.nodeType === Node.ELEMENT_NODE) {
              walk(child);
            }
          });
        };
        walk(lineSpan);
        charIndex += 3; /* small extra pause between lines */
      });
    });
  });

  /* ----------------------------------------------------------
     0a-2. A-hero holonチャー(2026-07-23): 見出し2行を transform
        専用の .ch に分割(--i=行内index)。親のclip:textは
        inline-block子を含められないため、各.chに行幅(--lw)基準の
        260%グラデを敷き、--off(文字の行内オフセット・transform非
        依存のoffsetLeft差)で帯を連続させる。フォント読込後に再計測 */
  safe("holon-hero-chars", () => {
    const spans = document.querySelectorAll(
      ".at-hero-copy .line > span, .c-hero-copy .line > span"
    );
    if (!spans.length) return;
    spans.forEach((span) => {
      let i = 0;
      const walk = (node) => {
        [...node.childNodes].forEach((child) => {
          if (child.nodeType === Node.TEXT_NODE) {
            const frag = document.createDocumentFragment();
            for (const ch of child.textContent) {
              const s = document.createElement("span");
              s.className = "ch";
              s.textContent = ch;
              s.style.setProperty("--i", i++);
              frag.appendChild(s);
            }
            child.replaceWith(frag);
          } else if (child.nodeType === Node.ELEMENT_NODE) {
            walk(child);
          }
        });
      };
      walk(span);
    });
    const measure = () => {
      spans.forEach((span) => {
        /* .measuring で transform を一時無効化して素のレイアウトを計測 */
        span.classList.add("measuring");
        const b = span.getBoundingClientRect();
        span.style.setProperty("--lw", b.width.toFixed(1) + "px");
        span.querySelectorAll(".ch").forEach((c) => {
          c.style.setProperty(
            "--off",
            (c.getBoundingClientRect().left - b.left).toFixed(1) + "px"
          );
        });
        span.classList.remove("measuring");
      });
    };
    measure();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  });

  /* ----------------------------------------------------------
     0b. Page transition veil — injected, theme-aware
  ---------------------------------------------------------- */
  safe("veil", () => {
    veil = document.createElement("div");
    veil.className = "page-veil";
    veil.setAttribute("aria-hidden", "true");
    document.body.appendChild(veil);

    splash = document.querySelector(".brand-splash");

    if (reduced) {
      veil.classList.add("is-open");
    } else {
      if (splash) {
        /* a-top first load: the brand splash is the entry cover */
        veil.classList.add("is-open");
      } else {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => veil.classList.add("is-open"))
        );
        /* rAF is frozen in background/hidden tabs — never let the
           veil stay covering; timers still fire there */
        setTimeout(() => veil.classList.add("is-open"), 900);
      }
      document.addEventListener("click", (e) => {
        const a = e.target.closest("a[href]");
        if (!a) return;
        const href = a.getAttribute("href");
        if (!href || !/\.html(?:$|#)/.test(href) || a.target === "_blank") return;
        e.preventDefault();
        veil.classList.remove("is-open");
        setTimeout(() => (location.href = href), 450);
      });
      window.addEventListener("pageshow", (e) => {
        if (e.persisted) veil.classList.add("is-open"); /* bfcache back-nav */
      });
    }
  });

  /* ----------------------------------------------------------
     0c. Brand splash (a-top) — logo in → shine → crossfade out,
         then chain: header drop → hero reveals.
  ---------------------------------------------------------- */
  safe("splash", () => {
    if (splash && !reduced) {
      document.body.classList.add("splash-hold");
      /* gate the hero of whichever page hosts the splash (A or B) */
      heroHold = [
        ...document.querySelectorAll(
          ".at-hero [data-scroll-exit] [data-reveal], .at-hero [data-scroll-exit] .line-reveal, .at-collage > .mask-img," +
            ".bt-hero [data-scroll-exit] [data-reveal], .bt-hero [data-scroll-exit] .line-reveal, .bt-hero .slash-hero"
        ),
      ];

      const cssMs = (name, fallback) => {
        const v = getComputedStyle(splash).getPropertyValue(name).trim();
        const n = parseFloat(v);
        if (isNaN(n)) return fallback;
        return v.endsWith("ms") ? n : n * 1000;
      };
      const T_OUT = cssMs("--splash-out", 400);
      const isB = splash.classList.contains("brand-splash--b");

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        /* crossfade hand-off: header drops in while the mark fades */
        document.body.classList.remove("splash-hold");
        /* スライドショー等「スプラッシュ完了起点」のタイマーへ合図 */
        document.dispatchEvent(new CustomEvent("splash:done"));
        setTimeout(() => {
          heroHold.forEach((el) => {
            const delay = parseFloat(el.dataset.delay || "0");
            if (delay) el.style.setProperty("--reveal-delay", delay + "s");
            el.classList.add("is-inview");
          });
        }, 250);
        setTimeout(() => splash.remove(), T_OUT + 500);
      };

      requestAnimationFrame(() =>
        requestAnimationFrame(() => splash.classList.add("is-in"))
      );
      /* rAF fallback (hidden/background tabs) */
      setTimeout(() => splash.classList.add("is-in"), 120);

      if (isB) {
        /* B: the mark clip-reveals L→R (no slash bar, removed
           2026-07-22) → after it lands, the "C" quietly crossfades
           ink → blue, once → still pause → the overlay fades out
           directly (exit slash wipe removed 2026-07-20). */
        const T_REV = cssMs("--bsplash-reveal", 900);
        /* 2026-07-23 改: Cのフェード出現(is-in+0.45s)が落ち着いた頃、
           is-pop(ふわっと130%膨らみ)と is-lit(青じんわり)を同フレームで
           発火。全体尺(is-done)は現状のまま延ばさない */
        setTimeout(() => {
          splash.classList.add("is-pop");
          splash.classList.add("is-lit");
        }, 500);
        setTimeout(() => {
          splash.classList.add("is-done");
          finish();
        }, T_REV + 120 + 600 + 350); /* color settle (0.6s) + 間 */
      } else {
        /* A(2026-07-23 改2・holon実測): is-in(120ms)と同一フレームで
           ①1文字スライドイン(42ms×7+0.9s・跳ねないベジェ)と
           ②SVGグラデのSMILスイープ(0.9s・同ベジェspline)が一体で走る
           → 全着地(≈1.15s)+0.35s間 → 既存クロスフェード退場 */
        const T_H2 = cssMs("--sp-hold-2", 350);
        setTimeout(() => {
          try {
            const anim = document.getElementById("spGradAnim");
            if (anim && anim.beginElement) anim.beginElement();
          } catch (e) { /* SMIL非対応時は黒のまま(静的) */ }
        }, 120);
        /* スイープ1.8s(入場1.15sより長い)が終わってから退場 */
        const animEnd = 120 + 1800;
        setTimeout(() => {
          splash.classList.add("is-done");
          finish();
        }, animEnd + T_H2);
      }
      window.addEventListener("pageshow", (e) => {
        if (e.persisted) {
          finish();
          splash.remove();
        }
      });
    } else if (splash) {
      splash.remove();
    }
  });

  /* ----------------------------------------------------------
     0d. Hero scroll-exit — [data-scroll-exit]
  ---------------------------------------------------------- */
  safe("scroll-exit", () => {
    const exitEls = [...document.querySelectorAll("[data-scroll-exit]")];
    if (!exitEls.length || reduced) return;
    let exitRaf = null;
    const applyExit = () => {
      const range = window.innerHeight * 0.8;
      const p = Math.min(Math.max(window.scrollY / range, 0), 1);
      for (const el of exitEls) {
        el.style.opacity = (1 - p).toFixed(3);
        el.style.transform = `translateY(${(-60 * p).toFixed(1)}px)`;
      }
      exitRaf = null;
    };
    window.addEventListener(
      "scroll",
      () => {
        if (!exitRaf) exitRaf = requestAnimationFrame(applyExit);
      },
      { passive: true }
    );
  });

  /* ----------------------------------------------------------
     1. Scroll reveal
     Elements: [data-reveal], [data-stagger], .mask-img,
     .line-reveal, .slash, .slash-hero (data-delay="0.15" opt.)
  ---------------------------------------------------------- */
  safe("reveal", () => {
    const revealTargets = document.querySelectorAll(
      "[data-reveal], [data-stagger], .mask-img, .line-reveal, .slash, .slash-hero"
    );

    if (reduced) {
      revealTargets.forEach((el) => el.classList.add("is-inview"));
      return;
    }

    /* NOTE: Chrome applies the target's own clip-path to the
       IntersectionObserver geometry, so a fully self-clipped
       .mask-img (inset 100%) never reaches the 0.18 threshold and
       deadlocks hidden. The IO stays for cheap wake-ups, but the
       actual reveal decision runs through a clip-path-immune
       rect sweep below. */
    const pending = new Set();

    const reveal = (el) => {
      if (!pending.has(el)) return;
      pending.delete(el);
      const delay = parseFloat(el.dataset.delay || "0");
      if (delay) el.style.setProperty("--reveal-delay", delay + "s");

      if (el.hasAttribute("data-stagger")) {
        const step = parseFloat(el.dataset.stagger || "0.09");
        [...el.children].forEach((child, i) => {
          child.style.transitionDelay = delay + i * step + "s";
        });
      }
      el.classList.add("is-inview");
      if (io) io.unobserve(el);
    };

    const sweep = () => {
      if (!pending.size) return;
      const vh = window.innerHeight;
      for (const el of [...pending]) {
        const r = el.getBoundingClientRect();
        /* same feel as threshold .18 + bottom rootMargin -6% */
        if (r.width > 0 && r.top < vh * 0.94 && r.bottom > 0) reveal(el);
      }
    };

    /* IO is an optimization only — the sweep + timers below never
       depend on it, so an IO failure cannot hide content */
    let io = null;
    try {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) reveal(entry.target);
          }
          sweep(); /* any IO wake-up also re-checks clipped targets */
        },
        { threshold: [0, 0.18], rootMargin: "0px 0px -6% 0px" }
      );
    } catch (e) {
      console.error("[motion] IntersectionObserver unavailable:", e);
    }

    const gated = heroHold ? new Set(heroHold) : null;
    revealTargets.forEach((el) => {
      if (gated && gated.has(el)) return; /* revealed by the splash chain */
      pending.add(el);
      if (io) io.observe(el);
    });

    let sweepRaf = null;
    const reqSweep = () => {
      if (!sweepRaf)
        sweepRaf = requestAnimationFrame(() => {
          sweepRaf = null;
          sweep();
        });
    };
    window.addEventListener("scroll", reqSweep, { passive: true });
    window.addEventListener("resize", reqSweep, { passive: true });
    sweep();

    /* GLOBAL FAIL-SAFE: 3s after load, everything still pending is
       force-revealed regardless of scroll position — content can
       never stay invisible even if every trigger dies. A slow
       interval also keeps sweeping until the set is empty. */
    setTimeout(() => {
      for (const el of [...pending]) reveal(el);
    }, 3000);
    const sweepTimer = setInterval(() => {
      sweep();
      if (!pending.size) clearInterval(sweepTimer);
    }, 1200);
  });

  /* ----------------------------------------------------------
     2. Header: elevate after scroll, hide on down / show on up
  ---------------------------------------------------------- */
  safe("header", () => {
    const header = document.querySelector(".site-header");
    if (!header) return;
    /* 2026-07-21 仕様差し替え: A案・B案とも共通で
       「下スクロールで隠す / 上スクロールで即戻す」。
       (旧「A案は常時追従」は撤回)
       ・scrollY < 80 では常に表示
       ・下方向は累積 120px を超えてから隠す(微小揺れで切替えない)
       ・上方向は少量(6px超)で即復帰
       reduced-motion でも隠す/戻すは機能(CSS側で遷移なし即時) */
    let lastY = window.scrollY;
    let downRun = 0; /* 下方向の累積距離 */
    let ticking = false;

    /* 項目13: a-about(--darkヘッダー)のみ — 暗ヒーローを抜けて
       白帯に達したら .is-light-zone(純白背景+インク文字)に切替 */
    const darkHero =
      header.classList.contains("site-header--dark")
        ? document.querySelector(".aa-hero")
        : null;

    const onScroll = () => {
      const y = window.scrollY;
      header.classList.toggle("is-scrolled", y > 24);
      if (darkHero)
        header.classList.toggle(
          "is-light-zone",
          y > darkHero.offsetTop + darkHero.offsetHeight - 80
        );
      const dy = y - lastY;
      if (y < 80) {
        downRun = 0;
        header.classList.remove("is-hidden");
      } else if (dy > 0) {
        downRun += dy;
        if (downRun > 120) header.classList.add("is-hidden");
      } else if (dy < -6) {
        downRun = 0;
        header.classList.remove("is-hidden");
      }
      lastY = y;
      ticking = false;
    };

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(onScroll);
        }
      },
      { passive: true }
    );
    /* 項目13改(2026-07-22): 初期状態でもゾーンを即評価
       (スクロール位置復元ロードで誤った明/暗状態にならないように) */
    onScroll();
  });

  /* ----------------------------------------------------------
     3. Parallax  [data-parallax] (viewport) / [data-px] (local)
  ---------------------------------------------------------- */
  safe("parallax", () => {
    const pxEls = [...document.querySelectorAll("[data-parallax]")];
    const pxLocalEls = [...document.querySelectorAll("[data-px]")];
    if (!(pxEls.length || pxLocalEls.length) || reduced) return;
    let raf = null;
    const update = () => {
      const vh = window.innerHeight;
      for (const el of pxEls) {
        const speed = parseFloat(el.dataset.parallax || "0.08");
        const r = el.getBoundingClientRect();
        if (r.bottom < -80 || r.top > vh + 80) continue;
        const progress = (r.top + r.height / 2 - vh / 2) / vh; // -0.5..0.5-ish
        el.style.setProperty("--py", (-progress * speed * vh).toFixed(1) + "px");
      }
      for (const el of pxLocalEls) {
        const coef = parseFloat(el.dataset.px || "0.06");
        const frame = el.parentElement; /* .cell / .photo — stable box */
        const r = frame.getBoundingClientRect();
        if (r.bottom < -80 || r.top > vh + 80) continue;
        const progress = (r.top + r.height / 2 - vh / 2) / vh;
        el.style.setProperty("--py", (-progress * coef * r.height).toFixed(2) + "px");
      }
      raf = null;
    };
    const req = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", req, { passive: true });
    window.addEventListener("resize", req, { passive: true });
    update();
  });

  /* ----------------------------------------------------------
     4. Count-up  [data-count="6000"] (uses locale commas)
  ---------------------------------------------------------- */
  safe("count-up", () => {
    const counters = document.querySelectorAll("[data-count]");
    if (!counters.length) return;
    const ease = (t) => 1 - Math.pow(1 - t, 4);
    const run = (el) => {
      const end = parseFloat(el.dataset.count);
      const sfx = el.dataset.suffix || "";
      if (reduced) {
        el.textContent = end.toLocaleString("ja-JP") + sfx;
        return;
      }
      const dur = 1600;
      const delay = parseFloat(el.dataset.countDelay || "0") * 1000;
      const t0 = performance.now() + delay;
      const tick = (now) => {
        const p = Math.min(Math.max(now - t0, 0) / dur, 1);
        el.textContent = Math.round(end * ease(p)).toLocaleString("ja-JP") + sfx;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const done = new Set();
    const fire = (el) => {
      if (done.has(el)) return;
      done.add(el);
      if (io) io.unobserve(el);
      run(el);
    };
    let io = null;
    try {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) fire(entry.target);
          }
        },
        { threshold: 0.6 }
      );
      counters.forEach((el) => io.observe(el));
    } catch (e) {
      /* fall through to the timer below */
    }
    /* fail-safe: numbers must never stay at 0 forever */
    setTimeout(() => counters.forEach(fire), 3000);
  });

  /* ----------------------------------------------------------
     5. Marquee track: duplicates content for seamless loop.
  ---------------------------------------------------------- */
  safe("marquee", () => {
    document.querySelectorAll(".marquee-track").forEach((track) => {
      track.innerHTML += track.innerHTML;
      if (reduced) return;

      track.style.animation = "none";
      let offset = 0;
      let boost = 0;
      let lastY = window.scrollY;
      let hovered = false;
      const BASE = 0.55; /* px per frame @60fps */

      track.parentElement.addEventListener("pointerenter", () => (hovered = true));
      track.parentElement.addEventListener("pointerleave", () => (hovered = false));
      window.addEventListener(
        "scroll",
        () => {
          boost = Math.min(Math.abs(window.scrollY - lastY) / 40, 1.5);
          lastY = window.scrollY;
        },
        { passive: true }
      );

      const step = () => {
        const half = track.scrollWidth / 2;
        if (half > 0) {
          const speed = hovered ? BASE * 0.15 : BASE * (1 + boost);
          boost *= 0.94; /* inertia decay */
          offset = (offset + speed) % half;
          track.style.transform = `translateX(${-offset}px)`;
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  });

  /* ----------------------------------------------------------
     6. Horizontal panel carousel (B案 Business) — drag / wheel,
        syncs .progress-bar scaleX.
  ---------------------------------------------------------- */
  safe("carousel", () => {
    document.querySelectorAll("[data-carousel]").forEach((wrap) => {
      const scroller = wrap.querySelector(".carousel-scroller");
      const bar = wrap.querySelector(".progress-bar");
      if (!scroller) return;

      const syncBar = () => {
        if (!bar) return;
        const max = scroller.scrollWidth - scroller.clientWidth;
        const p = max > 0 ? scroller.scrollLeft / max : 0;
        bar.style.transform = `scaleX(${0.3 + p * 0.7})`;
      };
      scroller.addEventListener("scroll", syncBar, { passive: true });

      /* intro: the bar grows 0 → current the first time the section
         is on screen (css transition does the easing) */
      if (bar) bar.style.transform = "scaleX(0)";
      let barShown = false;
      const barIntro = () => {
        if (barShown) return;
        const r = wrap.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) {
          barShown = true;
          syncBar();
        }
      };
      window.addEventListener("scroll", barIntro, { passive: true });
      barIntro();
      setTimeout(() => {
        barShown = true;
        syncBar();
      }, 3000); /* fail-safe */

      /* drag to scroll */
      let down = false;
      let startX = 0;
      let startLeft = 0;
      scroller.addEventListener("pointerdown", (e) => {
        down = true;
        startX = e.clientX;
        startLeft = scroller.scrollLeft;
        scroller.classList.add("is-dragging");
      });
      window.addEventListener("pointermove", (e) => {
        if (!down) return;
        scroller.scrollLeft = startLeft - (e.clientX - startX);
      });
      window.addEventListener("pointerup", () => {
        down = false;
        scroller.classList.remove("is-dragging");
      });
    });
  });

  /* ----------------------------------------------------------
     7. Hero collage slideshow (a-top) — 襖式 switch, cycling sets.
        The outgoing layer slides right (CSS .is-exit, expo, per-
        frame delay L→R); the incoming layer waits beneath with
        its L→R pan already running.
  ---------------------------------------------------------- */
  safe("slideshow", () => {
    const collage = document.querySelector(".at-collage");
    if (!collage || reduced) return;
    const slidePhs = [...collage.querySelectorAll(".ph")].filter((ph) =>
      ph.querySelector(".kb-s2")
    );
    if (!slidePhs.length) return;
    const rootCs = getComputedStyle(document.documentElement);
    const SLIDE_INTERVAL =
      (parseFloat(rootCs.getPropertyValue("--slide-interval")) || 7) * 1000;
    const SETS = slidePhs[0].querySelectorAll(".kb").length;
    /* door 1.05s + last frame delay 0.3s + settle margin */
    const DOOR_MS = 1700;
    const restartPan = (layer) => {
      /* re-sync the pan so its midpoint (= Figma crop) lands at the
         middle of this display slot — panorama layers restart at the
         same instant in all three windows, keeping them continuous */
      layer.querySelectorAll(".pan").forEach((el) => {
        el.style.animation = "none";
        void el.offsetWidth;
        el.style.animation = "";
      });
    };
    collage.classList.add("is-js");
    slidePhs.forEach((ph) => {
      const first = ph.querySelector(".kb-s1");
      first.classList.add("is-live", "is-top");
      restartPan(first);
    });
    let cur = 1;
    /* 2026-07-23: 自動スライドのタイマー起点はスプラッシュ完了後
       (スプラッシュ中に裏で切り替わらない)。スプラッシュ無し
       ページ(splash-holdなし)は従来どおり即開始 */
    let started = false;
    const startTimer = () => {
      if (started) return;
      started = true;
      setInterval(() => {
        const next = (cur % SETS) + 1;
        const out = cur;
        slidePhs.forEach((ph) => {
          const kin = ph.querySelector(".kb-s" + next);
          const kout = ph.querySelector(".kb-s" + out);
          if (!kin || !kout) return;
          restartPan(kin); /* enters already moving */
          kin.classList.add("is-live"); /* uncovered beneath (z 0 < 2) */
          kout.classList.add("is-exit"); /* 襖 slides right, staggered */
        });
        setTimeout(() => {
          slidePhs.forEach((ph) => {
            const kin = ph.querySelector(".kb-s" + next);
            const kout = ph.querySelector(".kb-s" + out);
            if (!kin || !kout) return;
            /* dropping .is-exit removes its transition → instant,
               invisible reset of the hidden layer */
            kout.classList.remove("is-live", "is-top", "is-exit");
            kin.classList.add("is-top");
          });
        }, DOOR_MS);
        cur = next;
      }, SLIDE_INTERVAL);
    };
    if (document.body.classList.contains("splash-hold")) {
      document.addEventListener("splash:done", startTimer, { once: true });
      setTimeout(startTimer, 8000); /* 保険: 合図が来なくても開始 */
    } else {
      startTimer();
    }
  });

  /* ----------------------------------------------------------
     7b. B hero slideshow (b-top) — the 4 storyboard photos swap
         inside the fixed diagonal pieces: the incoming layer
         wipes in along the slice diagonal (CSS --wipe-from/to),
         staggered across the 5 pieces, with its 寄り zoom
         already running (restarted at switch = 5 slices sync).
  ---------------------------------------------------------- */
  safe("b-hero-slideshow", () => {
    const sh = document.querySelector(".bt-hero .slash-hero");
    if (!sh || !sh.querySelector(".ly")) return;
    if (reduced) return; /* photo 1 static via :not(.is-js) CSS */
    const slices = [...sh.querySelectorAll(".slice")];
    const SETS = slices[0].querySelectorAll(".ly").length;
    const rootCs = getComputedStyle(document.documentElement);
    const INTERVAL =
      (parseFloat(rootCs.getPropertyValue("--bhero-interval")) || 7) * 1000;
    /* wipe 1s + last piece delay 0.4s + settle margin */
    const WIPE_MS = 1700;
    const restartZoom = (ly) => {
      ly.querySelectorAll("img").forEach((el) => {
        el.style.animation = "none";
        void el.offsetWidth;
        el.style.animation = "";
      });
    };
    sh.classList.add("is-js");
    slices.forEach((s) => s.querySelector(".ly-1").classList.add("is-cur"));
    let cur = 1;
    setInterval(() => {
      const next = (cur % SETS) + 1;
      const out = cur;
      slices.forEach((s) => {
        const lin = s.querySelector(".ly-" + next);
        if (!lin) return;
        restartZoom(lin); /* enters already zooming, 5 slices in sync */
        lin.classList.add("is-next"); /* staged: clipped to nothing */
      });
      /* next frame: transition to the covering polygon.
         setTimeout fallback: rAF freezes in hidden tabs */
      const arm = () =>
        slices.forEach((s) => {
          const lin = s.querySelector(".ly-" + next);
          if (lin) lin.classList.add("is-wipe");
        });
      requestAnimationFrame(() => requestAnimationFrame(arm));
      setTimeout(arm, 90);
      setTimeout(() => {
        slices.forEach((s) => {
          const lin = s.querySelector(".ly-" + next);
          const lout = s.querySelector(".ly-" + out);
          if (!lin || !lout) return;
          lout.classList.remove("is-cur");
          /* dropping is-next/is-wipe removes the transition —
             the fully-covering layer promotes to current instantly */
          lin.classList.remove("is-next", "is-wipe");
          lin.classList.add("is-cur");
        });
      }, WIPE_MS);
      cur = next;
    }, INTERVAL);
  });

  /* ----------------------------------------------------------
     8. Office gallery (a-top): unified entrance + coralcap-style
        auto loop — each column is a mask, its track loops
        vertically (content duplicated once, 1200px cycle),
        adjacent columns run in opposite directions. The entrance
        offset converges INTO the loop direction, then the speed
        ramps up (指針5: smooth start), so landing → loop is
        seamless. Hovering a column eases it down to 15% speed.
  ---------------------------------------------------------- */
  safe("office-gallery", () => {
    const gallery = document.querySelector(".at-gallery");
    if (!gallery) return;
    if (reduced) {
      gallery.classList.add("is-on");
      return;
    }
    const cols = [...gallery.querySelectorAll(".g-col")];
    if (!cols.length) {
      gallery.classList.add("is-on");
      return;
    }
    const CYCLE = 1200; /* px per loop (5 rows × 240 pitch) */
    const ENTER_OFFSET = 120;
    const state = cols.map((col, i) => {
      const dir = i % 2 === 0 ? 1 : -1; /* 1↑ 2↓ 3↑ 4↓ (隣接逆方向) */
      /* per-column tempo (--loop-dur on .g-cN — a few % apart) */
      const dur =
        parseFloat(getComputedStyle(col).getPropertyValue("--loop-dur")) || 48;
      const s = {
        track: col.querySelector(".g-track"),
        dir,
        speed: CYCLE / dur,
        phase: 0,
        base: -dir * ENTER_OFFSET, /* enter moving with the flow */
        factor: 0,
        hover: false,
      };
      col.addEventListener("mouseenter", () => (s.hover = true));
      col.addEventListener("mouseleave", () => (s.hover = false));
      return s;
    });

    let entered = false;
    const enter = () => {
      if (entered) return;
      entered = true;
      gallery.classList.add("is-on");
    };
    try {
      const gio = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            enter();
            gio.disconnect();
          }
        },
        { threshold: 0.1 }
      );
      gio.observe(gallery);
    } catch (e) {
      /* rect sweep below covers it */
    }
    const gSweep = () => {
      if (entered) return;
      const r = gallery.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.92 && r.bottom > 0) enter();
    };
    window.addEventListener("scroll", gSweep, { passive: true });
    gSweep();
    /* global fail-safe contract: forced on 3s after load */
    setTimeout(enter, 3000);

    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const r = gallery.getBoundingClientRect();
      const visible = r.bottom > -240 && r.top < window.innerHeight + 240;
      state.forEach((s) => {
        const target = entered ? (s.hover ? 0.15 : 1) : 0;
        s.factor += (target - s.factor) * 0.045; /* ramp / hover ease */
        if (entered) s.base += (0 - s.base) * 0.055; /* landing converge */
        s.phase += s.speed * s.factor * dt;
        if (visible && s.track) {
          const v = s.base + s.dir * s.phase;
          const y = ((v % CYCLE) + CYCLE) % CYCLE; /* 0..CYCLE */
          s.track.style.transform = `translateY(${(-y).toFixed(2)}px)`;
        }
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  /* ----------------------------------------------------------
     9b. Slash parallax (B案) — slashes and hero slices drift
         along their own diagonal axis with the scroll, with
         lerp inertia (吸い付く静止). Replaces the retired
         time-based slashDrift. data-drift = axis travel (px).
  ---------------------------------------------------------- */
  safe("slash-parallax", () => {
    if (reduced) return;
    const items = [];

    /* stroke axis of the slash vectors: (-206, 305) normalized */
    document.querySelectorAll(".slash[data-drift]").forEach((el) => {
      items.push({
        el,
        coef: parseFloat(el.dataset.drift) || 0,
        ux: -0.56,
        uy: 0.83,
        anchor: el.parentElement,
        cur: null,
        gate: null,
        gateAt: null,
      });
    });

    /* hero slices: slight speed differences along the slice diagonal.
       parallax takes ownership of transform only after the entrance
       transition has fully landed (landed value 0 = parallax origin,
       so the hand-over never jumps)
       ※C案は 12節 c-slant-motion が slice を所有(縦ドリフト+scaleY)
         するため、二重書き込みを避けてここでは登録しない(A/Bは従来通り) */
    const cSlices = document.body.classList.contains("c-page");
    (cSlices ? [] : document.querySelectorAll(".slash-hero .slice")).forEach((el, i) => {
      items.push({
        el,
        coef: [12, 18, 24][i % 3],
        ux: -0.62,
        uy: 0.78,
        anchor: el.closest(".slash-hero"),
        cur: 0,
        gate: () => el.closest(".slash-hero").classList.contains("is-inview"),
        gateAt: null,
      });
    });
    if (!items.length) return;

    const LERP = 0.09;
    const GATE_MS = 2200; /* 組み上がり: 1.05s + 0.68s delay + 静止の間 */
    const targetFor = (it, vh) => {
      const r = it.anchor.getBoundingClientRect();
      if (r.bottom < -320 || r.top > vh + 320) return null;
      const p = (r.top + r.height / 2 - vh / 2) / vh;
      return p * it.coef;
    };

    /* initialize slashes at their scroll-derived position so the
       clip-draw entrance lands exactly on the parallax baseline */
    const vh0 = window.innerHeight;
    for (const it of items) {
      if (it.gate) continue;
      const t = targetFor(it, vh0);
      it.cur = t === null ? 0 : t;
      it.el.style.transform = `translate(${(it.ux * it.cur).toFixed(2)}px, ${(it.uy * it.cur).toFixed(2)}px)`;
    }

    const tick = () => {
      const vh = window.innerHeight;
      const now = performance.now();
      for (const it of items) {
        if (it.gate) {
          if (!it.gateAt) {
            if (it.gate()) it.gateAt = now;
            continue;
          }
          if (now - it.gateAt < GATE_MS) continue;
        }
        const target = targetFor(it, vh);
        if (target === null) continue;
        const next = it.cur + (target - it.cur) * LERP;
        if (Math.abs(next - it.cur) > 0.005) {
          it.cur = next;
          it.el.style.transform = `translate(${(it.ux * it.cur).toFixed(2)}px, ${(it.uy * it.cur).toFixed(2)}px)`;
        } else {
          it.cur = next;
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  /* ----------------------------------------------------------
     9. Magnetic buttons (subtle) — .btn / .textlink
  ---------------------------------------------------------- */
  /* ボタン刷新: マグネティック追従は廃止(箱は動かさない)。
     代わりにカーソル起点のリップルを駆動する。
     enter/down で座標(--mx/--my)と径(--rip-d)をセットし、
     .is-rip を外して reflow → 付け直すことで毎回 scale0 から
     リスタート(多重残りなし)。leave で外すと CSS 側が
     0.5s フェード → 無音リセット。タッチ環境・reduced は不発。 */
  safe("btn-ripple", () => {
    if (reduced || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    document.querySelectorAll(".btn").forEach((btn) => {
      const fire = (e) => {
        const r = btn.getBoundingClientRect();
        btn.style.setProperty("--mx", (e.clientX - r.left).toFixed(1) + "px");
        btn.style.setProperty("--my", (e.clientY - r.top).toFixed(1) + "px");
        /* 最遠コーナーまで届く径(×2で余裕) */
        btn.style.setProperty("--rip-d", Math.ceil(Math.max(r.width, r.height) * 2.4) + "px");
        btn.classList.remove("is-rip");
        void btn.offsetWidth; /* restart from scale(0) */
        btn.classList.add("is-rip");
      };
      btn.addEventListener("pointerenter", fire);
      btn.addEventListener("pointerdown", fire); /* :active — 押した位置から */
      btn.addEventListener("pointerleave", () => btn.classList.remove("is-rip"));
    });
  });

  /* ----------------------------------------------------------
     9h. Footer CONTACT US roll (tours360 翻案) — 見出しを1文字ずつ
         マスクし、ホバーで現行が上へ抜け複製が下から入る波
         (per-char 30ms)。RECRUIT にも同言語を適用。
         矢印の大きめ移動と下線の引き直しは CSS(base.css)。
  ---------------------------------------------------------- */
  safe("foot-contact-roll", () => {
    document.querySelectorAll(".site-foot .foot-h, .site-foot .foot-h-s").forEach((el) => {
      /* CONTACT US はSVGワードマーク版(.fr-ch を markup 側で持つ)
         のため分割しない */
      if (el.classList.contains("foot-h--svg")) return;
      const text = el.textContent;
      let html = "";
      [...text].forEach((ch, i) => {
        const g = ch === " " ? "&nbsp;" : ch;
        html +=
          '<span class="fr-ch" style="--i:' + i + '">' +
          '<span class="fr-a">' + g + "</span>" +
          '<span class="fr-b" aria-hidden="true">' + g + "</span></span>";
      });
      el.innerHTML = html;
    });
  });

  /* ----------------------------------------------------------
     9f. Company horizontal scroll (B-1) — the tall .bt-business
         pins .bb-sticky; vertical scroll maps to the track's
         translateX (and the blue progress bar). reduced-motion:
         CSS lays the panels out in normal flow and this driver
         stays off. transform/opacity only, rAF-throttled.
  ---------------------------------------------------------- */
  safe("bb-hscroll", () => {
    const sec = document.querySelector(".bt-business");
    if (!sec || reduced) return;
    const sticky = sec.querySelector(".bb-sticky");
    const track = sec.querySelector(".bb-track");
    const bar = sec.querySelector(".bb-progress .bar");
    if (!sticky || !track) return;
    const measure = () => {
      const travel = Math.max(0, track.scrollWidth - (1440 - 270));
      sec.style.setProperty("--bb-travel", travel + "px");
      return travel;
    };
    let travel = measure();
    let ticking = false;
    const apply = () => {
      ticking = false;
      const r = sec.getBoundingClientRect();
      const st = sticky.getBoundingClientRect().top - r.top; /* resolved sticky offset inside section */
      const zone = sec.offsetHeight - sticky.offsetHeight;
      if (zone <= 0) return;
      const p = Math.min(1, Math.max(0, (st > 0 ? st : -r.top + (window.innerHeight - 660) / 2) / zone));
      /* simpler & robust: progress = how far the section top has scrolled past the sticky start */
      const stickyTop = Math.min(200, Math.max(0, (window.innerHeight - 660) / 2));
      const p2 = Math.min(1, Math.max(0, (stickyTop - r.top) / zone));
      track.style.transform = "translate3d(" + Math.round(-p2 * travel) + "px,0,0)";
      /* Figma 308:22510: バーは幅400px固定でベース1328px上を移動 */
      if (bar) {
        const run = Math.max(0, bar.parentElement.offsetWidth - bar.offsetWidth);
        bar.style.transform = "translate3d(" + Math.round(p2 * run) + "px,0,0)";
      }
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(apply);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => { travel = measure(); onScroll(); }, { passive: true });
    apply();
  });

  /* ----------------------------------------------------------
     9e. Tone switch (item 12-4, holon-inc.jp 方式の翻案) —
         a-top Product: reach-trigger toggles .is-toned on the
         section; CSS crossfades the dark gradient (::before
         opacity) and the ink→white text flip over 0.9s.
         Hysteresis (on 78%vh / off 95%vh) prevents flicker at the
         boundary. Under reduced-motion the class still applies —
         the global reduce block makes it instant.
  ---------------------------------------------------------- */
  safe("tone-veil", () => {
    /* 2026-07-23 holon忠実移植: 固定極彩色メッシュ(.prod-aurora,
       mix-blend-mode:overlay)を常設し、IO 24% 到達で body の下地色を
       明→暗にフリップ(body.is-view-product、CSS 0.5s)。メッシュが
       overlay で一斉に沈んで角(左上黒/右中紺)から包み込む暗転になる。
       --tone は 0/1 スナップのみ(スクロール比例の連続代入はしない) */
    const sec = document.querySelector(".at-product");
    if (!sec) return;
    const mesh = document.createElement("div");
    mesh.className = "prod-aurora";
    mesh.setAttribute("aria-hidden", "true");
    document.body.appendChild(mesh);
    let toned = null;
    let live = false;
    let armTimer = null;
    const goLive = () => {
      if (live) return;
      live = true;
      sec.classList.add("is-live");
    };
    const setToned = (want) => {
      if (want === toned) return;
      toned = want;
      document.body.classList.toggle("is-view-product", want); /* 下地フリップ 0.5s */
      sec.classList.toggle("is-toned", want);
      document.documentElement.style.setProperty("--tone", want ? "1" : "0");
      if (want && !live) {
        if (reduced) { goLive(); return; }
        /* 下地フリップ(0.32s)が落ち着いてから文字を立ち上げる */
        if (armTimer === null) armTimer = setTimeout(goLive, 450);
        /* 保険: 3s で強制表示 */
        setTimeout(() => {
          if (!live && sec.getBoundingClientRect().top < window.innerHeight * 0.85) goLive();
        }, 3000);
      }
    };
    /* 2026-07-23 範囲拡張(375:12451): 暗ゾーン = 開発プロダクト〜
       会社概要(office)。About Usは含めず(発火を0.66vhに遅らせ、
       上へ抜けてから暗転)、News到達で白へ復帰。表現・尺・イージング・
       setToned の中身は従来のまま。ヒステリシス(0.66/0.80・0.40/0.30)
       でチラつき防止・可逆 */
    const news = document.querySelector(".at-news");
    let ticking = false;
    const apply = () => {
      ticking = false;
      const vh = window.innerHeight;
      const pTop = sec.getBoundingClientRect().top;
      const nTop = news ? news.getBoundingClientRect().top : Infinity;
      if (!toned) {
        if (pTop < vh * 0.66 && nTop > vh * 0.88) setToned(true);
      } else {
        if (pTop > vh * 0.8 || nTop < vh * 0.75) setToned(false);
      }
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(apply);
      setTimeout(apply, 60); /* rAF凍結タブの保険 */
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    apply();
  });

  /* ----------------------------------------------------------
     8b. Growth-curve graph v3 (2026-07-22 スクロールインタラクション改,
         Figma 437:11540 / 437:11905)
         — セクションイン1回のみ: ①ハッチが左下→右上へ斜めワイプ
         (カーブのドローも同調) → ②年ごとに[縦線↑→円→数値/年号
         浮上+カウントアップ]を 2019→2024→2027→2030 の順に時差
         展開 → ③1.8倍/6,000万人、2030同心円は内→外に一度だけ。
         全体≈3.45s。ホバー反応なし。reduced-motion→静的最終状態。
         フェイルセーフ: スクロールスイープ+3sスイープ+8s静的表示。
  ---------------------------------------------------------- */
  safe("growth-graph", () => {
    document.querySelectorAll(".gc").forEach((gc) => {
      const curve = gc.querySelector(".gc-curve");
      if (!curve) return;

      /* カウントアップ対象(数値ラベルの <b>) */
      const counters = [];
      gc.querySelectorAll(".gc-label b").forEach((b) => {
        const target = parseInt(b.textContent.replace(/[^0-9]/g, ""), 10);
        /* 「1.8」は倍率のため対象外(桁のみの数値だけカウント) */
        if (b.textContent.includes(".") || !target || target < 100) return;
        counters.push({ el: b, target });
      });

      if (reduced) {
        gc.classList.add("is-static");
        return;
      }

      const L = curve.getTotalLength();
      curve.style.strokeDasharray = L + " " + L;
      curve.style.strokeDashoffset = L;

      /* 年ごとのシーケンス(x座標 → 年インデックス)。
         左→右に 0.55s ずつ、縦線0.5s↑ → 円 → ラベル/年号浮上 */
      const YEAR_IDX = { 168: 0, 392: 1, 620: 2, 848: 3 }; /* 485系の新x */
      const BASE = 0.6; /* ハッチ立ち上がりの直後から2019開始 */
      const STEP = 0.2; /* 左→右の年次時差(仕様: 0.15〜0.25s) */
      const tBar = (i) => BASE + i * STEP;
      const tDot = (i) => tBar(i) + 0.45;
      const tLabel = (i) => tBar(i) + 0.6;

      gc.querySelectorAll("[data-x]").forEach((el) => {
        const i = YEAR_IDX[parseInt(el.dataset.x, 10)] ?? 0;
        let d;
        if (el.classList.contains("gc-ptr")) d = tBar(i);
        else if (el.classList.contains("gc-dot")) d = tDot(i);
        else if (el.classList.contains("gc-halo")) {
          /* 同心円は中心(内側)→外側の順に一度だけ */
          d = tDot(i) + (el.classList.contains("gc-halo-inner") ? 0.1 : 0.3);
        } else if (el.classList.contains("gc-soft")) {
          /* ソフトリングはさらに外側へ続けて拡がる(常設で定着) */
          d = tDot(i) + (el.classList.contains("gc-soft-inner") ? 0.5 : 0.7);
        } else d = tLabel(i); /* 数値ラベル */
        el.style.transitionDelay = d.toFixed(2) + "s";
      });
      /* 年号は各年の数値と同時に浮上(DOM順 = 2019,2024,2027,2030) */
      gc.querySelectorAll(".gc-year").forEach((el, i) => {
        el.style.transitionDelay = tLabel(i).toFixed(2) + "s";
      });

      const fmt = (n) => n.toLocaleString("en-US");
      const runCounters = () => {
        counters.forEach(({ el, target }) => {
          /* 出現タイミングに同期(2019/2024は各年、6,000は最後) */
          const x = parseInt(el.closest("[data-x]").dataset.x, 10);
          const i = YEAR_IDX[x] ?? 3;
          const delay = tLabel(i) * 1000;
          /* 2026-07-23: 「もう気持ち優雅に(遅すぎない)」— ①1.9sに
             短縮 ②ease-out expo でより上品に減速 ③更新間引きを55msに
             緩めて steppy 感を軽減(ストロボにならない範囲)。
             最終値は必ず正確に確定 */
          const DUR = 1900;
          const STEP_MS = 55;
          setTimeout(() => {
            const t0 = performance.now();
            let lastDraw = -Infinity;
            const tick = (now) => {
              const p = Math.min(1, (now - t0) / DUR);
              const e = p >= 1 ? 1 : 1 - Math.pow(2, -10 * p); /* ease-out expo */
              if (p >= 1 || now - lastDraw >= STEP_MS) {
                el.textContent = fmt(Math.round(target * e));
                lastDraw = now;
              }
              if (p < 1) requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
            /* rAF凍結タブの保険: 最終値を確定 */
            setTimeout(() => { el.textContent = fmt(target); }, DUR + 120);
          }, delay);
        });
      };

      let on = false;
      const play = () => {
        if (on) return;
        on = true;
        gc.classList.add("is-play");
        curve.style.transition = "stroke-dashoffset 1.6s cubic-bezier(0.16, 1, 0.3, 1)";
        requestAnimationFrame(() => {
          curve.style.strokeDashoffset = "0";
        });
        setTimeout(() => {
          curve.style.strokeDashoffset = "0";
        }, 80);
        runCounters();
      };
      try {
        const io = new IntersectionObserver(
          (es) => {
            if (es.some((e) => e.isIntersecting)) {
              play();
              io.disconnect();
            }
          },
          { threshold: 0.3 }
        );
        io.observe(gc);
      } catch (e) {
        /* sweep below covers it */
      }
      const sweep = () => {
        if (on) return;
        const r = gc.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.85 && r.bottom > 0) play();
      };
      window.addEventListener("scroll", sweep, { passive: true });
      sweep();
      setTimeout(sweep, 3000); /* 3s フェイルセーフ(枠組み準拠) */
      /* 2026-07-26 修正: 旧実装は8秒経過で無条件に is-static を付けていたため、
         「まだグラフまでスクロールしていないだけ」でも静的化され、その後
         スクロールインしても二度とアニメが走らなかった。
         → まだ視界外なら静的化せず待機を継続し、通常のトリガー(IO/sweep)に
         任せる。視界内なのに再生できていない時だけ最終手段として静的表示。 */
      const failsafe = () => {
        if (on) return;
        const r = gc.getBoundingClientRect();
        const inSweepZone =
          r.top < window.innerHeight * 0.85 && r.bottom > 0;
        if (!inSweepZone) {
          setTimeout(failsafe, 4000); /* 未到達: 待機継続(静的化しない) */
          return;
        }
        on = true;
        /* カーブの初期dash(全隠し)を除去してから静的表示へ */
        curve.style.strokeDasharray = "";
        curve.style.strokeDashoffset = "";
        gc.classList.add("is-static"); /* 最終フェイルセーフ: 静的表示 */
      };
      setTimeout(failsafe, 8000);
    });
  });

  /* ----------------------------------------------------------
     9c. Arrow-swap upgrade (item5, LY-corp style) — single-arrow
         targets (B .textlink .circ, A .news-row arrow) get a
         cloned 2nd arrow so the CSS swap (exit right / enter left)
         works uniformly with the two-arrow .btn.
  ---------------------------------------------------------- */
  safe("arrow-swap", () => {
    /* B: clone the arrow inside each circled textlink */
    document.querySelectorAll(".textlink .circ").forEach((circ) => {
      const svg = circ.querySelector("svg");
      if (svg && circ.querySelectorAll("svg").length < 2) {
        circ.appendChild(svg.cloneNode(true));
      }
    });
    /* A: wrap each news row-arrow in a mask + clone */
    document.querySelectorAll(".news-row > .row-arrow").forEach((svg) => {
      const mask = document.createElement("span");
      mask.className = "arrow-mask";
      svg.replaceWith(mask);
      mask.appendChild(svg);
      mask.appendChild(svg.cloneNode(true));
    });
  });

  /* ----------------------------------------------------------
     9g. Text slide-up loop (C-1/C-6, tours360-style) — wrap the
         label of footer nav links + News "More" links so the text
         swaps vertically on hover (label rises, duplicate follows).
         Arrow-slide stays as-is; this adds the text-loop signature.
  ---------------------------------------------------------- */
  safe("text-swap", () => {
    const maskHtml = (t) =>
      '<span class="ts-mask"><span class="ts-a">' + t +
      '</span><span class="ts-b" aria-hidden="true">' + t + "</span></span>";
    document.querySelectorAll(".site-foot .foot-nav a").forEach((a) => {
      a.innerHTML = maskHtml(a.textContent.trim());
    });
    /* C-3: header nav — tours360 roll hover (text rolls up, duplicate
       rolls in). Wrap the label; the .ts-mask hover CSS handles it. */
    document.querySelectorAll(".header-nav a").forEach((a) => {
      a.innerHTML = maskHtml(a.textContent.trim());
    });
    /* News "More": A = .btn .bx (leading text + .arrow); B = pill .label */
    document.querySelectorAll(".at-news .btn .bx").forEach((bx) => {
      const arrow = bx.querySelector(".arrow");
      const t = bx.childNodes[0] && bx.childNodes[0].nodeType === 3 ? bx.childNodes[0].textContent.trim() : "";
      if (!t) return;
      bx.innerHTML = maskHtml(t) + " ";
      if (arrow) bx.appendChild(arrow);
    });
    /* News「More」だけでなく、円形テキストリンク全ての label をロール対象に
       (More Recruit / About us も News「More」と同じ縦ロールに統一) */
    document.querySelectorAll(".textlink--circ .label").forEach((lb) => {
      if (lb.querySelector(".ts-mask")) return; /* 二重ラップ防止 */
      lb.innerHTML = maskHtml(lb.textContent.trim());
    });
  });

  /* ----------------------------------------------------------
     10. Back-to-top (item7) — a fixed disc that fades+rises in
         after the first view and hides near the very top. Click
         = rAF smooth scroll (instant under reduced-motion). The
         arrow swaps up on hover (exits top, re-enters from below).
  ---------------------------------------------------------- */
  safe("to-top", () => {
    const btn = document.createElement("button");
    btn.className = "to-top";
    btn.type = "button";
    btn.setAttribute("aria-label", "ページ上部へ戻る");
    const svg =
      '<svg viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M7 11.5V2.5M3 6.5L7 2.5L11 6.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    btn.innerHTML = '<span class="tt-ico">' + svg + svg + "</span>"; /* color via .to-top (C-4 inversion) */
    document.body.appendChild(btn);

    const SHOW_AT = Math.max(480, window.innerHeight * 0.9);
    let on = null;
    /* C-4: invert over dark bands. The button's fixed slot
       (right 40 / bottom 40 / 52px) is tested against the rects
       of known dark sections; while overlapping, .is-inverted
       flips it to a light disc + ink arrow (CSS, 0.3s). */
    const darkEls = Array.from(
      document.querySelectorAll(
        ".at-product, .aa-hero, .aa-message, .bt-recruit, .bt-business, .ba-why, .ba-message, .b-page .site-foot, .c-page .site-foot"
      )
    );
    let inv = null;
    const sync = () => {
      const want = window.scrollY > SHOW_AT;
      if (want !== on) {
        on = want;
        btn.classList.toggle("is-on", want);
      }
      const top = window.innerHeight - 92;
      const bottom = window.innerHeight - 40;
      const overDark = darkEls.some((el) => {
        const r = el.getBoundingClientRect();
        return r.top < bottom && r.bottom > top;
      });
      if (overDark !== inv) {
        inv = overDark;
        btn.classList.toggle("is-inverted", overDark);
      }
    };
    window.addEventListener("scroll", sync, { passive: true });
    sync();

    btn.addEventListener("click", () => {
      if (reduced) {
        window.scrollTo(0, 0);
        return;
      }
      const start = window.scrollY;
      const t0 = performance.now();
      const DUR = Math.min(900, 300 + start * 0.25);
      const ease = (t) => 1 - Math.pow(1 - t, 3); /* cubic-out */
      const step = (now) => {
        const p = Math.min(1, (now - t0) / DUR);
        window.scrollTo(0, Math.round(start * (1 - ease(p))));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  });

  /* ----------------------------------------------------------
     11. ABOUT FV — 斜めスライス内の動画にスクロール連動パララックス。
        マスク(clip-path)は固定のまま、中の <video> だけ transform で
        ゆっくり視差移動 + 微ズーム(GPU合成)。lerpで追従・rAFスロットル・
        IntersectionObserverで画面外は停止。座標検証済みで端は露出しない
        (p-main amp40 / p-wide amp52・scale 1.06→1.12)。reduced-motion時は
        無効=動画は静止位置で通常再生。**C案のみ**(.c-page .ba-hero)に適用。
        b-about(.b-page)・a-about(.aa-hero)は対象外=挙動不変。
     ---------------------------------------------------------- */
  safe("ba-hero-parallax", () => {
    const hero = document.querySelector(".c-page .ba-hero");
    if (!hero || reduced) return;
    /* 2026-07-26: 以前は枠(12節)と逆方向(上)に動かしていたため、
       枠の下降と相殺してシンボルが止まって見えていた。枠と同方向
       (下)へ枠より小さく動かし、内部の奥行きは残しつつ symbol 全体が
       はっきり動くようにする。座標検証済みの安全域(p-main≤85 /
       p-wide≤57)内の値。 */
    const items = [
      { el: hero.querySelector(".slice.p-main video"), amp: 24 },
      { el: hero.querySelector(".slice.p-wide video"), amp: 32 },
    ].filter((it) => it.el);
    if (!items.length) return;
    items.forEach((it) => {
      it.cur = 0;
      it.el.style.transformOrigin = "center";
      it.el.style.willChange = "transform";
      it.el.style.backfaceVisibility = "hidden";
    });
    let raf = 0;
    let inView = true;
    /* 入場(.slash-hero .slice video の transform 2.2s transition)が
       残っていると毎フレームの書き込みが遷移で鈍化しパララックスが
       効かなく見える。入場が終わる頃に transition を切って直結にする */
    let tOff = false;
    const startedAt = performance.now();
    const targetP = () => {
      const r = hero.getBoundingClientRect();
      const range = r.height || 1;
      const p = -r.top / range; /* 0 = FV上端がビュー上端 / 1 = FV通過 */
      return p < 0 ? 0 : p > 1 ? 1 : p;
    };
    const frame = () => {
      if (!tOff && performance.now() - startedAt > 2300) {
        tOff = true;
        items.forEach((it) => (it.el.style.transition = "none"));
      }
      const p = targetP();
      let moving = false;
      items.forEach((it) => {
        it.cur += (p - it.cur) * 0.12; /* lerp追従で上質に */
        if (Math.abs(p - it.cur) > 0.0008) moving = true;
        const ty = it.amp * it.cur; /* 枠と同方向(下) */
        const sc = 1.06 + 0.06 * it.cur;
        it.el.style.transform =
          "translate3d(0," + ty.toFixed(2) + "px,0) scale(" + sc.toFixed(4) + ")";
      });
      raf = moving ? requestAnimationFrame(frame) : 0; /* 静止したらrAF停止(idle回避) */
    };
    try {
      const io = new IntersectionObserver(
        (ents) => {
          inView = ents[0].isIntersecting;
          if (inView && !raf) frame();
        },
        { threshold: 0 }
      );
      io.observe(hero);
    } catch (e) {
      inView = true;
    }
    window.addEventListener(
      "scroll",
      () => {
        if (!raf) frame();
      },
      { passive: true }
    );
    frame();
  });

  /* ----------------------------------------------------------
     12. C案 斜め要素のスクロール連動(可逆・C専用)
        ①エメラルド斜線(.slash 内の img): スクロール進捗に応じて
          「軸方向に伸びる」— rotate(θ) scaleX(s) rotate(-θ) の
          directional stretch(線の太さ・傾きは不変)、下端アンカー。
          .slash 自体の translate(9b)とは要素を分けて共存。
        ②FV斜めスライス(.slash-hero .slice): 縦ドリフト+scaleY伸縮
          (2枚で量に差=奥行き)。9b の slice 登録は C では除外済みで
          本ブロックが transform を所有。組み上がり完了(is-inview+
          2.2s)までは書かない=入場と競合しない。
        p はスクロール由来(FV: -top/height、下部セクション: 通過進捗)
        で 0..1 にクランプ=上スクロールで元に戻る可逆挙動。
        transformのみ(GPU合成)・lerp追従・画面外は計算スキップ・
        prefers-reduced-motion は初期状態で静止。A/Bは対象外。
     ---------------------------------------------------------- */
  safe("c-slant-motion", () => {
    if (reduced || !document.body.classList.contains("c-page")) return;
    const AX = -55.95; /* slashベクターの軸角 atan2(-305,206) [deg] */
    const items = [];

    /* ABOUT(.ba-why の2本)は「いつ動き出すか・どれだけ伸びるか」を
       明確化するため grow モード:
         p=0 → 斜線の上端がビューポート下端に触れた時
         p=1 → 同上端がビューポート上から30%まで来た時(線形・可逆)
         長さ 40% → 100%(=2.5倍)を軸方向 scale で表現
       ※ .ba-why は高さ1916pxで2本とも同一セクションに属するため、
         「セクション上端」基準では両者が同じ進捗になり下側は画面到達前に
         伸び切ってしまう。よって各斜線自身の位置を基準に独立算出する。
       TOP(bt-*)は従来どおり stretch モード(1 → 1+k)。 */
    const isAboutPage = !!document.querySelector(".ba-why .slash[data-drift]");
    document.querySelectorAll(".slash[data-drift] img").forEach((img, i) => {
      img.style.transformOrigin = "0% 100%"; /* 起点端(下端)アンカー */
      img.style.willChange = "transform";
      const grow = !!img.closest(".ba-why");
      items.push({
        el: img,
        type: "stretch",
        grow,
        base: 0.4,            /* grow: 開始時の長さ(全長比) */
        span: 0.6,            /* grow: 0.4 → 1.0 */
        /* stretch(TOP): 軸方向の伸長 +35〜50%。本数ごとに差 */
        k: [0.5, 0.42, 0.35][i % 3],
        anchor: grow ? img.closest(".slash") : img.closest("section") || img.parentElement,
        cur: grow ? 0 : 0,
        gate: null,
        gateAt: null,
      });
    });

    const sh = document.querySelector(
      ".bt-hero .slash-hero, .ba-hero .slash-hero"
    );
    if (sh) {
      const hero = sh.closest("section");
      const isAbout = !!hero && hero.classList.contains("ba-hero");

      if (isAbout) {
        /* ABOUT FV(2026-07-26 改): スクロールに応じて斜めスライス2枚が
           下へ移動し、下端が黒帯(.ba-why)の上端ギリギリ(GAP)まで寄る。
           サイズ・マスク形状・トリミングは不変=translate のみ(scaleY 廃止)。
           ※ .slash-hero は height 624 + overflow:hidden で下端が黒帯より
             42px 上にあるため、枠を伸ばさないとスライスを下げても
             クリップされて見えない。よって枠の height も同じ p で伸ばす
             (絶対配置なのでレイアウトは動かない。p=0 では現状と完全一致)。
           Δy はハードコードせずレイアウトから実測して算出。 */
        const GAP = 4; /* 黒帯上端との残り隙間(0〜8px) */
        const band = document.querySelector(".ba-why");
        const shBaseH = sh.getBoundingClientRect().height;
        const measure = () => {
          if (!band) return;
          const y = window.scrollY;
          const target = band.getBoundingClientRect().top + y - GAP;
          /* 枠: 現在の下端から target までを伸ばす量 */
          const shBottom = sh.getBoundingClientRect().bottom + y;
          sh.dyMax = Math.max(0, target - shBottom);
          sh.baseH = shBaseH;
          sh.querySelectorAll(".slice").forEach((el) => {
            const b = el.getBoundingClientRect().bottom + y - (el.curDy || 0);
            el.dyMax = Math.max(0, target - b);
          });
        };
        measure();
        window.addEventListener("resize", measure, { passive: true });

        sh.style.willChange = "height";
        items.push({
          el: sh,
          type: "clipbox",
          anchor: hero,
          hero: true,
          cur: 0,
          gate: () => sh.classList.contains("is-inview"),
          gateAt: null,
        });
        sh.querySelectorAll(".slice").forEach((el) => {
          el.style.willChange = "transform";
          items.push({
            el,
            type: "band",
            anchor: hero,
            hero: true,
            cur: 0,
            gate: () => sh.classList.contains("is-inview"),
            gateAt: null,
          });
        });
      } else {
        const DY = [28, 44];
        const K = [0.055, 0.085];
        sh.querySelectorAll(".slice").forEach((el, i) => {
          el.style.willChange = "transform";
          items.push({
            el,
            type: "slice",
            dy: DY[i % 2],       /* 縦ドリフト量(奥行き差) */
            k: K[i % 2],         /* scaleY 伸縮率 */
            anchor: hero,
            hero: true,
            cur: 0,
            gate: () => sh.classList.contains("is-inview"),
            gateAt: null,
          });
        });
      }
    }
    if (!items.length) return;

    const GATE_MS = 2200; /* FV組み上がりの着地を待ってから所有(9bと同値) */
    const LERP = 0.1;
    const progress = (it, vh) => {
      const r = it.anchor.getBoundingClientRect();
      if (r.bottom < -160 || r.top > vh + 160) return null; /* 画面外: 停止 */
      let p;
      if (it.type === "band" || it.type === "clipbox") {
        /* ABOUT FV: p=0 …スクロール0(現状位置) / p=1 …FV下端が
           ビューポート下端付近に達する頃。可逆(scrollY の一次関数)。
           最低240pxのスクロール幅を確保して一瞬で終わらないようにする */
        const heroBottom = r.bottom + window.scrollY;
        const span = Math.max(240, heroBottom - vh * 0.5);
        p = window.scrollY / span;
      } else if (it.hero) {
        p = -r.top / (r.height || 1); /* FV: 読み込み時 p=0 */
      } else if (it.grow) {
        /* grow: p=0 …上端がビューポート下端 / p=1 …上端が上から30%。
           スクロール量で定義するため、読み込み時点で既に画面内にある
           斜線でも必ず p=0 から始まる(s0 を 0 でクランプ)。
           伸びが一瞬で終わらないよう、最低 0.5vh のスクロールを確保 */
        const docTop = r.top + window.scrollY;
        const s0 = Math.max(0, docTop - vh);
        let s1 = docTop - vh * 0.3;
        if (s1 - s0 < vh * 0.5) s1 = s0 + vh * 0.5;
        p = (window.scrollY - s0) / (s1 - s0);
      } else {
        p = (vh - r.top) / (vh + r.height); /* 下部: セクション通過進捗 */
      }
      return p < 0 ? 0 : p > 1 ? 1 : p;
    };
    const tick = () => {
      const vh = window.innerHeight;
      const now = performance.now();
      for (const it of items) {
        if (it.gate) {
          if (!it.gateAt) {
            if (it.gate()) it.gateAt = now;
            continue;
          }
          if (now - it.gateAt < GATE_MS) continue;
          /* 入場(.slash-hero .slice の transform 1.3s transition)を
             所有開始時に切る=スクロール追従が遷移で鈍らない */
          if (!it.tOff) {
            it.tOff = true;
            it.el.style.transition = "none";
          }
        }
        const t = progress(it, vh);
        if (t === null) continue;
        it.cur += (t - it.cur) * LERP;
        if (it.type === "band") {
          /* ABOUT FV: 位置だけ下へ(サイズ・マスク・トリミングは不変) */
          const dy = (it.el.dyMax || 0) * it.cur;
          it.el.curDy = dy;
          it.el.style.transform = "translate3d(0," + dy.toFixed(2) + "px,0)";
        } else if (it.type === "clipbox") {
          /* スライスの移動が見えるようクリップ枠の下端も同じ p で伸ばす
             (絶対配置なので他要素のレイアウトは動かない) */
          const base = it.el.baseH || it.el.getBoundingClientRect().height;
          it.el.style.height =
            (base + (it.el.dyMax || 0) * it.cur).toFixed(2) + "px";
        } else if (it.type === "stretch") {
          /* grow(ABOUT): 全長の40% → 100% / stretch(TOP): 1 → 1+k。
             いずれも軸方向のみのスケール=太さ・傾きは不変 */
          const sc = it.grow
            ? it.base + it.span * it.cur
            : 1 + it.k * it.cur;
          it.el.style.transform =
            "rotate(" + AX + "deg) scaleX(" +
            sc.toFixed(4) + ") rotate(" + -AX + "deg)";
        } else {
          it.el.style.transform =
            "translate3d(0," + (it.dy * it.cur).toFixed(2) + "px,0) scaleY(" +
            (1 + it.k * it.cur).toFixed(4) + ")";
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
})();
