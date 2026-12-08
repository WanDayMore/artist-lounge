# Build Roadmap & Milestones

## Phase 1: Project Scaffold & Foundation
- [x] Initialize Astro + TypeScript + React (`@astrojs/react`) + Tailwind CSS v4 (`@tailwindcss/vite`)
- [x] Add `src/styles/global.css` with `@theme` color/type tokens and `BaseLayout.astro` with `ClientRouter` and OG meta tags
- [x] Configure `.gitignore`, `.env.example`, and `wrangler.toml`
- [x] Verify `npm run dev` and `npm run build` pass with zero errors

## Phase 2: Content Layer & Cloudinary Pipeline
- [x] Create `src/lib/cloudinary.ts` (fixed `400/800/1200/1600` srcset + `1200x630` OG helper) and `ArtImage.astro`
- [x] Configure `src/content.config.ts` with `artworks` collection Zod schema
- [ ] Upload 4–6 initial pieces to Cloudinary and create matching `src/content/artworks/*.md` files *(5 placeholder `.md` entries created; pending real Cloudinary uploads & `PUBLIC_CLOUDINARY_CLOUD_NAME`)*
- [x] Verify static build generates `/work/[slug]` pages with valid OG tags

## Phase 3: Interactive Gallery & About Page
- [x] Build `GalleryBrowser.tsx` (category/tag filter with URL sync + responsive hover grid)
- [x] Build `LightboxModal.tsx` (zoom toggle, keyboard nav, touch swipe, link to detail page)
- [x] Build `/about` page (bio, interactive workflow/tools section, social links, CTA)
- [x] Verify CLS = 0 and full keyboard navigation

## Phase 4: Interactive Commissions & Edge Backend
- [x] Create `src/data/commissions.json` (status, open slots, tiers, add-ons, ToS)
- [x] Build `CommissionFlow.tsx` (tier/add-on estimator + dual-mode inquiry form + Turnstile widget handling `astro:page-load`)
- [x] Implement `functions/api/commission.ts` (validation, honeypot, Turnstile `siteverify`, Resend REST API)
- [x] Test end-to-end submission locally with `npx wrangler pages dev dist` *(verified `405`, `400`, Turnstile `siteverify`, and Resend call; live inbox delivery awaits real `RESEND_API_KEY` + `COMMISSION_FROM_EMAIL`)*

## Phase 5: Polish & Cloudflare Pages Launch
- [x] Run Lighthouse audit (target 95+ Performance, Accessibility, Best Practices, SEO) *(verified: `/` 96/100/100/100, `/about` 99/100/100/100, `/commissions` 100/100/100/100, `/work/[slug]` 99/100/100/100)*
- [ ] Connect GitHub repo to Cloudflare Pages, set production env vars, and configure Turnstile hostnames *(requires Cloudflare dashboard / `wrangler login`)*
- [ ] Verify live email delivery and OG card previews on Discord and X *(Resend API key verified; blocked on `COMMISSION_FROM_EMAIL=isaiahquejadas@gmail.com` — Resend requires `onboarding@resend.dev` or a verified custom domain)*