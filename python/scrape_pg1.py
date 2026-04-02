import requests
import json
import os
import sys

# =========================
# CONFIG
# =========================
URL = "https://mp15zvast93ykjhop-1.a1.typesense.net/multi_search"

HEADERS = {
    "accept": "application/json, text/plain, */*",
    "content-type": "application/json",
    "origin": "https://flash.co",
    "referer": "https://flash.co/",
    "user-agent": "Mozilla/5.0",
    "x-typesense-api-key": "MXuCf4o38UnXpDF3Vp2FVGnUZU4ITQWS"
}

# =========================
# SCRAPER FUNCTION
# =========================
def scrape_one_page(query, page=1):
    payload = {
        "searches": [
            {
                "collection": "products_latest",
                "q": query,
                "query_by": "title,display_title,brand,brand_display_name,taxonomy_name,key_highlights,embedding",
                "query_by_weights": "127,120,100,100,80,60,0",
                "highlight_fields": "title,display_title,brand,brand_display_name",
                "exclude_fields": "embedding,embedding_text",
                "stopwords": "english_stopwords",
                "prefix": "true,true,true,true,true,true,false",
                "num_typos": "2",
                "filter_by": "status:=ACTIVE && country_code:=IN",
                "limit": 30,
                "page": page
            }
        ]
    }

    try:
        res = requests.post(URL, headers=HEADERS, json=payload)

        if res.status_code != 200:
            print("API Error:", res.status_code)
            print(res.text)
            return []

        data = res.json()
        hits = data["results"][0]["hits"]

        products = []

        for hit in hits:
            doc = hit["document"]

            # CLEAN DATA FOR FRONTEND
            products.append({
                "product_id": doc.get("product_id"),
                "title": doc.get("title") or doc.get("display_title"),
                "price": doc.get("price") or "",
                "thumbnail": doc.get("image") or doc.get("thumbnail") or ""
            })

        return products

    except Exception as e:
        print("Exception:", str(e))
        return []


# =========================
# MAIN ENTRY
# =========================
if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("No query provided")
        sys.exit(1)

    query = sys.argv[1]

    print(f"Searching for: {query}")

    products = scrape_one_page(query, page=1)

    # =========================
    # SAVE FILE FOR NODE
    # =========================
    BASE_DIR = os.path.dirname(os.path.dirname(__file__))
    FILE_PATH = os.path.join(BASE_DIR, "page1.json")

    try:
        with open(FILE_PATH, "w", encoding="utf-8") as f:
            json.dump(products, f, indent=2)

        print(f"Saved {len(products)} products to page1.json")

    except Exception as e:
        print("File save error:", str(e))

    # ALSO PRINT FOR DEBUG
    print(json.dumps(products, indent=2))