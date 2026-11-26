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
 * Global animated popup modal that notifies the rider when a newer version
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

  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    if (modalVisible && updateInfo) {
      scaleAnim.setValue(0.85);
      opacityAnim.setValue(0);
      floatAnim.setValue(18);

      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 7,
          tension: 75,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 220,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.spring(floatAnim, {
          toValue: 0,
          friction: 7,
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
              backgroundColor: isDark ? '#141417' : '#ffffff',
              borderColor: isDark ? '#27272a' : '#e4e4e7',
              transform: [{ scale: scaleAnim }, { translateY: floatAnim }],
              opacity: opacityAnim,
            },
          ]}
        >
          {/* Close icon */}
          <TouchableOpacity
            style={[styles.closeBtn, { backgroundColor: colors.chipBackground }]}
            onPress={dismissModal}
            activeOpacity={0.7}
            accessibilityLabel="Dismiss update notice"
          >
            <Ionicons name="close" size={16} color={colors.subtext} />
          </TouchableOpacity>

          {/* Top Crest */}
          <View style={[styles.crestGlow, { backgroundColor: colors.tint }]}>
            <View style={[styles.crestIconWrap, { backgroundColor: colors.primary }]}>
              <Ionicons
                name="cloud-download-outline"
                size={28}
                color={colors.textOnPrimary}
              />
            </View>
          </View>

          <Text style={[styles.modalTitle, { color: colors.text }]}>
            New Update Available
          </Text>

          <Text style={[styles.modalSub, { color: colors.subtext }]}>
            A newer version of DRV Delivery is ready to install.
          </Text>

          {/* Version Diff Pill */}
          <View
            style={[
              styles.versionPill,
              {
                backgroundColor: colors.tint,
                borderColor: colors.tintBorder,
              },
            ]}
          >
            <Text style={[styles.versionOld, { color: colors.subtext }]}>
              v{currentVersion}
            </Text>
            <Ionicons name="arrow-forward" size={13} color={colors.primary} />
            <Text style={[styles.versionNew, { color: colors.primary }]}>
              v{updateInfo.version}
            </Text>
            {formattedDate && (
              <Text style={[styles.versionDate, { color: colors.muted }]}>
                · {formattedDate}
              </Text>
            )}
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
            <View style={styles.notesHeader}>
              <Ionicons name="sparkles-outline" size={13} color={colors.primary} />
              <Text style={[styles.notesHeaderText, { color: colors.subtext }]}>
                WHAT'S NEW
              </Text>
            </View>
            <ScrollView
              style={styles.notesScroll}
              showsVerticalScrollIndicator={false}
            >
              <Text style={[styles.notesBody, { color: colors.text }]}>
                {updateInfo.notes ||
                  'Includes performance improvements, bug fixes, and the latest DRV Delivery features.'}
              </Text>
            </ScrollView>
          </View>

          {/* Primary Action */}
          <TouchableOpacity
            style={[styles.downloadBtn, { backgroundColor: colors.primary }]}
            onPress={downloadUpdate}
            activeOpacity={0.85}
          >
            <Ionicons
              name={updateInfo.isDirectApk ? 'download-outline' : 'open-outline'}
              size={18}
              color={colors.textOnPrimary}
            />
            <Text style={[styles.downloadBtnText, { color: colors.textOnPrimary }]}>
              {updateInfo.isDirectApk ? 'Download APK Update' : 'Get Latest Update'}
            </Text>
          </TouchableOpacity>

          {/* Secondary Actions */}
          <View style={styles.secondaryRow}>
            <TouchableOpacity
              style={[styles.secondaryBtn, { backgroundColor: colors.chipBackground }]}
              onPress={dismissModal}
              activeOpacity={0.75}
            >
              <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                Later
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryBtn, { backgroundColor: colors.chipBackground }]}
              onPress={() => skipVersion(updateInfo.version)}
              activeOpacity={0.75}
            >
              <Text style={[styles.secondaryBtnText, { color: colors.subtext }]}>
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
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 24,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 10,
    position: 'relative',
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crestGlow: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  crestIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
    textAlign: 'center',
    marginBottom: 4,
  },
  modalSub: {
    fontSize: 12.5,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 14,
  },
  versionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 14,
  },
  versionOld: {
    fontSize: 12,
    fontWeight: '600',
  },
  versionNew: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  versionDate: {
    fontSize: 11,
    fontWeight: '500',
  },
  notesBox: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 16,
  },
  notesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 6,
  },
  notesHeaderText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  notesScroll: {
    maxHeight: 110,
  },
  notesBody: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '400',
  },
  downloadBtn: {
    width: '100%',
    height: 46,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 10,
  },
  downloadBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
  },
  secondaryBtn: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
});
