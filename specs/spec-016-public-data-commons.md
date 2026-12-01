# spec-016 - Public Data Commons & Data Pipeline

## Purpose
Define a reusable, offline‑first pipeline for discovering, fetching, normalizing, caching, and validating datasets from public data portals (e.g., data.gov.uk, data.gov, CKAN APIs). The pipeline enables other projects to reuse datasets without repeated network calls or paid services.

## Core Features
- Discover datasets via search APIs (CKAN, data.gov) using query parameters.
- Normalize dataset metadata into a unified JSON schema.
- Cache fetched datasets locally in IndexedDB with TTL‑based expiration.
- Validate dataset JSON against a defined schema; reject or flag invalid payloads.
- Provide a query API to retrieve cached or fresh data by identifier or criteria.
- Support versioning of datasets; preserve previous versions for audit.

## API (JavaScript Module)
Expose a module `publicDataCommons.js` with the following methods:
- `searchDatasets(query, {limit}: Promise<Array<{id, title, url}>` – search for datasets.
- `fetchDataset(url): Promise<object>` – fetch raw JSON payload from a dataset endpoint.
- `normalizeDataset(raw): Promise<object>` – map raw payload to the unified schema.
- `cacheDataset(key, data): Promise<void>` – store data under a cache key with TTL.
- `getDataset(key): Promise<object>` – retrieve cached data or fetch fresh if missing/expired.
- `validateDataset(data, schema): Promise<boolean>` – validates dataset against a JSON schema; returns true if valid.
- `listDatasets(): Promise<Array<{id, title, version}>` – list all cached datasets.

## Data Flow
1. User or app calls `searchDatasets` with a query.
2. API queries the remote portal, receives raw JSON.
3. `fetchDataset` retrieves raw data.
5. `normalizeDataset` transforms raw data into the unified schema.
6. `cacheDataset` stores the normalized data locally.
6. `getDataset` retrieves from cache or re‑fetches if missing/expired.
7. `validateDataset` ensures data conforms to schema before use.

## Constraints & Zero‑Cost Requirements
- Static only: HTML, CSS, JS; no backend, no server‑side code.
- Use CDN for libraries (e.g., CKAN API client, JSON schema validator) loaded via CDN.
- All data must be stored locally (IndexedDB) – no external DB services.
- No paid APIs; rely on free public endpoints.
- Cache TTL: 24 hours for freshness; can be adjusted.
- Size limit: total cached data ≤ 100 MB to stay within CI and worker limits.

## Implementation Notes
- Use a Service Worker to intercept fetch requests and serve cached responses, enabling offline usage.
- Leverage Service Worker Cache API for static assets and dataset payloads.
- Provide a simple UI component (e.g., data catalog) built with Tailwind and shadcn/ui for discovery.
- Ensure all network requests include a user‑agent string identifying the tool.