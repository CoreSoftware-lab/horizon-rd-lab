# Spec-200: Offline-First Search Index Builder

**ID:** spec-200  
**Name:** Offline-First Search Index Builder  
**Slug:** offline-first-search-index-builder  
**Type:** reusable_building_block  
**Status:** proposed  
**Phase:** SCOUT → BUILD ready  
**Created:** 2026-12-01  
**Priority:** high

## Problem Statement
Every static site and offline-first app needs search, but existing solutions require a backend (Elasticsearch, Algolia, Meilisearch) or paid API. Developers building GitHub Pages/Cloudflare Pages sites have no free, zero-dependency way to add full-text search to their static content. They either go without search or pay for a service.

## Why Build This
- Reusable building block: drop-in search for any static site or offline-first app
- Zero backend, zero paid API, zero external database
- Works entirely in the browser — index built from local JSON/Markdown files
- Solves a recurring problem across thousands of static sites and personal knowledge bases
- Fits zero-cost protocol: Lunr.js bundled locally, static deployment

## Target Users
- Static site owners (GitHub Pages, Cloudflare Pages, personal blogs)
- Offline-first app developers
- Documentation site maintainers
- Personal knowledge base builders

## Success Metrics
- GitHub stars, forks, npm downloads (if packaged)
- Sites using the search block
- Organic search for "offline first search static site"
- Reuse across multiple Horizon Inc projects

## Technical Spec
- Pure client-side HTML/CSS/JS, no frameworks, no backend
- Lunr.js (or hand-rolled) full-text search index built from local JSON/Markdown
- Index builder: crawl local /data/*.json or /data/*.md files, build search index in browser
- Search UI: query input, results with snippets, relevance ranking, facet filtering
- Index persistence: IndexedDB for cached index, rebuild on data change
- Export: search index JSON, search results JSON
- Import: JSON data files, Markdown files
- Offline-capable after load
- Deploy: static HTML/CSS/JS to GitHub Pages or Cloudflare Pages

## Zero-Cost Fit
- Lunr.js is free/open source, bundled locally
- No backend, no API keys, no server costs
- All indexing and search runs client-side
- No external databases

## Estimated Build Time
1 cycle

## Related Trends
- Lunr.js (client-side full-text search)
- Static site search movement (Algolia alternatives)
- Offline-first web architecture
