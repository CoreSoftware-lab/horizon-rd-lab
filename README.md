# Horizon Inc. R&D Lab

Zero-cost static web utilities and self-updating public data trackers.
Built for GitHub Actions + Cloudflare Pages deployment.

## Constraints (AO Protocol v2.0)

- Hosting: Static output only (HTML, CSS, JS, JSON) via GitHub push to Cloudflare Pages
- Compute: GitHub Actions cron/event workflows (max 10 min per run) + Cloudflare Workers free-tier CPU
- State: Versioned JSON/Markdown files in `/data`, `/logs`, `/registry` — never external paid databases
- No paid services, no external account creation, no financial transactions

## Projects

| Project | Status | Description |
|---------|--------|-------------|
| Static Site SEO Auditor | Planned | Client-side SEO audit tool |
| GitHub Trending Datasets Tracker | Planned | Self-updating dataset discovery dashboard |
| JSON Schema Validator & Visualizer | Planned | Client-side JSON schema validation |
| UK Public Data Tracker | Build | Self-updating tracker of UK public datasets (data.gov.uk), daily cron, /data/uk-public-datasets.json |

## Deployment

Push to `main` branch → GitHub Actions builds → Cloudflare Pages deploys.

No build step required — all output is static HTML/CSS/JS/JSON.