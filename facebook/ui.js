(() => {
  const init = async () => {
    const { db, classifier, media } = window.FBPS;
    const MARKED = 'data-fb-ad';
    const PREF_DEFS = [
      { key: 'borderOrganic',   storageKey: 'fb_ps_border_org',  dataAttr: 'fbBorderOrg',  defaultVal: true },
      { key: 'borderSuggested', storageKey: 'fb_ps_border_sugg', dataAttr: 'fbBorderSugg', defaultVal: true },
      { key: 'borderAds',       storageKey: 'fb_ps_border_ads',  dataAttr: 'fbBorderAds',  defaultVal: true },
      { key: 'dimOrganic',      storageKey: 'fb_ps_dim_org',     dataAttr: 'fbDimOrg',     defaultVal: false },
      { key: 'dimSuggested',    storageKey: 'fb_ps_dim_sugg',    dataAttr: 'fbDimSugg',    defaultVal: true },
      { key: 'dimAds',          storageKey: 'fb_ps_dim_ads',     dataAttr: 'fbDimAds',     defaultVal: true },
      { key: 'hideSuggested',   storageKey: 'fb_ps_hide_sugg',   dataAttr: 'fbHideSugg',   defaultVal: false },
      { key: 'hideAds',         storageKey: 'fb_ps_hide_ads',    dataAttr: 'fbHideAds',    defaultVal: false },
      { key: 'wideFeed',        storageKey: 'fb_ps_wide',        dataAttr: 'fbWide',       defaultVal: true },
    ];
    const hasGM = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
    const gmGet = (k, fallback = null) => {
      if (!hasGM) return fallback;
      try { return GM_getValue(k, fallback); } catch { return fallback; }
    };
    const gmSet = (k, v) => {
      if (!hasGM) return;
      try { GM_setValue(k, v); } catch {}
    };
    const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

    const PREFS_GM_KEY = 'fb_ps_prefs';
    const gmPrefs = gmGet(PREFS_GM_KEY, null);
    const prefs = {};
    PREF_DEFS.forEach(({ key, storageKey, defaultVal }) => {
      if (gmPrefs && typeof gmPrefs[key] === 'boolean') {
        prefs[key] = gmPrefs[key];
      } else {
        const saved = lsGet(storageKey);
        prefs[key] = saved === null ? defaultVal : saved === '1';
      }
    });

    const COUNTS_CACHE_KEY = 'fb_ps_counts_cache';
    const PAGE_SIZE = 30;
    const EMPTY_COUNTS = () => ({
      total: 0, organic: 0, suggested: 0, ad: 0,
      dupPosts: 0, dupTotal: 0, dupOrganic: 0, dupSuggested: 0, dupAd: 0
    });
    const dupCountKey = (t) => (t === 'organic' ? 'dupOrganic' : t === 'suggested' ? 'dupSuggested' : t === 'ad' ? 'dupAd' : null);
    const loadCachedCounts = () => {
      try {
        const fromGm = gmGet(COUNTS_CACHE_KEY, null);
        const raw = fromGm && typeof fromGm === 'object'
          ? fromGm
          : JSON.parse(lsGet(COUNTS_CACHE_KEY) || '{}');
        const out = EMPTY_COUNTS();
        Object.keys(out).forEach((k) => { out[k] = Number(raw[k]) || 0; });
        return out;
      } catch {
        return EMPTY_COUNTS();
      }
    };
    let counts = loadCachedCounts();
    const saveCountsCache = () => {
      gmSet(COUNTS_CACHE_KEY, { ...counts });
      lsSet(COUNTS_CACHE_KEY, JSON.stringify(counts));
    };
    const sessionSeenKeys = new Set();
    const pendingKeys = new Set();

    const style = document.createElement('style');
    style.textContent = `
      [data-fb-type] {
        position: relative !important;
      }
      [data-fb-type] > div {
        transition: opacity 0.2s ease !important;
      }

      /* Ramki per kategoria jako nakładka ::after nad kartą (z-index: 0) i pod przyciskami (z-index: 999) */
      body[data-fb-border-org="1"] [data-fb-type="organic"]:has([data-ad-rendering-role="profile_name"])::after,
      body[data-fb-border-sugg="1"] [data-fb-type="suggested"]:has([data-ad-rendering-role="profile_name"])::after,
      body[data-fb-border-ads="1"] [data-fb-type="ad"]:has([data-ad-rendering-role="profile_name"])::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: 12px;
        border: 3px solid transparent;
        pointer-events: none;
        z-index: 990;
        box-sizing: border-box;
      }
      body[data-fb-border-org="1"] [data-fb-type="organic"]:has([data-ad-rendering-role="profile_name"])::after { border-color: #22c55e; }
      body[data-fb-border-sugg="1"] [data-fb-type="suggested"]:has([data-ad-rendering-role="profile_name"])::after { border-color: #f59e0b; }
      body[data-fb-border-ads="1"] [data-fb-type="ad"]:has([data-ad-rendering-role="profile_name"])::after { border-color: #ff2a2a; }

      /* Przyciemnianie treści karty (> div), dzięki czemu ramka i przyciski zachowują pełne nasycenie */
      body[data-fb-dim-org="1"] [data-fb-type="organic"] > div { opacity: 0.45 !important; }
      body[data-fb-dim-org="1"] [data-fb-type="organic"]:hover > div { opacity: 0.95 !important; }
      body[data-fb-dim-sugg="1"] [data-fb-type="suggested"] > div { opacity: 0.45 !important; }
      body[data-fb-dim-sugg="1"] [data-fb-type="suggested"]:hover > div { opacity: 0.95 !important; }
      body[data-fb-dim-ads="1"] [data-fb-type="ad"] > div { opacity: 0.45 !important; }
      body[data-fb-dim-ads="1"] [data-fb-type="ad"]:hover > div { opacity: 0.95 !important; }

      /* Niezależne ukrywanie */
      body[data-fb-hide-ads="1"] [data-fb-type="ad"] { display: none !important; }
      body[data-fb-hide-sugg="1"] [data-fb-type="suggested"] { display: none !important; }

      body[data-fb-wide="1"] [data-fb-wide-col="1"] { width: 100% !important; max-width: 900px !important; }

      #fb-ps-panel {
        position: fixed; bottom: 16px; right: 16px; z-index: 999999;
        background: #1c1e21; color: #e4e6eb; border: 1px solid #3e4042;
        border-radius: 10px; padding: 7px 10px; font: 12px/1.4 system-ui, sans-serif;
        display: flex; gap: 7px; align-items: center;
        max-width: calc(100vw - 32px); box-shadow: 0 4px 14px rgba(0,0,0,.4);
      }
      #fb-ps-panel button {
        background: #3a3b3c; color: #e4e6eb; border: 1px solid transparent; border-radius: 6px;
        padding: 4px 8px; cursor: pointer; font-size: 11px; font-weight: 600;
        display: inline-flex; align-items: center; gap: 4px; white-space: nowrap;
      }
      #fb-ps-panel button:hover { background: #4e4f50; }
      #fb-ps-settingsbtn { font-size: 14px !important; padding: 3px 7px !important; }
      #fb-ps-settingsbtn.active { background: #2d3748 !important; border-color: #60a5fa !important; }

      /* Popup ustawień z przełącznikami emoji */
      #fb-ps-settings-menu {
        position: fixed; bottom: 64px; right: 16px; z-index: 999999;
        width: 260px; display: none; flex-direction: column;
        background: #1c1e21; color: #e4e6eb; border: 1px solid #3e4042;
        border-radius: 10px; box-shadow: 0 8px 24px rgba(0,0,0,.55);
        font: 12px/1.4 system-ui, sans-serif; overflow: hidden;
      }
      #fb-ps-settings-menu.open { display: flex; }
      .fb-ps-menu-head {
        display: flex; justify-content: space-between; align-items: center;
        padding: 8px 10px; border-bottom: 1px solid #3e4042; font-weight: 700;
      }
      .fb-ps-menu-head button {
        background: #3a3b3c; color: #e4e6eb; border: none; border-radius: 6px;
        padding: 2px 7px; cursor: pointer; font-size: 11px;
      }
      .fb-ps-menu-head button:hover { background: #4e4f50; }
      .fb-ps-menu-body { padding: 6px 10px 10px; display: flex; flex-direction: column; gap: 2px; }
      .fb-ps-sec-title {
        font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
        color: #b0b3b8; margin: 8px 0 3px;
      }
      .fb-ps-sec-title:first-child { margin-top: 2px; }
      .fb-ps-opt {
        display: flex; align-items: center; justify-content: space-between;
        padding: 4px 6px; border-radius: 6px; cursor: pointer; user-select: none;
        font-size: 12px; color: #e4e6eb;
      }
      .fb-ps-opt:hover { background: #2d2f31; }
      .fb-ps-toggle-cb {
        appearance: none; -webkit-appearance: none; margin: 0; padding: 0;
        width: 20px; height: 20px; background: transparent; border: none;
        cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
        font-size: 15px; line-height: 1; flex-shrink: 0;
      }
      .fb-ps-toggle-cb::before { content: '⬜'; opacity: 0.65; }
      .fb-ps-toggle-cb:checked::before { content: '✅'; opacity: 1; }

      #fb-ps-hist-modal {
        position: fixed; bottom: 64px; right: 16px; z-index: 999999;
        width: 480px; max-height: 72vh; display: none; flex-direction: column;
        background: #1c1e21; color: #e4e6eb; border: 1px solid #3e4042;
        border-radius: 10px; box-shadow: 0 8px 24px rgba(0,0,0,.55);
        font: 12px/1.4 system-ui, sans-serif; overflow: hidden;
      }
      #fb-ps-hist-modal.open { display: flex; }
      .fb-ps-hist-head { display: flex; gap: 5px; padding: 8px; border-bottom: 1px solid #3e4042; flex-wrap: wrap; }
      .fb-ps-hist-head input {
        flex: 1; min-width: 150px; background: #242526; color: #e4e6eb; border: 1px solid #3e4042;
        border-radius: 6px; padding: 5px 8px; font-size: 12px; outline: none;
      }
      .fb-ps-hist-head button {
        background: #3a3b3c; color: #e4e6eb; border: none; border-radius: 6px;
        padding: 4px 8px; cursor: pointer; font-size: 11px; white-space: nowrap;
      }
      .fb-ps-export { background: #2d88ff !important; color: #fff !important; font-weight: 600; }

      #fb-ps-hist-stats {
        padding: 7px 8px; background: #242526; border-bottom: 1px solid #3e4042;
        display: flex; flex-direction: column; gap: 5px; font-size: 11px;
      }
      .fb-ps-stats-row { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
      .fb-ps-stat-item { display: flex; align-items: center; gap: 4px; }
      .fb-ps-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
      .fb-ps-dot.organic { background: #22c55e; }
      .fb-ps-dot.suggested { background: #f59e0b; }
      .fb-ps-dot.ad { background: #ff2a2a; }
      .fb-ps-stats-bar { display: flex; height: 5px; border-radius: 999px; overflow: hidden; background: #3a3b3c; }
      .fb-ps-stats-bar > div { height: 100%; transition: width 0.25s ease; }
      .fb-ps-dup-row {
        display: flex; justify-content: space-between; gap: 6px; flex-wrap: wrap;
        color: #b0b3b8; font-size: 10.5px; border-top: 1px solid #303234; padding-top: 4px;
      }

      #fb-ps-hist-filters {
        display: flex; gap: 5px; padding: 6px 8px; background: #1c1e21;
        border-bottom: 1px solid #3e4042; flex-wrap: wrap;
      }
      .fb-ps-filter-btn {
        background: #2b2d2f; color: #b0b3b8; border: 1px solid transparent; border-radius: 999px;
        padding: 3px 10px; cursor: pointer; font-size: 11px; font-weight: 600;
        display: inline-flex; align-items: center; gap: 5px; white-space: nowrap;
      }
      .fb-ps-filter-btn:hover { background: #3a3b3c; color: #e4e6eb; }
      .fb-ps-filter-btn.active { background: #2d3748; border-color: #60a5fa; color: #fff; }

      #fb-ps-hist-list { overflow-y: auto; flex: 1; min-height: 220px; padding: 6px; position: relative; }
      #fb-ps-hist-spacer { position: relative; width: 100%; }
      #fb-ps-hist-viewport { position: absolute; top: 0; left: 0; right: 0; will-change: transform; }
      .fb-ps-hist-item {
        height: 92px; box-sizing: border-box; margin-bottom: 6px;
        display: flex; flex-direction: column; overflow: hidden;
        background: #242526; border: 1px solid #3e4042; border-radius: 8px; padding: 7px 8px;
      }
      .fb-ps-hist-meta {
        display: flex; justify-content: space-between; align-items: center; gap: 6px;
        font-weight: 600; margin-bottom: 4px; color: #b0b3b8; flex-shrink: 0;
      }
      .fb-ps-hist-meta-left {
        display: flex; align-items: center; gap: 5px; min-width: 0;
        overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
      }
      .fb-ps-hist-author { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .fb-ps-hist-meta-right { display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; }
      .fb-ps-hist-meta a { color: #2d88ff; text-decoration: none; white-space: nowrap; }
      .fb-ps-hist-del { background: transparent; border: none; color: #b0b3b8; cursor: pointer; font-size: 12px; padding: 0 4px; }
      .fb-ps-hist-del:hover { color: #ff4d4d; }
      .fb-ps-badge { font-size: 10px; padding: 1px 6px; border-radius: 999px; font-weight: 700; text-transform: uppercase; flex-shrink: 0; }
      .fb-ps-badge.ad { background: #ff2a2a; color: #fff; }
      .fb-ps-badge.suggested { background: #f59e0b; color: #000; }
      .fb-ps-badge.organic { background: #22c55e; color: #000; }
      .fb-ps-dup-badge {
        font-size: 10px; padding: 1px 5px; border-radius: 999px; font-weight: 700;
        background: #3b3f5c; color: #c7d2fe; flex-shrink: 0; cursor: help;
      }
      .fb-ps-hist-text {
        color: #e4e6eb; word-break: break-word; font-size: 12px; line-height: 1.38;
        display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
      }
      #fb-ps-hist-foot {
        padding: 5px 10px; font-size: 11px; color: #b0b3b8; background: #242526;
        border-top: 1px solid #3e4042; display: flex; justify-content: space-between; gap: 8px; flex-shrink: 0;
      }

      .fb-ps-btn {
        position: absolute; top: 8px; z-index: 999; border: none; border-radius: 999px;
        padding: 3px 9px; font-size: 11px; font-weight: 600; cursor: pointer;
        box-shadow: 0 2px 5px rgba(0,0,0,.35);
      }
      .fb-ps-hide { left: 50%; transform: translateX(-50%); background: #ff2a2a; color: #fff; }
      .fb-ps-hide.suggested { background: #f59e0b; color: #000; }
      .fb-ps-md { right: 86px; background: #2d88ff; color: #fff; opacity: 0.8; }
      .fb-ps-md:hover { opacity: 1; }

      .fb-ps-speed {
        position: absolute; top: 8px; left: 8px; z-index: 9999;
        display: flex; gap: 3px; background: rgba(0,0,0,.65); padding: 3px; border-radius: 6px;
      }
      .fb-ps-speed button { background: transparent; color: #fff; border: none; padding: 2px 5px; font-size: 11px; cursor: pointer; border-radius: 4px; }
      .fb-ps-speed button.active, .fb-ps-speed button:hover { background: #2d88ff; }
    `;
    document.head.appendChild(style);

    const applyFlags = () => {
      PREF_DEFS.forEach(({ key, dataAttr }) => {
        document.body.dataset[dataAttr] = prefs[key] ? '1' : '0';
      });
    };
    applyFlags();

    const panel = document.createElement('div');
    panel.id = 'fb-ps-panel';
    panel.innerHTML = `
      <span id="fb-ps-counts">Rekl: <b id="fb-ps-ad-count">${counts.ad}</b> · Prop: <b id="fb-ps-sugg-count">${counts.suggested}</b> · Powt: <b id="fb-ps-dup-count">${counts.dupTotal}</b></span>
      <button id="fb-ps-settingsbtn" title="Ustawienia wyświetlania">⚙️</button>
      <button id="fb-ps-histbtn">Historia (${counts.total})</button>
    `;
    document.body.appendChild(panel);

    const optRow = (key, label) => `
      <label class="fb-ps-opt">
        <span>${label}</span>
        <input type="checkbox" class="fb-ps-toggle-cb" data-pref="${key}" ${prefs[key] ? 'checked' : ''} />
      </label>
    `;
    const settingsMenu = document.createElement('div');
    settingsMenu.id = 'fb-ps-settings-menu';
    settingsMenu.innerHTML = `
      <div class="fb-ps-menu-head">
        <span>⚙️ Ustawienia</span>
        <button id="fb-ps-settings-close" title="Zamknij">✕</button>
      </div>
      <div class="fb-ps-menu-body">
        <div class="fb-ps-sec-title">Ramki</div>
        ${optRow('borderOrganic', '🟢 Posty')}
        ${optRow('borderSuggested', '🟠 Proponowane')}
        ${optRow('borderAds', '🔴 Reklamy')}
        <div class="fb-ps-sec-title">Przyciemnianie</div>
        ${optRow('dimOrganic', '🟢 Posty')}
        ${optRow('dimSuggested', '🟠 Proponowane')}
        ${optRow('dimAds', '🔴 Reklamy')}
        <div class="fb-ps-sec-title">Ukrywanie i układ</div>
        ${optRow('hideSuggested', '🟠 Ukryj proponowane')}
        ${optRow('hideAds', '🔴 Ukryj reklamy')}
        ${optRow('wideFeed', '↔️ Szeroki feed (900px)')}
      </div>
    `;
    document.body.appendChild(settingsMenu);

    const syncSettingsUI = () => {
      settingsMenu.querySelectorAll('.fb-ps-toggle-cb').forEach((cb) => {
        cb.checked = Boolean(prefs[cb.dataset.pref]);
      });
    };
    const savePrefs = () => {
      const snapshot = { ...prefs };
      gmSet(PREFS_GM_KEY, snapshot);
      db.setMeta('prefs', snapshot).catch(() => {});
      PREF_DEFS.forEach(({ key, storageKey }) => {
        lsSet(storageKey, prefs[key] ? '1' : '0');
      });
    };

    // Jeśli brak zapisanych ustawień w GM (np. pierwszy start po zmianie @grant lub loader @grant none),
    // wczytaj trwały fallback z IndexedDB (store "meta") i zsynchronizuj z GM / localStorage.
    if (!gmPrefs || typeof gmPrefs !== 'object') {
      db.getMeta('prefs').then((saved) => {
        if (saved && typeof saved === 'object') {
          PREF_DEFS.forEach(({ key }) => {
            if (typeof saved[key] === 'boolean') prefs[key] = saved[key];
          });
          applyFlags();
          syncSettingsUI();
          gmSet(PREFS_GM_KEY, { ...prefs });
          PREF_DEFS.forEach(({ key, storageKey }) => {
            lsSet(storageKey, prefs[key] ? '1' : '0');
          });
        } else {
          const hasAnyLS = PREF_DEFS.some(({ storageKey }) => lsGet(storageKey) !== null);
          if (hasAnyLS) savePrefs();
        }
      }).catch(() => {});
    }

    const modal = document.createElement('div');
    modal.id = 'fb-ps-hist-modal';
    modal.innerHTML = `
      <div class="fb-ps-hist-head">
        <input id="fb-ps-hist-search" type="text" placeholder="Szukaj po autorze lub treści..." />
        <button id="fb-ps-exp-md" class="fb-ps-export">.md</button>
        <button id="fb-ps-exp-json" class="fb-ps-export">.json</button>
        <button id="fb-ps-hist-clear">Wyczyść</button>
        <button id="fb-ps-hist-close">✕</button>
      </div>
      <div id="fb-ps-hist-stats"></div>
      <div id="fb-ps-hist-filters">
        <button class="fb-ps-filter-btn active" data-filter="all">Wszystkie</button>
        <button class="fb-ps-filter-btn" data-filter="organic"><span class="fb-ps-dot organic"></span>Posty</button>
        <button class="fb-ps-filter-btn" data-filter="suggested"><span class="fb-ps-dot suggested"></span>Proponowane</button>
        <button class="fb-ps-filter-btn" data-filter="ad"><span class="fb-ps-dot ad"></span>Reklamy</button>
        <button class="fb-ps-filter-btn" data-filter="duplicates">🔁 Powtórki</button>
      </div>
      <div id="fb-ps-hist-list">
        <div id="fb-ps-hist-spacer">
          <div id="fb-ps-hist-viewport"></div>
        </div>
      </div>
      <div id="fb-ps-hist-foot"></div>
    `;
    document.body.appendChild(modal);

    const escHtml = (s) => String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    const formatDateTime = (iso, fallbackTime) => {
      if (iso) {
        const d = new Date(iso);
        if (!Number.isNaN(d.getTime())) {
          const p2 = (n) => String(n).padStart(2, '0');
          return `${p2(d.getDate())}.${p2(d.getMonth() + 1)} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
        }
      }
      return fallbackTime || '';
    };

    const ITEM_HEIGHT = 92;
    const ITEM_GAP = 6;
    const ITEM_STRIDE = ITEM_HEIGHT + ITEM_GAP;
    const OVERSCAN = 5;

    let histTypeFilter = 'all';
    let loadedItems = [];
    let loadedKeySet = new Set();
    let hasMore = true;
    let isLoadingPage = false;
    let loadGen = 0;
    let histRevision = 0;
    let lastRange = { start: -1, end: -1, rev: -1 };
    let rafPending = false;
    let searchTimer = null;

    const histList = modal.querySelector('#fb-ps-hist-list');
    const histSpacer = modal.querySelector('#fb-ps-hist-spacer');
    const histViewport = modal.querySelector('#fb-ps-hist-viewport');
    const histFoot = modal.querySelector('#fb-ps-hist-foot');
    const histSearch = modal.querySelector('#fb-ps-hist-search');
    const typeLabels = { ad: 'Reklama', suggested: 'Proponowane', organic: 'Organiczny' };

    const getQuery = () => histSearch.value.trim().toLowerCase();
    const matchesFilter = (h, q = getQuery()) => {
      if (histTypeFilter === 'duplicates') {
        if ((h.seenCount || 1) <= 1) return false;
      } else if (histTypeFilter !== 'all' && h.type !== histTypeFilter) {
        return false;
      }
      if (!q) return true;
      return `${h.author || ''} ${h.text || ''} ${h.type || ''}`.toLowerCase().includes(q);
    };

    const download = (content, filename, mime) => {
      const url = URL.createObjectURL(new Blob([content], { type: mime }));
      const a = Object.assign(document.createElement('a'), { href: url, download: filename });
      a.click();
      URL.revokeObjectURL(url);
    };

    const updatePanel = () => {
      const impressions = counts.total + counts.dupTotal;
      const dupPct = impressions ? ((counts.dupTotal / impressions) * 100).toFixed(1) : '0.0';
      panel.querySelector('#fb-ps-ad-count').textContent = counts.ad;
      panel.querySelector('#fb-ps-sugg-count').textContent = counts.suggested;
      panel.querySelector('#fb-ps-dup-count').textContent = counts.dupTotal;
      panel.querySelector('#fb-ps-counts').title = `Powtórki: ${counts.dupTotal} (${dupPct}% z ${impressions} wyświetleń) · Unikalne powtarzające się posty: ${counts.dupPosts}`;
      panel.querySelector('#fb-ps-histbtn').textContent = `Historia (${counts.total})`;
    };

    const renderStats = () => {
      const total = counts.total;
      const pct = (n) => (total ? ((n / total) * 100).toFixed(1) : '0.0');
      const impressions = counts.total + counts.dupTotal;
      const impPct = (d, u) => {
        const sum = d + u;
        return sum ? ((d / sum) * 100).toFixed(1) : '0.0';
      };
      const dupPct = impPct(counts.dupTotal, counts.total);
      const dupTooltip = `Udział powtórek w wyświetleniach per kategoria — Org: ${impPct(counts.dupOrganic, counts.organic)}%, Prop: ${impPct(counts.dupSuggested, counts.suggested)}%, Rekl: ${impPct(counts.dupAd, counts.ad)}% (unikalnych postów powtórzonych ≥2×: ${counts.dupPosts})`;
      modal.querySelector('#fb-ps-hist-stats').innerHTML = `
        <div class="fb-ps-stats-row">
          <span class="fb-ps-stat-item"><span class="fb-ps-dot organic"></span>Organiczne: <b>${counts.organic}</b> (${pct(counts.organic)}%)</span>
          <span class="fb-ps-stat-item"><span class="fb-ps-dot suggested"></span>Proponowane: <b>${counts.suggested}</b> (${pct(counts.suggested)}%)</span>
          <span class="fb-ps-stat-item"><span class="fb-ps-dot ad"></span>Reklamy: <b>${counts.ad}</b> (${pct(counts.ad)}%)</span>
        </div>
        <div class="fb-ps-stats-bar">
          <div style="width:${pct(counts.organic)}%;background:#22c55e;"></div>
          <div style="width:${pct(counts.suggested)}%;background:#f59e0b;"></div>
          <div style="width:${pct(counts.ad)}%;background:#ff2a2a;"></div>
        </div>
        <div class="fb-ps-dup-row" title="${escHtml(dupTooltip)}">
          <span>🔁 Powtórki: <b>${counts.dupTotal}</b> (${dupPct}% z ${impressions} wyśw.)</span>
          <span>Org: <b>${counts.dupOrganic}</b> · Prop: <b>${counts.dupSuggested}</b> · Rekl: <b>${counts.dupAd}</b></span>
        </div>
      `;
    };

    const updateFooter = (domCount) => {
      const q = getQuery();
      const targetTotal = q
        ? null
        : (histTypeFilter === 'duplicates'
            ? counts.dupPosts
            : (histTypeFilter === 'all' ? counts.total : counts[histTypeFilter]));
      const loadedLabel = `${loadedItems.length}${hasMore ? '+' : ''}`;
      const rightSuffix = isLoadingPage
        ? ' · ładowanie…'
        : (hasMore ? ' · przewiń po więcej' : '');
      histFoot.innerHTML = `<span>Załadowano: <b>${loadedLabel}</b>${targetTotal !== null ? ` / ${targetTotal}` : ''}${rightSuffix}</span><span>DOM: <b>${domCount}</b> węzłów</span>`;
    };

    const renderVirtualSlice = (force = false) => {
      const totalLoaded = loadedItems.length;
      if (!totalLoaded) {
        histSpacer.style.height = 'auto';
        histViewport.style.transform = 'translateY(0)';
        histViewport.innerHTML = `<div style="padding:16px;text-align:center;color:#b0b3b8;">${isLoadingPage ? 'Ładowanie…' : 'Brak pasujących postów'}</div>`;
        updateFooter(0);
        lastRange = { start: 0, end: 0, rev: histRevision };
        return;
      }

      histSpacer.style.height = `${totalLoaded * ITEM_STRIDE}px`;
      const viewHeight = histList.clientHeight || 400;
      const scrollTop = histList.scrollTop;
      const start = Math.max(0, Math.floor(scrollTop / ITEM_STRIDE) - OVERSCAN);
      const end = Math.min(totalLoaded, Math.ceil((scrollTop + viewHeight) / ITEM_STRIDE) + OVERSCAN);

      if (!force && start === lastRange.start && end === lastRange.end && histRevision === lastRange.rev) {
        updateFooter(end - start);
        return;
      }
      lastRange = { start, end, rev: histRevision };

      histViewport.style.transform = `translateY(${start * ITEM_STRIDE}px)`;
      histViewport.innerHTML = loadedItems.slice(start, end).map((h) => {
        const dt = formatDateTime(h.timestamp, h.time);
        const safeAuthor = escHtml(h.author);
        const safeText = escHtml(h.text);
        const safeTitle = escHtml((h.text || '').slice(0, 500));
        const safeLink = h.link ? escHtml(h.link) : '';
        const seenCount = h.seenCount || 1;
        let dupBadgeHtml = '';
        if (seenCount > 1) {
          const rawList = Array.isArray(h.seenAt) && h.seenAt.length
            ? h.seenAt
            : [h.firstSeen || h.timestamp];
          const formatted = rawList.slice().reverse().slice(0, 15).map((ts) => formatDateTime(ts, ''));
          if (rawList.length > 15) formatted.push(`… (+${rawList.length - 15})`);
          const seenTooltip = `Widziany ${seenCount} razy:\n${formatted.join('\n')}`;
          dupBadgeHtml = `<span class="fb-ps-dup-badge" title="${escHtml(seenTooltip)}">×${seenCount}</span>`;
        }
        return `
          <div class="fb-ps-hist-item">
            <div class="fb-ps-hist-meta">
              <span class="fb-ps-hist-meta-left">
                <span class="fb-ps-badge ${escHtml(h.type)}">${typeLabels[h.type] || escHtml(h.type)}</span>
                ${dupBadgeHtml}
                <span>${escHtml(dt)}</span>
                <span>·</span>
                <span class="fb-ps-hist-author" title="${safeAuthor}">${safeAuthor}</span>
              </span>
              <span class="fb-ps-hist-meta-right">
                ${safeLink ? `<a href="${safeLink}" target="_blank" rel="noopener">Otwórz ↗</a>` : ''}
                <button class="fb-ps-hist-del" data-key="${encodeURIComponent(h.key)}" title="Usuń wpis">✕</button>
              </span>
            </div>
            <div class="fb-ps-hist-text" title="${safeTitle}">${safeText}</div>
          </div>
        `;
      }).join('');

      updateFooter(end - start);
    };

    const loadNextPage = async () => {
      if (isLoadingPage || !hasMore) return;
      const gen = loadGen;
      isLoadingPage = true;
      updateFooter(histViewport.querySelectorAll('.fb-ps-hist-item').length);

      try {
        const lastItem = loadedItems[loadedItems.length - 1];
        const beforeTimestamp = lastItem?.timestamp || null;
        const excludeKeys = beforeTimestamp
          ? new Set(loadedItems.filter((x) => x.timestamp === beforeTimestamp).map((x) => x.key))
          : null;
        const res = await db.getPage({
          type: histTypeFilter,
          beforeTimestamp,
          excludeKeys,
          limit: PAGE_SIZE,
          query: getQuery()
        });
        if (gen !== loadGen) return;

        for (const item of res.items) {
          if (!loadedKeySet.has(item.key)) {
            loadedKeySet.add(item.key);
            loadedItems.push(item);
          }
        }
        hasMore = res.hasMore;
        isLoadingPage = false;
        histRevision++;
        renderVirtualSlice(true);
      } catch {
        if (gen === loadGen) {
          isLoadingPage = false;
          renderVirtualSlice(true);
        }
      }
    };

    const resetAndLoadHistory = async () => {
      loadGen++;
      loadedItems = [];
      loadedKeySet.clear();
      hasMore = true;
      isLoadingPage = false;
      histList.scrollTop = 0;
      histRevision++;
      renderStats();
      renderVirtualSlice(true);
      await loadNextPage();
    };

    // Natychmiastowe odświeżenie liczników z IndexedDB (bez wczytywania treści postów)
    db.getCounts().then((fresh) => {
      counts = fresh;
      saveCountsCache();
      updatePanel();
      if (modal.classList.contains('open')) renderStats();
    }).catch(() => {});

    histList.addEventListener('scroll', () => {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        renderVirtualSlice(false);
        if (hasMore && !isLoadingPage && histList.scrollTop + (histList.clientHeight || 400) >= histList.scrollHeight - 400) {
          loadNextPage();
        }
      });
    }, { passive: true });

    modal.querySelector('#fb-ps-hist-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('.fb-ps-filter-btn');
      if (!btn) return;
      histTypeFilter = btn.dataset.filter || 'all';
      modal.querySelectorAll('.fb-ps-filter-btn').forEach((b) => b.classList.toggle('active', b === btn));
      resetAndLoadHistory();
    });

    const settingsBtn = panel.querySelector('#fb-ps-settingsbtn');
    const setSettingsOpen = (open) => {
      settingsMenu.classList.toggle('open', open);
      settingsBtn.classList.toggle('active', open);
      if (open) modal.classList.remove('open');
    };

    settingsBtn.onclick = (e) => {
      e.stopPropagation();
      setSettingsOpen(!settingsMenu.classList.contains('open'));
    };
    settingsMenu.querySelector('#fb-ps-settings-close').onclick = () => setSettingsOpen(false);
    settingsMenu.addEventListener('change', (e) => {
      const cb = e.target.closest('.fb-ps-toggle-cb');
      if (!cb) return;
      const def = PREF_DEFS.find((d) => d.key === cb.dataset.pref);
      if (!def) return;
      prefs[def.key] = cb.checked;
      applyFlags();
      savePrefs();
    });
    document.addEventListener('click', (e) => {
      if (settingsMenu.classList.contains('open') && !settingsMenu.contains(e.target) && e.target !== settingsBtn) {
        setSettingsOpen(false);
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        setSettingsOpen(false);
        modal.classList.remove('open');
      }
    });

    panel.querySelector('#fb-ps-histbtn').onclick = () => {
      const opening = !modal.classList.contains('open');
      if (opening) setSettingsOpen(false);
      modal.classList.toggle('open', opening);
      if (opening) {
        renderStats();
        if (loadedItems.length === 0 && hasMore) {
          resetAndLoadHistory();
        } else {
          requestAnimationFrame(() => renderVirtualSlice(true));
        }
      }
    };
    modal.querySelector('#fb-ps-hist-close').onclick = () => modal.classList.remove('open');
    modal.querySelector('#fb-ps-hist-search').oninput = () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(resetAndLoadHistory, 150);
    };
    modal.querySelector('#fb-ps-hist-clear').onclick = async () => {
      if (!confirm('Usunąć całą historię z IndexedDB?')) return;
      await db.clear();
      loadGen++;
      counts = EMPTY_COUNTS();
      saveCountsCache();
      sessionSeenKeys.clear();
      loadedItems = [];
      loadedKeySet.clear();
      hasMore = false;
      isLoadingPage = false;
      histRevision++;
      renderStats();
      renderVirtualSlice(true);
      updatePanel();
    };
    modal.querySelector('#fb-ps-exp-md').onclick = async () => {
      const items = await db.getAllFiltered({ type: histTypeFilter, query: getQuery() });
      if (!items.length) return;
      const d = new Date().toISOString().slice(0, 10);
      const md = [
        `# Historia Facebook (${d})`,
        '',
        ...items.map((h) => {
          const sc = h.seenCount || 1;
          const countTag = sc > 1 ? ` (×${sc})` : '';
          const seenLine = sc > 1 && Array.isArray(h.seenAt) && h.seenAt.length
            ? `\n\nWystąpienia (${sc}): ${h.seenAt.map((ts) => formatDateTime(ts, ts)).join(', ')}`
            : '';
          return `## [${h.type.toUpperCase()}]${countTag} ${h.author} (${h.timestamp})\n\n${h.text}${seenLine}${h.link ? `\n\n[Źródło](${h.link})` : ''}\n\n---`;
        })
      ].join('\n');
      download(md, `fb-historia-${d}.md`, 'text/markdown;charset=utf-8');
    };
    modal.querySelector('#fb-ps-exp-json').onclick = async () => {
      const items = await db.getAllFiltered({ type: histTypeFilter, query: getQuery() });
      if (!items.length) return;
      download(JSON.stringify(items, null, 2), `fb-historia-${new Date().toISOString().slice(0, 10)}.json`, 'application/json;charset=utf-8');
    };
    modal.querySelector('#fb-ps-hist-list').addEventListener('click', async (e) => {
      const btn = e.target.closest('.fb-ps-hist-del');
      if (!btn) return;
      const key = decodeURIComponent(btn.dataset.key);
      const localItem = loadedItems.find((h) => h.key === key);
      const item = localItem || (await db.get(key));
      const itemType = item?.type;
      const extra = Math.max(0, (item?.seenCount || 1) - 1);
      await db.del(key);
      loadedItems = loadedItems.filter((h) => h.key !== key);
      loadedKeySet.delete(key);
      sessionSeenKeys.delete(key);
      counts.total = Math.max(0, counts.total - 1);
      if (itemType && counts[itemType] !== undefined) {
        counts[itemType] = Math.max(0, counts[itemType] - 1);
      }
      if (extra > 0) {
        counts.dupPosts = Math.max(0, counts.dupPosts - 1);
        counts.dupTotal = Math.max(0, counts.dupTotal - extra);
        const dk = dupCountKey(itemType);
        if (dk) counts[dk] = Math.max(0, counts[dk] - extra);
      }
      saveCountsCache();
      updatePanel();
      renderStats();
      histRevision++;
      renderVirtualSlice(true);
      if (hasMore && !isLoadingPage && histList.scrollTop + (histList.clientHeight || 400) >= histList.scrollHeight - 400) {
        loadNextPage();
      }
    });

    const scan = () => {
      const main = document.querySelector('[role="main"]');
      if (!main) return;

      const posts = classifier.getPosts(main);
      if (posts[0]) {
        for (let el = posts[0]; el && el !== main; el = el.parentElement) {
          if (!el.dataset.fbWideCol) {
            const w = Math.round(el.getBoundingClientRect().width);
            if (w >= 450 && w <= 720) el.dataset.fbWideCol = '1';
          }
        }
      }

      posts.forEach((post) => {
        post.querySelectorAll('[role="button"]:not([data-fb-exp])').forEach((btn) => {
          if (['Wyświetl więcej', 'Zobacz więcej', 'See more'].includes(btn.textContent.trim())) {
            btn.dataset.fbExp = '1';
            btn.click();
          }
        });

        if (!post.dataset.fbMdBtn) {
          post.dataset.fbMdBtn = '1';
          if (getComputedStyle(post).position === 'static') post.style.position = 'relative';
          const mdBtn = document.createElement('button');
          mdBtn.className = 'fb-ps-btn fb-ps-md';
          mdBtn.textContent = 'MD';
          mdBtn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            const { author, text, link } = classifier.extract(post);
            navigator.clipboard.writeText(`### ${author}\n\n${text}\n\n[Źródło](${link || location.href})`).then(() => {
              mdBtn.textContent = '✓';
              setTimeout(() => (mdBtn.textContent = 'MD'), 1200);
            });
          };
          post.appendChild(mdBtn);
        }

        const prevType = post.dataset.fbType;
        const type = (!prevType || prevType === 'organic') ? classifier.classify(post) : prevType;
        const upgraded = prevType === 'organic' && (type === 'ad' || type === 'suggested');
        post.dataset.fbType = type;

        if ((type === 'ad' || type === 'suggested') && (!post.hasAttribute(MARKED) || upgraded)) {
          post.setAttribute(MARKED, '1');
          let hideBtn = post.querySelector(':scope > .fb-ps-hide');
          if (!hideBtn) {
            hideBtn = document.createElement('button');
            hideBtn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); post.style.display = 'none'; };
            post.appendChild(hideBtn);
          }
          hideBtn.className = `fb-ps-btn fb-ps-hide ${type}`;
          hideBtn.textContent = type === 'ad' ? 'Reklama · Ukryj ✕' : 'Proponowane · Ukryj ✕';
        }

        if (upgraded && post.dataset.fbHistKey) {
          const histKey = post.dataset.fbHistKey;
          (async () => {
            try {
              const existing = await db.get(histKey);
              if (existing && existing.type !== type) {
                const oldType = existing.type;
                const extra = Math.max(0, (existing.seenCount || 1) - 1);
                existing.type = type;
                await db.put(existing);
                if (counts[oldType] !== undefined) counts[oldType] = Math.max(0, counts[oldType] - 1);
                if (counts[type] !== undefined) counts[type]++;
                if (extra > 0) {
                  const oldDk = dupCountKey(oldType);
                  const newDk = dupCountKey(type);
                  if (oldDk) counts[oldDk] = Math.max(0, counts[oldDk] - extra);
                  if (newDk) counts[newDk] += extra;
                }
                saveCountsCache();
                updatePanel();
                const local = loadedItems.find((h) => h.key === histKey);
                if (local) local.type = type;
                if (modal.classList.contains('open')) {
                  renderStats();
                  histRevision++;
                  renderVirtualSlice(true);
                }
              }
            } catch {}
          })();
        }

        if (!post.dataset.fbHistSaved) {
          const { author, text, link } = classifier.extract(post);
          if (text.length > 10 || type !== 'organic') {
            post.dataset.fbHistSaved = '1';
            const key = link || `${type}|${author}|${text.slice(0, 80)}`;
            post.dataset.fbHistKey = key;
            if (!sessionSeenKeys.has(key) && !pendingKeys.has(key)) {
              pendingKeys.add(key);
              const nowIso = new Date().toISOString();
              const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              (async () => {
                try {
                  const existing = await db.get(key);
                  sessionSeenKeys.add(key);
                  if (!existing) {
                    const entry = {
                      key, type, author, text, link,
                      timestamp: nowIso,
                      firstSeen: nowIso,
                      time: nowTime,
                      seenCount: 1,
                      seenAt: [nowIso]
                    };
                    await db.put(entry);
                    counts.total++;
                    if (counts[type] !== undefined) counts[type]++;
                    saveCountsCache();
                    updatePanel();
                    if (modal.classList.contains('open')) {
                      renderStats();
                      if (matchesFilter(entry) && !loadedKeySet.has(key)) {
                        loadedKeySet.add(key);
                        loadedItems.unshift(entry);
                        if (histList.scrollTop > 0) histList.scrollTop += ITEM_STRIDE;
                        histRevision++;
                        renderVirtualSlice(true);
                      }
                    }
                  } else {
                    const prevCount = existing.seenCount || 1;
                    const firstSeen = existing.firstSeen || existing.timestamp || nowIso;
                    const prevSeenAt = Array.isArray(existing.seenAt) && existing.seenAt.length
                      ? existing.seenAt
                      : [firstSeen];
                    existing.firstSeen = firstSeen;
                    existing.seenCount = prevCount + 1;
                    existing.timestamp = nowIso;
                    existing.time = nowTime;
                    existing.seenAt = [...prevSeenAt, nowIso].slice(-200);
                    if (text && text.length > (existing.text || '').length) existing.text = text;
                    if (link && !existing.link) existing.link = link;
                    await db.put(existing);
                    counts.dupTotal++;
                    if (prevCount === 1) counts.dupPosts++;
                    const dk = dupCountKey(existing.type);
                    if (dk) counts[dk]++;
                    saveCountsCache();
                    updatePanel();
                    if (modal.classList.contains('open')) {
                      renderStats();
                      const wasLoaded = loadedKeySet.has(key);
                      if (wasLoaded) loadedItems = loadedItems.filter((h) => h.key !== key);
                      if (matchesFilter(existing)) {
                        loadedKeySet.add(key);
                        loadedItems.unshift(existing);
                        if (!wasLoaded && histList.scrollTop > 0) histList.scrollTop += ITEM_STRIDE;
                      } else if (wasLoaded) {
                        loadedKeySet.delete(key);
                      }
                      histRevision++;
                      renderVirtualSlice(true);
                    }
                  }
                } catch {} finally {
                  pendingKeys.delete(key);
                }
              })();
            }
          }
        }
      });

      media.cleanLinks();
      media.processVideos();
      updatePanel();
    };

    let timer;
    new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(scan, 350);
    }).observe(document.body, { childList: true, subtree: true });

    scan();
  };

  document.body ? init() : document.addEventListener('DOMContentLoaded', init);
})();
