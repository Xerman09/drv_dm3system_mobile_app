import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useGamification } from '../context/GamificationContext';
import { useUpdate } from '../context/UpdateContext';
import RiderProModal from '../components/RiderProModal';

/**
 * ProfileScreen (Partner Rider Account & Theme Settings)
 * Styled after Philippine Delivery Super-Apps with a Dark Blue Hero ID Banner,
 * Rider Pro Progression Card, Theme Swatches (defaulting to Dark Blue), and System Settings.
 */
export default function ProfileScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user, logout, serverUrl: activeServerUrl } = useAuth();
  const { colors, accentId, setAccent, toggleMode, isDark, presets } = useTheme();
  const {
    currentTier,
    nextTier,
    xp,
    xpInLevel,
    xpNeeded,
    progressRatio,
    streak,
    unlockedBadges,
    allBadges,
  } = useGamification();
  const [proModalVisible, setProModalVisible] = useState(false);
  const {
    currentVersion,
    checking: checkingUpdate,
    updateAvailable,
    updateInfo,
    lastCheckedAt,
    checkForUpdates,
  } = useUpdate();

  async function handleCheckForUpdates() {
    const result = await checkForUpdates({ manual: true });
    if (result.status === 'up-to-date') {
      const msg = `DRV Mobile v${currentVersion} is already up to date.`;
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Up to Date', msg);
      }
    } else if (result.status === 'error') {
      const msg = result.error || 'Could not reach the update server. Please try again later.';
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Update Check Failed', msg);
      }
    }
  }

  function formatLastChecked(isoString) {
    if (!isoString) return 'Not checked yet';
    try {
      const d = new Date(isoString);
      return `Last checked ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } catch {
      return 'Recently checked';
    }
  }

  function handleLogout() {
    if (Platform.OS === 'web') {
      const confirmed = window.confirm('Are you sure you want to end your shift and sign out of DRV?');
      if (confirmed) {
        logout();
      }
    } else {
      Alert.alert('End Rider Shift', 'Are you sure you want to sign out of DRV?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: logout },
      ]);
    }
  }

  const serverUrl = activeServerUrl || 'https://drv.dm3system.com';

  const INFO_ROWS = [
    { icon: 'id-card-outline',          label: 'Partner Rider ID', value: `RDR-${String(user?.id || '62').padStart(4, '0')}` },
    { icon: 'business-outline',         label: 'Assigned Hub',     value: user?.business_name || 'DM3 Logistics Hub' },
    { icon: 'briefcase-outline',        label: 'Account Number',   value: String(user?.acc_no || '1') },
    { icon: 'shield-checkmark-outline', label: 'Accreditation',    value: 'Verified Partner Courier' },
  ];

  const HELP_ROWS = [
    { icon: 'globe-outline', label: 'DRV Dispatch Web Portal', action: () => Linking.openURL(serverUrl) },
    { icon: 'mail-outline',  label: 'Rider Helpdesk & Support', action: () => Linking.openURL('mailto:support@dm3system.com') },
  ];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Dark Blue Super-App Rider Hero Banner */}
        <View
          style={[
            styles.heroBanner,
            {
              backgroundColor: colors.primaryBanner,
              paddingTop: Math.max(insets.top, 0) + 16,
            },
          ]}
        >
          <View style={styles.heroNavRow}>
            <Text style={styles.heroNavEyebrow}>PARTNER RIDER PROFILE</Text>
            <View style={styles.verifiedChip}>
              <View style={styles.verifiedDot} />
              <Text style={styles.verifiedChipText}>VERIFIED FLEET</Text>
            </View>
          </View>

          <View style={styles.identityRow}>
            <View style={[styles.avatarWrap, { backgroundColor: '#2563eb' }]}>
              <Text style={styles.avatarLetter}>
                {(user?.username || 'R').charAt(0).toUpperCase()}
              </Text>
              <View style={styles.statusDot} />
            </View>

            <View style={styles.identityDetails}>
              <Text style={styles.userName}>{user?.username || 'Rider'}</Text>
              <Text style={styles.userSub}>
                {user?.email || user?.business_name || 'DM3 Express Delivery Network'}
              </Text>
              <View style={styles.badgeRow}>
                <View style={styles.hubBadgePill}>
                  <Ionicons name="bicycle" size={12} color="#93c5fd" />
                  <Text style={styles.hubBadgeText}>
                    Hub #{user?.acc_no || '1'} · Active Shift
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.bodyPadding}>
          {/* Section: Rider Pro Tier & Gamification (Floating over Banner) */}
          <View style={[styles.section, styles.floatingFirstSection]}>
            <TouchableOpacity
              style={[styles.proTierCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}
              onPress={() => setProModalVisible(true)}
              activeOpacity={0.85}
            >
              <View style={styles.proTierTop}>
                <View style={[styles.proTierIconWrap, { backgroundColor: currentTier.color }]}>
                  <Ionicons name={currentTier.badgeIcon} size={20} color="#ffffff" />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <View style={styles.proTierTitleRow}>
                    <Text style={[styles.proTierLevel, { color: currentTier.color }]}>
                      RIDER PRO · LEVEL {currentTier.level}
                    </Text>
                    <View style={[styles.proStreakTag, { backgroundColor: isDark ? 'rgba(239,68,68,0.16)' : '#fee2e2' }]}>
                      <Ionicons name="flame" size={12} color="#ef4444" />
                      <Text style={styles.proStreakTagText}>{streak}d Streak</Text>
                    </View>
                  </View>
                  <Text style={[styles.proTierName, { color: colors.text }]}>{currentTier.title}</Text>
                </View>
              </View>

              {/* XP Progress Bar */}
              <View style={styles.proProgressSection}>
                <View style={[styles.proProgressTrack, { backgroundColor: isDark ? '#1e293b' : '#e2e8f0' }]}>
                  <View
                    style={[
                      styles.proProgressBar,
                      { width: `${Math.round(progressRatio * 100)}%`, backgroundColor: currentTier.color },
                    ]}
                  />
                </View>
                <View style={styles.proProgressBottom}>
                  <Text style={[styles.proProgressSub, { color: colors.subtext }]}>
                    {xpInLevel} / {xpNeeded} XP to {nextTier ? `Level ${nextTier.level}` : 'Max'}
                  </Text>
                  <Text style={[styles.proProgressTotal, { color: colors.primary }]}>{xp} XP Total →</Text>
                </View>
              </View>

              {/* Badges preview row */}
              <View style={[styles.proBadgesRow, { borderTopColor: colors.border }]}>
                <View style={styles.proBadgesLeft}>
                  <Text style={[styles.proBadgesLabel, { color: colors.subtext }]}>Badges:</Text>
                  <View style={styles.proBadgesPills}>
                    {allBadges.slice(0, 4).map(b => {
                      const isUnlocked = unlockedBadges.includes(b.id);
                      return (
                        <View
                          key={b.id}
                          style={[
                            styles.proMiniBadge,
                            {
                              backgroundColor: isUnlocked ? b.color : (isDark ? '#1e293b' : '#e2e8f0'),
                              opacity: isUnlocked ? 1 : 0.4,
                            },
                          ]}
                        >
                          <Ionicons name={b.icon} size={11} color="#ffffff" />
                        </View>
                      );
                    })}
                  </View>
                </View>
                <Text style={[styles.proBadgesCount, { color: colors.muted }]}>
                  {unlockedBadges.length}/{allBadges.length} Unlocked
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Section: Activity & Reports */}
          <View style={styles.section}>
            <Text style={[styles.sectionHeader, { color: colors.muted }]}>Dispatch Activity & Logs</Text>
            <View style={[styles.cardGroup, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
              <TouchableOpacity
                style={styles.tableRow}
                onPress={() => navigation?.navigate('History')}
                activeOpacity={0.7}
              >
                <View style={[styles.iconBox, { backgroundColor: colors.tint }]}>
                  <Ionicons name="receipt-outline" size={16} color={colors.primary} />
                </View>
                <View style={styles.rowInfo}>
                  <Text style={[styles.rowValue, { color: colors.text, fontWeight: '700' }]}>
                    Waybill History & e-POD Reports
                  </Text>
                  <Text style={[styles.rowLabel, { color: colors.subtext, marginTop: 1 }]}>
                    Inspect completed drops, signatures & drop-off photos
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.muted} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Section: Appearance & Color Theme */}
          <View style={styles.section}>
            <Text style={[styles.sectionHeader, { color: colors.muted }]}>Appearance & Theme</Text>
            <View style={[styles.cardGroup, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
              {/* Mode Switcher */}
              <View style={styles.tableRow}>
                <View style={[styles.iconBox, { backgroundColor: colors.tint }]}>
                  <Ionicons name={isDark ? 'moon' : 'sunny'} size={15} color={colors.primary} />
                </View>
                <View style={styles.rowInfo}>
                  <Text style={[styles.rowLabel, { color: colors.subtext }]}>Display Mode</Text>
                  <Text style={[styles.rowValue, { color: colors.text }]}>
                    {isDark ? 'Night Shift (Dark)' : 'Daylight (Light)'}
                  </Text>
                </View>
                <View style={[styles.modeSegment, { backgroundColor: colors.chipBackground, borderColor: colors.cardBorder }]}>
                  <TouchableOpacity
                    style={[
                      styles.modeBtn,
                      !isDark && [styles.modeBtnActive, { backgroundColor: colors.surface }],
                    ]}
                    onPress={() => isDark && toggleMode()}
                    activeOpacity={0.75}
                  >
                    <Ionicons name="sunny-outline" size={12} color={!isDark ? colors.primary : colors.muted} />
                    <Text style={[styles.modeBtnText, { color: !isDark ? colors.text : colors.muted }]}>Light</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.modeBtn,
                      isDark && [styles.modeBtnActive, { backgroundColor: colors.surface }],
                    ]}
                    onPress={() => !isDark && toggleMode()}
                    activeOpacity={0.75}
                  >
                    <Ionicons name="moon-outline" size={12} color={isDark ? colors.primary : colors.muted} />
                    <Text style={[styles.modeBtnText, { color: isDark ? colors.text : colors.muted }]}>Dark</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={[styles.rowDivider, { backgroundColor: colors.border }]} />

              {/* Accent Swatches */}
              <View style={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 16 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <Text style={[styles.rowLabel, { color: colors.subtext }]}>Super-App Brand Theme</Text>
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
                            { borderColor: colors.primary, backgroundColor: colors.tint },
                          ],
                        ]}
                        onPress={() => setAccent(preset.id)}
                        activeOpacity={0.75}
                      >
                        <View style={[styles.swatchDot, { backgroundColor: preset.swatch }]}>
                          {isSelected && (
                            <Ionicons name="checkmark" size={11} color="#ffffff" />
                          )}
                        </View>
                        <Text
                          style={[
                            styles.swatchLabel,
                            { color: isSelected ? colors.primary : colors.subtext, fontWeight: isSelected ? '800' : '600' },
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
            <Text style={[styles.sectionHeader, { color: colors.muted }]}>Rider Credentials</Text>
            <View style={[styles.cardGroup, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
              {INFO_ROWS.map((row, idx) => (
                <View key={idx}>
                  <View style={styles.tableRow}>
                    <View style={[styles.iconBox, { backgroundColor: colors.chipBackground }]}>
                      <Ionicons name={row.icon} size={15} color={colors.primary} />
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
            <Text style={[styles.sectionHeader, { color: colors.muted }]}>Dispatch Gateway</Text>
            <View style={[styles.cardGroup, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
              <View style={styles.tableRow}>
                <View style={[styles.iconBox, { backgroundColor: colors.chipBackground }]}>
                  <Ionicons name="server-outline" size={15} color={colors.primary} />
                </View>
                <View style={styles.rowInfo}>
                  <Text style={[styles.rowLabel, { color: colors.subtext }]}>Cloud Endpoint</Text>
                  <Text style={[styles.rowValue, { color: colors.text }]} numberOfLines={1}>{serverUrl}</Text>
                </View>
                <View style={styles.onlineBadge}>
                  <View style={styles.onlinePing} />
                  <Text style={styles.onlineBadgeText}>Online</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Section: App Updates */}
          <View style={styles.section}>
            <Text style={[styles.sectionHeader, { color: colors.muted }]}>App Updates</Text>
            <View style={[styles.cardGroup, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
              <TouchableOpacity
                style={styles.tableRow}
                onPress={handleCheckForUpdates}
                disabled={checkingUpdate}
                activeOpacity={0.7}
              >
                <View style={[styles.iconBox, { backgroundColor: updateAvailable ? colors.tint : colors.chipBackground }]}>
                  <Ionicons
                    name={updateAvailable ? 'cloud-download-outline' : 'refresh-outline'}
                    size={16}
                    color={updateAvailable ? colors.primary : colors.subtext}
                  />
                </View>
                <View style={styles.rowInfo}>
                  <Text style={[styles.rowValue, { color: colors.text }]}>
                    {checkingUpdate
                      ? 'Checking for updates...'
                      : updateAvailable && updateInfo
                        ? `Update Available (v${updateInfo.version})`
                        : 'Check for App Updates'}
                  </Text>
                  <Text style={[styles.rowLabel, { color: colors.subtext, marginTop: 1 }]}>
                    {updateAvailable
                      ? `Installed v${currentVersion} · Tap to view & download APK`
                      : `Installed v${currentVersion} · ${formatLastChecked(lastCheckedAt)}`}
                  </Text>
                </View>
                {checkingUpdate ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : updateAvailable ? (
                  <View style={[styles.updateNewBadge, { backgroundColor: colors.primary }]}>
                    <Text style={[styles.updateNewBadgeText, { color: colors.textOnPrimary }]}>NEW</Text>
                  </View>
                ) : (
                  <Ionicons name="chevron-forward" size={16} color={colors.muted} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Section: Support */}
          <View style={styles.section}>
            <Text style={[styles.sectionHeader, { color: colors.muted }]}>Help & Support</Text>
            <View style={[styles.cardGroup, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
              {HELP_ROWS.map((row, idx) => (
                <View key={idx}>
                  <TouchableOpacity
                    style={styles.tableRow}
                    onPress={row.action}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.iconBox, { backgroundColor: colors.chipBackground }]}>
                      <Ionicons name={row.icon} size={15} color={colors.primary} />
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
              style={[
                styles.signOutButton,
                isDark && { backgroundColor: 'rgba(225, 29, 72, 0.14)', borderColor: 'rgba(225, 29, 72, 0.35)' },
              ]}
              onPress={handleLogout}
              activeOpacity={0.8}
            >
              <Ionicons name="log-out-outline" size={17} color="#e11d48" />
              <Text style={styles.signOutText}>End Shift & Sign Out</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.appVersion, { color: colors.muted }]}>
            DRV Express Partner v{currentVersion} · Logistics Dispatch System
          </Text>
        </View>
      </ScrollView>

      {/* Rider Pro Detail Modal */}
      <RiderProModal
        visible={proModalVisible}
        onClose={() => setProModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  heroBanner: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 38,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
  },
  heroNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  heroNavEyebrow: {
    color: '#93c5fd',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  verifiedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  verifiedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
  },
  verifiedChipText: {
    color: '#6ee7b7',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  avatarWrap: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 2.5,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  avatarLetter: {
    color: '#ffffff',
    fontSize: 25,
    fontWeight: '800',
  },
  statusDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#10b981',
    borderWidth: 2.5,
    borderColor: '#0f2350',
  },
  identityDetails: {
    flex: 1,
  },
  userName: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 2,
    letterSpacing: -0.3,
  },
  userSub: {
    color: '#cbd5e1',
    fontSize: 12.5,
    fontWeight: '500',
    marginBottom: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  hubBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  hubBadgeText: {
    color: '#e2e8f0',
    fontSize: 11,
    fontWeight: '700',
  },
  bodyPadding: {
    paddingHorizontal: 16,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  floatingFirstSection: {
    marginTop: -22,
  },
  proTierCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  proTierTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  proTierIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proTierTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  proTierLevel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  proStreakTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    gap: 4,
  },
  proStreakTagText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ef4444',
  },
  proTierName: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  proProgressSection: {
    gap: 6,
  },
  proProgressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  proProgressBar: {
    height: '100%',
    borderRadius: 3,
  },
  proProgressBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  proProgressSub: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  proProgressTotal: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  proBadgesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  proBadgesLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  proBadgesLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  proBadgesPills: {
    flexDirection: 'row',
    gap: 5,
  },
  proMiniBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proBadgesCount: {
    fontSize: 11,
    fontWeight: '700',
  },

  // Sections
  section: {
    marginBottom: 18,
  },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 8,
    marginLeft: 4,
  },
  cardGroup: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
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
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInfo: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 1,
  },
  rowValue: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  rowDivider: {
    height: 1,
    marginLeft: 58,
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
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  modeBtnActive: {
    borderRadius: 999,
  },
  modeBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },

  // Swatch Grid
  activeAccentTag: {
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 999,
  },
  activeAccentText: {
    fontSize: 10.5,
    fontWeight: '800',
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
    paddingVertical: 9,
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

  // Online Status
  onlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  onlinePing: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
  },
  onlineBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
  },

  // App Updates Badge
  updateNewBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  updateNewBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },

  // Sign Out
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff1f2',
    borderRadius: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#fecdd3',
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#e11d48',
  },
  appVersion: {
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 4,
  },
});
