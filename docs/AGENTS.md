# Agent Operating Rules

## 1. Framework & Config Constraints
- Keep `output: "static"` in `astro.config.mjs`. Do not switch the project to SSR mode.
- Configure Tailwind CSS v4 strictly via `@tailwindcss/vite` and `src/styles/global.css` (`@import "tailwindcss";`). Never install `@astrojs/tailwind` or create a `tailwind.config.js`.
- Define Astro Content Collections in `src/content.config.ts` using `glob` from `astro/loaders` and `z` from `astro:content` (do NOT use legacy `src/content/config.ts`).

## 2. React Island & Performance Discipline
- Default to `.astro` files for layout, pages, and static sections.
- Use React (`.tsx`) strictly for stateful interactive islands (`GalleryBrowser.tsx`, `LightboxModal.tsx`, `CommissionFlow.tsx`).
- Hydrate islands conservatively: use `client:load` only for above-the-fold interactive filters; use `client:idle` or `client:visible` for the lightbox and commission form.
- If using `ClientRouter`, re-initialize any non-React scripts or Turnstile widgets safely across `astro:page-load` events.

## 3. Media & Git Hygiene
- NEVER commit full-resolution artwork binaries (`.png`, `.jpg`, `.webp`, `.psd`, `.clip`) into Git.
- Always construct Cloudinary URLs through one shared helper (`src/lib/cloudinary.ts`) enforcing the fixed width ladder (`400`, `800`, `1200`, `1600`).
- Every `<img>` must include explicit `width`, `height`, `alt`, and appropriate `loading` (`eager` for hero, `lazy` for grid).

## 4. Backend & Security Boundaries
- `functions/api/commission.ts` must:
  1. Only accept `POST` with `application/json`.
  2. Reject non-empty honeypot (`website`) fields silently or with `400`.
  3. Validate all fields and enforce length/URL limits server-side.
  4. Verify `turnstileToken` against `https://challenges.cloudflare.com/turnstile/v0/siteverify` using `env.TURNSTILE_SECRET_KEY`.
  5. Send email via Resend REST API (`fetch("https://api.resend.com/emails", ...)`) using `env.RESEND_API_KEY`—no heavy Node SDKs required inside Cloudflare Workers runtime.
- Never leak secret keys into `PUBLIC_*` variables.
- Never add payment processors or credit card fields.

## 5. Verification Before Completing a Task
- Read `PROGRESS.md` first and work strictly on the active milestone.
- Run `npm run build` and verify zero TypeScript (`astro check`) or Vite errors before checking off any milestone.