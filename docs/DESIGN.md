# Design Specification — Interactive & Art-First

## 1. Visual Philosophy
- **Clean, bright, art-forward UI**: Keep the interface neutral and functional so the artwork carries all the visual energy. No dark neon gradients, glassmorphism clutter, or distracting background animations.
- **Purposeful interactivity**: Interactivity serves browsing and hiring—crisp filter transitions, tactile card hover states, smooth view transitions, effortless zoom/pan artwork inspection, and an instant commission price estimator.

## 2. Color Tokens (`@theme` in `src/styles/global.css`)
- **Canvas**: `#FAFAFA` (page background), `#FFFFFF` (cards, surfaces)
- **Ink**: `#111111` (primary text), `#525252` (metadata/captions)
- **Borders**: `#E5E5E5` (hairline 1px dividers)
- **Accent**: Single restrained accent color (e.g., `#18181B` dark charcoal or muted indigo `#3730A3`) for active filter pills, focus rings, and submit buttons.
- **Status Indicators**: Emerald (`#059669`) for Open, Amber (`#D97706`) for Waitlist, Neutral Gray (`#737373`) for Closed.

## 3. Layout & Motion Rules
- **Gallery Grid**: 1 column (mobile), 2 columns (tablet), 3 columns (desktop), consistent gap (`16px`–`24px`). Explicit aspect ratios on every card guarantee zero Cumulative Layout Shift (CLS = 0).
- **Hover / Focus Micro-interactions**: Subtle scale (`scale-[1.015]`) on the image inside an `overflow-hidden` frame and a crisp bottom caption reveal (`150ms–200ms ease-out`).
- **Reduced Motion**: Respect `@media (prefers-reduced-motion: reduce)` across all CSS transitions and Astro view transitions.
- **Modals**: The Lightbox is the ONLY modal in the application. Commission tiers, ToS, and inquiry controls live inline on `/commissions` without pop-up dialogs.

## 4. Accessibility Standards
- Full keyboard navigation on filter pills, lightbox (`Esc`, `Left`, `Right`), and ToS accordions.
- Visible focus rings on all interactive elements.
- Descriptive `alt` text required by Zod schema on every artwork entry.