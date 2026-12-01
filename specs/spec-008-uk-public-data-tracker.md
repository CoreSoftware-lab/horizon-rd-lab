# Spec-008: UK Public Data Tracker

**ID:** spec-008  
**Name:** UK Public Data Tracker  
**Slug:** uk-public-data-tracker  
**Type:** data_tracker  
**Status:** proposed  
**Phase:** SCOUT → BUILD ready  
**Created:** 2026-12-01  
**Source:** Public data portal — data.gov.uk (UK government open data, Open Government Licence v3.0)

## Problem Statement
Citizens, journalists, and researchers need to track changes in UK public datasets (business registrations, planning applications, transport statistics, health data, environmental data) without manually checking multiple data.gov.uk collection pages. No free, client-side tool aggregates and monitors UK public dataset updates with change detection.

## Why Build This
- data.gov.uk is the home of UK public data with collections in business, environment, government, land, people, transport
- All data is Open Government Licence v3.0 — free to use and republish
- No existing client-side tracker monitors UK public dataset changes
- Fits zero-cost protocol: static JSON + HTML, GitHub Actions cron to fetch data.gov.uk updates

## Target Users
- Journalists
- Researchers
- Civic hackers
- Policy analysts
- Local government staff

## Success Metrics
- Daily unique visitors
- Dataset subscriptions
- GitHub stars, forks
- Organic search for "UK public data tracker"

## Technical Spec
- GitHub Actions cron fetches data.gov.uk collection metadata (daily, free tier, ≤10 min/run)
- Normalizes into /data/uk-public-datasets.json with schema validation
- Static HTML dashboard lists datasets with last-checked, change status
- Client-side filter/search by category (business, environment, government, land, people, transport)
- Email-style change alerts via browser notifications (optional)
- Export: JSON, CSV
- Deploy: static HTML/CSS/JS + JSON to GitHub Pages or Cloudflare Pages

## Zero-Cost Fit
- data.gov.uk API is free, no key required
- GitHub Actions cron is free tier
- Static hosting on GitHub Pages/Cloudflare Pages is free
- No server costs, no paid APIs

## Estimated Build Time
1 cycle

## Related Trends
- data.gov.uk National Data Library (UK public data portal)
- Open Government Licence v3.0 (free reuse)
