const navLinks = document.querySelectorAll('.nav-link');
const brandLink = document.querySelector('.brand');
const pages = {
  home: document.getElementById('page-home'),
  sports: document.getElementById('page-sports'),
  technology: document.getElementById('page-technology'),
  geopolitics: document.getElementById('page-geopolitics'),
  stocks: document.getElementById('page-stocks')
};

function switchPage(pageKey) {
  const target = pages[pageKey] ? pageKey : 'home';

  Object.entries(pages).forEach(([key, section]) => {
    const isActive = key === target;
    section.hidden = !isActive;
    section.classList.toggle('active', isActive);
  });

  navLinks.forEach((link) => {
    link.classList.toggle('active', link.dataset.page === target);
  });
}

navLinks.forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    const pageKey = link.dataset.page;
    window.location.hash = pageKey;
    switchPage(pageKey);
  });
});

if (brandLink) {
  brandLink.addEventListener('click', (event) => {
    event.preventDefault();
    window.location.hash = 'home';
    switchPage('home');
  });
}

function renderCategoryHeadlines(categoryKey) {
  const container = document.getElementById(`${categoryKey}-list`);
  const updatedLabel = document.getElementById(`${categoryKey}-updated`);
  if (!container) return;

  const data = window.ZEON_NEWS;
  if (!data || !data.categories || !data.categories[categoryKey]) {
    container.innerHTML = `
      <div class="headline-card">
        <div class="headline-title">No headlines loaded yet.</div>
        <div class="headline-meta">
          <span>Run <strong>python fetch_news.py</strong> in VS Code terminal to generate news_data.js</span>
        </div>
      </div>
    `;
    return;
  }

  if (updatedLabel && data.updated_at) {
    updatedLabel.textContent = `Updated: ${data.updated_at} • Direct links to original sources`;
  }

  const items = data.categories[categoryKey];
  container.innerHTML = items
    .map(
      (item) => `
        <a class="headline-card" href="${item.link}" target="_blank" rel="noopener noreferrer">
          <div class="headline-title">${item.title}</div>
          <div class="headline-meta">
            <span>Source: ${item.source}</span>
            <span class="date">&bull; ${item.published}</span>
          </div>
        </a>
      `
    )
    .join('');
}

function renderStocksTickers() {
  const container = document.getElementById('stocks-tickers');
  if (!container) return;

  const tickers = window.ZEON_NEWS && window.ZEON_NEWS.stocks_tickers;
  if (!Array.isArray(tickers) || tickers.length === 0) {
    container.innerHTML = `
      <div class="ticker-card">
        <div class="ticker-symbol">TICKERS</div>
        <div class="ticker-name">Run python fetch_news.py</div>
        <div class="ticker-price">--</div>
      </div>
    `;
    return;
  }

  container.innerHTML = tickers
    .map((t) => {
      const isUp = Number(t.change_pct) >= 0;
      const sign = isUp ? '+' : '';
      return `
        <div class="ticker-card">
          <div class="ticker-symbol">${t.symbol}</div>
          <div class="ticker-name">${t.name}</div>
          <div class="ticker-price">${t.price}</div>
          <div class="ticker-change ${isUp ? 'up' : 'down'}">${sign}${t.change_pct}%</div>
        </div>
      `;
    })
    .join('');
}

