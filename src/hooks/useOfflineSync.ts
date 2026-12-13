import {useCallback, useEffect, useState} from 'react';
import {flushSyncQueue, getPendingSyncCount} from '../lib/offlineSync';
import {isSupabaseConfigured} from '../lib/supabase';

export function useOfflineSync(onSynced?: () => void) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const refreshPending = useCallback(async () => {
    const count = await getPendingSyncCount();
    setPendingCount(count);
  }, []);

  const syncNow = useCallback(async () => {
    setIsSyncing(true);
    setSyncError(null);
    try {
      const res = await flushSyncQueue();
      setPendingCount(res.remaining);
      if (res.synced > 0) {
        setLastSyncAt(new Date().toISOString());
        onSynced?.();
      }
      if (res.lastError) {
        setSyncError(res.lastError);
      }
      return res;
    } finally {
      setIsSyncing(false);
    }
  }, [onSynced]);

  useEffect(() => {
    refreshPending();

    const handleOnline = () => {
      setIsOnline(true);
      syncNow();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const interval = setInterval(() => {
      refreshPending();
      if (navigator.onLine && isSupabaseConfigured()) {
        syncNow();
      }
    }, 20000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, [refreshPending, syncNow]);

  return {
    isOnline,
    pendingCount,
    isSyncing,
    lastSyncAt,
    syncError,
    supabaseReady: isSupabaseConfigured(),
    refreshPending,
    syncNow,
  };
}
