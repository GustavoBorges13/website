/* js/ambient-bg.js
 * Two-zone lightweight canvas backdrop:
 *  1. Home zone: world-anchored coffee liquid waves + gentle coffee bubbles (scrolls away naturally into About).
 *  2. Dark lower sections: viewport-wrapped 3D parallax starfield & cosmic dust that shifts upward as you scroll.
 */
(() => {
  const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced) return;

  const canvas = document.createElement("canvas");
  canvas.id = "ambient-bg-canvas";
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100vw",
    height: "100vh",
    pointerEvents: "none",
    zIndex: "1",
    // Force a stable compositor layer. Without this, Chromium can repaint the
    // transparent fixed canvas against the page backdrop on some GPUs, which
    // shows up as the home liquid "flickering" on production builds.
    transform: "translateZ(0)",
    willChange: "transform",
    backfaceVisibility: "hidden",
  });
  document.body.prepend(canvas);

  const ctx = canvas.getContext("2d");
  let w = window.innerWidth;
  let h = window.innerHeight;
  // Draw at the display density (capped at 2x). A 1x canvas stretched onto a
  // HiDPI screen makes the thin moving wave edges shimmer, which reads as
  // flickering. Cap at 2x to keep fillrate sane on 3x phones.
  let dpr = Math.min(2, window.devicePixelRatio || 1);

  const homeEl = document.getElementById("home");
  let homeH = homeEl ? homeEl.offsetHeight : h;

  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    homeH = homeEl ? homeEl.offsetHeight : h;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const bw = Math.max(1, Math.round(w * dpr));
    const bh = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    // Draw in CSS pixels; the transform maps us onto the denser backing store.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  // Zone 1: Coffee bubbles (live only inside Home section)
  const bubbleCount = Math.min(20, Math.max(10, Math.floor(w / 85)));
  const bubbles = Array.from({ length: bubbleCount }, () => ({
    x: Math.random() * w,
    y: Math.random() * homeH,
    r: 1.5 + Math.random() * 3.2,
    vy: -(10 + Math.random() * 14),
    vx: (Math.random() - 0.5) * 7,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.08 + Math.random() * 0.14,
    ring: Math.random() > 0.45,
  }));

  // Zone 2: Viewport-wrapped space stars & cosmic motes (only visible particles drawn)
  const starCount = Math.min(62, Math.max(28, Math.floor(w / 24)));
  const stars = Array.from({ length: starCount }, () => {
    const tier = Math.random();
    const depth = tier < 0.45 ? 0.18 : tier < 0.8 ? 0.36 : 0.62;
    return {
      x: Math.random(),
      y: Math.random(),
      r: depth < 0.25 ? 0.9 : depth < 0.45 ? 1.35 : 1.9,
      depth,
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.8 + Math.random() * 1.6,
      alpha: 0.22 + depth * 0.55,
      warm: Math.random() > 0.72,
    };
  });

  const makeDustSprite = (rgb, alpha) => {
    const s = 64;
    const c = document.createElement("canvas");
    c.width = s;
    c.height = s;
    const sctx = c.getContext("2d");
    const g = sctx.createRadialGradient(s * 0.5, s * 0.5, 1, s * 0.5, s * 0.5, s * 0.5);
    g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, s, s);
    return c;
  };
  const dustWarmSprite = makeDustSprite("195, 155, 113", 0.035);
  const dustCoolSprite = makeDustSprite("180, 198, 255", 0.032);

  const dustCount = 12;
  const cosmicDust = Array.from({ length: dustCount }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 18 + Math.random() * 32,
    depth: 0.28 + Math.random() * 0.25,
    alpha: 0.5 + Math.random() * 0.5,
    warm: Math.random() > 0.5,
  }));

  let t = 0;
  let last = performance.now();

  const drawHomeLiquid = (sy, homeAlpha) => {
    // Anchor waves near bottom edge of #home so scrolling down moves them up cleanly
    const anchorY = homeH - 50 - sy;
    if (anchorY < -160 || anchorY > h + 160) return;

    const drawRibbon = (offsetY, amp, freq, speed, phaseOffset, topRgba, midRgba) => {
      const base = anchorY + offsetY;
      const topY = base - amp * 1.6;
      const botY = base + 125;

      const grad = ctx.createLinearGradient(0, topY, 0, botY);
      grad.addColorStop(0, topRgba);
      grad.addColorStop(0.45, midRgba);
      grad.addColorStop(1, "rgba(15, 9, 11, 0)");

      ctx.beginPath();
      ctx.moveTo(0, botY);
      for (let x = 0; x <= w + 40; x += 40) {
        const y =
          base +
          Math.sin(x * freq + t * speed + phaseOffset) * amp +
          Math.cos(x * freq * 0.55 - t * speed * 0.65 + phaseOffset) * (amp * 0.45);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, botY);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    };

    ctx.save();
    ctx.globalAlpha = homeAlpha;
    drawRibbon(-20, 15, 0.0028, 0.55, 0, "rgba(87, 48, 34, 0.32)", "rgba(87, 48, 34, 0.12)");
    drawRibbon(-6, 11, 0.0038, 0.75, 1.9, "rgba(195, 155, 113, 0.12)", "rgba(195, 155, 113, 0.03)");
    ctx.restore();
  };

  const drawHomeBubbles = (dt, sy, homeAlpha) => {
    if (homeAlpha <= 0.01) return;
    for (const b of bubbles) {
      b.phase += dt * 1.1;
      b.y += b.vy * dt;
      b.x += (b.vx + Math.sin(b.phase) * 6) * dt;
      if (b.y < 10) {
        b.y = homeH - 12;
        b.x = Math.random() * w;
      }
      if (b.x < -10) b.x = w + 10;
      if (b.x > w + 10) b.x = -10;

      const screenY = b.y - sy;
      if (screenY < -12 || screenY > h + 12) continue;

      const a = b.alpha * homeAlpha;
      ctx.beginPath();
      ctx.arc(b.x, screenY, b.r, 0, Math.PI * 2);
      if (b.ring) {
        ctx.strokeStyle = `rgba(195, 155, 113, ${a.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(195, 155, 113, ${(a * 0.75).toFixed(3)})`;
        ctx.fill();
      }
    }
  };

  const drawSpaceField = (sy, spaceAlpha) => {
    if (spaceAlpha <= 0.01) return;
    const wrapH = h + 120;
    const transitionY = Math.max(0, homeH * 0.72 - sy);

    ctx.save();
    // Clip stars so they never appear inside the upper warm Home region
    if (transitionY > 0) {
      ctx.beginPath();
      ctx.rect(0, transitionY, w, Math.max(0, h - transitionY));
      ctx.clip();
    }

    // Soft cosmic nebula wisps (pre-rendered sprites: zero per-frame gradient allocations)
    for (const d of cosmicDust) {
      const sx = d.x * w;
      const rawY = d.y * wrapH - sy * d.depth;
      const screenY = ((rawY % wrapH) + wrapH) % wrapH - 60;
      if (screenY < -d.r || screenY > h + d.r) continue;
      ctx.globalAlpha = d.alpha * spaceAlpha;
      ctx.drawImage(d.warm ? dustWarmSprite : dustCoolSprite, sx - d.r, screenY - d.r, d.r * 2, d.r * 2);
    }
    ctx.globalAlpha = 1;

    // Parallax stars moving upward as user scrolls down
    for (const s of stars) {
      const sx = s.x * w;
      const rawY = s.y * wrapH - sy * s.depth;
      const screenY = ((rawY % wrapH) + wrapH) % wrapH - 60;
      if (screenY < -6 || screenY > h + 6) continue;

      const twinkle = 0.65 + 0.35 * Math.sin(t * s.twinkleSpeed + s.phase);
      const a = s.alpha * twinkle * spaceAlpha;
      ctx.beginPath();
      ctx.arc(sx, screenY, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.warm
        ? `rgba(232, 200, 162, ${a.toFixed(3)})`
        : `rgba(226, 234, 255, ${a.toFixed(3)})`;
      ctx.fill();
    }

    ctx.restore();
  };

  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;

    ctx.clearRect(0, 0, w, h);

    const sy = window.scrollY || 0;
    const wikiOpen = document.body.classList.contains("wiki-open");

    if (!wikiOpen) {
      const homeAlpha = Math.max(0, Math.min(1, 1 - Math.max(0, sy - homeH * 0.35) / (homeH * 0.55)));
      const spaceAlpha = Math.max(0, Math.min(1, (sy - homeH * 0.25) / (homeH * 0.55)));

      drawHomeLiquid(sy, homeAlpha);
      drawHomeBubbles(dt, sy, homeAlpha);
      drawSpaceField(sy, spaceAlpha);
    } else {
      // Subtle space stars inside dark Wiki view
      drawSpaceField(sy, 0.45);
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
})();
