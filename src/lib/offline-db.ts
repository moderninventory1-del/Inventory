// src/lib/offline-db.ts
// Cross-browser IndexedDB offline database (works reliably in Safari iOS/macOS and Chrome Android/Desktop)
// Stores full public & admin inventory catalogs, sync metadata, and the last 10 opened items + their photos

import type { InventoryItem, PublicInventoryItem } from "@/types";
import { getOptimizedImageUrl } from "@/lib/utils";

const DB_NAME = "ModernElectronicsOfflineDB";
const DB_VERSION = 3;
export const MAX_OPENED_ITEMS = 10;
export const MAX_OFFLINE_ACTIVITIES = 50;
<<<<<<< HEAD
export const MAX_THUMBNAILS = 400;
export const MAX_THUMBNAIL_BYTES = 40 * 1024 * 1024;
const MAX_CONCURRENT_THUMB_SAVES = 2;
=======
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a

export interface BrandRecord {
  id: string;
  name: string;
}

export interface CategoryRecord {
  id: string;
  name: string;
}

export interface PublicSyncMeta {
  key: "publicSync";
  brands: BrandRecord[];
  categories: string[];
  lastSyncedAt: string;
  totalActive: number;
}

export interface AdminSyncMeta {
  key: "adminSync";
  brands: BrandRecord[];
  categories: CategoryRecord[];
  lastSyncedAt: string;
  totalCount: number;
}

export type SyncMetaRecord = PublicSyncMeta | AdminSyncMeta;

export interface OpenedItemRecord {
  key: string; // `${scope}:${id}`
  id: string;
  scope: "public" | "admin";
  item: PublicInventoryItem | InventoryItem;
  openedAt: number;
}

export interface StoredPhotoRecord {
  key: string; // `${itemId}:${variant}`
  itemId: string;
  variant: "front_detail" | "front_full" | "back_detail" | "back_full";
  url: string;
  // ArrayBuffer + mimeType avoids iOS Safari IndexedDB Blob serialization bugs
  buffer: ArrayBuffer;
  mimeType: string;
  savedAt: number;
}

export interface StoredThumbnailRecord {
  itemId: string;
  url: string;
  buffer: ArrayBuffer;
  mimeType: string;
  savedAt: number;
}

export type OfflineActivityAction =
  | "delete"
  | "restore"
  | "edit"
  | "not_sure_mark"
  | "not_sure_clear"
  | "not_sure_resolve_sold"
  | "not_sure_resolve_keep";

export type OfflineActivityStatus = "pending" | "syncing" | "synced" | "failed";

export interface OfflineActivityRecord {
  id: string;
  itemId: string;
  modelNumber: string;
  brandName: string;
  category: string;
  boxLocation?: string | null;
  action: OfflineActivityAction;
  summary: string;
  status: OfflineActivityStatus;
  errorMessage?: string | null;
  createdAt: number;
  syncedAt?: number | null;
  payload: Record<string, unknown>;
}

let dbPromise: Promise<IDBDatabase> | null = null;
let persistenceRequested = false;

function isIndexedDBAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

export async function requestPersistentStorage(): Promise<void> {
  if (persistenceRequested || typeof navigator === "undefined") return;
  persistenceRequested = true;
  try {
    if (navigator.storage?.persist) {
      await navigator.storage.persist();
    }
  } catch {
    // Ignore on browsers that deny or restrict persist()
  }
}

export function openOfflineDb(): Promise<IDBDatabase> {
  if (!isIndexedDBAvailable()) {
    return Promise.reject(new Error("IndexedDB unavailable"));
  }

  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains("publicItems")) {
          const publicStore = db.createObjectStore("publicItems", { keyPath: "id" });
          publicStore.createIndex("category", "category", { unique: false });
          publicStore.createIndex("brandId", "brandId", { unique: false });
          publicStore.createIndex("createdAt", "createdAt", { unique: false });
        }

        if (!db.objectStoreNames.contains("adminItems")) {
          const adminStore = db.createObjectStore("adminItems", { keyPath: "id" });
          adminStore.createIndex("category", "category", { unique: false });
          adminStore.createIndex("brandId", "brandId", { unique: false });
          adminStore.createIndex("isDeleted", "isDeleted", { unique: false });
          adminStore.createIndex("createdAt", "createdAt", { unique: false });
        }

        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta", { keyPath: "key" });
        }

        if (!db.objectStoreNames.contains("openedItems")) {
          const openedStore = db.createObjectStore("openedItems", { keyPath: "key" });
          openedStore.createIndex("openedAt", "openedAt", { unique: false });
          openedStore.createIndex("scope", "scope", { unique: false });
        }

        if (!db.objectStoreNames.contains("itemPhotos")) {
          const photoStore = db.createObjectStore("itemPhotos", { keyPath: "key" });
          photoStore.createIndex("itemId", "itemId", { unique: false });
        }

        if (!db.objectStoreNames.contains("itemThumbnails")) {
          db.createObjectStore("itemThumbnails", { keyPath: "itemId" });
        }

        if (!db.objectStoreNames.contains("offlineActivities")) {
          const actStore = db.createObjectStore("offlineActivities", { keyPath: "id" });
          actStore.createIndex("createdAt", "createdAt", { unique: false });
          actStore.createIndex("status", "status", { unique: false });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        requestPersistentStorage();
        resolve(db);
      };

      request.onerror = () => {
        dbPromise = null;
        reject(request.error || new Error("Failed to open IndexedDB"));
      };

      request.onblocked = () => {
        dbPromise = null;
      };
    } catch (err) {
      dbPromise = null;
      reject(err);
    }
  });

  return dbPromise;
}

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("Transaction aborted"));
  });
}

<<<<<<< HEAD
function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === "QuotaExceededError" ||
    e.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    e.code === 22
  );
}

async function pruneOldestThumbnails(
  targetMaxCount = MAX_THUMBNAILS,
  targetMaxBytes = MAX_THUMBNAIL_BYTES
): Promise<void> {
  if (!isIndexedDBAvailable()) return;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("itemThumbnails", "readwrite");
    const store = tx.objectStore("itemThumbnails");
    const all = (await idbRequest(store.getAll())) as StoredThumbnailRecord[];
    if (!Array.isArray(all) || all.length === 0) {
      await txDone(tx);
      return;
    }

    // Sort oldest first by savedAt
    all.sort((a, b) => (a.savedAt || 0) - (b.savedAt || 0));

    let totalBytes = all.reduce((sum, r) => sum + (r.buffer?.byteLength || 0), 0);
    let remainingCount = all.length;

    for (const rec of all) {
      if (remainingCount <= targetMaxCount && totalBytes <= targetMaxBytes) {
        break;
      }
      store.delete(rec.itemId);
      remainingCount -= 1;
      totalBytes -= rec.buffer?.byteLength || 0;
    }

    await txDone(tx);
  } catch {}
}

