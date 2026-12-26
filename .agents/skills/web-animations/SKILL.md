---
name: web-animations
description: >-
  Builds rich, Apple-style scroll-choreographed websites using vanilla HTML,
  CSS, and GSAP + ScrollTrigger via CDN (https://cdn.jsdelivr.net, zero build
  step). Use this skill when designing or building product storytelling sites,
  artisanal brand landing pages, or interactive showcases that require pinned
  scroll timelines (pin: true, scrub: 1), GPU-accelerated transforms (x, y,
  scale, rotation, opacity), warm artisan typography, reduced-motion safety,
  and mobile responsiveness.
---

# Web Animations — Apple-Style Scroll Choreography (Vanilla + GSAP CDN)

A production workflow for crafting tactile, cinematic, 60 fps scroll-driven
websites with plain HTML, CSS, and GSAP + ScrollTrigger loaded directly via
CDN — zero Node.js build step, zero bundler required.

## 1. CDN Setup & Initialization

Load pinned GSAP and ScrollTrigger scripts from jsDelivr with `defer`, keeping
your application script (`script.js`) deferred right after them:

```html
<script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js" defer></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js" defer></script>
<script src="./script.js" defer></script>
```

Rules:
- Register ScrollTrigger once at the top of `script.js`:
  ```js
  gsap.registerPlugin(ScrollTrigger);
  ```
- Guard against blocked or slow CDNs with an inline `<head>` anti-FOUC class
  (`js-motion`) plus a timeout failsafe that reveals all content if `script.js`
  never signals readiness.
- Call `ScrollTrigger.refresh()` after `document.fonts.ready` and `window.load`
  so pinned spacers and trigger bounds stay pixel-accurate after fonts or images
  finish loading.

## 2. Pinned Scroll Timelines (`pin: true, scrub: 1`)

Treat pinned sections like a miniature film scene scrubbed directly by the
user's scrollbar — every percent of scroll must feel intentional and physical.

```js
const stageTl = gsap.timeline({
  scrollTrigger: {
    trigger: '.scroll-stage',
    start: 'top top',
    end: '+=320%',      // ~3.2 viewports gives unhurried storytelling beats
    pin: true,
    scrub: 1,           // 1s smoothing for silky Apple-style inertia
    anticipatePin: 1,
    invalidateOnRefresh: true,
  },
});
```

Best practices:
- **Design for `100svh` framing:** Ensure the pinned stage comfortably holds all
  visuals, labels, and captions below any sticky/glassmorphic navbar on both
  laptop (`1280×720`) and desktop (`1440×900`) screens without vertical clipping.
- **Avoid `overflow: hidden` on ancestors:** Use `overflow-x: clip` on `body`
  instead — `overflow: hidden` breaks `position: sticky` and pin calculations.
- **Clear narrative beats:** Divide a timeline into readable chapters using
  positional labels (`.addLabel('gather')`, `.addLabel('vortex')`,
  `.addLabel('reveal')`) so elements enter sequentially, orbit or converge,
  blend together, and hand off cleanly to a hero reveal.
- **Linear scrub interpolation:** Prefer `ease: 'none'` for continuous orbital
  or parallax motion inside a scrubbed timeline; reserve `power2.inOut`,
  `power3.out`, or `expo.out` for crisp entrance/exit beats.

## 3. GPU-Accelerated Transforms Only

Every animated property inside scroll timelines and loops must stay strictly
on the browser compositor thread:

**Allowed:**
- `transform` shorthands: `x`, `y`, `xPercent`, `yPercent`, `scale`,
  `rotation`, `rotationZ`
- `opacity`
- Lightly used `clip-path` for crisp masks on non-scrolling focal frames

**Forbidden in scroll timelines & CSS transitions:**
- Layout properties: `top`, `left`, `right`, `bottom`, `width`, `height`,
  `margin`, `padding`, `border-width`, `font-size`
- Continuous `filter: blur(...)` or `box-shadow` animation inside scroll scrubs
- `transition: all` — always enumerate exact properties (e.g.
  `transition: transform 0.35s var(--ease-out-expo), opacity 0.3s ease;`)
- Leaving stale `will-change` permanently on dozens of elements; apply it only
  to active pinned stage actors and clear props when one-shot reveals settle.

## 4. Warm Artisan Typography & Easing Language

Pair expressive editorial display typography with refined, high-legibility body
type and calm micro-labels:

- **Display serif / artisan heading:** High-contrast editorial serif (e.g.,
  `Playfair Display`, `Fraunces`, or `Cormorant Garamond`) with tight tracking
  (`-0.02em` to `-0.03em`) and warm italic accent words.
- **Body & UI sans:** Clean humanist sans (`Plus Jakarta Sans` or `DM Sans`)
  at `15px–17px`, generous line-height (`1.6–1.7`), constrained line lengths
  (`42ch–60ch`).
- **Micro-labels / badges:** Tracked uppercase (`0.12em–0.16em`), `11px–12px`,
  crisp contrast against dark or cream surfaces.
- **Unified motion curves:**
  ```css
  :root {
    --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);
    --ease-out-quart: cubic-bezier(0.25, 1, 0.5, 1);
    --ease-in-out-sine: cubic-bezier(0.37, 0, 0.63, 1);
  }
  ```

## 5. Mobile Responsiveness & Touch Ergonomics

- Use `gsap.matchMedia()` to scale orbital radii, travel distances, and
  typography across `(min-width: 900px)` desktop and `(max-width: 899px)`
  mobile viewports so visuals never collide or overflow horizontally.
- Keep pinned stage travel slightly tighter on mobile (e.g. `end: '+=240%'`)
  or simplify orbital angles so touch scrolling remains effortless and crisp.
- Use fluid CSS (`clamp()`, `min()`, `svh` units) for headlines, cards, and
  stage diameters.
- Provide comfortable tap targets (`min-height: 44px`) for sticky bottom call /
  WhatsApp action bars and include safe-area inset padding
  (`env(safe-area-inset-bottom)`) on mobile.
- Guarantee zero horizontal overflow (`overflow-x: clip`) across `360px` to
  `1920px`.

## 6. Accessibility (`prefers-reduced-motion`)

Handle reduced motion in **both** CSS and JavaScript:
- In CSS, collapse animation/transition durations under
  `@media (prefers-reduced-motion: reduce)` and gate initial hidden hero/reveal
  states under `@media (prefers-reduced-motion: no-preference)`.
- In JS (`gsap.matchMedia()`), detect `(prefers-reduced-motion: reduce)` and
  immediately display all headlines, ingredient layers, final hero reveal, and
  menu cards at `opacity: 1` without pinning or scroll-jacking.
- Keep contrast accessible, maintain `:focus-visible` outlines, add semantic
  landmarks (`<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`), and mark
  decorative sparkles/particles `aria-hidden="true"`.

## 7. Verification Checklist

1. Zero build step required — opening `index.html` works directly with CDN
   scripts and local `./assets/` files.
2. Zero `transition: all` and zero animated layout properties in scroll loops.
3. Pinned stage frames cleanly beneath the sticky navbar on desktop & mobile.
4. All image paths, `#anchor` links, and external action URLs (`tel:`,
   `https://wa.me/...`) are valid and complete.
5. Reduced motion and JS-disabled fallbacks keep every piece of content visible.
