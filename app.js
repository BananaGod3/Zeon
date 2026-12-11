const brandLink = document.querySelector('.brand');
const navScroll = document.getElementById('nav-scroll');
const dynamicPagesContainer = document.getElementById('dynamic-pages');

const FALLBACK_SECTIONS = [
  { key: 'sports', label: 'SPORTS', desc: 'Scores, transfers & leagues', type: 'headlines' },
  { key: 'technology', label: 'TECHNOLOGY', desc: 'AI, hardware & software', type: 'headlines' },
  { key: 'geopolitics', label: 'GEOPOLITICS', desc: 'Diplomacy, trade & global affairs', type: 'headlines' },
  { key: 'stocks', label: 'STOCKS', desc: 'Tickers & market headlines', type: 'stocks' }
];

function getSections() {
  const data = window.ZEON_NEWS;
  if (data && Array.isArray(data.sections) && data.sections.length > 0) {
    return data.sections;
  }
  return FALLBACK_SECTIONS;
}

function escapeAttr(val) {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildDynamicLayout() {
  const sections = getSections();

  navScroll.querySelectorAll('.nav-link[data-dynamic="true"]').forEach((el) => el.remove());
  dynamicPagesContainer.innerHTML = '';

  sections.forEach((sec) => {
    const link = document.createElement('a');
    link.href = `#${sec.key}`;
    link.className = 'nav-link';
    link.dataset.page = sec.key;
    link.dataset.dynamic = 'true';
    link.textContent = sec.label.toUpperCase();
    navScroll.appendChild(link);

    const sectionEl = document.createElement('section');
    sectionEl.id = `page-${sec.key}`;
    sectionEl.className = 'page-view';
    sectionEl.setAttribute('aria-label', `${sec.label} Headlines`);
    sectionEl.hidden = true;

    if (sec.type === 'stocks') {
      sectionEl.innerHTML = `
        <div class="section-container">
          <div class="section-top">
            <h1>${sec.label.toUpperCase()}</h1>
            <span class="meta-tag" id="${sec.key}-updated">Run fetch_news.py to load tickers &amp; headlines</span>
          </div>

          <div class="stocks-grid" id="stocks-tickers"></div>

          <div class="block-heading stocks-news-heading">
            <h2>MARKET HEADLINES</h2>
            <span class="meta-tag">Direct links to original sources</span>
          </div>
          <div id="${sec.key}-list" class="headline-stack"></div>
        </div>
      `;
    } else {
      sectionEl.innerHTML = `
        <div class="section-container">
          <div class="section-top">
            <h1>${sec.label.toUpperCase()}</h1>
            <span class="meta-tag" id="${sec.key}-updated">Run fetch_news.py to load headlines</span>
          </div>
          <div id="${sec.key}-list" class="headline-stack"></div>
        </div>
      `;
    }

    dynamicPagesContainer.appendChild(sectionEl);
  });

  document.querySelectorAll('.nav-link').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const pageKey = link.dataset.page;
      window.location.hash = pageKey;
      switchPage(pageKey);
    });
  });
}

