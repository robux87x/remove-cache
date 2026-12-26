import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface GuideSheetProps {
  open: boolean;
  onClose: () => void;
}

type PlatformKey = 'android' | 'ios' | 'desktop';

const PLATFORMS: {
  key: PlatformKey;
  label: string;
  steps: string[];
  note: string;
}[] = [
  {
    key: 'android',
    label: 'Android',
    steps: [
      'Mở Cài đặt trên điện thoại.',
      'Chọn Ứng dụng (hoặc Quản lý ứng dụng).',
      'Chọn từng ứng dụng muốn dọn, sau đó vào Bộ nhớ & bộ nhớ đệm.',
      'Nhấn Xóa bộ nhớ đệm (tránh nhấn Xóa dữ liệu nếu muốn giữ đăng nhập).',
    ],
    note: 'Để dọn nhanh trên Android, bạn cũng có thể dùng ứng dụng quản lý bộ nhớ mặc định của máy (như Chăm sóc thiết bị hoặc Files của Google).',
  },
  {
    key: 'ios',
    label: 'iPhone / iPad',
    steps: [
      'Mở Cài đặt → Cài đặt chung → Dung lượng iPhone.',
      'Chọn ứng dụng chiếm nhiều bộ nhớ tạm.',
      'Chọn Gỡ bỏ ứng dụng (giữ lại tài liệu và dữ liệu) rồi cài lại để làm sạch bộ nhớ đệm.',
      'Riêng Safari: vào Cài đặt → Ứng dụng → Safari → Xóa lịch sử và dữ liệu trang web.',
    ],
    note: 'iOS không có nút xóa bộ nhớ đệm chung cho tất cả ứng dụng vì lý do bảo mật hệ thống.',
  },
  {
    key: 'desktop',
    label: 'Máy tính',
    steps: [
      'Trong trình duyệt (Chrome, Edge, Firefox), nhấn tổ hợp Ctrl + Shift + Delete (hoặc Cmd + Shift + Delete trên macOS).',
      'Chọn phạm vi thời gian (ví dụ: Từ trước đến nay).',
      'Chỉ tích chọn Tệp và hình ảnh được lưu trong bộ nhớ đệm.',
      'Nhấn Xóa dữ liệu để làm sạch bộ nhớ đệm của toàn bộ trang web.',
    ],
    note: 'Nếu muốn dọn tệp tạm của hệ điều hành, trên Windows mở Disk Cleanup và trên macOS dọn thư mục ~/Library/Caches.',
  },
];

export function GuideSheet({ open, onClose }: GuideSheetProps) {
  const [activePlatform, setActivePlatform] = useState<PlatformKey>('android');

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const current = PLATFORMS.find((item) => item.key === activePlatform) ?? PLATFORMS[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/40 backdrop-blur-[2px] p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-sheet-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-surface text-ink shadow-xl animate-fade-up max-h-[88svh] overflow-y-auto"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-line mx-auto mt-3" aria-hidden="true" />

        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-line">
          <div>
            <h2 id="guide-sheet-title" className="text-lg font-semibold tracking-tight text-ink">
              Cách xóa cache ứng dụng khác
            </h2>
            <p className="mt-1 text-sm text-muted">
              Vì chạy trong trình duyệt, ứng dụng web chỉ xóa được bộ nhớ đệm của chính trang này.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-muted hover:text-ink hover:bg-canvas transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-deep shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5">
          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-canvas"
            role="tablist"
            aria-label="Chọn thiết bị"
          >
            {PLATFORMS.map((platform) => {
              const isActive = platform.key === activePlatform;
              return (
                <button
                  key={platform.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActivePlatform(platform.key)}
                  className={`min-h-[40px] px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-deep ${
                    isActive
                      ? 'bg-surface text-ink shadow-sm'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {platform.label}
                </button>
              );
            })}
          </div>

          <ol className="mt-5 space-y-3.5 text-[15px] leading-relaxed text-ink">
            {current.steps.map((step, index) => (
              <li key={step} className="flex gap-3">
                <span className="tabular-nums text-sm font-semibold text-accent-deep shrink-0 w-5 pt-0.5">
                  {index + 1}.
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <p className="mt-5 pt-4 border-t border-line text-sm leading-relaxed text-muted">
            {current.note}
          </p>

          <button
            type="button"
            onClick={onClose}
            className="mt-6 w-full min-h-[48px] px-5 py-3 rounded-xl bg-accent-deep text-white text-sm font-semibold hover:bg-[#166534] active:scale-[0.99] transition-[background-color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-deep"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}
