/* js/footer-conveyor.js
 * Full-width looping conveyor belt above the footer with favorite tools
 * + highlighted white Coffee cup (HTTP 418).
 * - Non-overlapping randomized queue (exiting or thrown items respawn cleanly at left start)
 * - Click once to pop & drop, or grab/throw AND catch icons mid-air while falling!
 * - Message Textarea Basketball Basket:
 *    * Left/right/bottom act as bouncy walls; open top lets you dunk/toss blocks in!
 *    * Blocks inside collide with each other (no overlap) and reset idle timers on bump/liquid change.
 *    * Empty basket -> settle on floor and vanish after 7s of inactivity.
 *    * Liquid inside -> shallow drops bob/float; deep plunges build buoyant pressure and eject upward!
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
  ];

  const BELT_SPEED = 48;
  const BLOCK_RADIUS = 24;
  let beltWidth = conveyor.clientWidth || window.innerWidth;
  const getMinGap = () => (window.innerWidth <= 640 ? 150 : 220);

  let transitioning = false;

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
      x: -80 - i * (gap0 + Math.random() * 55),
      onBelt: true,
    };
  });

  const initialCount = Math.max(3, Math.min(6, Math.floor(beltWidth / gap0)));
  let seedX = 40 + Math.random() * 40;
  for (let i = 0; i < items.length; i++) {
    if (i < initialCount) {
      items[i].x = seedX;
      seedX += gap0 + Math.random() * 65;
    } else {
      const leftmost = Math.min(...items.slice(0, i).map((it) => it.x));
      items[i].x = Math.min(-80, leftmost - (gap0 + Math.random() * 75));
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
    const extraJitter = Math.random() * 90;
    item.x = hasActive ? Math.min(-78, minX - (gap + extraJitter)) : -78;
    item.onBelt = true;
    item.el.classList.remove("is-held");
    item.el.style.transform = `translate3d(${item.x.toFixed(1)}px, 0, 0)`;
  };

  const enqueueAndSpawn = (exitedItem) => {
    exitedItem.onBelt = false;
    waitingQueue.push(exitedItem);
    const pickIdx = Math.floor(Math.random() * waitingQueue.length);
    const nextItem = waitingQueue.splice(pickIdx, 1)[0];
    placeAtBeltStart(nextItem);
  };

  // Active detached projectiles:
  // mode: "drag" | "air" | "basket"
  const activeBlocks = [];

  // Reset idle timer of all blocks in basket whenever textarea liquid level changes
  const hookLiquidReset = () => {
    if (window.__messageBasket?.onFillChange) {
      window.__messageBasket.onFillChange(() => {
        for (const b of activeBlocks) {
          if (b.mode === "basket") b.idleTimer = 0;
        }
      });
    } else {
      setTimeout(hookLiquidReset, 120);
    }
  };
  hookLiquidReset();

  const enterBasket = (b, rect, vxInit = 0, vyInit = 0) => {
    const w = b.w;
    const h = b.h;
    const r = BLOCK_RADIUS;
    b.mode = "basket";
    b.relX = Math.max(r + 4, Math.min(rect.width - r - 4, (b.px + w * 0.5) - rect.left));
    b.relY = Math.max(r + 2, Math.min(rect.height - r - 4, (b.py + h * 0.5) - rect.top));
    b.vx = vxInit * 0.45;
    b.vy = vyInit * 0.55;
    b.idleTimer = 0;
    b.maxDepth = 0;
    b.fadingOut = false;

    const fill = window.__messageBasket?.getFill?.() || 0;
    if (fill > 0.05) {
      const surfaceY = window.__messageBasket.getSurfaceY();
      const cy = rect.top + b.relY;
      if (cy > surfaceY) {
        const depthRatio = Math.min(1, (cy - surfaceY) / Math.max(42, rect.height * 0.68));
        b.maxDepth = depthRatio;
      }
    }
  };

  const spawnInteractiveBlock = (item, startEvent, initialRect) => {
    const proj = makeItemEl(item.def, "conveyor-projectile");
    proj.style.width = `${initialRect.width}px`;
    proj.style.height = `${initialRect.height}px`;
    document.body.appendChild(proj);

    const b = {
      item,
      el: proj,
      w: initialRect.width,
      h: initialRect.height,
      px: initialRect.left,
      py: initialRect.top,
      relX: 0,
      relY: 0,
      vx: 0,
      vy: 0,
      rot: 0,
      spin: 0,
      mode: "drag",
      idleTimer: 0,
      maxDepth: 0,
      seed: Math.random() * Math.PI * 2,
      fadingOut: false,
      fadeAlpha: 1,
    };
    activeBlocks.push(b);

    const removeBlock = () => {
      const idx = activeBlocks.indexOf(b);
      if (idx !== -1) activeBlocks.splice(idx, 1);
      proj.remove();
    };

    const beginDrag = (evDown) => {
      if (transitioning || b.fadingOut) return;
      evDown.preventDefault();
      evDown.stopPropagation();

      // If currently in basket, convert relX/relY back to live viewport px/py
      if (b.mode === "basket") {
        const rect = window.__messageBasket?.getRect?.();
        if (rect) {
          b.px = rect.left + b.relX - b.w * 0.5;
          b.py = rect.top + b.relY - b.h * 0.5;
        }
      }

      b.mode = "drag";
      b.idleTimer = 0;
      proj.classList.add("is-held-air");
      window.__coffeeDragging = true;
      document.documentElement.classList.add("is-dragging-toy");
      document.body.classList.add("is-dragging-toy");
      window.__messageBasket?.setHintVisible?.(true);

      const offsetX = evDown.clientX - b.px;
      const offsetY = evDown.clientY - b.py;

      let vx = 0;
      let vy = 0;
      let lastX = evDown.clientX;
      let lastY = evDown.clientY;
      let lastT = performance.now();
      let movedDist = 0;
      let finished = false;
      let holdTimer = null;

      proj.style.transform = `translate3d(${b.px}px, ${b.py}px, 0) rotate(${b.rot.toFixed(1)}deg) scale(1.12)`;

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
        enqueueAndSpawn(item);
        triggerCircusIris418(curRect);
      };

      if (item.def.isCoffee) {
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

        vx = vx * 0.4 + (dx / dt) * 0.6;
        vy = vy * 0.4 + (dy / dt) * 0.6;

        b.px = ev.clientX - offsetX;
        b.py = ev.clientY - offsetY;
        b.rot = Math.max(-24, Math.min(24, vx * 0.018));
        proj.style.transform = `translate3d(${b.px}px, ${b.py}px, 0) rotate(${b.rot.toFixed(1)}deg) scale(1.14)`;

        lastX = ev.clientX;
        lastY = ev.clientY;
        lastT = now;
      };

      const onUp = () => {
        if (finished) return;
        finished = true;
        cleanupListeners();

        // Tap / click without throwing
        if (movedDist < 14) {
          if (item.def.isCoffee) {
            const curRect = proj.getBoundingClientRect();
            removeBlock();
            enqueueAndSpawn(item);
            triggerCircusIris418(curRect);
            return;
          }
          // Check if tapped while already inside basket
          const bRect = window.__messageBasket?.getRect?.();
          const cx = b.px + b.w * 0.5;
          const cy = b.py + b.h * 0.5;
          if (bRect && cx > bRect.left && cx < bRect.right && cy > bRect.top && cy < bRect.bottom) {
            enterBasket(b, bRect, (Math.random() - 0.5) * 80, -180);
          } else {
            b.mode = "air";
            b.vx = (Math.random() - 0.5) * 90;
            b.vy = -240;
            b.spin = (Math.random() - 0.5) * 260;
          }
          return;
        }

        // Dropped directly inside the Message Textarea Basket?
        const bRect = window.__messageBasket?.getRect?.();
        const cx = b.px + b.w * 0.5;
        const cy = b.py + b.h * 0.5;
        const speed = Math.hypot(vx, vy);
        if (
          bRect &&
          cx >= bRect.left + 8 &&
          cx <= bRect.right - 8 &&
          cy >= bRect.top + 8 &&
          cy <= bRect.bottom - 8 &&
          speed < 1200
        ) {
          enterBasket(b, bRect, vx, vy);
          return;
        }

        // Otherwise launch into air projectile mode
        b.mode = "air";
        b.vx = vx;
        b.vy = vy;
        b.spin = Math.max(-520, Math.min(520, vx * 0.4 + (Math.random() - 0.5) * 180));
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    };

    proj.addEventListener("pointerdown", beginDrag);
    beginDrag(startEvent);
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

  // --- Unified 60fps Loop: Conveyor Belt + Air Projectiles + Basket Physics ---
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
          enqueueAndSpawn(item);
          continue;
        }
        item.el.style.transform = `translate3d(${item.x.toFixed(1)}px, 0, 0)`;
      }

      const bRect = window.__messageBasket?.getRect?.() || null;
      const bFill = window.__messageBasket?.getFill?.() || 0;
      const bSurfaceY = bRect ? bRect.top + bRect.height * (1 - bFill) : 0;

      // 2. Update airborne projectiles & basket blocks
      for (let i = activeBlocks.length - 1; i >= 0; i--) {
        const b = activeBlocks[i];
        if (b.mode === "drag") continue;

        if (b.mode === "air") {
          const prevCX = b.px + b.w * 0.5;
          const prevCY = b.py + b.h * 0.5;

          b.vy += 1750 * dt;
          b.px += b.vx * dt;
          b.py += b.vy * dt;
          b.rot += b.spin * dt;

          const cx = b.px + b.w * 0.5;
          const cy = b.py + b.h * 0.5;
          const r = BLOCK_RADIUS;

          // Basketball hoop & wall collisions with Message Textarea
          if (bRect) {
            const insideHoriz = cx >= bRect.left + r * 0.65 && cx <= bRect.right - r * 0.65;
            // A) Top open hoop entry (falling downward through top rim)
            if (prevCY <= bRect.top + 12 && cy >= bRect.top - 4 && b.vy > 0 && insideHoriz) {
              enterBasket(b, bRect, b.vx, b.vy);
              continue;
            }
            // B) Bottom wall collider (rebound shots from below)
            if (prevCY - r >= bRect.bottom - 8 && cy - r <= bRect.bottom && b.vy < 0 && cx + r > bRect.left && cx - r < bRect.right) {
              b.py = bRect.bottom;
              b.vy = Math.abs(b.vy) * 0.68;
              b.vx += (Math.random() - 0.5) * 40;
            }
            // C) Left outer wall collider
            if (prevCX + r <= bRect.left + 8 && cx + r >= bRect.left && cy + r > bRect.top + 8 && cy - r < bRect.bottom) {
              b.px = bRect.left - r - b.w * 0.5;
              b.vx = -Math.abs(b.vx) * 0.68;
            }
            // D) Right outer wall collider
            if (prevCX - r >= bRect.right - 8 && cx - r <= bRect.right && cy + r > bRect.top + 8 && cy - r < bRect.bottom) {
              b.px = bRect.right + r - b.w * 0.5;
              b.vx = Math.abs(b.vx) * 0.68;
            }
          }

          b.el.style.transform = `translate3d(${b.px.toFixed(1)}px, ${b.py.toFixed(1)}px, 0) rotate(${b.rot.toFixed(1)}deg)`;

          const offScreen =
            b.py > window.innerHeight + 90 ||
            b.py < -580 ||
            b.px < -150 ||
            b.px > window.innerWidth + 150;

          if (offScreen) {
            activeBlocks.splice(i, 1);
            b.el.remove();
            enqueueAndSpawn(b.item);
          }
        } else if (b.mode === "basket") {
          if (!bRect) {
            // If window resized to mobile, drop out of basket
            b.mode = "air";
            continue;
          }

          const r = BLOCK_RADIUS;
          const cyWorld = bRect.top + b.relY;

          // Handle 7s fade-out expiration
          if (b.fadingOut) {
            b.fadeAlpha -= dt * 3.2;
            if (b.fadeAlpha <= 0) {
              activeBlocks.splice(i, 1);
              b.el.remove();
              enqueueAndSpawn(b.item);
              continue;
            }
            b.el.style.opacity = b.fadeAlpha.toFixed(2);
            const wx = bRect.left + b.relX - b.w * 0.5;
            const wy = bRect.top + b.relY - b.h * 0.5;
            b.el.style.transform = `translate3d(${wx.toFixed(1)}px, ${wy.toFixed(1)}px, 0) scale(${Math.max(0.2, b.fadeAlpha).toFixed(2)})`;
            continue;
          }

          // Buoyancy vs Gravity
          if (bFill > 0.05 && cyWorld > bSurfaceY - 4) {
            const depthRatio = Math.min(1, Math.max(0, cyWorld - bSurfaceY) / Math.max(42, bRect.height * 0.68));
            b.maxDepth = Math.max(b.maxDepth, depthRatio);

            if (b.maxDepth >= 0.30) {
              // Deep submersion builds upward buoyant pressure (takes a brief climb, then pops!)
              b.vy -= (1400 + b.maxDepth * 2200) * dt;
              b.vx *= 0.96;
              b.vy *= 0.96;
              b.rot *= 0.94;

              // Check surface breach -> EJECT OUT OF BASKET & SCREEN!
              if (cyWorld <= bSurfaceY + 6 && b.vy < -55) {
                b.mode = "air";
                b.px = bRect.left + b.relX - b.w * 0.5;
                b.py = bRect.top + b.relY - b.h * 0.5;
                b.vy = -(720 + b.maxDepth * 580);
                b.vx = (Math.random() - 0.5) * 340 + b.vx * 0.4;
                b.spin = (Math.random() - 0.5) * 420;
                continue;
              }
            } else {
              // Dropped near the top: floats calmly on the liquid surface
              const targetRelY = (bSurfaceY - bRect.top) + Math.sin(now * 0.004 + b.seed) * 2.8;
              b.vy += (targetRelY - b.relY) * 28 * dt - b.vy * 6.5 * dt;
              b.vx *= 0.94;
              b.rot = Math.sin(now * 0.003 + b.seed) * 6;
            }
          } else {
            // Above liquid or empty textarea: normal gravity
            b.vy += 1450 * dt;
            b.vx *= 0.985;
            b.rot += b.vx * 0.05 * dt;
          }

          b.relX += b.vx * dt;
          b.relY += b.vy * dt;

          // Inside walls: Left, Right, Bottom (Top stays OPEN!)
          if (b.relX < r + 4) {
            b.relX = r + 4;
            b.vx = Math.abs(b.vx) * 0.35;
          } else if (b.relX > bRect.width - r - 4) {
            b.relX = bRect.width - r - 4;
            b.vx = -Math.abs(b.vx) * 0.35;
          }
          if (b.relY > bRect.height - r - 4) {
            b.relY = bRect.height - r - 4;
            b.vy = -Math.abs(b.vy) * 0.28;
            b.vx *= 0.9;
            b.rot *= 0.85;
          }

          // Track 7-second idle expiration
          b.idleTimer += dt;
          if (b.idleTimer >= 7.0) {
            b.fadingOut = true;
          }
        }
      }

      // 3. Pairwise block-to-block collisions inside the basket (prevents overlap & resets timer on impact)
      if (bRect) {
        const basketList = activeBlocks.filter((b) => b.mode === "basket" && !b.fadingOut);
        const minDist = BLOCK_RADIUS * 2;
        for (let a = 0; a < basketList.length; a++) {
          for (let c = a + 1; c < basketList.length; c++) {
            const b1 = basketList[a];
            const b2 = basketList[c];
            let dx = b2.relX - b1.relX;
            let dy = b2.relY - b1.relY;
            let dist = Math.hypot(dx, dy);
            if (dist < minDist) {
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
              if (velAlongNormal < 0) {
                const j = -(1 + 0.35) * velAlongNormal * 0.5;
                b1.vx -= j * nx;
                b1.vy -= j * ny;
                b2.vx += j * nx;
                b2.vy += j * ny;
                if (Math.abs(velAlongNormal) > 22) {
                  b1.idleTimer = 0;
                  b2.idleTimer = 0;
                }
              }

              // Re-clamp against basket walls after separation
              const r = BLOCK_RADIUS;
              [b1, b2].forEach((blk) => {
                blk.relX = Math.max(r + 4, Math.min(bRect.width - r - 4, blk.relX));
                blk.relY = Math.min(bRect.height - r - 4, blk.relY);
              });
            }
          }
        }

        // Apply final transforms for all basket blocks
        for (const b of basketList) {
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
