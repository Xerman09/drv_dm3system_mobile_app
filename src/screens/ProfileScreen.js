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
import { useTheme } from '../context/ThemeContext';

export default function ProfileScreen({ navigation }) {
  const { user, logout } = useAuth();
  const { colors, accentId, setAccent, toggleMode, isDark, presets } = useTheme();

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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header Bar */}
      <View style={[styles.headerBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: colors.chipBackground }]}
          onPress={() => {
            if (navigation?.canGoBack()) {
              navigation.goBack();
            } else {
              navigation?.navigate('Deliveries');
            }
          }}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Account</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* User Identity Card */}
        <View style={[styles.identityCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <View style={[styles.avatarWrap, { backgroundColor: colors.primary }]}>
            <Text style={[styles.avatarLetter, { color: colors.textOnPrimary }]}>
              {(user?.username || 'R').charAt(0).toUpperCase()}
            </Text>
            <View style={[styles.statusDot, { borderColor: colors.surface }]} />
          </View>

          <View style={styles.identityDetails}>
            <Text style={[styles.userName, { color: colors.text }]}>{user?.username || 'Rider'}</Text>
            <Text style={[styles.userSub, { color: colors.subtext }]}>
              {user?.email || user?.business_name || 'DM3 Delivery System'}
            </Text>
            <View style={styles.badgeRow}>
              <View style={[styles.badgePill, { backgroundColor: colors.tint, borderColor: colors.tintBorder, borderWidth: 1 }]}>
                <View style={[styles.badgeDot, { backgroundColor: colors.primary }]} />
                <Text style={[styles.badgeText, { color: colors.primary }]}>Active Session</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Section: Appearance & Color Theme */}
        <View style={styles.section}>
          <Text style={[styles.sectionHeader, { color: colors.muted }]}>Appearance & Colors</Text>
          <View style={[styles.cardGroup, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
            
            {/* Mode Switcher */}
            <View style={styles.tableRow}>
              <View style={[styles.iconBox, { backgroundColor: colors.chipBackground }]}>
                <Ionicons name={isDark ? "moon" : "sunny"} size={15} color={colors.primary} />
              </View>
              <View style={styles.rowInfo}>
                <Text style={[styles.rowLabel, { color: colors.subtext }]}>Interface Style</Text>
                <Text style={[styles.rowValue, { color: colors.text }]}>
                  {isDark ? 'Dark Mode' : 'Light Mode'}
                </Text>
              </View>
              <View style={[styles.modeSegment, { backgroundColor: colors.chipBackground, borderColor: colors.cardBorder }]}>
                <TouchableOpacity
                  style={[
                    styles.modeBtn,
                    !isDark && [styles.modeBtnActive, { backgroundColor: colors.surface, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 3 }],
                  ]}
                  onPress={() => isDark && toggleMode()}
                  activeOpacity={0.7}
                >
                  <Ionicons name="sunny-outline" size={12} color={!isDark ? colors.text : colors.muted} />
                  <Text style={[styles.modeBtnText, { color: !isDark ? colors.text : colors.muted }]}>Light</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.modeBtn,
                    isDark && [styles.modeBtnActive, { backgroundColor: colors.surface, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 3 }],
                  ]}
                  onPress={() => !isDark && toggleMode()}
                  activeOpacity={0.7}
                >
                  <Ionicons name="moon-outline" size={12} color={isDark ? colors.text : colors.muted} />
                  <Text style={[styles.modeBtnText, { color: isDark ? colors.text : colors.muted }]}>Dark</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={[styles.rowDivider, { backgroundColor: colors.border }]} />

            {/* Accent Swatches */}
            <View style={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 16 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <Text style={[styles.rowLabel, { color: colors.subtext }]}>Color Palette</Text>
                <View style={[styles.activeAccentTag, { backgroundColor: colors.tint, borderColor: colors.tintBorder, borderWidth: 1 }]}>
                  <Text style={[styles.activeAccentText, { color: colors.primary }]}>{colors.name}</Text>
                </View>
              </View>

              <View style={styles.swatchGrid}>
                {presets.map((preset) => {
                  const isSelected = preset.id === accentId;
                  return (
                    <TouchableOpacity
                      key={preset.id}
                      style={[
                        styles.swatchCard,
                        { backgroundColor: colors.chipBackground },
                        isSelected && [
                          styles.swatchCardActive,
                          { borderColor: colors.primary, backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : colors.tint },
                        ],
                      ]}
                      onPress={() => setAccent(preset.id)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.swatchDot, { backgroundColor: preset.swatch }]}>
                        {isSelected && (
                          <Ionicons name="checkmark" size={11} color="#ffffff" />
                        )}
                      </View>
                      <Text
                        style={[
                          styles.swatchLabel,
                          { color: isSelected ? colors.primary : colors.subtext, fontWeight: isSelected ? '700' : '500' },
                        ]}
                      >
                        {preset.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

          </View>
        </View>

        {/* Section: Account Details */}
        <View style={styles.section}>
          <Text style={[styles.sectionHeader, { color: colors.muted }]}>Rider Information</Text>
          <View style={[styles.cardGroup, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
            {INFO_ROWS.map((row, idx) => (
              <View key={idx}>
                <View style={styles.tableRow}>
                  <View style={[styles.iconBox, { backgroundColor: colors.chipBackground }]}>
                    <Ionicons name={row.icon} size={15} color={colors.subtext} />
                  </View>
                  <View style={styles.rowInfo}>
                    <Text style={[styles.rowLabel, { color: colors.subtext }]}>{row.label}</Text>
                    <Text style={[styles.rowValue, { color: colors.text }]}>{row.value}</Text>
                  </View>
                </View>
                {idx < INFO_ROWS.length - 1 && <View style={[styles.rowDivider, { backgroundColor: colors.border }]} />}
              </View>
            ))}
          </View>
        </View>

        {/* Section: Network & Server */}
        <View style={styles.section}>
          <Text style={[styles.sectionHeader, { color: colors.muted }]}>Service Connection</Text>
          <View style={[styles.cardGroup, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
            <View style={styles.tableRow}>
              <View style={[styles.iconBox, { backgroundColor: colors.chipBackground }]}>
                <Ionicons name="server-outline" size={15} color={colors.subtext} />
              </View>
              <View style={styles.rowInfo}>
                <Text style={[styles.rowLabel, { color: colors.subtext }]}>API Gateway</Text>
                <Text style={[styles.rowValue, { color: colors.text }]} numberOfLines={1}>{serverUrl}</Text>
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
          <Text style={[styles.sectionHeader, { color: colors.muted }]}>Support & Resources</Text>
          <View style={[styles.cardGroup, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
            {HELP_ROWS.map((row, idx) => (
              <View key={idx}>
                <TouchableOpacity
                  style={styles.tableRow}
                  onPress={row.action}
                  activeOpacity={0.6}
                >
                  <View style={[styles.iconBox, { backgroundColor: colors.chipBackground }]}>
                    <Ionicons name={row.icon} size={15} color={colors.subtext} />
                  </View>
                  <Text style={[styles.rowValue, { flex: 1, color: colors.text }]}>{row.label}</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.muted} />
                </TouchableOpacity>
                {idx < HELP_ROWS.length - 1 && <View style={[styles.rowDivider, { backgroundColor: colors.border }]} />}
              </View>
            ))}
          </View>
        </View>

        {/* Section: Logout */}
        <View style={styles.section}>
          <TouchableOpacity
            style={[styles.signOutButton, isDark && { backgroundColor: '#2a1215', borderColor: '#4c1d24' }]}
            onPress={handleLogout}
            activeOpacity={0.8}
          >
            <Ionicons name="log-out-outline" size={16} color="#e11d48" />
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.appVersion, { color: colors.muted }]}>DRV Mobile v1.0.0 · DM3 Delivery Network</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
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
    borderRadius: 18,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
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
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarLetter: {
    fontSize: 24,
    fontWeight: '700',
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
  },
  identityDetails: {
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 2,
    letterSpacing: -0.3,
  },
  userSub: {
    fontSize: 12,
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
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },

  // Sections
  section: {
    marginBottom: 18,
  },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
    marginLeft: 4,
  },
  cardGroup: {
    borderRadius: 16,
    borderWidth: 1,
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInfo: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 11,
    fontWeight: '500',
    marginBottom: 1,
  },
  rowValue: {
    fontSize: 13,
    fontWeight: '600',
  },
  rowDivider: {
    height: 1,
    marginLeft: 54,
  },

  // Segmented Mode Switcher
  modeSegment: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 2,
    borderWidth: 1,
  },
  modeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  modeBtnActive: {
    borderRadius: 999,
  },
  modeBtnText: {
    fontSize: 11,
    fontWeight: '600',
  },

  // Swatch Grid
  activeAccentTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  activeAccentText: {
    fontSize: 10,
    fontWeight: '700',
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  swatchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'transparent',
    minWidth: '30%',
    flex: 1,
  },
  swatchCardActive: {
    borderWidth: 1.5,
  },
  swatchDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchLabel: {
    fontSize: 12,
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
    fontWeight: '500',
    marginTop: 8,
  },
});
