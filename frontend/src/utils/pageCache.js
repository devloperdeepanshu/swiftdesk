// Lightweight in-memory Stale-While-Revalidate cache for instant page switching.
// Scoped to the active auth session and cleared on login/logout so tenant data can never mix.

const store = new Map();
let activeOwnerKey = '';

function currentOwnerKey() {
  try {
    const token = localStorage.getItem('swiftdesk_token') || '';
    return token ? token.slice(-16) : '';
  } catch (e) {
    return '';
  }
}

function syncOwner() {
  const owner = currentOwnerKey();
  if (owner !== activeOwnerKey) {
    store.clear();
    activeOwnerKey = owner;
  }
}

export function getCached(key, maxAgeMs = 10 * 60 * 1000) {
  syncOwner();
  const entry = store.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.at > maxAgeMs) {
    store.delete(key);
    return undefined;
  }
  return entry.value;
}

export function setCached(key, value) {
  syncOwner();
  store.set(key, { value, at: Date.now() });
}

export function invalidateCache(prefix = '') {
  syncOwner();
  if (!prefix) {
    store.clear();
    return;
  }
  for (const k of Array.from(store.keys())) {
    if (k.startsWith(prefix)) store.delete(k);
  }
}

export function clearPageCache() {
  store.clear();
  activeOwnerKey = '';
}
