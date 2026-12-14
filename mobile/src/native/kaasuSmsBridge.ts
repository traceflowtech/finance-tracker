import { NativeEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';

export interface NativeIncomingMessage {
  source: 'sms' | 'notification';
  sender: string;
  body: string;
  receivedAt: number;
}

const { KaasuSmsModule } = NativeModules;

export async function requestAndroidSmsPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  const result = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.READ_SMS,
    PermissionsAndroid.PERMISSIONS.RECEIVE_SMS,
  ]);
  return (
    result[PermissionsAndroid.PERMISSIONS.READ_SMS] === PermissionsAndroid.RESULTS.GRANTED &&
    result[PermissionsAndroid.PERMISSIONS.RECEIVE_SMS] === PermissionsAndroid.RESULTS.GRANTED
  );
}

export async function scanPastBankSms(monthsBack = 3): Promise<NativeIncomingMessage[]> {
  if (Platform.OS !== 'android' || !KaasuSmsModule) return [];
  const rows = await KaasuSmsModule.scanHistoricalBankSms(monthsBack);
  return (rows || []).map((row: { sender: string; body: string; receivedAt: number }) => ({
    source: 'sms' as const,
    sender: row.sender,
    body: row.body,
    receivedAt: row.receivedAt,
  }));
}

export async function checkNotificationListenerEnabled(): Promise<boolean> {
  if (Platform.OS !== 'android' || !KaasuSmsModule) return false;
  return Boolean(await KaasuSmsModule.isNotificationListenerEnabled());
}

export function openNotificationAccessSettings(): void {
  if (Platform.OS === 'android' && KaasuSmsModule) {
    KaasuSmsModule.openNotificationListenerSettings();
  }
}

export function subscribeIncomingTransactions(
  onMessage: (msg: NativeIncomingMessage) => void
): () => void {
  if (Platform.OS !== 'android' || !KaasuSmsModule) return () => {};
  const emitter = new NativeEventEmitter(KaasuSmsModule);
  const sub = emitter.addListener('KaasuIncomingMessage', onMessage);
  return () => sub.remove();
}
