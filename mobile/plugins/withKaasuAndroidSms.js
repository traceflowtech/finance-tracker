const { withAndroidManifest, withDangerousMod, withMainApplication } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

/**
 * Expo Config Plugin:
 * 1. Copies Kaasu's Kotlin native modules (SmsBroadcastReceiver, PaymentNotificationListener,
 *    KaasuSmsModule, KaasuSmsPackage) into android/app/src/main/java/com/kaasu/finance/sms/.
 * 2. Registers KaasuSmsPackage in MainApplication.kt automatically.
 * 3. Registers the SMS BroadcastReceiver and NotificationListenerService in AndroidManifest.xml.
 */
function withKaasuAndroidSms(config) {
  config = withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (!app) return cfg;

    app.receiver = app.receiver || [];
    const hasSmsReceiver = app.receiver.some(
      (r) => r.$?.['android:name'] === 'com.kaasu.finance.sms.SmsBroadcastReceiver'
    );
    if (!hasSmsReceiver) {
      app.receiver.push({
        $: {
          'android:name': 'com.kaasu.finance.sms.SmsBroadcastReceiver',
          'android:exported': 'true',
          'android:permission': 'android.permission.BROADCAST_SMS',
        },
        'intent-filter': [
          {
            $: { 'android:priority': '999' },
            action: [{ $: { 'android:name': 'android.provider.Telephony.SMS_RECEIVED' } }],
          },
        ],
      });
    }

    app.service = app.service || [];
    const hasNotifListener = app.service.some(
      (s) => s.$?.['android:name'] === 'com.kaasu.finance.sms.PaymentNotificationListener'
    );
    if (!hasNotifListener) {
      app.service.push({
        $: {
          'android:name': 'com.kaasu.finance.sms.PaymentNotificationListener',
          'android:label': 'Kaasu Payment Notification Capture',
          'android:exported': 'true',
          'android:permission': 'android.permission.BIND_NOTIFICATION_LISTENER_SERVICE',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'android.service.notification.NotificationListenerService',
                },
              },
            ],
          },
        ],
      });
    }

    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const projectRoot = cfg.modRequest.projectRoot;
      const srcDir = path.join(projectRoot, 'android-native');
      const targetDir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app/src/main/java/com/kaasu/finance/sms'
      );
      fs.mkdirSync(targetDir, { recursive: true });
      for (const file of fs.readdirSync(srcDir)) {
        if (file.endsWith('.kt')) {
          fs.copyFileSync(path.join(srcDir, file), path.join(targetDir, file));
        }
      }
      return cfg;
    },
  ]);

  config = withMainApplication(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (!contents.includes('import com.kaasu.finance.sms.KaasuSmsPackage')) {
      contents = contents.replace(
        /^package\s+[\w.]+/m,
        (match) => `${match}\n\nimport com.kaasu.finance.sms.KaasuSmsPackage`
      );
    }
    if (!contents.includes('add(KaasuSmsPackage())')) {
      contents = contents.replace(
        /PackageList\(this\)\.packages\.apply\s*\{/,
        (match) => `${match}\n              add(KaasuSmsPackage())`
      );
    }
    cfg.modResults.contents = contents;
    return cfg;
  });

  return config;
}

module.exports = withKaasuAndroidSms;
