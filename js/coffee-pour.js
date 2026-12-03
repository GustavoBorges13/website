/* js/coffee-pour.js
 * Desktop-only interactive coffee flavor picker + pourable Contact inputs:
 * - Flavor picker in the header changes the coffee color in both the cursor & inputs.
 * - Hovering #contact inputs pours liquid inside, adapting text color for contrast.
 * - Stopping a pour causes the bottom of the field to puncture and leak droplets out.
 */
(() => {
  const FLAVORS = {
    espresso: {
      id: "espresso",
      nameEn: "Classic Espresso",
      namePt: "Espresso Clássico",
      liquidTop: "#5c2f1b",
      liquidBot: "#24110a",
      crema: "#C39B71",
      textOnLiquid: "#fff8ef",
      placeholderOnLiquid: "rgba(255, 248, 239, 0.85)",
    },
    caramel: {
      id: "caramel",
      nameEn: "Caramel Latte",
      namePt: "Caramelo Latte",
      liquidTop: "#c88a4b",
      liquidBot: "#7d4b20",
      crema: "#f5dec0",
      textOnLiquid: "#120a06",
      placeholderOnLiquid: "rgba(18, 10, 6, 0.78)",
    },
    matcha: {
      id: "matcha",
      nameEn: "Matcha Latte",
      namePt: "Matcha Latte",
      liquidTop: "#6ca652",
      liquidBot: "#2d5721",
      crema: "#d2ebb8",
      textOnLiquid: "#0a1707",
      placeholderOnLiquid: "rgba(10, 23, 7, 0.78)",
    },
    galaxy: {
      id: "galaxy",
      nameEn: "Blueberry Galaxy",
      namePt: "Blueberry Galaxy",
      liquidTop: "#6366f1",
      liquidBot: "#262266",
      crema: "#c7d2fe",
      textOnLiquid: "#ffffff",
      placeholderOnLiquid: "rgba(255, 255, 255, 0.85)",
    },
    berry: {
      id: "berry",
      nameEn: "Mocha Berry",
      namePt: "Mocha Morango",
      liquidTop: "#be4b68",
      liquidBot: "#6b1b32",
      crema: "#fbcfe8",
      textOnLiquid: "#ffffff",
      placeholderOnLiquid: "rgba(255, 255, 255, 0.85)",
    },
  };

  window.__COFFEE_FLAVORS = FLAVORS;

  const isTouchOnly =
    window.matchMedia &&
    window.matchMedia("(pointer: coarse)").matches &&
    !window.matchMedia("(any-pointer: fine)").matches;
  const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (isTouchOnly || prefersReduced) return;

  // --- 1. Flavor Picker UI ---
  const btn = document.getElementById("coffeeFlavorBtn");
  const dot = document.getElementById("coffeeFlavorDot");
  const menu = document.getElementById("coffeeFlavorMenu");

  let savedId = "espresso";
  try {
    const raw = localStorage.getItem("coffee_flavor");
    if (raw && FLAVORS[raw]) savedId = raw;
  } catch {}

  let currentFlavor = FLAVORS[savedId];
  window.__coffeeFlavor = currentFlavor;

  const updateDotAndTextVars = () => {
    if (dot) dot.style.background = currentFlavor.liquidTop;
    fields.forEach((f) => {
      f.input.style.setProperty("--pour-text-color", currentFlavor.textOnLiquid);
      f.input.style.setProperty("--pour-placeholder-color", currentFlavor.placeholderOnLiquid);
    });
  };

  const renderMenu = () => {
    if (!menu) return;
    const isPt = document.documentElement.lang === "pt-BR";
    menu.innerHTML = "";
    Object.values(FLAVORS).forEach((fl) => {
      const opt = document.createElement("button");
      opt.type = "button";
      opt.className = "flavor-option" + (fl.id === currentFlavor.id ? " active" : "");
      opt.setAttribute("role", "menuitem");
      opt.innerHTML = `<span class="flavor-dot" style="background:${fl.liquidTop}"></span><span>${isPt ? fl.namePt : fl.nameEn}</span>`;
      opt.addEventListener("click", (e) => {
        e.stopPropagation();
        currentFlavor = fl;
        window.__coffeeFlavor = fl;
        try {
          localStorage.setItem("coffee_flavor", fl.id);
        } catch {}
        updateDotAndTextVars();
        renderMenu();
        menu.classList.add("hidden");
        btn?.setAttribute("aria-expanded", "false");
      });
      menu.appendChild(opt);
    });
  };

  if (btn && menu) {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      renderMenu();
      const willOpen = menu.classList.contains("hidden");
      menu.classList.toggle("hidden", !willOpen);
      btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });
    document.addEventListener("click", (e) => {
      if (!menu.classList.contains("hidden") && !e.target.closest("#coffeeFlavorPicker")) {
        menu.classList.add("hidden");
        btn.setAttribute("aria-expanded", "false");
      }
    });
  }

  // --- 2. Pourable Contact Inputs & Leaking Drops ---
  const contactInputs = Array.from(document.querySelectorAll("#contact input, #contact textarea"));
  const fields = [];

  contactInputs.forEach((input) => {
    const wrap = document.createElement("div");
    wrap.className = "pour-field-wrap" + (input.tagName === "INPUT" ? " is-half" : "");
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);

    const canvas = document.createElement("canvas");
    canvas.className = "pour-field-canvas";
    canvas.setAttribute("aria-hidden", "true");
    wrap.prepend(canvas);

    fields.push({
      input,
      wrap,
      canvas,
      ctx: canvas.getContext("2d"),
      isTextarea: input.tagName === "TEXTAREA",
      fill: 0,
      slosh: 0,
      sloshVel: 0,
      phase: Math.random() * Math.PI * 2,
      pouring: false,
      idleSinceStop: 0,
      punctured: false,
      leakXRatio: 0.28 + Math.random() * 0.44,
      leakDropTimer: 0,
      pourHitXRatio: 0.5,
    });
  });

  updateDotAndTextVars();
  renderMenu();

  // Fixed overlay canvas ONLY for droplets leaking out below the bottom edge of punctured inputs
  const leakCanvas = document.createElement("canvas");
  leakCanvas.id = "coffee-leak-canvas";
  leakCanvas.setAttribute("aria-hidden", "true");
  Object.assign(leakCanvas.style, {
    position: "fixed",
    inset: "0",
    width: "100vw",
    height: "100vh",
    pointerEvents: "none",
    zIndex: "15",
  });
  document.body.appendChild(leakCanvas);
  const leakCtx = leakCanvas.getContext("2d");

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = window.innerWidth;
    vh = window.innerHeight;
    leakCanvas.width = Math.floor(vw * dpr);
    leakCanvas.height = Math.floor(vh * dpr);
    leakCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    fields.forEach((f) => {
      const r = f.wrap.getBoundingClientRect();
      f.canvas.width = Math.max(1, Math.floor(r.width * dpr));
      f.canvas.height = Math.max(1, Math.floor(r.height * dpr));
      f.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
  };
  resize();
  window.addEventListener("resize", resize);

  let pointerX = 0;
  let pointerY = 0;
  let activeField = null;

  const updateHover = (e) => {
    pointerX = e.clientX;
    pointerY = e.clientY;
    if (window.__coffeeDragging || window.innerWidth <= 900) {
      activeField = null;
      return;
    }
    const el = e.target && e.target.closest ? e.target.closest("#contact input, #contact textarea") : null;
    activeField = fields.find((f) => f.input === el) || null;
    if (activeField) {
      const r = activeField.wrap.getBoundingClientRect();
      activeField.pourHitXRatio = Math.max(0.08, Math.min(0.92, (pointerX - r.left) / Math.max(1, r.width)));
    }
  };

  window.addEventListener("pointermove", updateHover, { passive: true });
  window.addEventListener("mousemove", updateHover, { passive: true });
  document.addEventListener("mouseleave", () => {
    activeField = null;
  });

  const leakDrops = [];

  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;

    // Disable pouring/leaks if mobile width
    const isDesktop = window.innerWidth > 900 && !window.__coffeeDragging;
    const fl = currentFlavor;

    leakCtx.clearRect(0, 0, vw, vh);

    for (const f of fields) {
      const isPouring = isDesktop && activeField === f;

      if (isPouring) {
        f.pouring = true;
        f.idleSinceStop = 0;
        f.punctured = false;
        const rate = f.isTextarea ? 0.24 : 0.34;
        f.fill = Math.min(0.94, f.fill + rate * dt);
        f.sloshVel += (Math.sin(now * 0.015) * 1.4 - f.slosh * 18 - f.sloshVel * 3.5) * dt;
      } else {
        f.pouring = false;
        if (f.fill > 0.01) {
          f.idleSinceStop += dt;
          if (f.idleSinceStop > 1.05) {
            if (!f.punctured) {
              f.punctured = true;
              f.leakXRatio = 0.22 + Math.random() * 0.56;
            }
            const drainRate = f.isTextarea ? 0.085 : 0.12;
            f.fill = Math.max(0, f.fill - drainRate * dt);
          }
        } else {
          f.fill = 0;
          f.idleSinceStop = 0;
          f.punctured = false;
        }
        f.sloshVel += (-f.slosh * 22 - f.sloshVel * 4.2) * dt;
      }

      f.slosh += f.sloshVel * dt;
      f.phase += dt * (isPouring ? 7.5 : 3.2);

      // Update input text & placeholder legibility once liquid reaches the text region
      const threshold = f.isTextarea ? 0.45 : 0.32;
      f.input.classList.toggle("is-liquid-submerged", f.fill >= threshold);

      const rect = f.wrap.getBoundingClientRect();
      const fw = rect.width;
      const fh = rect.height;

      // Keep canvas crisp if wrapper resized
      if (Math.abs(f.canvas.width - Math.floor(fw * dpr)) > 2 || Math.abs(f.canvas.height - Math.floor(fh * dpr)) > 2) {
        f.canvas.width = Math.max(1, Math.floor(fw * dpr));
        f.canvas.height = Math.max(1, Math.floor(fh * dpr));
        f.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      const ctx = f.ctx;
      ctx.clearRect(0, 0, fw, fh);

      if (f.fill > 0.005) {
        const surfaceY = fh * (1 - f.fill);
        const amp = (isPouring ? 3.8 : 1.8) + Math.min(3, Math.abs(f.slosh) * 2.5);

        const grad = ctx.createLinearGradient(0, surfaceY - 4, 0, fh);
        grad.addColorStop(0, fl.liquidTop);
        grad.addColorStop(1, fl.liquidBot);

        ctx.beginPath();
        ctx.moveTo(0, fh);
        for (let x = 0; x <= fw + 16; x += 16) {
          const distFromPour = Math.abs(x / Math.max(1, fw) - f.pourHitXRatio);
          const splashBump = isPouring ? Math.exp(-distFromPour * 8) * Math.sin(f.phase * 2.2) * 3.2 : 0;
          const y = surfaceY + Math.sin(x * 0.032 + f.phase) * amp + splashBump;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(fw, fh);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        // Crema / foam top wave
        ctx.beginPath();
        for (let x = 0; x <= fw + 16; x += 16) {
          const distFromPour = Math.abs(x / Math.max(1, fw) - f.pourHitXRatio);
          const splashBump = isPouring ? Math.exp(-distFromPour * 8) * Math.sin(f.phase * 2.2) * 3.2 : 0;
          const y = surfaceY + Math.sin(x * 0.032 + f.phase) * amp + splashBump;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = fl.crema;
        ctx.stroke();

        // Tiny dark puncture hole notch at bottom edge when leaking
        if (f.punctured) {
          const holeX = fw * f.leakXRatio;
          ctx.beginPath();
          ctx.arc(holeX, fh - 1, 4.2, Math.PI, 0);
          ctx.fillStyle = "#080505";
          ctx.fill();
          ctx.strokeStyle = fl.crema;
          ctx.lineWidth = 1;
          ctx.stroke();

          // Spawn leak droplets on screen-space leakCanvas if visible in viewport
          f.leakDropTimer += dt;
          if (f.leakDropTimer > 0.14 && rect.bottom > 0 && rect.bottom < vh) {
            f.leakDropTimer = 0;
            leakDrops.push({
              x: rect.left + holeX + (Math.random() - 0.5) * 2,
              y: rect.bottom - 1,
              vy: 45 + Math.random() * 35,
              vx: (Math.random() - 0.5) * 14,
              r: 2.1 + Math.random() * 1.6,
              color: fl.liquidTop,
              rim: fl.crema,
              life: 0,
              maxLife: 0.95,
            });
          }

          // Continuous thin leak drip right at the puncture
          if (rect.bottom > 0 && rect.bottom < vh) {
            const lx = rect.left + holeX;
            const ly = rect.bottom;
            leakCtx.beginPath();
            leakCtx.moveTo(lx - 1.5, ly - 1);
            leakCtx.lineTo(lx + 1.5, ly - 1);
            leakCtx.lineTo(lx, ly + 10 + Math.sin(now * 0.02) * 3);
            leakCtx.closePath();
            leakCtx.fillStyle = fl.liquidTop;
            leakCtx.fill();
          }
        }
      }
    }

    // Update & render falling leak drops
    for (let i = leakDrops.length - 1; i >= 0; i--) {
      const d = leakDrops[i];
      d.life += dt;
      if (d.life >= d.maxLife || d.y > vh + 20) {
        leakDrops.splice(i, 1);
        continue;
      }
      d.vy += 620 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      const alpha = 1 - d.life / d.maxLife;
      leakCtx.save();
      leakCtx.globalAlpha = alpha;
      leakCtx.beginPath();
      leakCtx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      leakCtx.fillStyle = d.color;
      leakCtx.fill();
      leakCtx.strokeStyle = d.rim;
      leakCtx.lineWidth = 0.7;
      leakCtx.stroke();
      leakCtx.restore();
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
})();