function switchPage(pageKey) {
  const sections = getSections();
  const validKeys = ['home', ...sections.map((s) => s.key)];
  const target = validKeys.includes(pageKey) ? pageKey : 'home';

  validKeys.forEach((key) => {
    const section = document.getElementById(`page-${key}`);
    if (!section) return;
    const isActive = key === target;
    section.hidden = !isActive;
    section.classList.toggle('active', isActive);
  });

  document.querySelectorAll('.nav-link').forEach((link) => {
    link.classList.toggle('active', link.dataset.page === target);
  });
}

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
  if (!data || !data.categories || !data.categories[categoryKey] || data.categories[categoryKey].length === 0) {
    container.innerHTML = `
      <div class="headline-card">
        <div class="headline-title">No headlines loaded yet.</div>
        <div class="headline-meta">
          <span>Run <strong>py fetch_news.py</strong> in VS Code terminal to generate news_data.js</span>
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
    .map((item) => {
      const thumbHtml = item.image
        ? `<img class="headline-thumb" src="${escapeAttr(item.image)}" alt="${escapeAttr(item.title)}" loading="lazy" onerror="this.remove()" />`
        : '';
      return `
        <a class="headline-card${item.image ? ' has-thumb' : ''}" href="${escapeAttr(item.link)}" target="_blank" rel="noopener noreferrer">
          ${thumbHtml}
          <div class="headline-body">
            <div class="headline-title">${item.title}</div>
            <div class="headline-meta">
              <span>Source: ${item.source}</span>
              <span class="date">&bull; ${item.published}</span>
            </div>
          </div>
        </a>
      `;
    })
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
        <div class="ticker-name">Run py fetch_news.py</div>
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
  const sections = getSections();
  const featuredEl = document.getElementById('home-featured');
  const briefingEl = document.getElementById('home-briefing');
  const jumpEl = document.getElementById('home-jump-cards');
  const latestFiveEl = document.getElementById('home-latest-five');

  if (jumpEl) {
    jumpEl.innerHTML = sections
      .map((d) => {
        const count = data && data.categories && data.categories[d.key] ? data.categories[d.key].length : 0;
        return `
          <a href="#${d.key}" class="jump-card" data-jump="${d.key}">
            <div class="jump-title">${d.label.toUpperCase()}</div>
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
  let leadCandidate = null;
  for (const sec of sections) {
    const list = cats[sec.key] || [];
    const withImg = list.find((x) => x.image);
    if (withImg) {
      leadCandidate = withImg;
      break;
    }
    if (!leadCandidate && list[0]) {
      leadCandidate = list[0];
    }
  }

  if (featuredEl && leadCandidate) {
    const bannerHtml = leadCandidate.image
      ? `<img class="featured-img" src="${escapeAttr(leadCandidate.image)}" alt="${escapeAttr(leadCandidate.title)}" loading="lazy" onerror="this.remove()" />`
      : '';
    featuredEl.href = escapeAttr(leadCandidate.link);
    featuredEl.target = '_blank';
    featuredEl.rel = 'noopener noreferrer';
    featuredEl.classList.toggle('has-banner', Boolean(leadCandidate.image));
    featuredEl.innerHTML = `
      ${bannerHtml}
      <div class="featured-content">
        <span class="pill-label">Featured Lead &bull; ${leadCandidate.source}</span>
        <div class="featured-title">${leadCandidate.title}</div>
        <div class="headline-meta">
          <span class="date">${leadCandidate.published}</span>
        </div>
      </div>
    `;
  }

  // Top Briefing: lead headline from first 3 sections
  if (briefingEl) {
    const topSections = sections.slice(0, 3);
    briefingEl.innerHTML = topSections
      .map((sec) => {
        const topItem = cats[sec.key] && cats[sec.key][0];
        if (!topItem) return '';
        const imgHtml = topItem.image
          ? `<img class="briefing-img" src="${escapeAttr(topItem.image)}" alt="${escapeAttr(topItem.title)}" loading="lazy" onerror="this.remove()" />`
          : '';
        return `
          <a class="briefing-card" href="${escapeAttr(topItem.link)}" target="_blank" rel="noopener noreferrer">
            <div>
              ${imgHtml}
              <span class="pill-label">${sec.label.toUpperCase()}</span>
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

  // Latest Stream: 5 recent items across all active sections
  if (latestFiveEl) {
    const combined = [];
    sections.forEach((sec) => {
      (cats[sec.key] || []).slice(0, 2).forEach((item) => {
        combined.push({ ...item, desk: sec.label.toUpperCase() });
      });
    });
    const topFive = combined.slice(0, 5);
    latestFiveEl.innerHTML = topFive
      .map((item) => {
        const miniThumb = item.image
          ? `<img class="mini-thumb" src="${escapeAttr(item.image)}" alt="${escapeAttr(item.title)}" loading="lazy" onerror="this.remove()" />`
          : '';
        return `
          <a class="headline-card${item.image ? ' has-mini-thumb' : ''}" href="${escapeAttr(item.link)}" target="_blank" rel="noopener noreferrer">
            ${miniThumb}
            <div class="headline-body">
              <div class="headline-title">${item.title}</div>
              <div class="headline-meta">
                <span>${item.desk}</span>
                <span>&bull; ${item.source}</span>
              </div>
            </div>
          </a>
        `;
      })
      .join('');
  }
}

// Daily Poll using localStorage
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
  buildDynamicLayout();

  const initialHash = window.location.hash.replace('#', '').toLowerCase();
  switchPage(initialHash || 'home');

  getSections().forEach((sec) => {
    renderCategoryHeadlines(sec.key);
  });

  renderStocksTickers();
  renderHomeDashboard();
  initPoll();
});
