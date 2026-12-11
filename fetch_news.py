import json
import sys
from datetime import datetime
import feedparser
import requests

try:
    import yfinance as yf
except ImportError:
    yf = None

# Official public RSS feeds (Headlines + Original Publisher Links only)
FEEDS = {
    "sports": [
        ("BBC Sport", "https://feeds.bbci.co.uk/sport/rss.xml"),
        ("ESPN", "https://www.espn.com/espn/rss/news"),
    ],
    "technology": [
        ("BBC Technology", "https://feeds.bbci.co.uk/news/technology/rss.xml"),
        ("The Verge", "https://www.theverge.com/rss/index.xml"),
    ],
    "geopolitics": [
        ("BBC World", "https://feeds.bbci.co.uk/news/world/rss.xml"),
        ("Al Jazeera", "https://www.aljazeera.com/xml/rss/all.xml"),
    ],
    "stocks": [
        ("CNBC Markets", "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20409666"),
        ("Nasdaq Stocks", "https://www.nasdaq.com/feed/rssoutbound?category=Stocks"),
    ],
}

TICKERS = ["^NSEI", "^BSESN", "AAPL", "NVDA", "MSFT", "GOOGL"]
MAX_ITEMS_PER_FEED = 6
REQUEST_TIMEOUT = 10
HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) ZeonNewsFetcher/1.0"}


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


def fetch_feed_entries(source_name, rss_url):
    try:
        resp = requests.get(rss_url, headers=HEADERS, timeout=REQUEST_TIMEOUT)
        resp.raise_for_status()
        parsed = feedparser.parse(resp.text)
        return parsed.entries[:MAX_ITEMS_PER_FEED], None
    except Exception as exc:
        return [], str(exc)


def fetch_all_categories():
    print(f"Starting ZEON fetch using Python {sys.version.split()[0]}...")
    stocks = fetch_stock_tickers()

    print("[2/2] Fetching RSS news feeds...")
    categories_data = {}
    total_articles = 0

    for category, sources in FEEDS.items():
        collected = []
        seen_titles = set()

        for source_name, rss_url in sources:
            entries, err = fetch_feed_entries(source_name, rss_url)
            if err:
                print(f"  [{category}] {source_name}: failed ({err})")
                continue

            added = 0
            for entry in entries:
                title = getattr(entry, "title", "").strip()
                link = getattr(entry, "link", "").strip()
                published = getattr(entry, "published", "Recent").strip()

                if not title or not link or title in seen_titles:
                    continue

                seen_titles.add(title)
                collected.append(
                    {
                        "title": title,
                        "link": link,
                        "source": source_name,
                        "published": published,
                    }
                )
                added += 1

            print(f"  [{category}] {source_name}: +{added} items")

        categories_data[category] = collected
        total_articles += len(collected)

    output = {
        "updated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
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

    print(f"Done. Wrote {total_articles} articles and {len(stocks)} tickers to news_data.js")


if __name__ == "__main__":
    fetch_all_categories()