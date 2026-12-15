# WAHII Local Market

A mobile-friendly local marketplace project for discovering shops and products and connecting buyers directly with sellers.

## Website files

- `index.html` — marketplace homepage and email sign-in/sign-up interface
- `styles.css` — responsive website styling
- `app.js` — Supabase Auth client-side integration and current page interactions
- `supabase-config.js` — public Supabase project URL and publishable browser key
- `about.html` — About page
- `contact.html` — Contact page
- `.github/workflows/deploy-pages.yml` — GitHub Pages deployment workflow

## Current status

The homepage and basic Supabase email authentication interface are in place. The Pages deployment workflow has been added. The complete marketplace is not yet finished: shop creation, product uploads, database-backed product search, WhatsApp purchase links, subscriptions, and the protected admin panel still need implementation and testing.

## Planned marketplace rules

- One account can own one shop.
- Public visitors can browse without signing in.
- Each seller will manage their own shop and WhatsApp contact number.
- The free plan is intended to allow up to 10 products per seller.
- Paid plans and manual payment approval will be added after the core marketplace works.

## Security

Only the Supabase publishable/anon key belongs in browser code. Never add a Supabase secret or service-role key, database password, or private credentials to this public repository. Database security must be enforced with Supabase Row Level Security policies, not frontend checks alone.
