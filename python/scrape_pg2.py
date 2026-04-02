from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service

import requests
import time
import json
import os
import sys

# =========================
# CONFIG
# =========================
SEARCH_URL = "https://mp15zvast93ykjhop-1.a1.typesense.net/multi_search"

HEADERS = {
    "accept": "application/json",
    "content-type": "application/json",
    "origin": "https://flash.co",
    "referer": "https://flash.co/",
    "user-agent": "Mozilla/5.0",
    "x-typesense-api-key": "MXuCf4o38UnXpDF3Vp2FVGnUZU4ITQWS"
}

# =========================
# STEP 1: SEARCH PRODUCT
# =========================
def get_product(query):
    payload = {
        "searches": [
            {
                "collection": "products_latest",
                "q": query,
                "query_by": "title,display_title",
                "limit": 1,
                "page": 1
            }
        ]
    }

    res = requests.post(SEARCH_URL, headers=HEADERS, json=payload)
    data = res.json()

    return data["results"][0]["hits"][0]["document"]


# =========================
# SELENIUM SETUP
# =========================
def create_driver():
    chrome_options = Options()

    chrome_options.add_argument("--start-maximized")
    chrome_options.add_argument("--disable-blink-features=AutomationControlled")
    chrome_options.add_argument("--headless=new")

    chrome_options.add_experimental_option("excludeSwitches", ["enable-automation"])
    chrome_options.add_experimental_option("useAutomationExtension", False)

    chrome_options.add_argument(
        "user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"
    )

    service = Service()
    driver = webdriver.Chrome(service=service, options=chrome_options)

    driver.execute_script(
        "Object.defineProperty(navigator, 'webdriver', {get: () => undefined})"
    )

    return driver


# =========================
# SCRAPE PRODUCT PAGE
# =========================
def scrape_product_page(driver, product_id):

    url = f"https://flash.co/item/{product_id}"
    driver.get(url)
    time.sleep(4)

    title = "Product"
    description = ""
    image = ""

    try:
        # better title
        h1 = driver.find_element(By.TAG_NAME, "h1")
        title = h1.text
    except:
        pass

    try:
        # description
        desc = driver.find_elements(By.TAG_NAME, "p")
        description = " ".join([d.text for d in desc[:3]])
    except:
        pass

    try:
        # better image (skip logos)
        imgs = driver.find_elements(By.TAG_NAME, "img")
        for img in imgs:
            src = img.get_attribute("src")
            if src and "flash" not in src and "logo" not in src:
                image = src
                break
    except:
        pass

    return title, description, image, url


# =========================
# SCRAPE STORE PAGE
# =========================
def scrape_stores(driver, product_id):

    url = f"https://flash.co/price-compare/{product_id}"
    driver.get(url)
    time.sleep(4)

    stores = []

    try:
        cards = driver.find_elements(By.XPATH, "//a[contains(@href,'http')]")

        for card in cards:
            try:
                link = card.get_attribute("href")
                text = card.text

                if not link or "flash.co" in link:
                    continue

                lines = text.split("\n")

                store = lines[0] if len(lines) > 0 else "Store"
                price = ""

                for l in lines:
                    if "₹" in l:
                        price = l.replace("₹", "").strip()

                stores.append({
                    "store": store,
                    "price": price,
                    "link": link
                })

            except:
                continue

    except:
        pass

    return stores


# =========================
# MAIN
# =========================
if __name__ == "__main__":

    if len(sys.argv) < 2:
        print("No query provided")
        sys.exit(1)

    query = " ".join(sys.argv[1:])

    print("Searching product for:", query)

    try:
        # STEP 1
        product = get_product(query)
        product_id = product["product_id"]

        print("Product ID:", product_id)

        driver = create_driver()

        # STEP 2
        title, description, image, product_url = scrape_product_page(driver, product_id)

        # STEP 3
        stores = scrape_stores(driver, product_id)

        driver.quit()

        # =========================
        # FINAL OUTPUT
        # =========================
        final_output = {
            "product_id": product_id,
            "product_name": title,
            "product_url": product_url,
            "product_image": image,
            "description": description,
            "stores": stores
        }

        # SAVE FILE
        BASE_DIR = os.path.dirname(os.path.dirname(__file__))
        FILE_PATH = os.path.join(BASE_DIR, "page2.json")

        with open(FILE_PATH, "w", encoding="utf-8") as f:
            json.dump(final_output, f, indent=2)

        print("Saved page2.json")
        print(json.dumps(final_output, indent=2))

    except Exception as e:
        print("ERROR:", str(e))