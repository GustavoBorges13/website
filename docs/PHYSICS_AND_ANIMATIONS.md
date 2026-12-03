# Physics & Interactive Animations Reference

## 1. Contact Liquid Pour & Leaks (`js/coffee-pour.js`)
- Desktop only (`window.innerWidth > 900`, non-touch-only, `prefers-reduced-motion: no-preference`).
- Text contrast threshold (`is-liquid-submerged`): `0.82` for `<textarea>`, `0.36` for `<input>`.
- Cracks (`stage 1 -> 2 -> 3`): start only when `fill >= MIN_FILL_FOR_CRACK` (`0.14`). Liquid ONLY drains when open `stage === 3` holes exist (`fill >= holeFillLevel + 0.01`); below `0.14` with no bottom holes it resets smoothly after idle.
- Filling to `>= 0.90` triggers left/right side cracks within `1.5s - 2.4s`, drawing curved cascades down to `footerTop`.
- The liquid canvas paints **above** the textarea (`z-index: 3` vs input `2`), so rising coffee visually erases typed words while the canvas keeps `pointer-events: none`.
- Idle optimization: `tick()` skips canvas clears/draws when all fields are empty and `leakDrops` is empty, and re-syncs canvas size after `load` and `document.fonts.ready`.

## 2. Message Textarea Basketball Basket (`js/footer-conveyor.js`)
- **Conveyor belt:** starts with 12 items (`ITEMS_DEF`), `BELT_SPEED = 102`, `BLOCK_RADIUS = 24`, min gap `138px` (`105px` mobile), non-overlapping queue. Each grab spawns a fresh sugar replacement until the pool reaches `MAX_BELT_ITEMS = 40`; recycled blocks then keep the belt looping forever, so the basket capacity (up to 30) is reachable.
- **Block palette (inverted):** regular sugar blocks are white with dark-brown icons; the coffee item (`.is-coffee`) is brown with a warm-yellow icon/badge.
- **Drag U-wall barriers (`constrainDragCenter`):**
  - Blocks outside (`!inBasketZone`) cannot be dragged through left/right/bottom walls—they must enter through the open top rim or be thrown in `mode = "air"`.
  - Blocks inside (`inBasketZone`) are constrained by inner left/right/bottom walls while still allowed to lift/exit out the open top.
  - Above the rim line a block follows the pointer freely. There is deliberately **no horizontal rim band** across the opening: the basket is open at the top, so dragging straight down or up through the middle of the rim keeps the pointer's x and never snaps to a side wall.
  - Side walls and the base are **solid bands with thickness**: a circle cannot be centered within `line ± (r + 3)` while inside that segment. Side-wall bands always resolve to the **outside** edge; inside bodies are handled by the `inBasketZone` branch, so the only entry is the open top, and a center exactly on a side line is pushed outside. The side bands also block a crossing of the vertical line through the rounded bottom-corner span (`bottom … bottom + r + 3`), so a block/ball cannot cut the bottom corner from either side.
  - A body coming down from above the rim beside a side wall always resolves to the **outside**; only a descent clear of both rim corners (at least one radius inside) may enter the open top. This prevents an above-rim body from being pushed through the wall just because its x was over the opening.
  - Circular corner caps (`tipPad = r + 2`, all four corners) are applied after the straight wall math, so the rounded tips always win and outside blocks cannot slide inward across them.
  - A rim drop only starts while actually descending (`rawCY > prevCY + 0.5`) and with the center at least one radius inside the opening.
  - The base is solid only for a body that was already within the basket's width and below the rim; a fast diagonal jump from above the rim or outside the walls is never pulled into the basket. For an upward crossing, the base line counts as inside. To go around the base, move the pointer outside the basket's width first.
  - **Magnetic follow without release teleports:** the body tracks the pointer with a fast spring (`~30/s`) capped at a ~12px trail, so fast drags stay on the cursor and settle to zero when it stops. A genuine constraint release is detected by comparing the constrained target's movement with the pointer's movement (target jumps > ~24px farther than the pointer); only that constraint-induced correction is eased, capped at `min(2200·dt, 16px)` per frame. The effective target is persisted, so a multi-frame release cannot snap on the next frame. A wall that is merely holding the body does not trigger the ease.
  - Screen side walls and the footer floor also clamp dragged blocks.
  - The body target is recomputed every frame from the last pointer position. Wheel-scrolling while holding therefore keeps the body under the cursor instead of tugging it toward a wall.