async function clearAllThumbnails(): Promise<void> {
  if (!isIndexedDBAvailable()) return;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("itemThumbnails", "readwrite");
    tx.objectStore("itemThumbnails").clear();
    await txDone(tx);
  } catch {}
}

async function checkStorageHeadroom(): Promise<void> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) return;
  try {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    if (quota > 0 && (usage / quota > 0.75 || quota - usage < MAX_THUMBNAIL_BYTES)) {
      await pruneOldestThumbnails(Math.floor(MAX_THUMBNAILS / 2), Math.floor(MAX_THUMBNAIL_BYTES / 2));
    }
  } catch {}
}

async function withQuotaRetry<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (err) {
    if (!isQuotaExceededError(err)) throw err;
    await pruneOldestThumbnails(Math.floor(MAX_THUMBNAILS / 2), Math.floor(MAX_THUMBNAIL_BYTES / 2));
    try {
      return await operation();
    } catch (err2) {
      if (!isQuotaExceededError(err2)) throw err2;
      await clearAllThumbnails();
      return await operation();
    }
  }
}

=======
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
// ─── Public Inventory Store Helpers ──────────────────────────────────────────

export async function getAllPublicItems(): Promise<PublicInventoryItem[]> {
  if (!isIndexedDBAvailable()) return [];
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("publicItems", "readonly");
    const items = await idbRequest(tx.objectStore("publicItems").getAll());
    return Array.isArray(items)
      ? (items as PublicInventoryItem[]).map((it) => ({
          ...it,
          modelNumber: (it.modelNumber || "").toUpperCase(),
        }))
      : [];
  } catch {
    return [];
  }
}

export async function getPublicItemById(id: string): Promise<PublicInventoryItem | null> {
  if (!isIndexedDBAvailable() || !id) return null;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("publicItems", "readonly");
    const item = (await idbRequest(tx.objectStore("publicItems").get(id))) as
      | PublicInventoryItem
      | undefined;
    return item ? { ...item, modelNumber: (item.modelNumber || "").toUpperCase() } : null;
  } catch {
    return null;
  }
}

export async function getPublicItemCount(): Promise<number> {
  if (!isIndexedDBAvailable()) return 0;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("publicItems", "readonly");
    return await idbRequest(tx.objectStore("publicItems").count());
  } catch {
    return 0;
  }
}

export async function getPublicSyncMeta(): Promise<PublicSyncMeta | null> {
  if (!isIndexedDBAvailable()) return null;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("meta", "readonly");
    const meta = await idbRequest(tx.objectStore("meta").get("publicSync"));
    return (meta as PublicSyncMeta) || null;
  } catch {
    return null;
  }
}

export async function replacePublicDatabase(
  items: PublicInventoryItem[],
  brands: BrandRecord[],
  categories: string[],
  lastSyncedAt: string
): Promise<void> {
  if (!isIndexedDBAvailable()) return;
<<<<<<< HEAD
  await withQuotaRetry(async () => {
    const db = await openOfflineDb();
    const tx = db.transaction(["publicItems", "meta"], "readwrite");
    const itemStore = tx.objectStore("publicItems");
    const metaStore = tx.objectStore("meta");

    itemStore.clear();
    for (const item of items) {
      itemStore.put(item);
    }

    const meta: PublicSyncMeta = {
      key: "publicSync",
      brands,
      categories,
      lastSyncedAt,
      totalActive: items.length,
    };
    metaStore.put(meta);
    await txDone(tx);
  });
=======
  const db = await openOfflineDb();
  const tx = db.transaction(["publicItems", "meta"], "readwrite");
  const itemStore = tx.objectStore("publicItems");
  const metaStore = tx.objectStore("meta");

  itemStore.clear();
  for (const item of items) {
    itemStore.put(item);
  }

  const meta: PublicSyncMeta = {
    key: "publicSync",
    brands,
    categories,
    lastSyncedAt,
    totalActive: items.length,
  };
  metaStore.put(meta);
  await txDone(tx);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
}

export async function applyPublicDelta(
  upsertedItems: PublicInventoryItem[],
  deletedIds: string[],
  brands: BrandRecord[],
  categories: string[],
  lastSyncedAt: string,
  totalActive: number
): Promise<void> {
  if (!isIndexedDBAvailable()) return;
<<<<<<< HEAD
  await withQuotaRetry(async () => {
    const db = await openOfflineDb();
    const tx = db.transaction(["publicItems", "meta", "itemThumbnails"], "readwrite");
    const itemStore = tx.objectStore("publicItems");
    const metaStore = tx.objectStore("meta");
    const thumbStore = tx.objectStore("itemThumbnails");

    for (const id of deletedIds) {
      itemStore.delete(id);
      thumbStore.delete(id);
    }
    for (const item of upsertedItems) {
      itemStore.put(item);
    }

    const meta: PublicSyncMeta = {
      key: "publicSync",
      brands,
      categories,
      lastSyncedAt,
      totalActive,
    };
    metaStore.put(meta);
    await txDone(tx);
  });
=======
  const db = await openOfflineDb();
  const tx = db.transaction(["publicItems", "meta", "itemThumbnails"], "readwrite");
  const itemStore = tx.objectStore("publicItems");
  const metaStore = tx.objectStore("meta");
  const thumbStore = tx.objectStore("itemThumbnails");

  for (const id of deletedIds) {
    itemStore.delete(id);
    thumbStore.delete(id);
  }
  for (const item of upsertedItems) {
    itemStore.put(item);
  }

  const meta: PublicSyncMeta = {
    key: "publicSync",
    brands,
    categories,
    lastSyncedAt,
    totalActive,
  };
  metaStore.put(meta);
  await txDone(tx);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
}

