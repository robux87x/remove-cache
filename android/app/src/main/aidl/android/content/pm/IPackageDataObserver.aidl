package android.content.pm;

/**
 * Giao diện ẩn của hệ thống Android đời cũ dùng cho hàm freeStorageAndNotify
 * để nhận thông báo khi hệ thống đã xóa xong bộ nhớ đệm của các ứng dụng.
 */
oneway interface IPackageDataObserver {
    void onRemoveCompleted(in String packageName, boolean succeeded);
}
