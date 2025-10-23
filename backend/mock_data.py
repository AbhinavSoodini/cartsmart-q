# backend/mock_data.py
from typing import List, Dict
import time

MOCK_PRODUCTS = [
    {
        "product_id": "p1",
        "title": "Ground Coffee 200g",
        "brand": "DailyBrew",
        "image": None,
        "variants": [
            {"platform": "zepto", "price": 175, "shipping": 20, "eta_minutes": 10, "url": "https://zepto.example/p1"},
            {"platform": "blinkit", "price": 170, "shipping": 30, "eta_minutes": 8, "url": "https://blinkit.example/p1"},
            {"platform": "instamart", "price": 180, "shipping": 10, "eta_minutes": 12, "url": "https://instamart.example/p1"},
        ],
        "last_checked": int(time.time())
    },
    {
        "product_id": "p2",
        "title": "Whole Wheat Bread",
        "brand": "BakeHouse",
        "image": None,
        "variants": [
            {"platform":"zepto","price":45,"shipping":15,"eta_minutes":10,"url":"https://zepto.example/p2"},
            {"platform":"blinkit","price":40,"shipping":20,"eta_minutes":9,"url":"https://blinkit.example/p2"},
            {"platform":"instamart","price":42,"shipping":10,"eta_minutes":13,"url":"https://instamart.example/p2"}
        ],
        "last_checked": int(time.time())
    },
    {
        "product_id": "p3",
        "title": "Organic Milk 1L",
        "brand": "PureFarm",
        "image": None,
        "variants": [
            {"platform":"zepto","price":68,"shipping":20,"eta_minutes":9,"url":"https://zepto.example/p3"},
            {"platform":"blinkit","price":65,"shipping":30,"eta_minutes":8,"url":"https://blinkit.example/p3"},
            {"platform":"instamart","price":70,"shipping":10,"eta_minutes":11,"url":"https://instamart.example/p3"}
        ],
        "last_checked": int(time.time())
    }
]

def search_products(q: str) -> List[Dict]:
    ql = (q or "").strip().lower()
    if not ql:
        # return a small set of popular items if query empty
        return MOCK_PRODUCTS
    results = []
    for p in MOCK_PRODUCTS:
        if ql in p["title"].lower() or ql in p["brand"].lower():
            results.append(p)
    return results
