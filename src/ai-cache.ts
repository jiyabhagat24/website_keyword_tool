/** Saves finished AI work in this browser, so the same data is never paid for twice. */
const READS = "tbm-ai-reads-v1";
const LABELS = "tbm-ai-labels-v1";
const MAX_READS = 60;

function load<T>(key: string): Record<string, T> {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the page still works, it just cannot remember.
  }
}

export async function hashOf(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function getSavedRead<T>(facts: unknown): Promise<T | null> {
  const entry = load<{ at: string; read: T }>(READS)[await hashOf(facts)];
  return entry ? { ...entry.read, cachedAt: entry.at } : null;
}

export async function saveRead(facts: unknown, read: unknown) {
  const all = load<{ at: string; read: unknown }>(READS);
  all[await hashOf(facts)] = { at: new Date().toISOString(), read };
  const keep = Object.entries(all)
    .sort((a, b) => b[1].at.localeCompare(a[1].at))
    .slice(0, MAX_READS);
  save(READS, Object.fromEntries(keep));
}

const labelKey = (scope: string, keyword: string) => scope + "\u0001" + keyword;

// Labels live in IndexedDB: a real sheet has about 40,000 keywords, too many for localStorage.
function labelStore<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => void,
  result: T,
): Promise<T> {
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open(LABELS, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(LABELS);
      // Blocked storage: the page still works, it just cannot remember.
      open.onerror = () => resolve(result);
      open.onsuccess = () => {
        const db = open.result;
        const done = () => {
          db.close();
          resolve(result);
        };
        const transaction = db.transaction(LABELS, mode);
        transaction.oncomplete = done;
        transaction.onabort = done;
        work(transaction.objectStore(LABELS));
      };
    } catch {
      resolve(result);
    }
  });
}

export function getSavedLabels<T>(scope: string, keywords: string[]) {
  const found = new Map<string, T>();
  // Labels paid for before the move to IndexedDB are still honoured.
  const old = load<T>(LABELS);
  for (const keyword of keywords) {
    const hit = old[labelKey(scope, keyword)];
    if (hit) found.set(keyword, hit);
  }
  return labelStore(
    "readonly",
    (store) => {
      for (const keyword of keywords) {
        const request = store.get(labelKey(scope, keyword));
        request.onsuccess = () => {
          if (request.result) found.set(keyword, request.result as T);
        };
      }
    },
    found,
  );
}

export function saveLabels<T>(scope: string, labels: Map<string, T>) {
  return labelStore(
    "readwrite",
    (store) => {
      for (const [keyword, label] of labels)
        store.put(label, labelKey(scope, keyword));
    },
    undefined,
  );
}
