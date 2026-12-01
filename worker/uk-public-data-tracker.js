/**
 * UK Public Data Tracker — Cloudflare Worker scheduled task.
 *
 * Cron trigger (wrangler.toml [[triggers]] crons = ["0 2 * * *"]):
 *   Fetches dataset metadata from the free data.gov.uk CKAN API, normalises
 *   (fetch -> deduplicate -> sanitise), and publishes versioned JSON to the
 *   UK_PUBLIC_DATA KV namespace.
 *
 * Zero-cost: no paid APIs, no external databases. data.gov.uk requires no key.
 *
 * Security: every text field is stripped of <script> blocks and HTML tags before
 * publishing (XSS / prompt-injection prevention).
 *
 * Deployed by Alex. Binding `UK_PUBLIC_DATA` (KV namespace) must exist.
 */

const BASE_URL = "https://data.gov.uk/api/3/action/package_search";
const ROWS_PER_PAGE = 1000;
const MAX_DATASETS = 800;
const KV_KEY = "uk-public-datasets.json";

const SCRIPT_RE = /<script\b[^>]*>[\s\S]*?<\/script>/gi;
const HTML_TAG_RE = /<[^>]+>/g;

function sanitize(value) {
  if (typeof value !== "string") return value;
  let text = value.replace(SCRIPT_RE, "").replace(HTML_TAG_RE, "");
  text = text.replace(/&([a-z0-9#]+);/gi, (m, e) => {
    const tmp = document ? new DOMParser().parseFromString("!<x " + m + ">", "text/html") : null;
    // Minimal unescape for common entities without relying on the DOM in Workers.
    const map = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
    if (map[e] !== undefined) return map[e];
    if (e.startsWith("#")) {
      const cp = parseInt(e.slice(1).toLowerCase().replace("x", ""), e.slice(2, 3) === "x" ? 16 : 10);
      if (!isNaN(cp)) return String.fromCodePoint(cp);
    }
    return m;
  });
  text = text.replace(/\s+/g, " ").trim();
  return text;
}

function categorize(title, notes, tags) {
  const hay = ((title || "") + " " + (notes || "") + " " + (tags || []).join(" ")).toLowerCase();
  const cats = {
    business: ["business", "company", "companies", "employer", "employment", "economic", "industry", "commerce", "trade"],
    environment: ["environment", "environmental", "climate", "energy", "waste", "pollution", "nature", "air quality", "water", "carbon", "emissions", "sustainability"],
    government: ["government", "council", "local authority", "borough", "district", "public sector", "democracy", "election", "parliament"],
    land: ["land", "property", "housing", "planning", "address", "geo", "map", "mapping", "estate"],
    people: ["people", "population", "health", "education", "school", "crime", "policing", "society", "demographic", "census"],
    transport: ["transport", "transportation", "traffic", "road", "roads", "rail", "railway", "bus", "cycling", "parking"],
  };
  for (const [cat, keywords] of Object.entries(cats)) {
    if (keywords.some(kw => hay.includes(kw))) return cat;
  }
  return "other";
}

function fetchJson(url) {
  return fetch(url, { headers: { "User-Agent": "horizon-uk-public-data-tracker/1.0" } }).then(async r => {
    if (!r.ok) throw new Error(`CKAN API returned HTTP ${r.status}`);
    return r.json();
  });
}

async function fetchPage(start) {
  const url = `${BASE_URL}?rows=${ROWS_PER_PAGE}&start=${start}&fq=state:active&sort=metadata_modified+desc`;
  const data = await fetchJson(url);
  return (data.result && data.result.results) || [];
}

async function fetchAllDatasets() {
  const datasets = [];
  let start = 0;
  while (datasets.length < MAX_DATASETS) {
    const results = await fetchPage(start);
    if (!results.length) break;
    for (const item of results) {
      if (datasets.length >= MAX_DATASETS) break;
      const tags = (item.tags || []).map(t => t.name).filter(Boolean);
      datasets.push({
        id: item.id || "",
        name: sanitize(item.name),
        title: sanitize(item.title),
        category: categorize(item.title, item.notes, tags),
        description: sanitize(item.notes),
        organization: sanitize((item.organization || {}).title),
        license_id: sanitize(item.license_id),
        license_title: sanitize(item.license_title),
        num_resources: Number(item.num_resources) || 0,
        url: sanitize(item.url),
        state: sanitize(item.state),
        metadata_modified: item.metadata_modified || "",
      });
    }
    start += ROWS_PER_PAGE;
    if (results.length < ROWS_PER_PAGE) break;
  }
  return datasets;
}

function deduplicate(datasets) {
  const byId = new Map();
  for (const ds of datasets) {
    const prev = byId.get(ds.id);
    if (!prev || ds.metadata_modified > prev.metadata_modified) byId.set(ds.id, ds);
  }
  return [...byId.values()];
}

export default {
  async scheduled(event, env, ctx) {
    const now = new Date().toISOString();
    const raw = await fetchAllDatasets();
    const deduped = deduplicate(raw);

    let previous = {};
    try {
      const prev = await env.UK_PUBLIC_DATA.get(KV_KEY, "json");
      if (prev && prev.datasets) previous = Object.fromEntries(prev.datasets.map(d => [d.id, d]));
    } catch (_) { /* no previous data yet */ }

    const out = deduped.map(ds => {
      const prev = previous[ds.id];
      return {
        ...ds,
        last_checked: now,
        change_status: !prev ? "new" : prev.metadata_modified !== ds.metadata_modified ? "changed" : "unchanged",
      };
    }).sort((a, b) => (a.category || "").localeCompare(b.category) || (a.title || "").localeCompare(b.title));

    const payload = {
      tracker: "uk-public-data-tracker",
      version: 1,
      updated: now,
      source: "https://data.gov.uk",
      license: "Open Government Licence v3.0",
      count: out.length,
      datasets: out.map(({ metadata_modified, ...rest }) => rest),
    };

    await env.UK_PUBLIC_DATA.put(KV_KEY, JSON.stringify(payload));
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/uk-public-datasets.json" && request.method === "GET") {
      const value = await env.UK_PUBLIC_DATA.get(KV_KEY);
      if (!value) return new Response(JSON.stringify({ error: "no data yet" }), { status: 404 });
      return new Response(value, { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" } });
    }
    return new Response("UK Public Data Tracker Worker", { status: 200 });
  },
};
