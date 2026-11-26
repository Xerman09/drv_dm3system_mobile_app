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
  Platform,
  Linking,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useGamification } from '../context/GamificationContext';
import { apiRequest } from '../config/api';
import RiderProModal from '../components/RiderProModal';

export default function DashboardScreen({ navigation }) {
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const { currentTier, streak } = useGamification();
  const [proModalVisible, setProModalVisible] = useState(false);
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
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [showSummary]);

  const handleScroll = useCallback((e) => {
    const currentY = e.nativeEvent.contentOffset.y;
    const diff = currentY - lastScrollY.current;

    if (currentY <= 12) {
      setShowSummary(true);
    } else if (diff > 10 && currentY > 36) {
      setShowSummary(false);
    } else if (diff < -10) {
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

  const filtered = deliveries.filter(item => {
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

  function renderItem({ item, index }) {
    const isDone = (item.status || '').toUpperCase() === 'DELIVERED';
    const phone = item.phone || item.contact_number;
    const { street, locality } = splitAddress(item.full_address || item.address);
    const recipientTitle = formatRecipient(item.patient_name, item.barcode);
    const cleanRoute = (!item.route || /^[*\s_.-]+$/.test(item.route)) ? null : item.route;
    const stopIndex = String(index + 1).padStart(2, '0');

    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.cardBorder,
          },
          isDone && { opacity: isDark ? 0.78 : 0.88 },
        ]}
      >
        {/* Meta Row: Stop # · Barcode · Route | Minimal Status */}
        <View style={styles.cardMetaRow}>
          <View style={styles.cardMetaLeft}>
            <Text style={[styles.stopIndexText, { color: isDone ? colors.muted : colors.primary }]}>
              {stopIndex}
            </Text>
            <Text style={[styles.metaDot, { color: colors.muted }]}>·</Text>
            <Text style={[styles.barcodeText, { color: colors.subtext }]} numberOfLines={1}>
              #{item.barcode || '—'}
            </Text>
            {cleanRoute ? (
              <>
                <Text style={[styles.metaDot, { color: colors.muted }]}>·</Text>
                <Text style={[styles.routeText, { color: colors.subtext }]} numberOfLines={1}>
                  {cleanRoute}
                </Text>
              </>
            ) : null}
          </View>

          <View style={styles.statusInline}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: isDone ? '#10b981' : colors.primary },
              ]}
            />
            <Text
              style={[
                styles.statusText,
                { color: isDone ? (isDark ? '#6ee7b7' : '#059669') : colors.primary },
              ]}
            >
              {isDone ? 'Delivered' : 'On route'}
            </Text>
          </View>
        </View>

        {/* Primary Focal Point: Recipient & Address */}
        <Text style={[styles.recipientTitle, { color: colors.text }]} numberOfLines={1}>
          {recipientTitle}
        </Text>

        <View style={styles.addressRow}>
          <Ionicons
            name="location-outline"
            size={14}
            color={colors.subtext}
            style={styles.addressIcon}
          />
          <View style={styles.addressTextWrap}>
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

        {/* Optional Delivery Note: Clean Left-Accented Callout */}
        {item.note ? (
          <View
            style={[
              styles.noteBlock,
              {
                borderLeftColor: isDark ? '#f59e0b' : '#d97706',
                backgroundColor: isDark ? 'rgba(245, 158, 11, 0.06)' : '#fffbeb',
              },
            ]}
          >
            <Text
              style={[styles.noteText, { color: isDark ? '#fcd34d' : '#92400e' }]}
              numberOfLines={2}
            >
              {item.note}
            </Text>
          </View>
        ) : null}

        {/* Hairline Footer Actions */}
        <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
          <View style={styles.secondaryActions}>
            {phone ? (
              <TouchableOpacity
                style={[styles.iconActionBtn, { backgroundColor: colors.chipBackground }]}
                onPress={() => {
                  Linking.openURL(`tel:${phone}`).catch(err => {
                    console.warn('Could not launch phone dialer:', err);
                  });
                }}
                activeOpacity={0.7}
                accessibilityLabel="Call recipient"
              >
                <Ionicons name="call-outline" size={16} color={colors.text} />
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={[styles.iconActionBtn, { backgroundColor: colors.chipBackground }]}
              onPress={() => navigation.navigate('RouteMap', { highlightBarcode: item.barcode })}
              activeOpacity={0.7}
              accessibilityLabel="View stop on map"
            >
              <Ionicons name="map-outline" size={16} color={colors.text} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[
              styles.primaryActionBtn,
              isDone
                ? {
                    backgroundColor: colors.chipBackground,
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
              {isDone ? 'View proof' : 'Deliver stop'}
            </Text>
            <Ionicons
              name={isDone ? 'checkmark-circle-outline' : 'arrow-forward'}
              size={14}
              color={isDone ? colors.subtext : colors.textOnPrimary}
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const SUMMARY_TABS = [
    { key: 'ALL', label: 'Assigned', value: total },
    { key: 'FOR DELIVERY', label: 'Active', value: onRoute },
    { key: 'DELIVERED', label: 'Delivered', value: done },
  ];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Deliveries</Text>
          <Text style={[styles.headerSub, { color: colors.subtext }]} numberOfLines={1}>
            {user?.username || 'Rider'} · {user?.business_name || 'DM3 System'}
          </Text>
        </View>

        <View style={styles.headerRightGroup}>
          <TouchableOpacity
            style={[
              styles.levelChip,
              {
                backgroundColor: colors.chipBackground,
                borderColor: colors.cardBorder,
              },
            ]}
            activeOpacity={0.75}
            onPress={() => setProModalVisible(true)}
          >
            <Ionicons name={currentTier.badgeIcon} size={12} color={currentTier.color} />
            <Text style={[styles.levelChipText, { color: colors.text }]}>
              Lv.{currentTier.level}
            </Text>
            {streak > 0 && (
              <>
                <View style={[styles.levelChipDivider, { backgroundColor: colors.cardBorder }]} />
                <Ionicons name="flame" size={11} color="#ef4444" />
                <Text style={[styles.levelChipText, { color: colors.subtext }]}>{streak}d</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.avatarWrap, { backgroundColor: colors.primary }]}
            activeOpacity={0.75}
            onPress={() => navigation.navigate('Profile')}
          >
            <Text style={[styles.avatarLetter, { color: colors.textOnPrimary }]}>
              {(user?.username || 'R').charAt(0).toUpperCase()}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Unified Collapsible Shift Summary & Filter Bar */}
      <Animated.View
        style={[
          styles.summaryWrap,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            maxHeight: summaryAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 88],
            }),
            opacity: summaryAnim,
            borderBottomWidth: summaryAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 1],
            }),
            overflow: 'hidden',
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
                ]}
                activeOpacity={0.7}
                onPress={() => setActiveFilter(tab.key)}
              >
                <Text
                  style={[
                    styles.summaryValue,
                    { color: isSelected ? colors.text : colors.subtext },
                  ]}
                >
                  {tab.value}
                </Text>
                <Text
                  style={[
                    styles.summaryLabel,
                    {
                      color: isSelected ? colors.primary : colors.muted,
                      fontWeight: isSelected ? '700' : '500',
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

        {/* Subtle Shift Progress Bar */}
        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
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
      </Animated.View>

      {/* Search Bar */}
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
          <Ionicons name="search" size={16} color={colors.muted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search barcode, recipient, or address"
            placeholderTextColor={colors.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={colors.muted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Deliveries List */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.subtext }]}>Loading stops...</Text>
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
              <View style={[styles.emptyIcon, { backgroundColor: colors.chipBackground }]}>
                <Ionicons name="cube-outline" size={24} color={colors.subtext} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No stops found</Text>
              <Text style={[styles.emptySub, { color: colors.subtext }]}>
                {searchQuery
                  ? 'Try a different barcode, name, or address.'
                  : activeFilter !== 'ALL'
                    ? 'No stops match this filter.'
                    : 'Pull down to refresh your assigned route.'}
              </Text>
            </View>
          }
        />
      )}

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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  headerSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  levelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  levelChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  levelChipDivider: {
    width: 1,
    height: 11,
    marginHorizontal: 1,
  },
  avatarWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontSize: 14,
    fontWeight: '700',
  },

  // Unified Summary & Filter Strip
  summaryWrap: {
    width: '100%',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  summaryCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 11,
    paddingBottom: 8,
    position: 'relative',
  },
  summaryValue: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  summaryLabel: {
    fontSize: 11,
    marginTop: 1,
    letterSpacing: 0.1,
  },
  summaryIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 20,
    right: 20,
    height: 2,
    borderRadius: 1,
  },
  progressTrack: {
    height: 2.5,
    width: '100%',
  },
  progressFill: {
    height: '100%',
  },

  // Search
  searchOuter: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
    paddingVertical: 0,
  },

  // List
  list: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 100,
    gap: 10,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '500',
  },

  // Delivery Stop Card
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  cardMetaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
    minWidth: 0,
  },
  stopIndexText: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  metaDot: {
    fontSize: 12,
  },
  barcodeText: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  routeText: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
  statusInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  recipientTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  addressIcon: {
    marginTop: 2,
  },
  addressTextWrap: {
    flex: 1,
  },
  addressStreet: {
    fontSize: 13.5,
    fontWeight: '500',
    lineHeight: 18,
  },
  addressLocality: {
    fontSize: 12,
    fontWeight: '400',
    marginTop: 1,
  },
  noteBlock: {
    marginTop: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderLeftWidth: 2.5,
    borderRadius: 4,
  },
  noteText: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    gap: 10,
  },
  secondaryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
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
    fontSize: 13.5,
    fontWeight: '600',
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
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
});
