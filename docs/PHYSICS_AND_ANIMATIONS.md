# Physics & Interactive Animations Reference

## 1. Contact Liquid Pour & Leaks (`js/coffee-pour.js`)
- Desktop only (`window.innerWidth > 900`, non-touch-only, `prefers-reduced-motion: no-preference`).
- Text contrast threshold (`is-liquid-submerged`): `0.82` for `<textarea>`, `0.36` for `<input>`.
- Cracks (`stage 1 -> 2 -> 3`): start only when `fill >= MIN_FILL_FOR_CRACK` (`0.14`). Liquid ONLY drains when open `stage === 3` holes exist (`fill >= holeFillLevel + 0.01`); below `0.14` with no bottom holes it resets smoothly after idle.
- Filling to `>= 0.90` triggers left/right side cracks within `1.5s - 2.4s`, drawing curved cascades down to `footerTop`.
- The liquid canvas paints **above** the textarea (`z-index: 3` vs input `2`), so rising coffee visually erases typed words while the canvas keeps `pointer-events: none`.
- Idle optimization: `tick()` skips canvas clears/draws when all fields are empty and `leakDrops` is empty, and re-syncs canvas size after `load` and `document.fonts.ready`.

## 2. Message Textarea Basketball Basket (`js/footer-conveyor.js`)
- **Conveyor belt:** 12 items (`ITEMS_DEF`), `BELT_SPEED = 102`, `BLOCK_RADIUS = 24`, min gap `138px` (`105px` mobile), non-overlapping queue.
- **Block palette (inverted):** regular sugar blocks are white with dark-brown icons; the coffee item (`.is-coffee`) is brown with a warm-yellow icon/badge.
- **Drag U-wall barriers (`constrainDragCenter`):**
  - Blocks outside (`!inBasketZone`) cannot be dragged through left/right/bottom walls—they must enter through the open top rim or be thrown in `mode = "air"`.
  - Blocks inside (`inBasketZone`) are constrained by inner left/right/bottom walls while still allowed to lift/exit out the open top.
  - Above the rim line a block follows the pointer freely. The rounded rim band (`top <= cy <= top + r`) is solid on both sides until the circle clears both corners, so a horizontal slide beside the basket can no longer clip through the top of the side wall.
  - A rim drop only starts while actually descending (`rawCY > prevCY + 0.5`) and with the center at least one radius inside the opening.
  - Side/bottom collisions are resolved from the previous position instead of snapping to the nearest wall. This fixes the old top-rim teleport (block placed ~20px from a side used to jump outside that side; center could jump to the bottom).
  - Screen side walls and the footer floor also clamp dragged blocks.
  - When the block is already below the basket base, it moves freely downward with the pointer (no "magnet" pinning it to the bottom wall); the base only blocks upward crossing.
  - Magnetic pull (`isMagnetLagging`, `1 - Math.exp(-13 * dt)`) prevents blocks from teleporting when cursor moves past a corner barrier.
- **Free flight (`mode = "air"`):** bounces off viewport left/right walls (`0.78`). When a block reaches the footer base it bounces (`bounceScale`) and then settles into `mode = "floor"`. Only extreme upward throws (`py < -1400`) are discarded; sides/bottom are always recovered.
- **Free-air collisions:** every non-fading body in `mode: air` or `mode: floor` (thrown blocks and the adopted mascot ball) participates in pairwise circle collisions: mass-weighted separation, momentum-preserving bounce (`e = 0.55`), plus a spin kick. This keeps thrown objects colliding outside the basket, not only inside it.
- **`mode = "floor"`:** rests on the footer base (`footerBottom`, clamped to the viewport bottom so it is never off-screen), slides with friction, bounces off screen sides (`0.55`), and joins the staggered fade-out.
- **Buoyancy, pressure & sliders (`#basketPhysicsPanel`):**
  - Defaults: `gravityScale: 0.35`, `buoyancyScale: 0.72`, `bounceScale: 0.22` (sliders shown left of `<textarea>` after first block enters).
  - Slider UX: the whole `.basket-slider-row` (~185×51px) is a scrub surface, so clicking or dragging the label/track area changes the value without aiming at the 18px thumb. The mug cursor can also begin a scrub from its body when the OS pointer is up to ~20px outside the row (`__cupBeginScrub` / `__cupScrubTo`). Track height is 6px and the input hit box is 26px tall.
  - Moderate submersion floats near `bSurfaceY`; ejection fires only when deep near floor (`maxDepth >= 0.68`) or slammed down hard (`throwPower > 620 && maxDepth >= 0.45`), preserving horizontal angle (`vx` / `preferredVx`) to exit cleanly out the top hoop.
  - Closing the panel sets `panelDismissed`; `.basket-config-launcher` (gear) reopens it and auto-hides after `15s` without basket activity.
- **Sugar counter, warning & celebration:** `SUGAR_WARN_THRESHOLD = 5` counts only white sugar blocks inside the basket (coffee blocks and adopted external balls are exempt). At `1+` the `.basket-sugar-counter` inside the textarea shows `basket.sugarCounter` (`{count} / {max}`); at `5+` the localized `.basket-sugar-warning` appears. Crossing from `<5` to `>=5` plays `.basket-sugar-celebration`: four diagonal confetti streams converge on the basket center while `.basket-sugar-message` scales up from the center, then both fade. Dropping back below `5` and reaching `5` again replays the celebration.
- **Staggered expiration (`BASKET_IDLE_MS = 15000`, `BASKET_STAGGER_MS = 1350`):**
  - Holding any block pauses expiration. New contacts/impacts, liquid changes, or scoring reset the `15s` timer.
  - When idle expires, basket **and floor** blocks fade out one by one ordered by `lastTouchedAt` descending (last touched first).

## 3. Profile Mascot Ball (`ProfileEgg` in `js/script.js`)
- 5 clicks crack the hero avatar into a random mascot; a gentle click on the hatched mascot restores it.
- The thrown mascot is a ball sized to `1/3` of the profile circle, clamped to `56–110px` (so it stays readable and fits the basket). It keeps that rendered size when adopted, instead of shrinking to `80px`.
- Throwing/catching preserves exact `rot` angle (`baseRot + tilt` smoothed).
- Released throws are handed to the shared `footer-conveyor.js` physics with `adoptExternal({ mode: "air", size })`, so the ball obeys the same viewport side walls, footer floor, idle fade, and free-air collisions as blocks. The old local `startProjFall` remains only as a fallback.
- Can score into the `#contact textarea` open hoop even without scrolling down, then joins in-basket collisions, buoyancy, and the physics sliders.
- Restores the hero slot (`restoreAvatar(true)`) ~`1.2s` after leaving the hero viewport, so multiple balls can be hatched & thrown.

## 4. Ambient Background (`js/ambient-bg.js`)
- Home zone: world-anchored coffee liquid ribbons + rising bubbles, faded out with scroll.
- Lower sections: viewport-wrapped parallax stars and pre-rendered nebula dust sprites.
- Backing store: `min(2, devicePixelRatio)` so wave edges stay crisp on HiDPI. Drawing stays in CSS pixels via `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`.
- The canvas is a fixed, transparent layer promoted with `translateZ(0)`, `will-change: transform`, and `backface-visibility: hidden` to prevent compositor flicker against the page backdrop.
- Respects `prefers-reduced-motion: reduce` by not creating the canvas at all.
