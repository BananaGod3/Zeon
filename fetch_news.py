import glob
import json
import os
import re
import sys
from datetime import datetime
import feedparser
import requests

try:
    import yfinance as yf
except ImportError:
    yf = None

SECTIONS_DIR = "sections"
TICKERS = ["^NSEI", "^BSESN", "AAPL", "NVDA", "MSFT", "GOOGL"]
MAX_ITEMS_PER_FEED = 6
REQUEST_TIMEOUT = 12
HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) ZeonNewsFetcher/1.0"}


def load_sections():
    section_files = sorted(glob.glob(os.path.join(SECTIONS_DIR, "*.json")))
    if not section_files:
        print(f"No .json files found in '{SECTIONS_DIR}/'.")
        return []

    loaded = []
    for path in section_files:
        try:
            with open(path, "r", encoding="utf-8") as f:
                cfg = json.load(f)
            key = cfg.get("key") or os.path.splitext(os.path.basename(path))[0].lower()
            loaded.append(
                {
                    "key": key.strip().lower(),
                    "label": cfg.get("label", key.upper()),
                    "desc": cfg.get("desc", "Latest headlines"),
                    "order": int(cfg.get("order", 99)),
                    "type": cfg.get("type", "headlines"),
                    "feeds": cfg.get("feeds", []),
                }
            )
        except Exception as exc:
            print(f"  Skipping invalid section file {path}: {exc}")

    loaded.sort(key=lambda s: (s["order"], s["key"]))
    return loaded


def extract_image_url(entry):
    for attr in ("media_content", "media_thumbnail"):
        items = getattr(entry, attr, None)
        if isinstance(items, list):
            for item in items:
                url = (item.get("url") or "").strip()
                if url and not url.lower().endswith((".svg", ".ico")):
                    return url

    enclosures = getattr(entry, "enclosures", None)
    if isinstance(enclosures, list):
        for enc in enclosures:
            url = (enc.get("href") or enc.get("url") or "").strip()
            mime = (enc.get("type") or "").lower()
            if url and ("image" in mime or re.search(r"\.(jpg|jpeg|png|webp)(\?|$)", url, re.I)):
                return url

    html_blobs = []
    if getattr(entry, "summary", None):
        html_blobs.append(entry.summary)
    content_list = getattr(entry, "content", None)
    if isinstance(content_list, list):
        for c in content_list:
            if c.get("value"):
                html_blobs.append(c["value"])

    for blob in html_blobs:
        match = re.search(r'<img[^>]+src=["\']([^"\']+)["\']', blob, re.I)
        if match:
            url = match.group(1).strip()
            if url.startswith("http") and not any(
                bad in url.lower() for bad in ("pixel", "tracker", "1x1", "emoji", "gravatar", "feedburner")
            ):
                return url

    return ""


def fetch_stock_tickers():
    print("[1/2] Fetching stock tickers...")
    if yf is None:
        print("  yfinance not installed; skipping tickers.")
        return []

    results = []
    for symbol in TICKERS:
        try:
            hist = yf.Ticker(symbol).history(period="2d", timeout=REQUEST_TIMEOUT)
            if len(hist) >= 2:
                prev_close = float(hist["Close"].iloc[-2])
                last_close = float(hist["Close"].iloc[-1])
                pct = ((last_close - prev_close) / prev_close) * 100 if prev_close else 0.0
                results.append(
                    {
                        "symbol": symbol,
                        "name": symbol,
                        "price": f"{last_close:,.2f}",
                        "change_pct": f"{pct:+.2f}",
                    }
                )
                print(f"  {symbol}: {last_close:,.2f} ({pct:+.2f}%)")
            elif len(hist) == 1:
                last_close = float(hist["Close"].iloc[-1])
                results.append(
                    {
                        "symbol": symbol,
                        "name": symbol,
                        "price": f"{last_close:,.2f}",
                        "change_pct": "0.00",
                    }
                )
                print(f"  {symbol}: {last_close:,.2f} (1-day data only)")
            else:
                print(f"  {symbol}: no price rows returned")
        except Exception as exc:
            print(f"  {symbol}: skipped ({exc})")

    return results


def fetch_feed_entries(rss_url):
    try:
        resp = requests.get(rss_url, headers=HEADERS, timeout=REQUEST_TIMEOUT)
        resp.raise_for_status()
        parsed = feedparser.parse(resp.text)
        return parsed.entries[:MAX_ITEMS_PER_FEED], None
    except Exception as exc:
        return [], str(exc)


def fetch_all_categories():
    print(f"Starting ZEON fetch using Python {sys.version.split()[0]}...")
    sections = load_sections()
    stocks = fetch_stock_tickers()

    print("[2/2] Fetching RSS news feeds...")
    categories_data = {}
    sections_meta = []
    total_articles = 0
    total_images = 0

    for sec in sections:
        key = sec["key"]
        collected = []
        seen_titles = set()

        for feed_item in sec["feeds"]:
            source_name = feed_item.get("name", "News")
            rss_url = feed_item.get("url", "")
            if not rss_url:
                continue

            entries, err = fetch_feed_entries(rss_url)
            if err:
                print(f"  [{key}] {source_name}: failed ({err})")
                continue

            added = 0
            for entry in entries:
                title = getattr(entry, "title", "").strip()
                link = getattr(entry, "link", "").strip()
                published = getattr(entry, "published", "Recent").strip()
                image = extract_image_url(entry)

                if not title or not link or title in seen_titles:
                    continue

                seen_titles.add(title)
                if image:
                    total_images += 1

                collected.append(
                    {
                        "title": title,
                        "link": link,
                        "source": source_name,
                        "published": published,
                        "image": image,
                    }
                )
                added += 1

            print(f"  [{key}] {source_name}: +{added} items")

        categories_data[key] = collected
        total_articles += len(collected)
        sections_meta.append(
            {
                "key": key,
                "label": sec["label"],
                "desc": sec["desc"],
                "type": sec["type"],
            }
        )

    output = {
        "updated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "sections": sections_meta,
        "categories": categories_data,
        "stocks_tickers": stocks,
    }

    js_payload = (
        "window.ZEON_NEWS = "
        + json.dumps(output, indent=2, ensure_ascii=False)
        + ";\n"
    )
    with open("news_data.js", "w", encoding="utf-8") as file:
        file.write(js_payload)

    print(
        f"Done. Wrote {len(sections_meta)} sections, {total_articles} articles ({total_images} with images), and {len(stocks)} tickers to news_data.js"
    )


if __name__ == "__main__":
    fetch_all_categories()