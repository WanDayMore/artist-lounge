# Tech Stack & Infrastructure

## 1. Core Frameworks & Libraries
- **Meta-Framework**: Astro 5+ (`output: "static"`) with `ClientRouter` (`astro:transitions`)
- **Content Engine**: Astro Content Layer API configured in `src/content.config.ts` (`glob` loader + Zod schemas)
- **Interactive Islands**: React 19 via `@astrojs/react`
- **Styling**: Tailwind CSS v4 via `@tailwindcss/vite` (CSS-first `@theme` tokens in `src/styles/global.css`; do NOT install deprecated `@astrojs/tailwind`)
- **Icons**: `lucide-react` (tree-shaken icons for lightbox, filter controls, and accordions)
- **Language**: TypeScript (`strict` preset)
- **Local Edge Runtime**: Cloudflare `wrangler` (`wrangler pages dev`) for testing `/functions/api/commission.ts` locally

## 2. Hosting, Media & External Services ($0/Month Tier)
- **Hosting & Edge API**: Cloudflare Pages + Pages Functions (`functions/api/commission.ts`)
- **Image Storage & CDN**: Cloudinary Free (`f_auto,q_auto` transforms)
- **Bot Protection**: Cloudflare Turnstile
- **Email Dispatch**: Resend Free API (100/day, 3,000/month)

## 3. Cloudinary URL Rules (Quota Protection)
- **Allowed widths ONLY**: `400`, `800`, `1200`, `1600`.
- **Standard delivery transform**: `f_auto,q_auto,c_limit,w_{width}`
- **Open Graph card transform**: `c_fill,g_auto,w_1200,h_630,f_auto,q_auto`
- Never generate dynamic pixel widths from client viewport measurements.

## 4. Repository Structure
```text
├── functions/
│   └── api/
│       └── commission.ts       # Cloudflare Pages Function (Turnstile + Resend)
├── src/
│   ├── components/
│   │   ├── ArtImage.astro      # Fixed-breakpoint Cloudinary image helper
│   │   ├── Navbar.astro        # Persistent nav + commission status pill
│   │   └── islands/
│   │       ├── GalleryBrowser.tsx      # Filter, sort, grid, and lightbox state
│   │       ├── LightboxModal.tsx       # Zoom/pan + keyboard controls
│   │       └── CommissionFlow.tsx      # Interactive tier estimator + inquiry form
│   ├── content/
│   │   └── artworks/           # Markdown files per artwork (metadata + process notes)
│   ├── data/
│   │   └── commissions.json    # Status, slots, tiers, add-ons, and ToS
│   ├── layouts/
│   │   └── BaseLayout.astro    # HTML shell, ClientRouter, OG meta tags
│   ├── pages/
│   │   ├── index.astro         # Gallery & hero showcase
│   │   ├── about.astro         # About Me & workflow
│   │   ├── commissions.astro   # Interactive estimator, ToS & contact form
│   │   └── work/[slug].astro   # Static artwork detail pages
│   ├── styles/
│   │   └── global.css          # @import "tailwindcss" + @theme tokens
│   └── content.config.ts       # Astro Content Layer collection schemas
├── .env.example
├── astro.config.mjs
└── wrangler.toml
```

## 5. Environment Variables (`.env.example`)
```env
PUBLIC_CLOUDINARY_CLOUD_NAME=your_cloud_name
PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
RESEND_API_KEY=re_xxxxxxxxx
COMMISSION_INBOX_EMAIL=you@example.com
COMMISSION_FROM_EMAIL=portfolio@yourdomain.com
```