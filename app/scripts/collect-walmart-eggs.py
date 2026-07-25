#!/usr/bin/env python3
"""Collect live Walmart egg product prices into EggDex seed JSON plus audit JSONL.

This is an ad-hoc data collection helper for the 2026-07-24 Walmart batch.
It uses Walmart public HTML/Next.js data and product pages with storeId query
parameters. It does not use credentials and does not read local env files.
"""
from __future__ import annotations

import html
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
OUT_JSON = ROOT / "data" / "eggregators" / f"{date.today().isoformat()}-walmart.json"
OUT_AUDIT = ROOT / "data" / "eggregators" / f"{date.today().isoformat()}-walmart.audit.jsonl"
OBSERVED_AT = date.today().isoformat()
USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"

# Representative city pages for finding one Walmart store per state.
STATE_CITY = {
    "AL": "birmingham", "AK": "anchorage", "AZ": "phoenix", "AR": "little-rock", "CA": "los-angeles",
    "CO": "denver", "CT": "hartford", "DE": "wilmington", "FL": "jacksonville", "GA": "atlanta",
    "HI": "honolulu", "ID": "boise", "IL": "chicago", "IN": "indianapolis", "IA": "des-moines",
    "KS": "wichita", "KY": "louisville", "LA": "new-orleans", "ME": "portland", "MD": "baltimore",
    "MA": "boston", "MI": "detroit", "MN": "minneapolis", "MS": "jackson", "MO": "kansas-city",
    "MT": "billings", "NE": "omaha", "NV": "las-vegas", "NH": "manchester", "NJ": "newark",
    "NM": "albuquerque", "NY": "albany", "NC": "charlotte", "ND": "fargo", "OH": "columbus",
    "OK": "oklahoma-city", "OR": "portland", "PA": "philadelphia", "RI": "providence", "SC": "columbia",
    "SD": "sioux-falls", "TN": "nashville", "TX": "houston", "UT": "salt-lake-city", "VT": "burlington",
    "VA": "richmond", "WA": "seattle", "WV": "charleston", "WI": "milwaukee", "WY": "cheyenne",
}

# Product IDs discovered from Walmart egg search. Some will be filtered out by
# name/availability; keeping extra IDs improves odds of 10 valid rows/state.
SEED_PRODUCT_IDS = [
    "145051970",  # Great Value Large White Eggs, 12 Count
    "172844767",  # Great Value Large White Eggs, 18 Count
    "193637719",  # Great Value Large White Eggs, 60 Count
    "48319449",   # Marketside Cage-Free Large Brown Eggs, 18 Count
    "142616435",  # Great Value Large White Eggs, 36 Count
    "172144435",  # Great Value Large White Eggs, 6 Count
    "49463949",   # Marketside Large Cage-Free Brown Eggs, 12 Count
    "135825185",  # Great Value Extra Large White Eggs, 18 Count
    "51259534",   # Marketside Organic Cage-Free Brown Large Eggs, 18 Count
    "48319448",   # Marketside Organic Cage-Free Large Brown Eggs, 12 Count
    "165233284",  # Great Value Extra Large White Eggs, 12 Count
    "51259531",   # Eggland's Best Large White Eggs, 18 Count
    "10324125",   # Eggland's Best Large White Eggs, 12 Count
    "192596868",  # Nellie's Free-Range Large Brown Eggs, 12 Count
    "152377933",  # Pete & Gerry's Organic Eggs Large 12 Ct
]


def fetch(url: str, *, tries: int = 2) -> str:
    last: Exception | None = None
    for attempt in range(tries):
        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": USER_AGENT,
                    "Accept-Language": "en-US,en;q=0.9",
                    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                },
            )
            with urllib.request.urlopen(req, timeout=25) as response:
                return response.read().decode("utf-8", "ignore")
        except Exception as exc:  # noqa: BLE001 - ad-hoc collector logs failures
            last = exc
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"failed to fetch {url}: {last}")


