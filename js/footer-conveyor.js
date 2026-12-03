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

    if (b.inBasketZone) {
      const cx = Math.max(bRect.left + r + 4, Math.min(bRect.right - r - 4, rawCX));
      const cy = Math.min(bRect.bottom - r - 4, rawCY);
      if (cy < bRect.top - r * 0.35) {
        b.inBasketZone = false;
      }
      return { cx, cy };
    }

    if (
      prevCY <= bRect.top + r * 0.45 &&
      rawCY > bRect.top &&
      rawCX >= bRect.left + r + 4 &&
      rawCX <= bRect.right - r - 4
    ) {
      b.inBasketZone = true;
      return {
        cx: Math.max(bRect.left + r + 4, Math.min(bRect.right - r - 4, rawCX)),
        cy: Math.min(bRect.bottom - r - 4, rawCY),
      };
    }

    const leftOut = bRect.left - r;
    const rightOut = bRect.right + r;
    const bottomOut = bRect.bottom + r;
    const topWallY = bRect.top - r * 0.2;

    if (rawCX > leftOut && rawCX < rightOut && rawCY > topWallY && rawCY < bottomOut) {
      if (prevCY >= bottomOut - 8) {
        return { cx: rawCX, cy: bottomOut };
      }
      if (prevCX <= leftOut + 8) {
        return { cx: leftOut, cy: rawCY };
      }
      if (prevCX >= rightOut - 8) {
        return { cx: rightOut, cy: rawCY };
      }
      const dLeft = rawCX - leftOut;
      const dRight = rightOut - rawCX;
      const dBottom = bottomOut - rawCY;
      if (dBottom <= dLeft && dBottom <= dRight) {
        return { cx: rawCX, cy: bottomOut };
      }
      if (dLeft <= dRight) {
        return { cx: leftOut, cy: rawCY };
      }
      return { cx: rightOut, cy: rawCY };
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
    adoptExternal: ({ el, vx, vy, rot, spin, size = 80, onRemove }) => {
      const bRect = window.__messageBasket?.getRect?.();
      if (!bRect || transitioning) return false;
      if (!el.parentNode) document.body.appendChild(el);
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
        mode: "basket",
        inBasketZone: true,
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
      enterBasket(b, bRect, vx || 0, vy || 0, { fromHoopDrop: true });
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

          b.el.style.transform = `translate3d(${b.px.toFixed(1)}px, ${b.py.toFixed(1)}px, 0) rotate(${b.rot.toFixed(1)}deg)`;

          const topLimit = b.ejectedOut ? -110 : -520;
          const offScreen =
            b.py > window.innerHeight + 90 ||
            b.py < topLimit ||
            b.px < -150 ||
            b.px > window.innerWidth + 150;

          if (offScreen) {
            activeBlocks.splice(i, 1);
            recycleOrCleanup(b);
          }
        } else if (b.mode === "basket") {
          if (!bRect) {
            b.mode = "air";
            continue;
          }

          const cyWorld = bRect.top + b.relY;

          // Fade-out animation
          if (b.fadingOut) {
            b.fadeAlpha -= dt * 3.0;
            if (b.fadeAlpha <= 0) {
              activeBlocks.splice(i, 1);
              recycleOrCleanup(b);
              continue;
            }
            b.el.style.opacity = b.fadeAlpha.toFixed(2);
            const wx = bRect.left + b.relX - b.w * 0.5;
            const wy = bRect.top + b.relY - b.h * 0.5;
            b.el.style.transform = `translate3d(${wx.toFixed(1)}px, ${wy.toFixed(1)}px, 0) scale(${Math.max(0.2, b.fadeAlpha).toFixed(2)})`;
            continue;
          }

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

      // 3. Pairwise circle collisions inside basket (supports mixed sizes) & successive fade scheduler
      if (bRect) {
        const basketList = activeBlocks.filter((b) => b.mode === "basket" && !b.fadingOut);
        const stillActivePairs = new Set();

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
        if (basketList.length > 0 && !anyDragging && now >= nextStaggerFadeAt) {
          const ordered = [...basketList].sort((a, c) => c.lastTouchedAt - a.lastTouchedAt);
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
