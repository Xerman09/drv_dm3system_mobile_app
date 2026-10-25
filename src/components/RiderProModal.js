import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGamification } from '../context/GamificationContext';
import { useTheme } from '../context/ThemeContext';

export default function RiderProModal({ visible, onClose }) {
  const {
    xp,
    currentTier,
    nextTier,
    xpInLevel,
    xpNeeded,
    progressRatio,
    streak,
    dailyQuests,
    allBadges,
    unlockedBadges,
  } = useGamification();
  const { colors, isDark } = useTheme();

  if (!visible) return null;

  return (
    <Modal
      transparent
      animationType="slide"
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.container,
            {
              backgroundColor: isDark ? '#121215' : '#ffffff',
              borderColor: isDark ? '#27272a' : '#e4e4e7',
            },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={styles.headerLeft}>
              <View style={[styles.headerIconWrap, { backgroundColor: colors.tint }]}>
                <Ionicons name="trophy" size={18} color={colors.primary} />
              </View>
              <View>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Rider Pro Hub</Text>
                <Text style={[styles.headerSub, { color: colors.subtext }]}>Driver Tiers & Quests</Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: colors.chipBackground }]}
              onPress={onClose}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={18} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Level Tier Card */}
            <View
              style={[
                styles.tierCard,
                {
                  backgroundColor: isDark ? '#1a1a20' : '#f8fafc',
                  borderColor: currentTier.color,
                },
              ]}
            >
              <View style={styles.tierTopRow}>
                <View style={styles.tierBadge}>
                  <View style={[styles.tierIconCircle, { backgroundColor: currentTier.color }]}>
                    <Ionicons name={currentTier.badgeIcon} size={22} color="#ffffff" />
                  </View>
                  <View>
                    <Text style={[styles.tierLevelText, { color: currentTier.color }]}>
                      LEVEL {currentTier.level}
                    </Text>
                    <Text style={[styles.tierTitle, { color: colors.text }]}>
                      {currentTier.title}
                    </Text>
                  </View>
                </View>

                {/* Streak Counter */}
                <View
                  style={[
                    styles.streakBadge,
                    {
                      backgroundColor: isDark ? 'rgba(239,68,68,0.15)' : '#fee2e2',
                      borderColor: '#f87171',
                    },
                  ]}
                >
                  <Ionicons name="flame" size={16} color="#ef4444" />
                  <Text style={styles.streakText}>{streak}d Streak</Text>
                </View>
              </View>

              {/* Progress bar */}
              <View style={styles.progressContainer}>
                <View style={styles.progressLabelRow}>
                  <Text style={[styles.progressLabel, { color: colors.subtext }]}>
                    {nextTier ? `Next: Level ${nextTier.level} (${nextTier.title})` : 'Max Tier Reached'}
                  </Text>
                  <Text style={[styles.progressXp, { color: colors.text }]}>
                    {xp} XP Total
                  </Text>
                </View>
                <View
                  style={[
                    styles.progressTrack,
                    { backgroundColor: isDark ? '#27272a' : '#e2e8f0' },
                  ]}
                >
                  <View
                    style={[
                      styles.progressBar,
                      {
                        width: `${Math.round(progressRatio * 100)}%`,
                        backgroundColor: currentTier.color,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.progressRatioText, { color: colors.muted }]}>
                  {xpInLevel} / {xpNeeded} XP to next tier
                </Text>
              </View>
            </View>

            {/* Daily Quests Section */}
            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Daily Quests</Text>
                <Text style={[styles.sectionSub, { color: colors.muted }]}>Resets Midnight</Text>
              </View>

              <View style={styles.questsList}>
                {dailyQuests.map((quest) => (
                  <View
                    key={quest.id}
                    style={[
                      styles.questCard,
                      {
                        backgroundColor: isDark ? '#1a1a20' : '#f8fafc',
                        borderColor: quest.completed ? '#10b981' : (isDark ? '#27272a' : '#e4e4e7'),
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.questIconWrap,
                        {
                          backgroundColor: quest.completed
                            ? '#10b981'
                            : (isDark ? '#27272a' : '#e2e8f0'),
                        },
                      ]}
                    >
                      <Ionicons
                        name={quest.completed ? 'checkmark-circle' : quest.icon}
                        size={18}
                        color={quest.completed ? '#ffffff' : colors.subtext}
                      />
                    </View>

                    <View style={styles.questInfo}>
                      <View style={styles.questTop}>
                        <Text style={[styles.questTitle, { color: colors.text }]}>
                          {quest.title}
                        </Text>
                        <Text style={[styles.questXp, { color: quest.completed ? '#10b981' : colors.primary }]}>
                          +{quest.xpReward} XP
                        </Text>
                      </View>
                      <Text style={[styles.questDesc, { color: colors.subtext }]}>
                        {quest.desc}
                      </Text>

                      {/* Mini quest progress track */}
                      <View
                        style={[
                          styles.questTrack,
                          { backgroundColor: isDark ? '#27272a' : '#e2e8f0' },
                        ]}
                      >
                        <View
                          style={[
                            styles.questBar,
                            {
                              width: `${Math.round((quest.progress / quest.target) * 100)}%`,
                              backgroundColor: quest.completed ? '#10b981' : colors.primary,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* Badges Trophy Showcase */}
            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Driver Badges</Text>
                <Text style={[styles.sectionSub, { color: colors.muted }]}>
                  {unlockedBadges.length} / {allBadges.length} Unlocked
                </Text>
              </View>

              <View style={styles.badgesGrid}>
                {allBadges.map((badge) => {
                  const isUnlocked = unlockedBadges.includes(badge.id);
                  return (
                    <View
                      key={badge.id}
                      style={[
                        styles.badgeGridCard,
                        {
                          backgroundColor: isDark ? '#1a1a20' : '#f8fafc',
                          borderColor: isUnlocked ? badge.color : (isDark ? '#27272a' : '#e4e4e7'),
                          opacity: isUnlocked ? 1 : 0.45,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.badgeIconCircle,
                          {
                            backgroundColor: isUnlocked
                              ? badge.color
                              : (isDark ? '#27272a' : '#e2e8f0'),
                          },
                        ]}
                      >
                        <Ionicons
                          name={isUnlocked ? badge.icon : badge.iconOutline}
                          size={20}
                          color={isUnlocked ? '#ffffff' : colors.muted}
                        />
                      </View>
                      <Text style={[styles.badgeCardTitle, { color: colors.text }]}>
                        {badge.title}
                      </Text>
                      <Text style={[styles.badgeCardDesc, { color: colors.subtext }]}>
                        {badge.desc}
                      </Text>
                      {isUnlocked && (
                        <View style={[styles.unlockedTag, { backgroundColor: isDark ? 'rgba(16,185,129,0.15)' : '#ecfdf5' }]}>
                          <Text style={styles.unlockedTagText}>UNLOCKED</Text>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '88%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  headerSub: {
    fontSize: 11,
    fontWeight: '500',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    gap: 20,
  },
  tierCard: {
    padding: 18,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  tierTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  tierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tierIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tierLevelText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  tierTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    gap: 5,
  },
  streakText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ef4444',
  },
  progressContainer: {
    gap: 6,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  progressXp: {
    fontSize: 13,
    fontWeight: '800',
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 4,
  },
  progressRatioText: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  section: {
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  sectionSub: {
    fontSize: 11,
    fontWeight: '600',
  },
  questsList: {
    gap: 10,
  },
  questCard: {
    flexDirection: 'row',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 12,
  },
  questIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  questInfo: {
    flex: 1,
    gap: 4,
  },
  questTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  questTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  questXp: {
    fontSize: 12,
    fontWeight: '800',
  },
  questDesc: {
    fontSize: 11,
  },
  questTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 4,
  },
  questBar: {
    height: '100%',
    borderRadius: 2,
  },
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  badgeGridCard: {
    width: '48%',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    textAlign: 'center',
    gap: 6,
  },
  badgeIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  badgeCardTitle: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  badgeCardDesc: {
    fontSize: 10,
    textAlign: 'center',
    lineHeight: 14,
  },
  unlockedTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    marginTop: 4,
  },
  unlockedTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#10b981',
    letterSpacing: 0.5,
  },
});