export async function seedPublicItemsIfEmpty(
  items: PublicInventoryItem[],
  brands: BrandRecord[],
  categories: string[]
): Promise<boolean> {
  if (!isIndexedDBAvailable() || items.length === 0) return false;
  try {
    const existingCount = await getPublicItemCount();
    if (existingCount > 0) return false;

    const db = await openOfflineDb();
    const tx = db.transaction(["publicItems", "meta"], "readwrite");
    const itemStore = tx.objectStore("publicItems");
    const metaStore = tx.objectStore("meta");

    for (const item of items) {
      itemStore.put(item);
    }

    const existingMeta = await idbRequest(metaStore.get("publicSync"));
    if (!existingMeta) {
      metaStore.put({
        key: "publicSync",
        brands,
        categories,
        lastSyncedAt: "", // Keep empty so full background sync still runs immediately
        totalActive: items.length,
      } satisfies PublicSyncMeta);
    }
    await txDone(tx);
    return true;
  } catch {
    return false;
  }
}

export async function mergeFreshPublicItems(
  items: PublicInventoryItem[],
  brands: BrandRecord[],
  categories: string[]
): Promise<void> {
  if (!isIndexedDBAvailable() || items.length === 0) return;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(["publicItems", "meta"], "readwrite");
    const itemStore = tx.objectStore("publicItems");
    for (const item of items) {
      itemStore.put(item);
    }
    const metaStore = tx.objectStore("meta");
    const existingMeta = (await idbRequest(metaStore.get("publicSync"))) as PublicSyncMeta | undefined;
    metaStore.put({
      key: "publicSync",
      brands: brands.length > 0 ? brands : existingMeta?.brands || [],
      categories: categories.length > 0 ? categories : existingMeta?.categories || [],
      lastSyncedAt: existingMeta?.lastSyncedAt || "",
      totalActive: existingMeta?.totalActive || items.length,
    } satisfies PublicSyncMeta);
    await txDone(tx);
  } catch {}
}

// ─── Admin Inventory Store Helpers ───────────────────────────────────────────

export async function getAllAdminItems(): Promise<InventoryItem[]> {
  if (!isIndexedDBAvailable()) return [];
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("adminItems", "readonly");
    const items = await idbRequest(tx.objectStore("adminItems").getAll());
    return Array.isArray(items)
      ? (items as InventoryItem[]).map((it) => ({
          ...it,
          modelNumber: (it.modelNumber || "").toUpperCase(),
        }))
      : [];
  } catch {
    return [];
  }
}

export async function getAdminItemById(id: string): Promise<InventoryItem | null> {
  if (!isIndexedDBAvailable() || !id) return null;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("adminItems", "readonly");
    const item = (await idbRequest(tx.objectStore("adminItems").get(id))) as
      | InventoryItem
      | undefined;
    return item ? { ...item, modelNumber: (item.modelNumber || "").toUpperCase() } : null;
  } catch {
    return null;
  }
}

export async function getAdminItemCount(): Promise<number> {
  if (!isIndexedDBAvailable()) return 0;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("adminItems", "readonly");
    return await idbRequest(tx.objectStore("adminItems").count());
  } catch {
    return 0;
  }
}

export async function getAdminSyncMeta(): Promise<AdminSyncMeta | null> {
  if (!isIndexedDBAvailable()) return null;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("meta", "readonly");
    const meta = await idbRequest(tx.objectStore("meta").get("adminSync"));
    return (meta as AdminSyncMeta) || null;
  } catch {
    return null;
  }
}

export async function replaceAdminDatabase(
  items: InventoryItem[],
  brands: BrandRecord[],
  categories: CategoryRecord[],
  lastSyncedAt: string
): Promise<void> {
  if (!isIndexedDBAvailable()) return;
<<<<<<< HEAD
  await withQuotaRetry(async () => {
    const db = await openOfflineDb();
    const tx = db.transaction(["adminItems", "meta"], "readwrite");
    const itemStore = tx.objectStore("adminItems");
    const metaStore = tx.objectStore("meta");

    itemStore.clear();
    for (const item of items) {
      itemStore.put(item);
    }

    const meta: AdminSyncMeta = {
      key: "adminSync",
      brands,
      categories,
      lastSyncedAt,
      totalCount: items.length,
    };
    metaStore.put(meta);
    await txDone(tx);
  });
=======
  const db = await openOfflineDb();
  const tx = db.transaction(["adminItems", "meta"], "readwrite");
  const itemStore = tx.objectStore("adminItems");
  const metaStore = tx.objectStore("meta");

  itemStore.clear();
  for (const item of items) {
    itemStore.put(item);
  }

  const meta: AdminSyncMeta = {
    key: "adminSync",
    brands,
    categories,
    lastSyncedAt,
    totalCount: items.length,
  };
  metaStore.put(meta);
  await txDone(tx);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
}

export async function applyAdminDelta(
  upsertedItems: InventoryItem[],
  brands: BrandRecord[],
  categories: CategoryRecord[],
  lastSyncedAt: string,
  totalCount: number
): Promise<void> {
  if (!isIndexedDBAvailable()) return;
<<<<<<< HEAD
  await withQuotaRetry(async () => {
    const db = await openOfflineDb();
    const tx = db.transaction(["adminItems", "meta"], "readwrite");
    const itemStore = tx.objectStore("adminItems");
    const metaStore = tx.objectStore("meta");

    for (const item of upsertedItems) {
      itemStore.put(item);
    }

    const meta: AdminSyncMeta = {
      key: "adminSync",
      brands,
      categories,
      lastSyncedAt,
      totalCount,
    };
    metaStore.put(meta);
    await txDone(tx);
  });
=======
  const db = await openOfflineDb();
  const tx = db.transaction(["adminItems", "meta"], "readwrite");
  const itemStore = tx.objectStore("adminItems");
  const metaStore = tx.objectStore("meta");

  for (const item of upsertedItems) {
    itemStore.put(item);
  }

  const meta: AdminSyncMeta = {
    key: "adminSync",
    brands,
    categories,
    lastSyncedAt,
    totalCount,
  };
  metaStore.put(meta);
  await txDone(tx);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
}

export async function seedAdminItemsIfEmpty(
  items: InventoryItem[],
  brands: BrandRecord[],
  categories: CategoryRecord[]
): Promise<boolean> {
  if (!isIndexedDBAvailable() || items.length === 0) return false;
  try {
    const existingCount = await getAdminItemCount();
    if (existingCount > 0) return false;

    const db = await openOfflineDb();
    const tx = db.transaction(["adminItems", "meta"], "readwrite");
    const itemStore = tx.objectStore("adminItems");
    const metaStore = tx.objectStore("meta");

    for (const item of items) {
      itemStore.put(item);
    }

    const existingMeta = await idbRequest(metaStore.get("adminSync"));
    if (!existingMeta) {
      metaStore.put({
        key: "adminSync",
        brands,
        categories,
        lastSyncedAt: "",
        totalCount: items.length,
      } satisfies AdminSyncMeta);
    }
    await txDone(tx);
    return true;
  } catch {
    return false;
  }
}

