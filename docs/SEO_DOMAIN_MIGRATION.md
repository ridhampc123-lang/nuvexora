# Softverra Technologies — Domain Migration Strategy (`nuvexora.vercel.app` → `softverra.tech`)

**Target Primary Domain:** `https://softverra.tech`  
**Current Deployment Domain:** `https://nuvexora.vercel.app`

---

## 1. Pre-Migration Readiness (Completed in Codebase)

- Central domain configuration in `src/config/site.ts` reads `NEXT_PUBLIC_APP_URL` and defaults to `https://softverra.tech`.
- `src/config/seo.ts`, `src/app/sitemap.ts`, `src/app/robots.ts`, and `src/components/layout/seo-schema.tsx` all derive URLs dynamically from `siteConfig.url`.
- `next.config.ts` enforces `X-Robots-Tag: noindex, nofollow` on all private portals and authentication routes.

---

## 2. Step-by-Step Safe Cutover Sequence

> **Critical Rule:** Do NOT remove `nuvexora.vercel.app` or enable forced domain redirects until `softverra.tech` DNS, SSL, and production rendering are verified live.

### Step 1: Verify Custom Domain Ownership & DNS
1. In your domain registrar for `softverra.tech`, configure the DNS records required by Vercel:
   - Apex (`@` / `softverra.tech`): `A` record pointing to Vercel's assigned IP (typically `76.76.21.21` or the value shown in Vercel Project → Settings → Domains).
   - `www` subdomain (`www.softverra.tech`): `CNAME` pointing to `cname.vercel-dns.com` (or Vercel's project-specific CNAME).

### Step 2: Add & Verify Domain in Vercel
1. Open Vercel Dashboard → Project → **Settings → Domains**.
2. Add `softverra.tech` as the **Primary Production Domain**.
3. Add `www.softverra.tech` and configure it to **308 Permanent Redirect** to `https://softverra.tech`.
4. Wait for Vercel to issue and verify the Let's Encrypt HTTPS certificate.

### Step 3: Set Production Environment Variables
In Vercel → **Settings → Environment Variables (Production)**:
```env
NEXT_PUBLIC_APP_URL=https://softverra.tech
NEXT_PUBLIC_API_URL=https://api.softverra.tech/api/v1
NEXT_PUBLIC_SOCKET_URL=https://api.softverra.tech
# Optional once verified:
# NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX
# NEXT_PUBLIC_GSC_VERIFICATION=your_google_site_verification_token
```
Trigger a fresh production deployment after updating environment variables.

### Step 4: Verify Live Production Deployment
1. Confirm `https://softverra.tech` loads over HTTPS with zero mixed-content errors.
2. Confirm `https://www.softverra.tech` redirects (HTTP 301/308) to `https://softverra.tech`.
3. Inspect rendered `<head>` HTML on `/`, `/services/web-development`, and `/blog`:
   - `<link rel="canonical" href="https://softverra.tech/...">`
   - Open Graph `og:url` points to `https://softverra.tech/...`
   - No canonical tags point to `nuvexora.vercel.app`.
4. Verify `https://softverra.tech/robots.txt` and `https://softverra.tech/sitemap.xml` return HTTP 200 with `https://softverra.tech` URLs.

### Step 5: Configure `nuvexora.vercel.app` Redirect
Once `softverra.tech` is confirmed healthy in production:
1. In Vercel → **Settings → Domains**, set `nuvexora.vercel.app` to **Redirect to `https://softverra.tech`** (or configure a host-based permanent redirect in `vercel.json` / Vercel domain settings) so search engines consolidate all signals onto `https://softverra.tech`.

### Step 6: Google Search Console & Analytics Verification
1. Open [Google Search Console](https://search.google.com/search-console) and add a **Domain property** for `softverra.tech` (recommended via DNS TXT record) or URL-prefix property using `NEXT_PUBLIC_GSC_VERIFICATION`.
2. Submit `https://softverra.tech/sitemap.xml` in Search Console → **Sitemaps**.
3. Use **URL Inspection** to test and request indexing for `/`, `/services`, `/blog`, `/about`, and `/contact`.
4. Configure Google Analytics 4 (`NEXT_PUBLIC_GA_ID`) and verify `contact_form_submit` and `consultation_booked` conversion events in GA4 DebugView (after accepting analytics cookies in the site's cookie consent banner).
