// Dainiki (दैनिकी) — IndexedDB local storage layer
// All data stays on the user's device. Balance is always calculated, never stored.

const DB_NAME = 'dainiki-db';
const DB_VERSION = 1;
const STORE_ENTRIES = 'entries';
const STORE_SETTINGS = 'settings';

export const DEFAULT_SETTINGS = {
  onboarded: false,
  lang: 'en',
  dateSystem: 'ad', // 'ad' or 'bs'
  useWesternDigits: false,
  fontSize: 'medium',
  currency: 'Rs',
  startingBalance: 0,
  startingBalanceDate: null,
  pinEnabled: false,
  pinHash: null,
  pinSalt: null,
  pinFailedAttempts: 0,
  pinLockoutUntil: 0
};

let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
        const entryStore = db.createObjectStore(STORE_ENTRIES, { keyPath: 'id' });
        entryStore.createIndex('date', 'date', { unique: false });
        entryStore.createIndex('createdAt', 'createdAt', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  return dbPromise;
}

/**
 * Ask the browser for persistent storage so data is less likely to be cleared (especially on iOS).
 */
export async function requestPersistentStorage() {
  if (navigator.storage && typeof navigator.storage.persist === 'function') {
    try {
      await navigator.storage.persist();
    } catch {
      // Ignore if the browser denies or does not support persistence
    }
  }
}

export async function getSettings() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SETTINGS, 'readonly');
    const store = tx.objectStore(STORE_SETTINGS);
    const req = store.getAll();
    req.onsuccess = () => {
      const merged = { ...DEFAULT_SETTINGS };
      for (const row of req.result || []) {
        merged[row.key] = row.value;
      }
      resolve(merged);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveSettings(partial) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SETTINGS, 'readwrite');
    const store = tx.objectStore(STORE_SETTINGS);
    for (const [key, value] of Object.entries(partial)) {
      store.put({ key, value });
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllEntries() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readonly');
    const store = tx.objectStore(STORE_ENTRIES);
    const req = store.getAll();
    req.onsuccess = () => {
      const list = (req.result || []).sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? 1 : -1;
        return (a.createdAt || '') < (b.createdAt || '') ? 1 : -1;
      });
      resolve(list);
    };
    req.onerror = () => reject(req.error);
  });
}

export function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `e-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export async function addEntry({ type, amount, note, date }) {
  const db = await openDB();
  const entry = {
    id: generateId(),
    type: type === 'income' ? 'income' : 'expense',
    amount: Math.round(Number(amount) * 100) / 100,
    note: String(note || '').trim(),
    date,
    createdAt: new Date().toISOString()
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    tx.objectStore(STORE_ENTRIES).put(entry);
    tx.oncomplete = () => resolve(entry);
    tx.onerror = () => reject(tx.error);
  });
}

export async function updateEntry(updated) {
  const db = await openDB();
  const clean = {
    ...updated,
    type: updated.type === 'income' ? 'income' : 'expense',
    amount: Math.round(Number(updated.amount) * 100) / 100,
    note: String(updated.note || '').trim()
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    tx.objectStore(STORE_ENTRIES).put(clean);
    tx.oncomplete = () => resolve(clean);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteEntry(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    tx.objectStore(STORE_ENTRIES).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function replaceAllData(newSettings, newEntries) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_ENTRIES, STORE_SETTINGS], 'readwrite');
    const entryStore = tx.objectStore(STORE_ENTRIES);
    const settingsStore = tx.objectStore(STORE_SETTINGS);

    entryStore.clear();
    settingsStore.clear();

    const safeSettings = { ...DEFAULT_SETTINGS, ...newSettings, onboarded: true };
    for (const [key, value] of Object.entries(safeSettings)) {
      settingsStore.put({ key, value });
    }

    for (const entry of newEntries) {
      entryStore.put(entry);
    }

    tx.oncomplete = () => resolve(safeSettings);
    tx.onerror = () => reject(tx.error);
  });
}

export async function wipeAllData() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_ENTRIES, STORE_SETTINGS], 'readwrite');
    tx.objectStore(STORE_ENTRIES).clear();
    tx.objectStore(STORE_SETTINGS).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Calculate live totals from entries and starting balance.
 */
export function calculateBalance(startingBalance, entries) {
  let income = 0;
  let expense = 0;
  for (const e of entries) {
    if (e.type === 'income') income += Number(e.amount) || 0;
    else expense += Number(e.amount) || 0;
  }
  return Math.round(((Number(startingBalance) || 0) + income - expense) * 100) / 100;
}

export function summarizeEntries(entries) {
  let income = 0;
  let expense = 0;
  for (const e of entries) {
    if (e.type === 'income') income += Number(e.amount) || 0;
    else expense += Number(e.amount) || 0;
  }
  income = Math.round(income * 100) / 100;
  expense = Math.round(expense * 100) / 100;
  return {
    income,
    expense,
    net: Math.round((income - expense) * 100) / 100
  };
}