export async function mergeFreshAdminItems(
  items: InventoryItem[],
  brands: BrandRecord[],
  categories: CategoryRecord[]
): Promise<void> {
  if (!isIndexedDBAvailable() || items.length === 0) return;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(["adminItems", "meta", "offlineActivities"], "readwrite");
    const activities = (await idbRequest(
      tx.objectStore("offlineActivities").getAll()
    )) as OfflineActivityRecord[];
    const pendingItemIds = new Set(
      activities
        .filter((a) => a.status === "pending" || a.status === "syncing")
        .map((a) => a.itemId)
    );

    const itemStore = tx.objectStore("adminItems");
    for (const item of items) {
      if (!pendingItemIds.has(item.id)) {
        itemStore.put(item);
      }
    }

    const metaStore = tx.objectStore("meta");
    const existingMeta = (await idbRequest(metaStore.get("adminSync"))) as AdminSyncMeta | undefined;
    metaStore.put({
      key: "adminSync",
      brands: brands.length > 0 ? brands : existingMeta?.brands || [],
      categories: categories.length > 0 ? categories : existingMeta?.categories || [],
      lastSyncedAt: existingMeta?.lastSyncedAt || "",
      totalCount: existingMeta?.totalCount || items.length,
    } satisfies AdminSyncMeta);
    await txDone(tx);
  } catch {}
}

export async function markAdminItemDeletedLocally(id: string): Promise<void> {
  if (!isIndexedDBAvailable() || !id) return;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(["adminItems", "publicItems"], "readwrite");
    const adminStore = tx.objectStore("adminItems");
    const publicStore = tx.objectStore("publicItems");

    const existing = (await idbRequest(adminStore.get(id))) as InventoryItem | undefined;
    if (existing) {
      adminStore.put({
        ...existing,
        isDeleted: true,
        deletedAt: new Date(),
        updatedAt: new Date(),
      });
    }
    publicStore.delete(id);
    await txDone(tx);
  } catch {}
}

export async function clearAdminOfflineDatabase(): Promise<void> {
  if (!isIndexedDBAvailable()) return;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(["adminItems", "meta", "openedItems"], "readwrite");
    tx.objectStore("adminItems").clear();
    tx.objectStore("meta").delete("adminSync");

    // Also remove admin-scoped openedItems entries
    const openedStore = tx.objectStore("openedItems");
    const allOpened = (await idbRequest(openedStore.getAll())) as OpenedItemRecord[];
    for (const entry of allOpened) {
      if (entry.scope === "admin") {
        openedStore.delete(entry.key);
      }
    }
    await txDone(tx);
  } catch {}
}

// ─── Last 10 Opened Items + Photo Blob Storage ───────────────────────────────

async function fetchImageAsArrayBuffer(
  url: string
): Promise<{ buffer: ArrayBuffer; mimeType: string } | null> {
  if (!url || typeof fetch === "undefined") return null;
  try {
    // Check Service Worker / browser Cache Storage first for 0-network read
    if (typeof window !== "undefined" && "caches" in window) {
      try {
        const cached = await window.caches.match(url);
        if (cached && cached.ok && cached.type !== "opaque") {
          const buffer = await cached.arrayBuffer();
          if (buffer && buffer.byteLength > 0) {
            return {
              buffer,
              mimeType: cached.headers.get("content-type") || "image/jpeg",
            };
          }
        }
      } catch {}
    }

    const res = await fetch(url, { mode: "cors", cache: "default" });
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    if (!buffer || buffer.byteLength === 0) return null;
    const mimeType = res.headers.get("content-type") || "image/jpeg";
    return { buffer, mimeType };
  } catch {
    return null;
  }
}

/**
 * Records an opened spare part (public or admin) and keeps strictly the last 10
 * opened items per scope, along with their cached photo binary buffers in IndexedDB.
 * Notifies the Service Worker to cache the item's view page and keep the last 10 pages.
 */
