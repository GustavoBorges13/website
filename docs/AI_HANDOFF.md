# AI & Developer Handoff Guide (`gustavos.xyz`)

Static portfolio site for Gustavo Borges (`/home/gustavos/website`), deployed as static assets (HTML + CSS + vanilla JS) behind Cloudflare (`cache-control: public, max-age=86400` on CSS/JS).

## 1. Repository Layout & Script Load Order

Scripts are loaded in strict order at the bottom of `index.html`:

1. `js/data.js`: Static data for timeline/experience, projects cards, and wiki modal content.
2. `js/script.js`: Core UI, i18n (`pt-BR` / `en`), theme/filters, `#scrollRail` custom scrollbar, wiki viewer, gallery lightbox, and **`ProfileEgg`** (hero avatar hatching + draggable/throwable mascot physics).
3. `js/ambient-bg.js`: Full-viewport canvas (`#ambient-bg-canvas`, `z-index: 1`) rendering hero liquid ribbons/bubbles and lower-section parallax starfield + pre-rendered nebula sprites. Backing store is `devicePixelRatio` capped at `2x`, with a forced compositor layer (`translateZ(0)` + `will-change`) to avoid HiDPI wave shimmer and production flicker.
4. `js/coffee-pour.js`: Desktop coffee flavor picker (`#coffeeFlavorPicker`), pourable `#contact` input wrappers (`.pour-field-wrap`), liquid fill/cracks/leaks (`#coffee-leak-canvas`, `z-index: 15`), `#basketHint`, `#basketPhysicsPanel` sliders, and the `.basket-config-launcher` gear button that reopens a dismissed panel.
5. `js/coffee-cursor.js`: Desktop custom coffee mug canvas cursor (`#coffee-cursor-canvas`, `z-index: 10050`), pouring stream, brown pointer arrow over interactive targets, and whole-cup hit assist (the drawn mug body + handle act as the hit area, including slider scrubbing).
6. `js/footer-conveyor.js`: Footer conveyor belt (`#footerConveyor`), draggable/throwable blocks, HTTP 418 circus iris transition (`/418.html`), document-space U-wall basket physics, direct pointer drag, held-object collisions, buoyancy/ejection, in-air + in-basket collisions, screen walls + footer floor rest state, sugar counter/warning/celebration, max-capacity collapse + 5s time rewind, and the shared drag/adoption bridge for `ProfileEgg` balls.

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
- `window.__messageBasket`: API exposed by `coffee-pour.js` (`getRect()`, `getDocRect()`, `getFill()`, `getSurfaceY()`, `getPhysicsConfig()`, `unlockPhysicsPanel()`, `autoUnlockPhysicsPanel()`, `showPhysicsLauncher()`, `hidePhysicsUI()`, `collapseBasket(dir)`, `rewindBasket()`, `resetBasket()`, `onFillChange(cb)`, `setHintVisible(active)`).
  - After the panel is closed, `panelDismissed` blocks `unlockPhysicsPanel()`; the launcher is the only way back in. It auto-hides after `15s` without activity.
  - `hidePhysicsUI()` runs whenever the basket becomes empty. It closes panels opened automatically (`panelManual === false`) and always hides the gear launcher, while a panel the user opened by hand stays visible.
