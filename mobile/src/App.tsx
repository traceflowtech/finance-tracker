import React, { useEffect, useState } from 'react';
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  openNotificationAccessSettings,
  requestAndroidSmsPermissions,
  scanPastBankSms,
  subscribeIncomingTransactions,
  type NativeIncomingMessage,
} from './native/kaasuSmsBridge';

type TabId = 'Home' | 'Transactions' | 'Budgets' | 'People' | 'AI';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('Home');
  const [showSmsDisclosure, setShowSmsDisclosure] = useState(true);
  const [capturedCount, setCapturedCount] = useState(0);
  const [hideAmounts, setHideAmounts] = useState(false);
  const [unlocked, setUnlocked] = useState(true);
  const [recentEvents, setRecentEvents] = useState<NativeIncomingMessage[]>([]);

  useEffect(() => {
    const unsubscribe = subscribeIncomingTransactions((msg) => {
      setCapturedCount((c) => c + 1);
      setRecentEvents((prev) => [msg, ...prev].slice(0, 20));
    });
    return unsubscribe;
  }, []);

  const handleEnableSms = async () => {
    const granted = await requestAndroidSmsPermissions();
    setShowSmsDisclosure(false);
    if (granted) {
      const history = await scanPastBankSms(3);
      setCapturedCount(history.length);
      setRecentEvents(history.slice(0, 20));
    }
  };

  const handleBiometricLock = async () => {
    setUnlocked(false);
    const res = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock Kaasu',
    });
    if (res.success) setUnlocked(true);
  };

  if (!unlocked) {
    return (
      <SafeAreaView style={styles.lockScreen}>
        <Text style={styles.lockTitle}>Kaasu is Locked</Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={handleBiometricLock}>
          <Text style={styles.primaryBtnText}>Unlock with Fingerprint</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Play Store Compliant Prominent SMS Disclosure */}
      <Modal visible={showSmsDisclosure} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Automatic Bank & UPI Expense Capture</Text>
            <Text style={styles.modalBody}>
              Kaasu reads SMS strictly from bank and UPI sender IDs (such as XX-HDFCBK, AD-SBIINB)
              on your device to track expenses and budgets automatically.
            </Text>
            <Text style={styles.modalBullet}>• Personal chats and OTPs are ignored automatically.</Text>
            <Text style={styles.modalBullet}>• Raw SMS messages never leave your phone.</Text>
            <Text style={styles.modalBullet}>• You can skip SMS and use notifications, CSV import, or manual entry.</Text>

            <TouchableOpacity style={styles.primaryBtn} onPress={handleEnableSms}>
              <Text style={styles.primaryBtnText}>Allow Bank SMS Reading</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => {
                setShowSmsDisclosure(false);
                openNotificationAccessSettings();
              }}
            >
              <Text style={styles.secondaryBtnText}>Use Payment Notifications Instead</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.ghostBtn}
              onPress={() => setShowSmsDisclosure(false)}
            >
              <Text style={styles.ghostBtnText}>Skip & Use Manually</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Top Header */}
      <View style={styles.header}>
        <Text style={styles.brand}>Kaasu</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={() => setHideAmounts((v) => !v)} style={styles.smallBtn}>
            <Text style={styles.smallBtnText}>{hideAmounts ? 'Show ₹' : 'Hide ₹'}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleBiometricLock} style={styles.smallBtn}>
            <Text style={styles.smallBtnText}>Lock</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Content */}
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heroCard}>
          <Text style={styles.mutedLabel}>Safe to spend today</Text>
          <Text style={styles.heroAmount}>{hideAmounts ? '₹ •••••' : '₹1,380'}</Text>
          <Text style={styles.statusSafe}>On track · 19 days left in month</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Native Android Capture Status</Text>
          <Text style={styles.mutedBody}>
            Active tab: {activeTab} · Bank messages captured on-device: {capturedCount}
          </Text>
          {recentEvents.slice(0, 5).map((ev, idx) => (
            <View key={idx} style={styles.eventRow}>
              <Text style={styles.eventSender}>
                {ev.sender} · {ev.source.toUpperCase()}
              </Text>
              <Text numberOfLines={2} style={styles.eventBody}>
                {ev.body}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* 5-Tab Bottom Navigation Bar */}
      <View style={styles.bottomBar}>
        {(['Home', 'Transactions', 'Budgets', 'People', 'AI'] as TabId[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={styles.tabBtn}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabLabel, activeTab === tab && styles.tabLabelActive]}>
              {tab}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  lockScreen: { flex: 1, backgroundColor: '#0B1120', justifyContent: 'center', alignItems: 'center', padding: 24 },
  lockTitle: { color: '#F8FAFC', fontSize: 22, fontWeight: '700', marginBottom: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  brand: { fontSize: 20, fontWeight: '700', color: '#0F172A' },
  headerActions: { flexDirection: 'row', gap: 8 },
  smallBtn: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  smallBtnText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  content: { padding: 16, gap: 16 },
  heroCard: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 20 },
  mutedLabel: { fontSize: 13, color: '#64748B', fontWeight: '500' },
  heroAmount: { fontSize: 36, fontWeight: '700', color: '#0F172A', marginTop: 6 },
  statusSafe: { fontSize: 13, fontWeight: '600', color: '#059669', marginTop: 6 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 16 },
  sectionTitle: { fontSize: 15, fontWeight: '600', color: '#0F172A', marginBottom: 6 },
  mutedBody: { fontSize: 13, color: '#475569' },
  eventRow: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  eventSender: { fontSize: 12, fontWeight: '600', color: '#0F172A' },
  eventBody: { fontSize: 12, color: '#64748B', marginTop: 2 },
  bottomBar: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingVertical: 10 },
  tabBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  tabLabel: { fontSize: 12, color: '#64748B', fontWeight: '500' },
  tabLabelActive: { color: '#059669', fontWeight: '700' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.65)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 8 },
  modalBody: { fontSize: 14, color: '#334155', lineHeight: 20, marginBottom: 10 },
  modalBullet: { fontSize: 13, color: '#475569', marginBottom: 4 },
  primaryBtn: { backgroundColor: '#059669', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 14 },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
  secondaryBtn: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingVertical: 11, alignItems: 'center', marginTop: 10 },
  secondaryBtnText: { color: '#0F172A', fontWeight: '600', fontSize: 13 },
  ghostBtn: { paddingVertical: 10, alignItems: 'center', marginTop: 6 },
  ghostBtnText: { color: '#64748B', fontSize: 13 },
});
