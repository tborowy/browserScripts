(() => {
  window.FBPS = window.FBPS || {};
  const AD_KW = ['Sponsorowane', 'Sponsored'];
  const SUGG_KW = ['Proponowane dla Ciebie', 'Suggested for you'];
  const FOLLOW_BTNS = ['Obserwuj', 'Follow', 'Dołącz', 'Join'];

  const KEEP_PARAMS = ['fbid', 'story_fbid', 'id', 'v', 'set', 'product_id'];
  const SKIP_TITLES = ['Zdjęcia', 'Photos'];

  const getVisibleText = (el) => {
    let text = '';
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walk.nextNode())) {
      const p = node.parentElement;
      if (p && p.offsetWidth > 0 && p.offsetHeight > 0 && getComputedStyle(p).display !== 'none') {
        text += node.nodeValue;
      }
    }
    return text;
  };

  const resolveSvgUseTexts = (root) => {
    const texts = [];
    root.querySelectorAll('svg use').forEach((useEl) => {
      let ref = useEl.getAttribute('xlink:href') || useEl.getAttribute('href') || '';
      const visited = new Set();
      let last = null;
      for (let i = 0; i < 25 && ref && ref.startsWith('#'); i++) {
        const id = ref.slice(1);
        if (visited.has(id)) break;
        visited.add(id);
        const target = document.getElementById(id);
        if (!target) break;
        last = target;
        const nestedUse = target.querySelector('use');
        ref = nestedUse ? (nestedUse.getAttribute('xlink:href') || nestedUse.getAttribute('href') || '') : '';
      }
      const txt = last?.textContent?.trim();
      if (txt) texts.push(txt);
    });
    return texts;
  };

  const cleanPostUrl = (rawHref) => {
    try {
      const url = new URL(rawHref, location.origin);
      const path = url.pathname;
      if ((path === '/photo' || path === '/photo/') && !url.searchParams.get('fbid')) return '';
      if (path === '/permalink.php' && !url.searchParams.get('story_fbid')) return '';

      const cleaned = new URLSearchParams();
      KEEP_PARAMS.forEach((p) => {
        const val = url.searchParams.get(p);
        if (val) cleaned.set(p, val);
      });
      const qs = cleaned.toString();
      return `${url.origin}${path}${qs ? `?${qs}` : ''}`;
    } catch {
      return '';
    }
  };

  const cleanSnippet = (str) =>
    str
      .replace(/…\s*(Wyświetl więcej|Zobacz więcej|See more)\s*$/i, '')
      .trim();

  const isVisible = (el) => el.offsetWidth > 0 && el.offsetHeight > 0 && getComputedStyle(el).display !== 'none';

  window.FBPS.classifier = {
    getPosts: (main) => [...main.querySelectorAll('[data-virtualized="false"]')].filter((p) =>
      !p.querySelector('a[href*="/stories/create/"]') &&
      Boolean(p.querySelector('[data-ad-rendering-role="profile_name"]')) &&
      !p.parentElement?.closest('[data-virtualized="false"]')
    ),

    classify: (post) => {
      const isDirectAd =
        post.querySelector('a[aria-label*="Sponsor"], a[href*="/ads/about"], a[href*="ad_id="], [data-ad-rendering-role^="cta"]') ||
        AD_KW.some((kw) => post.innerText.includes(kw));
      if (isDirectAd) return 'ad';

      const svgTexts = resolveSvgUseTexts(post);
      if (svgTexts.some((t) => AD_KW.some((kw) => t.toLowerCase().includes(kw.toLowerCase())))) {
        return 'ad';
      }

      const isObfuscatedAd = [...post.querySelectorAll('a, span')].some((el) => {
        if (el.querySelectorAll('span').length < 4) return false;
        const vis = getVisibleText(el);
        return AD_KW.some((kw) => vis.includes(kw));
      });
      if (isObfuscatedAd) return 'ad';

      if (SUGG_KW.some((kw) => post.innerText.includes(kw))) return 'suggested';

      // Przycisk "Obserwuj" / "Dołącz" w nagłówku posta = post spoza obserwowanych
      const profileEl = post.querySelector('[data-ad-rendering-role="profile_name"]');
      const scopedBtns = profileEl
        ? profileEl.querySelectorAll('[role="button"], button')
        : [];
      const hasFollowInProfile = [...scopedBtns].some((b) =>
        FOLLOW_BTNS.includes(b.innerText.trim())
      );
      if (hasFollowInProfile) return 'suggested';

      const headerContainer = profileEl?.parentElement;
      if (headerContainer) {
        const hasFollowInHeader = [...headerContainer.querySelectorAll('[role="button"], button')].some((b) =>
          FOLLOW_BTNS.includes(b.innerText.trim())
        );
        if (hasFollowInHeader) return 'suggested';
      }

      return 'organic';
    },

    extract: (post) => {
      const profileEl = post.querySelector('[data-ad-rendering-role="profile_name"]');
      let author = '';
      if (profileEl) {
        const anchorName = [...profileEl.querySelectorAll('a')]
          .map((a) => a.innerText.trim())
          .find(Boolean);
        if (anchorName) {
          author = anchorName;
        } else {
          const firstLine = profileEl.innerText.split('\n').map((s) => s.trim()).find(Boolean) || '';
          author = firstLine.replace(/\s*·\s*(Obserwuj|Follow|Dołącz|Join)\s*$/i, '').replace(/·\s*$/, '').trim();
        }
      }
      if (!author) {
        author = post.querySelector('h2, h3, h4, strong')?.innerText?.trim() || 'Facebook';
      }

      const collectTexts = (selector, filterFn) =>
        [...post.querySelectorAll(selector)]
          .filter(isVisible)
          .map((el) => cleanSnippet(el.innerText))
          .filter((t, i, arr) => t.length > 10 && t !== 'Facebook' && (!filterFn || filterFn(t)) && arr.indexOf(t) === i);

      let parts = collectTexts('[data-ad-rendering-role="story_message"], [data-ad-preview="message"], [data-ad-comet-preview="message"]');
      if (!parts.length) {
        parts = collectTexts(
          '[data-ad-rendering-role="title"], [data-ad-rendering-role="description"]',
          (t) => !SKIP_TITLES.includes(t)
        );
      }
      if (!parts.length) {
        parts = collectTexts('[dir="auto"]');
      }
      const text = parts.join('\n\n');

      const linkEls = post.querySelectorAll(
        'a[href*="/posts/"], a[href*="/permalink/"], a[href*="story_fbid"], a[href*="/videos/"], a[href*="/reel/"], a[href*="/photo"], a[href*="/commerce/listing/"]'
      );
      let link = '';
      for (const a of linkEls) {
        const rawAttr = a.getAttribute('href') || '';
        if (rawAttr === '#' || rawAttr.startsWith('?')) continue;
        const cleaned = cleanPostUrl(a.href);
        if (cleaned) {
          link = cleaned;
          break;
        }
      }

      return { author, text, link };
    }
  };
})();
