# Trình xóa cache — Mã nguồn Android (APK)

Thư mục này là một dự án **Android Studio** hoàn chỉnh, hỗ trợ **Android 5.0 (API 21)** trở lên và cấu hình sẵn với **Gradle 9.3.1**, **AGP 9.1.0**, `platforms;android-37.0`, `build-tools;37.0.0`.

## Cách 1: Tự động xuất file `.apk` bằng GitHub Actions (không cần cài Android Studio)

Workflow nằm tại `.github/workflows/build-apk.yml` với các cấu hình an toàn cho runner mới:
- Không dùng `android-actions/setup-android@v3`, mà gọi trực tiếp `sdkmanager` (tự tải command-line tools nếu runner chưa có).
- Cài chính xác `platform-tools`, `platforms;android-37.0`, và `build-tools;37.0.0`.
- Dự phòng tự động **Gradle 9.3.1** khi repo chưa có `gradlew` / `gradle-wrapper.jar`.

Các bước chạy:
1. Đẩy mã nguồn lên GitHub (branch `main` hoặc `master`).
2. Vào tab **Actions → Build Android APK**.
3. Workflow tự chạy khi đẩy thay đổi trong `android/` (hoặc bấm **Run workflow** thủ công).
4. Khi chạy xong, tải file APK tại mục **Artifacts → `TrinhXoaCache-APK`**.

## Cách 2: Xuất `.apk` bằng Android Studio trên máy tính

1. Mở **Android Studio** và chọn **File → Open...**, trỏ tới thư mục `android/`.
2. Chờ Gradle đồng bộ (dùng **JDK 17**).
3. Chọn **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. File `.apk` nằm tại `android/app/build/outputs/apk/debug/app-debug.apk`.

## Cơ chế hoạt động

- **Android 5.0 – 5.1 (API 21–22) hoặc máy có quyền hệ thống:** Gọi `PackageManager.freeStorageAndNotify()` thông qua `IPackageDataObserver.aidl` để xóa bộ nhớ đệm (cache) của toàn bộ ứng dụng trên máy bằng 1 lần chạm, đồng thời đo dung lượng trống thực tế trước và sau khi dọn bằng `StatFs`.
- **Android 6.0+ (API 23+):** Do hệ điều hành hạn chế quyền `CLEAR_APP_CACHE`, nếu bị từ chối quyền ứng dụng sẽ tự dọn cache nội bộ và hiện nút **Mở Bộ nhớ hệ thống** để bạn dọn nhanh trong Cài đặt.
