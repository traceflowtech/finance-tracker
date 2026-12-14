package com.kaasu.finance.sms

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Play Store low-risk backup capture source:
 * Captures payment confirmation notifications from GPay, PhonePe, Paytm, BHIM, and Indian bank apps.
 * User enables this explicitly in Android Notification Access settings.
 */
class PaymentNotificationListener : NotificationListenerService() {

    companion object {
        private val ALLOWED_PAYMENT_PACKAGES = setOf(
            "com.google.android.apps.nbu.paisa.user", // Google Pay (India)
            "com.phonepe.app",                        // PhonePe
            "net.one97.paytm",                        // Paytm
            "in.org.npci.upiapp",                     // BHIM UPI
            "com.dreamplug.androidapp",               // CRED
            "com.snapwork.hdfc",                      // HDFC Bank
            "com.sbi.lotusintouch",                   // SBI YONO
            "com.csam.icici.bank.imobile",            // ICICI iMobile
            "com.fedmobile",                          // Federal Bank FedMobile
            "com.axis.mobile",                        // Axis Mobile
            "com.msf.kbank.mobile"                    // Kotak811
        )
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val pkg = sbn.packageName ?: return
        if (!ALLOWED_PAYMENT_PACKAGES.contains(pkg)) return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence("android.title")?.toString()?.trim().orEmpty()
        val text = extras.getCharSequence("android.text")?.toString()?.trim().orEmpty()
        val combined = listOf(title, text).filter { it.isNotEmpty() }.joinToString(" — ")

        if (combined.isBlank()) return
        if (!combined.contains("₹") && !combined.contains("Rs", ignoreCase = true) && !combined.contains("INR", ignoreCase = true)) {
            return
        }

        KaasuSmsModule.emitIncomingTransactionEvent(
            source = "notification",
            sender = pkg,
            body = combined,
            receivedAt = sbn.postTime
        )
    }
}
