/* js/coffee-cursor.js
 * Centered cartoon coffee mug cursor with 2D liquid slosh,
 * spill droplets on fast movement, rising steam, brown arrow over clickables,
 * and tilted pouring stream when hovering Contact form inputs.
 */
(() => {
  const isTouchOnly =
    window.matchMedia &&
    window.matchMedia("(pointer: coarse)").matches &&
    !window.matchMedia("(any-pointer: fine)").matches;
  const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (isTouchOnly || prefersReduced) return;

  const FALLBACK_FLAVORS = {
    espresso: { liquidTop: "#5c2f1b", liquidBot: "#24110a", crema: "#C39B71" },
    caramel: { liquidTop: "#ad7035", liquidBot: "#633a16", crema: "#f5dec0" },
    matcha: { liquidTop: "#4f8a3b", liquidBot: "#224518", crema: "#d2ebb8" },
    galaxy: { liquidTop: "#6366f1", liquidBot: "#262266", crema: "#c7d2fe" },
    berry: { liquidTop: "#be4b68", liquidBot: "#6b1b32", crema: "#fbcfe8" },
  };

  const getFlavor = () => {
    if (window.__coffeeFlavor) return window.__coffeeFlavor;
    try {
      const id = localStorage.getItem("coffee_flavor");
      if (id && FALLBACK_FLAVORS[id]) return FALLBACK_FLAVORS[id];
    } catch {}
    return FALLBACK_FLAVORS.espresso;
  };

  const canvas = document.createElement("canvas");
  canvas.id = "coffee-cursor-canvas";
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100vw",
    height: "100vh",
    pointerEvents: "none",
    zIndex: "10050",
  });
  document.body.appendChild(canvas);
  document.documentElement.classList.add("has-coffee-cursor");
  document.body.classList.add("has-coffee-cursor");

  const ctx = canvas.getContext("2d");
  let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  let width = window.innerWidth;
  let height = window.innerHeight;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  let visible = false;
  let hoveringInteractive = false;
  let hoveringContactInput = false;
  let nearRail = false;
  let hoverProgress = 0;
  let arrowModeProgress = 0;
  let pourProgress = 0;
  let hoverSpin = 0;

  let mx = width * 0.5;
  let my = height * 0.5;
  let prevMx = mx;
  let prevMy = my;

  let cx = mx;
  let cy = my;
  let cvx = 0;
  let cvy = 0;
  let cupAngle = 0;
  let cupAngleVel = 0;
  let squash = 0;
  let squashVel = 0;

  let liquidAngle = 0;
  let liquidVel = 0;
  let wavePhase = 0;

  const drops = [];
  const steam = [];
  let steamTimer = 0;
  let spillCooldown = 0;

  const CLICKABLE_SEL =
    "a, button, input[type='range'], .basket-slider-row, .flavor-btn, .flavor-option, [role='tab'], .btn, .btn-wiki, .filter-btn, .wiki-media, .gallery-thumb-btn, .close-lightbox, .scroll-rail-dot, #menu-icon, .basket-physics-btn";
  const SMALL_ASSIST_SEL =
    ".basket-physics-btn, .basket-config-launcher, .flavor-btn, .flavor-option, .scroll-rail-dot, .scroll-top, .lang-btn, .filter-btn, #menu-icon";
  const CUP_ASSIST_SEL = `${SMALL_ASSIST_SEL}, .basket-slider-row`;
  // A click anywhere on the drawn mug should act as a click on whatever sits
  // under it, not only on the curated small controls above.
  const CUP_CLICK_SEL = `${CLICKABLE_SEL}, .basket-slider-row`;

  // Outline of the mug: body is about 30x28px and the handle reaches ~+20px.
  // Sampling these points lets a click anywhere on the drawn mug activate the
  // element underneath it, even when the OS pointer is a few pixels away.
  const CUP_HIT_OFFSETS = [
    [0, 0],
    [-15, 0], [15, 0], [20, 2], [16, 6],
    [0, -14], [0, 14], [0, 17],
    [-10, -12], [10, -12], [-10, 12], [10, 12],
  ];
  const CUP_HOVER_OFFSETS = [
    [0, 0], [-15, 0], [15, 0], [20, 2], [0, -14], [0, 14],
  ];

  const checkRailProximity = (x, y) => {
    const rail = document.getElementById("scrollRail");
    if (!rail || document.body.classList.contains("wiki-open") || document.body.classList.contains("no-scroll")) {
      if (rail) rail.classList.remove("is-near");
      return false;
    }
    const style = window.getComputedStyle(rail);
    if (style.display === "none" || style.opacity === "0") return false;
    const r = rail.getBoundingClientRect();
    const near = x >= r.left - 44 && x <= r.right + 22 && y >= r.top - 28 && y <= r.bottom + 28;
    rail.classList.toggle("is-near", near);
    return near;
  };

  const spawnSteam = (x, y, count = 1, boost = 1) => {
    for (let i = 0; i < count; i++) {
      if (steam.length > 26) break;
      steam.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y - 12 + (Math.random() - 0.5) * 4,
        vx: (Math.random() - 0.5) * 14 * boost,
        vy: -(24 + Math.random() * 22) * boost,
        r: 2.5 + Math.random() * 3.4,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.55,
        wobble: Math.random() * Math.PI * 2,
      });
    }
  };

  const spawnSplash = (x, y, dir, speed) => {
    const fl = getFlavor();
    const count = Math.min(3, 1 + Math.floor(speed / 1200));
    for (let i = 0; i < count; i++) {
      if (drops.length > 28) break;
      drops.push({
        x: x + dir * 9 + (Math.random() - 0.5) * 4,
        y: y - 10,
        vx: dir * (55 + Math.random() * 95) + cvx * 0.15,
        vy: -(75 + Math.random() * 95),
        r: 2.0 + Math.random() * 2.2,
        color: fl.liquidTop,
        rim: fl.crema,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.25,
      });
    }
  };

  const findCupTarget = (x, y, selector, thorough) => {
    const cupX = cx;
    const cupY = cy - pourProgress * 8;
    const nearCup = Math.hypot(cupX - x, cupY - y) <= 38;
    const anchors = [];
    if (nearCup) anchors.push([cupX, cupY]);
    if (thorough || !nearCup) anchors.push([x, y]);

    const offsets = thorough ? CUP_HIT_OFFSETS : CUP_HOVER_OFFSETS;
    const refX = nearCup ? cupX : x;
    const refY = nearCup ? cupY : y;
    let best = null;

    for (const [ax, ay] of anchors) {
      for (const [dx, dy] of offsets) {
        const px = ax + dx;
        const py = ay + dy;
        if (px < 0 || py < 0 || px > width || py > height) continue;
        const el = document.elementFromPoint(px, py);
        const hit = el && el.closest && el.closest(selector);
        if (!hit) continue;
        const r = hit.getBoundingClientRect();
        const hx = r.left + r.width * 0.5;
        const hy = r.top + r.height * 0.5;
        const d = (hx - refX) ** 2 + (hy - refY) ** 2;
        if (!best || d < best.d) best = { el: hit, x: px, y: py, d };
      }
    }
    return best;
  };

  const updatePointer = (e) => {
    visible = true;
    mx = e.clientX;
    my = e.clientY;
    const t = e.target;
    const overConveyor = !!(t && t.closest && t.closest(".conveyor-item"));
    const overInput = !!window.__hoveringContactField || !!(t && t.closest && t.closest("#contact input, #contact textarea"));
    hoveringContactInput = !window.__coffeeDragging && overInput;
    const directHit = !overConveyor && !overInput && !window.__coffeeDragging && !!(t && t.closest && t.closest(CLICKABLE_SEL));
    const edgeHit = !directHit && !overConveyor && !overInput && !window.__coffeeDragging && !!findCupTarget(mx, my, CUP_ASSIST_SEL, false);
    hoveringInteractive = directHit || edgeHit;
    nearRail = !window.__coffeeDragging && checkRailProximity(mx, my);
  };

  window.addEventListener("pointermove", updatePointer, { passive: true });
  window.addEventListener("mousemove", updatePointer, { passive: true });

  // Start a slider scrub when the mug body overlaps the row but the OS pointer
  // itself is just outside it (the mug is spring-followed and lags slightly).
  window.addEventListener("pointerdown", (e) => {
    if (!visible || window.__coffeeDragging || !e.isTrusted || e.button !== 0) return;
    if (window.__hoveringContactField) return;
    const t = e.target;
    if (t && t.closest && t.closest(`${CLICKABLE_SEL}, .conveyor-item, #contact input, #contact textarea`)) return;
    const hit = findCupTarget(e.clientX, e.clientY, ".basket-slider-row", true);
    if (hit && typeof hit.el.__cupBeginScrub === "function") {
      e.preventDefault();
      hit.el.__cupBeginScrub(hit.x);
    }
  }, true);

  window.addEventListener("click", (e) => {
    if (!visible || window.__coffeeDragging || !e.isTrusted) return;
    if (window.__hoveringContactField) return;
    const t = e.target;
    if (t && t.closest && t.closest(`${CLICKABLE_SEL}, .conveyor-item, #contact input, #contact textarea`)) return;
    const assistTarget = findCupTarget(e.clientX, e.clientY, CUP_CLICK_SEL, true);
    if (!assistTarget) return;
    if (assistTarget.el.closest(".conveyor-item, #contact input, #contact textarea")) return;
    if (assistTarget.el.matches(".basket-slider-row") && typeof assistTarget.el.__cupScrubTo === "function") {
      assistTarget.el.__cupScrubTo(assistTarget.x);
      return;
    }
    assistTarget.el.click();
  });

  window.addEventListener("mousedown", () => {
    if (!visible) return;
    squashVel -= 4.5;
    liquidVel += (Math.random() > 0.5 ? 1 : -1) * 5.8;
    spawnSteam(cx, cy - 10, 3, 1.35);
  });

  document.addEventListener("mouseleave", () => {
    visible = false;
    nearRail = false;
    hoveringContactInput = false;
    document.getElementById("scrollRail")?.classList.remove("is-near");
  });

  const drawHoverRing = () => {
    if (hoverProgress <= 0.01) return;

    const pulse = 1 + Math.sin(hoverSpin * 2.6) * 0.07;
    const baseR = (21 + hoverProgress * 8) * pulse;

    ctx.save();
    ctx.translate(mx, my);

    ctx.beginPath();
    ctx.arc(0, 0, baseR, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 252, 247, ${(0.85 * hoverProgress).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.shadowColor = "rgba(255, 255, 255, 0.7)";
    ctx.shadowBlur = 12 * hoverProgress;
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(0, 0, baseR, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 250, 245, ${(0.09 * hoverProgress).toFixed(3)})`;
    ctx.fill();

    ctx.rotate(hoverSpin);
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, baseR + 5.5, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.55 * hoverProgress).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();
  };

  const drawArrowCursor = () => {
    if (arrowModeProgress <= 0.02) return;
    ctx.save();
    ctx.translate(mx, my);
    ctx.globalAlpha = arrowModeProgress;
    const scale = 0.78 + arrowModeProgress * 0.28;
    ctx.scale(scale, scale);

    if (hoveringInteractive) {
      const pulse = 1 + Math.sin(hoverSpin * 2.4) * 0.08;
      const r = 16 * pulse;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 250, 244, 0.12)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 252, 247, 0.88)";
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(15, 11);
    ctx.lineTo(7.5, 12.2);
    ctx.lineTo(11, 20);
    ctx.lineTo(8, 21.4);
    ctx.lineTo(4.5, 13.6);
    ctx.lineTo(0.2, 18.2);
    ctx.closePath();

    ctx.fillStyle = "#6c3923";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = hoveringInteractive ? "#fffaf2" : "#C39B71";
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  };

  const drawPourStream = (rimX, rimY, fl) => {
    if (pourProgress <= 0.15) return;
    const targetSurfaceY = typeof window.__pourTargetSurfaceY === "number" ? window.__pourTargetSurfaceY : (rimY + 26);
    const rawLen = targetSurfaceY - rimY;
    // If cursor mug is already at or below the liquid surface inside the field, skip falling stream
    if (rawLen <= 3) return;

    const len = Math.min(240, rawLen) * pourProgress;
    const sway = Math.sin(wavePhase * 1.9) * 1.8;

    ctx.save();
    ctx.globalAlpha = Math.min(1, (pourProgress - 0.1) * 1.15);

    const streamGrad = ctx.createLinearGradient(rimX, rimY, rimX - 4, rimY + len);
    streamGrad.addColorStop(0, fl.crema);
    streamGrad.addColorStop(0.25, fl.liquidTop);
    streamGrad.addColorStop(1, fl.liquidBot);

    ctx.beginPath();
    ctx.moveTo(rimX - 2.3, rimY);
    ctx.quadraticCurveTo(rimX - 3 + sway, rimY + len * 0.55, rimX - 4.2 + sway, rimY + len);
    ctx.lineTo(rimX + 0.8 + sway, rimY + len);
    ctx.quadraticCurveTo(rimX + 1.5 + sway, rimY + len * 0.55, rimX + 2.2, rimY);
    ctx.closePath();
    ctx.fillStyle = streamGrad;
    ctx.fill();

    const dropR = 1.8 + Math.abs(Math.sin(wavePhase * 2.5)) * 1.2;
    ctx.beginPath();
    ctx.arc(rimX - 1.6 + sway, rimY + len + 1, dropR, 0, Math.PI * 2);
    ctx.fillStyle = fl.crema;
    ctx.fill();

    ctx.restore();
  };

  const drawCartoonMug = () => {
    const fl = getFlavor();
    const hoverScale = 1 + hoverProgress * 0.08;
    const sx = (1 + squash) * hoverScale;
    const sy = (1 - squash * 0.85) * hoverScale;

    // Tilt left when pouring onto Contact inputs
    const pourTilt = -0.74 * pourProgress;
    const totalAngle = cupAngle + pourTilt;
    const mugTopY = -13;
    const mugHalfW = 14;

    // Compute world position of left rim lip for the pouring liquid stream
    const lipLocalX = -mugHalfW + 1.5;
    const lipLocalY = mugTopY + 1;
    const cosA = Math.cos(totalAngle);
    const sinA = Math.sin(totalAngle);
    const rimWorldX = cx + (lipLocalX * cosA - lipLocalY * sinA) * sx;
    const rimWorldY = (cy - pourProgress * 8) + (lipLocalX * sinA + lipLocalY * cosA) * sy;

    if (pourProgress > 0.15) {
      drawPourStream(rimWorldX, rimWorldY, fl);
    }

    ctx.save();
    ctx.translate(cx, cy - pourProgress * 8);
    ctx.rotate(totalAngle);
    ctx.scale(sx, sy);

    const strokeCol = "#140b09";
    const mugW = 28;
    const mugH = 26;
    const topY = mugTopY;
    const botY = topY + mugH;

    // Handle (right side)
    ctx.beginPath();
    ctx.arc(mugW / 2 - 1, topY + 13, 7, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.lineWidth = 5.2;
    ctx.strokeStyle = strokeCol;
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = hoverProgress > 0.2 ? "#fff8f0" : "#e8d6c3";
    ctx.stroke();

    // Inner cup cavity
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-mugW / 2 + 2, topY + 2);
    ctx.lineTo(mugW / 2 - 2, topY + 2);
    ctx.lineTo(mugW / 2 - 4, botY - 3);
    ctx.quadraticCurveTo(0, botY + 2, -mugW / 2 + 4, botY - 3);
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = "#2b1c17";
    ctx.fillRect(-20, topY, 40, 35);

    ctx.save();
    ctx.translate(0, topY + 10);
    ctx.rotate(liquidAngle - totalAngle * 0.55);

    const waveAmp = Math.min(4.2, Math.abs(liquidVel) * 0.35 + 0.8);
    const wy = Math.sin(wavePhase) * waveAmp;

    const grad = ctx.createLinearGradient(0, -4, 0, 22);
    grad.addColorStop(0, fl.liquidTop);
    grad.addColorStop(1, fl.liquidBot);
    ctx.beginPath();
    ctx.moveTo(-26, wy);
    ctx.quadraticCurveTo(-8, -wy, 0, wy * 0.5);
    ctx.quadraticCurveTo(10, wy * 1.4, 26, -wy);
    ctx.lineTo(26, 28);
    ctx.lineTo(-26, 28);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-26, wy);
    ctx.quadraticCurveTo(-8, -wy, 0, wy * 0.5);
    ctx.quadraticCurveTo(10, wy * 1.4, 26, -wy);
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = fl.crema;
    ctx.stroke();

    ctx.restore();
    ctx.restore();

    // Mug outer body
    ctx.beginPath();
    ctx.moveTo(-mugW / 2, topY);
    ctx.lineTo(mugW / 2, topY);
    ctx.lineTo(mugW / 2 - 2.5, botY - 2);
    ctx.quadraticCurveTo(0, botY + 4, -mugW / 2 + 2.5, botY - 2);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 245, 235, 0.14)";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = hoverProgress > 0.2 ? "#ffffff" : "#f2e3d2";
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-mugW / 2 + 4.5, topY + 5);
    ctx.lineTo(-mugW / 2 + 5.5, botY - 6);
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, topY, mugW / 2, 3.2, 0, 0, Math.PI * 2);
    ctx.strokeStyle = hoverProgress > 0.2 ? "#ffffff" : "#f2e3d2";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  };

  let wasCursorDirty = true;
  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;

    if (!visible && steam.length === 0 && drops.length === 0) {
      if (wasCursorDirty) {
        ctx.clearRect(0, 0, width, height);
        wasCursorDirty = false;
      }
      requestAnimationFrame(tick);
      return;
    }
    wasCursorDirty = true;
    ctx.clearRect(0, 0, width, height);

    const mvx = (mx - prevMx) / Math.max(dt, 0.004);
    const mvy = (my - prevMy) / Math.max(dt, 0.004);
    prevMx = mx;
    prevMy = my;
    const speed = Math.hypot(mvx, mvy);

    const targetHover = hoveringInteractive ? 1 : 0;
    hoverProgress += (targetHover - hoverProgress) * Math.min(1, dt * 14);
    const targetArrow = (hoveringInteractive || nearRail) ? 1 : 0;
    arrowModeProgress += (targetArrow - arrowModeProgress) * Math.min(1, dt * 18);
    const targetPour = hoveringContactInput ? 1 : 0;
    pourProgress += (targetPour - pourProgress) * Math.min(1, dt * 12);
    hoverSpin += dt * (hoveringInteractive ? 2.4 : 0.8);

    const springK = 380;
    const springDamp = 24;
    const ax = (mx - cx) * springK - cvx * springDamp;
    const ay = (my - cy) * springK - cvy * springDamp;
    cvx += ax * dt;
    cvy += ay * dt;
    cx += cvx * dt;
    cy += cvy * dt;

    const targetCupAngle = Math.max(-0.42, Math.min(0.42, cvx * 0.00055));
    cupAngleVel += ((targetCupAngle - cupAngle) * 150 - cupAngleVel * 14) * dt;
    cupAngle += cupAngleVel * dt;

    const targetSquash = Math.max(-0.14, Math.min(0.14, (Math.abs(cvx) - Math.abs(cvy)) * 0.00012));
    squashVel += ((targetSquash - squash) * 180 - squashVel * 13) * dt;
    squash += squashVel * dt;

    const sloshForce = -ax * 0.00018 + (mvx - cvx) * 0.00045;
    liquidVel += (sloshForce * 60 - liquidAngle * 55 - liquidVel * 4.5) * dt;
    liquidAngle = Math.max(-0.75, Math.min(0.75, liquidAngle + liquidVel * dt));
    wavePhase += dt * (4.5 + Math.min(10, speed * 0.005));

    spillCooldown = Math.max(0, spillCooldown - dt);
    if (visible && (Math.abs(liquidAngle) > 0.36 || speed > 1350) && spillCooldown <= 0) {
      const dir = liquidAngle >= 0 ? 1 : -1;
      spawnSplash(cx, cy, dir, speed);
      spillCooldown = 0.09;
    }

    steamTimer += dt;
    if (visible && steamTimer > 0.14) {
      steamTimer = 0;
      spawnSteam(cx, cy - 8, 1, 1);
    }

    for (let i = steam.length - 1; i >= 0; i--) {
      const s = steam[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        steam.splice(i, 1);
        continue;
      }
      const p = s.life / s.maxLife;
      s.x += (s.vx + Math.sin(s.wobble + s.life * 6) * 12) * dt;
      s.y += s.vy * dt;
      const alpha = (1 - p) * 0.34;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * (0.7 + p * 1.1), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 240, 224, ${alpha.toFixed(3)})`;
      ctx.fill();
    }

    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.life += dt;
      if (d.life >= d.maxLife) {
        drops.splice(i, 1);
        continue;
      }
      d.vy += 880 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      const alpha = 1 - d.life / d.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fillStyle = d.color;
      ctx.fill();
      ctx.strokeStyle = d.rim;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }

    if (visible) {
      if (arrowModeProgress < 0.98) {
        ctx.save();
        ctx.globalAlpha = 1 - arrowModeProgress;
        drawHoverRing();
        drawCartoonMug();
        ctx.restore();
      }
      drawArrowCursor();
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
})();
