# main.py
from fastapi import FastAPI, Query, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Dict, List, Any, Optional
from collections import defaultdict

app = FastAPI()

# Allow all for dev; tighten for production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------
# MOCK DATA (replace with your real scrapers)
# -------------------------
MOCK_RESULTS: Dict[str, List[Dict[str, Any]]] = {
    "bigbasket": [
        {
            "platform_item_id": "bb_1",
            "title": "Nescafe Sunrise 50g",
            "price": 131.0,
            "currency": "INR",
            "available": True,
            "extra": None,
        },
        {
            "platform_item_id": "bb_2",
            "title": "Bru Instant Coffee 50g",
            "price": 147.0,
            "currency": "INR",
            "available": True,
            "extra": None,
        },
    ],
    "zepto": [
        {
            "platform_item_id": "zep_1",
            "title": "Nescafe Sunrise 50g",
            "price": 128.0,
            "currency": "INR",
            "available": True,
            "extra": None,
        }
    ],
    "blinkit": [
        {
            "platform_item_id": "blink_1",
            "title": "Nescafe Sunrise 50g",
            "price": 170.0,
            "currency": "INR",
            "available": True,
            "extra": None,
        },
        {
            "platform_item_id": "blink_2",
            "title": "Bru Instant Coffee 50g",
            "price": 147.0,
            "currency": "INR",
            "available": True,
            "extra": None,
        },
    ],
}

# -------------------------
# Utility helpers
# -------------------------
def run_search_scrapers(q: str) -> Dict[str, List[Dict[str, Any]]]:
    """
    Replace this with actual scraping/database lookup.
    For now we return MOCK_RESULTS for any q that contains 'coffee' (case-insensitive),
    otherwise return empty results.
    """
    if not q:
        return {}
    if "coffee" in q.lower():
        return MOCK_RESULTS
    return {}

# -------------------------
# /search endpoint
# -------------------------
@app.get("/search")
def search(q: str = Query(..., min_length=1)):
    """
    Returns raw platform-keyed results:
    {
      "query": "...",
      "results": {
        "bigbasket": [...],
        "zepto": [...],
        ...
      }
    }
    """
    raw = run_search_scrapers(q)
    return {"query": q, "results": raw}

# -------------------------
# Cart platform analysis
# -------------------------
class CartItemIn(BaseModel):
    title: str
    quantity: Optional[int] = 1

@app.post("/cart/platform-analysis")
def platform_analysis(cart_items: List[CartItemIn] = Body(...)):
    """
    Given a list of cart items (title + optional qty), analyze across platforms
    and return:
    {
      "platforms": {
         "bigbasket": { "found_count": n, "total_cost": 123.0, "products": [ ... ] },
         ...
      },
      "summary": { "best_platform": "...", "cheapest_platform": "..." }
    }
    """
    # Get latest search results for each product by calling run_search_scrapers for each title
    # For efficiency in real system, reuse cached search results or query a DB.
    required_titles = [ci.title for ci in cart_items]

    # Collect platform -> matched items
    platforms_map: Dict[str, Dict[str, Any]] = {}

    # We'll use existing global/mock platform results (in real system, do a fresh search per product)
    # For demo: use MOCK_RESULTS as the source-of-truth
    all_platforms = MOCK_RESULTS  # replace for real

    for platform_name, items in all_platforms.items():
        found = []
        for it in items:
            title = (it.get("title") or "").strip().lower()
            for ci in required_titles:
                if not ci:
                    continue
                # match by substring (simple). You can replace with fuzzy matching later.
                if ci.strip().lower() in title:
                    # copy necessary fields
                    found.append({
                        "title": it.get("title"),
                        "platform_item_id": it.get("platform_item_id"),
                        "price": it.get("price"),
                        "currency": it.get("currency"),
                        "available": it.get("available", True),
                    })
                    break
        total_cost = sum([f.get("price", 0) for f in found])
        platforms_map[platform_name] = {
            "found_count": len(found),
            "total_cost": total_cost,
            "products": found,
        }

    # Choose cheapest platform among those that have at least 1 item for the cart
    cheapest_platform = None
    cheapest_total = float("inf")
    for pname, pinfo in platforms_map.items():
        if pinfo["found_count"] == 0:
            continue
        if pinfo["total_cost"] < cheapest_total:
            cheapest_total = pinfo["total_cost"]
            cheapest_platform = pname

    # Choose best platform as the one with highest found_count (tie -> choose lowest total)
    best_platform = None
    best_score = -1
    for pname, pinfo in platforms_map.items():
        score = pinfo["found_count"]
        if score > best_score or (score == best_score and pinfo["total_cost"] < platforms_map.get(best_platform, {}).get("total_cost", float("inf"))):
            best_score = score
            best_platform = pname

    return {
        "platforms": platforms_map,
        "summary": {
            "best_platform": best_platform,
            "cheapest_platform": cheapest_platform,
        },
    }
