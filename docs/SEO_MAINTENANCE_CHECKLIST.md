# Softverra Technologies — Ongoing SEO Maintenance Checklist

## Weekly Checks
- [ ] Monitor **Google Search Console → Indexing → Pages** for unexpected 404s, redirect errors, or accidental indexing of `/admin`, `/client`, `/employee`, `/student`, or `/login` routes.
- [ ] Review newly published blog posts in the Admin CMS to ensure each has a unique `title`, `summary`, clean `slug`, `category`, `tags`, and internal links to at least 2 relevant `/services/[slug]` pages.

## Monthly Checks
- [ ] Audit **Core Web Vitals** (LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1) in Google Search Console and PageSpeed Insights for `/`, `/services`, `/services/web-development`, and `/blog`.
- [ ] Review **Search Console → Performance** queries to identify impressions vs. CTR opportunities and update `docs/SEO_KEYWORD_MAP.md` with verified data.
- [ ] Validate `https://softverra.tech/sitemap.xml` and `https://softverra.tech/robots.txt` after any new route additions.
- [ ] Run `npx tsc --noEmit` and `npm run build` before every production release.

## Quarterly Checks
- [ ] Refresh evergreen guides in `src/data/blog.ts` (pricing guides, tech stack recommendations, AI integration patterns) and update `updatedAt` timestamps when substantive edits are made.
- [ ] Audit JSON-LD schemas (`/`, `/services/[slug]`, `/blog/[slug]`) using Google's Rich Results Test.
- [ ] Check for broken internal links across marketing pages and blog posts.
- [ ] Review Google Business Profile (once verified for Ahmedabad/Gujarat) for accurate business hours, services, and contact details.
