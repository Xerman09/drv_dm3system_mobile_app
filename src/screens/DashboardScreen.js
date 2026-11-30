import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Linking,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useGamification } from '../context/GamificationContext';
import { useGroupRoute } from '../context/GroupRouteContext';
import { apiRequest } from '../config/api';
import RiderProModal from '../components/RiderProModal';
import GroupArrangementModal from '../components/GroupArrangementModal';

/**
 * DashboardScreen designed after top Philippine Delivery Rider Super-Apps
 * (GrabExpress / Lalamove / J&T Express / Move It) with a Dark Blue theme:
 * - Deep Navy Rider Shift Header with interactive On-Duty toggle & Pro Level pill
 * - Group Delivery & Stop Arrangement Planner ("Group & Arrange" quick action + Active Batch Banner)
 * - Floating Shift Summary & Waybill Filter Card with live progress bar
 * - Waybill Cards sorted by the rider's arranged sequence (#01, #02, #03...) with inline ↑ ↓ reorder controls
 */
export default function DashboardScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const { currentTier, streak } = useGamification();
  const {
    groupName,
    groupBarcodes,
    hasActiveGroup,
    routeMode,
    getArrangedDeliveries,
    moveStopInArrangement,
    clearGroupBatch,
  } = useGroupRoute();

  const [proModalVisible, setProModalVisible] = useState(false);
  const [groupModalVisible, setGroupModalVisible] = useState(false);
  const [onlyShowGroup, setOnlyShowGroup] = useState(false);
  const [isOnDuty, setIsOnDuty] = useState(true);
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [showSummary, setShowSummary] = useState(true);
  const lastScrollY = useRef(0);
  const summaryAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(summaryAnim, {
      toValue: showSummary ? 1 : 0,
      duration: 220,
      useNativeDriver: false,
    }).start();
  }, [showSummary]);

  const handleScroll = useCallback((e) => {
    const currentY = e.nativeEvent.contentOffset.y;
    const diff = currentY - lastScrollY.current;

    if (currentY <= 12) {
      setShowSummary(true);
    } else if (diff > 12 && currentY > 40) {
      setShowSummary(false);
    } else if (diff < -12) {
      setShowSummary(true);
    }
    lastScrollY.current = currentY;
  }, []);

  const fetchDeliveries = useCallback(async (isRefresh = false) => {
    if (!user) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await apiRequest(`/api/deliveries.php?rider_id=${user.id}&acc_no=${user.acc_no}`);
      if (res.status === 'success' && Array.isArray(res.data)) {
        setDeliveries(res.data);
      } else {
        setDeliveries([]);
      }
    } catch (err) {
      if (!isRefresh) Alert.alert('Error', err.message || 'Unable to load deliveries.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => { fetchDeliveries(); }, [fetchDeliveries]);
  useEffect(() => {
    const unsub = navigation.addListener('focus', () => fetchDeliveries(true));
    return unsub;
  }, [navigation, fetchDeliveries]);

  const total = deliveries.length;
  const onRoute = deliveries.filter(d => ['FOR DELIVERY', 'ON ROUTE'].includes((d.status || '').toUpperCase())).length;
  const done = deliveries.filter(d => (d.status || '').toUpperCase() === 'DELIVERED').length;
  const completionPct = total > 0 ? Math.round((done / total) * 100) : 0;

  // Apply rider's Group Delivery & Stop Arrangement sequence before filtering
  const arrangedAll = getArrangedDeliveries(deliveries, {
    onlyGroupIfActive: onlyShowGroup && hasActiveGroup,
  });

  const groupSet = new Set(groupBarcodes.map(String));
  const activeGroupCount = deliveries.filter(
    d => groupSet.has(String(d.barcode)) && (d.status || '').toUpperCase() !== 'DELIVERED'
  ).length;

  const filtered = arrangedAll.filter(item => {
    const st = (item.status || '').toUpperCase();
    if (activeFilter === 'FOR DELIVERY' && !['FOR DELIVERY', 'ON ROUTE'].includes(st)) return false;
    if (activeFilter === 'DELIVERED' && st !== 'DELIVERED') return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toUpperCase();
    return (
      String(item.barcode || '').toUpperCase().includes(q) ||
      String(item.patient_name || '').toUpperCase().includes(q) ||
      String(item.full_address || item.address || '').toUpperCase().includes(q)
    );
  });

  const filteredBarcodes = filtered.map(d => String(d.barcode));

  function splitAddress(full) {
    if (!full) return { street: 'Address not specified', locality: '' };
    const parts = full.split(',').map(p => p.trim()).filter(Boolean);
    if (parts.length > 1) {
      return { street: parts[0], locality: parts.slice(1).join(', ') };
    }
    return { street: full, locality: '' };
  }

  function formatRecipient(name, barcode) {
    if (!name) return `Order #${barcode || '—'}`;
    const t = String(name).trim();
    if (/^[\d\s,.-]+$/.test(t)) {
      return `Delivery #${barcode || '—'}`;
    }
    if (t.includes(',')) {
      const parts = t.split(',').map(s => s.trim());
      if (parts.length >= 2 && parts[0] && parts[1]) {
        const tc = w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
        return `${tc(parts[1])} ${tc(parts[0])}`;
      }
    }
    return t;
  }

  /**
   * Renders a Philippine Logistics Waybill Card with A -> B Timeline, Group Badge, and Stop Reordering
   */
  function renderItem({ item, index }) {
    const isDone = (item.status || '').toUpperCase() === 'DELIVERED';
    const bcStr = String(item.barcode || '');
    const isInGroup = hasActiveGroup && groupSet.has(bcStr);
    const phone = item.phone || item.contact_number;
    const { street, locality } = splitAddress(item.full_address || item.address);
    const recipientTitle = formatRecipient(item.patient_name, item.barcode);
    const cleanRoute = (!item.route || /^[*\s_.-]+$/.test(item.route)) ? 'Express' : item.route;
    const isPriority = cleanRoute.toLowerCase().includes('priority');
    const stopIndex = String(index + 1).padStart(2, '0');
    const hubName = user?.business_name || 'DM3 Logistics Hub';

    return (
      <View
        style={[
          styles.waybillCard,
          {
            backgroundColor: colors.surface,
            borderColor: isInGroup && !isDone ? colors.primary : colors.cardBorder,
          },
          isDone && { opacity: isDark ? 0.8 : 0.9 },
        ]}
      >
        {/* Top Waybill Header Strip */}
        <View style={[styles.waybillTopBar, { borderBottomColor: colors.border }]}>
          <View style={styles.waybillTopLeft}>
            <View
              style={[
                styles.stopSeqBadge,
                { backgroundColor: isDone ? colors.chipBackground : colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.stopSeqText,
                  { color: isDone ? colors.subtext : colors.textOnPrimary },
                ]}
              >
                #{stopIndex}
              </Text>
            </View>

            <View style={[styles.barcodeChip, { backgroundColor: colors.chipBackground }]}>
              <Ionicons name="barcode-outline" size={13} color={colors.subtext} />
              <Text style={[styles.barcodeChipText, { color: colors.text }]} numberOfLines={1}>
                WB-{item.barcode || '—'}
              </Text>
            </View>
          </View>

          <View style={styles.topRightActions}>
            {/* Inline Quick Sequence Reorder Arrows (for active stops) */}
            {!isDone && filtered.length > 1 && (
              <View style={styles.inlineReorderPair}>
                <TouchableOpacity
                  style={[
                    styles.miniArrowBtn,
                    { backgroundColor: colors.chipBackground },
                    index === 0 && { opacity: 0.35 },
                  ]}
                  disabled={index === 0}
                  onPress={() => moveStopInArrangement(bcStr, 'up', filteredBarcodes)}
                  activeOpacity={0.7}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                  accessibilityLabel="Move stop earlier in sequence"
                >
                  <Ionicons name="chevron-up" size={13} color={colors.text} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.miniArrowBtn,
                    { backgroundColor: colors.chipBackground },
                    index === filtered.length - 1 && { opacity: 0.35 },
                  ]}
                  disabled={index === filtered.length - 1}
                  onPress={() => moveStopInArrangement(bcStr, 'down', filteredBarcodes)}
                  activeOpacity={0.7}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                  accessibilityLabel="Move stop later in sequence"
                >
                  <Ionicons name="chevron-down" size={13} color={colors.text} />
                </TouchableOpacity>
              </View>
            )}

            <View
              style={[
                styles.statusPill,
                {
                  backgroundColor: isDone
                    ? isDark ? 'rgba(16, 185, 129, 0.16)' : '#dcfce7'
                    : isDark ? 'rgba(59, 130, 246, 0.16)' : '#dbeafe',
                },
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isDone ? '#10b981' : colors.primary },
                ]}
              />
              <Text
                style={[
                  styles.statusPillText,
                  { color: isDone ? (isDark ? '#6ee7b7' : '#15803d') : colors.primary },
                ]}
              >
                {isDone ? 'DELIVERED' : 'IN TRANSIT'}
              </Text>
            </View>
          </View>
        </View>

        {/* Lalamove / GrabExpress Style A -> B Route Timeline */}
        <View style={styles.timelineSection}>
          {/* Stop A: Dispatch Hub */}
          <View style={styles.timelineStopRow}>
            <View style={styles.timelineGraphicCol}>
              <View style={[styles.pinCircleA, { borderColor: colors.primary }]} />
              <View style={[styles.timelineConnector, { backgroundColor: colors.border }]} />
            </View>
            <View style={styles.timelineStopContent}>
              <View style={styles.timelineHeaderInline}>
                <Text style={[styles.timelineMicroLabel, { color: colors.muted, marginBottom: 0 }]}>
                  PICKUP · DISPATCH HUB
                </Text>
                {isInGroup ? (
                  <View style={[styles.groupMemberBadge, { backgroundColor: colors.tint }]}>
                    <Ionicons name="git-branch" size={10} color={colors.primary} />
                    <Text style={[styles.groupMemberText, { color: colors.primary }]} numberOfLines={1}>
                      GROUP
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.serviceTag,
                      {
                        backgroundColor: isPriority
                          ? isDark ? 'rgba(245, 158, 11, 0.16)' : '#fef3c7'
                          : colors.tint,
                      },
                    ]}
                  >
                    <Ionicons
                      name={isPriority ? 'flash' : 'cube-outline'}
                      size={10}
                      color={isPriority ? '#d97706' : colors.primary}
                    />
                    <Text
                      style={[
                        styles.serviceTagText,
                        { color: isPriority ? '#d97706' : colors.primary },
                      ]}
                      numberOfLines={1}
                    >
                      {cleanRoute}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={[styles.hubTitleText, { color: colors.subtext }]} numberOfLines={1}>
                {hubName}
              </Text>
            </View>
          </View>

          {/* Stop B: Consignee / Recipient Drop-off */}
          <View style={styles.timelineStopRow}>
            <View style={styles.timelineGraphicCol}>
              <View
                style={[
                  styles.pinCircleB,
                  { backgroundColor: isDone ? '#10b981' : colors.primary },
                ]}
              >
                <Ionicons name="location" size={10} color="#ffffff" />
              </View>
            </View>
            <View style={[styles.timelineStopContent, { paddingBottom: 2 }]}>
              <Text style={[styles.timelineMicroLabel, { color: isDone ? '#10b981' : colors.primary }]}>
                DROP-OFF · STOP #{stopIndex}
              </Text>
              <Text style={[styles.recipientTitle, { color: colors.text }]} numberOfLines={1}>
                {recipientTitle}
              </Text>
              {phone ? (
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2, marginBottom: 2 }}
                  onPress={() => Linking.openURL(`tel:${phone}`).catch(() => {})}
                  activeOpacity={0.7}
                >
                  <Ionicons name="call" size={12} color="#10b981" />
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#10b981' }} numberOfLines={1}>
                    {phone}
                  </Text>
                </TouchableOpacity>
              ) : null}
              <Text style={[styles.addressStreet, { color: colors.text }]} numberOfLines={1}>
                {street}
              </Text>
              {locality ? (
                <Text style={[styles.addressLocality, { color: colors.subtext }]} numberOfLines={1}>
                  {locality}
                </Text>
              ) : null}
            </View>
          </View>
        </View>

        {/* Optional Rider Note Callout */}
        {item.note ? (
          <View
            style={[
              styles.noteBlock,
              {
                borderLeftColor: '#f59e0b',
                backgroundColor: isDark ? 'rgba(245, 158, 11, 0.08)' : '#fffbeb',
              },
            ]}
          >
            <Ionicons name="information-circle" size={14} color="#d97706" style={{ marginTop: 1 }} />
            <Text
              style={[styles.noteText, { color: isDark ? '#fcd34d' : '#92400e' }]}
              numberOfLines={2}
            >
              {item.note}
            </Text>
          </View>
        ) : null}

        {/* Action Footer */}
        <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
          <View style={styles.secondaryActions}>
            {phone ? (
              <TouchableOpacity
                style={[
                  styles.actionPillBtn,
                  { backgroundColor: colors.chipBackground, borderColor: colors.cardBorder },
                ]}
                onPress={() => {
                  Linking.openURL(`tel:${phone}`).catch(err => {
                    console.warn('Could not launch phone dialer:', err);
                  });
                }}
                activeOpacity={0.7}
                accessibilityLabel="Call recipient"
              >
                <Ionicons name="call" size={14} color={colors.primary} />
                <Text style={[styles.actionPillText, { color: colors.text }]}>Call</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={[
                styles.actionPillBtn,
                { backgroundColor: colors.chipBackground, borderColor: colors.cardBorder },
              ]}
              onPress={() => navigation.navigate('RouteMap', { highlightBarcode: item.barcode })}
              activeOpacity={0.7}
              accessibilityLabel="View stop on map"
            >
              <Ionicons name="navigate" size={14} color={colors.primary} />
              <Text style={[styles.actionPillText, { color: colors.text }]}>Navigate</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[
              styles.primaryActionBtn,
              isDone
                ? {
                    backgroundColor: colors.chipBackground,
                    borderWidth: 1,
                    borderColor: colors.cardBorder,
                  }
                : { backgroundColor: colors.primary },
            ]}
            onPress={() => navigation.navigate('Receiving', { barcode: item.barcode })}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.primaryActionText,
                { color: isDone ? colors.text : colors.textOnPrimary },
              ]}
            >
              {isDone ? 'View e-POD' : 'Arrived / POD'}
            </Text>
            <Ionicons
              name={isDone ? 'checkmark-done-circle' : 'arrow-forward-circle'}
              size={16}
              color={isDone ? '#10b981' : colors.textOnPrimary}
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const SUMMARY_TABS = [
    { key: 'ALL', label: 'All Waybills', value: total, icon: 'layers-outline' },
    { key: 'FOR DELIVERY', label: 'In Transit', value: onRoute, icon: 'bicycle-outline' },
    { key: 'DELIVERED', label: 'Completed', value: done, icon: 'checkmark-circle-outline' },
  ];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Deep Dark Blue Philippine Super-App Header Banner */}
      <View
        style={[
          styles.topBanner,
          {
            backgroundColor: colors.primaryBanner,
            paddingTop: Math.max(insets.top, 0) + 14,
          },
        ]}
      >
        <View style={styles.topBannerRow}>
          {/* Rider Avatar & Greeting */}
          <TouchableOpacity
            style={styles.riderProfileGroup}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('Profile')}
          >
            <View style={[styles.avatarCircle, { backgroundColor: '#2563eb' }]}>
              <Text style={styles.avatarInitial}>
                {(user?.username || 'R').charAt(0).toUpperCase()}
              </Text>
              <View
                style={[
                  styles.onlineDot,
                  { backgroundColor: isOnDuty ? '#10b981' : '#f59e0b' },
                ]}
              />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.riderBadgeRow}>
                <Text style={styles.riderGreeting}>ACTIVE DISPATCH</Text>
              </View>
              <Text style={styles.riderName} numberOfLines={1}>
                {user?.username || 'Rider'} · {user?.business_name || 'DM3 Hub'}
              </Text>
            </View>
          </TouchableOpacity>

          {/* Right Controls: Duty Status Switch & Rider Pro Level Pill */}
          <View style={styles.headerControlsRight}>
            <TouchableOpacity
              style={[
                styles.dutySwitchPill,
                {
                  backgroundColor: isOnDuty
                    ? 'rgba(16, 185, 129, 0.2)'
                    : 'rgba(245, 158, 11, 0.2)',
                  borderColor: isOnDuty
                    ? 'rgba(16, 185, 129, 0.45)'
                    : 'rgba(245, 158, 11, 0.45)',
                },
              ]}
              activeOpacity={0.75}
              onPress={() => setIsOnDuty(!isOnDuty)}
            >
              <View
                style={[
                  styles.dutyIndicatorDot,
                  { backgroundColor: isOnDuty ? '#10b981' : '#f59e0b' },
                ]}
              />
              <Text
                style={[
                  styles.dutySwitchText,
                  { color: isOnDuty ? '#6ee7b7' : '#fcd34d' },
                ]}
              >
                {isOnDuty ? 'ON DUTY' : 'BREAK'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.proPill}
              activeOpacity={0.75}
              onPress={() => setProModalVisible(true)}
            >
              <Ionicons name={currentTier.badgeIcon} size={12} color={currentTier.color} />
              <Text style={styles.proPillText}>Lv.{currentTier.level}</Text>
              {streak > 0 && !isCompact && (
                <>
                  <View style={styles.proPillDivider} />
                  <Ionicons name="flame" size={11} color="#f97316" />
                  <Text style={styles.proPillText}>{streak}d</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Super-App Action Strip inside Header (with Group & Arrange!) */}
        <View style={styles.quickActionRow}>
          <TouchableOpacity
            style={[
              styles.quickActionBtn,
              hasActiveGroup && {
                backgroundColor: 'rgba(59, 130, 246, 0.25)',
                borderColor: 'rgba(147, 197, 253, 0.45)',
              },
            ]}
            activeOpacity={0.75}
            onPress={() => setGroupModalVisible(true)}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: 'rgba(59, 130, 246, 0.3)' }]}>
              <Ionicons name="git-branch-outline" size={14} color="#93c5fd" />
            </View>
            <Text style={styles.quickActionLabel} numberOfLines={1}>
              Group Route
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionBtn}
            activeOpacity={0.75}
            onPress={() => navigation.navigate('RouteMap')}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: 'rgba(16, 185, 129, 0.22)' }]}>
              <Ionicons name="navigate-outline" size={14} color="#6ee7b7" />
            </View>
            <Text style={styles.quickActionLabel} numberOfLines={1}>
              Start Routing
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionBtn}
            activeOpacity={0.75}
            onPress={() => navigation.navigate('Scan')}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: 'rgba(245, 158, 11, 0.22)' }]}>
              <Ionicons name="qr-code-outline" size={14} color="#fcd34d" />
            </View>
            <Text style={styles.quickActionLabel} numberOfLines={1}>
              Scan WB
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Floating Shift Summary & Interactive Filter Card */}
      <Animated.View
        style={[
          styles.floatingSummaryOuter,
          {
            maxHeight: summaryAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 120],
            }),
            opacity: summaryAnim,
            marginTop: summaryAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -18],
            }),
          },
        ]}
      >
        <View
          style={[
            styles.floatingSummaryCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.cardBorder,
            },
          ]}
        >
          <View style={styles.summaryRow}>
            {SUMMARY_TABS.map((tab, idx) => {
              const isSelected = activeFilter === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[
                    styles.summaryCell,
                    idx > 0 && { borderLeftWidth: 1, borderLeftColor: colors.border },
                    isSelected && { backgroundColor: colors.tint },
                  ]}
                  activeOpacity={0.75}
                  onPress={() => setActiveFilter(tab.key)}
                >
                  <View style={styles.summaryTopValueRow}>
                    <Ionicons
                      name={tab.icon}
                      size={14}
                      color={isSelected ? colors.primary : colors.muted}
                    />
                    <Text
                      style={[
                        styles.summaryValue,
                        { color: isSelected ? colors.primary : colors.text },
                      ]}
                    >
                      {tab.value}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.summaryLabel,
                      {
                        color: isSelected ? colors.primary : colors.subtext,
                        fontWeight: isSelected ? '800' : '600',
                      },
                    ]}
                  >
                    {tab.label}
                  </Text>
                  <View
                    style={[
                      styles.summaryIndicator,
                      { backgroundColor: isSelected ? colors.primary : 'transparent' },
                    ]}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Shift Progress Footer */}
          <View style={[styles.shiftProgressFooter, { borderTopColor: colors.border }]}>
            <View style={styles.shiftProgressLabelRow}>
              <Text style={[styles.shiftProgressTitle, { color: colors.subtext }]}>
                Today&apos;s Shift Completion
              </Text>
              <Text style={[styles.shiftProgressPct, { color: colors.primary }]}>
                {done}/{total} Stops ({completionPct}%)
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: colors.chipBackground }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${completionPct}%`,
                    backgroundColor: completionPct === 100 ? '#10b981' : colors.primary,
                  },
                ]}
              />
            </View>
          </View>
        </View>
      </Animated.View>

      {/* Active Group Delivery & Arrangement Banner */}
      <View style={styles.groupBannerOuter}>
        {hasActiveGroup ? (
          <View
            style={[
              styles.activeGroupBar,
              {
                backgroundColor: colors.tint,
                borderColor: colors.tintBorder,
              },
            ]}
          >
            <TouchableOpacity
              style={styles.activeGroupLeft}
              onPress={() => setGroupModalVisible(true)}
              activeOpacity={0.8}
            >
              <View style={[styles.activeGroupIconWrap, { backgroundColor: colors.primary }]}>
                <Ionicons name="git-branch" size={13} color={colors.textOnPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.activeGroupTitle, { color: colors.text }]} numberOfLines={1}>
                  {groupName} · {activeGroupCount || groupBarcodes.length} Stops
                </Text>
                <Text style={[styles.activeGroupSub, { color: colors.primary }]}>
                  {routeMode === 'auto' ? 'Auto-Nearest Arranged' : 'Custom Stop Sequence'} · Tap to rearrange
                </Text>
              </View>
            </TouchableOpacity>

            <View style={styles.activeGroupActions}>
              <TouchableOpacity
                style={[
                  styles.groupFilterToggle,
                  {
                    backgroundColor: onlyShowGroup ? colors.primary : colors.surface,
                    borderColor: colors.primary,
                  },
                ]}
                onPress={() => setOnlyShowGroup(!onlyShowGroup)}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.groupFilterToggleText,
                    { color: onlyShowGroup ? colors.textOnPrimary : colors.primary },
                  ]}
                >
                  {onlyShowGroup ? 'Group Only' : 'All'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.startBatchMapBtn, { backgroundColor: colors.primary }]}
                onPress={() => navigation.navigate('RouteMap')}
                activeOpacity={0.85}
              >
                <Ionicons name="navigate" size={13} color={colors.textOnPrimary} />
                <Text style={[styles.startBatchMapBtnText, { color: colors.textOnPrimary }]}>
                  Route
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={[
              styles.createGroupPromptBar,
              {
                backgroundColor: colors.surface,
                borderColor: colors.cardBorder,
              },
            ]}
            onPress={() => setGroupModalVisible(true)}
            activeOpacity={0.8}
          >
            <View style={[styles.promptIconCircle, { backgroundColor: colors.tint }]}>
              <Ionicons name="swap-vertical" size={15} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.promptTitle, { color: colors.text }]}>
                Create Group Delivery & Arrange Stops
              </Text>
              <Text style={[styles.promptSub, { color: colors.subtext }]}>
                Batch multiple waybills and order stops (#01, #02…) or Auto-Nearest
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.primary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Search Bar with Arrange & Barcode Buttons */}
      <View style={styles.searchOuter}>
        <View
          style={[
            styles.searchRow,
            {
              backgroundColor: colors.surface,
              borderColor: colors.cardBorder,
            },
          ]}
        >
          <Ionicons name="search" size={17} color={colors.subtext} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search waybill #, recipient, street, or ZIP..."
            placeholderTextColor={colors.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={17} color={colors.muted} />
            </TouchableOpacity>
          ) : (
            <View style={styles.searchRightBtns}>
              <TouchableOpacity
                style={[styles.inlineScanBtn, { backgroundColor: colors.chipBackground }]}
                onPress={() => setGroupModalVisible(true)}
                activeOpacity={0.75}
                accessibilityLabel="Arrange delivery stops"
              >
                <Ionicons name="reorder-three-outline" size={18} color={colors.text} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.inlineScanBtn, { backgroundColor: colors.tint }]}
                onPress={() => navigation.navigate('Scan')}
                activeOpacity={0.75}
                accessibilityLabel="Scan barcode"
              >
                <Ionicons name="barcode-outline" size={16} color={colors.primary} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>

      {/* Deliveries List */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.subtext }]}>Syncing assigned waybills...</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={item => String(item.barcode || item.id || Math.random())}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchDeliveries(true)}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={[styles.emptyIcon, { backgroundColor: colors.tint }]}>
                <Ionicons name="bicycle-outline" size={28} color={colors.primary} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No waybills found</Text>
              <Text style={[styles.emptySub, { color: colors.subtext }]}>
                {searchQuery
                  ? 'Try searching a different waybill number, recipient, or street.'
                  : onlyShowGroup
                    ? 'No stops in your group match this filter.'
                    : activeFilter !== 'ALL'
                      ? 'No stops match this dispatch status filter.'
                      : 'Pull down to refresh your assigned dispatch route.'}
              </Text>
              {onlyShowGroup && (
                <TouchableOpacity
                  style={[styles.showAllFallbackBtn, { backgroundColor: colors.primary }]}
                  onPress={() => {
                    setOnlyShowGroup(false);
                    clearGroupBatch();
                  }}
                >
                  <Text style={{ color: colors.textOnPrimary, fontWeight: '800', fontSize: 12.5 }}>
                    Show All Waybills
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      )}

      {/* Rider Pro Detail Modal */}
      <RiderProModal
        visible={proModalVisible}
        onClose={() => setProModalVisible(false)}
      />

      {/* Group Delivery & Stop Arrangement Modal */}
      <GroupArrangementModal
        visible={groupModalVisible}
        onClose={() => setGroupModalVisible(false)}
        deliveries={deliveries}
        onStartRouting={() => navigation.navigate('RouteMap')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  // Super-App Dark Blue Top Banner
  topBanner: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  topBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  riderProfileGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.25)',
    position: 'relative',
  },
  avatarInitial: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '800',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 11,
    height: 11,
    borderRadius: 5.5,
    borderWidth: 2,
    borderColor: '#0f2350',
  },
  riderBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  riderGreeting: {
    color: '#93c5fd',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  riderName: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginTop: 1,
  },
  headerControlsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  dutySwitchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  dutyIndicatorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dutySwitchText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  proPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  proPillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  proPillDivider: {
    width: 1,
    height: 10,
    backgroundColor: 'rgba(255,255,255,0.25)',
    marginHorizontal: 1,
  },
  quickActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  quickActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingVertical: 7,
    paddingHorizontal: 7,
    borderRadius: 12,
  },
  quickActionIcon: {
    width: 22,
    height: 22,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionLabel: {
    color: '#e2e8f0',
    fontSize: 11,
    fontWeight: '700',
  },

  // Floating Summary Card
  floatingSummaryOuter: {
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  floatingSummaryCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  summaryCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 10,
    paddingBottom: 9,
    position: 'relative',
  },
  summaryTopValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
  summaryLabel: {
    fontSize: 11,
    marginTop: 1,
  },
  summaryIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 18,
    right: 18,
    height: 2.5,
    borderRadius: 1.5,
  },
  shiftProgressFooter: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
    gap: 5,
  },
  shiftProgressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  shiftProgressTitle: {
    fontSize: 11,
    fontWeight: '600',
  },
  shiftProgressPct: {
    fontSize: 11,
    fontWeight: '800',
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    width: '100%',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },

  // Group Delivery Banner
  groupBannerOuter: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  activeGroupBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 8,
  },
  activeGroupLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
    minWidth: 0,
  },
  activeGroupIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeGroupTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  activeGroupSub: {
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 1,
  },
  activeGroupActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  groupFilterToggle: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  groupFilterToggleText: {
    fontSize: 11,
    fontWeight: '800',
  },
  startBatchMapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  startBatchMapBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  createGroupPromptBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  promptIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  promptSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },

  // Search
  searchOuter: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 7,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
    paddingVertical: 0,
  },
  searchRightBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  inlineScanBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // List
  list: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 100,
    gap: 12,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
  },

  // Waybill Stop Card
  waybillCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  waybillTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    marginBottom: 12,
    borderBottomWidth: 1,
    gap: 6,
  },
  waybillTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  stopSeqBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
  },
  stopSeqText: {
    fontSize: 11.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  barcodeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  barcodeChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  groupMemberBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
  },
  groupMemberText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  serviceTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
    flexShrink: 1,
  },
  serviceTagText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inlineReorderPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  miniArrowBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  // A -> B Timeline
  timelineSection: {
    paddingLeft: 2,
  },
  timelineStopRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 11,
  },
  timelineGraphicCol: {
    width: 18,
    alignItems: 'center',
  },
  pinCircleA: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 3,
    backgroundColor: 'transparent',
    marginTop: 3,
  },
  timelineConnector: {
    width: 2,
    flex: 1,
    minHeight: 16,
    marginVertical: 3,
  },
  pinCircleB: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  timelineStopContent: {
    flex: 1,
    paddingBottom: 10,
  },
  timelineHeaderInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 2,
  },
  timelineMicroLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  hubTitleText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  recipientTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  addressStreet: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  addressLocality: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },

  // Note block
  noteBlock: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 8,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderLeftWidth: 3,
    borderRadius: 6,
  },
  noteText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },

  // Card Footer
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 11,
    borderTopWidth: 1,
    gap: 8,
  },
  secondaryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  actionPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 38,
    paddingHorizontal: 11,
    borderRadius: 10,
    borderWidth: 1,
  },
  actionPillText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  primaryActionBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryActionText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.1,
  },

  // Empty State
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
    paddingHorizontal: 28,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  showAllFallbackBtn: {
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
});
