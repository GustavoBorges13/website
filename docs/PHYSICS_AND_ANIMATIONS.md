# Physics & Interactive Animations Reference

## 1. Contact Liquid Pour & Leaks (`js/coffee-pour.js`)
- Desktop only (`window.innerWidth > 900`, non-touch-only, `prefers-reduced-motion: no-preference`).
- Text contrast threshold (`is-liquid-submerged`): `0.82` for `<textarea>`, `0.36` for `<input>`.
- Cracks (`stage 1 -> 2 -> 3`): start only when `fill >= MIN_FILL_FOR_CRACK` (`0.14`). Liquid ONLY drains when open `stage === 3` holes exist (`fill >= holeFillLevel + 0.01`); below `0.14` with no bottom holes it resets smoothly after idle.
- Filling to `>= 0.90` triggers left/right side cracks within `1.5s - 2.4s`, drawing curved cascades down to `footerTop`.
- Idle optimization: `tick()` skips canvas clears/draws when all fields are empty and `leakDrops` is empty, and re-syncs canvas size after `load` and `document.fonts.ready`.

## 2. Message Textarea Basketball Basket (`js/footer-conveyor.js`)
- **Conveyor belt:** 12 items (`ITEMS_DEF`), `BELT_SPEED = 102`, `BLOCK_RADIUS = 24`, min gap `138px` (`105px` mobile), non-overlapping queue.
- **Drag U-wall barriers (`constrainDragCenter`):**
  - Blocks outside (`!inBasketZone`) cannot be dragged through left/right/bottom walls—they must enter through the open top rim or be thrown in `mode = "air"`.
  - Blocks inside (`inBasketZone`) are constrained by inner left/right/bottom walls while still allowed to lift/exit out the open top.
  - Magnetic pull (`isMagnetLagging`, `1 - Math.exp(-13 * dt)`) prevents blocks from teleporting when cursor moves past a corner barrier.
- **Buoyancy, pressure & sliders (`#basketPhysicsPanel`):**
  - Defaults: `gravityScale: 0.35`, `buoyancyScale: 0.72`, `bounceScale: 0.22` (sliders shown left of `<textarea>` after first block enters).
  - Slider UX: the whole `.basket-slider-row` (~185×51px) is a scrub surface, so clicking or dragging the label/track area changes the value without aiming at the 18px thumb. The mug cursor can also begin a scrub from its body when the OS pointer is up to ~20px outside the row (`__cupBeginScrub` / `__cupScrubTo`). Track height is 6px and the input hit box is 26px tall.
  - Moderate submersion floats near `bSurfaceY`; ejection fires only when deep near floor (`maxDepth >= 0.68`) or slammed down hard (`throwPower > 620 && maxDepth >= 0.45`), preserving horizontal angle (`vx` / `preferredVx`) to exit cleanly out the top hoop.
- **Staggered expiration (`BASKET_IDLE_MS = 15000`, `BASKET_STAGGER_MS = 1350`):**
  - Holding any block pauses expiration. New contacts/impacts, liquid changes, or scoring reset the `15s` timer.
  - When idle expires, blocks fade out one by one ordered by `lastTouchedAt` descending (last touched first).

## 3. Profile Mascot Ball (`ProfileEgg` in `js/script.js`)
- 3 clicks crack the hero avatar into a random mascot (`penguin`, `code`, `dog`).
- Throwing/catching preserves exact `rot` angle (`baseRot + tilt` smoothed).
- While airborne (`startProjFall`), physics simulate in document coordinates (`worldX`, `worldY`):
  - Bounces off viewport left/right edges (`0.78`).
  - Restores hero slot (`restoreAvatar(true)`) ~`1.2s` after leaving hero viewport so multiple balls can be hatched & thrown.
  - Can score into `#contact textarea` open hoop even without scrolling down, shrinking to `80px` (`radius = 40`) via `window.__messageBasketPhysics.adoptExternal(...)` to join block collisions, buoyancy, and physics sliders.
