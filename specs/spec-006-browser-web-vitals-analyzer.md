# Spec-006: Browser-Based Web Vitals Analyzer

**ID:** spec-006  
**Name:** Browser-Based Web Vitals Analyzer  
**Slug:** browser-web-vitals-analyzer  
**Type:** browser_utility  
**Status:** proposed  
**Phase:** SCOUT → BUILD ready  
**Created:** 2026-12-01  
**Source:** GitHub trending — nginx (145 stars today), openvinotoolkit/openvino (165 stars today), firecrawl/firecrawl (814 stars today) — web performance and agent knowledge infrastructure focus

## Problem Statement
Website owners need to measure Core Web Vitals (LCP, FID, CLS, INP, TTFB) without installing analytics scripts, without paying for RUM (Real User Monitoring) services, and without sending visitor data to third parties. Existing tools (PageSpeed Insights, Lighthouse CI) are either server-side, require CI setup, or aggregate data externally. A fully client-side analyzer that runs in the visitor's own browser and reports locally fills a privacy-first gap.

## Why Build This
- Web performance is critical for SEO and conversion (nginx, OpenVINO trending show infrastructure focus)
- Privacy regulations (GDPR, CCPA) make third-party RUM risky
- Small site owners can't afford enterprise RUM tools
- Client-side measurement captures real user conditions, not lab data
- Fits zero-cost protocol: static HTML/CSS/JS, no server, no paid APIs

## Target Users
- Indie developers and site owners
- GitHub Pages / Cloudflare Pages users
- Privacy-conscious businesses
- SEO freelancers

## Success Metrics
- Analyses per day
- GitHub stars, forks
- Organic search for "client side web vitals analyzer"
- Usage by static site owners

## Technical Spec
- Pure ES6+ vanilla JavaScript, no frameworks
- Uses web-vitals library (bundled locally) or native Performance API
- Measures: LCP, FID, CLS, INP, TTFB, FCP, TTI
- Real-time dashboard in browser
- Export: JSON, CSV, browser print
- Local storage for historical runs
- Offline-capable after load
- Deploy: static HTML/CSS/JS to GitHub Pages or Cloudflare Pages

## Zero-Cost Fit
- No backend, no API keys, no server costs
- All measurement client-side via browser APIs
- Reports are local downloads, not uploads

## Estimated Build Time
1 cycle

## Related Trends
- nginx (web server performance)
- openvinotoolkit/openvino (AI inference optimization)
- firecrawl/firecrawl (web knowledge infrastructure)
