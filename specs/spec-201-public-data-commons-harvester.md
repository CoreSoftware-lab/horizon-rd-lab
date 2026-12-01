# Spec-201: Public Data Commons Harvester

**ID:** spec-201  
**Name:** Public Data Commons Harvester  
**Slug:** public-data-commons-harvester  
**Type:** public_data_commons  
**Status:** proposed  
**Phase:** SCOUT → BUILD ready  
**Created:** 2026-12-01  
**Priority:** high

## Problem Statement
Public data portals (data.gov.uk, data.gov, EU Open Data Portal, city open data portals) publish valuable datasets but no free, automated tool harvests them into versioned, schema-validated JSON files for static sites and offline apps. Researchers, journalists, and developers must manually download and reformat data each time it updates.

## Why Build This
- Reusable public data commons infrastructure for Horizon Inc and the wider community
- Automated harvesting via GitHub Actions cron (free tier, ≤10 min/run)
- Versioned JSON output with schema validation in Gatekeeper phase
- Solves a recurring problem: public data is free but hard to keep current
- Fits zero-cost protocol: public APIs require no keys, static JSON output, GitHub Actions free tier

## Target Users
- Researchers and journalists
- Civic hackers and open data advocates
- Static site builders needing public data
- Journalists and policy analysts

## Success Metrics
- Datasets harvested per day
- GitHub stars, forks
- Static sites using the harvested JSON
- Organic search for "public data harvester github actions"

## Technical Spec
- GitHub Actions cron fetches public data portal APIs (daily, free tier, ≤10 min/run)
- Normalizes into /data/*-datasets.json with schema validation
- Supports: data.gov.uk (CKAN API), data.gov (CKAN API), EU Open Data Portal, city portals
- Versioned output: each run creates dated snapshot, maintains change history
- Schema validation in Gatekeeper phase (JSON schema)
- Static HTML dashboard lists datasets with last-checked, change status
- Client-side filter/search by category
- Export: JSON, CSV
- Deploy: static HTML/CSS/JS + JSON to GitHub Pages or Cloudflare Pages

## Zero-Cost Fit
- Public data APIs are free, no key required
- GitHub Actions cron is free tier
- Static hosting on GitHub Pages/Cloudflare Pages is free
- No server costs, no paid APIs, no external databases

## Estimated Build Time
1-2 cycles

## Related Trends
- data.gov.uk National Data Library (UK public data portal)
- Open Government Licence v3.0 (free reuse)
- Open data commons movement