- `window.__messageBasketPhysics`: Shared physics bridge exposed by `footer-conveyor.js`. `adoptExternal({ el, vx, vy, rot, spin, size, mode, onRemove })` is used for released mascot throws (`mode: "air"` → screen walls, footer floor, air collisions). `startExternalDrag({ el, size, event, onRemove })` is used on mascot `pointerdown`, so the held ball gets the same drag, held collisions, basket walls, buoyancy and slider physics as blocks without changing size (`holdScale: 1`).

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
6. **`constrainDragCenterAt` must use previous-position wall collision, never "nearest side" snapping:**
   The old fallback snapped anything between the walls to the closest side, and a solid horizontal rim band (`top <= cy <= top + r`) turned a vertical drag at the center into a sideways jump. There must be **no band across the opening**: above the rim line → free; the basket is open at the top, so dragging straight down/up through the middle of the rim keeps the pointer's x. A rim drop is only allowed while actually descending and clear of both corners (`cx >= left + r + 2` / `<= right - r - 2`).
   Walls and base are **solid bands with thickness**, not zero-width lines. A circle may not be centered within `line ± (r + 3)` while its center is inside that wall's span. In the side span (rim to base) the band resolves to the side the **previous center** was already on, so a descent whose center is over the opening tips inward and one whose center is outside stays outside; a fast `cross` of the line uses the same previous-position rule. In the rounded bottom-corner span the band always resolves to the **outside**, so a body cannot cut the bottom corner from either side. A center exactly on a side line is ambiguous and pushed outside (it has no majority side). An inside body is returned earlier by the `inBasketZone` branch, so the only way in is through the open top. The base is solid only for a body that was already within the basket's width and below the rim; a fast diagonal jump from above the rim or outside the walls is never pulled into the basket. For an upward crossing, the base line counts as inside. Circular corner caps (`tipPad = r + 2`, all four corners) are applied last so the tips always win. A body under the base that is pulled up **at a bottom corner** slides around the rounded corner: it is kept at the base line while it is pushed out to the outside side wall, then released upward once its center clears the wall. Do not pin it to `bottomWall` while the pointer keeps going up (that is the "invisible wall at the corner" bug). No nearest-wall fallback is allowed.
   A wall release must **not teleport the held body**. The drag loop compares the constrained target's movement with the pointer's own movement: only when the target jumps farther than the pointer moved (by > ~24px) is the constraint-induced correction eased. The pointer component is applied immediately, so fast drags stay responsive; the release correction is capped at `min(2200·dt, 16px)` per frame and the **effective** target is persisted, so a multi-frame ease never snaps on the next frame. A wall that is merely holding the body does not trigger this (its target moves by at most the tangential pointer motion). The drag loop then **re-resolves the body's own final position** from the body's previous position, because the magnetic trail can leave the body a few pixels inside a wall band even when the target is outside (and a long diagonal step can cut the bottom corner). The actual body step is also capped at `pointerMove + 16px`, so a body pinned by a wall slides out smoothly instead of snapping sideways when it clears the rim.
7. **All projectile physics is document-space:**
   `px`/`py`, velocities, the basket rect (`getDocRect`) and the floor (`getFloorDocY`) use document coordinates. Any fixed-position body MUST render with `translate3d(px - scrollX, py - scrollY, 0)` (`applyWorldTransform` / `applyBodyTransform`). Do not mix in viewport coordinates, or thrown blocks will follow the viewport when the user scrolls. The footer floor is the footer's document-space bottom, not the current viewport bottom.
7b. **The fixed header is the top of the playfield:**
   `getHeaderDocBottom()` returns `scrollY + header.getBoundingClientRect().bottom` in document space. Dragged bodies clamp to it, rising `air` bodies bounce off it (`0.6` restitution), and the free-air pairwise pass clamps both bodies so a collision cannot push one behind the header. Do not use the viewport top (`0`) as the limit.

7c. **Belt items are real collision targets:**
   Items on the conveyor are DOM nodes in `items` with `onBelt: true`, not `activeBlocks`. `collideBeltAt()` sweeps the held body and every free `air`/`floor` body against them each frame. On contact `detachBeltItem()` marks the original `onBelt = false` (hidden via `.is-held`), turns it into a normal `air` projectile with impact velocity/spin, and calls `spawnBeltReplacement()` so the conveyor immediately produces a fresh block. A fast drag therefore cannot pass through a belt block and the belt never stops refilling.

7d. **Held-body collision is swept:**
   `dragPrevCX/CY` stores the held body's center before each frame; the collision pass tests the segment from that point to the current center (quadratic entry-time test) so a fast drag cannot tunnel past a resting block. Use the **entry** normal, not the closest point on the path, or a path through the other body's center produces a degenerate push.

