# Kaasu — Native Android Mobile App (React Native + Kotlin)

This `/mobile` directory contains the native Android React Native (Expo Dev Client) implementation matching your architecture plan:

- **Kotlin Native Modules (`android-native/`)**:
  - `SmsBroadcastReceiver.kt` — Background bank & UPI SMS listener (filters bank sender IDs only, skips personal chats & OTPs on-device).
  - `PaymentNotificationListener.kt` — Notification listener for GPay, PhonePe, Paytm, BHIM, and Indian bank apps (Play Store backup capture source).
  - `KaasuSmsModule.kt` & `KaasuSmsPackage.kt` — React Native bridge for 3–6 month historical bank SMS scan and live events.
- **Expo Config Plugin (`plugins/withKaasuAndroidSms.js`)**: Automatically injects the Kotlin modules and `AndroidManifest.xml` receiver/service declarations during `expo prebuild`.
- **Encrypted Local DB (`src/db/schema.ts`)**: All 12 SQLite tables encrypted with SQLCipher (`@op-engineering/op-sqlite`) with encryption key stored in Android Keystore via `expo-secure-store`.
- **Play Store Compliance (`src/App.tsx`)**: Prominent SMS disclosure dialog with explicit skip & notification-listener fallback, plus biometric fingerprint lock (`expo-local-authentication`).

## Build & Run on Your Android Phone

Requires Node.js 20+, Android Studio (SDK 34+), and a connected Android phone or emulator:

```bash
cd mobile
npm install
npx expo prebuild --platform android
```

Register `KaasuSmsPackage()` inside `android/app/src/main/java/com/kaasu/finance/MainApplication.kt` (`packages.add(KaasuSmsPackage())`), then run:

```bash
npx expo run:android
```

To build a standalone installable `.apk` using Expo EAS:

```bash
npx eas build --platform android --profile preview
```