export async function recordOpenedItem(
  scope: "public" | "admin",
  item: PublicInventoryItem | InventoryItem
): Promise<void> {
  if (!isIndexedDBAvailable() || !item?.id) return;

  try {
    const db = await openOfflineDb();
    const key = `${scope}:${item.id}`;
    const now = Date.now();
    const isOnline = typeof navigator === "undefined" || navigator.onLine;

    // 1. Upsert into openedItems and prune oldest beyond MAX_OPENED_ITEMS (10)
    const tx = db.transaction("openedItems", "readwrite");
    const store = tx.objectStore("openedItems");

    // When offline, do NOT add new uncached items or evict existing photo-cached items
    if (!isOnline) {
      const existing = (await idbRequest(store.get(key))) as OpenedItemRecord | undefined;
      if (existing) {
        store.put({ ...existing, item, openedAt: now });
        await txDone(tx);
      }
      return;
    }

    const record: OpenedItemRecord = {
      key,
      id: item.id,
      scope,
      item,
      openedAt: now,
    };
    store.put(record);

    const allRecords = (await idbRequest(store.getAll())) as OpenedItemRecord[];
    const scoped = allRecords
      .filter((r) => r.scope === scope)
      .sort((a, b) => b.openedAt - a.openedAt);

    const keepIds = new Set(scoped.slice(0, MAX_OPENED_ITEMS).map((r) => r.id));
    const toRemove = scoped.slice(MAX_OPENED_ITEMS);

    for (const old of toRemove) {
      store.delete(old.key);
    }
    await txDone(tx);

    // Collect all item IDs still kept across both scopes so shared photo cache doesn't delete active items
    const allKeptIds = new Set<string>(keepIds);
    for (const r of allRecords) {
      if (r.scope !== scope) {
        allKeptIds.add(r.id);
      }
    }

    // 2. Prune photos belonging to evicted items
    await pruneUnreferencedPhotos(allKeptIds);

    // 3. Download and persist front & back photos into IndexedDB itemPhotos (when online)
    const frontDetailUrl = getOptimizedImageUrl(item.frontImage, {
      width: 800,
      quality: "auto:good",
    });
    const backDetailUrl = item.backImage
      ? getOptimizedImageUrl(item.backImage, { width: 800, quality: "auto:good" })
      : null;

    const imageUrlsToCache: string[] = [];
    if (frontDetailUrl) imageUrlsToCache.push(frontDetailUrl);
    if (item.frontImage && item.frontImage !== frontDetailUrl) {
      imageUrlsToCache.push(item.frontImage);
    }
    if (backDetailUrl) imageUrlsToCache.push(backDetailUrl);
    if (item.backImage && item.backImage !== backDetailUrl) {
      imageUrlsToCache.push(item.backImage);
    }

    // Collect all HD image URLs for the 10 kept items in this scope so SW prunes older HD images
    const keepImageUrls: string[] = [];
    for (const kept of scoped.slice(0, MAX_OPENED_ITEMS)) {
      const kItem = kept.item;
      const fDetail = getOptimizedImageUrl(kItem.frontImage, {
        width: 800,
        quality: "auto:good",
      });
      if (fDetail) keepImageUrls.push(fDetail);
      if (kItem.frontImage && kItem.frontImage !== fDetail) {
        keepImageUrls.push(kItem.frontImage);
      }
      if (kItem.backImage) {
        const bDetail = getOptimizedImageUrl(kItem.backImage, {
          width: 800,
          quality: "auto:good",
        });
        if (bDetail) keepImageUrls.push(bDetail);
        if (kItem.backImage !== bDetail) {
          keepImageUrls.push(kItem.backImage);
        }
      }
    }

    // Tell Service Worker to retain page & photos ONLY for the kept 10 items
    notifyServiceWorkerOpenedItem(
      scope,
      item.id,
      Array.from(keepIds),
      imageUrlsToCache,
      keepImageUrls
    );

    // Fetch and store photo bytes in IndexedDB when online
    if (typeof navigator === "undefined" || navigator.onLine) {
      const variantsToSave: Array<{
        variant: StoredPhotoRecord["variant"];
        url: string;
      }> = [];

<<<<<<< HEAD
      const frontFullUrl = getOptimizedImageUrl(item.frontImage, {
        width: 1400,
        quality: "auto:good",
      });
      const backFullUrl = item.backImage
        ? getOptimizedImageUrl(item.backImage, { width: 1400, quality: "auto:good" })
        : null;

      if (frontDetailUrl) {
        variantsToSave.push({ variant: "front_detail", url: frontDetailUrl });
      }
      if (frontFullUrl) {
        variantsToSave.push({ variant: "front_full", url: frontFullUrl });
=======
      if (frontDetailUrl) {
        variantsToSave.push({ variant: "front_detail", url: frontDetailUrl });
      }
      if (item.frontImage) {
        variantsToSave.push({ variant: "front_full", url: item.frontImage });
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
      }
      if (backDetailUrl) {
        variantsToSave.push({ variant: "back_detail", url: backDetailUrl });
      }
<<<<<<< HEAD
      if (backFullUrl) {
        variantsToSave.push({ variant: "back_full", url: backFullUrl });
=======
      if (item.backImage) {
        variantsToSave.push({ variant: "back_full", url: item.backImage });
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
      }

      // Check which variants aren't already cached with the same URL
      const existingPhotos = await getPhotosForItem(item.id);
      const existingByVariant = new Map(existingPhotos.map((p) => [p.variant, p]));

      await Promise.all(
        variantsToSave.map(async ({ variant, url }) => {
          const existing = existingByVariant.get(variant);
          if (existing && existing.url === url && existing.buffer?.byteLength > 0) {
            return;
          }
          const fetched = await fetchImageAsArrayBuffer(url);
          if (!fetched) return;

<<<<<<< HEAD
          await withQuotaRetry(async () => {
            const db2 = await openOfflineDb();
            const photoTx = db2.transaction("itemPhotos", "readwrite");
            photoTx.objectStore("itemPhotos").put({
              key: `${item.id}:${variant}`,
              itemId: item.id,
              variant,
              url,
              buffer: fetched.buffer,
              mimeType: fetched.mimeType,
              savedAt: Date.now(),
            } satisfies StoredPhotoRecord);
            await txDone(photoTx);
          });
=======
          const db2 = await openOfflineDb();
          const photoTx = db2.transaction("itemPhotos", "readwrite");
          photoTx.objectStore("itemPhotos").put({
            key: `${item.id}:${variant}`,
            itemId: item.id,
            variant,
            url,
            buffer: fetched.buffer,
            mimeType: fetched.mimeType,
            savedAt: Date.now(),
          } satisfies StoredPhotoRecord);
          await txDone(photoTx);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
        })
      );
    }
  } catch (err) {
    console.debug("[OfflineDB] recordOpenedItem failed:", err);
  }
}

async function pruneUnreferencedPhotos(keepIds: Set<string>): Promise<void> {
  if (!isIndexedDBAvailable()) return;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("itemPhotos", "readwrite");
    const store = tx.objectStore("itemPhotos");
    const allPhotos = (await idbRequest(store.getAll())) as StoredPhotoRecord[];
    for (const p of allPhotos) {
      if (!keepIds.has(p.itemId)) {
        store.delete(p.key);
      }
    }
    await txDone(tx);
  } catch {}
}

export async function getOpenedItems(
  scope: "public" | "admin"
): Promise<OpenedItemRecord[]> {
  if (!isIndexedDBAvailable()) return [];
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("openedItems", "readonly");
    const all = (await idbRequest(tx.objectStore("openedItems").getAll())) as OpenedItemRecord[];
    return all
      .filter((r) => r.scope === scope)
      .sort((a, b) => b.openedAt - a.openedAt)
      .slice(0, MAX_OPENED_ITEMS);
  } catch {
    return [];
  }
}

export async function getOpenedItemById(
  scope: "public" | "admin",
  id: string
): Promise<PublicInventoryItem | InventoryItem | null> {
  if (!isIndexedDBAvailable() || !id) return null;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("openedItems", "readonly");
    const rec = (await idbRequest(
      tx.objectStore("openedItems").get(`${scope}:${id}`)
    )) as OpenedItemRecord | undefined;
    return rec?.item ?? null;
  } catch {
    return null;
  }
}

