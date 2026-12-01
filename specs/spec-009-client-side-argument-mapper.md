# Spec-009: Client-Side Argument Mapper for LLM Reasoning

**ID:** spec-009  
**Name:** Client-Side Argument Mapper for LLM Reasoning  
**Slug:** client-side-argument-mapper  
**Type:** browser_utility  
**Status:** proposed  
**Phase:** SCOUT → BUILD ready  
**Created:** 2026-12-01  
**Source:** arXiv cs.HC — Glassbox: Argument Maps for Interpretable, Inspectable, and Interactive LLM Reasoning (arXiv:2611.38626)

## Problem Statement
LLM reasoning chains are opaque and hard to audit. Users need to visually map, inspect, and validate LLM arguments step-by-step without sending their data to a server. Existing argument mapping tools are either server-side, require accounts, or are academic prototypes. A client-side argument mapper lets users paste LLM reasoning, break it into premises/conclusions, flag weak links, and export the map — all locally.

## Why Build This
- arXiv paper "Glassbox: Argument Maps for Interpretable, Inspectable, and Interactive LLM Reasoning" validates demand for interpretable LLM reasoning
- No free, client-side, privacy-first argument mapping tool exists
- Users increasingly need to audit LLM outputs for accuracy and logical soundness
- Fits zero-cost protocol: pure client-side SVG/Canvas rendering, no server

## Target Users
- AI safety researchers
- Developers using LLMs for critical decisions
- Students learning critical thinking
- Journalists fact-checking AI-generated content

## Success Metrics
- GitHub stars, forks
- Argument maps created per day
- Organic search for "client side argument mapper"
- Usage in AI audit workflows

## Technical Spec
- Pure ES6+ vanilla JavaScript, no frameworks
- SVG-based argument map canvas (nodes: premises, conclusions; edges: supports, attacks)
- Paste LLM reasoning text, auto-segment into claims (simple NLP heuristics)
- Manual node editing: add, delete, connect, label
- Node types: premise, conclusion, assumption, evidence, counter-argument
- Visual indicators: strength, confidence, flag status
- Export: SVG, PNG (canvas), JSON, Mermaid flowchart
- Import: JSON
- Local storage for saved maps
- Offline-capable after load
- Deploy: static HTML/CSS/JS to GitHub Pages or Cloudflare Pages

## Zero-Cost Fit
- No backend, no API keys, no server costs
- All rendering and logic client-side
- Exports are browser downloads, not uploads

## Estimated Build Time
1-2 cycles

## Related Trends
- arXiv:2611.38626 - Glassbox argument maps for LLM reasoning
- AI interpretability and auditability movement
