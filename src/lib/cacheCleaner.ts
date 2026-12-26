export interface CacheBucketSnapshot {
  cacheStorageCount: number | null;
  serviceWorkerCount: number | null;
  indexedDbCount: number | null;
  localStorageCount: number;
  localStorageBytes: number;
  sessionStorageCount: number;
  sessionStorageBytes: number;
  estimatedUsageBytes: number | null;
  estimatedQuotaBytes: number | null;
}

export interface BucketClearDetail {
  key: 'cacheStorage' | 'serviceWorkers' | 'indexedDb' | 'localStorage' | 'sessionStorage';
  label: string;
  clearedCount: number;
  supported: boolean;
  error?: string;
}

export interface ClearCacheResult {
  details: BucketClearDetail[];
  totalClearedItems: number;
  bytesBefore: number;
  bytesAfter: number;
  freedBytes: number;
  completedAt: Date;
  hadErrors: boolean;
}

function measureWebStorage(storage: Storage | null): { count: number; bytes: number } {
  if (!storage) {
    return { count: 0, bytes: 0 };
  }
  try {
    let bytes = 0;
    const count = storage.length;
    for (let i = 0; i < count; i += 1) {
      const key = storage.key(i);
      if (key !== null) {
        const value = storage.getItem(key) ?? '';
        // UTF-16 code units occupy 2 bytes each in memory.
        bytes += (key.length + value.length) * 2;
      }
    }
    return { count, bytes };
  } catch {
    return { count: 0, bytes: 0 };
  }
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) {
    return 'Không khả dụng';
  }
  if (bytes <= 0) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exponent);
  const formatted = value.toLocaleString('vi-VN', {
    maximumFractionDigits: exponent === 0 ? 0 : 1,
  });
  return `${formatted} ${units[exponent]}`;
}

export function formatTime(date: Date): string {
  return date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getSafeStorage(kind: 'localStorage' | 'sessionStorage'): Storage | null {
  try {
    return window[kind];
  } catch {
    return null;
  }
}

export async function inspectBrowserCaches(): Promise<CacheBucketSnapshot> {
  const local = measureWebStorage(getSafeStorage('localStorage'));
  const session = measureWebStorage(getSafeStorage('sessionStorage'));

  let cacheStorageCount: number | null = null;
  if (typeof window !== 'undefined' && 'caches' in window && window.caches) {
    try {
      const keys = await window.caches.keys();
      cacheStorageCount = keys.length;
    } catch {
      cacheStorageCount = null;
    }
  }

  let serviceWorkerCount: number | null = null;
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      serviceWorkerCount = regs.length;
    } catch {
      serviceWorkerCount = null;
    }
  }

  let indexedDbCount: number | null = null;
  if (
    typeof window !== 'undefined' &&
    'indexedDB' in window &&
    typeof window.indexedDB?.databases === 'function'
  ) {
    try {
      const dbs = await window.indexedDB.databases();
      indexedDbCount = dbs.filter((db) => Boolean(db.name)).length;
    } catch {
      indexedDbCount = null;
    }
  }

  let estimatedUsageBytes: number | null = null;
  let estimatedQuotaBytes: number | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      estimatedUsageBytes = typeof estimate.usage === 'number' ? estimate.usage : null;
      estimatedQuotaBytes = typeof estimate.quota === 'number' ? estimate.quota : null;
    } catch {
      estimatedUsageBytes = null;
      estimatedQuotaBytes = null;
    }
  }

  return {
    cacheStorageCount,
    serviceWorkerCount,
    indexedDbCount,
    localStorageCount: local.count,
    localStorageBytes: local.bytes,
    sessionStorageCount: session.count,
    sessionStorageBytes: session.bytes,
    estimatedUsageBytes,
    estimatedQuotaBytes,
  };
}

function deleteIndexedDatabase(name: string): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.deleteDatabase(name);
      request.onsuccess = () => resolve(true);
      request.onerror = () => resolve(false);
      request.onblocked = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function getKnownBytes(snapshot: CacheBucketSnapshot): number {
  const storageBytes = snapshot.localStorageBytes + snapshot.sessionStorageBytes;
  if (snapshot.estimatedUsageBytes !== null) {
    return Math.max(snapshot.estimatedUsageBytes, storageBytes);
  }
  return storageBytes;
}

