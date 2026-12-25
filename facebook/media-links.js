(() => {
  window.FBPS = window.FBPS || {};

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
        vid.autoplay = false;
        vid.pause();

        const container = vid.parentElement;
        if (container) {
          container.addEventListener('pointerdown', () => { vid.dataset.userAllowed = '1'; }, true);
          if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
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

        vid.addEventListener('play', () => {
          if (vid.dataset.userAllowed !== '1') vid.pause();
        });
      });
    }
  };
})();
