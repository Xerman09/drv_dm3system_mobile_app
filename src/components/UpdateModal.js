import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Animated,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useUpdate } from '../context/UpdateContext';
import { useTheme } from '../context/ThemeContext';

/**
 * Global themed modal that notifies the rider when a newer version
 * of DRV Delivery is available on GitHub Releases / main branch.
 */
export default function UpdateModal() {
  const {
    currentVersion,
    updateInfo,
    modalVisible,
    dismissModal,
    skipVersion,
    downloadUpdate,
  } = useUpdate();
  const { colors, isDark } = useTheme();

  const scaleAnim = useRef(new Animated.Value(0.94)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (modalVisible && updateInfo) {
      scaleAnim.setValue(0.94);
      opacityAnim.setValue(0);

      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 9,
          tension: 90,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 180,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    }
  }, [modalVisible, updateInfo]);

  if (!modalVisible || !updateInfo) return null;

  const formattedDate = updateInfo.publishedAt
    ? new Date(updateInfo.publishedAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  return (
    <Modal
      transparent
      animationType="fade"
      visible={modalVisible}
      onRequestClose={dismissModal}
    >
      <View style={styles.backdrop}>
        <Animated.View
          style={[
            styles.modalCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.cardBorder,
              transform: [{ scale: scaleAnim }],
              opacity: opacityAnim,
            },
          ]}
        >
          {/* Header Row */}
          <View style={styles.headerRow}>
            <View style={[styles.iconBadge, { backgroundColor: colors.primary }]}>
              <Ionicons
                name="arrow-down"
                size={18}
                color={colors.textOnPrimary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Update available
              </Text>
              <Text style={[styles.versionLine, { color: colors.subtext }]}>
                v{currentVersion} → v{updateInfo.version}
                {formattedDate ? ` · ${formattedDate}` : ''}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: colors.chipBackground }]}
              onPress={dismissModal}
              activeOpacity={0.7}
              accessibilityLabel="Dismiss update notice"
            >
              <Ionicons name="close" size={16} color={colors.subtext} />
            </TouchableOpacity>
          </View>

          {/* Release Notes */}
          <View
            style={[
              styles.notesBox,
              {
                backgroundColor: isDark ? '#1c1c21' : '#f8fafc',
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.notesHeading, { color: colors.subtext }]}>
              Release notes
            </Text>
            <ScrollView
              style={styles.notesScroll}
              showsVerticalScrollIndicator={false}
            >
              <Text style={[styles.notesBody, { color: colors.text }]}>
                {updateInfo.notes ||
                  'Includes performance improvements, bug fixes, and the latest DRV Delivery updates.'}
              </Text>
            </ScrollView>
          </View>

          {/* Primary Action */}
          <TouchableOpacity
            style={[styles.downloadBtn, { backgroundColor: colors.primary }]}
            onPress={downloadUpdate}
            activeOpacity={0.85}
          >
            <Text style={[styles.downloadBtnText, { color: colors.textOnPrimary }]}>
              {updateInfo.isDirectApk ? 'Download APK' : 'View update'}
            </Text>
          </TouchableOpacity>

          {/* Secondary Actions */}
          <View style={styles.secondaryRow}>
            <TouchableOpacity
              style={styles.textBtn}
              onPress={dismissModal}
              activeOpacity={0.7}
            >
              <Text style={[styles.textBtnLabel, { color: colors.subtext }]}>
                Not now
              </Text>
            </TouchableOpacity>

            <View style={[styles.secondaryDivider, { backgroundColor: colors.border }]} />

            <TouchableOpacity
              style={styles.textBtn}
              onPress={() => skipVersion(updateInfo.version)}
              activeOpacity={0.7}
            >
              <Text style={[styles.textBtnLabel, { color: colors.muted }]}>
                Skip v{updateInfo.version}
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.54)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  versionLine: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notesBox: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 16,
  },
  notesHeading: {
    fontSize: 11.5,
    fontWeight: '600',
    marginBottom: 6,
  },
  notesScroll: {
    maxHeight: 120,
  },
  notesBody: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '400',
  },
  downloadBtn: {
    width: '100%',
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  downloadBtnText: {
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  secondaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  textBtn: {
    flex: 1,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBtnLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  secondaryDivider: {
    width: 1,
    height: 14,
  },
});
