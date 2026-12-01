# Spec-007: Local-First AI-Native Research Dashboard

**ID:** spec-007  
**Name:** Local-First AI-Native Research Dashboard  
**Slug:** local-first-research-dashboard  
**Type:** browser_utility  
**Status:** proposed  
**Phase:** SCOUT → BUILD ready  
**Created:** 2026-12-01  
**Source:** arXiv cs.HC — Suzuri: A Local-First, AI-Native Research Development Environment (arXiv:2611.39125)

## Problem Statement
Researchers need a local-first environment to manage papers, notes, AI-generated insights, and research workflows without relying on cloud services or paid subscriptions. Existing tools (Notion, Obsidian with cloud sync, Zotero) either require accounts, lock data behind proprietary formats, or lack AI-native features. Researchers want their data to stay local, be AI-searchable, and work offline.

## Why Build This
- arXiv paper "Suzuri: A Local-First, AI-Native Research Development Environment" validates demand for local-first AI-native research tools
- No free, client-side, no-account research dashboard exists that combines paper management + AI assistance + local storage
- Fits zero-cost protocol: pure client-side, localStorage/IndexedDB, deployable to GitHub Pages/Cloudflare Pages

## Target Users
- Academic researchers
- Graduate students
- Independent researchers
- Knowledge workers

## Success Metrics
- GitHub stars, forks
- Papers/notes imported per day
- Organic search for "local first research tool"
- Offline usage sessions

## Technical Spec
- Pure ES6+ vanilla JavaScript, no frameworks
- IndexedDB for local paper/note storage
- Client-side full-text search (lunr.js bundled locally or hand-rolled)
- Markdown editor for notes
- PDF metadata extraction (client-side where possible)
- AI integration: local LLM via WebLLM/Transformers.js (optional, gated)
- Export: Markdown, JSON, BibTeX
- Import: BibTeX, CSV, PDF drag-and-drop
- Offline-capable after load
- Deploy: static HTML/CSS/JS to GitHub Pages or Cloudflare Pages

## Zero-Cost Fit
- No backend, no API keys, no server costs
- All data in browser IndexedDB
- No user accounts, no logins

## Estimated Build Time
2-3 cycles

## Related Trends
- arXiv:2611.39125 - Suzuri local-first AI-native research environment
- WebLLM / Transformers.js for client-side AI
- Local-first software movement
