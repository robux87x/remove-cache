package com.trinhxoacache

import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainActivity : AppCompatActivity() {

    private lateinit var cleanButton: LinearLayout
    private lateinit var buttonIcon: ImageView
    private lateinit var buttonLabel: TextView
    private lateinit var progressRing: ProgressBar
    private lateinit var statusTitle: TextView
    private lateinit var statusDetail: TextView
    private lateinit var openStorageButton: TextView
    private lateinit var storageInfoText: TextView

    private var isCleaning = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        cleanButton = findViewById(R.id.btn_clean_cache)
        buttonIcon = findViewById(R.id.img_button_icon)
        buttonLabel = findViewById(R.id.txt_button_label)
        progressRing = findViewById(R.id.progress_ring)
        statusTitle = findViewById(R.id.txt_status_title)
        statusDetail = findViewById(R.id.txt_status_detail)
        openStorageButton = findViewById(R.id.btn_open_storage)
        storageInfoText = findViewById(R.id.txt_storage_info)

        updateStorageSummary()

        cleanButton.setOnClickListener {
            if (!isCleaning) {
                startCleaning()
            }
        }

        openStorageButton.setOnClickListener {
            openDeviceStorageSettings()
        }
    }

    override fun onResume() {
        super.onResume()
        updateStorageSummary()
    }

    private fun startCleaning() {
        isCleaning = true
        cleanButton.isEnabled = false
        cleanButton.animate().scaleX(0.96f).scaleY(0.96f).setDuration(120).start()
        progressRing.visibility = View.VISIBLE
        buttonIcon.setImageResource(R.drawable.ic_trash)
        buttonLabel.text = getString(R.string.button_cleaning)
        statusTitle.text = getString(R.string.status_cleaning_title)
        statusDetail.text = getString(R.string.status_cleaning_detail)
        openStorageButton.visibility = View.GONE

        CacheCleanerHelper.clearAllCaches(this) { outcome ->
            isCleaning = false
            cleanButton.isEnabled = true
            cleanButton.animate().scaleX(1f).scaleY(1f).setDuration(160).start()
            progressRing.visibility = View.INVISIBLE
            updateStorageSummary()

            val timeText = SimpleDateFormat("HH:mm:ss", Locale.getDefault()).format(Date())

            if (outcome.clearedAllApps) {
                buttonIcon.setImageResource(R.drawable.ic_check)
                buttonLabel.text = getString(R.string.button_clean_again)
                statusTitle.text = if (outcome.freedBytes > 0L) {
                    getString(
                        R.string.status_done_freed,
                        CacheCleanerHelper.formatBytes(outcome.freedBytes)
                    )
                } else {
                    getString(R.string.status_done_clean)
                }
                statusDetail.text = getString(R.string.status_done_time, outcome.message, timeText)
                openStorageButton.visibility = View.GONE
            } else {
                buttonIcon.setImageResource(R.drawable.ic_trash)
                buttonLabel.text = getString(R.string.button_clean)
                statusTitle.text = if (outcome.selfCacheFreedBytes > 0L) {
                    getString(
                        R.string.status_partial_freed,
                        CacheCleanerHelper.formatBytes(outcome.selfCacheFreedBytes)
                    )
                } else {
                    getString(R.string.status_restricted_title)
                }
                statusDetail.text = outcome.message
                openStorageButton.visibility =
                    if (outcome.needsStorageSettingsFallback) View.VISIBLE else View.GONE
            }
        }
    }

    private fun updateStorageSummary() {
        val freeBytes = CacheCleanerHelper.getAvailableInternalBytes()
        val freeText = CacheCleanerHelper.formatBytes(freeBytes)
        storageInfoText.text = getString(
            R.string.storage_footer_info,
            Build.VERSION.RELEASE,
            freeText
        )
    }

    private fun openDeviceStorageSettings() {
        val intents = listOf(
            Intent(Settings.ACTION_INTERNAL_STORAGE_SETTINGS),
            Intent(Settings.ACTION_MEMORY_CARD_SETTINGS),
            Intent(Settings.ACTION_SETTINGS)
        )
        for (intent in intents) {
            if (intent.resolveActivity(packageManager) != null) {
                startActivity(intent)
                return
            }
        }
    }
}