export async function clearAllBrowserCaches(): Promise<ClearCacheResult> {
  const before = await inspectBrowserCaches();
  const details: BucketClearDetail[] = [];

  // 1. Cache Storage API
  if (typeof window !== 'undefined' && 'caches' in window && window.caches) {
    try {
      const keys = await window.caches.keys();
      const results = await Promise.all(keys.map((key) => window.caches.delete(key)));
      const deleted = results.filter(Boolean).length;
      details.push({
        key: 'cacheStorage',
        label: 'Cache Storage',
        clearedCount: deleted,
        supported: true,
      });
    } catch {
      details.push({
        key: 'cacheStorage',
        label: 'Cache Storage',
        clearedCount: 0,
        supported: true,
        error: 'Trình duyệt chặn truy cập Cache Storage.',
      });
    }
  } else {
    details.push({
      key: 'cacheStorage',
      label: 'Cache Storage',
      clearedCount: 0,
      supported: false,
    });
  }

  // 2. Service Workers
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      const results = await Promise.all(registrations.map((reg) => reg.unregister()));
      details.push({
        key: 'serviceWorkers',
        label: 'Service Worker',
        clearedCount: results.filter(Boolean).length,
        supported: true,
      });
    } catch {
      details.push({
        key: 'serviceWorkers',
        label: 'Service Worker',
        clearedCount: 0,
        supported: true,
        error: 'Không thể hủy đăng ký Service Worker.',
      });
    }
  } else {
    details.push({
      key: 'serviceWorkers',
      label: 'Service Worker',
      clearedCount: 0,
      supported: false,
    });
  }

  // 3. IndexedDB
  if (
    typeof window !== 'undefined' &&
    'indexedDB' in window &&
    typeof window.indexedDB?.databases === 'function'
  ) {
    try {
      const dbs = await window.indexedDB.databases();
      const names = dbs.map((db) => db.name).filter((name): name is string => Boolean(name));
      const results = await Promise.all(names.map((name) => deleteIndexedDatabase(name)));
      details.push({
        key: 'indexedDb',
        label: 'IndexedDB',
        clearedCount: results.filter(Boolean).length,
        supported: true,
      });
    } catch {
      details.push({
        key: 'indexedDb',
        label: 'IndexedDB',
        clearedCount: 0,
        supported: true,
        error: 'Không thể truy cập danh sách IndexedDB.',
      });
    }
  } else {
    details.push({
      key: 'indexedDb',
      label: 'IndexedDB',
      clearedCount: 0,
      supported: false,
    });
  }

  // 4. localStorage
  const local = getSafeStorage('localStorage');
  if (local) {
    try {
      const count = local.length;
      local.clear();
      details.push({
        key: 'localStorage',
        label: 'Bộ nhớ cục bộ',
        clearedCount: count,
        supported: true,
      });
    } catch {
      details.push({
        key: 'localStorage',
        label: 'Bộ nhớ cục bộ',
        clearedCount: 0,
        supported: true,
        error: 'Không thể xóa bộ nhớ cục bộ.',
      });
    }
  } else {
    details.push({
      key: 'localStorage',
      label: 'Bộ nhớ cục bộ',
      clearedCount: 0,
      supported: false,
    });
  }

  // 5. sessionStorage
  const session = getSafeStorage('sessionStorage');
  if (session) {
    try {
      const count = session.length;
      session.clear();
      details.push({
        key: 'sessionStorage',
        label: 'Dữ liệu phiên',
        clearedCount: count,
        supported: true,
      });
    } catch {
      details.push({
        key: 'sessionStorage',
        label: 'Dữ liệu phiên',
        clearedCount: 0,
        supported: true,
        error: 'Không thể xóa dữ liệu phiên.',
      });
    }
  } else {
    details.push({
      key: 'sessionStorage',
      label: 'Dữ liệu phiên',
      clearedCount: 0,
      supported: false,
    });
  }

  const after = await inspectBrowserCaches();
  const bytesBefore = getKnownBytes(before);
  const bytesAfter = getKnownBytes(after);
  const totalClearedItems = details.reduce((sum, item) => sum + item.clearedCount, 0);
  const hadErrors = details.some((item) => Boolean(item.error));

  return {
    details,
    totalClearedItems,
    bytesBefore,
    bytesAfter,
    freedBytes: Math.max(0, bytesBefore - bytesAfter),
    completedAt: new Date(),
    hadErrors,
  };
}