- **World coordinates & scrolling:** all projectile state (`px`, `py`, velocities, the basket rect, the floor) lives in document space. Fixed-position bodies are rendered with `translate3d(px - scrollX, py - scrollY, 0)`. Scrolling the page therefore never drags airborne/resting blocks with the viewport, and a throw from the top of the page still falls all the way to the footer floor.
- **Free flight (`mode = "air"`):** bounces off viewport left/right walls (`0.78`). When a block reaches the footer base (`getFloorDocY()`, the footer's document-space bottom) it bounces (`bounceScale`) and then settles into `mode = "floor"`. Only extreme upward throws (`py < -1400`) are discarded; sides/bottom are always recovered.
- **Free-air collisions:** every non-fading body in `mode: air` or `mode: floor` (thrown blocks and the adopted mascot ball) participates in pairwise circle collisions: mass-weighted separation, momentum-preserving bounce (`e = 0.55`), plus a spin kick. This keeps thrown objects colliding outside the basket, not only inside it.
- **Collisions while held:** the dragged body is kinematic. It pushes and bounces every air/floor/basket body it touches (including the mascot ball), but is never displaced itself, so it stays tightly under the pointer (≤ ~12px magnetic trail). Basket bodies touched by a held object are pushed inside the basket and re-rendered from their new `relX`/`relY`.
- **`mode = "floor"`:** rests on the footer base in document space (never the current viewport bottom), slides with friction, bounces off screen sides (`0.55`), and joins the staggered fade-out.
- **Buoyancy, pressure & sliders (`#basketPhysicsPanel`):**
  - Defaults: `gravityScale: 0.35`, `buoyancyScale: 0.72`, `bounceScale: 0.22` (sliders shown left of `<textarea>` after first block enters).
  - Slider UX: the whole `.basket-slider-row` (~185×51px) is a scrub surface, so clicking or dragging the label/track area changes the value without aiming at the 18px thumb. The mug cursor can also begin a scrub from its body when the OS pointer is up to ~20px outside the row (`__cupBeginScrub` / `__cupScrubTo`). Track height is 6px and the input hit box is 26px tall.
  - Moderate submersion floats near `bSurfaceY`; ejection fires only when deep near floor (`maxDepth >= 0.68`) or slammed down hard (`throwPower > 620 && maxDepth >= 0.45`), preserving horizontal angle (`vx` / `preferredVx`) to exit cleanly out the top hoop.
  - Closing the panel sets `panelDismissed`; `.basket-config-launcher` (gear) reopens it and auto-hides after `15s` without basket activity.
  - The controls belong to the basket: while a block/ball is inside (or dragged over the opening) the panel/launcher can show; as soon as the last one leaves, `hidePhysicsUI()` hides the launcher and any panel that opened itself. A panel the user opened manually stays pinned (`panelManual`).
- **Sugar counter, warning & celebration:** `SUGAR_WARN_THRESHOLD = 5` warns, while the counter's max is the live sugar capacity. It counts only white sugar blocks inside the basket (coffee blocks and adopted external balls are exempt). At `1+` the `.basket-sugar-counter` inside the textarea shows `basket.sugarCounter` (`{count} / {capacity}`); at `5+` the localized `.basket-sugar-warning` appears. Crossing from `<5` to `>=5` plays `.basket-sugar-celebration`: four diagonal confetti streams converge on the basket center while `.basket-sugar-message` scales up from the center, then both fade. Dropping back below `5` and reaching `5` again replays the celebration.
- **Maximum capacity collapse:** capacity is `round(clamp((w * h) / (π * 24²) * 0.28, 16, 30))` for the textarea rect. At capacity (and with nothing held) `triggerBasketCollapse` tips the textarea to one side (direction alternates with the capacity parity), breaks the whole side wall, drains/sprays the coffee, and turns every basket body into a free `air` projectile so the blocks spill and fall. The counter freezes at `capacity / capacity` while the basket empties. After `BASKET_COLLAPSE_HOLD_MS = 5000` the `BASKET_REWIND_MS = 1250` "tape rewind" plays: a screen flash, bodies shrink/spin away, the textarea rotates back, the wall heals, the liquid resets, all bodies are recycled, and the belt is re-seeded in view (`reseedBelt`). The celebration is cancelled when a collapse starts.
- **Staggered expiration (`BASKET_IDLE_MS = 15000`, `BASKET_STAGGER_MS = 1350`):**
  - Holding any block pauses expiration. New contacts/impacts, liquid changes, or scoring reset the `15s` timer.
  - When idle expires, basket **and floor** blocks fade out one by one ordered by `lastTouchedAt` descending (last touched first).

## 3. Profile Mascot Ball (`ProfileEgg` in `js/script.js`)
- 5 clicks crack the hero avatar into a random mascot; a gentle click on the hatched mascot restores it.
- The thrown mascot is a ball sized to `1/3` of the profile circle, clamped to `56–110px` (so it stays readable and fits the basket). It spawns already at that final size, keeps it while held (`holdScale: 1`), and keeps it when adopted instead of shrinking to `80px`.
- Throwing/catching preserves exact `rot` angle (`baseRot + tilt` smoothed).
- `pointerdown` on the mascot immediately hands off to `window.__messageBasketPhysics.startExternalDrag`, so dragging, held collisions, walls, footer floor, the basket hoop, buoyancy, physics sliders and idle fade all use the exact same code path as conveyor blocks. The local simulator remains only as a fallback when the bridge is unavailable.
- Released throws are handed to the shared `footer-conveyor.js` physics with `adoptExternal({ mode: "air", size })`, so the ball obeys the same document-space side walls, footer floor, idle fade, and free-air collisions as blocks.
- Can score into the `#contact textarea` open hoop even without scrolling down, then joins in-basket collisions, buoyancy, and the physics sliders.
- Restores the hero slot (`restoreAvatar(true)`) ~`1.2s` after leaving the hero viewport, so multiple balls can be hatched & thrown.

## 4. Ambient Background (`js/ambient-bg.js`)
- Home zone: world-anchored coffee liquid ribbons + rising bubbles, faded out with scroll.
- Lower sections: viewport-wrapped parallax stars and pre-rendered nebula dust sprites.
- Backing store: `min(2, devicePixelRatio)` so wave edges stay crisp on HiDPI. Drawing stays in CSS pixels via `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`.
- The canvas is a fixed, transparent layer promoted with `translateZ(0)`, `will-change: transform`, and `backface-visibility: hidden` to prevent compositor flicker against the page backdrop.
- Respects `prefers-reduced-motion: reduce` by not creating the canvas at all.
