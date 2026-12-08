# Design Specification — Interactive & Art-First

## 1. Visual Philosophy
- **Clean, bright, art-forward UI**: Keep the interface neutral and functional so the artwork carries all the visual energy. No dark neon gradients, glassmorphism clutter, or distracting background animations.
- **Showcase-first, zero scarcity**: The site is a portfolio showcase first—never a storefront driven by urgency. Do not display commission status chips (`Open` / `Waitlist` / `Closed`), slot counters, queue lengths, batch caps, or any copy implying demand or artificial scarcity. Interested visitors should feel welcome to freely commission or contact the artist at any time.
- **Sample-led commission discovery**: Present commission types through clear descriptions, sample artworks belonging to that same tier, and an unmistakable selected marker—without upfront price-range calculators or checkout pressure.
- **Purposeful interactivity**: Interactivity serves browsing and reaching out—crisp filter transitions, tactile card hover states, smooth view transitions, effortless zoom/pan artwork inspection, and inline commission type selection that pre-fills the inquiry form.

## 2. Color Tokens (`@theme` in `src/styles/global.css`)
- **Canvas**: `#FAFAFA` (page background), `#FFFFFF` (cards, surfaces)
- **Ink**: `#111111` (primary text), `#525252` (metadata/captions)
- **Borders**: `#E5E5E5` (hairline 1px dividers)
- **Accent**: Single restrained accent color (`#18181B` dark charcoal) for active filter pills, selected tier markers, focus rings, and submit buttons.
- **Feedback Indicators**: Emerald (`#047857`) for form success and positive markers, Amber (`#B45309`) for form validation/error notices (WCAG AA ≥ 4.5:1 on `#FFFFFF`). Never use status colors for commission availability chips.

## 3. Layout & Motion Rules
- **Gallery Grid**: 1 column (mobile), 2 columns (tablet), 3 columns (desktop), consistent gap (`16px`–`24px`). Explicit aspect ratios on every card guarantee zero Cumulative Layout Shift (CLS = 0).
- **Hover / Focus Micro-interactions**: Subtle scale (`scale-[1.015]`) on the image inside an `overflow-hidden` frame and a crisp bottom caption reveal (`150ms–200ms ease-out`).
- **Reduced Motion**: Respect `@media (prefers-reduced-motion: reduce)` across all CSS transitions and Astro view transitions.
- **Modals**: The Lightbox is the ONLY modal in the application. Commission types, sample galleries, ToS, and inquiry controls live inline on `/commissions` without pop-up dialogs.

## 4. Accessibility Standards
- Full keyboard navigation on filter pills, lightbox (`Esc`, `Left`, `Right`), tier selection controls, and ToS accordions.
- Visible focus rings on all interactive elements.
- Descriptive `alt` text required by Zod schema on every artwork entry.
