"use client";
// src/components/shared/OfflineSyncProvider.tsx
// Global offline database state & automatic sync-on-reconnect coordinator

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import {
  getAdminItemCount,
  getAdminSyncMeta,
  getPublicItemCount,
  getPublicSyncMeta,
  openOfflineDb,
} from "@/lib/offline-db";
import { syncAdminDatabase, syncPublicDatabase } from "@/lib/offline-sync";

interface OfflineSyncContextValue {
  isOnline: boolean;
  isSyncingPublic: boolean;
  isSyncingAdmin: boolean;
  publicItemCount: number;
  publicLastSyncedAt: string | null;
  publicSyncVersion: number;
  adminItemCount: number;
  adminLastSyncedAt: string | null;
  adminSyncVersion: number;
  syncPublicNow: (forceFull?: boolean) => Promise<void>;
  syncAdminNow: (forceFull?: boolean) => Promise<void>;
  bumpPublicSyncVersion: () => void;
  bumpAdminSyncVersion: () => void;
}

const OfflineSyncContext = createContext<OfflineSyncContextValue | null>(null);

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot(): boolean {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

export function OfflineSyncProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin") ?? false;

  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    () => true
  );
  const [isSyncingPublic, setIsSyncingPublic] = useState(false);
  const [isSyncingAdmin, setIsSyncingAdmin] = useState(false);

  const [publicItemCount, setPublicItemCount] = useState(0);
  const [publicLastSyncedAt, setPublicLastSyncedAt] = useState<string | null>(null);
  const [publicSyncVersion, setPublicSyncVersion] = useState(0);

  const [adminItemCount, setAdminItemCount] = useState(0);
  const [adminLastSyncedAt, setAdminLastSyncedAt] = useState<string | null>(null);
  const [adminSyncVersion, setAdminSyncVersion] = useState(0);

  const lastPublicAttemptRef = useRef(0);
  const lastAdminAttemptRef = useRef(0);

  const refreshLocalCounts = useCallback(async () => {
    try {
      const [pubCount, pubMeta, admCount, admMeta] = await Promise.all([
        getPublicItemCount(),
        getPublicSyncMeta(),
        getAdminItemCount(),
        getAdminSyncMeta(),
      ]);
      setPublicItemCount(pubCount);
      setPublicLastSyncedAt(pubMeta?.lastSyncedAt || null);
      setAdminItemCount(admCount);
      setAdminLastSyncedAt(admMeta?.lastSyncedAt || null);
    } catch {}
  }, []);

  const syncPublicNow = useCallback(async (forceFull = false) => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return;
    }

    lastPublicAttemptRef.current = Date.now();
    setIsSyncingPublic(true);
    try {
      const result = await syncPublicDatabase(forceFull);
      setPublicItemCount(result.itemCount);
      if (result.lastSyncedAt) {
        setPublicLastSyncedAt(result.lastSyncedAt);
      }
      if (result.success && result.changed) {
        setPublicSyncVersion((v) => v + 1);
      }
    } finally {
      setIsSyncingPublic(false);
    }
  }, []);

  const syncAdminNow = useCallback(async (forceFull = false) => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return;
    }

    lastAdminAttemptRef.current = Date.now();
    setIsSyncingAdmin(true);
    try {
      const result = await syncAdminDatabase(forceFull);
      setAdminItemCount(result.itemCount);
      if (result.lastSyncedAt) {
        setAdminLastSyncedAt(result.lastSyncedAt);
      }
      if (result.success && result.changed) {
        setAdminSyncVersion((v) => v + 1);
      }
    } finally {
      setIsSyncingAdmin(false);
    }
  }, []);

  const bumpPublicSyncVersion = useCallback(() => {
    refreshLocalCounts();
    setPublicSyncVersion((v) => v + 1);
  }, [refreshLocalCounts]);

  const bumpAdminSyncVersion = useCallback(() => {
    refreshLocalCounts();
    setAdminSyncVersion((v) => v + 1);
  }, [refreshLocalCounts]);

  // Initial DB setup, read local stats, and kick off initial background sync if online
  useEffect(() => {
    if (typeof window === "undefined") return;

    openOfflineDb()
      .then(() => refreshLocalCounts())
      .then(() => {
        if (navigator.onLine) {
          void syncPublicNow();
          if (isAdminRoute) {
            void syncAdminNow();
          }
        }
      })
      .catch(() => {});
  }, [isAdminRoute, refreshLocalCounts, syncAdminNow, syncPublicNow]);

  // Listen for online transitions and app resume (important for Safari & Android PWAs)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOnline = () => {
      void syncPublicNow();
      if (window.location.pathname.startsWith("/admin")) {
        void syncAdminNow();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      if (!navigator.onLine) return;

      const now = Date.now();
      if (now - lastPublicAttemptRef.current > 30_000) {
        void syncPublicNow();
      }
      if (
        window.location.pathname.startsWith("/admin") &&
        now - lastAdminAttemptRef.current > 30_000
      ) {
        void syncAdminNow();
      }
    };

    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [syncAdminNow, syncPublicNow]);

  const value = useMemo<OfflineSyncContextValue>(
    () => ({
      isOnline,
      isSyncingPublic,
      isSyncingAdmin,
      publicItemCount,
      publicLastSyncedAt,
      publicSyncVersion,
      adminItemCount,
      adminLastSyncedAt,
      adminSyncVersion,
      syncPublicNow,
      syncAdminNow,
      bumpPublicSyncVersion,
      bumpAdminSyncVersion,
    }),
    [
      isOnline,
      isSyncingPublic,
      isSyncingAdmin,
      publicItemCount,
      publicLastSyncedAt,
      publicSyncVersion,
      adminItemCount,
      adminLastSyncedAt,
      adminSyncVersion,
      syncPublicNow,
      syncAdminNow,
      bumpPublicSyncVersion,
      bumpAdminSyncVersion,
    ]
  );

  return (
    <OfflineSyncContext.Provider value={value}>
      {children}
    </OfflineSyncContext.Provider>
  );
}

export function useOfflineSync(): OfflineSyncContextValue {
  const ctx = useContext(OfflineSyncContext);
  if (!ctx) {
    throw new Error("useOfflineSync must be used within an OfflineSyncProvider");
  }
  return ctx;
}
