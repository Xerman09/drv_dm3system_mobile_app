import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGamification } from '../context/GamificationContext';
import { useTheme } from '../context/ThemeContext';

export default function CelebrationModal({ onDismiss }) {
  const { celebration, clearCelebration } = useGamification();
  const { colors, isDark } = useTheme();

  const scaleAnim = useRef(new Animated.Value(0.7)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    if (celebration) {
      scaleAnim.setValue(0.7);
      opacityAnim.setValue(0);
      floatAnim.setValue(20);

      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 6,
          tension: 70,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 250,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.spring(floatAnim, {
          toValue: 0,
          friction: 6,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    }
  }, [celebration]);

  if (!celebration) return null;

  function handleClose() {
    clearCelebration();
    if (onDismiss) onDismiss();
  }

  const { xpGained, leveledUp, newLevel, newBadges, stopBarcode } = celebration;

  return (
    <Modal
      transparent
      animationType="fade"
      visible={!!celebration}
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop}>
        <Animated.View
          style={[
            styles.modalCard,
            {
              backgroundColor: isDark ? '#141417' : '#ffffff',
              borderColor: isDark ? '#27272a' : '#e4e4e7',
              transform: [{ scale: scaleAnim }, { translateY: floatAnim }],
              opacity: opacityAnim,
            },
          ]}
        >
          {/* Top Crest / Sparkle Glow */}
          <View style={[styles.crestGlow, { backgroundColor: colors.tint }]}>
            <View style={[styles.crestIconWrap, { backgroundColor: colors.primary }]}>
              <Ionicons
                name={leveledUp ? 'trophy' : 'checkmark-done'}
                size={32}
                color={colors.textOnPrimary}
              />
            </View>
          </View>

          {/* Title */}
          <Text style={[styles.modalTitle, { color: colors.text }]}>
            {leveledUp ? 'LEVEL UP!' : 'Stop Delivered!'}
          </Text>

          <Text style={[styles.modalSub, { color: colors.subtext }]}>
            Stop #{stopBarcode || 'Completed'} recorded successfully
          </Text>

          {/* XP Gained Capsule */}
          <View
            style={[
              styles.xpPill,
              {
                backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : '#e0f2fe',
                borderColor: isDark ? '#0284c7' : '#bae6fd',
              },
            ]}
          >
            <Ionicons name="sparkles" size={16} color="#0284c7" />
            <Text style={styles.xpText}>+{xpGained} XP Earned</Text>
          </View>

          {/* If Leveled Up */}
          {leveledUp && newLevel && (
            <View
              style={[
                styles.levelUpCard,
                {
                  backgroundColor: isDark ? '#1f1f24' : '#f8fafc',
                  borderColor: newLevel.color || colors.primary,
                },
              ]}
            >
              <Ionicons name="ribbon" size={20} color={newLevel.color || colors.primary} />
              <View style={{ marginLeft: 10, flex: 1 }}>
                <Text style={[styles.levelUpHeading, { color: colors.text }]}>
                  Promoted to {newLevel.title}
                </Text>
                <Text style={[styles.levelUpSub, { color: colors.subtext }]}>
                  Tier Level {newLevel.level} Unlocked!
                </Text>
              </View>
            </View>
          )}

          {/* If New Badges Unlocked */}
          {newBadges && newBadges.length > 0 && (
            <View style={styles.badgeSection}>
              <Text style={[styles.badgeSectionTitle, { color: colors.muted }]}>
                BADGE UNLOCKED
              </Text>
              <View style={styles.badgesRow}>
                {newBadges.map((badge, idx) => (
                  <View
                    key={badge.id || idx}
                    style={[
                      styles.unlockedBadgePill,
                      {
                        backgroundColor: isDark ? '#222228' : '#f1f5f9',
                        borderColor: badge.color,
                      },
                    ]}
                  >
                    <Ionicons name={badge.icon} size={16} color={badge.color} />
                    <Text style={[styles.unlockedBadgeName, { color: colors.text }]}>
                      {badge.title}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Action Button */}
          <TouchableOpacity
            style={[styles.continueBtn, { backgroundColor: colors.primary }]}
            onPress={handleClose}
            activeOpacity={0.85}
          >
            <Text style={[styles.continueBtnText, { color: colors.textOnPrimary }]}>
              Continue Route
            </Text>
            <Ionicons name="arrow-forward" size={16} color={colors.textOnPrimary} />
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    borderWidth: 1.5,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  crestGlow: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  crestIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 4,
    textAlign: 'center',
  },
  modalSub: {
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 16,
  },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    gap: 8,
    marginBottom: 16,
  },
  xpText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0284c7',
    letterSpacing: 0.2,
  },
  levelUpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    width: '100%',
    marginBottom: 14,
  },
  levelUpHeading: {
    fontSize: 14,
    fontWeight: '700',
  },
  levelUpSub: {
    fontSize: 12,
    marginTop: 2,
  },
  badgeSection: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 16,
  },
  badgeSectionTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  unlockedBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1.5,
    gap: 6,
  },
  unlockedBadgeName: {
    fontSize: 12,
    fontWeight: '700',
  },
  continueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: 48,
    borderRadius: 14,
    gap: 8,
    marginTop: 4,
  },
  continueBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
