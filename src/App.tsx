import { useCallback, useEffect, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { GuideSheet } from './components/GuideSheet';
import {
  clearAllBrowserCaches,
  formatBytes,
  formatTime,
  inspectBrowserCaches,
  type CacheBucketSnapshot,
  type ClearCacheResult,
} from './lib/cacheCleaner';

type CleanStatus = 'idle' | 'cleaning' | 'done' | 'error';

export default function App() {
  const [status, setStatus] = useState<CleanStatus>('idle');
  const [snapshot, setSnapshot] = useState<CacheBucketSnapshot | null>(null);
  const [lastResult, setLastResult] = useState<ClearCacheResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const refreshSnapshot = useCallback(async () => {
    const next = await inspectBrowserCaches();
    setSnapshot(next);
  }, []);

  useEffect(() => {
    void refreshSnapshot();
  }, [refreshSnapshot]);

  const handleClearCache = useCallback(async () => {
    if (status === 'cleaning') {
      return;
    }
    setStatus('cleaning');
    setErrorMessage(null);

    try {
      const startTime = Date.now();
      const result = await clearAllBrowserCaches();
      // Keep the cleaning feedback perceptible without feeling sluggish.
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, 380 - elapsed);
      if (remaining > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, remaining));
      }

      setLastResult(result);
      await refreshSnapshot();
      setStatus(result.hadErrors ? 'error' : 'done');
      if (result.hadErrors) {
        const firstError = result.details.find((item) => item.error)?.error;
        setErrorMessage(firstError ?? 'Một số loại bộ nhớ đệm bị trình duyệt hạn chế xóa.');
      }
    } catch {
      setStatus('error');
      setErrorMessage('Không thể xóa bộ nhớ đệm. Vui lòng thử lại.');
    }
  }, [refreshSnapshot, status]);

  const webStorageCount = snapshot
    ? snapshot.localStorageCount + snapshot.sessionStorageCount
    : null;
  const webStorageBytes = snapshot
    ? snapshot.localStorageBytes + snapshot.sessionStorageBytes
    : null;

  const headlineText =
    status === 'cleaning'
      ? 'Đang dọn bộ nhớ đệm...'
      : status === 'done'
        ? lastResult && lastResult.totalClearedItems > 0
          ? `Đã xóa ${lastResult.totalClearedItems.toLocaleString('vi-VN')} mục bộ nhớ đệm`
          : 'Bộ nhớ đệm trình duyệt đã sạch'
        : status === 'error'
          ? 'Không thể xóa hoàn toàn'
          : 'Sẵn sàng xóa bộ nhớ đệm';

  const sublineText =
    status === 'cleaning'
      ? 'Đang kiểm tra Cache Storage, Service Worker, IndexedDB và bộ nhớ web.'
      : status === 'done' && lastResult
        ? lastResult.freedBytes > 0
          ? `Giải phóng ${formatBytes(lastResult.freedBytes)} · Hoàn tất lúc ${formatTime(lastResult.completedAt)}`
          : `Đã kiểm tra 5 loại bộ nhớ · Hoàn tất lúc ${formatTime(lastResult.completedAt)}`
        : status === 'error' && errorMessage
          ? errorMessage
          : snapshot?.estimatedUsageBytes !== null && snapshot?.estimatedUsageBytes !== undefined
            ? `Đang dùng ${formatBytes(snapshot.estimatedUsageBytes)} trên trình duyệt này`
            : 'Chạm nút xanh bên trên để dọn bộ nhớ đệm của trang web này.';

  return (
    <div className="min-h-[100svh] flex flex-col bg-canvas text-ink">
      <header className="w-full border-b border-line/80">
        <div className="mx-auto max-w-5xl px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="/"
            className="text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-deep rounded"
          >
            Trình xóa cache
          </a>
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="min-h-[44px] px-2 text-sm font-medium text-muted hover:text-ink transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-deep rounded-lg"
          >
            Hướng dẫn
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col">
        <section className="flex-1 flex flex-col items-center justify-center px-5 sm:px-8 pt-12 pb-10 sm:py-16">
          <div className="relative flex items-center justify-center">
            <svg
              viewBox="0 0 280 280"
              className={`w-[248px] h-[248px] sm:w-[276px] sm:h-[276px] pointer-events-none select-none ${
                status === 'cleaning' ? 'clean-ring-spin' : ''
              }`}
              aria-hidden="true"
            >
              <circle
                cx="140"
                cy="140"
                r="130"
                fill="none"
                stroke="#dce5dd"
                strokeWidth="3"
              />
              {status === 'cleaning' && (
                <circle
                  cx="140"
                  cy="140"
                  r="130"
                  fill="none"
                  stroke="#15803d"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray="190 640"
                />
              )}
              {status === 'done' && (
                <circle
                  cx="140"
                  cy="140"
                  r="130"
                  fill="none"
                  stroke="#15803d"
                  strokeWidth="4"
                />
              )}
            </svg>

            <button
              type="button"
              onClick={handleClearCache}
              disabled={status === 'cleaning'}
              aria-busy={status === 'cleaning'}
              className="absolute w-[204px] h-[204px] sm:w-[228px] sm:h-[228px] rounded-full flex flex-col items-center justify-center gap-3 text-white select-none cursor-pointer disabled:cursor-wait bg-[radial-gradient(circle_at_35%_28%,#22c55e_0%,#16a34a_42%,#15803d_100%)] shadow-[0_18px_40px_-14px_rgba(21,128,61,0.55),inset_0_2px_0_rgba(255,255,255,0.28)] hover:shadow-[0_22px_48px_-14px_rgba(21,128,61,0.65),inset_0_2px_0_rgba(255,255,255,0.34)] hover:scale-[1.02] active:scale-[0.97] transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#14532d]"
            >
              {status === 'done' ? (
                <Check className="w-11 h-11 sm:w-12 sm:h-12" strokeWidth={2.4} aria-hidden="true" />
              ) : (
                <Trash2
                  className="w-10 h-10 sm:w-11 sm:h-11"
                  strokeWidth={2.1}
                  aria-hidden="true"
                />
              )}
              <span className="text-xl sm:text-2xl font-bold tracking-tight whitespace-nowrap">
                {status === 'cleaning'
                  ? 'Đang xóa'
                  : status === 'done'
                    ? 'Xóa lại'
                    : 'Xóa cache'}
              </span>
            </button>
          </div>

          <div className="mt-8 text-center max-w-md" aria-live="polite">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink [text-wrap:balance]">
              {headlineText}
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-muted tabular-nums">
              {sublineText}
            </p>
          </div>
        </section>

        <section
          aria-label="Tình trạng bộ nhớ đệm hiện tại"
          className="w-full border-t border-line bg-surface"
        >
          <div className="mx-auto max-w-5xl px-5 sm:px-8 py-8">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6">
              <div>
                <p className="text-xs font-medium text-muted">Cache Storage</p>
                <p className="mt-1.5 text-lg font-semibold text-ink tabular-nums">
                  {snapshot === null
                    ? '—'
                    : snapshot.cacheStorageCount === null
                      ? 'Không hỗ trợ'
                      : `${snapshot.cacheStorageCount.toLocaleString('vi-VN')} mục`}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted">Service Worker</p>
                <p className="mt-1.5 text-lg font-semibold text-ink tabular-nums">
                  {snapshot === null
                    ? '—'
                    : snapshot.serviceWorkerCount === null
                      ? 'Không hỗ trợ'
                      : `${snapshot.serviceWorkerCount.toLocaleString('vi-VN')} mục`}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted">IndexedDB</p>
                <p className="mt-1.5 text-lg font-semibold text-ink tabular-nums">
                  {snapshot === null
                    ? '—'
                    : snapshot.indexedDbCount === null
                      ? 'Không hỗ trợ'
                      : `${snapshot.indexedDbCount.toLocaleString('vi-VN')} cơ sở`}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted">Bộ nhớ web &amp; phiên</p>
                <p className="mt-1.5 text-lg font-semibold text-ink tabular-nums">
                  {webStorageCount === null
                    ? '—'
                    : `${webStorageCount.toLocaleString('vi-VN')} mục · ${formatBytes(webStorageBytes)}`}
                </p>
              </div>
            </div>

            <div className="mt-7 pt-5 border-t border-line flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm text-muted">
              <p className="leading-relaxed">
                Do giới hạn bảo mật trình duyệt, ứng dụng web chỉ xóa được cache trong trình duyệt
                này, không thể truy cập trực tiếp cache của các ứng dụng khác trên máy.
              </p>
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="self-start sm:self-auto min-h-[44px] sm:min-h-0 flex items-center text-sm font-semibold text-accent-deep hover:underline underline-offset-4 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-deep rounded"
              >
                Cách xóa ứng dụng khác
              </button>
            </div>
          </div>
        </section>
      </main>

      <GuideSheet open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
