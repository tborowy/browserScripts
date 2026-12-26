(() => {
  const pageWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const pageDoc = pageWin.document;
  Object.defineProperty(pageDoc, 'visibilityState', { get: () => 'visible', configurable: true });
  Object.defineProperty(pageDoc, 'hidden', { get: () => false, configurable: true });
  const stop = (e) => e.stopImmediatePropagation();
  ['visibilitychange', 'blur', 'focus'].forEach((ev) => {
    pageWin.addEventListener(ev, stop, true);
    pageDoc.addEventListener(ev, stop, true);
  });
})();
