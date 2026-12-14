package com.kaasu.finance.sms

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

/**
 * React Native bridge exposing historical bank SMS scanning (3-6 months onboarding)
 * and live SMS / payment notification events to TypeScript.
 */
class KaasuSmsModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    init {
        activeContext = reactContext
    }

    override fun getName(): String = "KaasuSmsModule"

    companion object {
        @Volatile
        private var activeContext: ReactApplicationContext? = null

        private val BANK_SENDER_REGEX = Regex(
            pattern = "^[A-Z]{2}-[A-Z0-9]{4,10}$|(HDFC|SBI|ICICI|AXIS|FEDBNK|KOTAK|IDFC|CANBNK|BOB|PNB|YESBNK|GPAY|PHONEPE|PAYTM|UPI)",
            option = RegexOption.IGNORE_CASE
        )

        fun emitIncomingTransactionEvent(
            source: String,
            sender: String,
            body: String,
            receivedAt: Long
        ) {
            val ctx = activeContext ?: return
            if (!ctx.hasActiveReactInstance()) return
            val payload = Arguments.createMap().apply {
                putString("source", source)
                putString("sender", sender)
                putString("body", body)
                putDouble("receivedAt", receivedAt.toDouble())
            }
            ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit("KaasuIncomingMessage", payload)
        }
    }

    /**
     * Scans past bank & UPI SMS for the last N months during onboarding.
     * Strictly skips personal messages and OTPs on-device.
     */
    @ReactMethod
    fun scanHistoricalBankSms(monthsBack: Int, promise: Promise) {
        try {
            val clampedMonths = monthsBack.coerceIn(1, 6)
            val cutoffMillis = System.currentTimeMillis() - clampedMonths.toLong() * 30L * 24L * 60L * 60L * 1000L
            val results = Arguments.createArray()

            val cursor = reactContext.contentResolver.query(
                Uri.parse("content://sms/inbox"),
                arrayOf("_id", "address", "body", "date"),
                "date >= ?",
                arrayOf(cutoffMillis.toString()),
                "date DESC"
            )

            cursor?.use { c ->
                val addrIdx = c.getColumnIndex("address")
                val bodyIdx = c.getColumnIndex("body")
                val dateIdx = c.getColumnIndex("date")

                while (c.moveToNext()) {
                    val sender = if (addrIdx >= 0) c.getString(addrIdx).orEmpty() else ""
                    val body = if (bodyIdx >= 0) c.getString(bodyIdx).orEmpty() else ""
                    val dateMs = if (dateIdx >= 0) c.getLong(dateIdx) else 0L

                    if (!BANK_SENDER_REGEX.containsMatchIn(sender)) continue
                    if (body.contains("OTP", ignoreCase = true) && !body.contains("debited", ignoreCase = true)) continue

                    val item = Arguments.createMap().apply {
                        putString("sender", sender)
                        putString("body", body)
                        putDouble("receivedAt", dateMs.toDouble())
                    }
                    results.pushMap(item)
                }
            }
            promise.resolve(results)
        } catch (e: Exception) {
            promise.reject("SMS_SCAN_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun isNotificationListenerEnabled(promise: Promise) {
        val enabled = Settings.Secure.getString(
            reactContext.contentResolver,
            "enabled_notification_listeners"
        ).orEmpty()
        promise.resolve(enabled.contains(reactContext.packageName))
    }

    @ReactMethod
    fun openNotificationListenerSettings() {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactContext.startActivity(intent)
    }

    @ReactMethod
    fun addListener(eventName: String) {
        // Required for React Native NativeEventEmitter
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Required for React Native NativeEventEmitter
    }
}
