# Product Requirements Document — Interactive Artist Portfolio

## 1. Objective
Build a fast, interactive, commission-ready artist portfolio with three core destinations: **Gallery**, **About Me**, and **Contact / Commissions**. The site prioritizes artwork clarity and tactile, responsive UI interactions while remaining statically generated on a $0/month stack.

## 2. Site Structure & Interactive Features

### A. Navigation & Interactive Shell
- Persistent, minimal top navigation linking **Gallery (`/`)**, **About (`/about`)**, and **Commissions (`/commissions`)**, plus a live commission status pill (`Open` / `Waitlist` / `Closed`).
- Smooth SPA-like page transitions powered by Astro `ClientRouter`, including shared-element image morphing from gallery thumbnails to detail views.

### B. Gallery (`/` and `/work/[slug]`)
- **Featured Hero / Interactive Showcase**: Highlighted flagship piece or curated carousel at the top with immediate visual impact.
- **Live Filter & Sort Bar (React Island)**: Instant filtering by category (e.g., `All`, `Character Design`, `Illustration`, `Animation`, `Studies`) and tags, with URL query-param sync (`/?category=illustration`) so filtered views are shareable.
- **Interactive Gallery Grid**: Hover/focus state reveals title, year, and medium smoothly without shifting layout.
- **Zoom & Pan Lightbox (React Island)**: Click any artwork to inspect high-res detail with zoom toggle, keyboard navigation (`ArrowLeft`, `ArrowRight`, `Escape`), touch swipe support, and a link to the dedicated `/work/[slug]` page.
- **Artwork Detail Page (`/work/[slug]`)**: Full artwork view, optional process breakdown or alternate views, tools used, date, and auto-generated `1200x630` Open Graph preview metadata.

### C. About Me (`/about`)
- Artist bio, visual focus, and creative influences.
- Interactive **Tools & Workflow** breakdown (e.g., software stack, specialties) and downloadable/linkable social links.
- Direct CTA routing visitors into `/commissions`.

### D. Contact & Commissions (`/commissions`)
- **Live Status Banner**: Driven by a single config file (`src/data/commissions.json`) showing current availability and open slots (e.g., `2 / 3 Slots Open`).
- **Interactive Commission Tier Selector (React Island)**: Visitors pick a tier (e.g., Bust, Half-Body, Full-Body Character Sheet), toggle optional add-ons (extra character, complex background, commercial license), see a real-time **estimated price range**, and click "Use This Selection" to pre-fill the inquiry form below.
- **Terms of Service Accordion**: Clean collapsible sections for Will Draw / Won't Draw, Payment Terms, Revisions, and Usage Rights.
- **Dual-Mode Contact / Commission Form (React Island)**: Toggle between `Commission Inquiry` (structured tier, estimate, brief, reference links) and `General Contact` (name, email, message). Protected by a hidden honeypot field and Cloudflare Turnstile.

## 3. Data Contracts

### Artwork Collection Frontmatter (`src/content/artworks/*.md`)
```ts
{
  title: string;
  date: Date;
  category: "character-design" | "illustration" | "animation" | "study";
  tags: string[];
  cloudinaryId: string;       // e.g. "portfolio/hero-piece-01"
  width: number;              // Natural pixel width (prevents CLS)
  height: number;             // Natural pixel height (prevents CLS)
  alt: string;
  featured: boolean;
  tools: string[];            // e.g. ["Clip Studio Paint"]
  order?: number;             // Optional manual pinning
}
```

### Commission API Contract (`POST /api/commission`)
- **Request JSON**:
```json
{
  "inquiryType": "commission" | "general",
  "name": "string (required, max 100)",
  "email": "string (required, valid email)",
  "tier": "string (optional for general)",
  "addons": ["string"],
  "estimatedRange": "string (optional)",
  "brief": "string (required, 20-3000 chars)",
  "referenceUrls": ["string (optional, valid http/https URLs, max 5)"],
  "turnstileToken": "string (required)",
  "website": "string (honeypot — must be empty)"
}
```
- **Responses**:
  - `200 OK`: `{ "ok": true, "message": "Inquiry sent." }`
  - `400 Bad Request`: `{ "ok": false, "error": "Validation error details." }`
  - `403 Forbidden`: `{ "ok": false, "error": "Bot verification failed." }`
  - `500 Internal Server Error`: `{ "ok": false, "error": "Failed to send message." }`

## 4. Explicit Non-Goals (v1)
- No on-site credit card checkout or payment processing (invoicing happens externally via PayPal, Wise, Ko-fi, or VGen).
- No user accounts, databases, likes, or comments.
- No heavy WebGL/3D canvas scenes that hurt mobile performance.