(() => {
  window.FBPS = window.FBPS || {};

  const INTENT_WINDOW_MS = 1500;
  const PLAY_LABEL_RE = /odtwórz|wznów|play|resume|włącz dźwięk|unmute|video|wideo/i;
  const POST_ROOT_SEL = '[data-virtualized="false"], [role="dialog"], [role="article"]';
  const lastIntent = { time: 0, x: 0, y: 0, root: null, kind: '', isPlayBtn: false };

  const asElement = (node) => (node && node.nodeType === 1 ? node : node?.parentElement || null);

  const isPointNearRect = (x, y, rect, pad = 24) =>
    rect &&
    rect.width > 0 &&
    rect.height > 0 &&
    x >= rect.left - pad &&
    x <= rect.right + pad &&
    y >= rect.top - pad &&
    y <= rect.bottom + pad;

  const isPlayControlTarget = (node) => {
    const btn = asElement(node)?.closest?.('[role="button"], button');
    if (!btn) return false;
    const aria = btn.getAttribute?.('aria-label') || '';
    return PLAY_LABEL_RE.test(aria);
  };

  const findPlayerVideos = (target) => {
    let el = asElement(target);
    for (let i = 0; i < 12 && el; i++) {
      if (el === document.body || el.getAttribute?.('role') === 'main') break;
      if (el.querySelector?.('[data-ad-rendering-role="like_button"], [data-ad-rendering-role="story_message"]')) {
        break;
      }
      const vids = el.querySelectorAll ? [...el.querySelectorAll('video')] : [];
      if (vids.length) return vids;
      el = el.parentElement;
    }
    return [];
  };

  const allowVideo = (vid) => {
    if (vid?.dataset) vid.dataset.userAllowed = '1';
  };

  const matchesRecentUserIntent = (vid) => {
    if (!lastIntent.time || performance.now() - lastIntent.time > INTENT_WINDOW_MS) return false;
    if (lastIntent.kind === 'pointer') {
      if (isPointNearRect(lastIntent.x, lastIntent.y, vid.getBoundingClientRect(), 48)) return true;
      if (lastIntent.isPlayBtn && lastIntent.root?.contains?.(vid)) return true;
      if (vid.closest?.('[role="dialog"]')) return true;
      return false;
    }
    if (lastIntent.kind === 'key') {
      return !lastIntent.root || Boolean(lastIntent.root.contains?.(vid));
    }
    return false;
  };

  const onPointerIntent = (e) => {
    if (!e.isTrusted) return;
    const targetEl = asElement(e.target);
    if (targetEl?.closest?.('.fb-ps-speed')) return;

    const x = typeof e.clientX === 'number' ? e.clientX : -9999;
    const y = typeof e.clientY === 'number' ? e.clientY : -9999;
    const root = targetEl?.closest?.(POST_ROOT_SEL) || null;
    const isPlayBtn = isPlayControlTarget(targetEl);

    lastIntent.time = performance.now();
    lastIntent.x = x;
    lastIntent.y = y;
    lastIntent.root = root;
    lastIntent.kind = 'pointer';
    lastIntent.isPlayBtn = isPlayBtn;

    findPlayerVideos(targetEl).forEach(allowVideo);

    document.querySelectorAll('video').forEach((vid) => {
      if (isPointNearRect(x, y, vid.getBoundingClientRect(), 24)) {
        allowVideo(vid);
      } else if (isPlayBtn && root?.contains?.(vid)) {
        allowVideo(vid);
      }
    });
  };

  const onKeyIntent = (e) => {
    if (!e.isTrusted) return;
    if (![' ', 'k', 'K', 'Enter'].includes(e.key)) return;
    const active = asElement(document.activeElement);
    if (active && (['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName) || active.isContentEditable)) {
      return;
    }
    lastIntent.time = performance.now();
    lastIntent.root = active?.closest?.(POST_ROOT_SEL) || null;
    lastIntent.kind = 'key';
    lastIntent.isPlayBtn = false;

    findPlayerVideos(active).forEach(allowVideo);
  };

  document.addEventListener('pointerdown', onPointerIntent, true);
  document.addEventListener('click', onPointerIntent, true);
  document.addEventListener('keydown', onKeyIntent, true);

  window.FBPS.media = {
    cleanLinks: () => {
      document.querySelectorAll('a[href]:not([data-fb-clean])').forEach((a) => {
        a.dataset.fbClean = '1';
        try {
          let url = new URL(a.href);
          if (url.hostname === 'l.facebook.com' && url.searchParams.has('u')) {
            url = new URL(url.searchParams.get('u'));
          }
          if (url.searchParams.has('fbclid')) url.searchParams.delete('fbclid');
          if (url.href !== a.href) {
            a.href = url.href;
            a.addEventListener('click', (e) => e.stopImmediatePropagation(), true);
          }
        } catch {}
      });
    },

    processVideos: () => {
      document.querySelectorAll('video:not([data-fb-vid])').forEach((vid) => {
        if (vid.closest('a[href*="/stories/"]')) return;
        vid.dataset.fbVid = '1';

        if (matchesRecentUserIntent(vid)) {
          allowVideo(vid);
        } else {
          vid.autoplay = false;
          vid.pause();
        }

        const container = vid.parentElement;
        if (container) {
          if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
          if (!container.querySelector(':scope > .fb-ps-speed')) {
            const bar = document.createElement('div');
            bar.className = 'fb-ps-speed';
            [1, 1.5, 2].forEach((rate) => {
              const b = document.createElement('button');
              b.textContent = `${rate}x`;
              if (rate === 1) b.className = 'active';
              b.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                vid.playbackRate = rate;
                bar.querySelectorAll('button').forEach((x) => x.classList.remove('active'));
                b.classList.add('active');
              };
              bar.appendChild(b);
            });
            container.appendChild(bar);
          }
        }

        vid.addEventListener('play', () => {
          if (vid.dataset.userAllowed === '1') return;
          if (matchesRecentUserIntent(vid)) {
            allowVideo(vid);
            return;
          }
          vid.pause();
        });
      });
    }
  };
})();
