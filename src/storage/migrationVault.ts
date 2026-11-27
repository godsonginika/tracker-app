import { readLegacyState, LEGACY_STORAGE_KEY } from "./legacyStorage";

const DB_NAME = "tracker-migration-vault";
const DB_VERSION = 1;
const STORE_NAME = "snapshots";
const MAX_SNAPSHOTS = 5;

export interface LocalSafetySnapshot {
  id: string;
  sourceKey: string;
  capturedAt: number;
  checksum: string;
  payload: string;
  bytes: number;
}

let vaultStarted = false;
let debounceHandle: number | undefined;
let vaultPaused = false;
let captureInFlight: Promise<void> = Promise.resolve();

function checksum(text: string): string {
  // FNV-1a is used only for change detection, not for security or authentication.
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function openVault(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("capturedAt", "capturedAt", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open the local safety vault."));
    request.onblocked = () => reject(new Error("The local safety vault is blocked by another open Tracker tab."));
  });
}

async function captureLatestSnapshot(): Promise<void> {
  const read = readLegacyState();
  if (!read.ok) return;
  const db = await openVault();
  try {
    const stamp = Date.now();
    const digest = checksum(read.raw);
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const allRequest = store.getAll() as IDBRequest<LocalSafetySnapshot[]>;
      allRequest.onsuccess = () => {
        const existing = allRequest.result ?? [];
        const latest = existing.sort((a, b) => b.capturedAt - a.capturedAt)[0];
        if (latest?.checksum !== digest) {
          const record: LocalSafetySnapshot = {
            id: `snapshot-${stamp}`,
            sourceKey: LEGACY_STORAGE_KEY,
            capturedAt: stamp,
            checksum: digest,
            payload: read.raw,
            bytes: new TextEncoder().encode(read.raw).byteLength,
          };
          store.put(record);
          const keep = [record, ...existing].sort((a, b) => b.capturedAt - a.capturedAt).slice(0, MAX_SNAPSHOTS);
          const keepIds = new Set(keep.map((item) => item.id));
          existing.forEach((item) => { if (!keepIds.has(item.id)) store.delete(item.id); });
        }
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not write the local safety snapshot."));
      transaction.onabort = () => reject(transaction.error ?? new Error("The local safety snapshot was cancelled."));
    });
  } finally {
    db.close();
  }
}

function launchSnapshot(): void {
  if (vaultPaused) return;
  captureInFlight = captureLatestSnapshot().catch((error: unknown) => {
    console.warn("Tracker local safety snapshot could not be updated:", error);
    window.dispatchEvent(new CustomEvent("tracker:vault-warning"));
  });
}

/** Pause automatic snapshots while an explicit full-data erase is running. */
export function pauseMigrationVault(): void {
  vaultPaused = true;
  if (debounceHandle !== undefined) {
    window.clearTimeout(debounceHandle);
    debounceHandle = undefined;
  }
}

/** Resume snapshots after an erase is cancelled or rolled back. */
export function resumeMigrationVault(): void {
  vaultPaused = false;
  launchSnapshot();
}

/** Clear every same-device snapshot retained by the migration vault. */
export async function clearMigrationVault(): Promise<void> {
  pauseMigrationVault();
  await captureInFlight;
  if (!("indexedDB" in window)) return;
  const db = await openVault();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).clear();
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not clear local safety snapshots."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Clearing local safety snapshots was cancelled."));
  }).finally(() => db.close());
}

/**
 * Start the secondary same-device safety vault. Dexie holds the active ledger;
 * this vault continues capturing the LocalStorage recovery mirror and keeps up
 * to five recent snapshots on supported browsers.
 */
export function startMigrationVault(): void {
  if (vaultStarted) return;
  vaultStarted = true;
  launchSnapshot();
  window.addEventListener("tracker:data-saved", () => {
    if (vaultPaused) return;
    if (debounceHandle !== undefined) window.clearTimeout(debounceHandle);
    debounceHandle = window.setTimeout(() => {
      debounceHandle = undefined;
      launchSnapshot();
    }, 700);
  });
}
