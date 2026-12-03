# AI & Developer Handoff Guide (`gustavos.xyz`)

Static portfolio site for Gustavo Borges (`/home/gustavos/website`), deployed as static assets (HTML + CSS + vanilla JS) behind Cloudflare (`cache-control: public, max-age=86400` on CSS/JS).

## 1. Repository Layout & Script Load Order

Scripts are loaded in strict order at the bottom of `index.html`:

1. `js/data.js`: Static data for timeline/experience, projects cards, and wiki modal content.
2. `js/script.js`: Core UI, i18n (`pt-BR` / `en`), theme/filters, `#scrollRail` custom scrollbar, wiki viewer, gallery lightbox, and **`ProfileEgg`** (hero avatar hatching + draggable/throwable mascot physics).
3. `js/ambient-bg.js`: Full-viewport canvas (`#ambient-bg-canvas`, `z-index: 1`, `dpr = 1`) rendering hero liquid ribbons/bubbles and lower-section parallax starfield + pre-rendered nebula sprites.
4. `js/coffee-pour.js`: Desktop coffee flavor picker (`#coffeeFlavorPicker`), pourable `#contact` input wrappers (`.pour-field-wrap`), liquid fill/cracks/leaks (`#coffee-leak-canvas`, `z-index: 15`), `#basketHint`, and `#basketPhysicsPanel` sliders.
5. `js/coffee-cursor.js`: Desktop custom coffee mug canvas cursor (`#coffee-cursor-canvas`, `z-index: 10050`), pouring stream, brown pointer arrow over interactive targets, and whole-cup hit assist (the drawn mug body + handle act as the hit area, including slider scrubbing).
6. `js/footer-conveyor.js`: Footer conveyor belt (`#footerConveyor`), draggable/throwable blocks, HTTP 418 circus iris transition (`/418.html`), U-wall basket physics, magnetic corner drag, buoyancy/ejection, block-to-block collisions, and adoption bridge for `ProfileEgg` balls.

CSS modules loaded via `css/style.css`:
- `css/base.css` (reset, typography, custom scrollbar hiding, fixed background layer `body::before`, `is-dragging-toy` / `has-coffee-cursor`, `.noscript-banner`)
- `css/components.css` (header widgets, `#scrollRail`, `.scroll-top`, language/flavor dropdowns)
- `css/sections.css` (hero, `#profile-egg` animations, timeline, projects, `.pour-field-wrap`, `.basket-hint`, `.basket-physics-panel`, `.footer-conveyor`)

## 2. Shared Cross-Script Globals

- `window.__coffeeFlavor`: Active flavor object from `coffee-pour.js` (`FLAVORS`), read by `coffee-cursor.js`.
- `window.__coffeeDragging`: Boolean (`true` while dragging conveyor blocks or `ProfileEgg`), pauses contact pouring and hides OS/hover interference while `html.is-dragging-toy` is set.
- `window.__hoveringContactField`: Boolean updated by `coffee-pour.js` telling `coffee-cursor.js` to tilt and pour coffee.
- `window.__pourTargetSurfaceY`: Live viewport Y coordinate of rising liquid inside hovered `#contact` field so the mug stream ends right at the liquid surface.
- `window.__basketPhysicsCfg`: `{ gravityScale, buoyancyScale, bounceScale }` controlled by `#basketPhysicsPanel` sliders in `coffee-pour.js`.
- `window.__messageBasket`: API exposed by `coffee-pour.js` (`getRect()`, `getDocRect()`, `getFill()`, `getSurfaceY()`, `getPhysicsConfig()`, `unlockPhysicsPanel()`, `onFillChange(cb)`, `setHintVisible(active)`).
- `window.__messageBasketPhysics`: Adoption bridge exposed by `footer-conveyor.js` (`adoptExternal({ el, vx, vy, rot, spin, size, onRemove })`) used by `ProfileEgg` in `script.js`.

## 3. Critical Pitfalls & Rules (Do Not Reintroduce)

1. **`body::before` MUST stay `z-index: -1` (never `z-index: 0`):**
   Sections (`#home`, `#about`, `#projects`, `.heading`, cards) are mostly `position: static`. A fixed `body::before` at `z-index: 0` paints over static sections, hiding hero text, brown gradient `#home`, section headings, and non-hovered cards. Also avoid `background-attachment: fixed` on `body` (forces CPU full-page repaints during scroll).
2. **Prevent Infinite `.pour-field-canvas` Height Loop on CDN Cache Skew:**
   Cloudflare serves CSS/JS with `max-age=86400`. Always set inline defensive styles (`wrap.style.position = "relative"` and `position: absolute; inset: 0; width: 100%; height: 100%` on `.pour-field-canvas`) in `coffee-pour.js`, measure `canvas.clientWidth/clientHeight` (NOT `wrap.getBoundingClientRect()`), AND bump `?v=...` query params in `index.html` and `css/style.css` when modifying CSS+JS together.
3. **NoScript Support (`index.html`):**
   Keep `.fallback-visible` / static HTML cards for Experience, Projects, Hero, and Contact working cleanly when JS is disabled, with CSS-only dismissible `.noscript-banner`.
4. **Git & Validation Workflow:**
   - System git config has SSH commit signing enabled (`~/.ssh/id_ed25519` prompts for passphrase). Commit locally with:
     `git -C /home/gustavos/website -c commit.gpgsign=false commit -m "..."`
   - Do **not** run `git push` from automated tools (SSH passphrase prompt blocks); provide `git -C /home/gustavos/website push` for the user to run.
   - Always verify JS syntax (`for f in /home/gustavos/website/js/*.js; do node --check "$f"; done`) and check rendered DOM + layout in headless `chromium` via HTTP server before committing.
5. **Cup-cursor hit testing must follow the visual mug, not only the OS pointer:**
   The mug is spring-followed (`cx`/`cy` lag behind `mx`/`my` by a few pixels), and the art is centered on `cx, cy` with the body spanning roughly `28×26px` and the handle reaching about `+20px` to the right. `findCupTarget()` samples `CUP_HIT_OFFSETS` around the cup center, so clicks near the drawn mug still activate the element underneath. Do not shrink these offsets to the old ±13px ring.
   - `.basket-slider-row` exposes `__cupBeginScrub(clientX)` / `__cupScrubTo(clientX)` from `coffee-pour.js`. The cursor starts/continues a scrub from the mug body even when the pointer is slightly outside the row.
   - Keep the range input's full row clickable (padding + `touch-action: none`) so the thumb never has to be grabbed precisely.

## 4. Last Verified State

- `2026-12-03`: Gravity default `0.35`, range `0.15–2.0`, step `0.05`.
- Slider row click/drag, track click, and mug-body-assisted drag (pointer ~6px outside the row) verified in headless Chromium.
- Cup-edge click assist verified with a click 14px outside a 40px target.
- Home hero, section headings, and cards render correctly with `body::before { z-index: -1; position: fixed; }`.
- Cache-busting version is `?v=20261203d` in `index.html` and `css/style.css`.
