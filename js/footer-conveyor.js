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

  // Footer base = world floor. Clamp to the viewport so a block can never fall
  // into an off-screen "limbo" while the footer is below the fold.
  const footerEl = document.querySelector(".footer");
  const getFloorY = () => {
    const vh = window.innerHeight;
    if (!footerEl) return vh - 4;
    const r = footerEl.getBoundingClientRect();
    if (r.height <= 0) return vh - 4;
    return Math.min(vh - 3, Math.max(vh * 0.25, r.bottom));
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
  const updateSugarCounter = (count) => {
    const el = ensureSugarCounter();
    if (!el || !sugarCounterTextEl) return;
    const dict = sugarDict();
    const tpl =
      dict.sugarCounter ||
      (isPtLang() ? "Açúcares: {count} / {max}" : "Sugar cubes: {count} / {max}");
    const text = tpl.replace("{count}", String(count)).replace("{max}", String(SUGAR_WARN_THRESHOLD));
    if (sugarCounterTextEl.textContent !== text) sugarCounterTextEl.textContent = text;
    el.classList.toggle("is-visible", count > 0);
    el.classList.toggle("is-full", count >= SUGAR_WARN_THRESHOLD);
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
    for (let i = 0; i < 48; i++) {
      const piece = document.createElement("span");
      piece.className = "basket-confetti";
      const base = diagonals[i % diagonals.length];
      const angle = base + (Math.random() - 0.5) * 0.5;
      const dist = 0.48 + Math.random() * 0.32;
      piece.style.setProperty("--sx", `${(Math.cos(angle) * window.innerWidth * dist).toFixed(1)}px`);
      piece.style.setProperty("--sy", `${(Math.sin(angle) * window.innerHeight * dist).toFixed(1)}px`);
      piece.style.setProperty("--rot", `${Math.round((Math.random() - 0.5) * 900)}deg`);
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = `${(Math.random() * 0.22).toFixed(2)}s`;
      layer.appendChild(piece);
    }

    sugarCelebrationEl.classList.remove("is-playing");
    void sugarCelebrationEl.offsetWidth;
    sugarCelebrationEl.classList.add("is-playing");
    clearTimeout(sugarCelebrationTimer);
    sugarCelebrationTimer = setTimeout(() => {
      sugarCelebrationEl.classList.remove("is-playing");
    }, 3800);
  };

  const updateSugarUI = (count) => {
    const dict = sugarDict();
    const counterLabel = dict.sugarCounterLabel;
    if (sugarCounterEl && counterLabel) sugarCounterEl.setAttribute("aria-label", counterLabel);

    updateSugarCounter(count);
    setSugarWarning(count >= SUGAR_WARN_THRESHOLD);

    // Edge-triggered: replay when the user drops below 5 and reaches 5 again.
    if (count >= SUGAR_WARN_THRESHOLD && lastSugarCount < SUGAR_WARN_THRESHOLD) {
      playSugarCelebration();
    }
    lastSugarCount = count;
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
    window.__messageBasket?.unlockPhysicsPanel?.();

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
   * - Inside (`b.inBasketZone === true`): bounded left/right/bottom, free out open top.
   * - Outside (`b.inBasketZone === false`): blocked across left/right/bottom walls;
   *   may only enter down through open top rim.
   */
  const constrainDragCenter = (b, prevCX, prevCY, rawCX, rawCY, bRect) => {
    if (!bRect) return { cx: rawCX, cy: rawCY };
    const r = b.radius || BLOCK_RADIUS;
    const innerLeft = bRect.left + r + 4;
    const innerRight = bRect.right - r - 4;
    const innerBottom = bRect.bottom - r - 4;
    // A circle clears a rim corner only when its center is at least one radius
    // inside the opening, so require that for a clean drop.
    const rimPad = r + 2;

    if (b.inBasketZone) {
      const cx = clamp(rawCX, innerLeft, innerRight);
      const cy = Math.min(innerBottom, rawCY);
      if (cy < bRect.top - r * 0.35) {
        b.inBasketZone = false;
      }
      return { cx, cy };
    }

    // Drop in only through the open top rim, while actually descending and
    // clear of both rim corners. A horizontal slide below the rim must not
    // slip through the side wall.
    if (
      rawCY > prevCY + 0.5 &&
      prevCY <= bRect.top + r * 0.45 &&
      rawCY > bRect.top &&
      rawCX >= bRect.left + rimPad &&
      rawCX <= bRect.right - rimPad
    ) {
      b.inBasketZone = true;
      return {
        cx: clamp(rawCX, innerLeft, innerRight),
        cy: Math.min(innerBottom, rawCY),
      };
    }

    // Above the rim line the block is free to move (the basket is open).
    if (rawCY <= bRect.top) return { cx: rawCX, cy: rawCY };

    // The dragged block renders at `scale(1.12)`, so leave a few extra pixels
    // between its visual edge and the wall.
    const wallPad = 3;
    const leftWall = bRect.left - r - wallPad;
    const rightWall = bRect.right + r + wallPad;
    const bottomWall = bRect.bottom + r + wallPad;

    // Rim band: the rounded top corners make this a solid band until the
    // circle is completely over the opening. Without this, a block dragged
    // along the outside could clip through the top of the side wall.
    if (rawCY <= bRect.top + r) {
      if (rawCX < bRect.left + r) return { cx: leftWall, cy: rawCY };
      if (rawCX > bRect.right - r) return { cx: rightWall, cy: rawCY };
      const dLeft = rawCX - bRect.left;
      const dRight = bRect.right - rawCX;
      return dLeft <= dRight
        ? { cx: leftWall, cy: rawCY }
        : { cx: rightWall, cy: rawCY };
    }

    // If the block was already below the basket, let it move freely downward
    // (no "magnet" pinning it to the bottom). It can still be stopped from
    // rising up through the base while horizontally under the basket.
    if (prevCY >= bottomWall) {
      if (rawCY < bottomWall && rawCX > leftWall && rawCX < rightWall) {
        return { cx: rawCX, cy: bottomWall };
      }
      return { cx: rawCX, cy: rawCY };
    }

    // Solid base when approaching from above/level.
    if (rawCY >= bottomWall && rawCX > leftWall && rawCX < rightWall) {
      return { cx: rawCX, cy: bottomWall };
    }

    // Solid side walls: never let the block pass in through the sides. Push it
    // out on the side it came from, or the nearest side when there is no clear
    // history. This only clamps crossing, so outside blocks slide freely.
    if (rawCX > leftWall && rawCX < rightWall) {
      if (prevCX <= bRect.left) return { cx: leftWall, cy: rawCY };
      if (prevCX >= bRect.right) return { cx: rightWall, cy: rawCY };
      const dLeft = rawCX - bRect.left;
      const dRight = bRect.right - rawCX;
      return dLeft <= dRight
        ? { cx: leftWall, cy: rawCY }
        : { cx: rightWall, cy: rawCY };
    }

    return { cx: rawCX, cy: rawCY };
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

      if (b.mode === "basket") {
        const rect = window.__messageBasket?.getRect?.();
        if (rect) {
          b.px = rect.left + b.relX - b.w * 0.5;
          b.py = rect.top + b.relY - b.h * 0.5;
        }
        b.inBasketZone = true;
      } else {
        const rect = window.__messageBasket?.getRect?.();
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

      const offsetX = evDown.clientX - b.px;
      const offsetY = evDown.clientY - b.py;
      b.dragRawCX = evDown.clientX - offsetX + b.w * 0.5;
      b.dragRawCY = evDown.clientY - offsetY + b.h * 0.5;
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

      proj.style.transform = `translate3d(${b.px}px, ${b.py}px, 0) rotate(${b.rot.toFixed(1)}deg) scale(1.1)`;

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
        b.dragRawCX = ev.clientX - offsetX + b.w * 0.5;
        b.dragRawCY = ev.clientY - offsetY + b.h * 0.5;

        lastX = ev.clientX;
        lastY = ev.clientY;
        lastT = now;
      };

      const onUp = () => {
        if (finished) return;
        finished = true;
        cleanupListeners();

        const bRect = window.__messageBasket?.getRect?.();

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
      onRemove: null,
      el: proj,
      w: initialRect.width,
      h: initialRect.height,
      radius: BLOCK_RADIUS,
      px: initialRect.left,
      py: initialRect.top,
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
      dragRawCX: initialRect.left + initialRect.width * 0.5,
      dragRawCY: initialRect.top + initialRect.height * 0.5,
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

  // Expose adoption bridge so Profile Mascot balls from script.js seamlessly enter the basket!
  window.__messageBasketPhysics = {
    adoptExternal: ({ el, vx, vy, rot, spin, size = 80, onRemove, mode = "basket" }) => {
      const bRect = window.__messageBasket?.getRect?.();
      const isFree = mode === "air";
      if (transitioning || (!isFree && !bRect)) return false;
      if (!el.parentNode) document.body.appendChild(el);
      el.style.left = "0px";
      el.style.top = "0px";
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      const curRect = el.getBoundingClientRect();
      const cx = curRect.left + curRect.width * 0.5;
      const cy = curRect.top + curRect.height * 0.5;
      const r = size * 0.5;

      const b = {
        uid: nextBlockUid++,
        item: null,
        isExternal: true,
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
        window.__messageBasket?.unlockPhysicsPanel?.();
      } else {
        enterBasket(b, bRect, vx || 0, vy || 0, { fromHoopDrop: true });
      }
      return true;
    },
  };

  items.forEach((item) => {
    item.el.addEventListener("pointerdown", (e) => {
      if (!item.onBelt || transitioning) return;
      item.onBelt = false;
      item.el.classList.add("is-held");
      const rect = item.el.getBoundingClientRect();
      spawnInteractiveBlock(item, e, rect);
    });
  });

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

      const bRect = window.__messageBasket?.getRect?.() || null;
      const bFill = window.__messageBasket?.getFill?.() || 0;
      const bSurfaceY = bRect ? bRect.top + bRect.height * (1 - bFill) : 0;
      const phys = getPhys();
      const gScale = phys.gravityScale;
      const bScale = phys.buoyancyScale;
      const bounceVal = phys.bounceScale;

      // 2. Update dragged blocks (magnetic corner glide), air projectiles & basket blocks
      for (let i = activeBlocks.length - 1; i >= 0; i--) {
        const b = activeBlocks[i];
        const r = b.radius || BLOCK_RADIUS;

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
            b.el.style.transform = `translate3d(${wx.toFixed(1)}px, ${wy.toFixed(1)}px, 0) scale(${scale})`;
          } else {
            b.el.style.transform = `translate3d(${b.px.toFixed(1)}px, ${b.py.toFixed(1)}px, 0) rotate(${b.rot.toFixed(1)}deg) scale(${scale})`;
          }
          continue;
        }

        if (b.mode === "drag") {
          const curCX = b.px + b.w * 0.5;
          const curCY = b.py + b.h * 0.5;
          const rawGap = Math.hypot(b.dragRawCX - curCX, b.dragRawCY - curCY);

          if (rawGap > 24) {
            b.isMagnetLagging = true;
          }

          let nextPos;
          if (b.isMagnetLagging) {
            // Smooth exponential magnetic pull while STILL respecting wall barriers on each step
            const pull = 1 - Math.exp(-13 * dt);
            const interpX = curCX + (b.dragRawCX - curCX) * pull;
            const interpY = curCY + (b.dragRawCY - curCY) * pull;
            nextPos = constrainDragCenter(b, curCX, curCY, interpX, interpY, bRect);
            if (Math.hypot(b.dragRawCX - nextPos.cx, b.dragRawCY - nextPos.cy) < 3.5) {
              b.isMagnetLagging = false;
            }
          } else {
            nextPos = constrainDragCenter(b, curCX, curCY, b.dragRawCX, b.dragRawCY, bRect);
          }

          // Screen side walls and footer floor also apply while dragging.
          nextPos.cx = clamp(nextPos.cx, b.w * 0.5 + 2, window.innerWidth - b.w * 0.5 - 2);
          nextPos.cy = Math.min(nextPos.cy, getFloorY() - b.h * 0.5);
          b.px = nextPos.cx - b.w * 0.5;
          b.py = nextPos.cy - b.h * 0.5;
          const targetTilt = Math.max(-20, Math.min(20, b.dragVx * 0.015));
          b.dragTilt = b.dragTilt * 0.7 + targetTilt * 0.3;
          b.rot = b.dragBaseRot + b.dragTilt;
          b.el.style.transform = `translate3d(${b.px.toFixed(1)}px, ${b.py.toFixed(1)}px, 0) rotate(${b.rot.toFixed(1)}deg) scale(1.12)`;
          continue;
        }

        if (b.mode === "air") {
          const prevCX = b.px + b.w * 0.5;
          const prevCY = b.py + b.h * 0.5;

          b.vy += 1750 * gScale * dt;
          b.px += b.vx * dt;
          b.py += b.vy * dt;
          b.rot += b.spin * dt;

          let cx = b.px + b.w * 0.5;
          let cy = b.py + b.h * 0.5;

          // Basketball hoop & outer wall collisions with Message Textarea
          if (bRect) {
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
          const vwNow = window.innerWidth;
          if (b.px < 0) {
            b.px = 0;
            b.vx = Math.abs(b.vx) * 0.78;
          } else if (b.px + b.w > vwNow) {
            b.px = vwNow - b.w;
            b.vx = -Math.abs(b.vx) * 0.78;
          }

          // The footer base is the floor: land, bounce a little and settle
          // instead of falling into limbo below the viewport.
          const floorY = getFloorY();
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

          b.el.style.transform = `translate3d(${b.px.toFixed(1)}px, ${b.py.toFixed(1)}px, 0) rotate(${b.rot.toFixed(1)}deg)`;
        } else if (b.mode === "floor") {
          const vwNow = window.innerWidth;
          const floorY = getFloorY();
          b.vx *= Math.pow(0.975, dt * 60);
          b.px += b.vx * dt;
          if (b.px < 0) {
            b.px = 0;
            b.vx = Math.abs(b.vx) * 0.55;
          } else if (b.px + b.w > vwNow) {
            b.px = vwNow - b.w;
            b.vx = -Math.abs(b.vx) * 0.55;
          }
          b.py = floorY - b.h;
          b.rot += b.spin * dt;
          b.spin *= Math.pow(0.9, dt * 60);
          if (Math.abs(b.spin) < 0.5) b.spin = 0;
          b.el.style.transform = `translate3d(${b.px.toFixed(1)}px, ${b.py.toFixed(1)}px, 0) rotate(${b.rot.toFixed(1)}deg)`;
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
            const canEject = b.maxDepth >= 0.68 || (b.throwPower > 620 && b.maxDepth >= 0.45);

            if (canEject) {
              const downwardDrag = b.vy > 0 ? Math.pow(0.955, dt * 60) : 1;
              const pushUp = (1180 + b.maxDepth * 1650 + Math.min(380, b.throwPower * 0.22)) * bScale;
              b.vy = b.vy * downwardDrag - pushUp * dt;
              b.vx *= Math.pow(0.992, dt * 60);
              b.rot += b.vx * 0.08 * dt;

              if (cyWorld <= bSurfaceY + 8 && b.vy < -55) {
                b.poppedAtSurface = true;
                b.ejectedOut = true;
                const distToTop = Math.max(0, cyWorld - bRect.top);
                const liftTarget = distToTop + 230 * bScale + b.maxDepth * 140 * bScale;
                b.vy = -Math.sqrt(2 * (1750 * gScale) * Math.max(120, liftTarget));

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

          // Escape through open top rim cleanly
          if (b.relY <= 2 && b.vy < -55) {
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
        const freeFloorY = getFloorY();
        const freeVw = window.innerWidth;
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
              bb.px = clamp(bb.px, 0, freeVw - bb.w);
              if (bb.py + bb.h > freeFloorY) bb.py = freeFloorY - bb.h;
              bb.el.style.transform = `translate3d(${bb.px.toFixed(1)}px, ${bb.py.toFixed(1)}px, 0) rotate(${bb.rot.toFixed(1)}deg)`;
            }
          }
        }
      }

      // 3. Pairwise circle collisions inside basket (supports mixed sizes) & successive fade scheduler
      if (bRect) {
        const basketList = activeBlocks.filter((b) => b.mode === "basket" && !b.fadingOut);
        const settledList = activeBlocks.filter((b) => (b.mode === "basket" || b.mode === "floor") && !b.fadingOut);
        const stillActivePairs = new Set();

        // Show the config launcher while there is still something to tweak;
        // it disappears together with the last block/ball.
        if (activeBlocks.some((b) => !b.fadingOut) || anyDragging) {
          window.__messageBasket?.showPhysicsLauncher?.();
        }

        // Only white sugar blocks count; the brown coffee mug is exempt.
        const sugarCount = basketList.filter(
          (b) => !b.isExternal && !b.item?.def?.isCoffee
        ).length;
        updateSugarUI(sugarCount);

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
          b.el.style.transform = `translate3d(${wx.toFixed(1)}px, ${wy.toFixed(1)}px, 0) rotate(${b.rot.toFixed(1)}deg)`;
        }
      }
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
})();
