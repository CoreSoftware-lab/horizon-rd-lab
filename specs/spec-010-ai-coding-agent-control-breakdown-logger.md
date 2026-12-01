# Spec-010: AI Coding Agent Control Breakdown Logger

**ID:** spec-010  
**Name:** AI Coding Agent Control Breakdown Logger  
**Slug:** ai-coding-agent-control-breakdown-logger  
**Type:** browser_utility  
**Status:** proposed  
**Phase:** SCOUT → BUILD ready  
**Created:** 2026-12-01  
**Source:** arXiv cs.HC #12 — "Losing and Reclaiming Control: How People Describe Control Breakdowns in Public AI Coding-Agent Incidents" (arXiv:2611.40089); GitHub trending — elementalsouls/Claude-BugHunter (1,590 stars today)

## Problem Statement
AI coding agents (Claude Code, Cursor, Copilot) increasingly operate autonomously, but when they lose control — making wrong edits, deleting files, introducing bugs — there's no client-side tool to log, review, and recover from these control breakdowns. Developers need a local, zero-cost way to capture agent incidents, trace what went wrong, and reclaim control without sending code to a server.

## Why Build This
- arXiv research validates that control breakdowns in public AI coding-agent incidents are a real, studied problem
- Claude-BugHunter is trending on GitHub (1,590 stars in one day) showing strong demand for AI agent bug hunting
- No free, client-side, privacy-first control breakdown logger exists
- Fits zero-cost protocol: pure client-side, localStorage/IndexedDB, static deployment

## Target Users
- Developers using AI coding agents
- AI safety researchers
- Teams auditing agent-assisted code changes

## Success Metrics
- GitHub stars, forks
- Incident logs per day
- Organic search for "ai coding agent control breakdown"
- Usage in agent-assisted development workflows

## Technical Spec
- Pure ES6+ vanilla JavaScript, no frameworks
- IndexedDB for local incident storage
- Incident capture form: agent name, action attempted, what went wrong, recovery steps, code diff (optional)
- Timeline view of all logged incidents
- Severity classification: minor, major, critical
- Tags: deletion, wrong_edit, hallucination, infinite_loop, permission_error
- Export: JSON, Markdown report
- Import: JSON
- Local-only: no data leaves the browser
- Offline-capable after load
- Deploy: static HTML/CSS/JS to GitHub Pages or Cloudflare Pages

## Zero-Cost Fit
- No backend, no API keys, no server costs
- All data in browser IndexedDB
- No user accounts, no logins

## Estimated Build Time
1-2 cycles

## Related Trends
- arXiv:2611.40089 - Control breakdowns in AI coding-agent incidents
- elementalsouls/Claude-BugHunter (GitHub trending, bug hunting for Claude Code)
