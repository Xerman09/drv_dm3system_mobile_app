import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Image,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { DEFAULT_SERVER_URL } from '../config/api';

export default function PodViewerModal({ visible, delivery, onClose }) {
  const { colors, isDark } = useTheme();
  const { serverUrl } = useAuth();

  if (!visible || !delivery) return null;

  const baseUrl = (serverUrl || DEFAULT_SERVER_URL).replace(/\/+$/, '');

  // Form full media URL if relative
  function getMediaUrl(path) {
    if (!path) return null;
    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
      return path;
    }
    const clean = path.startsWith('/') ? path : `/${path}`;
    return `${baseUrl}${clean}`;
  }

  const photoUri = getMediaUrl(delivery.photo_url || delivery.file);
  const sigUri   = getMediaUrl(delivery.signature_url || delivery.esignature);

  function formatDate(dStr) {
    if (!dStr || dStr === '0000-00-00 00:00:00') return 'Not recorded';
    try {
      const d = new Date(dStr.replace(' ', 'T'));
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
    } catch {
      return dStr;
    }
  }

  const isDone = (delivery.status || '').toUpperCase() === 'DELIVERED';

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
              backgroundColor: isDark ? '#141417' : '#ffffff',
              borderColor: isDark ? '#27272a' : '#e4e4e7',
            },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={styles.headerLeft}>
              <View style={[styles.statusIconWrap, { backgroundColor: isDone ? (isDark ? '#064e3b' : '#ecfdf5') : (isDark ? '#1e293b' : '#f1f5f9') }]}>
                <Ionicons
                  name={isDone ? "checkmark-circle" : "cube-outline"}
                  size={20}
                  color={isDone ? "#10b981" : colors.primary}
                />
              </View>
              <View>
                <View style={styles.titleRow}>
                  <Text style={[styles.headerTitle, { color: colors.text }]}>
                    Stop #{delivery.barcode}
                  </Text>
                  <View style={[styles.statusCapsule, { backgroundColor: isDone ? (isDark ? '#064e3b' : '#d1fae5') : (isDark ? '#312e81' : '#e0e7ff') }]}>
                    <Text style={[styles.statusCapsuleText, { color: isDone ? '#10b981' : '#6366f1' }]}>
                      {delivery.status || 'PENDING'}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.headerSub, { color: colors.subtext }]}>
                  Proof of Delivery & Audit Report
                </Text>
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
            {/* Recipient Card */}
            <View style={[styles.sectionCard, { backgroundColor: isDark ? '#1a1a20' : '#f8fafc', borderColor: colors.cardBorder }]}>
              <Text style={[styles.sectionHeading, { color: colors.muted }]}>RECIPIENT & DESTINATION</Text>

              <Text style={[styles.recipientName, { color: colors.text }]}>
                {delivery.patient_name || `Recipient #${delivery.barcode}`}
              </Text>

              <View style={styles.addressRow}>
                <View style={[styles.addressPinWrap, { backgroundColor: isDark ? '#27272a' : '#e2e8f0' }]}>
                  <Ionicons name="location" size={14} color={colors.primary} />
                </View>
                <Text style={[styles.addressText, { color: colors.subtext }]}>
                  {delivery.full_address || delivery.address || 'Address not recorded'}
                </Text>
              </View>

              {delivery.route ? (
                <View style={styles.metaRow}>
                  <View style={[styles.routeBadge, { backgroundColor: colors.tint, borderColor: colors.tintBorder }]}>
                    <Ionicons name="git-branch-outline" size={12} color={colors.primary} />
                    <Text style={[styles.routeBadgeText, { color: colors.primary }]}>{delivery.route}</Text>
                  </View>
                  {delivery.phone ? (
                    <TouchableOpacity
                      style={[styles.phoneBadge, { backgroundColor: isDark ? '#27272a' : '#e2e8f0' }]}
                      onPress={() => Linking.openURL(`tel:${delivery.phone}`).catch(() => {})}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="call" size={11} color={colors.text} />
                      <Text style={[styles.phoneBadgeText, { color: colors.text }]}>{delivery.phone}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
            </View>

            {/* Timestamps */}
            <View style={[styles.sectionCard, { backgroundColor: isDark ? '#1a1a20' : '#f8fafc', borderColor: colors.cardBorder }]}>
              <Text style={[styles.sectionHeading, { color: colors.muted }]}>DISPATCH TIMESTAMPS</Text>
              <View style={styles.timeInfoGrid}>
                <View style={styles.timeCell}>
                  <Text style={[styles.timeLabel, { color: colors.muted }]}>Delivered At</Text>
                  <Text style={[styles.timeValue, { color: colors.text }]}>
                    {formatDate(delivery.deliver_date)}
                  </Text>
                </View>
                <View style={styles.timeCell}>
                  <Text style={[styles.timeLabel, { color: colors.muted }]}>Created Date</Text>
                  <Text style={[styles.timeValue, { color: colors.text }]}>
                    {formatDate(delivery.created_date || delivery.created)}
                  </Text>
                </View>
              </View>
            </View>

            {/* Proof: Customer Signature */}
            <View style={[styles.sectionCard, { backgroundColor: isDark ? '#1a1a20' : '#f8fafc', borderColor: colors.cardBorder }]}>
              <View style={styles.proofHeaderRow}>
                <Text style={[styles.sectionHeading, { color: colors.muted, marginBottom: 0 }]}>
                  CUSTOMER SIGNATURE
                </Text>
                {sigUri && (
                  <View style={styles.verifiedTag}>
                    <Ionicons name="checkmark-circle" size={12} color="#10b981" />
                    <Text style={styles.verifiedTagText}>Captured</Text>
                  </View>
                )}
              </View>

              {sigUri ? (
                <View style={[styles.mediaContainer, { backgroundColor: '#ffffff', borderColor: '#e2e8f0' }]}>
                  <Image
                    source={{ uri: sigUri }}
                    style={styles.signatureImg}
                    resizeMode="contain"
                  />
                  {delivery.signature_date ? (
                    <Text style={styles.mediaStamp}>Signed on {formatDate(delivery.signature_date)}</Text>
                  ) : null}
                </View>
              ) : (
                <View style={[styles.noProofWrap, { borderColor: isDark ? '#27272a' : '#e2e8f0' }]}>
                  <Ionicons name="pencil-outline" size={24} color={colors.muted} />
                  <Text style={[styles.noProofText, { color: colors.muted }]}>No signature captured for this stop</Text>
                </View>
              )}
            </View>

            {/* Proof: Drop-off Photo */}
            <View style={[styles.sectionCard, { backgroundColor: isDark ? '#1a1a20' : '#f8fafc', borderColor: colors.cardBorder }]}>
              <View style={styles.proofHeaderRow}>
                <Text style={[styles.sectionHeading, { color: colors.muted, marginBottom: 0 }]}>
                  DELIVERY PHOTO PROOF
                </Text>
                {photoUri && (
                  <View style={styles.verifiedTag}>
                    <Ionicons name="checkmark-circle" size={12} color="#10b981" />
                    <Text style={styles.verifiedTagText}>Attached</Text>
                  </View>
                )}
              </View>

              {photoUri ? (
                <View style={[styles.mediaContainer, { backgroundColor: isDark ? '#000000' : '#f1f5f9', borderColor: colors.cardBorder }]}>
                  <Image
                    source={{ uri: photoUri }}
                    style={styles.photoImg}
                    resizeMode="cover"
                  />
                  <Text style={[styles.mediaStamp, { color: colors.muted }]}>
                    Photo captured at drop-off location
                  </Text>
                </View>
              ) : (
                <View style={[styles.noProofWrap, { borderColor: isDark ? '#27272a' : '#e2e8f0' }]}>
                  <Ionicons name="camera-outline" size={24} color={colors.muted} />
                  <Text style={[styles.noProofText, { color: colors.muted }]}>No drop-off photo attached</Text>
                </View>
              )}
            </View>
          </ScrollView>

          {/* Footer Action */}
          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <TouchableOpacity
              style={[styles.doneBtn, { backgroundColor: colors.primary }]}
              onPress={onClose}
              activeOpacity={0.85}
            >
              <Text style={[styles.doneBtnText, { color: colors.textOnPrimary }]}>Close Report</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '90%',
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
    flex: 1,
  },
  statusIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  statusCapsule: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusCapsuleText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  headerSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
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
    paddingBottom: 30,
    gap: 14,
  },
  sectionCard: {
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    gap: 10,
  },
  sectionHeading: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  recipientName: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  addressPinWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  addressText: {
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
    fontWeight: '500',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  routeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    gap: 4,
  },
  routeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  phoneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  phoneBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  timeInfoGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  timeCell: {
    flex: 1,
    gap: 4,
  },
  timeLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  timeValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  proofHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  verifiedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  verifiedTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#10b981',
  },
  mediaContainer: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    alignItems: 'center',
    gap: 6,
  },
  signatureImg: {
    width: '100%',
    height: 120,
  },
  photoImg: {
    width: '100%',
    height: 180,
    borderRadius: 10,
  },
  mediaStamp: {
    fontSize: 10,
    color: '#71717a',
    marginTop: 2,
    fontWeight: '500',
  },
  noProofWrap: {
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  noProofText: {
    fontSize: 12,
    fontWeight: '500',
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  doneBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
