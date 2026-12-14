package com.kaasu.finance.sms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony

/**
 * Listens for incoming Indian bank & UPI SMS alerts strictly on-device.
 * Ignores personal chats (numeric phone senders) and OTP verification codes immediately.
 */
class SmsBroadcastReceiver : BroadcastReceiver() {

    companion object {
        private val BANK_SENDER_REGEX = Regex(
            pattern = "^[A-Z]{2}-[A-Z0-9]{4,10}$|(HDFC|SBI|ICICI|AXIS|FEDBNK|KOTAK|IDFC|CANBNK|BOB|PNB|YESBNK|INDUS|GPAY|PHONEPE|PAYTM|UPI)",
            option = RegexOption.IGNORE_CASE
        )
        private val OTP_REGEX = Regex(
            pattern = "\\b(otp|one time password|verification code|do not share|login code)\\b",
            option = RegexOption.IGNORE_CASE
        )
        private val TXN_KEYWORD_REGEX = Regex(
            pattern = "\\b(debited|credited|spent|paid|sent\\s+rs|withdrawn|upi|rs\\.?|inr)\\b",
            option = RegexOption.IGNORE_CASE
        )
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return

        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
        if (messages.isNullOrEmpty()) return

        val sender = messages[0].originatingAddress?.trim() ?: return
        val fullBody = messages.joinToString(separator = "") { it.messageBody ?: "" }.trim()

        // Privacy rule: strictly skip personal phone numbers & non-bank senders
        if (!BANK_SENDER_REGEX.containsMatchIn(sender)) return

        // Privacy rule: immediately drop OTPs unless accompanied by a debit/credit event
        if (OTP_REGEX.containsMatchIn(fullBody) && !TXN_KEYWORD_REGEX.containsMatchIn(fullBody)) return
        if (!TXN_KEYWORD_REGEX.containsMatchIn(fullBody)) return

        val timestamp = messages[0].timestampMillis
        KaasuSmsModule.emitIncomingTransactionEvent(
            source = "sms",
            sender = sender,
            body = fullBody,
            receivedAt = timestamp
        )
    }
}
