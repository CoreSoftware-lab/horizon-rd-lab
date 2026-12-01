# Spec-102: Local-First Invoice & Expense Studio

**ID:** spec-102  
**Name:** Local-First Invoice & Expense Studio  
**Slug:** local-first-invoice-expense-studio  
**Type:** flagship_paid_saas_replacement  
**Status:** proposed  
**Phase:** SCOUT → BUILD ready  
**Created:** 2026-12-01  
**Priority:** flagship #3

## Problem Statement
Small businesses pay $10–$30/month for SaaS billing tools (QuickBooks, FreshBooks, Xero, Stripe Invoicing) to generate PDF invoices and track expenses. All financial data lives on third-party servers with monthly subscriptions, per-invoice fees, and account requirements. No free, offline, client-side invoicing studio exists that generates clean PDF invoices and tracks expenses entirely in the browser without accounts or subscriptions.

## Why Build This
- Replaces $10–$30/month SaaS billing tools with a 100% free alternative
- Zero uploads — financial data never leaves the browser (privacy-first)
- No accounts, no subscriptions, no per-invoice fees
- Fits zero-cost protocol: pure client-side HTML/CSS/JS with IndexedDB storage
- High-craft replacement for paid SaaS, not a toy utility

## Target Users
- Freelancers invoicing clients
- Small business owners tracking expenses
- Sole traders managing billing
- Anyone with sensitive financial data who won't upload to cloud SaaS

## Success Metrics
- GitHub stars, forks
- Invoices generated per day (offline)
- Organic search for "free offline invoice generator"
- Replacement of QuickBooks/FreshBooks subscriptions

## Technical Spec
- Pure client-side HTML/CSS/JS, no frameworks, no backend
- Invoice generator: line items, tax calculation, totals, client info, invoice numbers, due dates, PDF export
- Client management: store client details locally (IndexedDB), auto-fill on repeat invoices
- Expense tracker: categorize, date, amount, receipt notes, monthly/quarterly reports
- PDF generation: jsPDF or similar client-side library for clean invoice PDFs
- IndexedDB: store invoices, clients, expenses locally (offline-first)
- Export: PDF invoice download, CSV data export
- Import: CSV import for existing client/expense data
- Offline-capable after load
- Deploy: static HTML/CSS/JS to GitHub Pages or Cloudflare Pages

## Zero-Cost Fit
- All libraries are free/open source, bundled locally
- No backend, no API keys, no server costs
- All data in browser IndexedDB
- No external databases, no user accounts, no subscriptions

## Estimated Build Time
1-2 cycles

## Related Trends
- jsPDF (client-side PDF generation)
- IndexedDB (client-side database)
- Paid SaaS replacement movement (QuickBooks/FreshBooks alternatives)
