#!/usr/bin/env python3
"""
UK Public Data Tracker — normalization pipeline (fetch -> deduplicate -> sanitize -> publish).

Fetches dataset metadata from the free data.gov.uk CKAN API (no API key required),
normalizes it into a versioned JSON file at data/uk-public-datasets.json.

Zero-cost: no paid APIs, no external databases. Output is static JSON consumed by
the client-side dashboard at projects/uk-public-data-tracker/.

Security: every text field is stripped of <script> blocks and HTML tags before
publishing (XSS / prompt-injection prevention).
"""

import csv
import html
import json
import re
import sys
from datetime import datetime, timezone
from urllib.request import urlopen, Request
from urllib.error import URLError, HTTPError

BASE_URL = "https://data.gov.uk/api/3/action/package_search"
ROWS_PER_PAGE = 1000
MAX_DATASETS = 800          # keeps published JSON well under CI size limits
OUT_PATH = "data/uk-public-datasets.json"
TRACKER = "uk-public-data-tracker"
VERSION = 1

# Spec-008 categories: business, environment, government, land, people, transport.
CATEGORY_KEYWORDS = {
    "business": ["business", "company", "companies", "employer", "employment",
                 "economic", "industry", "commerce", "trade", "startup", "SME"],
    "environment": ["environment", "environmental", "climate", "energy", "waste",
                    "pollution", "nature", "air quality", "water", "carbon",
                    "emissions", "sustainability", "biodiversity"],
    "government": ["government", "council", "local authority", "borough", "district",
                   "public sector", "democracy", "election", "parliament", "civic",
                   "authority", "municipal"],
    "land": ["land", "property", "housing", "planning", "address", "geo", "map",
             "mapping", "estate", "acre", "plot", "site", "development"],
    "people": ["people", "population", "health", "education", "school", "crime",
               "policing", "society", "demographic", "census", "social care",
               "wellbeing", "citizen"],
    "transport": ["transport", "transportation", "traffic", "road", "roads",
                  "rail", "railway", "bus", "cycling", "cycle", "parking",
                  "station", "transit"],
}

# Tags/scripts that must never survive into published data.
SCRIPT_RE = re.compile(r"<script\b[^>]*>.*?</script>", re.IGNORECASE | re.DOTALL)
HTML_TAG_RE = re.compile(r"<[^>]+>")


def sanitize(value):
    """Strip scripts and HTML tags, unescape entities, collapse whitespace."""
    if not isinstance(value, str):
        return value
    text = SCRIPT_RE.sub("", value)
    text = HTML_TAG_RE.sub("", text)
    text = html.unescape(text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def categorize(title, notes, tags):
    """Assign a spec-008 category by keyword match; default 'other'."""
    haystack = " ".join([title or "", notes or "", " ".join(tags or [])]).lower()
    for category, keywords in CATEGORY_KEYWORDS.items():
        for kw in keywords:
            if kw in haystack:
                return category
    return "other"


def fetch_page(start):
    """Fetch one page of datasets, most recently modified first."""
    url = (f"{BASE_URL}?rows={ROWS_PER_PAGE}&start={start}&fq=state:active"
           f"&sort=metadata_modified+desc")
    req = Request(url, headers={"User-Agent": "horizon-uk-public-data-tracker/1.0"})
    with urlopen(req, timeout=30) as resp:
        if resp.status != 200:
            raise RuntimeError(f"CKAN API returned HTTP {resp.status}")
        return json.loads(resp.read().decode("utf-8"))


def fetch_all_datasets():
    """Fetch the most recently modified active datasets, capped at MAX_DATASETS."""
    datasets = []
    start = 0
    while len(datasets) < MAX_DATASETS:
        data = fetch_page(start)
        result = data.get("result", {})
        results = result.get("results", [])
        if not results:
            break
        for item in results:
            if len(datasets) >= MAX_DATASETS:
                break
            tags = [t.get("name") for t in (item.get("tags") or []) if t.get("name")]
            datasets.append({
                "id": item.get("id", ""),
                "name": sanitize(item.get("name", "")),
                "title": sanitize(item.get("title", "")),
                "category": categorize(item.get("title", ""), item.get("notes", ""), tags),
                "description": sanitize(item.get("notes", "")),
                "organization": sanitize((item.get("organization") or {}).get("title", "")),
                "license_id": sanitize(item.get("license_id", "")),
                "license_title": sanitize(item.get("license_title", "")),
                "num_resources": int(item.get("num_resources") or 0),
                "url": sanitize(item.get("url", "")),
                "state": sanitize(item.get("state", "")),
                "metadata_modified": item.get("metadata_modified", ""),
            })
        start += ROWS_PER_PAGE
        if len(results) < ROWS_PER_PAGE:
            break
    return datasets


def deduplicate(datasets):
    """Deduplicate by dataset id, keeping the most recently modified record."""
    by_id = {}
    for ds in datasets:
        existing = by_id.get(ds["id"])
        if existing is None or ds["metadata_modified"] > existing["metadata_modified"]:
            by_id[ds["id"]] = ds
    return list(by_id.values())


def load_previous():
    """Load the previously published file to compute change_status."""
    try:
        with open(OUT_PATH, "r", encoding="utf-8") as f:
            return {d["id"]: d for d in json.load(f).get("datasets", [])}
    except (FileNotFoundError, json.JSONDecodeError):
        return {}


def main():
    now = datetime.now(timezone.utc).isoformat()
    raw = fetch_all_datasets()
    deduped = deduplicate(raw)
    previous = load_previous()

    for ds in deduped:
        prev = previous.get(ds["id"])
        ds["last_checked"] = now
        ds["change_status"] = "new" if prev is None else (
            "changed" if prev.get("metadata_modified") != ds["metadata_modified"]
            else "unchanged")
        ds.pop("metadata_modified", None)  # internal field, not published

    payload = {
        "tracker": TRACKER,
        "version": VERSION,
        "updated": now,
        "source": "https://data.gov.uk",
        "license": "Open Government Licence v3.0",
        "count": len(deduped),
        "datasets": sorted(deduped, key=lambda d: (d["category"], d["title"].lower())),
    }

    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)
        f.write("\n")

    print(f"Fetched {len(raw)} -> deduplicated {len(deduped)} datasets")
    print(f"Published {OUT_PATH} (version {VERSION})")


if __name__ == "__main__":
    try:
        main()
    except (URLError, HTTPError, RuntimeError) as exc:
        print(f"pipeline failed: {exc}", file=sys.stderr)
        sys.exit(1)
