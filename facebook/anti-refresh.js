(() => {
  Object.defineProperty(document, 'visibilityState', { get: () => 'visible', configurable: true });
  Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
  const stop = (e) => e.stopImmediatePropagation();
  ['visibilitychange', 'blur', 'focus'].forEach((ev) => {
    window.addEventListener(ev, stop, true);
    document.addEventListener(ev, stop, true);
  });
})();