def next_data(page: str) -> dict[str, Any]:
    match = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', page, re.S)
    if not match:
        raise ValueError("missing __NEXT_DATA__")
    return json.loads(html.unescape(match.group(1)))


def walk(value: Any):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from walk(child)
    elif isinstance(value, list):
        for child in value:
            yield from walk(child)


def store_for_state(state: str, city: str) -> dict[str, str] | None:
    url = f"https://www.walmart.com/store-directory/{state.lower()}/{city}"
    page = fetch(url)
    data = next_data(page)
    nodes = []
    for obj in walk(data):
        if isinstance(obj.get("nodes"), list):
            maybe = [n for n in obj["nodes"] if isinstance(n, dict) and n.get("type") == "STORE" and n.get("address")]
            if maybe:
                nodes = maybe
                break
    if not nodes:
        return None
    node = next((n for n in nodes if (n.get("address") or {}).get("state") == state), nodes[0])
    address = node["address"]
    return {
        "storeId": str(node["id"]),
        "chainName": "Walmart",
        "address": address.get("addressLineOne") or "",
        "city": address.get("city") or city.replace("-", " ").title(),
        "stateCode": address.get("state") or state,
        "zip": str(address.get("postalCode") or "")[:5],
        "storePageUrl": f"https://www.walmart.com/store/{node['id']}",
        "storeDirectoryUrl": url,
    }


def product_from_page(product_id: str, store_id: str) -> tuple[dict[str, Any] | None, str, str | None]:
    url = f"https://www.walmart.com/ip/{product_id}?storeId={store_id}"
    page = fetch(url)
    if "Robot or human" in page:
        return None, url, "blocked"
    data = next_data(page)
    product = None
    for obj in walk(data):
        if str(obj.get("usItemId") or obj.get("primaryUsItemId") or obj.get("id")) == product_id and obj.get("priceInfo"):
            product = obj
            break
    if not product:
        return None, url, "missing-product"
    return product, url, None


def parse_count(name: str) -> int | None:
    lower = name.lower()
    patterns = [
        r"(\d+)\s*(?:count|ct|ea|eggs?)\b",
        r"(\d+)\s*dozen",
    ]
    for pat in patterns:
        match = re.search(pat, lower)
        if match:
            num = int(match.group(1))
            return num * 12 if "dozen" in pat else num
    return None


def parse_size(name: str) -> str:
    lower = name.lower()
    if "extra large" in lower or "xl" in lower:
        return "XL"
    if "medium" in lower:
        return "M"
    if "small" in lower:
        return "S"
    return "L"


def parse_color(name: str) -> str:
    return "brown" if "brown" in name.lower() else "white"


def brand_from_name(name: str) -> str:
    known = ["Great Value", "Marketside", "Eggland's Best", "Nellie's", "Pete & Gerry's"]
    for brand in known:
        if name.lower().startswith(brand.lower().replace("'", "")) or name.lower().startswith(brand.lower()):
            return brand
    return name.split(",", 1)[0].split(" Large ", 1)[0].strip()


def valid_food_egg(name: str, count: int | None) -> bool:
    lower = name.lower()
    bad = ["holder", "carton", "storage", "easter", "toy", "oil", "gluten", "liquid egg whites", "hard-boiled", "hard boiled"]
    return "egg" in lower and count is not None and 1 <= count <= 120 and not any(b in lower for b in bad)


def row_for_product(product: dict[str, Any], store: dict[str, str]) -> dict[str, Any] | None:
    name = product.get("name") or ""
    price = (((product.get("priceInfo") or {}).get("currentPrice") or {}).get("price"))
    count = parse_count(name)
    if not isinstance(price, (int, float)) or not valid_food_egg(name, count):
        return None
    assert count is not None
    lower = name.lower()
    row: dict[str, Any] = {
        "chainName": "Walmart",
        "address": store["address"],
        "city": store["city"],
        "stateCode": store["stateCode"],
        "zip": store["zip"],
        "brand": brand_from_name(name),
        "price": round(float(price), 2),
        "count": int(count),
        "size": parse_size(name),
        "color": parse_color(name),
        "purchased": False,
        "observedAt": OBSERVED_AT,
    }
    if "organic" in lower:
        row["isOrganic"] = True
    if "cage-free" in lower or "cage free" in lower:
        row["isCageFree"] = True
    if "free-range" in lower or "free range" in lower:
        row["isFreeRange"] = True
    return row


