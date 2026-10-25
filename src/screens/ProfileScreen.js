import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';

export default function ProfileScreen() {
  const { user, logout } = useAuth();

  function handleLogout() {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: logout },
    ]);
  }

  const serverUrl = 'https://drv.dm3system.com';

  const INFO_ROWS = [
    { icon: 'person-outline',       label: 'Rider ID',  value: user?.id || '—' },
    { icon: 'building-outline',     label: 'Business',  value: user?.business_name || '—' },
    { icon: 'briefcase-outline',    label: 'Account',   value: user?.acc_no || '—' },
    { icon: 'shield-outline',       label: 'Role',      value: 'Rider / Driver' },
  ];

  const HELP_ROWS = [
    { icon: 'globe-outline', label: 'System Portal', action: () => Linking.openURL(serverUrl) },
    { icon: 'mail-outline',  label: 'Contact Support', action: () => Linking.openURL('mailto:support@dm3system.com') },
  ];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
      </View>

      {/* Identity card */}
      <View style={styles.identityCard}>
        <View style={styles.avatarRing}>
          <Text style={styles.avatarLetter}>
            {(user?.username || 'R').charAt(0).toUpperCase()}
          </Text>
          <View style={styles.onlineDot} />
        </View>

        <Text style={styles.idName}>{user?.username || 'Rider'}</Text>
        <Text style={styles.idSub}>{user?.email || user?.business_name || 'DM3 System'}</Text>

        <View style={styles.idPill}>
          <View style={styles.idPillDot} />
          <Text style={styles.idPillText}>Active Session</Text>
        </View>
      </View>

      {/* Info section */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Account Details</Text>
        <View style={styles.infoCard}>
          {INFO_ROWS.map((row, i) => (
            <View key={i}>
              <View style={styles.infoRow}>
                <View style={styles.infoIconWrap}>
                  <Ionicons name={row.icon} size={15} color="#6e6e73" />
                </View>
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>{row.label}</Text>
                  <Text style={styles.infoValue}>{row.value}</Text>
                </View>
              </View>
              {i < INFO_ROWS.length - 1 && <View style={styles.rowDivider} />}
            </View>
          ))}
        </View>
      </View>

      {/* API Status */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Connection</Text>
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <View style={styles.infoIconWrap}>
              <Ionicons name="server-outline" size={15} color="#6e6e73" />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>API Server</Text>
              <Text style={styles.infoValue} numberOfLines={1}>{serverUrl}</Text>
            </View>
            <View style={styles.connectedBadge}>
              <View style={styles.connectedDot} />
              <Text style={styles.connectedText}>Online</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Help */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Help</Text>
        <View style={styles.infoCard}>
          {HELP_ROWS.map((row, i) => (
            <View key={i}>
              <TouchableOpacity style={styles.infoRow} onPress={row.action} activeOpacity={0.7}>
                <View style={styles.infoIconWrap}>
                  <Ionicons name={row.icon} size={15} color="#6e6e73" />
                </View>
                <Text style={[styles.infoValue, { flex: 1, color: '#0a0a0f' }]}>{row.label}</Text>
                <Ionicons name="arrow-forward" size={14} color="#aeaeb2" />
              </TouchableOpacity>
              {i < HELP_ROWS.length - 1 && <View style={styles.rowDivider} />}
            </View>
          ))}
        </View>
      </View>

      {/* Sign Out */}
      <View style={styles.section}>
        <TouchableOpacity style={styles.signOutBtn} onPress={handleLogout} activeOpacity={0.85}>
          <Ionicons name="log-out-outline" size={17} color="#ff3b30" />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <Text style={styles.footer}>DRV — DM3 System · v1.0.0</Text>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f2f2f7' },
  scroll: { padding: 20, paddingBottom: 60 },

  // Header
  header: {
    paddingTop: Platform.OS === 'ios' ? 8 : 12,
    marginBottom: 24,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0a0a0f',
    letterSpacing: -0.5,
  },

  // Identity card
  identityCard: {
    backgroundColor: '#0a0a0f',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 10,
  },
  avatarRing: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#1c1c1e',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    position: 'relative',
  },
  avatarLetter: {
    fontSize: 30,
    fontWeight: '800',
    color: '#ffffff',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#34c759',
    borderWidth: 2.5,
    borderColor: '#0a0a0f',
  },
  idName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 4,
  },
  idSub: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.5)',
    fontWeight: '500',
    marginBottom: 16,
  },
  idPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  idPillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34c759',
  },
  idPillText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '600',
  },

  // Section
  section: { marginBottom: 16 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#aeaeb2',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  infoCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  infoIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#f2f2f7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoContent: { flex: 1 },
  infoLabel: {
    fontSize: 11,
    color: '#aeaeb2',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0a0a0f',
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#f2f2f7',
    marginLeft: 60,
  },

  // Connected badge
  connectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#edfaf2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  connectedDot: {
    width: 5,
    height: 5,
    borderRadius: 999,
    backgroundColor: '#34c759',
  },
  connectedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1a7a3a',
  },

  // Sign out
  signOutBtn: {
    height: 52,
    borderRadius: 16,
    backgroundColor: '#fff0ef',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ff3b30',
  },

  footer: {
    textAlign: 'center',
    fontSize: 11,
    color: '#aeaeb2',
    fontWeight: '500',
    marginTop: 12,
  },
});
