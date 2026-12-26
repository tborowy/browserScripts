(() => {
  window.FBPS = window.FBPS || {};
  const DB_NAME = 'FBPowerSuiteDB';
  const STORE = 'posts';
  const META_STORE = 'meta';

  const openDB = () => new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 5);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      const store = db.objectStoreNames.contains(STORE)
        ? e.target.transaction.objectStore(STORE)
        : db.createObjectStore(STORE, { keyPath: 'key' });
      if (!store.indexNames.contains('timestamp')) {
        store.createIndex('timestamp', 'timestamp', { unique: false });
      }
      if (!store.indexNames.contains('type')) {
        store.createIndex('type', 'type', { unique: false });
      }
      if (!store.indexNames.contains('type_timestamp')) {
        store.createIndex('type_timestamp', ['type', 'timestamp'], { unique: false });
      }
      if (!store.indexNames.contains('seenCount')) {
        store.createIndex('seenCount', 'seenCount', { unique: false });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  const opStore = async (storeName, mode, fn) => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const req = fn(tx.objectStore(storeName));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  };
  const op = (mode, fn) => opStore(STORE, mode, fn);

  const cursorQuery = async ({ type = 'all', beforeTimestamp = null, excludeKeys = null, limit = null, query = '' } = {}) => {
    const db = await openDB();
    const q = (query || '').trim().toLowerCase();
    const target = limit === null ? Infinity : limit + 1;
    const items = [];

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const store = tx.objectStore(STORE);
      const useTimestampIdx = type === 'all' || type === 'duplicates';
      const index = useTimestampIdx ? store.index('timestamp') : store.index('type_timestamp');
      const range = useTimestampIdx
        ? (beforeTimestamp ? IDBKeyRange.upperBound(beforeTimestamp, false) : null)
        : IDBKeyRange.bound([type, ''], [type, beforeTimestamp || '\uffff']);

      const req = index.openCursor(range, 'prev');
      req.onsuccess = (e) => {
        const cursor = e.target.result;
        if (!cursor) {
          resolve({ items, hasMore: false });
          return;
        }
        const val = cursor.value;
        const passDup = type !== 'duplicates' || (val.seenCount || 1) > 1;
        if (passDup && (!excludeKeys || !excludeKeys.has(val.key))) {
          const matched = !q || `${val.author || ''} ${val.text || ''} ${val.type || ''}`.toLowerCase().includes(q);
          if (matched) {
            items.push(val);
            if (items.length >= target) {
              resolve({ items: items.slice(0, limit), hasMore: true });
              return;
            }
          }
        }
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
    });
  };

  window.FBPS.db = {
    getAll: () => op('readonly', (s) => s.getAll()),
    get: (key) => op('readonly', (s) => s.get(key)),
    has: (key) => op('readonly', (s) => s.getKey(key)).then((k) => k !== undefined),
    put: (item) => op('readwrite', (s) => s.put(item)),
    del: (key) => op('readwrite', (s) => s.delete(key)),
    clear: () => op('readwrite', (s) => s.clear()),
    getMeta: (key) => opStore(META_STORE, 'readonly', (s) => s.get(key)).then((r) => r?.value),
    setMeta: (key, value) => opStore(META_STORE, 'readwrite', (s) => s.put({ key, value })),
    getCounts: async () => {
      const db = await openDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const store = tx.objectStore(STORE);
        const typeIdx = store.index('type');
        const seenIdx = store.index('seenCount');
        const counts = {
          total: 0, organic: 0, suggested: 0, ad: 0,
          dupPosts: 0, dupTotal: 0, dupOrganic: 0, dupSuggested: 0, dupAd: 0
        };

        store.count().onsuccess = (e) => { counts.total = e.target.result; };
        ['organic', 'suggested', 'ad'].forEach((t) => {
          typeIdx.count(IDBKeyRange.only(t)).onsuccess = (e) => { counts[t] = e.target.result; };
        });

        seenIdx.openCursor(IDBKeyRange.lowerBound(2)).onsuccess = (e) => {
          const cursor = e.target.result;
          if (!cursor) return;
          const val = cursor.value;
          const extra = Math.max(0, (val.seenCount || 1) - 1);
          if (extra > 0) {
            counts.dupPosts++;
            counts.dupTotal += extra;
            if (val.type === 'organic') counts.dupOrganic += extra;
            else if (val.type === 'suggested') counts.dupSuggested += extra;
            else if (val.type === 'ad') counts.dupAd += extra;
          }
          cursor.continue();
        };

        tx.oncomplete = () => resolve(counts);
        tx.onerror = () => reject(tx.error);
      });
    },
    getPage: (opts) => cursorQuery({ limit: 30, ...opts }),
    getAllFiltered: async (opts) => (await cursorQuery({ ...opts, limit: null })).items
  };
})();
