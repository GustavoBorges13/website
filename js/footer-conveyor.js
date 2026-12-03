/* js/footer-conveyor.js
 * Full-width looping conveyor belt above the footer with favorite tools
 * + highlighted white Coffee cup (HTTP 418).
 * - Non-overlapping randomized queue (exiting or thrown items respawn cleanly at left start)
 * - Click once to pop & drop, or grab/throw AND catch icons mid-air while falling!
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

  // Shuffle initial order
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

  // Interactive air-physics controller for a detached conveyor item (can be caught mid-air!)
  const launchInteractiveProjectile = (item, startEvent, initialRect) => {
    const proj = makeItemEl(item.def, "conveyor-projectile");
    proj.style.width = `${initialRect.width}px`;
    proj.style.height = `${initialRect.height}px`;
    document.body.appendChild(proj);

    let px = initialRect.left;
    let py = initialRect.top;
    let rot = 0;
    let fallRaf = 0;
    let activeDrag = false;

    const startFall = (vxInit, vyInit) => {
      let vx = vxInit;
      let vy = vyInit;
      const spin = Math.max(-520, Math.min(520, vx * 0.4 + (Math.random() - 0.5) * 180));
      let prev = performance.now();

      const step = (now) => {
        if (activeDrag || transitioning) return;
        const dt = Math.min(0.032, (now - prev) / 1000);
        prev = now;
        vy += 1800 * dt;
        px += vx * dt;
        py += vy * dt;
        rot += spin * dt;

        proj.style.transform = `translate3d(${px}px, ${py}px, 0) rotate(${rot.toFixed(1)}deg)`;

        const offScreen =
          py > window.innerHeight + 90 ||
          py < -520 ||
          px < -140 ||
          px > window.innerWidth + 140;

        if (offScreen) {
          proj.remove();
          enqueueAndSpawn(item);
          return;
        }
        fallRaf = requestAnimationFrame(step);
      };
      fallRaf = requestAnimationFrame(step);
    };

    const beginDrag = (evDown) => {
      if (transitioning) return;
      evDown.preventDefault();
      evDown.stopPropagation();

      cancelAnimationFrame(fallRaf);
      activeDrag = true;
      proj.classList.add("is-held-air");
      window.__coffeeDragging = true;
      document.documentElement.classList.add("is-dragging-toy");
      document.body.classList.add("is-dragging-toy");

      const rect = proj.getBoundingClientRect();
      const offsetX = evDown.clientX - px;
      const offsetY = evDown.clientY - py;

      let vx = 0;
      let vy = 0;
      let lastX = evDown.clientX;
      let lastY = evDown.clientY;
      let lastT = performance.now();
      let movedDist = 0;
      let finished = false;
      let holdTimer = null;

      proj.style.transform = `translate3d(${px}px, ${py}px, 0) rotate(${rot.toFixed(1)}deg) scale(1.12)`;

      const cleanupListeners = () => {
        clearTimeout(holdTimer);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        window.__coffeeDragging = false;
        document.documentElement.classList.remove("is-dragging-toy");
        document.body.classList.remove("is-dragging-toy");
        proj.classList.remove("is-held-air");
      };

      const activateCoffee = () => {
        if (finished || transitioning) return;
        finished = true;
        activeDrag = false;
        cleanupListeners();
        const curRect = proj.getBoundingClientRect();
        proj.remove();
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

        px = ev.clientX - offsetX;
        py = ev.clientY - offsetY;
        rot = Math.max(-24, Math.min(24, vx * 0.018));
        proj.style.transform = `translate3d(${px}px, ${py}px, 0) rotate(${rot.toFixed(1)}deg) scale(1.14)`;

        lastX = ev.clientX;
        lastY = ev.clientY;
        lastT = now;
      };

      const onUp = () => {
        if (finished) return;
        finished = true;
        activeDrag = false;
        cleanupListeners();

        // Single click/tap (< 14px drag)
        if (movedDist < 14) {
          if (item.def.isCoffee) {
            const curRect = proj.getBoundingClientRect();
            proj.remove();
            enqueueAndSpawn(item);
            triggerCircusIris418(curRect);
          } else {
            // Pop upward slightly and fall with gravity (and can be caught mid-air!)
            startFall((Math.random() - 0.5) * 90, -240);
          }
          return;
        }

        startFall(vx, vy);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    };

    // Allow grabbing this projectile again mid-air!
    proj.addEventListener("pointerdown", beginDrag);
    beginDrag(startEvent);
  };

  items.forEach((item) => {
    item.el.addEventListener("pointerdown", (e) => {
      if (!item.onBelt || transitioning) return;
      item.onBelt = false;
      item.el.classList.add("is-held");
      const rect = item.el.getBoundingClientRect();
      launchInteractiveProjectile(item, e, rect);
    });
  });

  window.addEventListener("resize", () => {
    beltWidth = conveyor.clientWidth || window.innerWidth;
  });

  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (!transitioning) {
      for (const item of items) {
        if (!item.onBelt) continue;
        item.x += BELT_SPEED * dt;
        if (item.x > beltWidth + 90) {
          enqueueAndSpawn(item);
          continue;
        }
        item.el.style.transform = `translate3d(${item.x.toFixed(1)}px, 0, 0)`;
      }
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
})();
