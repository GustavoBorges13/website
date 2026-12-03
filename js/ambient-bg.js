/* js/ambient-bg.js
 * Subtle low-opacity ambient liquid ribbons and floating coffee motes.
 * Designed to add quiet depth without distracting from content.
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
  });
  document.body.prepend(canvas);

  const ctx = canvas.getContext("2d");
  let w = window.innerWidth;
  let h = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  // Subtle ambient drifting coffee/gold motes
  const moteCount = Math.min(26, Math.max(12, Math.floor(w / 65)));
  const motes = Array.from({ length: moteCount }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: 1.1 + Math.random() * 2.2,
    vy: -(6 + Math.random() * 12),
    vx: (Math.random() - 0.5) * 6,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.04 + Math.random() * 0.08,
  }));

  // Two gentle organic liquid waves along bottom + soft side glow
  let t = 0;
  let last = performance.now();

  const drawWave = (baseY, amp, freq, speed, phaseOffset, fill) => {
    const scrollShift = (window.scrollY || 0) * 0.0008;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 40; x += 40) {
      const y =
        baseY +
        Math.sin(x * freq + t * speed + phaseOffset + scrollShift) * amp +
        Math.cos(x * freq * 0.55 - t * speed * 0.7 + phaseOffset) * (amp * 0.45);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;

    ctx.clearRect(0, 0, w, h);

    // Gentle soft corner glow (subtle espresso warmth)
    const g = ctx.createRadialGradient(w * 0.88, h * 0.18, 20, w * 0.88, h * 0.18, Math.max(w, h) * 0.42);
    g.addColorStop(0, "rgba(195, 155, 113, 0.045)");
    g.addColorStop(1, "rgba(195, 155, 113, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Two slow liquid waves near bottom
    drawWave(h * 0.88, 22, 0.0028, 0.45, 0, "rgba(87, 48, 34, 0.09)");
    drawWave(h * 0.92, 16, 0.0036, 0.62, 2.1, "rgba(195, 155, 113, 0.045)");

    // Subtle rising motes
    for (const m of motes) {
      m.phase += dt * 0.9;
      m.y += m.vy * dt;
      m.x += (m.vx + Math.sin(m.phase) * 5) * dt;
      if (m.y < -12) {
        m.y = h + 12;
        m.x = Math.random() * w;
      }
      if (m.x < -12) m.x = w + 12;
      if (m.x > w + 12) m.x = -12;

      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(195, 155, 113, ${m.alpha.toFixed(3)})`;
      ctx.fill();
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
})();
