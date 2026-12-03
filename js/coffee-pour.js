/* js/coffee-pour.js
 * Desktop-only interactive coffee flavor picker + pourable Contact inputs:
 * - Flavor picker in the header changes coffee colors everywhere.
 * - Pour stream meets the live liquid surface inside the target field.
 * - Above minimum fill, cracks evolve (small -> wider -> broken hole) over time/probability.
 * - Liquid ONLY drains when holes exist (faster with more holes); below minimum it resets cleanly.
 * - Filling a field completely triggers left/right side cracks within ~2–3s with curved streams down to the footer!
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
      liquidTop: "#ad7035",
      liquidBot: "#633a16",
      crema: "#f5dec0",
      textOnLiquid: "#ffffff",
      placeholderOnLiquid: "rgba(255, 255, 255, 0.92)",
    },
    matcha: {
      id: "matcha",
      nameEn: "Matcha Latte",
      namePt: "Matcha Latte",
      liquidTop: "#4f8a3b",
      liquidBot: "#224518",
      crema: "#d2ebb8",
      textOnLiquid: "#ffffff",
      placeholderOnLiquid: "rgba(255, 255, 255, 0.92)",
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

  const contactInputs = Array.from(document.querySelectorAll("#contact input, #contact textarea"));
  const fields = [];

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

  // --- 2. Pourable Contact Inputs, Evolving Cracks & Side Streams ---
  const MIN_FILL_FOR_CRACK = 0.14;

  let textareaField = null;
  let basketHintEl = null;
  let physicsPanelEl = null;
  let physicsLauncherEl = null;
  let launcherHideTimer = null;
  let launcherPingAt = 0;
  let panelUnlocked = false;
  let panelDismissed = false;
  let panelManual = false;
  let basketHideTimer = null;
  let basketFadeTimer = null;
  const fillListeners = [];

  const DEFAULT_PHYSICS = {
    gravityScale: 0.35,
    buoyancyScale: 0.72,
    bounceScale: 0.22,
  };
  const physicsCfg = { ...DEFAULT_PHYSICS };
  window.__basketPhysicsCfg = physicsCfg;

  contactInputs.forEach((input) => {
    const isTextarea = input.tagName === "TEXTAREA";
    const wrap = document.createElement("div");
    wrap.className = "pour-field-wrap" + (isTextarea ? " is-textarea" : " is-half");
    // Defensive inline styles prevent infinite canvas height loops if CDN caches older CSS
    wrap.style.position = "relative";
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);

    const canvas = document.createElement("canvas");
    canvas.className = "pour-field-canvas";
    canvas.setAttribute("aria-hidden", "true");
    Object.assign(canvas.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      pointerEvents: "none",
      // Keep the liquid above the textarea so rising coffee visually erases
      // any typed words, while the textarea still receives all input events.
      zIndex: "3",
      display: "block",
    });
    wrap.prepend(canvas);

    const fieldObj = {
      input,
      wrap,
      canvas,
      ctx: canvas.getContext("2d"),
      isTextarea,
      fill: 0,
      prevNotifyFill: 0,
      slosh: 0,
      sloshVel: 0,
      phase: Math.random() * Math.PI * 2,
      pouring: false,
      idleBelowMin: 0,
      timeSinceCrack: 0,
      fullDuration: 0,
      sidesTriggered: false,
      cracks: [],
      pourHitXRatio: 0.5,
      canvasDirty: false,
      collapsing: false,
      rewindT: -1,
      collapseDropTimer: 0,
    };
    fields.push(fieldObj);

    if (isTextarea) {
      textareaField = fieldObj;
      const hint = document.createElement("div");
      hint.className = "basket-hint";
      hint.id = "basketHint";
      hint.setAttribute("aria-hidden", "true");
      wrap.appendChild(hint);
      basketHintEl = hint;

      // Interactive Physics Sliders Panel (left side of textarea, shown after first block enters)
      const panel = document.createElement("div");
      panel.className = "basket-physics-panel";
      panel.id = "basketPhysicsPanel";
      panel.innerHTML = `
        <div class="basket-physics-head">
          <span class="basket-physics-title">Física da Cesta</span>
          <div class="basket-physics-actions">
            <button type="button" class="basket-physics-btn basket-physics-reset" title="Reset"><i class="fa-solid fa-rotate-left"></i></button>
            <button type="button" class="basket-physics-btn basket-physics-close" title="Fechar">&times;</button>
          </div>
        </div>
        <div class="basket-slider-row">
          <div class="basket-slider-top"><span data-phys-lbl="gravity">Gravidade</span><span data-phys-val="gravity">0.35x</span></div>
          <input type="range" min="0.15" max="2.0" step="0.05" value="${physicsCfg.gravityScale}" data-phys-key="gravityScale" data-phys-tag="gravity">
        </div>
        <div class="basket-slider-row">
          <div class="basket-slider-top"><span data-phys-lbl="buoyancy">Empuxo</span><span data-phys-val="buoyancy">0.72x</span></div>
          <input type="range" min="0.25" max="1.8" step="0.05" value="${physicsCfg.buoyancyScale}" data-phys-key="buoyancyScale" data-phys-tag="buoyancy">
        </div>
        <div class="basket-slider-row">
          <div class="basket-slider-top"><span data-phys-lbl="bounce">Quique</span><span data-phys-val="bounce">0.22</span></div>
          <input type="range" min="0.05" max="0.85" step="0.05" value="${physicsCfg.bounceScale}" data-phys-key="bounceScale" data-phys-tag="bounce">
        </div>
      `;
      panel.addEventListener("pointerdown", (e) => e.stopPropagation());
      const applySliderInput = (inp) => {
        const key = inp.dataset.physKey;
        const tag = inp.dataset.physTag;
        const val = parseFloat(inp.value);
        physicsCfg[key] = val;
        const valEl = panel.querySelector(`[data-phys-val="${tag}"]`);
        if (valEl) valEl.textContent = tag === "bounce" ? val.toFixed(2) : `${val.toFixed(2)}x`;
      };
      panel.querySelectorAll("input[type='range']").forEach((inp) => {
        inp.addEventListener("input", () => applySliderInput(inp));
      });
      // Allow clicking/dragging anywhere on the row (not just the tiny thumb) for easy cup-cursor control
      let activeRowScrubEnd = null;
      panel.querySelectorAll(".basket-slider-row").forEach((row) => {
        const inp = row.querySelector("input[type='range']");
        if (!inp) return;
        const scrubToClientX = (clientX) => {
          const r = inp.getBoundingClientRect();
          if (r.width <= 0) return;
          const min = parseFloat(inp.min);
          const max = parseFloat(inp.max);
          const step = parseFloat(inp.step) || 0.05;
          // Match the native thumb travel (18px thumb inset at both ends) so the
          // thumb lands under the clicked spot.
          const thumb = 18;
          const pct = Math.max(0, Math.min(1, (clientX - r.left - thumb / 2) / Math.max(1, r.width - thumb)));
          const snapped = Math.round((min + pct * (max - min)) / step) * step;
          inp.value = String(Math.max(min, Math.min(max, Number(snapped.toFixed(4)))));
          applySliderInput(inp);
        };
        const beginScrub = (clientX) => {
          if (activeRowScrubEnd) {
            const previousEnd = activeRowScrubEnd;
            activeRowScrubEnd = null;
            previousEnd();
          }
          scrubToClientX(clientX);
          const onDrag = (mEv) => scrubToClientX(mEv.clientX);
          const onEnd = () => {
            window.removeEventListener("pointermove", onDrag);
            window.removeEventListener("pointerup", onEnd);
            window.removeEventListener("pointercancel", onEnd);
            if (activeRowScrubEnd === onEnd) activeRowScrubEnd = null;
          };
          activeRowScrubEnd = onEnd;
          window.addEventListener("pointermove", onDrag);
          window.addEventListener("pointerup", onEnd);
          window.addEventListener("pointercancel", onEnd);
        };
        // Exposed to the custom cup cursor. The mug visually covers a wider area
        // than the OS pointer, so it can start/continue a scrub from its body.
        row.__cupScrubTo = (clientX) => scrubToClientX(clientX);
        row.__cupBeginScrub = (clientX) => beginScrub(clientX);
        row.addEventListener("pointerdown", (ev) => {
          ev.stopPropagation();
          if (ev.target === inp) return;
          ev.preventDefault();
          beginScrub(ev.clientX);
        });
      });
      panel.querySelector(".basket-physics-reset")?.addEventListener("click", (e) => {
        e.stopPropagation();
        Object.assign(physicsCfg, DEFAULT_PHYSICS);
        panel.querySelectorAll("input[type='range']").forEach((inp) => {
          const key = inp.dataset.physKey;
          const tag = inp.dataset.physTag;
          inp.value = String(physicsCfg[key]);
          const valEl = panel.querySelector(`[data-phys-val="${tag}"]`);
          if (valEl) valEl.textContent = tag === "bounce" ? physicsCfg[key].toFixed(2) : `${physicsCfg[key].toFixed(2)}x`;
        });
      });
      panel.querySelector(".basket-physics-close")?.addEventListener("click", (e) => {
        e.stopPropagation();
        panelDismissed = true;
        panelUnlocked = false;
        panelManual = false;
        panel.classList.remove("is-visible");
        // Reopen tab; it fades out on its own if nothing else happens.
        window.__messageBasket?.showPhysicsLauncher?.();
      });
      wrap.appendChild(panel);
      physicsPanelEl = panel;

      // Small gear tab so a dismissed panel can be reopened without reloading.
      const launcher = document.createElement("button");
      launcher.type = "button";
      launcher.className = "basket-config-launcher";
      launcher.innerHTML = '<i class="fa-solid fa-gear" aria-hidden="true"></i>';
      launcher.addEventListener("pointerdown", (e) => e.stopPropagation());
      launcher.addEventListener("click", (e) => {
        e.stopPropagation();
        panelDismissed = false;
        panelUnlocked = true;
        panelManual = true;
        syncBasketTexts();
        panel.classList.add("is-visible");
        launcher.classList.remove("is-visible");
      });
      wrap.appendChild(launcher);
      physicsLauncherEl = launcher;
    }
  });

  const syncBasketTexts = () => {
    const isPt = document.documentElement.lang === "pt-BR";
    if (basketHintEl) {
      basketHintEl.innerHTML = isPt
        ? '<i class="fa-solid fa-basketball"></i>Jogue o bloco dentro da cesta e divirta-se!'
        : '<i class="fa-solid fa-basketball"></i>Toss the block into the basket &amp; have fun!';
    }
    if (physicsPanelEl) {
      const titleEl = physicsPanelEl.querySelector(".basket-physics-title");
      const gLbl = physicsPanelEl.querySelector('[data-phys-lbl="gravity"]');
      const bLbl = physicsPanelEl.querySelector('[data-phys-lbl="buoyancy"]');
      const qLbl = physicsPanelEl.querySelector('[data-phys-lbl="bounce"]');
      if (titleEl) titleEl.textContent = isPt ? "Física da Cesta" : "Basket Physics";
      if (gLbl) gLbl.textContent = isPt ? "Gravidade" : "Gravity";
      if (bLbl) bLbl.textContent = isPt ? "Empuxo" : "Buoyancy";
      if (qLbl) qLbl.textContent = isPt ? "Quique" : "Bounce";
    }
    if (physicsLauncherEl) {
      const label = isPt ? "Abrir configurações da cesta" : "Open basket settings";
      physicsLauncherEl.title = label;
      physicsLauncherEl.setAttribute("aria-label", label);
    }
  };

  window.__messageBasket = {
    getRect: () => {
      if (!textareaField || window.innerWidth <= 900) return null;
      return textareaField.wrap.getBoundingClientRect();
    },
    getDocRect: () => {
      if (!textareaField || window.innerWidth <= 900) return null;
      const r = textareaField.wrap.getBoundingClientRect();
      return {
        left: r.left + window.scrollX,
        right: r.right + window.scrollX,
        top: r.top + window.scrollY,
        bottom: r.bottom + window.scrollY,
        width: r.width,
        height: r.height,
      };
    },
    getFill: () => (textareaField ? textareaField.fill : 0),
    getSurfaceY: () => {
      if (!textareaField) return 0;
      const r = textareaField.wrap.getBoundingClientRect();
      return r.top + r.height * (1 - textareaField.fill);
    },
    getPhysicsConfig: () => physicsCfg,
    collapseBasket: (dir = 1) => {
      const f = textareaField;
      if (!f) return;
      f.collapsing = true;
      f.rewindT = -1;
      f.collapseDropTimer = 0;
      f.fill = Math.max(f.fill, 0.9);
      f.sidesTriggered = true;
      const side = dir > 0 ? "sideR" : "sideL";
      f.cracks = f.cracks.filter((c) => c.kind === "bottom" || c.kind !== side);
      f.cracks.push({
        kind: side,
        xRatio: dir > 0 ? 1 : 0,
        yRatio: 0.52,
        stage: 3,
        age: 0,
        dropTimer: 0,
        seed: Math.random() * 100,
      });
    },
    rewindBasket: () => {
      const f = textareaField;
      if (!f) return;
      f.collapsing = false;
      f.fill = 0;
      f.cracks = [];
      f.sidesTriggered = false;
      f.fullDuration = 0;
      f.timeSinceCrack = 0;
      f.rewindT = 0;
      f.collapseDropTimer = 0;
    },
    resetBasket: () => {
      const f = textareaField;
      if (!f) return;
      f.collapsing = false;
      f.rewindT = -1;
      f.fill = 0;
      f.cracks = [];
      f.prevNotifyFill = 0;
      f.sidesTriggered = false;
      f.fullDuration = 0;
      f.timeSinceCrack = 0;
      f.idleBelowMin = 0;
      f.input.classList.remove("is-liquid-submerged");
      fillListeners.forEach((cb) => cb(0));
      f.wrap.classList.remove(
        "is-basket-collapsing",
        "collapse-left",
        "collapse-right",
        "is-time-rewinding"
      );
    },
    unlockPhysicsPanel: () => {
      if (!physicsPanelEl || window.innerWidth <= 900 || panelDismissed) return;
      panelUnlocked = true;
      panelManual = true;
      syncBasketTexts();
      physicsPanelEl.classList.add("is-visible");
    },
    autoUnlockPhysicsPanel: () => {
      if (!physicsPanelEl || window.innerWidth <= 900 || panelDismissed) return;
      panelUnlocked = true;
      panelManual = false;
      syncBasketTexts();
      physicsPanelEl.classList.add("is-visible");
    },
    showPhysicsLauncher: () => {
      if (!physicsLauncherEl || window.innerWidth <= 900 || !panelDismissed || panelUnlocked) return;
      // Called from the physics tick while blocks exist. Only touch the DOM
      // when the tab actually changes, and restart the idle timer at most
      // every 2s instead of once per frame.
      if (!physicsLauncherEl.classList.contains("is-visible")) {
        syncBasketTexts();
        physicsLauncherEl.classList.add("is-visible");
        launcherPingAt = 0;
      }
      const now = performance.now();
      if (now - launcherPingAt < 2000) return;
      launcherPingAt = now;
      clearTimeout(launcherHideTimer);
      launcherHideTimer = setTimeout(() => {
        physicsLauncherEl?.classList.remove("is-visible");
      }, 15000);
    },
    hidePhysicsLauncher: () => {
      clearTimeout(launcherHideTimer);
      physicsLauncherEl?.classList.remove("is-visible");
    },
    hidePhysicsUI: () => {
      clearTimeout(launcherHideTimer);
      // A manually opened panel stays under the user's control; only the
      // panel that opened itself when a block landed is auto-closed.
      if (!panelManual) {
        panelUnlocked = false;
        physicsPanelEl?.classList.remove("is-visible");
      }
      physicsLauncherEl?.classList.remove("is-visible");
    },
    onFillChange: (cb) => {
      if (typeof cb === "function") fillListeners.push(cb);
    },
    setHintVisible: (active) => {
      if (!textareaField) return;
      clearTimeout(basketHideTimer);
      clearTimeout(basketFadeTimer);
      if (active) {
        syncBasketTexts();
        textareaField.wrap.classList.remove("basket-fading");
        textareaField.wrap.classList.add("basket-active");
      } else {
        // Keep visible 1s after release, then fade out slowly
        basketHideTimer = setTimeout(() => {
          textareaField.wrap.classList.add("basket-fading");
          textareaField.wrap.classList.remove("basket-active");
          basketFadeTimer = setTimeout(() => {
            textareaField.wrap.classList.remove("basket-fading");
          }, 750);
        }, 1000);
      }
    },
  };

  updateDotAndTextVars();
  renderMenu();

  // Fixed overlay canvas for bottom leaks & curved side cascades down to the footer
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
  let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    vw = window.innerWidth;
    vh = window.innerHeight;
    leakCanvas.width = Math.floor(vw * dpr);
    leakCanvas.height = Math.floor(vh * dpr);
    leakCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    fields.forEach((f) => {
      const cw = Math.max(1, f.canvas.clientWidth || f.wrap.clientWidth);
      const ch = Math.max(1, f.canvas.clientHeight || f.wrap.clientHeight);
      f.canvas.width = Math.max(1, Math.floor(cw * dpr));
      f.canvas.height = Math.max(1, Math.floor(ch * dpr));
      f.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
  };
  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("load", resize);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(resize);
  }

  let pointerX = -9999;
  let pointerY = -9999;
  let pointerInside = false;
  let pointerOnBasketUI = false;
  let activeField = null;

  const findHoveredField = () => {
    if (!pointerInside || pointerOnBasketUI || window.__coffeeDragging || window.__basketCollapsing || window.innerWidth <= 900) return null;
    for (const f of fields) {
      const r = f.wrap.getBoundingClientRect();
      if (pointerX >= r.left && pointerX <= r.right && pointerY >= r.top && pointerY <= r.bottom) {
        f.pourHitXRatio = Math.max(0.08, Math.min(0.92, (pointerX - r.left) / Math.max(1, r.width)));
        return f;
      }
    }
    return null;
  };

  const updateHover = (e) => {
    pointerInside = true;
    pointerX = e.clientX;
    pointerY = e.clientY;
    const t = e.target;
    pointerOnBasketUI = !!(t && t.closest && t.closest(".basket-physics-panel, .basket-hint"));
    activeField = findHoveredField();
    window.__hoveringContactField = !!activeField;
  };

  window.addEventListener("pointermove", updateHover, { passive: true });
  window.addEventListener("mousemove", updateHover, { passive: true });
  document.addEventListener("mouseleave", () => {
    pointerInside = false;
    activeField = null;
    window.__hoveringContactField = false;
    window.__pourTargetSurfaceY = null;
  });

  const leakDrops = [];

  const spawnCrack = (f, kind) => {
    if (kind === "sideL") {
      if (f.cracks.some((c) => c.kind === "sideL")) return;
      f.cracks.push({
        kind: "sideL",
        xRatio: 0,
        yRatio: 0.42 + Math.random() * 0.24,
        stage: 1,
        age: 0,
        dropTimer: 0,
        seed: Math.random() * 100,
      });
    } else if (kind === "sideR") {
      if (f.cracks.some((c) => c.kind === "sideR")) return;
      f.cracks.push({
        kind: "sideR",
        xRatio: 1,
        yRatio: 0.42 + Math.random() * 0.24,
        stage: 1,
        age: 0,
        dropTimer: 0,
        seed: Math.random() * 100,
      });
    } else {
      // Pick random non-overlapping bottom xRatio
      let xRatio = 0.16 + Math.random() * 0.68;
      for (let tries = 0; tries < 6; tries++) {
        if (f.cracks.every((c) => c.kind !== "bottom" || Math.abs(c.xRatio - xRatio) > 0.16)) break;
        xRatio = 0.14 + Math.random() * 0.72;
      }
      f.cracks.push({
        kind: "bottom",
        xRatio,
        yRatio: 1,
        stage: 1,
        age: 0,
        dropTimer: 0,
        seed: Math.random() * 100,
      });
    }
  };

  const drawCrackGraphic = (ctx, c, fw, fh, fl) => {
    const cx = c.kind === "sideL" ? 2 : c.kind === "sideR" ? fw - 2 : fw * c.xRatio;
    const cy = c.kind === "bottom" ? fh - 1 : fh * c.yRatio;
    const dirX = c.kind === "sideL" ? 1 : c.kind === "sideR" ? -1 : 0;
    const dirY = c.kind === "bottom" ? -1 : 0;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Stage 1: small hairline crack; Stage 2 & 3: longer branched crack
    const scale = c.stage === 1 ? 0.55 : c.stage === 2 ? 1.0 : 1.15;
    ctx.strokeStyle = c.stage >= 2 ? "rgba(255, 244, 230, 0.85)" : "rgba(255, 244, 230, 0.55)";
    ctx.lineWidth = c.stage === 1 ? 1.2 : 1.8;

    ctx.beginPath();
    if (c.kind === "bottom") {
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - 4 * scale, cy - 8 * scale);
      ctx.lineTo(cx + 3 * scale, cy - 16 * scale);
      if (c.stage >= 2) {
        ctx.moveTo(cx - 4 * scale, cy - 8 * scale);
        ctx.lineTo(cx - 11 * scale, cy - 13 * scale);
        ctx.moveTo(cx + 3 * scale, cy - 16 * scale);
        ctx.lineTo(cx + 9 * scale, cy - 22 * scale);
      }
    } else {
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + dirX * 9 * scale, cy - 5 * scale);
      ctx.lineTo(cx + dirX * 18 * scale, cy + 3 * scale);
      if (c.stage >= 2) {
        ctx.moveTo(cx + dirX * 9 * scale, cy - 5 * scale);
        ctx.lineTo(cx + dirX * 15 * scale, cy - 13 * scale);
      }
    }
    ctx.stroke();

    // Stage 3: broken dark puncture hole
    if (c.stage === 3) {
      ctx.beginPath();
      if (c.kind === "bottom") {
        ctx.arc(cx, cy, 4.5, Math.PI, 0);
      } else {
        ctx.arc(cx, cy, 4.5, c.kind === "sideL" ? -Math.PI * 0.5 : Math.PI * 0.5, c.kind === "sideL" ? Math.PI * 0.5 : -Math.PI * 0.5);
      }
      ctx.fillStyle = "#070404";
      ctx.fill();
      ctx.strokeStyle = fl.crema;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    ctx.restore();
  };

  const footerEl = document.querySelector("footer.footer");
  let leakCanvasDirty = false;

  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;

    const isDesktop = window.innerWidth > 900 && !window.__coffeeDragging && !window.__basketCollapsing;
    const fl = currentFlavor;

    // Re-evaluate hovered field cleanly; skip heavy DOM work when completely idle off-screen
    activeField = findHoveredField();
    window.__hoveringContactField = !!activeField;

    const hasActiveSimulation = activeField || leakDrops.length > 0 || fields.some((f) => f.fill > 0 || f.cracks.length > 0 || f.canvasDirty);
    if (!hasActiveSimulation) {
      if (leakCanvasDirty) {
        leakCtx.clearRect(0, 0, vw, vh);
        leakCanvasDirty = false;
      }
      window.__pourTargetSurfaceY = null;
      requestAnimationFrame(tick);
      return;
    }

    const footerTop = footerEl ? footerEl.getBoundingClientRect().top : vh;
    if (leakCanvasDirty || leakDrops.length > 0) {
      leakCtx.clearRect(0, 0, vw, vh);
      leakCanvasDirty = false;
    }
    let nextSurfaceY = null;

    for (const f of fields) {
      const isPouring = isDesktop && activeField === f;
      const rect = f.wrap.getBoundingClientRect();
      const fw = rect.width;
      const fh = rect.height;

      if (f.rewindT >= 0) {
        // "Tape rewind": liquid rises back into the field, then vanishes.
        f.rewindT += dt;
        const p = Math.min(1, f.rewindT / 1.05);
        f.fill = Math.sin(p * Math.PI) * 0.82;
        f.pouring = false;
        f.sloshVel += (-f.slosh * 22 - f.sloshVel * 4.2) * dt;
        if (p >= 1) {
          f.rewindT = -1;
          f.fill = 0;
          f.prevNotifyFill = 0;
          f.cracks = [];
        }
      } else if (isPouring) {
        f.pouring = true;
        f.idleBelowMin = 0;
        const rate = f.isTextarea ? 0.28 : 0.34;
        f.fill = Math.min(0.96, f.fill + rate * dt);
        f.sloshVel += (Math.sin(now * 0.015) * 1.4 - f.slosh * 18 - f.sloshVel * 3.5) * dt;
        // Publish surface Y so cursor pour stream meets the rising surface cleanly
        nextSurfaceY = rect.top + fh * (1 - f.fill);
      } else {
        f.pouring = false;
        f.sloshVel += (-f.slosh * 22 - f.sloshVel * 4.2) * dt;
      }

      // --- Crack & Hole Lifecycle ---
      const activeHoles = f.cracks.filter((c) => {
        if (c.stage < 3) return false;
        if (c.kind === "bottom") return f.fill > 0;
        const holeFillLevel = 1 - c.yRatio;
        return f.fill >= holeFillLevel + 0.01;
      });

      const hasBrokenBottomHole = activeHoles.some((c) => c.kind === "bottom");

      // Liquid drains whenever there is at least one active open hole (even below MIN_FILL_FOR_CRACK!)
      if (activeHoles.length > 0 && f.fill > 0) {
        const perHoleRate = f.isTextarea ? 0.028 : 0.035;
        f.fill = Math.max(0, f.fill - activeHoles.length * perHoleRate * dt);
      }

      // Catastrophic side break: dump the whole content fast and spray it out
      // from the broken wall while the textarea is tipped over.
      if (f.collapsing) {
        f.fill = Math.max(0, f.fill - 0.58 * dt);
        f.collapseDropTimer += dt;
        if (f.fill > 0) {
          const dir = f.wrap.classList.contains("collapse-right") ? 1 : -1;
          const bx = dir > 0 ? rect.right - 2 : rect.left + 2;
          const by = rect.top + fh * 0.54;
          while (f.collapseDropTimer > 0.028) {
            f.collapseDropTimer -= 0.028;
            leakDrops.push({
              x: bx + (Math.random() - 0.5) * 10,
              y: by + (Math.random() - 0.5) * fh * 0.6,
              vy: 20 + Math.random() * 130,
              vx: dir * (120 + Math.random() * 300),
              r: 2.5 + Math.random() * 4.5,
              color: fl.liquidTop,
              rim: fl.crema,
              life: 0,
              maxLife: 1.3 + Math.random() * 0.5,
              stopY: footerTop,
            });
          }
        }
      }

      if (f.fill <= 0.004) {
        f.fill = 0;
        f.cracks = [];
        f.sidesTriggered = false;
        f.fullDuration = 0;
        f.timeSinceCrack = 0;
        f.idleBelowMin = 0;
      } else if (f.fill < MIN_FILL_FOR_CRACK) {
        f.fullDuration = 0;
        f.timeSinceCrack = 0;
        f.sidesTriggered = false;
        // If no open bottom hole exists below minimum, reset gently after short idle
        if (!hasBrokenBottomHole && !isPouring) {
          f.idleBelowMin += dt;
          if (f.idleBelowMin > 1.6) {
            f.fill = Math.max(0, f.fill - 0.14 * dt);
          }
        }
      } else {
        // Evolve existing cracks: stage 1 -> stage 2 -> stage 3 (broken hole)
        for (const c of f.cracks) {
          c.age += dt;
          if (c.stage === 1 && c.age >= 0.8) {
            c.stage = 2;
          } else if (c.stage === 2 && c.age >= 1.65) {
            c.stage = 3;
          }
        }

        // Probabilistic cracking based on fill & time (+ fixed max cap so user doesn't wait forever)
        f.timeSinceCrack += dt;
        const bottomCracks = f.cracks.filter((c) => c.kind === "bottom").length;
        const maxBottomCracks = f.isTextarea ? 3 : 2;

        if (bottomCracks < maxBottomCracks) {
          const probPerSec = 0.04 + f.fill * 0.24;
          const maxWait = f.fill >= 0.45 ? 5.8 : 8.8;
          const needTextareaMidExtra = f.isTextarea && f.fill >= 0.50 && bottomCracks < 2 && f.timeSinceCrack > 3.2;

          if (Math.random() < probPerSec * dt || f.timeSinceCrack >= maxWait || needTextareaMidExtra) {
            spawnCrack(f, "bottom");
            f.timeSinceCrack = 0;
          }
        }

        // Full-fill side blowout within 1.8 - 2.4 seconds max
        if (f.fill >= 0.90) {
          f.fullDuration += dt;
          if (!f.sidesTriggered) {
            const shouldBlowout = f.fullDuration >= 2.4 || (f.fullDuration >= 1.5 && Math.random() < 1.2 * dt);
            if (shouldBlowout) {
              f.sidesTriggered = true;
              spawnCrack(f, "sideL");
              spawnCrack(f, "sideR");
            }
          }
        } else {
          f.fullDuration = Math.max(0, f.fullDuration - dt * 0.5);
        }
      }

      f.slosh += f.sloshVel * dt;
      f.phase += dt * (isPouring ? 7.5 : 3.0);

      // Notify basket listeners whenever textarea liquid fill changes
      if (f.isTextarea && Math.abs(f.fill - f.prevNotifyFill) > 0.0008) {
        f.prevNotifyFill = f.fill;
        fillListeners.forEach((cb) => cb(f.fill));
      }

      // Update input text & placeholder contrast ONLY once liquid reaches text height
      const threshold = f.isTextarea ? 0.82 : 0.36;
      f.input.classList.toggle("is-liquid-submerged", f.fill >= threshold);

      const cw = Math.max(1, f.canvas.clientWidth || Math.floor(fw));
      const ch = Math.max(1, f.canvas.clientHeight || Math.floor(fh));
      const targetCW = Math.max(1, Math.floor(cw * dpr));
      const targetCH = Math.max(1, Math.floor(ch * dpr));
      if (Math.abs(f.canvas.width - targetCW) > 4 || Math.abs(f.canvas.height - targetCH) > 4) {
        f.canvas.width = targetCW;
        f.canvas.height = targetCH;
        f.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      const ctx = f.ctx;
      if (f.fill <= 0.005 && f.cracks.length === 0) {
        if (f.canvasDirty) {
          ctx.clearRect(0, 0, cw, ch);
          f.canvasDirty = false;
        }
        continue;
      }

      ctx.clearRect(0, 0, cw, ch);
      f.canvasDirty = true;

      if (f.fill > 0.005) {
        const surfaceY = ch * (1 - f.fill);
        const amp = (isPouring ? 3.8 : 1.6) + Math.min(3, Math.abs(f.slosh) * 2.5);

        const grad = ctx.createLinearGradient(0, surfaceY - 4, 0, ch);
        grad.addColorStop(0, fl.liquidTop);
        grad.addColorStop(1, fl.liquidBot);

        ctx.beginPath();
        ctx.moveTo(0, ch);
        for (let x = 0; x <= cw + 16; x += 16) {
          const distFromPour = Math.abs(x / Math.max(1, cw) - f.pourHitXRatio);
          const splashBump = isPouring ? Math.exp(-distFromPour * 8) * Math.sin(f.phase * 2.2) * 3.2 : 0;
          const y = surfaceY + Math.sin(x * 0.032 + f.phase) * amp + splashBump;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(cw, ch);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.beginPath();
        for (let x = 0; x <= cw + 16; x += 16) {
          const distFromPour = Math.abs(x / Math.max(1, cw) - f.pourHitXRatio);
          const splashBump = isPouring ? Math.exp(-distFromPour * 8) * Math.sin(f.phase * 2.2) * 3.2 : 0;
          const y = surfaceY + Math.sin(x * 0.032 + f.phase) * amp + splashBump;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = fl.crema;
        ctx.stroke();
      }

      // Draw evolving cracks & open holes inside the field
      for (const c of f.cracks) {
        drawCrackGraphic(ctx, c, cw, ch, fl);

        // Render external leaks only once broken (stage === 3) and liquid reaches the hole
        if (c.stage === 3 && f.fill >= 1 - c.yRatio + 0.01) {
          leakCanvasDirty = true;
          if (c.kind === "bottom") {
            const lx = rect.left + fw * c.xRatio;
            const ly = rect.bottom;
            if (ly > -20 && ly < vh + 20) {
              leakCtx.beginPath();
              leakCtx.moveTo(lx - 1.7, ly - 1);
              leakCtx.lineTo(lx + 1.7, ly - 1);
              leakCtx.lineTo(lx, ly + 11 + Math.sin(now * 0.02 + c.seed) * 3);
              leakCtx.closePath();
              leakCtx.fillStyle = fl.liquidTop;
              leakCtx.fill();

              c.dropTimer += dt;
              if (c.dropTimer > 0.16) {
                c.dropTimer = 0;
                leakDrops.push({
                  x: lx + (Math.random() - 0.5) * 2.5,
                  y: ly + 1,
                  vy: 48 + Math.random() * 36,
                  vx: (Math.random() - 0.5) * 14,
                  r: 2.2 + Math.random() * 1.5,
                  color: fl.liquidTop,
                  rim: fl.crema,
                  life: 0,
                  maxLife: 1.15,
                  stopY: footerTop,
                });
              }
            }
          } else {
            // Curved side cascade pouring all the way down to the footer!
            const isLeft = c.kind === "sideL";
            const sx = isLeft ? rect.left : rect.right;
            const sy = rect.top + fh * c.yRatio;
            const dir = isLeft ? -1 : 1;
            const arch = 22 * dir;
            const endY = Math.min(vh + 20, Math.max(sy + 40, footerTop));

            if (sy < vh + 40 && endY > -20) {
              const wobble = Math.sin(now * 0.012 + c.seed) * 2.5;
              const endX = sx + arch + wobble;

              const cGrad = leakCtx.createLinearGradient(sx, sy, endX, endY);
              cGrad.addColorStop(0, fl.crema);
              cGrad.addColorStop(0.18, fl.liquidTop);
              cGrad.addColorStop(1, fl.liquidBot);

              leakCtx.save();
              leakCtx.beginPath();
              leakCtx.moveTo(sx, sy - 2.2);
              leakCtx.quadraticCurveTo(sx + arch * 0.95, sy + 4, endX + 2.2, endY);
              leakCtx.lineTo(endX - 2.2, endY);
              leakCtx.quadraticCurveTo(sx + arch * 0.85, sy + 12, sx, sy + 2.6);
              leakCtx.closePath();
              leakCtx.fillStyle = cGrad;
              leakCtx.fill();

              // Little puddle / splash at the footer landing point
              if (footerTop <= vh + 10) {
                leakCtx.beginPath();
                leakCtx.ellipse(endX, footerTop, 11 + Math.sin(now * 0.02 + c.seed) * 2.5, 3.2, 0, 0, Math.PI * 2);
                leakCtx.fillStyle = fl.liquidTop;
                leakCtx.fill();
                leakCtx.strokeStyle = fl.crema;
                leakCtx.lineWidth = 1;
                leakCtx.stroke();
              }
              leakCtx.restore();

              // Occasional side splash droplet falling down the cascade
              c.dropTimer += dt;
              if (c.dropTimer > 0.22) {
                c.dropTimer = 0;
                leakDrops.push({
                  x: sx + arch * 0.75,
                  y: sy + 8,
                  vy: 85 + Math.random() * 45,
                  vx: dir * (10 + Math.random() * 16),
                  r: 2.0 + Math.random() * 1.4,
                  color: fl.liquidTop,
                  rim: fl.crema,
                  life: 0,
                  maxLife: 1.1,
                  stopY: footerTop,
                });
              }
            }
          }
        }
      }
    }

    window.__pourTargetSurfaceY = nextSurfaceY;

    // Update & draw falling drops (stopping cleanly at footerTop)
    if (leakDrops.length > 0) leakCanvasDirty = true;
    for (let i = leakDrops.length - 1; i >= 0; i--) {
      const d = leakDrops[i];
      d.life += dt;
      if (d.life >= d.maxLife || d.y >= d.stopY || d.y > vh + 20) {
        leakDrops.splice(i, 1);
        continue;
      }
      d.vy += 650 * dt;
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