function renderHomeDashboard() {
  const data = window.ZEON_NEWS;
  const featuredEl = document.getElementById('home-featured');
  const briefingEl = document.getElementById('home-briefing');
  const jumpEl = document.getElementById('home-jump-cards');
  const latestFiveEl = document.getElementById('home-latest-five');

  const desks = [
    { key: 'sports', label: 'SPORTS', desc: 'Scores, transfers & leagues' },
    { key: 'technology', label: 'TECHNOLOGY', desc: 'AI, hardware & software' },
    { key: 'geopolitics', label: 'GEOPOLITICS', desc: 'Diplomacy, trade & global affairs' },
    { key: 'stocks', label: 'STOCKS', desc: 'Tickers & market headlines' }
  ];

  if (jumpEl) {
    jumpEl.innerHTML = desks
      .map((d) => {
        const count = data && data.categories && data.categories[d.key] ? data.categories[d.key].length : 0;
        return `
          <a href="#${d.key}" class="jump-card" data-jump="${d.key}">
            <div class="jump-title">${d.label}</div>
            <div class="jump-sub">${count} headlines &bull; ${d.desc}</div>
          </a>
        `;
      })
      .join('');

    jumpEl.querySelectorAll('.jump-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        e.preventDefault();
        const key = card.dataset.jump;
        window.location.hash = key;
        switchPage(key);
      });
    });
  }

  if (!data || !data.categories) return;

  const cats = data.categories;
  const leadCandidate =
    (cats.stocks && cats.stocks[0]) ||
    (cats.technology && cats.technology[0]) ||
    (cats.geopolitics && cats.geopolitics[0]) ||
    (cats.sports && cats.sports[0]);

  if (featuredEl && leadCandidate) {
    featuredEl.href = leadCandidate.link;
    featuredEl.target = '_blank';
    featuredEl.rel = 'noopener noreferrer';
    featuredEl.innerHTML = `
      <span class="pill-label">Featured Lead &bull; ${leadCandidate.source}</span>
      <div class="featured-title">${leadCandidate.title}</div>
      <div class="headline-meta">
        <span class="date">${leadCandidate.published}</span>
      </div>
    `;
  }

  // Idea 1: Top headline from Sports, Technology, and Geopolitics
  if (briefingEl) {
    const topKeys = ['sports', 'technology', 'geopolitics'];
    briefingEl.innerHTML = topKeys
      .map((key) => {
        const topItem = cats[key] && cats[key][0];
        if (!topItem) return '';
        return `
          <a class="briefing-card" href="${topItem.link}" target="_blank" rel="noopener noreferrer">
            <div>
              <span class="pill-label">${key.toUpperCase()}</span>
              <div class="headline-title">${topItem.title}</div>
            </div>
            <div class="headline-meta">
              <span>${topItem.source}</span>
              <span class="date">&bull; ${topItem.published}</span>
            </div>
          </a>
        `;
      })
      .join('');
  }

  // Idea 4 Left: 5 most recent items across all categories
  if (latestFiveEl) {
    const combined = [];
    ['stocks', 'technology', 'geopolitics', 'sports'].forEach((key) => {
      (cats[key] || []).slice(0, 2).forEach((item) => {
        combined.push({ ...item, desk: key.toUpperCase() });
      });
    });
    const topFive = combined.slice(0, 5);
    latestFiveEl.innerHTML = topFive
      .map(
        (item) => `
          <a class="headline-card" href="${item.link}" target="_blank" rel="noopener noreferrer">
            <div class="headline-title">${item.title}</div>
            <div class="headline-meta">
              <span>${item.desk}</span>
              <span>&bull; ${item.source}</span>
            </div>
          </a>
        `
      )
      .join('');
  }
}

// Idea 4 Right: Daily Poll using localStorage
const POLL_STORAGE_KEY = 'zeon_daily_poll_v1';
const POLL_OPTIONS = [
  'Equities & Stocks',
  'AI & Semiconductors',
  'Global Geopolitics',
  'Major Sports'
];

function initPoll() {
  const optionsContainer = document.getElementById('poll-options');
  const resultsContainer = document.getElementById('poll-results');
  if (!optionsContainer || !resultsContainer) return;

  const saved = JSON.parse(localStorage.getItem(POLL_STORAGE_KEY) || '{}');
  const counts = saved.counts || {
    'Equities & Stocks': 14,
    'AI & Semiconductors': 19,
    'Global Geopolitics': 9,
    'Major Sports': 11
  };
  const choice = saved.choice || null;

  function drawPoll() {
    const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
    optionsContainer.querySelectorAll('.poll-btn').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.option === choice);
    });

    resultsContainer.innerHTML = POLL_OPTIONS.map((opt) => {
      const val = counts[opt] || 0;
      const pct = Math.round((val / total) * 100);
      return `
        <div class="poll-bar-row">
          <div class="poll-bar-labels">
            <span>${opt}</span>
            <span>${pct}% (${val})</span>
          </div>
          <div class="poll-bar-track">
            <div class="poll-bar-fill" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  optionsContainer.querySelectorAll('.poll-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const selected = btn.dataset.option;
      if (choice && counts[choice] > 0) {
        counts[choice] -= 1;
      }
      counts[selected] = (counts[selected] || 0) + 1;
      localStorage.setItem(POLL_STORAGE_KEY, JSON.stringify({ counts, choice: selected }));
      window.location.reload();
    });
  });

  drawPoll();
}

window.addEventListener('DOMContentLoaded', () => {
  const initialHash = window.location.hash.replace('#', '').toLowerCase();
  switchPage(initialHash || 'home');

  renderCategoryHeadlines('sports');
  renderCategoryHeadlines('technology');
  renderCategoryHeadlines('geopolitics');
  renderCategoryHeadlines('stocks');
  renderStocksTickers();
  renderHomeDashboard();
  initPoll();
});