// Simple IndexedDB key/value wrapper used for offline-first local storage.
// Mirrors a minimal get/set interface so the rest of the app stays unchanged.

const DB_NAME = "kamfirouz-db";
const STORE_NAME = "kv";
const DB_VERSION = 1;

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const storage = {
  async get(key) {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => {
          if (req.result === undefined) resolve(null);
          else resolve({ key, value: req.result });
        };
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      // Fallback to localStorage if IndexedDB is unavailable (e.g. private mode)
      const v = localStorage.getItem(key);
      return v ? { key, value: v } : null;
    }
  },
  async set(key, value) {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(value, key);
        req.onsuccess = () => resolve({ key, value });
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      try {
        localStorage.setItem(key, value);
        return { key, value };
      } catch (e2) {
        console.error("storage set failed", e2);
        return null;
      }
    }
  },
};
