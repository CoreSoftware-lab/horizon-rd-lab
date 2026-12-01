# Spec-005: App Store Compliance Pre-Checker

**ID:** spec-005  
**Name:** App Store Compliance Pre-Checker  
**Slug:** app-store-compliance-checker  
**Type:** browser_utility  
**Status:** proposed  
**Phase:** SCOUT → BUILD ready  
**Created:** 2026-12-01  
**Source:** GitHub trending — mjmirza/app-store-compliance (569 stars today, App Store/Google Play rejection avoidance)

## Problem Statement
Independent developers submitting apps to Apple App Store or Google Play face opaque, constantly-changing review guidelines. Rejections waste weeks of development time. Existing resources (mjmirza/app-store-compliance) document rejection patterns but are static GitHub repos — no interactive tool to check an app's metadata, privacy manifest, or data safety section before submission.

## Why Build This
- mjmirza/app-store-compliance is trending (569 stars in one day) — strong demand for App Store compliance guidance
- No free, client-side, interactive pre-submission compliance checker exists
- Developers need to catch issues before paying $99/year (Apple) or facing review delays
- Fits zero-cost protocol: static HTML/CSS/JS, checklists run entirely in browser

## Target Users
- Indie app developers
- Small mobile development teams
- App Store submission specialists

## Success Metrics
- GitHub stars, forks
- Pre-submission checks per day
- Organic search for "app store compliance checker"
- Reduction in user-reported rejections

## Technical Spec
- Pure ES6+ vanilla JavaScript, no frameworks
- Checklists for: Apple App Store Review Guidelines, Google Play Developer Policy, EU AI Act, DSA, COPPA, age rating
- Interactive form: app metadata, privacy manifest, data safety section, permissions, in-app purchases
- Real-time validation with pass/fail/warn indicators
- Export: PDF report, JSON summary
- Local storage for saved checks
- Offline-capable after load
- Deploy: static HTML/CSS/JS to GitHub Pages or Cloudflare Pages

## Zero-Cost Fit
- No backend, no API keys, no server costs
- All validation logic client-side
- Reports are browser downloads, not uploads

## Estimated Build Time
1-2 cycles

## Related Trends
- mjmirza/app-store-compliance (GitHub trending, rejection patterns database)
- EU AI Act, DSA, COPPA compliance deadlines tracked in trending repo