8. **Drag follows the pointer immediately; only constraint corrections ease:**
   Dragged bodies recompute the constrained target each frame from `dragPointerX/Y` and the grab offset (so wheel-scrolling keeps them under the cursor). The pointer's own frame delta is applied **immediately**; only the constraint-induced remainder is eased (`ease ≈ 30/s`). Do not go back to a pure trailing spring: a trail makes the body keep moving in the old direction when the user reverses, and the cursor has to catch up before the body turns around. A genuine wall release is additionally capped at `min(2200·dt, 16px)` per frame, and the held body's final position is re-resolved from its own previous position. The held body pushes and bounces air/floor/basket bodies (including the mascot ball) but is never displaced by them. The basket reset calls `cancelDrag()` before taking ownership of a body.
9. **Ambient canvas / production flicker:**
   The home liquid is a transparent fixed canvas. Two rules keep it stable: (a) render at `min(2, devicePixelRatio)` so thin moving wave edges do not shimmer on HiDPI; (b) promote the canvas to its own layer (`translateZ(0)` + `will-change: transform` + `backface-visibility: hidden`) so Chromium does not repaint the transparent layer against the page backdrop. Do not go back to `dpr = 1`.
10. **Block colors are inverted by design:**
   `.conveyor-item` is a white sugar cube with a dark-brown icon; `.conveyor-item.is-coffee` is brown with a warm-yellow icon and badge. Keep new block styling consistent with this mapping.
11. **Liquid canvas paints ABOVE the textarea (by design):**
   `.pour-field-canvas` uses `z-index: 3` (inline in `coffee-pour.js` and in CSS) while the input keeps `z-index: 2`. This is what makes rising coffee visually erase typed words in the Message field. The canvas stays `pointer-events: none`, so the textarea still receives focus/caret/selection normally. Do not lower it back below the input.

## 4. Last Verified State

- `2026-12-03`: Gravity default `0.35`, range `0.15–2.0`, step `0.05`.
- Slider row click/drag, track click, and mug-body-assisted drag (pointer ~6px outside the row) verified in headless Chromium.
- Cup-edge click assist verified with a click 14px outside a 40px target.
- Home hero, section headings, and cards render correctly with `body::before { z-index: -1; position: fixed; }`.
- The revealed profile mascot and the thrown ball are both `1/3` of the avatar circle (minimum `56px`), so it no longer appears large and shrinks on grab. The profile circle keeps its layout size while the avatar is hidden, and the ball keeps that size when adopted into the basket and lands on the footer floor through the shared physics.
- Blocks and the mascot ball collide with each other in free flight (`mode: air` / `floor`), not only inside the basket.
- Blocks now bounce off viewport sides and rest on the footer-base floor; floor objects join the staggered fade-out.
- `5+` white sugar blocks in the basket shows the localized diabetes warning (PT/EN), updates the in-textarea counter (`Sugar cubes: n / capacity`), and replays a confetti + center message celebration each time the count crosses `5` again after dropping below it.
- Filling the basket to its computed capacity (`16–30`) tips the textarea, breaks the side wall, drains the coffee and spills every block with normal physics; after `5s` a flash + tape-rewind restores everything and re-seeds the belt.
- Basket controls (panel + gear launcher) hide automatically when the basket is empty; a manually opened panel stays pinned.
- Physics now uses document coordinates: thrown/resting blocks stay at the same page position while scrolling and keep falling to the footer floor at the page end.
- Held blocks/balls collide with other bodies and basket walls while following the pointer immediately (only constraint corrections ease), and the profile mascot uses the same `startExternalDrag` path at fixed size.
- Drag near the top rim/sides no longer teleports, a rim-aligned descent tips to the side most of the circle is already on, horizontal slides beneath the rim no longer clip through the side wall, outside blocks cannot cross the rim tips inward, and the bottom corners are solid from both sides for the held body itself (not just its pointer target). A body pulled up at a bottom corner now slides around the outside instead of hitting an invisible wall.
- Fast held drags sweep their whole frame path, so they cannot tunnel through a resting block. Blocks dragged or thrown into the conveyor detach belt items into normal projectiles and replacements keep spawning.
- Default liquid ejection is gentle: it only fires deep (`maxDepth >= 0.72`) or on a hard slam (`throwPower > 700 && maxDepth >= 0.5`), with the upward speed capped, so a block bobs near the surface instead of launching across the basket.
- The fixed header is a solid top boundary for dragged and airborne bodies; nothing passes above it.
- Cache-busting version is `?v=20261203n` in `index.html` and `css/style.css`.
