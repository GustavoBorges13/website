/* js/footer-conveyor.js
 * Full-width looping conveyor belt above the footer with favorite tools
 * + highlighted white Coffee cup (HTTP 418).
 * - Brisk non-overlapping randomized queue (exiting or ejected items respawn cleanly at left start)
 * - Grab, throw diagonally, catch mid-air, and drop/dunk into the Message Textarea Basket!
 * - U-shaped collision barriers during both drag & flight + smooth magnetic return around corners.
 * - Live tunable Physics Sliders (Gravity / Buoyancy / Bounce) + external adoption for Profile Mascot balls.
 * - Holding/bumping blocks keeps them alive; after 15s idle they fade out one by one starting from last touched.
 * - Click OR hold on the white Coffee cup triggers a circus iris-wipe vignette -> /418.html
 */
(() => {
  const track = document.getElementById("conveyorTrack");
  const conveyor = document.getElementById("footerConveyor");
  if (!track || !conveyor) return;

  const ITEMS_DEF = [
    { id: "python", label: "Python", icon: "fa-brands fa-python" },
    { id: "docker", label: "Docker", icon: "fa-brands fa-docker" },
    { id: "linux", label: "Linux", icon: "fa-brands fa-linux" },
    { id: "coffee", label: "HTTP 418 (RFC 2324)", icon: "fa-solid fa-mug-hot", isCoffee: true },
    { id: "java", label: "Java", icon: "fa-brands fa-java" },
    { id: "bash", label: "Bash / CLI", icon: "fa-solid fa-terminal" },
    { id: "git", label: "Git", icon: "fa-brands fa-git-alt" },
    { id: "js", label: "JavaScript", icon: "fa-brands fa-js" },
    { id: "cloud", label: "Cloudflare / Cloud", icon: "fa-solid fa-cloud" },
    { id: "github", label: "GitHub", icon: "fa-brands fa-github" },
    { id: "node", label: "Node.js", icon: "fa-brands fa-node-js" },
    { id: "db", label: "Databases", icon: "fa-solid fa-database" },
  ];

  const BELT_SPEED = 102;
  const BLOCK_RADIUS = 24;
  const BASKET_IDLE_MS = 15000;
  const BASKET_STAGGER_MS = 1350;
  const SUGAR_WARN_THRESHOLD = 5;
  const MAX_BELT_ITEMS = 40;
  const BASKET_COLLAPSE_HOLD_MS = 5000;
  const BASKET_REWIND_MS = 1250;

  // All projectile physics runs in document ("world") coordinates. Projectiles
  // are fixed-position elements, so scrolling the page must not drag them away
  // from the footer: render transforms subtract the current scroll offset.
  const footerEl = document.querySelector(".footer");
  const getScrollX = () => window.scrollX || document.documentElement.scrollLeft || 0;
  const getScrollY = () => window.scrollY || document.documentElement.scrollTop || 0;
  const getDocRect = () => window.__messageBasket?.getDocRect?.() || null;
  const headerEl = document.querySelector("header");
  // The fixed header is the top of the interactive playfield: a body may not
  // fly or be dragged above its lower edge.
  const getHeaderDocBottom = () => {
    const sy = getScrollY();
    if (!headerEl) return sy;
    const r = headerEl.getBoundingClientRect();
    if (r.height <= 0) return sy;
    return sy + r.bottom;
  };
  const getFloorDocY = () => {
    const sy = getScrollY();
    if (!footerEl) return sy + window.innerHeight - 3;
    const r = footerEl.getBoundingClientRect();
    if (r.height <= 0) return sy + window.innerHeight - 3;
    // The bottom edge of the footer is a real page landmark. It stays put in
    // document space no matter where the user scrolls.
    return Math.max(sy + 120, r.bottom + sy - 2);
  };

  // Place a body at a document position without ever writing scroll-dependent
  // coordinates into `left/top`.
  const applyWorldTransform = (b, docLeft, docTop, rot = 0, scale = 1) => {
    const sx = getScrollX();
    const sy = getScrollY();
    const scaleCss = scale !== 1 ? ` scale(${scale})` : "";
    b.el.style.transform = `translate3d(${(docLeft - sx).toFixed(1)}px, ${(docTop - sy).toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg)${scaleCss}`;
  };
  const applyBodyTransform = (b, rot = b.rot || 0, scale = 1) => {
    applyWorldTransform(b, b.px, b.py, rot, scale);
  };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  let beltWidth = conveyor.clientWidth || window.innerWidth;
  const getMinGap = () => (window.innerWidth <= 640 ? 105 : 138);

  let transitioning = false;
  let nextBlockUid = 1;
  let basketLastActivityAt = performance.now();
  let nextStaggerFadeAt = basketLastActivityAt + BASKET_IDLE_MS;

  const getPhys = () => window.__messageBasket?.getPhysicsConfig?.() || {
    gravityScale: 0.35,
    buoyancyScale: 0.72,
    bounceScale: 0.22,
  };

  const markBasketActivity = (blk = null, now = performance.now()) => {
    basketLastActivityAt = now;
    nextStaggerFadeAt = now + BASKET_IDLE_MS;
    if (blk) blk.lastTouchedAt = now;
  };

  // --- Sugar counter, warning & celebration (5+ regular sugar blocks) ---
  let sugarToastEl = null;
  let sugarWarnActive = false;
  let sugarCounterEl = null;
  let sugarCounterTextEl = null;
  let sugarCelebrationEl = null;
  let sugarCelebrationTimer = null;
  let lastSugarCount = 0;
  let sugarCollapseLocked = false;
  let sugarCollapseTimer = null;
  let sugarRewindTimer = null;
  let collapseDirection = 1;
  let rewindFlashEl = null;

  // Practical fill capacity for the basket. It is derived from the real
  // textarea size and the sugar-cube area, then kept in a range that still
  // looks like "completely full" rather than requiring hundreds of drops.
  const getSugarCapacity = (rect) => {
    if (!rect) return 24;
    const cubeArea = Math.PI * BLOCK_RADIUS * BLOCK_RADIUS;
    const usableArea = Math.max(1, rect.width * rect.height);
    return Math.round(clamp((usableArea / cubeArea) * 0.28, 16, 30));
  };

  const isPtLang = () => (document.documentElement.lang || "").toLowerCase().startsWith("pt");
  const sugarDict = () => window.__i18n?.basket || {};
  const sugarWarningText = () => {
    const dict = sugarDict();
    if (dict.sugarWarning) return dict.sugarWarning;
    return isPtLang()
      ? "Calma aí! 5 cubos de açúcar no café já é açúcar demais... cuidado com a diabetes! ☕🍬"
      : "Easy there! 5 sugar cubes in your coffee is already too much... watch out for diabetes! ☕🍬";
  };
  const setSugarWarning = (active) => {
    if (!active) {
      if (sugarWarnActive && sugarToastEl) sugarToastEl.classList.remove("is-visible");
      sugarWarnActive = false;
      return;
    }
    if (!sugarToastEl) {
      sugarToastEl = document.createElement("div");
      sugarToastEl.className = "basket-sugar-warning";
      sugarToastEl.setAttribute("role", "status");
      sugarToastEl.setAttribute("aria-live", "polite");
      sugarToastEl.innerHTML =
        '<i class="fa-solid fa-cubes-stacked" aria-hidden="true"></i><span class="basket-sugar-text"></span>';
      document.body.appendChild(sugarToastEl);
    }
    const textEl = sugarToastEl.querySelector(".basket-sugar-text");
    const text = sugarWarningText();
    if (textEl && textEl.textContent !== text) textEl.textContent = text;
    if (!sugarWarnActive) {
      sugarToastEl.classList.add("is-visible");
      sugarWarnActive = true;
    }
  };

  const ensureSugarCounter = () => {
    if (sugarCounterEl && sugarCounterEl.isConnected) return sugarCounterEl;
    const wrap = document.querySelector(".pour-field-wrap.is-textarea");
    if (!wrap) return null;
    sugarCounterEl = document.createElement("div");
    sugarCounterEl.className = "basket-sugar-counter";
    sugarCounterEl.innerHTML =
      '<i class="fa-solid fa-cubes-stacked" aria-hidden="true"></i><span class="basket-sugar-counter-text"></span>';
    wrap.appendChild(sugarCounterEl);
    sugarCounterTextEl = sugarCounterEl.querySelector(".basket-sugar-counter-text");
    return sugarCounterEl;
  };
  const updateSugarCounter = (count, max = SUGAR_WARN_THRESHOLD) => {
    const el = ensureSugarCounter();
    if (!el || !sugarCounterTextEl) return;
    const dict = sugarDict();
    const tpl =
      dict.sugarCounter ||
      (isPtLang() ? "Açúcares: {count} / {max}" : "Sugar cubes: {count} / {max}");
    const text = tpl.replace("{count}", String(count)).replace("{max}", String(max));
    if (sugarCounterTextEl.textContent !== text) sugarCounterTextEl.textContent = text;
    el.classList.toggle("is-visible", count > 0);
    el.classList.toggle("is-full", count >= max);
  };

  const playSugarCelebration = () => {
    const wrap = document.querySelector(".pour-field-wrap.is-textarea");
    const wrapRect = wrap ? wrap.getBoundingClientRect() : null;
    const cx = wrapRect ? wrapRect.left + wrapRect.width * 0.5 : window.innerWidth * 0.5;
    const cy = wrapRect ? wrapRect.top + wrapRect.height * 0.5 : window.innerHeight * 0.5;

    if (!sugarCelebrationEl) {
      sugarCelebrationEl = document.createElement("div");
      sugarCelebrationEl.className = "basket-sugar-celebration";
      sugarCelebrationEl.innerHTML =
        '<div class="basket-confetti-layer" aria-hidden="true"></div><p class="basket-sugar-message" role="status" aria-live="polite"></p>';
      document.body.appendChild(sugarCelebrationEl);
    }
    const dict = sugarDict();
    const message =
      dict.sugarCelebration ||
      (isPtLang()
        ? "Parabéns, você encheu o recipiente de açúcar, cuidado com diabetes! Cuide de você."
        : "Congrats, you filled the container with sugar — watch out for diabetes! Take care of yourself.");
    const msgEl = sugarCelebrationEl.querySelector(".basket-sugar-message");
    if (msgEl.textContent !== message) msgEl.textContent = message;
    sugarCelebrationEl.style.setProperty("--cx", `${cx.toFixed(1)}px`);
    sugarCelebrationEl.style.setProperty("--cy", `${cy.toFixed(1)}px`);

    const layer = sugarCelebrationEl.querySelector(".basket-confetti-layer");
    layer.innerHTML = "";
    const colors = ["#C39B71", "#ffd98f", "#fff6ea", "#8a5a3b", "#ff8f7a"];
    // Four diagonal streams converging on the basket center.
    const diagonals = [Math.PI * 0.75, Math.PI * 0.25, Math.PI * 1.25, Math.PI * 1.75];
    for (let i = 0; i < 64; i++) {
      const piece = document.createElement("span");
      piece.className = "basket-confetti";
      const base = diagonals[i % diagonals.length];
      const angle = base + (Math.random() - 0.5) * 0.6;
      const dist = 0.5 + Math.random() * 0.34;
      piece.style.setProperty("--sx", `${(Math.cos(angle) * window.innerWidth * dist).toFixed(1)}px`);
      piece.style.setProperty("--sy", `${(Math.sin(angle) * window.innerHeight * dist).toFixed(1)}px`);
      piece.style.setProperty("--rot", `${Math.round((Math.random() - 0.5) * 1080)}deg`);
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = `${(Math.random() * 0.72).toFixed(2)}s`;
      layer.appendChild(piece);
    }

    sugarCelebrationEl.classList.remove("is-playing");
    void sugarCelebrationEl.offsetWidth;
    sugarCelebrationEl.classList.add("is-playing");
    clearTimeout(sugarCelebrationTimer);
    sugarCelebrationTimer = setTimeout(() => {
      sugarCelebrationEl.classList.remove("is-playing");
    }, 6800);
  };

  const updateSugarUI = (count, max = SUGAR_WARN_THRESHOLD) => {
    const dict = sugarDict();
    const counterLabel = dict.sugarCounterLabel;
    if (sugarCounterEl && counterLabel) sugarCounterEl.setAttribute("aria-label", counterLabel);

    updateSugarCounter(count, max);
    setSugarWarning(count >= SUGAR_WARN_THRESHOLD);

    // Edge-triggered: replay when the user drops below 5 and reaches 5 again.
    if (count >= SUGAR_WARN_THRESHOLD && lastSugarCount < SUGAR_WARN_THRESHOLD) {
      playSugarCelebration();
    }
    lastSugarCount = count;
  };

  const showRewindFlash = () => {
    if (!rewindFlashEl) {
      rewindFlashEl = document.createElement("div");
      rewindFlashEl.className = "basket-rewind-flash";
      rewindFlashEl.setAttribute("aria-hidden", "true");
      document.body.appendChild(rewindFlashEl);
    }
    rewindFlashEl.classList.remove("is-active");
    void rewindFlashEl.offsetWidth;
    rewindFlashEl.classList.add("is-active");
    setTimeout(() => rewindFlashEl?.classList.remove("is-active"), 1500);
  };

  const triggerBasketCollapse = (capacity) => {
    if (sugarCollapseLocked) return;
    const rect = getDocRect();
    const wrap = document.querySelector(".pour-field-wrap.is-textarea");
    if (!rect || !wrap) return;

    sugarCollapseLocked = true;
    window.__basketCollapsing = true;
    clearTimeout(sugarCelebrationTimer);
    sugarCelebrationEl?.classList.remove("is-playing");
    setSugarWarning(false);
    collapseDirection = capacity % 2 === 0 ? 1 : -1;
    wrap.classList.remove("collapse-left", "collapse-right");
    wrap.classList.add("is-basket-collapsing", collapseDirection > 0 ? "collapse-right" : "collapse-left");
    wrap.style.setProperty("--basket-collapse-dir", String(collapseDirection));

    // Ask the liquid renderer to blow the side wall open and drain fast.
    window.__messageBasket?.collapseBasket?.(collapseDirection);

    // Turn every basket body into a free projectile so it spills out with the
    // liquid and obeys the normal air/floor physics.
    for (const b of activeBlocks) {
      if (b.mode !== "basket" || b.fadingOut) continue;
      b.mode = "air";
      b.inBasketZone = false;
      b.px = rect.left + b.relX - b.w * 0.5;
      b.py = rect.top + b.relY - b.h * 0.5;
      b.vx = collapseDirection * (150 + Math.random() * 300) + (b.relX - rect.width * 0.5) * 1.2;
      b.vy = -120 - Math.random() * 240;
      b.spin = collapseDirection * (120 + Math.random() * 260);
      b.noReenterUntil = performance.now() + 6000;
      b.throwPower = 0;
    }

    clearTimeout(sugarCollapseTimer);
    sugarCollapseTimer = setTimeout(finishBasketCollapse, BASKET_COLLAPSE_HOLD_MS);
  };

  const finishBasketCollapse = () => {
    const wrap = document.querySelector(".pour-field-wrap.is-textarea");
    if (wrap) wrap.classList.add("is-time-rewinding");
    showRewindFlash();
    window.__messageBasket?.rewindBasket?.();

    // Freeze the spilled bodies and let CSS play the "tape rewind" effect.
    // Any drag that started while the liquid was spilling must be released
    // before its body is taken over by the reset animation.
    for (const b of activeBlocks) {
      b.cancelDrag?.();
      b.rewinding = true;
      b.mode = "rewind";
      b.el.classList.add("is-time-rewinding");
    }

    clearTimeout(sugarRewindTimer);
    sugarRewindTimer = setTimeout(() => {
      for (let i = activeBlocks.length - 1; i >= 0; i--) {
        const b = activeBlocks[i];
        b.el.classList.remove("is-time-rewinding");
        activeBlocks.splice(i, 1);
        recycleOrCleanup(b);
      }
      if (wrap) {
        wrap.classList.remove(
          "is-basket-collapsing",
          "collapse-left",
          "collapse-right",
          "is-time-rewinding"
        );
      }
      window.__basketCollapsing = false;
      window.__messageBasket?.resetBasket?.(true);
      reseedBelt();
      sugarCollapseLocked = false;
      lastSugarCount = 0;
      updateSugarUI(0);
      markBasketActivity(null);
    }, BASKET_REWIND_MS);
  };

  const makeItemEl = (def, extraClass = "") => {
    const el = document.createElement("div");
    el.className = "conveyor-item" + (def.isCoffee ? " is-coffee" : "") + (extraClass ? ` ${extraClass}` : "");
    el.title = def.label;
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", def.label);
    el.setAttribute("draggable", "false");
    el.addEventListener("dragstart", (e) => e.preventDefault());
    el.innerHTML = `<i class="${def.icon}"></i>${def.isCoffee ? '<span class="coffee-badge-tag">418</span>' : ""}`;
    return el;
  };

  const triggerCircusIris418 = (sourceRect) => {
    if (transitioning) return;
    transitioning = true;
    window.__coffeeDragging = false;
    document.documentElement.classList.remove("is-dragging-toy");
    document.body.classList.remove("is-dragging-toy");
    window.__messageBasket?.setHintVisible?.(false);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const maxR = Math.hypot(vw * 0.5, vh * 0.5) + 30;
    const targetSize = 54;

    const iris = document.createElement("div");
    iris.className = "coffee-iris-overlay";
    iris.style.background = `radial-gradient(circle at 50% 50%, transparent ${maxR}px, #000 ${maxR + 2}px)`;
    document.body.appendChild(iris);

    const cup = makeItemEl(ITEMS_DEF.find((d) => d.isCoffee), "coffee-iris-spotlight");
    cup.style.width = `${sourceRect.width}px`;
    cup.style.height = `${sourceRect.height}px`;
    cup.style.left = `${sourceRect.left}px`;
    cup.style.top = `${sourceRect.top}px`;
    cup.style.transform = "scale(1)";
    document.body.appendChild(cup);

    requestAnimationFrame(() => {
      cup.style.left = `${(vw - sourceRect.width) * 0.5}px`;
      cup.style.top = `${(vh - sourceRect.height) * 0.5}px`;
      cup.style.transform = "scale(1.85)";
    });

    const closeDuration = 520;
    const startT = performance.now();

    const animateClose = (now) => {
      const p = Math.min(1, (now - startT) / closeDuration);
      const ease = 1 - Math.pow(1 - p, 3);
      const r = maxR - (maxR - targetSize) * ease;
      iris.style.background = `radial-gradient(circle at 50% 50%, transparent ${r.toFixed(1)}px, #000 ${(r + 2).toFixed(1)}px)`;

      if (p < 1) {
        requestAnimationFrame(animateClose);
      } else {
        setTimeout(() => {
          const snapStart = performance.now();
          const snapDur = 190;
          cup.style.opacity = "0";
          const animateShut = (tNow) => {
            const sp = Math.min(1, (tNow - snapStart) / snapDur);
            const sr = targetSize * (1 - sp);
            iris.style.background = `radial-gradient(circle at 50% 50%, transparent ${sr.toFixed(1)}px, #000 ${(sr + 2).toFixed(1)}px)`;
            if (sp < 1) {
              requestAnimationFrame(animateShut);
            } else {
              iris.style.background = "#000";
              try {
                sessionStorage.setItem("iris418", "1");
              } catch {}
              window.location.href = "/418.html";
            }
          };
          requestAnimationFrame(animateShut);
        }, 210);
      }
    };
    requestAnimationFrame(animateClose);
  };

  // --- Belt Items & Randomized Non-Overlapping Queue ---
  const shuffled = [...ITEMS_DEF].sort(() => Math.random() - 0.5);
  const gap0 = getMinGap();

  const items = shuffled.map((def, i) => {
    const el = makeItemEl(def);
    track.appendChild(el);
    return {
      def,
      el,
      x: -74 - i * (gap0 + Math.random() * 24),
      onBelt: true,
    };
  });

  const initialCount = Math.max(6, Math.min(10, Math.floor(beltWidth / gap0)));
  let seedX = 28 + Math.random() * 24;
  for (let i = 0; i < items.length; i++) {
    if (i < initialCount) {
      items[i].x = seedX;
      seedX += gap0 + Math.random() * 28;
    } else {
      const leftmost = Math.min(...items.slice(0, i).map((it) => it.x));
      items[i].x = Math.min(-72, leftmost - (gap0 + Math.random() * 32));
    }
    items[i].el.style.transform = `translate3d(${items[i].x.toFixed(1)}px, 0, 0)`;
  }

  const waitingQueue = [];

  const placeAtBeltStart = (item) => {
    const gap = getMinGap();
    let minX = 0;
    let hasActive = false;
    for (const other of items) {
      if (other !== item && other.onBelt) {
        if (!hasActive || other.x < minX) {
          minX = other.x;
          hasActive = true;
        }
      }
    }
    const extraJitter = Math.random() * 34;
    item.x = hasActive ? Math.min(-70, minX - (gap + extraJitter)) : -70;
    item.onBelt = true;
    item.el.classList.remove("is-held");
    item.el.style.transform = `translate3d(${item.x.toFixed(1)}px, 0, 0)`;
  };

  // After a mass recycle (basket collapse reset) every block is queued far to
  // the left, which would leave the belt empty for a long time. Re-seed the
  // visible part of the belt so the loop starts fresh immediately.
  const reseedBelt = () => {
    const onBelt = items.filter((it) => it.onBelt);
    if (!onBelt.length) return;
    const gap = getMinGap();
    const visibleCount = Math.max(6, Math.min(10, Math.floor(beltWidth / gap)));
    let nextX = 28 + Math.random() * 24;
    let leftmost = 0;
    onBelt.forEach((item, i) => {
      if (i < visibleCount) {
        item.x = nextX;
        nextX += gap + Math.random() * 28;
        leftmost = Math.min(leftmost, item.x);
      } else {
        item.x = Math.min(-72, leftmost - (gap + Math.random() * 30));
        leftmost = item.x;
      }
      item.el.classList.remove("is-held");
      item.el.style.transform = `translate3d(${item.x.toFixed(1)}px, 0, 0)`;
    });
  };

  const recycleOrCleanup = (b) => {
    b.el.remove();
    if (b.isExternal) {
      b.onRemove?.();
    } else if (b.item) {
      b.item.onBelt = false;
      waitingQueue.push(b.item);
      const pickIdx = Math.floor(Math.random() * waitingQueue.length);
      const nextItem = waitingQueue.splice(pickIdx, 1)[0];
      placeAtBeltStart(nextItem);
    }
  };

  // Active detached projectiles:
  // mode: "drag" | "air" | "basket"
  const activeBlocks = [];
  const activePairs = new Set();

  const hookLiquidReset = () => {
    if (window.__messageBasket?.onFillChange) {
      window.__messageBasket.onFillChange(() => {
        markBasketActivity(null);
      });
    } else {
      setTimeout(hookLiquidReset, 120);
    }
  };
  hookLiquidReset();

  const enterBasket = (b, rect, vxInit = 0, vyInit = 0, opts = {}) => {
    const w = b.w;
    const h = b.h;
    const r = b.radius || BLOCK_RADIUS;
    const dampX = opts.fromInsideDrag ? 0.82 : 0.54;
    const dampY = opts.fromInsideDrag ? 0.82 : 0.55;

    b.mode = "basket";
    b.inBasketZone = true;
    b.relX = Math.max(r + 4, Math.min(rect.width - r - 4, (b.px + w * 0.5) - rect.left));
    b.relY = Math.max(r + 2, Math.min(rect.height - r - 4, (b.py + h * 0.5) - rect.top));
    b.vx = vxInit * dampX;
    b.vy = vyInit * dampY;
    b.throwPower = opts.fromInsideDrag ? Math.hypot(vxInit, vyInit) : Math.hypot(vxInit, vyInit) * 0.65;
    b.preferredVx = b.vx;
    b.maxDepth = 0;
    b.poppedAtSurface = false;
    b.ejectedOut = false;
    b.fadingOut = false;
    b.fadeAlpha = 1;
    b.el.style.opacity = "1";
    markBasketActivity(b);
    window.__messageBasket?.autoUnlockPhysicsPanel?.();

    const fill = window.__messageBasket?.getFill?.() || 0;
    if (fill > 0.05) {
      const surfaceY = window.__messageBasket.getSurfaceY();
      const maxSubmersion = Math.max(46, rect.bottom - r - surfaceY);
      const cy = rect.top + b.relY;
      if (cy > surfaceY) {
        b.maxDepth = Math.min(1, (cy - surfaceY) / maxSubmersion);
      }
    }
  };

  /**
   * Constrain dragged block center against the U-shaped basket walls:
   * - Inside (`inside === true`): bounded left/right/bottom, free out open top.
   * - Outside (`inside === false`): blocked across left/right/bottom walls;
   *   may only enter down through open top rim.
   * Returns the resolved center and the resulting inside/outside ownership.
   * Pure: the caller decides which position's ownership to persist.
   */
  const constrainDragCenterAt = (r, inside, prevCX, prevCY, rawCX, rawCY, bRect) => {
    if (!bRect) return { cx: rawCX, cy: rawCY, inside };
    const pad = 3;
    const leftLine = bRect.left;
    const rightLine = bRect.right;
    const topLine = bRect.top;
    const bottomLine = bRect.bottom;
    const leftWall = leftLine - r - pad;
    const rightWall = rightLine + r + pad;
    const bottomWall = bottomLine + r + pad;
    const insideLeft = leftLine + r + 4;
    const insideRight = rightLine - r - 4;
    const insideBottom = bottomLine - r - 4;
    // A circle clears a rim corner only when its center is at least one radius
    // inside the opening, so require that for a clean drop.
    const rimPad = r + 2;

    if (inside) {
      const cx = clamp(rawCX, insideLeft, insideRight);
      const cy = Math.min(insideBottom, rawCY);
      if (cy < topLine - r * 0.35) {
        inside = false;
      } else {
        return { cx, cy, inside: true };
      }
    }

    // Drop in only through the open top rim, while actually descending and
    // clear of both rim corners. A horizontal slide below the rim must not
    // slip through the side wall.
    if (
      rawCY > prevCY + 0.5 &&
      prevCY <= topLine + r * 0.45 &&
      rawCY > topLine &&
      rawCX >= leftLine + rimPad &&
      rawCX <= rightLine - rimPad
    ) {
      inside = true;
      return {
        cx: clamp(rawCX, insideLeft, insideRight),
        cy: Math.min(insideBottom, rawCY),
        inside: true,
      };
    }

    // The basket is a local obstacle. If neither the previous nor the raw
    // point is near it, follow the pointer freely. Using the min/max bounds
    // also catches a fast drag whose path jumps across the basket.
    const reach = r * 2 + 18;
    const nearX =
      Math.min(prevCX, rawCX) < rightWall + reach &&
      Math.max(prevCX, rawCX) > leftWall - reach;
    const nearY =
      Math.min(prevCY, rawCY) < bottomWall + reach &&
      Math.max(prevCY, rawCY) > topLine - reach;
    if (!nearX || !nearY) return { cx: rawCX, cy: rawCY };

    let cx = rawCX;
    let cy = rawCY;

    // Clamp a coordinate that landed inside a forbidden band. The previous
    // position decides which side the object came from. A center placed exactly
    // on the line is pushed to the outside of that wall (there is no history
    // that would justify letting it through). This is a local nudge, never a
    // jump across the basket.
    const resolveSide = (prev, line, low, high, exact) => {
      if (prev < line) return low;
      if (prev > line) return high;
      // Exactly on the line: push to the outside of the wall. There is no
      // history to justify letting it through from that ambiguous position.
      return exact;
    };

    // Side walls now have real thickness: a circle may not be centered inside
    // [line - r - pad, line + r + pad]. This is what stops a block/ball placed
    // exactly on the wall line from slipping through to the other side.
    //
    // The straight band only applies beside the basket (above the base line).
    // Below the base line the wall is gone, but its rounded bottom corner still
    // extends one radius down; there we only block a crossing of the vertical
    // line. This closes the bottom corners without nudge-locking objects that
    // are already sliding under the basket.
    const sideSpan = cy > topLine && cy < bottomLine;
    const cornerSpan = cy >= bottomLine && cy < bottomWall;
    if (sideSpan || cornerSpan) {
      // Beside the basket the side wall band tips the body to the side its
      // center is already on: a descent with most of the circle over the
      // opening falls in (inside edge), while a body on the outside edge stays
      // outside. Through the rounded bottom corner the wall is always resolved
      // to the outside, so an outside body cannot cut the corner inward.
      const leftLow = leftWall;
      const leftHigh = leftLine + r + pad;
      const crossLeft =
        (prevCX <= leftLine && cx > leftLine) ||
        (prevCX >= leftLine && cx < leftLine);
      if (crossLeft || (sideSpan && cx > leftLow && cx < leftHigh)) {
        cx = sideSpan
          ? resolveSide(prevCX, leftLine, leftLow, leftHigh, leftLow)
          : leftLow;
      }

      const rightLow = rightLine - r - pad;
      const rightHigh = rightWall;
      const crossRight =
        (prevCX >= rightLine && cx < rightLine) ||
        (prevCX <= rightLine && cx > rightLine);
      if (crossRight || (sideSpan && cx > rightLow && cx < rightHigh)) {
        cx = sideSpan
          ? resolveSide(prevCX, rightLine, rightLow, rightHigh, rightHigh)
          : rightHigh;
      }
    }

    // The base is solid only for a body that was already within the basket's
    // width and below the rim. A body above the rim, or outside the side
    // walls, must not be pushed *into* the basket by a fast diagonal pointer
    // jump across the base line; it belongs outside/under the basket instead.
    const prevInWidth = prevCX >= leftLine && prevCX <= rightLine;
    if (cx >= leftLine && cx <= rightLine && prevInWidth && prevCY > topLine) {
      const baseLow = bottomLine - r - pad;
      const baseHigh = bottomWall;
      const inBaseZone =
        (prevCY >= bottomLine && cy < bottomLine) ||
        (prevCY <= bottomLine && cy > bottomLine) ||
        (cy > baseLow && cy < baseHigh);
      // A body under the basket near a bottom corner slides around the rounded
      // corner instead of staying pinned to the base. Keep it below the base
      // while its center is still within the basket width, push it out to the
      // side wall, and only then let it rise. Without this the block ran along
      // the bottom, reached the corner and hit an invisible wall.
      const nearLeftCorner = cx <= leftLine + r + pad;
      const nearRightCorner = cx >= rightLine - r - pad;
      if (inBaseZone && (nearLeftCorner || nearRightCorner)) {
        cx = nearLeftCorner ? leftWall : rightWall;
        cy = baseHigh;
      } else if (inBaseZone) {
        cy = resolveSide(prevCY, bottomLine, baseLow, baseHigh, baseHigh);
      }
    }

    // Rounded corner caps are applied last so the tips always win over the
    // straight wall math. Only the caps are solid across the opening; the top
    // stays open and a vertical drag through the middle of the rim is free.
    const tipPad = r + 2;
    for (const tip of [
      { x: leftLine, y: topLine },
      { x: rightLine, y: topLine },
      { x: leftLine, y: bottomLine },
      { x: rightLine, y: bottomLine },
    ]) {
      const dx = cx - tip.x;
      const dy = cy - tip.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001 && dist < tipPad) {
        const nx = dx / dist;
        const ny = dy / dist;
        cx = tip.x + nx * tipPad;
        cy = tip.y + ny * tipPad;
      }
    }

    // If the resolved center is inside the opening, own it as a basket body so
    // buoyancy and the inner walls take over. The solid walls above guarantee
    // this can only happen by coming over the open top.
    if (cx > leftLine && cx < rightLine && cy > topLine && cy < bottomLine) {
      inside = true;
      cx = clamp(cx, insideLeft, insideRight);
      cy = Math.min(cy, insideBottom);
    } else {
      inside = false;
    }

    return { cx, cy, inside };
  };

  const attachDragBehavior = (b) => {
    const proj = b.el;

    const removeBlock = () => {
      const idx = activeBlocks.indexOf(b);
      if (idx !== -1) activeBlocks.splice(idx, 1);
      recycleOrCleanup(b);
    };

    const beginDrag = (evDown) => {
      if (transitioning || b.fadingOut) return;
      evDown.preventDefault();
      evDown.stopPropagation();

      const rect = getDocRect();
      if (b.mode === "basket") {
        if (rect) {
          b.px = rect.left + b.relX - b.w * 0.5;
          b.py = rect.top + b.relY - b.h * 0.5;
        }
        b.inBasketZone = true;
      } else {
        const cx = b.px + b.w * 0.5;
        const cy = b.py + b.h * 0.5;
        b.inBasketZone = !!(rect && cx > rect.left && cx < rect.right && cy > rect.top && cy < rect.bottom);
      }

      b.mode = "drag";
      b.poppedAtSurface = false;
      b.ejectedOut = false;
      b.isMagnetLagging = false;
      b.dragBaseRot = b.rot;
      b.dragTilt = 0;
      markBasketActivity(b);
      proj.classList.add("is-held-air");
      window.__coffeeDragging = true;
      document.documentElement.classList.add("is-dragging-toy");
      document.body.classList.add("is-dragging-toy");
      window.__messageBasket?.setHintVisible?.(true);

      const offsetX = evDown.clientX + getScrollX() - b.px;
      const offsetY = evDown.clientY + getScrollY() - b.py;
      b.dragGrabDX = evDown.clientX - (b.px - getScrollX());
      b.dragGrabDY = evDown.clientY - (b.py - getScrollY());
      b.dragPointerX = evDown.clientX;
      b.dragPointerY = evDown.clientY;
      b.dragRawCX = evDown.clientX + getScrollX() - offsetX + b.w * 0.5;
      b.dragRawCY = evDown.clientY + getScrollY() - offsetY + b.h * 0.5;
      b.dragLastRawCX = b.dragRawCX;
      b.dragLastRawCY = b.dragRawCY;
      b.dragLastTargetCX = b.dragRawCX;
      b.dragLastTargetCY = b.dragRawCY;
      b.dragVx = 0;
      b.dragVy = 0;

      let vx = 0;
      let vy = 0;
      let lastX = evDown.clientX;
      let lastY = evDown.clientY;
      let lastT = performance.now();
      let movedDist = 0;
      let finished = false;
      let holdTimer = null;

      applyBodyTransform(b, b.rot, b.holdScale || 1.12);

      const cleanupListeners = () => {
        clearTimeout(holdTimer);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        window.__coffeeDragging = false;
        document.documentElement.classList.remove("is-dragging-toy");
        document.body.classList.remove("is-dragging-toy");
        proj.classList.remove("is-held-air");
        window.__messageBasket?.setHintVisible?.(false);
        b.cancelDrag = null;
      };

      // Called by the basket reset when it needs to take ownership of a body
      // that is still being held (e.g. the user grabbed a spilling block).
      b.cancelDrag = () => {
        if (finished) return;
        finished = true;
        cleanupListeners();
      };

      const activateCoffee = () => {
        if (finished || transitioning) return;
        finished = true;
        cleanupListeners();
        const curRect = proj.getBoundingClientRect();
        removeBlock();
        triggerCircusIris418(curRect);
      };

      if (!b.isExternal && b.item?.def?.isCoffee) {
        holdTimer = setTimeout(() => {
          if (!finished && movedDist < 36) {
            activateCoffee();
          }
        }, 420);
      }

      const onMove = (ev) => {
        if (finished) return;
        const now = performance.now();
        const dt = Math.max(0.008, (now - lastT) / 1000);
        const dx = ev.clientX - lastX;
        const dy = ev.clientY - lastY;
        movedDist += Math.hypot(dx, dy);

        vx = vx * 0.35 + (dx / dt) * 0.65;
        vy = vy * 0.35 + (dy / dt) * 0.65;

        b.dragVx = vx;
        b.dragVy = vy;
        b.dragPointerX = ev.clientX;
        b.dragPointerY = ev.clientY;
        b.dragRawCX = ev.clientX + getScrollX() - offsetX + b.w * 0.5;
        b.dragRawCY = ev.clientY + getScrollY() - offsetY + b.h * 0.5;

        lastX = ev.clientX;
        lastY = ev.clientY;
        lastT = now;
      };

      const onUp = () => {
        if (finished) return;
        finished = true;
        cleanupListeners();

        const bRect = getDocRect();

        // Tap / click without throwing
        if (movedDist < 14) {
          if (!b.isExternal && b.item?.def?.isCoffee) {
            const curRect = proj.getBoundingClientRect();
            removeBlock();
            triggerCircusIris418(curRect);
            return;
          }
          if (b.inBasketZone && bRect) {
            enterBasket(b, bRect, (Math.random() - 0.5) * 80, -140, { fromInsideDrag: true });
          } else {
            b.mode = "air";
            b.vx = (Math.random() - 0.5) * 90;
            b.vy = -220;
            b.spin = (Math.random() - 0.5) * 240;
          }
          return;
        }

        if (b.inBasketZone && bRect) {
          enterBasket(b, bRect, vx, vy, { fromInsideDrag: true });
          return;
        }

        // Launched from outside into air projectile mode
        b.mode = "air";
        b.vx = vx;
        b.vy = vy;
        b.throwPower = Math.hypot(vx, vy);
        b.preferredVx = vx;
        b.spin = Math.max(-520, Math.min(520, vx * 0.4 + (Math.random() - 0.5) * 180));
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    };

    proj.addEventListener("pointerdown", beginDrag);
    return beginDrag;
  };

  const spawnInteractiveBlock = (item, startEvent, initialRect) => {
    const proj = makeItemEl(item.def, "conveyor-projectile");
    proj.style.width = `${initialRect.width}px`;
    proj.style.height = `${initialRect.height}px`;
    document.body.appendChild(proj);

    const b = {
      uid: nextBlockUid++,
      item,
      isExternal: false,
      holdScale: 1.12,
      onRemove: null,
      el: proj,
      w: initialRect.width,
      h: initialRect.height,
      radius: BLOCK_RADIUS,
      px: initialRect.left + getScrollX(),
      py: initialRect.top + getScrollY(),
      relX: 0,
      relY: 0,
      vx: 0,
      vy: 0,
      rot: 0,
      spin: 0,
      mode: "drag",
      inBasketZone: false,
      isMagnetLagging: false,
      dragBaseRot: 0,
      dragTilt: 0,
      dragRawCX: initialRect.left + getScrollX() + initialRect.width * 0.5,
      dragRawCY: initialRect.top + getScrollY() + initialRect.height * 0.5,
      dragVx: 0,
      dragVy: 0,
      lastTouchedAt: performance.now(),
      maxDepth: 0,
      throwPower: 0,
      preferredVx: 0,
      poppedAtSurface: false,
      ejectedOut: false,
      noReenterUntil: 0,
      seed: Math.random() * Math.PI * 2,
      fadingOut: false,
      fadeAlpha: 1,
    };
    activeBlocks.push(b);

    const beginDrag = attachDragBehavior(b);
    beginDrag(startEvent);
  };

  // A belt item that is hit by a flying/held body stops following the belt and
  // becomes a normal free projectile. The belt immediately queues a fresh item
  // to replace it, so the conveyor never runs dry.
  const detachBeltItem = (item, cx, cy, vx, vy, spin = 0) => {
    if (!item || !item.onBelt) return null;
    item.onBelt = false;
    item.el.classList.add("is-held");
    const w = item.el.offsetWidth || 48;
    const h = item.el.offsetHeight || 48;
    const proj = makeItemEl(item.def, "conveyor-projectile");
    proj.style.width = `${w}px`;
    proj.style.height = `${h}px`;
    document.body.appendChild(proj);

    const b = {
      uid: nextBlockUid++,
      item,
      isExternal: false,
      holdScale: 1.12,
      onRemove: null,
      el: proj,
      w,
      h,
      radius: BLOCK_RADIUS,
      px: cx - w * 0.5,
      py: cy - h * 0.5,
      relX: 0,
      relY: 0,
      vx,
      vy,
      rot: 0,
      spin,
      mode: "air",
      inBasketZone: false,
      isMagnetLagging: false,
      dragBaseRot: 0,
      dragTilt: 0,
      dragRawCX: cx,
      dragRawCY: cy,
      dragVx: 0,
      dragVy: 0,
      lastTouchedAt: performance.now(),
      maxDepth: 0,
      throwPower: Math.hypot(vx, vy),
      preferredVx: vx,
      poppedAtSurface: false,
      ejectedOut: false,
      noReenterUntil: 0,
      seed: Math.random() * Math.PI * 2,
      fadingOut: false,
      fadeAlpha: 1,
    };
    activeBlocks.push(b);
    attachDragBehavior(b);
    spawnBeltReplacement();
    applyBodyTransform(b);
    return b;
  };

  // Expose adoption bridge so Profile Mascot balls from script.js seamlessly enter the basket!
  window.__messageBasketPhysics = {
    adoptExternal: ({ el, vx, vy, rot, spin, size = 80, onRemove, mode = "basket" }) => {
      const bRect = getDocRect();
      const isFree = mode === "air";
      if (transitioning || (!isFree && !bRect)) return false;
      if (!el.parentNode) document.body.appendChild(el);
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      const curRect = el.getBoundingClientRect();
      const cx = curRect.left + curRect.width * 0.5 + getScrollX();
      const cy = curRect.top + curRect.height * 0.5 + getScrollY();
      el.style.left = "0px";
      el.style.top = "0px";
      const r = size * 0.5;

      const b = {
        uid: nextBlockUid++,
        item: null,
        isExternal: true,
        holdScale: 1,
        onRemove: onRemove || null,
        el,
        w: size,
        h: size,
        radius: r,
        px: cx - r,
        py: cy - r,
        relX: 0,
        relY: 0,
        vx: vx || 0,
        vy: vy || 0,
        rot: rot || 0,
        spin: spin || 0,
        mode: isFree ? "air" : "basket",
        inBasketZone: !isFree,
        isMagnetLagging: false,
        dragBaseRot: rot || 0,
        dragTilt: 0,
        dragRawCX: cx,
        dragRawCY: cy,
        dragVx: 0,
        dragVy: 0,
        lastTouchedAt: performance.now(),
        maxDepth: 0,
        throwPower: Math.hypot(vx || 0, vy || 0),
        preferredVx: vx || 0,
        poppedAtSurface: false,
        ejectedOut: false,
        noReenterUntil: 0,
        seed: Math.random() * Math.PI * 2,
        fadingOut: false,
        fadeAlpha: 1,
      };
      activeBlocks.push(b);
      attachDragBehavior(b);
      if (isFree) {
        markBasketActivity(b);
      } else {
        enterBasket(b, bRect, vx || 0, vy || 0, { fromHoopDrop: true });
      }
      return true;
    },

    // Start a fully shared drag interaction for an external body (the profile
    // mascot ball). It immediately gets the same wall/floor/air/basket
    // collisions as conveyor blocks, including collisions while it is held.
    startExternalDrag: ({ el, size = 80, event, onRemove }) => {
      if (transitioning || !event) return false;
      const bRect = getDocRect();
      if (!el.parentNode) document.body.appendChild(el);
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      // Read the screen position before switching to transform-only rendering.
      const curRect = el.getBoundingClientRect();
      const cx = curRect.left + curRect.width * 0.5 + getScrollX();
      const cy = curRect.top + curRect.height * 0.5 + getScrollY();
      el.style.left = "0px";
      el.style.top = "0px";
      const r = size * 0.5;
      const b = {
        uid: nextBlockUid++,
        item: null,
        isExternal: true,
        holdScale: 1,
        onRemove: onRemove || null,
        el,
        w: size,
        h: size,
        radius: r,
        px: cx - r,
        py: cy - r,
        relX: 0,
        relY: 0,
        vx: 0,
        vy: 0,
        rot: 0,
        spin: 0,
        mode: "air",
        inBasketZone: !!(bRect && cx > bRect.left && cx < bRect.right && cy > bRect.top && cy < bRect.bottom),
        isMagnetLagging: false,
        dragBaseRot: 0,
        dragTilt: 0,
        dragRawCX: cx,
        dragRawCY: cy,
        dragVx: 0,
        dragVy: 0,
        lastTouchedAt: performance.now(),
        maxDepth: 0,
        throwPower: 0,
        preferredVx: 0,
        poppedAtSurface: false,
        ejectedOut: false,
        noReenterUntil: 0,
        seed: Math.random() * Math.PI * 2,
        fadingOut: false,
        fadeAlpha: 1,
      };
      activeBlocks.push(b);
      const beginDrag = attachDragBehavior(b);
      beginDrag(event);
      return true;
    },
  };

  const beltSugarDefs = ITEMS_DEF.filter((d) => !d.isCoffee);

  const spawnBeltReplacement = () => {
    // The basket can hold far more cubes than the original 12 belt items, so
    // the belt keeps producing fresh blocks. This makes the sugar capacity
    // reachable without ever running out of things to throw.
    if (items.length >= MAX_BELT_ITEMS) return;
    const def = beltSugarDefs[Math.floor(Math.random() * beltSugarDefs.length)];
    const el = makeItemEl(def);
    track.appendChild(el);
    const item = { def, el, x: 0, onBelt: false };
    items.push(item);
    bindBeltItem(item);
    placeAtBeltStart(item);
  };

  const bindBeltItem = (item) => {
    item.el.addEventListener("pointerdown", (e) => {
      if (!item.onBelt || transitioning) return;
      item.onBelt = false;
      item.el.classList.add("is-held");
      const rect = item.el.getBoundingClientRect();
      spawnInteractiveBlock(item, e, rect);
      spawnBeltReplacement();
    });
  };

  items.forEach(bindBeltItem);

  window.addEventListener("resize", () => {
    beltWidth = conveyor.clientWidth || window.innerWidth;
  });

  // --- Unified 60fps Loop: Conveyor Belt + Smooth Magnet Drag + Air + Basket Physics ---
  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;

    if (!transitioning) {
      // 1. Conveyor belt movement
      for (const item of items) {
        if (!item.onBelt) continue;
        item.x += BELT_SPEED * dt;
        if (item.x > beltWidth + 90) {
          item.onBelt = false;
          waitingQueue.push(item);
          const pickIdx = Math.floor(Math.random() * waitingQueue.length);
          const nextItem = waitingQueue.splice(pickIdx, 1)[0];
          placeAtBeltStart(nextItem);
          continue;
        }
        item.el.style.transform = `translate3d(${item.x.toFixed(1)}px, 0, 0)`;
      }

      const anyDragging = activeBlocks.some((blk) => blk.mode === "drag");
      if (anyDragging) {
        markBasketActivity(null, now);
      }

      const bRect = getDocRect();
      const bFill = window.__messageBasket?.getFill?.() || 0;
      const bSurfaceY = bRect ? bRect.top + bRect.height * (1 - bFill) : 0;
      const phys = getPhys();
      const gScale = phys.gravityScale;
      const bScale = phys.buoyancyScale;
      const bounceVal = phys.bounceScale;

      // Belt items are DOM nodes, not active bodies, until something hits
      // them. Read the belt origin once per frame and sweep the incoming body
      // against every item so a fast drag cannot skip over them either.
      const beltRectNow = track.getBoundingClientRect();
      const beltLeftDoc = beltRectNow.left + getScrollX();
      const beltTopDoc = beltRectNow.top + getScrollY() + 8;
      const beltTargets = items.filter((it) => it.onBelt);
      const collideBeltAt = (cx, cy, r, vx, vy, prevCX = cx, prevCY = cy) => {
        for (const it of beltTargets) {
          if (!it.onBelt) continue;
          const iw = it.def.isCoffee ? 54 : 48;
          const icx = beltLeftDoc + it.x + iw * 0.5;
          const icy = beltTopDoc + 24;
          const minD = r + BLOCK_RADIUS;
          let bx = cx;
          let by = cy;
          let best = Math.hypot(icx - cx, icy - cy);
          const segX = cx - prevCX;
          const segY = cy - prevCY;
          const seg2 = segX * segX + segY * segY;
          if (seg2 > 0.0001) {
            const t = clamp(
              ((icx - prevCX) * segX + (icy - prevCY) * segY) / seg2,
              0,
              1
            );
            const qx = prevCX + segX * t;
            const qy = prevCY + segY * t;
            const qd = Math.hypot(icx - qx, icy - qy);
            if (qd < best) {
              best = qd;
              bx = qx;
              by = qy;
            }
          }
          if (best >= minD) continue;
          let nx = best > 0.001 ? (icx - bx) / best : 0;
          let ny = best > 0.001 ? (icy - by) / best : -1;
          const speed = Math.min(760, Math.hypot(vx, vy));
          const kick = Math.max(90, speed * 0.5);
          detachBeltItem(
            it,
            icx,
            icy,
            vx * 0.75 + nx * kick,
            vy * 0.75 + ny * kick,
            vx * 0.12 + (Math.random() - 0.5) * 160
          );
        }
      };

      // 2. Update dragged blocks (magnetic corner glide), air projectiles & basket blocks
      for (let i = activeBlocks.length - 1; i >= 0; i--) {
        const b = activeBlocks[i];
        const r = b.radius || BLOCK_RADIUS;

        // The reset animation owns the transform while it is playing.
        if (b.rewinding) continue;

        // Staggered fade-out for anything resting in the basket or on the floor.
        if ((b.mode === "basket" || b.mode === "floor") && b.fadingOut) {
          b.fadeAlpha -= dt * 3.0;
          if (b.fadeAlpha <= 0) {
            activeBlocks.splice(i, 1);
            recycleOrCleanup(b);
            continue;
          }
          b.el.style.opacity = b.fadeAlpha.toFixed(2);
          const scale = Math.max(0.2, b.fadeAlpha).toFixed(2);
          if (b.mode === "basket" && bRect) {
            const wx = bRect.left + b.relX - b.w * 0.5;
            const wy = bRect.top + b.relY - b.h * 0.5;
            applyWorldTransform(b, wx, wy, b.rot, scale);
          } else {
            applyBodyTransform(b, b.rot, scale);
          }
          continue;
        }

        if (b.mode === "drag") {
          const curCX = b.px + b.w * 0.5;
          const curCY = b.py + b.h * 0.5;
          // Remember where the kinematic body was before this frame so the
          // collision pass can sweep its whole path, not just its endpoint.
          b.dragPrevCX = curCX;
          b.dragPrevCY = curCY;
          const prevRawCX = b.dragLastRawCX != null ? b.dragLastRawCX : b.dragRawCX;
          const prevRawCY = b.dragLastRawCY != null ? b.dragLastRawCY : b.dragRawCY;

          // Recompute from the last pointer position every frame. This keeps the
          // body under the cursor even when the wheel scrolls the page while
          // the pointer itself does not move.
          if (b.dragPointerX != null && b.dragGrabDX != null) {
            const sxDrag = getScrollX();
            const syDrag = getScrollY();
            b.dragRawCX = b.dragPointerX + sxDrag - b.dragGrabDX + b.w * 0.5;
            b.dragRawCY = b.dragPointerY + syDrag - b.dragGrabDY + b.h * 0.5;
          }
          b.dragLastRawCX = b.dragRawCX;
          b.dragLastRawCY = b.dragRawCY;

          // Constrain the pointer target against the basket walls, then apply
          // the shared magnetic follow used by blocks and the mascot ball.
          const zoneBefore = b.inBasketZone;
          const nextPos = constrainDragCenterAt(
            b.radius || BLOCK_RADIUS,
            zoneBefore,
            curCX,
            curCY,
            b.dragRawCX,
            b.dragRawCY,
            bRect
          );
          let targetCX = nextPos.cx;
          let targetCY = nextPos.cy;

          const prevTargetCX =
            b.dragLastTargetCX != null ? b.dragLastTargetCX : curCX;
          const prevTargetCY =
            b.dragLastTargetCY != null ? b.dragLastTargetCY : curCY;
          const pointerDX = b.dragRawCX - prevRawCX;
          const pointerDY = b.dragRawCY - prevRawCY;
          const expectedCX = prevTargetCX + pointerDX;
          const expectedCY = prevTargetCY + pointerDY;
          // Detect a genuine constraint release by comparing the constrained
          // target's movement with the pointer's own movement. A wall that is
          // holding the body moves the target by at most the pointer's
          // tangential motion, while a release makes the target jump farther
          // than the pointer moved. Comparing with the body position instead
          // made fast drags look like releases and dropped them into a slow
          // catch-up path, so the body fell farther and farther behind.
          const targetMove = Math.hypot(
            targetCX - prevTargetCX,
            targetCY - prevTargetCY
          );
          const pointerMove = Math.hypot(pointerDX, pointerDY);
          if (targetMove > pointerMove + 24) {
            // Ease only the constraint-induced jump. The pointer component is
            // still applied immediately, so fast drags stay responsive.
            const ease = 1 - Math.exp(-dt * 30);
            let stepX = (targetCX - expectedCX) * ease;
            let stepY = (targetCY - expectedCY) * ease;
            const stepLen = Math.hypot(stepX, stepY);
            // Hard per-frame cap so a released wall never produces a visible
            // teleport, even on a slow/uneven frame.
            const maxStep = Math.min(2200 * dt, 16);
            if (stepLen > maxStep) {
              const k = maxStep / stepLen;
              stepX *= k;
              stepY *= k;
            }
            targetCX = expectedCX + stepX;
            targetCY = expectedCY + stepY;
          }
          // Persist the *effective* target, so a multi-frame release ease keeps
          // its remaining correction instead of snapping on the next frame.
          b.dragLastTargetCX = targetCX;
          b.dragLastTargetCY = targetCY;

          // Apply the pointer's own movement immediately, then ease only the
          // constraint-induced remainder. A trailing spring made the body keep
          // moving the old way when the pointer reversed: the cursor had to
          // catch up to the trail before the body turned around.
          let stepX = pointerDX;
          let stepY = pointerDY;
          const corrX = targetCX - (curCX + stepX);
          const corrY = targetCY - (curCY + stepY);
          if (Math.hypot(corrX, corrY) > 0.5) {
            const ease = 1 - Math.exp(-dt * 30);
            stepX += corrX * ease;
            stepY += corrY * ease;
          }
          targetCX = curCX + stepX;
          targetCY = curCY + stepY;

          // Screen side walls and footer floor also apply while dragging, and
          // the fixed header is the top boundary of the playfield.
          const sx = getScrollX();
          targetCX = clamp(targetCX, sx + b.w * 0.5 + 2, sx + window.innerWidth - b.w * 0.5 - 2);
          targetCY = Math.min(targetCY, getFloorDocY() - b.h * 0.5);
          targetCY = Math.max(targetCY, getHeaderDocBottom() + b.h * 0.5);

          // Constrain the *body's* final position too, from its own previous
          // position. The magnetic trail can otherwise leave the body a few
          // pixels inside a wall band even when the target is outside, and a
          // long diagonal step can cut the bottom corner. Re-resolving here
          // makes the held body slide around the wall instead of through it.
          const bodyPos = constrainDragCenterAt(
            b.radius || BLOCK_RADIUS,
            zoneBefore,
            curCX,
            curCY,
            targetCX,
            targetCY,
            bRect
          );
          b.inBasketZone = bodyPos.inside;
          targetCX = bodyPos.cx;
          targetCY = bodyPos.cy;

          // While a wall pins the body, the eased target can run ahead of it.
          // Cap the catch-up to a little more than the pointer's own movement
          // so a release slides out smoothly instead of snapping many pixels in
          // one frame. Fast free drags are unaffected (the body is already
          // within the small magnetic trail).
          const capDX = targetCX - curCX;
          const capDY = targetCY - curCY;
          const capDist = Math.hypot(capDX, capDY);
          const maxBodyStep = pointerMove + 16;
          if (capDist > maxBodyStep) {
            const k = maxBodyStep / capDist;
            const capped = constrainDragCenterAt(
              b.radius || BLOCK_RADIUS,
              b.inBasketZone,
              curCX,
              curCY,
              curCX + capDX * k,
              curCY + capDY * k,
              bRect
            );
            b.inBasketZone = capped.inside;
            targetCX = capped.cx;
            targetCY = capped.cy;
          }
          b.px = targetCX - b.w * 0.5;
          b.py = targetCY - b.h * 0.5;
          const targetTilt = Math.max(-20, Math.min(20, b.dragVx * 0.015));
          b.dragTilt = b.dragTilt * 0.7 + targetTilt * 0.3;
          b.rot = b.dragBaseRot + b.dragTilt;
          applyBodyTransform(b, b.rot, b.holdScale || 1.12);
          continue;
        }

        if (b.mode === "air") {
          const prevCX = b.px + b.w * 0.5;
          const prevCY = b.py + b.h * 0.5;
          b.movePrevCX = prevCX;
          b.movePrevCY = prevCY;

          b.vy += 1750 * gScale * dt;
          b.px += b.vx * dt;
          b.py += b.vy * dt;
          b.rot += b.spin * dt;

          let cx = b.px + b.w * 0.5;
          let cy = b.py + b.h * 0.5;

          // Basketball hoop & outer wall collisions with Message Textarea
          if (bRect && !window.__basketCollapsing) {
            const canEnterHoop = now >= b.noReenterUntil;
            const insideHoriz = cx >= bRect.left + r * 0.45 && cx <= bRect.right - r * 0.45;

            // A) Top open hoop entry (falling downward through top rim)
            if (canEnterHoop && prevCY <= bRect.top + 12 && cy >= bRect.top - 2 && b.vy > 0 && insideHoriz) {
              enterBasket(b, bRect, b.vx, b.vy);
              continue;
            }

            // B) Top-left / Top-right rim corner circle colliders
            const corners = [
              { x: bRect.left, y: bRect.top },
              { x: bRect.right, y: bRect.top },
            ];
            for (const cPt of corners) {
              const cdx = cx - cPt.x;
              const cdy = cy - cPt.y;
              const cDist = Math.hypot(cdx, cdy);
              if (cDist > 0.001 && cDist < r + 2) {
                const nx = cdx / cDist;
                const ny = cdy / cDist;
                cx = cPt.x + nx * (r + 2);
                cy = cPt.y + ny * (r + 2);
                b.px = cx - b.w * 0.5;
                b.py = cy - b.h * 0.5;
                const dot = b.vx * nx + b.vy * ny;
                if (dot < 0) {
                  b.vx = b.vx - 1.65 * dot * nx;
                  b.vy = b.vy - 1.65 * dot * ny;
                  b.spin = b.vx * 0.5;
                }
              }
            }

            // C) Left / Right / Bottom outer wall colliders
            if (cx > bRect.left - r && cx < bRect.right + r && cy > bRect.top + 4 && cy < bRect.bottom + r) {
              if (prevCY >= bRect.bottom + r - 12 || (b.vy < 0 && prevCY > bRect.bottom)) {
                cy = bRect.bottom + r;
                b.py = cy - b.h * 0.5;
                b.vy = Math.abs(b.vy) * 0.65;
                b.vx += (Math.random() - 0.5) * 30;
              } else if (prevCX <= bRect.left) {
                cx = bRect.left - r;
                b.px = cx - b.w * 0.5;
                b.vx = -Math.abs(b.vx) * 0.68;
              } else if (prevCX >= bRect.right) {
                cx = bRect.right + r;
                b.px = cx - b.w * 0.5;
                b.vx = Math.abs(b.vx) * 0.68;
              }
            }
          }

          // Screen side walls: same collision the profile mascot has while it
          // flies, so conveyor blocks can never leave through the viewport.
          const sxNow = getScrollX();
          const vwNow = window.innerWidth;
          if (b.px < sxNow) {
            b.px = sxNow;
            b.vx = Math.abs(b.vx) * 0.78;
          } else if (b.px + b.w > sxNow + vwNow) {
            b.px = sxNow + vwNow - b.w;
            b.vx = -Math.abs(b.vx) * 0.78;
          }

          // The fixed header is the top boundary of the playfield. Bounce a
          // rising body back down instead of letting it disappear behind it.
          const headerY = getHeaderDocBottom();
          if (b.py < headerY) {
            b.py = headerY;
            if (b.vy < 0) b.vy = Math.abs(b.vy) * 0.6;
            b.spin *= 0.82;
          }

          // The footer base is the floor: land, bounce a little and settle
          // instead of falling into limbo below the viewport.
          const floorY = getFloorDocY();
          if (b.py + b.h >= floorY && b.vy > 0) {
            b.py = floorY - b.h;
            const rest = Math.max(0.16, bounceVal);
            if (Math.abs(b.vy) > 130) {
              b.vy = -Math.abs(b.vy) * rest;
              b.vx *= 0.9;
              b.spin *= 0.72;
            } else {
              b.mode = "floor";
              b.vy = 0;
              b.spin = 0;
              b.vx *= 0.35;
              markBasketActivity(b, now);
            }
          }

          applyBodyTransform(b);
        } else if (b.mode === "floor") {
          const sxNow = getScrollX();
          const vwNow = window.innerWidth;
          const floorY = getFloorDocY();
          b.movePrevCX = b.px + b.w * 0.5;
          b.movePrevCY = b.py + b.h * 0.5;
          b.vx *= Math.pow(0.975, dt * 60);
          b.px += b.vx * dt;
          if (b.px < sxNow) {
            b.px = sxNow;
            b.vx = Math.abs(b.vx) * 0.55;
          } else if (b.px + b.w > sxNow + vwNow) {
            b.px = sxNow + vwNow - b.w;
            b.vx = -Math.abs(b.vx) * 0.55;
          }
          b.py = floorY - b.h;
          b.rot += b.spin * dt;
          b.spin *= Math.pow(0.9, dt * 60);
          if (Math.abs(b.spin) < 0.5) b.spin = 0;
          applyBodyTransform(b);
        } else if (b.mode === "basket") {
          if (!bRect) {
            b.mode = "air";
            continue;
          }

          const cyWorld = bRect.top + b.relY;

          // Buoyancy vs Gravity inside Basket (tuned via sliders)
          if (b.poppedAtSurface) {
            b.vy += 1750 * gScale * dt;
            b.vx *= Math.pow(0.996, dt * 60);
            b.rot += b.spin * dt;
          } else if (bFill > 0.05 && cyWorld > bSurfaceY - 4) {
            const maxSubmersion = Math.max(46, bRect.bottom - r - bSurfaceY);
            const depthRatio = Math.min(1, Math.max(0, cyWorld - bSurfaceY) / maxSubmersion);
            b.maxDepth = Math.max(b.maxDepth, depthRatio);

            // Eject ONLY when plunged near the very bottom OR slammed down hard inside!
            const canEject = b.maxDepth >= 0.72 || (b.throwPower > 700 && b.maxDepth >= 0.5);

            if (canEject) {
              const downwardDrag = b.vy > 0 ? Math.pow(0.955, dt * 60) : 1;
              const pushUp = (820 + b.maxDepth * 1000 + Math.min(240, b.throwPower * 0.14)) * bScale;
              b.vy = b.vy * downwardDrag - pushUp * dt;
              b.vx *= Math.pow(0.992, dt * 60);
              b.rot += b.vx * 0.08 * dt;

              if (cyWorld <= bSurfaceY + 8 && b.vy < -55) {
                b.poppedAtSurface = true;
                b.ejectedOut = true;
                const distToTop = Math.max(0, cyWorld - bRect.top);
                // Keep the splash gentle at the default settings: enough to
                // bob out of the surface, never a launch across the basket.
                const liftTarget = clamp(distToTop * 0.5 + 12, 12, 45);
                b.vy = Math.max(-190, -Math.sqrt(2 * (1750 * gScale) * liftTarget));

                const baseVx = Math.abs(b.vx) >= 22 ? b.vx : b.preferredVx;
                if (Math.abs(baseVx) >= 22) {
                  const magX = Math.max(Math.abs(baseVx) * (0.95 + 0.2 * bScale), 130 * bScale);
                  b.vx = Math.sign(baseVx) * Math.min(860, magX);
                } else {
                  b.vx = (Math.sin(b.seed * 7.3) >= 0 ? 1 : -1) * (85 + Math.random() * 110) * bScale;
                }
                b.spin = Math.max(-400, Math.min(400, b.vx * 0.42));
              }
            } else {
              // Shallow or moderate submersion: float calmly near surface without ejecting out!
              const targetRelY = (bSurfaceY - bRect.top) + Math.sin(now * 0.004 + b.seed) * 2.6;
              b.vy += (targetRelY - b.relY) * (20 * bScale + 8) * dt - b.vy * 6.5 * dt;
              b.vx *= Math.pow(0.94, dt * 60);
              b.rot = Math.sin(now * 0.003 + b.seed) * 5;
            }
          } else {
            // Above liquid or empty textarea
            b.vy += 1750 * gScale * dt;
            b.vx *= Math.pow(0.99, dt * 60);
            b.rot += b.vx * 0.05 * dt;
          }

          b.relX += b.vx * dt;
          b.relY += b.vy * dt;

          // Escape through open top rim cleanly. A body that was bobbing in the
          // liquid must not rocket out of the basket when it reaches the rim;
          // cap that buoyancy-driven exit so the default splash stays gentle.
          if (b.relY <= 2 && b.vy < -55) {
            if (bFill > 0.05 && b.maxDepth > 0 && b.vy < -190) b.vy = -190;
            b.mode = "air";
            b.px = bRect.left + b.relX - b.w * 0.5;
            b.py = bRect.top + b.relY - b.h * 0.5;
            b.noReenterUntil = now + 450;
            continue;
          }

          // Inside walls: Left, Right, Bottom (Top stays OPEN!)
          const wallRest = b.poppedAtSurface ? 0.65 : Math.min(0.85, bounceVal + 0.14);
          if (b.relX < r + 4) {
            b.relX = r + 4;
            b.vx = Math.abs(b.vx) * wallRest;
            b.preferredVx = b.vx;
          } else if (b.relX > bRect.width - r - 4) {
            b.relX = bRect.width - r - 4;
            b.vx = -Math.abs(b.vx) * wallRest;
            b.preferredVx = b.vx;
          }
          if (b.relY > bRect.height - r - 4) {
            b.relY = bRect.height - r - 4;
            const floorRest = b.throwPower > 580 && b.vy > 320 ? Math.min(0.65, bounceVal + 0.25) : bounceVal;
            b.vy = -Math.abs(b.vy) * floorRest;
            b.vx *= 0.92;
            b.rot *= 0.85;
          }
        }
      }

      // 2b. Free-flight collisions (air + floor), including the adopted mascot
      // ball. Basket pairs are handled below in their local rel coordinates.
      const freeBodies = activeBlocks.filter(
        (b) => !b.fadingOut && (b.mode === "air" || b.mode === "floor")
      );
      if (freeBodies.length > 1) {
        const freeFloorY = getFloorDocY();
        const freeSx = getScrollX();
        const freeVw = window.innerWidth;
        const freeTop = getHeaderDocBottom();
        for (let a = 0; a < freeBodies.length; a++) {
          for (let c = a + 1; c < freeBodies.length; c++) {
            const b1 = freeBodies[a];
            const b2 = freeBodies[c];
            const r1 = b1.radius || BLOCK_RADIUS;
            const r2 = b2.radius || BLOCK_RADIUS;
            const dx = (b2.px + b2.w * 0.5) - (b1.px + b1.w * 0.5);
            const dy = (b2.py + b2.h * 0.5) - (b1.py + b1.h * 0.5);
            const dist = Math.hypot(dx, dy);
            const minDist = r1 + r2;
            if (dist >= minDist || dist < 0.0001) continue;

            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minDist - dist;
            const m1 = r1 * r1;
            const m2 = r2 * r2;
            const mt = m1 + m2;

            // Separate proportionally to mass.
            b1.px -= nx * overlap * (m2 / mt);
            b1.py -= ny * overlap * (m2 / mt);
            b2.px += nx * overlap * (m1 / mt);
            b2.py += ny * overlap * (m1 / mt);

            // Momentum-preserving bounce along the contact normal.
            const rvx = b2.vx - b1.vx;
            const rvy = b2.vy - b1.vy;
            const closing = rvx * nx + rvy * ny;
            if (closing < 0) {
              const e = 0.55;
              const j = (-(1 + e) * closing) / (1 / m1 + 1 / m2);
              b1.vx -= (j / m1) * nx;
              b1.vy -= (j / m1) * ny;
              b2.vx += (j / m2) * nx;
              b2.vy += (j / m2) * ny;
              b1.spin += (j / m1) * 0.018;
              b2.spin -= (j / m2) * 0.018;
            }

            for (const bb of [b1, b2]) {
              if (bb.mode === "floor" && (Math.abs(bb.vx) > 36 || Math.abs(bb.vy) > 36)) {
                bb.mode = "air";
              }
              bb.px = clamp(bb.px, freeSx, freeSx + freeVw - bb.w);
              if (bb.py + bb.h > freeFloorY) bb.py = freeFloorY - bb.h;
              if (bb.py < freeTop) {
                bb.py = freeTop;
                if (bb.vy < 0) bb.vy = Math.abs(bb.vy) * 0.6;
              }
              applyBodyTransform(bb);
            }
          }
        }
      }

      // 2c. The body under the pointer is kinematic: it still pushes and
      // bounces everything it touches, but the held object itself always stays
      // in the user's hand.
      const draggedBodies = activeBlocks.filter(
        (b) => !b.fadingOut && b.mode === "drag"
      );
      if (draggedBodies.length) {
        const docSx = getScrollX();
        const docVw = window.innerWidth;
        const docFloor = getFloorDocY();
        for (const d of draggedBodies) {
          const dcx = d.px + d.w * 0.5;
          const dcy = d.py + d.h * 0.5;
          const dr = d.radius || BLOCK_RADIUS;
          const dvx = d.dragVx || 0;
          const dvy = d.dragVy || 0;

          for (const o of activeBlocks) {
            if (o === d || o.fadingOut || o.mode === "drag") continue;
            let ocx;
            let ocy;
            let basketBody = false;
            if (o.mode === "basket" && bRect) {
              ocx = bRect.left + o.relX;
              ocy = bRect.top + o.relY;
              basketBody = true;
            } else if (o.mode === "air" || o.mode === "floor") {
              ocx = o.px + o.w * 0.5;
              ocy = o.py + o.h * 0.5;
            } else {
              continue;
            }

            const or = o.radius || BLOCK_RADIUS;
            // Sweep the held body's whole frame path. A fast drag can move far
            // enough to jump over a resting block, which used to look like the
            // held block tunneled through it. Use the *entry* normal (first
            // contact along the path), not the closest point: a path through
            // the center would otherwise produce a degenerate vertical push.
            const sweepX = d.dragPrevCX != null ? d.dragPrevCX : dcx;
            const sweepY = d.dragPrevCY != null ? d.dragPrevCY : dcy;
            const segX = dcx - sweepX;
            const segY = dcy - sweepY;
            const seg2 = segX * segX + segY * segY;
            const minDist = dr + or;
            const endDist = Math.hypot(ocx - dcx, ocy - dcy);

            if (endDist >= minDist) {
              let hitNX = 0;
              let hitNY = 0;
              let sweptHit = false;
              if (seg2 > 0.0001) {
                const fx = sweepX - ocx;
                const fy = sweepY - ocy;
                const bq = 2 * (fx * segX + fy * segY);
                const cq = fx * fx + fy * fy - minDist * minDist;
                const disc = bq * bq - 4 * seg2 * cq;
                if (disc >= 0) {
                  const t = (-bq - Math.sqrt(disc)) / (2 * seg2);
                  if (t >= 0 && t <= 1) {
                    const hx = sweepX + segX * t;
                    const hy = sweepY + segY * t;
                    const nl = Math.hypot(ocx - hx, ocy - hy) || 1;
                    hitNX = (ocx - hx) / nl;
                    hitNY = (ocy - hy) / nl;
                    sweptHit = true;
                  }
                }
              }
              if (!sweptHit) continue;

              const rel = (o.vx - dvx) * hitNX + (o.vy - dvy) * hitNY;
              if (rel < 0) {
                const impulse = Math.min(900, -(1 + 0.55) * rel);
                o.vx += impulse * hitNX;
                o.vy += impulse * hitNY;
                o.spin += impulse * 0.012;
              }
              if (basketBody) {
                o.relX = clamp(o.relX + hitNX * 2, or + 4, bRect.width - or - 4);
                o.relY = Math.min(o.relY + hitNY * 2, bRect.height - or - 4);
              } else {
                o.px += hitNX * 2;
                o.py += hitNY * 2;
                o.px = clamp(o.px, docSx, docSx + docVw - o.w);
                if (o.py + o.h > docFloor) o.py = docFloor - o.h;
              }
              if (o.mode === "floor" && (Math.abs(o.vx) > 38 || Math.abs(o.vy) > 38)) {
                o.mode = "air";
              }
              o.lastTouchedAt = now;
              if (basketBody) {
                applyWorldTransform(
                  o,
                  bRect.left + o.relX - o.w * 0.5,
                  bRect.top + o.relY - o.h * 0.5,
                  o.rot
                );
              } else {
                applyBodyTransform(o);
              }
              continue;
            }

            let dx = ocx - dcx;
            let dy = ocy - dcy;
            let dist = endDist;
            if (dist < 0.001) {
              dx = 0.5;
              dy = -0.5;
              dist = Math.hypot(dx, dy);
            }
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minDist - dist;

            if (basketBody) {
              o.relX = clamp(o.relX + nx * overlap, or + 4, bRect.width - or - 4);
              o.relY = Math.min(o.relY + ny * overlap, bRect.height - or - 4);
            } else {
              o.px += nx * overlap;
              o.py += ny * overlap;
              o.px = clamp(o.px, docSx, docSx + docVw - o.w);
              if (o.py + o.h > docFloor) o.py = docFloor - o.h;
            }

            const closing = (o.vx - dvx) * nx + (o.vy - dvy) * ny;
            if (closing < 0) {
              const impulse = -(1 + 0.55) * closing;
              o.vx += impulse * nx;
              o.vy += impulse * ny;
              o.spin += impulse * 0.014;
            }
            if (o.mode === "floor" && (Math.abs(o.vx) > 38 || Math.abs(o.vy) > 38)) {
              o.mode = "air";
            }
            o.lastTouchedAt = now;
            if (basketBody) {
              applyWorldTransform(
                o,
                bRect.left + o.relX - o.w * 0.5,
                bRect.top + o.relY - o.h * 0.5,
                o.rot
              );
            } else {
              applyBodyTransform(o);
            }
          }

          collideBeltAt(
            dcx,
            dcy,
            dr,
            dvx,
            dvy,
            d.dragPrevCX != null ? d.dragPrevCX : dcx,
            d.dragPrevCY != null ? d.dragPrevCY : dcy
          );
        }
      }

      // Belt items also collide with free-flying/resting bodies, which they
      // previously ignored entirely.
      for (const fb of freeBodies) {
        if (fb.fadingOut) continue;
        const fcx = fb.px + fb.w * 0.5;
        const fcy = fb.py + fb.h * 0.5;
        collideBeltAt(
          fcx,
          fcy,
          fb.radius || BLOCK_RADIUS,
          fb.vx,
          fb.vy,
          fb.movePrevCX != null ? fb.movePrevCX : fcx,
          fb.movePrevCY != null ? fb.movePrevCY : fcy
        );
      }

      // 3. Pairwise circle collisions inside basket (supports mixed sizes) & successive fade scheduler
      if (bRect) {
        const basketList = activeBlocks.filter((b) => b.mode === "basket" && !b.fadingOut);
        const settledList = activeBlocks.filter((b) => (b.mode === "basket" || b.mode === "floor") && !b.fadingOut);
        const stillActivePairs = new Set();

        // The basket controls belong to the basket: show them while a block or
        // ball is actually inside (or being dragged over the opening), and hide
        // them as soon as the last one is removed.
        const hasBasketContent = activeBlocks.some(
          (b) =>
            !b.fadingOut &&
            (b.mode === "basket" || (b.mode === "drag" && b.inBasketZone))
        );
        if (hasBasketContent) {
          window.__messageBasket?.showPhysicsLauncher?.();
        } else {
          window.__messageBasket?.hidePhysicsUI?.();
        }

        // Only white sugar blocks count; the brown coffee mug is exempt.
        const sugarCount = basketList.filter(
          (b) => !b.isExternal && !b.item?.def?.isCoffee
        ).length;
        const sugarCapacity = getSugarCapacity(bRect);
        if (sugarCollapseLocked) {
          // Freeze the meter at "full" while the basket empties so the player
          // can see why the collapse happened.
          updateSugarCounter(sugarCapacity, sugarCapacity);
        } else {
          updateSugarUI(sugarCount, sugarCapacity);

          if (
            sugarCount >= sugarCapacity &&
            !activeBlocks.some((b) => b.mode === "drag")
          ) {
            triggerBasketCollapse(sugarCapacity);
          }
        }

        for (let a = 0; a < basketList.length; a++) {
          for (let c = a + 1; c < basketList.length; c++) {
            const b1 = basketList[a];
            const b2 = basketList[c];
            const r1 = b1.radius || BLOCK_RADIUS;
            const r2 = b2.radius || BLOCK_RADIUS;
            const minDist = r1 + r2;

            let dx = b2.relX - b1.relX;
            let dy = b2.relY - b1.relY;
            let dist = Math.hypot(dx, dy);
            const pairKey = b1.uid < b2.uid ? `${b1.uid}:${b2.uid}` : `${b2.uid}:${b1.uid}`;

            if (dist < minDist) {
              stillActivePairs.add(pairKey);
              if (dist < 0.001) {
                dx = 0.5;
                dy = -0.5;
                dist = Math.hypot(dx, dy);
              }
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = (minDist - dist) * 0.5;
              b1.relX -= nx * overlap;
              b1.relY -= ny * overlap;
              b2.relX += nx * overlap;
              b2.relY += ny * overlap;

              const rvx = b2.vx - b1.vx;
              const rvy = b2.vy - b1.vy;
              const velAlongNormal = rvx * nx + rvy * ny;
              const isNewTouch = !activePairs.has(pairKey);

              if (isNewTouch || Math.abs(velAlongNormal) > 20) {
                b1.lastTouchedAt = now;
                b2.lastTouchedAt = now;
                markBasketActivity(null, now);
              }

              if (velAlongNormal < 0) {
                const j = -(1 + bounceVal) * velAlongNormal * 0.5;
                b1.vx -= j * nx;
                b1.vy -= j * ny;
                b2.vx += j * nx;
                b2.vy += j * ny;
              }

              b1.relX = Math.max(r1 + 4, Math.min(bRect.width - r1 - 4, b1.relX));
              b1.relY = Math.min(bRect.height - r1 - 4, b1.relY);
              b2.relX = Math.max(r2 + 4, Math.min(bRect.width - r2 - 4, b2.relX));
              b2.relY = Math.min(bRect.height - r2 - 4, b2.relY);
            } else if (dist < minDist + 6 && activePairs.has(pairKey)) {
              stillActivePairs.add(pairKey);
            }
          }
        }

        activePairs.clear();
        stillActivePairs.forEach((k) => activePairs.add(k));

        // Successive expiration: after 15s idle, fade out starting from last touched block
        if (settledList.length > 0 && !anyDragging && now >= nextStaggerFadeAt) {
          const ordered = [...settledList].sort((a, c) => c.lastTouchedAt - a.lastTouchedAt);
          ordered[0].fadingOut = true;
          nextStaggerFadeAt = now + BASKET_STAGGER_MS;
        }

        for (const b of basketList) {
          if (b.fadingOut) continue;
          const wx = bRect.left + b.relX - b.w * 0.5;
          const wy = bRect.top + b.relY - b.h * 0.5;
          applyWorldTransform(b, wx, wy, b.rot);
        }
      }
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
})();
