/* js/footer-conveyor.js
 * Interactive looping conveyor belt in the footer with favorite languages/tools
 * + highlighted white Coffee cup (HTTP 418). Grab and throw items into the limbo
 * to watch them respawn at the start of the belt!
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

  const SPACING = 104;
  const BELT_SPEED = 46; // px/s left -> right
  let beltWidth = conveyor.clientWidth || 860;
  let totalSpan = ITEMS_DEF.length * SPACING;

  const triggerCoffee418Transition = () => {
    if (document.getElementById("coffee418Overlay")) return;
    document.body.classList.add("coffee-glitch-soft");

    const overlay = document.createElement("div");
    overlay.id = "coffee418Overlay";
    overlay.className = "coffee-418-transition";
    overlay.innerHTML = '<div class="coffee-418-wave"></div>';
    document.body.appendChild(overlay);

    setTimeout(() => {
      window.location.href = "/418.html";
    }, 620);
  };

  const makeItemEl = (def, extraClass = "") => {
    const el = document.createElement("div");
    el.className = "conveyor-item" + (def.isCoffee ? " is-coffee" : "") + (extraClass ? ` ${extraClass}` : "");
    el.title = def.label;
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", def.label);
    el.innerHTML = `<i class="${def.icon}"></i>${def.isCoffee ? '<span class="coffee-badge-tag">418</span>' : ""}`;
    return el;
  };

  const state = ITEMS_DEF.map((def, i) => {
    const el = makeItemEl(def);
    track.appendChild(el);
    return {
      def,
      el,
      x: i * SPACING,
      held: false,
    };
  });

  const respawnAtBeltStart = (item) => {
    // Place smoothly before the leftmost item (or off left edge) so loop stays even
    let minX = 0;
    state.forEach((other) => {
      if (other !== item && !other.held && other.x < minX) minX = other.x;
    });
    item.x = Math.min(-64, minX - SPACING);
    item.held = false;
    item.el.classList.remove("is-held");
  };

  state.forEach((item) => {
    item.el.addEventListener("pointerdown", (e) => {
      if (item.held) return;
      e.preventDefault();
      item.held = true;
      item.el.classList.add("is-held");

      const rect = item.el.getBoundingClientRect();
      const offsetX = e.clientX - rect.left;
      const offsetY = e.clientY - rect.top;

      const proj = makeItemEl(item.def, "conveyor-projectile");
      proj.style.width = `${rect.width}px`;
      proj.style.height = `${rect.height}px`;
      proj.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0) scale(1.12)`;
      document.body.appendChild(proj);

      let px = rect.left;
      let py = rect.top;
      let vx = 0;
      let vy = 0;
      let lastX = e.clientX;
      let lastY = e.clientY;
      let lastT = performance.now();
      let movedDist = 0;

      const onMove = (ev) => {
        const now = performance.now();
        const dt = Math.max(0.008, (now - lastT) / 1000);
        const dx = ev.clientX - lastX;
        const dy = ev.clientY - lastY;
        movedDist += Math.hypot(dx, dy);

        vx = vx * 0.4 + (dx / dt) * 0.6;
        vy = vy * 0.4 + (dy / dt) * 0.6;

        px = ev.clientX - offsetX;
        py = ev.clientY - offsetY;
        const tilt = Math.max(-24, Math.min(24, vx * 0.018));
        proj.style.transform = `translate3d(${px}px, ${py}px, 0) rotate(${tilt.toFixed(1)}deg) scale(1.14)`;

        lastX = ev.clientX;
        lastY = ev.clientY;
        lastT = now;
      };

      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);

        // Clicked without dragging -> if Coffee cup, trigger liquid/glitch transition to /418.html
        if (movedDist < 9) {
          proj.remove();
          if (item.def.isCoffee) {
            item.held = false;
            item.el.classList.remove("is-held");
            triggerCoffee418Transition();
          } else {
            item.held = false;
            item.el.classList.remove("is-held");
          }
          return;
        }

        // Launch into gravity free-fall toward the limbo; respawn at start of belt once off-screen
        let rot = 0;
        const spin = Math.max(-520, Math.min(520, vx * 0.4 + (Math.random() - 0.5) * 180));
        let prev = performance.now();
        const startThrow = performance.now();

        const fallStep = (now) => {
          const dt = Math.min(0.032, (now - prev) / 1000);
          prev = now;
          vy += 1850 * dt;
          px += vx * dt;
          py += vy * dt;
          rot += spin * dt;

          proj.style.transform = `translate3d(${px}px, ${py}px, 0) rotate(${rot.toFixed(1)}deg)`;

          const offScreen =
            py > window.innerHeight + 90 ||
            py < -160 ||
            px < -120 ||
            px > window.innerWidth + 120 ||
            now - startThrow > 3200;

          if (offScreen) {
            proj.remove();
            respawnAtBeltStart(item);
            return;
          }
          requestAnimationFrame(fallStep);
        };
        requestAnimationFrame(fallStep);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    });
  });

  window.addEventListener("resize", () => {
    beltWidth = conveyor.clientWidth || 860;
    totalSpan = Math.max(beltWidth + 120, ITEMS_DEF.length * SPACING);
  });

  totalSpan = Math.max(beltWidth + 120, ITEMS_DEF.length * SPACING);

  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    for (const item of state) {
      if (item.held) continue;
      item.x += BELT_SPEED * dt;
      if (item.x > totalSpan - 64) {
        item.x -= totalSpan;
      }
      item.el.style.transform = `translate3d(${item.x.toFixed(1)}px, 0, 0)`;
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
})();
