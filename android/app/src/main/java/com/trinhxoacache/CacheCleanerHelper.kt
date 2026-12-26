package com.trinhxoacache

import android.content.Context
import android.content.pm.IPackageDataObserver
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.StatFs
import java.io.File
import java.lang.reflect.InvocationTargetException
import java.text.DecimalFormat
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.log10
import kotlin.math.pow

data class ClearCacheOutcome(
    val clearedAllApps: Boolean,
    val freedBytes: Long,
    val selfCacheFreedBytes: Long,
    val message: String,
    val needsStorageSettingsFallback: Boolean
)

object CacheCleanerHelper {

    private val mainHandler = Handler(Looper.getMainLooper())

    fun clearAllCaches(
        context: Context,
        onComplete: (ClearCacheOutcome) -> Unit
    ) {
        val appContext = context.applicationContext
        val availableBefore = getAvailableInternalBytes()

        Thread {
            // 1. Luôn dọn bộ nhớ đệm của chính ứng dụng này trước
            val selfBytes = clearDirectoryContents(appContext.cacheDir) +
                (appContext.externalCacheDir?.let { clearDirectoryContents(it) } ?: 0L)

            // 2. Thử gọi API hệ thống freeStorageAndNotify (hỗ trợ Android đời cũ)
            val delivered = AtomicBoolean(false)

            fun finish(
                clearedAllApps: Boolean,
                message: String,
                needsFallback: Boolean
            ) {
                if (!delivered.compareAndSet(false, true)) return
                val availableAfter = getAvailableInternalBytes()
                val freed = (availableAfter - availableBefore).coerceAtLeast(selfBytes).coerceAtLeast(0L)
                val outcome = ClearCacheOutcome(
                    clearedAllApps = clearedAllApps,
                    freedBytes = freed,
                    selfCacheFreedBytes = selfBytes,
                    message = message,
                    needsStorageSettingsFallback = needsFallback
                )
                mainHandler.post { onComplete(outcome) }
            }

            // Chốt an toàn 5 giây nếu ROM không gọi lại observer
            mainHandler.postDelayed({
                finish(
                    clearedAllApps = true,
                    message = "Đã gửi yêu cầu xóa bộ nhớ đệm toàn máy.",
                    needsFallback = false
                )
            }, 5000L)

            val observer = object : IPackageDataObserver.Stub() {
                override fun onRemoveCompleted(packageName: String?, succeeded: Boolean) {
                    if (succeeded) {
                        finish(
                            clearedAllApps = true,
                            message = "Đã xóa bộ nhớ đệm của tất cả ứng dụng trên máy.",
                            needsFallback = false
                        )
                    } else {
                        finish(
                            clearedAllApps = false,
                            message = "Hệ thống chỉ cho phép xóa cache của ứng dụng này.",
                            needsFallback = true
                        )
                    }
                }
            }

            try {
                val pm = appContext.packageManager
                val invoked = invokeFreeStorageAndNotify(pm, observer)
                if (!invoked) {
                    finish(
                        clearedAllApps = false,
                        message = "Phiên bản Android này không hỗ trợ API xóa cache toàn máy.",
                        needsFallback = true
                    )
                }
            } catch (e: InvocationTargetException) {
                val cause = e.cause
                val msg = if (cause is SecurityException) {
                    "Android ${Build.VERSION.RELEASE} chặn xóa trực tiếp cache ứng dụng khác. Bạn có thể bấm nút bên dưới để mở Bộ nhớ và dọn nhanh."
                } else {
                    "Không thể xóa toàn bộ cache hệ thống. Đã dọn bộ nhớ đệm của ứng dụng này."
                }
                finish(
                    clearedAllApps = false,
                    message = msg,
                    needsFallback = true
                )
            } catch (_: SecurityException) {
                finish(
                    clearedAllApps = false,
                    message = "Android ${Build.VERSION.RELEASE} chặn quyền xóa cache ứng dụng khác. Hãy mở Bộ nhớ hệ thống để dọn.",
                    needsFallback = true
                )
            } catch (_: Exception) {
                finish(
                    clearedAllApps = false,
                    message = "Thiết bị không cho phép gọi hàm xóa cache hệ thống. Đã dọn cache của ứng dụng này.",
                    needsFallback = true
                )
            }
        }.start()
    }

    private fun invokeFreeStorageAndNotify(
        pm: Any,
        observer: IPackageDataObserver
    ): Boolean {
        val pmClass = pm.javaClass

        // Android 4.x - 5.1 (API < 23): freeStorageAndNotify(long, IPackageDataObserver)
        try {
            val methodLegacy = pmClass.getMethod(
                "freeStorageAndNotify",
                Long::class.javaPrimitiveType,
                IPackageDataObserver::class.java
            )
            methodLegacy.invoke(pm, Long.MAX_VALUE, observer)
            return true
        } catch (_: NoSuchMethodException) {
            // Thử chữ ký trên Android 6.0+
        }

        // Android 6.0+ (API 23+): freeStorageAndNotify(String, long, IPackageDataObserver)
        return try {
            val methodApi23 = pmClass.getMethod(
                "freeStorageAndNotify",
                String::class.java,
                Long::class.javaPrimitiveType,
                IPackageDataObserver::class.java
            )
            methodApi23.invoke(pm, null, Long.MAX_VALUE, observer)
            true
        } catch (_: NoSuchMethodException) {
            false
        }
    }

    private fun clearDirectoryContents(dir: File?): Long {
        if (dir == null || !dir.exists()) return 0L
        var deletedBytes = 0L
        val children = dir.listFiles() ?: return 0L
        for (child in children) {
            deletedBytes += if (child.isDirectory) {
                val subBytes = clearDirectoryContents(child)
                child.delete()
                subBytes
            } else {
                val size = child.length()
                if (child.delete()) size else 0L
            }
        }
        return deletedBytes
    }

    fun getAvailableInternalBytes(): Long {
        return try {
            val stat = StatFs(Environment.getDataDirectory().path)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN_MR2) {
                stat.availableBytes
            } else {
                @Suppress("DEPRECATION")
                stat.availableBlocks.toLong() * stat.blockSize.toLong()
            }
        } catch (_: Exception) {
            0L
        }
    }

    fun formatBytes(bytes: Long): String {
        if (bytes <= 0L) return "0 B"
        val units = arrayOf("B", "KB", "MB", "GB", "TB")
        val digitGroups = (log10(bytes.toDouble()) / log10(1024.0)).toInt()
            .coerceIn(0, units.lastIndex)
        val value = bytes / 1024.0.pow(digitGroups.toDouble())
        val pattern = if (digitGroups == 0) "#,##0" else "#,##0.0"
        return "${DecimalFormat(pattern).format(value)} ${units[digitGroups]}"
    }
}