export async function getPhotosForItem(itemId: string): Promise<StoredPhotoRecord[]> {
  if (!isIndexedDBAvailable() || !itemId) return [];
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("itemPhotos", "readonly");
    const index = tx.objectStore("itemPhotos").index("itemId");
    const rows = (await idbRequest(index.getAll(itemId))) as StoredPhotoRecord[];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

/**
 * Returns temporary Object URLs for an item's cached photos stored in IndexedDB.
 * Caller must revoke the returned URLs on unmount via URL.revokeObjectURL().
 */
export async function getOfflinePhotoObjectUrls(itemId: string): Promise<{
  frontDetailUrl?: string;
  frontFullUrl?: string;
  backDetailUrl?: string;
  backFullUrl?: string;
  revokeAll: () => void;
}> {
  const createdUrls: string[] = [];
  const revokeAll = () => {
    for (const u of createdUrls) {
      try {
        URL.revokeObjectURL(u);
      } catch {}
    }
  };

  if (!isIndexedDBAvailable() || !itemId || typeof URL === "undefined") {
    return { revokeAll };
  }

  try {
    const photos = await getPhotosForItem(itemId);
    const result: {
      frontDetailUrl?: string;
      frontFullUrl?: string;
      backDetailUrl?: string;
      backFullUrl?: string;
    } = {};

    for (const p of photos) {
      if (!p.buffer || p.buffer.byteLength === 0) continue;
      const blob = new Blob([p.buffer], { type: p.mimeType || "image/jpeg" });
      const objUrl = URL.createObjectURL(blob);
      createdUrls.push(objUrl);

      if (p.variant === "front_detail") result.frontDetailUrl = objUrl;
      else if (p.variant === "front_full") result.frontFullUrl = objUrl;
      else if (p.variant === "back_detail") result.backDetailUrl = objUrl;
      else if (p.variant === "back_full") result.backFullUrl = objUrl;
    }

    return { ...result, revokeAll };
  } catch {
    revokeAll();
    return { revokeAll };
  }
}

function notifyServiceWorkerOpenedItem(
  scope: "public" | "admin",
  id: string,
  keepIds: string[],
  imageUrls: string[],
  keepImageUrls: string[]
) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  const pagePrefix = scope === "admin" ? "/admin/inventory/" : "/item/";
  const pageUrl = `${pagePrefix}${id}`;
  const keepUrls = keepIds.map((keptId) => `${pagePrefix}${keptId}`);

  const sendMessage = (worker: ServiceWorker | null | undefined) => {
    if (!worker) return;
    try {
      worker.postMessage({
        type: "CACHE_OPENED_ITEM",
        scope,
        id,
        pageUrl,
        keepUrls,
        imageUrls,
        keepImageUrls,
        maxOpened: MAX_OPENED_ITEMS,
      });
    } catch {}
  };

  if (navigator.serviceWorker.controller) {
    sendMessage(navigator.serviceWorker.controller);
  } else {
    navigator.serviceWorker.ready
      .then((reg) => sendMessage(reg.active))
      .catch(() => {});
  }
}

/**
 * Returns the Set of public item IDs that currently have stored offline photos
 * in IndexedDB (strictly capped to the 10 saved openedItems).
 */
export async function getSavedPublicPhotoIds(): Promise<Set<string>> {
  const result = new Set<string>();
  if (!isIndexedDBAvailable()) return result;
  try {
    const opened = await getOpenedItems("public");
    if (opened.length === 0) return result;
    const db = await openOfflineDb();
    const tx = db.transaction("itemPhotos", "readonly");
    const allPhotos = (await idbRequest(tx.objectStore("itemPhotos").getAll())) as StoredPhotoRecord[];
    const photoItemIds = new Set(
      allPhotos
        .filter((p) => p.buffer && p.buffer.byteLength > 0)
        .map((p) => p.itemId)
    );
    for (const rec of opened) {
      if (photoItemIds.has(rec.id)) {
        result.add(rec.id);
      }
    }
  } catch {}
  return result;
}

/**
 * Pre-warms up to 10 latest public items with their photos if fewer than 10
 * items are currently saved offline and the device is online.
 */
export async function ensureInitialTop10Cached(
  items: PublicInventoryItem[]
): Promise<void> {
  if (
    !isIndexedDBAvailable() ||
    (typeof navigator !== "undefined" && !navigator.onLine) ||
    items.length === 0
  ) {
    return;
  }
  try {
    const existing = await getOpenedItems("public");
    if (existing.length >= MAX_OPENED_ITEMS) return;

    const existingIds = new Set(existing.map((r) => r.id));
    const needed = MAX_OPENED_ITEMS - existing.length;
    const candidates = items
      .filter((item) => !existingIds.has(item.id))
      .slice(0, needed);

    // Process in small batches of 2 so we don't congest the network
    for (let i = 0; i < candidates.length; i += 2) {
      if (typeof navigator !== "undefined" && !navigator.onLine) break;
      const batch = candidates.slice(i, i + 2);
      await Promise.all(batch.map((item) => recordOpenedItem("public", item)));
    }
  } catch {}
}

<<<<<<< HEAD
// ─── Bounded LRU Card Thumbnails (Capped & Quota-Safe) ─────────────────────

const inFlightThumbSaves = new Set<string>();
let activeThumbSaves = 0;

/**
 * Persists an accessed product card thumbnail into IndexedDB `itemThumbnails`
 * with strict LRU eviction (MAX_THUMBNAILS / MAX_THUMBNAIL_BYTES) and quota-retry protection.
=======
// ─── Unlimited Accessed Card Thumbnails (Never Pruned by 10-Item Limit) ─────

const inFlightThumbSaves = new Set<string>();

/**
 * Persists an accessed product card thumbnail (w=500) into IndexedDB `itemThumbnails`.
 * Deduplicated and uses cache: "force-cache" so it reads from browser/SW cache with 0 extra network cost.
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
 */
