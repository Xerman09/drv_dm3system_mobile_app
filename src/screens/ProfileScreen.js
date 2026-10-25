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

export default function ProfileScreen({ navigation }) {
  const { user, logout } = useAuth();

  function handleLogout() {
    if (Platform.OS === 'web') {
      const confirmed = window.confirm('Are you sure you want to sign out of DRV?');
      if (confirmed) {
        logout();
      }
    } else {
      Alert.alert('Sign Out', 'Are you sure you want to sign out of DRV?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: logout },
      ]);
    }
  }

  const serverUrl = 'https://drv.dm3system.com';

  const INFO_ROWS = [
    { icon: 'person-outline',    label: 'Rider ID',  value: String(user?.id || '62') },
    { icon: 'business-outline',  label: 'Business',  value: user?.business_name || 'DM3 System' },
    { icon: 'briefcase-outline', label: 'Account',   value: user?.acc_no || 'Standard' },
    { icon: 'shield-checkmark-outline', label: 'Role', value: 'Verified Driver' },
  ];

  const HELP_ROWS = [
    { icon: 'globe-outline', label: 'System Portal', action: () => Linking.openURL(serverUrl) },
    { icon: 'mail-outline',  label: 'Contact Support', action: () => Linking.openURL('mailto:support@dm3system.com') },
  ];

  return (
    <View style={styles.root}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => {
            if (navigation?.canGoBack()) {
              navigation.goBack();
            } else {
              navigation?.navigate('Deliveries');
            }
          }}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={20} color="#09090b" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Account</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* User Identity Card */}
        <View style={styles.identityCard}>
          <View style={styles.avatarWrap}>
            <Text style={styles.avatarLetter}>
              {(user?.username || 'R').charAt(0).toUpperCase()}
            </Text>
            <View style={styles.statusDot} />
          </View>

          <View style={styles.identityDetails}>
            <Text style={styles.userName}>{user?.username || 'Rider'}</Text>
            <Text style={styles.userSub}>{user?.email || user?.business_name || 'DM3 Delivery System'}</Text>
            <View style={styles.badgeRow}>
              <View style={styles.badgePill}>
                <View style={styles.badgeDot} />
                <Text style={styles.badgeText}>Active Session</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Section: Account Details */}
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Rider Information</Text>
          <View style={styles.cardGroup}>
            {INFO_ROWS.map((row, idx) => (
              <View key={idx}>
                <View style={styles.tableRow}>
                  <View style={styles.iconBox}>
                    <Ionicons name={row.icon} size={15} color="#52525b" />
                  </View>
                  <View style={styles.rowInfo}>
                    <Text style={styles.rowLabel}>{row.label}</Text>
                    <Text style={styles.rowValue}>{row.value}</Text>
                  </View>
                </View>
                {idx < INFO_ROWS.length - 1 && <View style={styles.rowDivider} />}
              </View>
            ))}
          </View>
        </View>

        {/* Section: Network & Server */}
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Service Connection</Text>
          <View style={styles.cardGroup}>
            <View style={styles.tableRow}>
              <View style={styles.iconBox}>
                <Ionicons name="server-outline" size={15} color="#52525b" />
              </View>
              <View style={styles.rowInfo}>
                <Text style={styles.rowLabel}>API Gateway</Text>
                <Text style={styles.rowValue} numberOfLines={1}>{serverUrl}</Text>
              </View>
              <View style={styles.onlineBadge}>
                <View style={styles.onlinePing} />
                <Text style={styles.onlineBadgeText}>Connected</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Section: Support */}
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Support & Resources</Text>
          <View style={styles.cardGroup}>
            {HELP_ROWS.map((row, idx) => (
              <View key={idx}>
                <TouchableOpacity
                  style={styles.tableRow}
                  onPress={row.action}
                  activeOpacity={0.6}
                >
                  <View style={styles.iconBox}>
                    <Ionicons name={row.icon} size={15} color="#52525b" />
                  </View>
                  <Text style={[styles.rowValue, { flex: 1 }]}>{row.label}</Text>
                  <Ionicons name="chevron-forward" size={16} color="#a1a1aa" />
                </TouchableOpacity>
                {idx < HELP_ROWS.length - 1 && <View style={styles.rowDivider} />}
              </View>
            ))}
          </View>
        </View>

        {/* Section: Logout */}
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.signOutButton}
            onPress={handleLogout}
            activeOpacity={0.8}
          >
            <Ionicons name="log-out-outline" size={16} color="#e11d48" />
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.appVersion}>DRV Mobile v1.0.0 · DM3 Delivery Network</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#fbfbfb',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f4f4f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#09090b',
    letterSpacing: -0.2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
  },

  // Identity Card
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
    gap: 16,
  },
  avatarWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#09090b',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarLetter: {
    fontSize: 24,
    fontWeight: '700',
    color: '#ffffff',
  },
  statusDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: '#10b981',
    borderWidth: 2.5,
    borderColor: '#ffffff',
  },
  identityDetails: {
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#09090b',
    marginBottom: 2,
    letterSpacing: -0.3,
  },
  userSub: {
    fontSize: 12,
    color: '#71717a',
    fontWeight: '500',
    marginBottom: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#047857',
  },

  // Sections
  section: {
    marginBottom: 18,
  },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#a1a1aa',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
    marginLeft: 4,
  },
  cardGroup: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  iconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#f4f4f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInfo: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '500',
    marginBottom: 1,
  },
  rowValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#09090b',
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#f4f4f5',
    marginLeft: 54,
  },

  // Online connection badge
  onlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  onlinePing: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#10b981',
  },
  onlineBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#047857',
  },

  // Sign out
  signOutButton: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#e11d48',
  },

  appVersion: {
    textAlign: 'center',
    fontSize: 11,
    color: '#a1a1aa',
    fontWeight: '500',
    marginTop: 8,
  },
});