def main() -> int:
    stores: dict[str, dict[str, str]] = {}
    rows: list[dict[str, Any]] = json.loads(OUT_JSON.read_text()) if OUT_JSON.exists() else []
    audit: list[dict[str, Any]] = [json.loads(line) for line in OUT_AUDIT.read_text().splitlines()] if OUT_AUDIT.exists() else []
    failures: list[dict[str, str]] = []

    def checkpoint() -> None:
        OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
        OUT_JSON.write_text(json.dumps(rows, indent=2) + "\n")
        OUT_AUDIT.write_text("".join(json.dumps(item, sort_keys=True) + "\n" for item in audit))

    for state, city in STATE_CITY.items():
        existing = sum(1 for row in rows if row["stateCode"] == state)
        if existing >= 10:
            print(f"{state}: already has {existing} rows; skipping", flush=True)
            continue
        try:
            store = store_for_state(state, city)
        except Exception as exc:  # noqa: BLE001
            failures.append({"stateCode": state, "stage": "store", "error": str(exc)})
            continue
        if not store:
            failures.append({"stateCode": state, "stage": "store", "error": "no store found"})
            continue
        stores[state] = store
        got = existing
        for product_id in SEED_PRODUCT_IDS:
            if got >= 10:
                break
            try:
                product, source_url, error = product_from_page(product_id, store["storeId"])
            except Exception as exc:  # noqa: BLE001
                failures.append({"stateCode": state, "stage": "product", "productId": product_id, "error": str(exc)})
                continue
            if error or not product:
                failures.append({"stateCode": state, "stage": "product", "productId": product_id, "error": error or "unknown"})
                continue
            row = row_for_product(product, store)
            if not row:
                continue
            product_url = "https://www.walmart.com" + (product.get("canonicalUrl") or f"/ip/{product_id}")
            # Keep storeId on audit URL so spot checks use the same location context.
            if "?" in product_url:
                product_url += f"&storeId={store['storeId']}"
            else:
                product_url += f"?storeId={store['storeId']}"
            rows.append(row)
            audit.append({
                "stateCode": state,
                "storeId": store["storeId"],
                "source": "Walmart product page __NEXT_DATA__",
                "sourceUrl": source_url,
                "productUrl": product_url,
                "storePageUrl": store["storePageUrl"],
                "storeDirectoryUrl": store["storeDirectoryUrl"],
                "observedAt": OBSERVED_AT,
                "collectedAt": datetime.now(timezone.utc).isoformat(),
                "productId": product_id,
                "productName": product.get("name"),
                "availabilityStatus": product.get("availabilityStatus"),
                "priceString": (((product.get("priceInfo") or {}).get("currentPrice") or {}).get("priceString")),
                "row": row,
            })
            got += 1
            time.sleep(0.1)
        checkpoint()
        print(f"{state}: store={store['storeId']} rows={got}", flush=True)
        time.sleep(0.3)

    checkpoint()
    counts = Counter(row["stateCode"] for row in rows)
    print(f"wrote {OUT_JSON} rows={len(rows)}")
    print(f"wrote {OUT_AUDIT} entries={len(audit)}")
    print("states under 10:", sorted((state, counts[state]) for state in STATE_CITY if counts[state] < 10))
    print("failures:", len(failures))
    if failures:
        print(json.dumps(failures[:20], indent=2))
    return 0 if len(rows) >= 500 and all(counts[s] >= 10 for s in STATE_CITY) else 2


if __name__ == "__main__":
    raise SystemExit(main())