export async function saveItemThumbnail(
  itemId: string,
  thumbUrl: string
): Promise<void> {
  if (
    !isIndexedDBAvailable() ||
    !itemId ||
    !thumbUrl ||
    (typeof navigator !== "undefined" && !navigator.onLine) ||
<<<<<<< HEAD
    inFlightThumbSaves.has(itemId) ||
    activeThumbSaves >= MAX_CONCURRENT_THUMB_SAVES
=======
    inFlightThumbSaves.has(itemId)
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
  ) {
    return;
  }

  inFlightThumbSaves.add(itemId);
<<<<<<< HEAD
  activeThumbSaves += 1;
=======
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
  try {
    const db = await openOfflineDb();
    const readTx = db.transaction("itemThumbnails", "readonly");
    const existing = (await idbRequest(
      readTx.objectStore("itemThumbnails").get(itemId)
    )) as StoredThumbnailRecord | undefined;

    if (existing && existing.url === thumbUrl && existing.buffer?.byteLength > 0) {
      return;
    }

<<<<<<< HEAD
    await checkStorageHeadroom();

    const fetched = await fetchImageAsArrayBuffer(thumbUrl);
    if (!fetched) return;

    await pruneOldestThumbnails(MAX_THUMBNAILS - 1, MAX_THUMBNAIL_BYTES);

    await withQuotaRetry(async () => {
      const db2 = await openOfflineDb();
      const writeTx = db2.transaction("itemThumbnails", "readwrite");
      writeTx.objectStore("itemThumbnails").put({
        itemId,
        url: thumbUrl,
        buffer: fetched.buffer,
        mimeType: fetched.mimeType,
        savedAt: Date.now(),
      } satisfies StoredThumbnailRecord);
      await txDone(writeTx);
    });
  } catch {
    // Ignore transient / quota errors
  } finally {
    activeThumbSaves = Math.max(0, activeThumbSaves - 1);
=======
    const fetched = await fetchImageAsArrayBuffer(thumbUrl);
    if (!fetched) return;

    const db2 = await openOfflineDb();
    const writeTx = db2.transaction("itemThumbnails", "readwrite");
    writeTx.objectStore("itemThumbnails").put({
      itemId,
      url: thumbUrl,
      buffer: fetched.buffer,
      mimeType: fetched.mimeType,
      savedAt: Date.now(),
    } satisfies StoredThumbnailRecord);
    await txDone(writeTx);
  } catch {
    // Ignore transient errors
  } finally {
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
    inFlightThumbSaves.delete(itemId);
  }
}

/**
 * Fast key-only lookup returning all item IDs that have a stored thumbnail in IndexedDB.
 */
export async function getSavedThumbnailIds(): Promise<Set<string>> {
  const result = new Set<string>();
  if (!isIndexedDBAvailable()) return result;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("itemThumbnails", "readonly");
    const keys = await idbRequest(tx.objectStore("itemThumbnails").getAllKeys());
    if (Array.isArray(keys)) {
      for (const k of keys) {
        if (typeof k === "string") result.add(k);
      }
    }
  } catch {}
  return result;
}

/**
 * Returns a temporary Object URL for an item's stored card thumbnail in IndexedDB.
 */
export async function getOfflineThumbnailObjectUrl(itemId: string): Promise<{
  url: string | null;
  revoke: () => void;
}> {
  let createdUrl: string | null = null;
  const revoke = () => {
    if (createdUrl) {
      try {
        URL.revokeObjectURL(createdUrl);
      } catch {}
      createdUrl = null;
    }
  };

  if (!isIndexedDBAvailable() || !itemId || typeof URL === "undefined") {
    return { url: null, revoke };
  }

  try {
    const db = await openOfflineDb();
    const tx = db.transaction("itemThumbnails", "readonly");
    const rec = (await idbRequest(
      tx.objectStore("itemThumbnails").get(itemId)
    )) as StoredThumbnailRecord | undefined;

    if (!rec?.buffer || rec.buffer.byteLength === 0) {
      return { url: null, revoke };
    }

    const blob = new Blob([rec.buffer], { type: rec.mimeType || "image/jpeg" });
    createdUrl = URL.createObjectURL(blob);
<<<<<<< HEAD

    // Touch savedAt asynchronously for LRU freshness
    try {
      const touchTx = db.transaction("itemThumbnails", "readwrite");
      touchTx.objectStore("itemThumbnails").put({
        ...rec,
        savedAt: Date.now(),
      } satisfies StoredThumbnailRecord);
    } catch {}

=======
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
    return { url: createdUrl, revoke };
  } catch {
    revoke();
    return { url: null, revoke };
  }
}

// ─── Admin Offline Activities & Outbox Queue (Unlimited Pending Queue) ─────────

export async function enqueueOfflineActivity(
  entry: Omit<OfflineActivityRecord, "id" | "status" | "createdAt" | "syncedAt">
): Promise<OfflineActivityRecord | null> {
  if (!isIndexedDBAvailable()) return null;
  try {
    const db = await openOfflineDb();
    const record: OfflineActivityRecord = {
      ...entry,
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      status: "pending",
      createdAt: Date.now(),
      syncedAt: null,
    };

    const tx = db.transaction("offlineActivities", "readwrite");
    const store = tx.objectStore("offlineActivities");
    store.put(record);

    await txDone(tx);
    return record;
  } catch {
    return null;
  }
}

export async function getOfflineActivities(
  limit?: number
): Promise<OfflineActivityRecord[]> {
  if (!isIndexedDBAvailable()) return [];
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("offlineActivities", "readonly");
    const all = (await idbRequest(
      tx.objectStore("offlineActivities").getAll()
    )) as OfflineActivityRecord[];
    const pendingList = all
      .filter((a) => a.status !== "synced")
      .sort((a, b) => b.createdAt - a.createdAt);
    return typeof limit === "number" ? pendingList.slice(0, limit) : pendingList;
  } catch {
    return [];
  }
}

export async function getPendingOfflineActivities(): Promise<OfflineActivityRecord[]> {
  if (!isIndexedDBAvailable()) return [];
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("offlineActivities", "readonly");
    const all = (await idbRequest(
      tx.objectStore("offlineActivities").getAll()
    )) as OfflineActivityRecord[];
    return all
      .filter((a) => a.status === "pending" || a.status === "syncing")
      .sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

export async function updateOfflineActivityStatus(
  id: string,
  status: OfflineActivityStatus,
  extra?: { errorMessage?: string | null; syncedAt?: number | null }
): Promise<void> {
  if (!isIndexedDBAvailable() || !id) return;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("offlineActivities", "readwrite");
    const store = tx.objectStore("offlineActivities");
    const existing = (await idbRequest(store.get(id))) as OfflineActivityRecord | undefined;
    if (existing) {
      if (status === "synced") {
        // Remove completed tasks so only pending/processing/failed tasks remain
        store.delete(id);
      } else {
        store.put({
          ...existing,
          status,
          ...(extra?.errorMessage !== undefined ? { errorMessage: extra.errorMessage } : {}),
          ...(extra?.syncedAt !== undefined ? { syncedAt: extra.syncedAt } : {}),
        });
      }
    }
    await txDone(tx);
  } catch {}
}

export async function retryOfflineActivity(id: string): Promise<void> {
  await updateOfflineActivityStatus(id, "pending", { errorMessage: null });
}

export async function upsertAdminItemLocally(item: InventoryItem): Promise<void> {
  if (!isIndexedDBAvailable() || !item?.id) return;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(["adminItems", "publicItems"], "readwrite");
    tx.objectStore("adminItems").put(item);
    if (item.isDeleted) {
      tx.objectStore("publicItems").delete(item.id);
    } else {
      tx.objectStore("publicItems").put({
        id: item.id,
        modelNumber: item.modelNumber,
        brandId: item.brandId,
        brand: item.brand,
        category: item.category,
        description: item.description,
        frontImage: item.frontImage,
        backImage: item.backImage,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      } satisfies PublicInventoryItem);
    }
    await txDone(tx);
  } catch {}
}

export async function applyLocalAdminRestore(id: string): Promise<void> {
  if (!isIndexedDBAvailable() || !id) return;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("adminItems", "readwrite");
    const store = tx.objectStore("adminItems");
    const existing = (await idbRequest(store.get(id))) as InventoryItem | undefined;
    if (existing) {
      store.put({
        ...existing,
        isDeleted: false,
        deletedAt: null,
        updatedAt: new Date(),
      });
    }
    await txDone(tx);
  } catch {}
}

export async function applyLocalAdminNotSure(
  id: string,
  isNotSure: boolean,
  remarks?: string | null
): Promise<void> {
  if (!isIndexedDBAvailable() || !id) return;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction("adminItems", "readwrite");
    const store = tx.objectStore("adminItems");
    const existing = (await idbRequest(store.get(id))) as InventoryItem | undefined;
    if (existing) {
      store.put({
        ...existing,
        isNotSure,
        notSureAt: isNotSure ? new Date() : null,
        notSureRemarks: isNotSure ? remarks?.trim() || null : null,
        updatedAt: new Date(),
      });
    }
    await txDone(tx);
  } catch {}
}

export async function applyLocalAdminNotSureResolve(
  id: string,
  resolution: "sold" | "not_sold"
): Promise<void> {
  if (!isIndexedDBAvailable() || !id) return;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(["adminItems", "publicItems"], "readwrite");
    const adminStore = tx.objectStore("adminItems");
    const publicStore = tx.objectStore("publicItems");
    const existing = (await idbRequest(adminStore.get(id))) as InventoryItem | undefined;
    if (existing) {
      adminStore.put({
        ...existing,
        ...(resolution === "sold" ? { isDeleted: true, deletedAt: new Date() } : {}),
        isNotSure: false,
        notSureAt: null,
        notSureRemarks: null,
        updatedAt: new Date(),
      });
    }
    if (resolution === "sold") {
      publicStore.delete(id);
    }
    await txDone(tx);
  } catch {}
}

export async function applyLocalAdminEdit(
  id: string,
  updates: {
    modelNumber: string;
    brandId: string;
    brand: { id: string; name: string };
    category: string;
    boxLocation: string | null;
    itemNumber?: string | null;
    description: string | null;
    restore?: boolean;
  }
): Promise<void> {
  if (!isIndexedDBAvailable() || !id) return;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(["adminItems", "publicItems", "openedItems"], "readwrite");
    const adminStore = tx.objectStore("adminItems");
    const existing = (await idbRequest(adminStore.get(id))) as InventoryItem | undefined;
    if (existing) {
      const nextItem: InventoryItem = {
        ...existing,
        modelNumber: updates.modelNumber.trim().toUpperCase(),
        brandId: updates.brandId,
        brand: updates.brand,
        category: updates.category,
        boxLocation: updates.boxLocation,
        ...(updates.itemNumber !== undefined ? { itemNumber: updates.itemNumber } : {}),
        description: updates.description,
        ...(updates.restore ? { isDeleted: false, deletedAt: null } : {}),
        updatedAt: new Date(),
      };
      adminStore.put(nextItem);
      if (!nextItem.isDeleted) {
        tx.objectStore("publicItems").put({
          id: nextItem.id,
          modelNumber: nextItem.modelNumber,
          brandId: nextItem.brandId,
          brand: nextItem.brand,
          category: nextItem.category,
          description: nextItem.description,
          frontImage: nextItem.frontImage,
          backImage: nextItem.backImage,
          createdAt: nextItem.createdAt,
          updatedAt: nextItem.updatedAt,
        } satisfies PublicInventoryItem);
      }

      const openedStore = tx.objectStore("openedItems");
      for (const scope of ["admin", "public"] as const) {
        const openedKey = `${scope}:${id}`;
        const openedRec = (await idbRequest(openedStore.get(openedKey))) as OpenedItemRecord | undefined;
        if (openedRec) {
          openedStore.put({
            ...openedRec,
            item: {
              ...openedRec.item,
              modelNumber: nextItem.modelNumber,
              brandId: nextItem.brandId,
              brand: nextItem.brand,
              category: nextItem.category,
              description: nextItem.description,
              ...(scope === "admin"
                ? {
                    boxLocation: nextItem.boxLocation,
                    ...(updates.itemNumber !== undefined ? { itemNumber: nextItem.itemNumber } : {}),
                  }
                : {}),
              updatedAt: nextItem.updatedAt,
            },
          });
        }
      }
    }
    await txDone(tx);
  } catch {}
}

export async function ensureInitialTop10AdminCached(
  items: InventoryItem[]
): Promise<void> {
  if (
    !isIndexedDBAvailable() ||
    (typeof navigator !== "undefined" && !navigator.onLine) ||
    items.length === 0
  ) {
    return;
  }
  try {
    const existing = await getOpenedItems("admin");
    if (existing.length >= MAX_OPENED_ITEMS) return;

    const existingIds = new Set(existing.map((r) => r.id));
    const needed = MAX_OPENED_ITEMS - existing.length;
    const candidates = items
      .filter((item) => !item.isDeleted && !existingIds.has(item.id))
      .slice(0, needed);

    for (let i = 0; i < candidates.length; i += 2) {
      if (typeof navigator !== "undefined" && !navigator.onLine) break;
      const batch = candidates.slice(i, i + 2);
      await Promise.all(batch.map((item) => recordOpenedItem("admin", item)));
    }
  } catch {}
}
