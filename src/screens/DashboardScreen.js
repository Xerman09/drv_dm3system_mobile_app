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
  const [showMetrics, setShowMetrics] = useState(true);
  const lastScrollY = useRef(0);
  const metricsAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(metricsAnim, {
      toValue: showMetrics ? 1 : 0,
      duration: 220,
      useNativeDriver: false,
    }).start();
  }, [showMetrics]);

  const handleScroll = useCallback((e) => {
    const currentY = e.nativeEvent.contentOffset.y;
    const diff = currentY - lastScrollY.current;

    if (currentY <= 15) {
      // At the top: always show the cards
      setShowMetrics(true);
    } else if (diff > 8 && currentY > 30) {
      // Scrolling down: hide the cards to maximize stop view
      setShowMetrics(false);
    } else if (diff < -10) {
      // Scrolling up: reveal the cards
      setShowMetrics(true);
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

  const total    = deliveries.length;
  const onRoute  = deliveries.filter(d => ['FOR DELIVERY','ON ROUTE'].includes((d.status||'').toUpperCase())).length;
  const done     = deliveries.filter(d => (d.status||'').toUpperCase() === 'DELIVERED').length;

  const filtered = deliveries.filter(item => {
    const st = (item.status || '').toUpperCase();
    if (activeFilter === 'FOR DELIVERY' && !['FOR DELIVERY','ON ROUTE'].includes(st)) return false;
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
    const phone  = item.phone || item.contact_number;

    const { street, locality } = splitAddress(item.full_address || item.address);
    const recipientTitle = formatRecipient(item.patient_name, item.barcode);
    const cleanRoute = (!item.route || /^[*\s_.-]+$/.test(item.route)) ? 'Priority Route' : item.route;

    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: isDark ? '#141417' : '#ffffff',
            borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#e4e4e7',
          },
        ]}
      >
        {/* Top Header: Stop Sequence + Route Tag + Status */}
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View
              style={[
                styles.stopSeqBadge,
                isDone
                  ? { backgroundColor: isDark ? '#27272a' : '#f4f4f5' }
                  : { backgroundColor: colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.stopSeqText,
                  { color: isDone ? (isDark ? '#a1a1aa' : '#71717a') : colors.textOnPrimary },
                ]}
              >
                {index + 1}
              </Text>
            </View>

            <View style={[styles.routePillTag, { backgroundColor: isDark ? '#1f1f23' : '#f4f4f5' }]}>
              <Text style={[styles.routePillText, { color: colors.subtext }]}>
                {cleanRoute}
              </Text>
            </View>
          </View>

          {/* Status Badge */}
          <View
            style={[
              styles.statusBadgePill,
              isDone
                ? {
                    backgroundColor: isDark ? 'rgba(39, 39, 42, 0.6)' : '#f4f4f5',
                    borderColor: isDark ? '#3f3f46' : '#e4e4e7',
                  }
                : {
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : colors.tint,
                    borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : colors.tintBorder,
                  },
            ]}
          >
            <View
              style={[
                styles.statusPulseDot,
                { backgroundColor: isDone ? (isDark ? '#71717a' : '#a1a1aa') : colors.primary },
              ]}
            />
            <Text
              style={[
                styles.statusBadgeLabel,
                { color: isDone ? (isDark ? '#a1a1aa' : '#71717a') : colors.primary },
              ]}
            >
              {isDone ? 'Delivered' : 'On Route'}
            </Text>
          </View>
        </View>

        {/* Recipient & Barcode identity */}
        <View style={styles.recipientRow}>
          <Text style={[styles.recipientTitle, { color: colors.text }]} numberOfLines={1}>
            {recipientTitle}
          </Text>
          <View style={[styles.barcodeChip, { backgroundColor: isDark ? '#1f1f23' : '#f4f4f5' }]}>
            <Ionicons name="barcode-outline" size={13} color={colors.subtext} />
            <Text style={[styles.barcodeChipText, { color: colors.text }]}>
              #{item.barcode || '—'}
            </Text>
          </View>
        </View>

        {/* Address Container (Sleek Inset Surface) */}
        <View
          style={[
            styles.addressBox,
            {
              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#f8fafc',
              borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#eef2f6',
            },
          ]}
        >
          <View style={[styles.addressIconWrap, { backgroundColor: isDark ? '#27272a' : '#ffffff' }]}>
            <Ionicons name="location-sharp" size={14} color={colors.primary} />
          </View>
          <View style={styles.addressContent}>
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

        {/* Optional Note pill */}
        {item.note ? (
          <View
            style={[
              styles.noteContainer,
              {
                backgroundColor: isDark ? 'rgba(254, 240, 138, 0.08)' : '#fffbeb',
                borderColor: isDark ? 'rgba(254, 240, 138, 0.2)' : '#fef08a',
              },
            ]}
          >
            <Ionicons name="document-text-outline" size={13} color={isDark ? '#fde047' : '#b45309'} />
            <Text
              style={[styles.noteMessage, { color: isDark ? '#fde047' : '#92400e' }]}
              numberOfLines={1}
            >
              {item.note}
            </Text>
          </View>
        ) : null}

        {/* Action Row */}
        <View style={styles.cardActions}>
          {phone ? (
            <TouchableOpacity
              style={[
                styles.iconActionBtn,
                {
                  backgroundColor: isDark ? '#202024' : '#f4f4f5',
                  borderColor: isDark ? '#2e2e34' : '#e4e4e7',
                },
              ]}
              onPress={() => {
                Linking.openURL(`tel:${phone}`).catch(err => {
                  console.warn('Could not launch phone dialer:', err);
                });
              }}
              activeOpacity={0.7}
            >
              <Ionicons name="call-outline" size={15} color={colors.text} />
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={[
              styles.iconActionBtn,
              {
                backgroundColor: isDark ? '#202024' : '#f4f4f5',
                borderColor: isDark ? '#2e2e34' : '#e4e4e7',
              },
            ]}
            onPress={() => navigation.navigate('RouteMap', { highlightBarcode: item.barcode })}
            activeOpacity={0.7}
          >
            <Ionicons name="map-outline" size={15} color={colors.text} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.primaryActionBtn,
              isDone
                ? {
                    backgroundColor: isDark ? '#27272a' : '#f4f4f5',
                    borderColor: isDark ? '#3f3f46' : '#e4e4e7',
                    borderWidth: 1,
                  }
                : { backgroundColor: colors.primary },
            ]}
            onPress={() => navigation.navigate('Receiving', { barcode: item.barcode })}
            activeOpacity={0.88}
          >
            <Text
              style={[
                styles.primaryActionText,
                { color: isDone ? (isDark ? '#e4e4e7' : '#27272a') : colors.textOnPrimary },
              ]}
            >
              {isDone ? 'View POD' : 'Deliver Stop'}
            </Text>
            <Ionicons
              name={isDone ? "checkmark-circle-outline" : "arrow-forward"}
              size={14}
              color={isDone ? (isDark ? '#e4e4e7' : '#27272a') : colors.textOnPrimary}
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const FILTERS = [
    { key: 'ALL', label: 'All', count: total },
    { key: 'FOR DELIVERY', label: 'Active', count: onRoute },
    { key: 'DELIVERED', label: 'Done', count: done },
  ];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface }]}>
        <View>
          <Text style={[styles.headerGreeting, { color: colors.text }]}>Deliveries</Text>
          <Text style={[styles.headerSub, { color: colors.subtext }]}>
            {user?.username || 'Rider'} · {user?.business_name || 'DM3 System'}
          </Text>
        </View>

        <View style={styles.headerRightGroup}>
          <TouchableOpacity
            style={[
              styles.proLevelPill,
              {
                backgroundColor: isDark ? '#1a1a20' : '#f4f4f5',
                borderColor: currentTier.color,
              },
            ]}
            activeOpacity={0.75}
            onPress={() => setProModalVisible(true)}
          >
            <View style={[styles.proLevelIcon, { backgroundColor: currentTier.color }]}>
              <Ionicons name={currentTier.badgeIcon} size={11} color="#ffffff" />
            </View>
            <Text style={[styles.proLevelText, { color: colors.text }]}>
              Lv.{currentTier.level}
            </Text>
            <View style={styles.proStreakMini}>
              <Ionicons name="flame" size={12} color="#ef4444" />
              <Text style={styles.proStreakText}>{streak}d</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.avatarWrap, { backgroundColor: colors.primary }]}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('Profile')}
          >
            <Text style={[styles.avatarLetter, { color: colors.textOnPrimary }]}>
              {(user?.username || 'R').charAt(0).toUpperCase()}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Metrics (collapsible on scroll down) */}
      <Animated.View
        style={[
          styles.metrics,
          {
            backgroundColor: isDark ? colors.surface : '#ffffff',
            borderBottomColor: colors.border,
            maxHeight: metricsAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 130],
            }),
            opacity: metricsAnim,
            paddingVertical: metricsAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 12],
            }),
            borderBottomWidth: metricsAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 1],
            }),
            overflow: 'hidden',
          },
        ]}
      >
        {[
          {
            key: 'ALL',
            value: total,
            label: 'Assigned',
            icon: 'cube-outline',
            activeIcon: 'cube',
            badge: 'Total',
            accentColor: colors.primary,
          },
          {
            key: 'FOR DELIVERY',
            value: onRoute,
            label: 'Active',
            icon: 'navigate-outline',
            activeIcon: 'navigate',
            badge: 'En Route',
            accentColor: '#38bdf8',
          },
          {
            key: 'DELIVERED',
            value: done,
            label: 'Delivered',
            icon: 'checkmark-circle-outline',
            activeIcon: 'checkmark-circle',
            badge: total > 0 ? `${Math.round((done / total) * 100)}%` : '0%',
            accentColor: '#10b981',
          },
        ].map((m) => {
          const isSelected = activeFilter === m.key;
          return (
            <TouchableOpacity
              key={m.key}
              activeOpacity={0.75}
              onPress={() => setActiveFilter(m.key)}
              style={[
                styles.metricCard,
                {
                  backgroundColor: isSelected
                    ? (isDark ? 'rgba(255,255,255,0.05)' : (colors.tint || '#f8fafc'))
                    : (isDark ? '#18181b' : '#ffffff'),
                  borderColor: isSelected
                    ? (m.key === 'ALL' ? colors.primary : m.accentColor)
                    : (isDark ? '#27272a' : '#e4e4e7'),
                },
                isSelected && styles.metricCardActive,
              ]}
            >
              {isSelected && (
                <View
                  style={[
                    styles.metricActiveBar,
                    { backgroundColor: m.key === 'ALL' ? colors.primary : m.accentColor },
                  ]}
                />
              )}

              <View style={styles.metricCardHeader}>
                <View
                  style={[
                    styles.metricIconWrap,
                    {
                      backgroundColor: isSelected
                        ? (isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.06)')
                        : (isDark ? '#222227' : '#f4f4f5'),
                    },
                  ]}
                >
                  <Ionicons
                    name={isSelected ? m.activeIcon : m.icon}
                    size={13}
                    color={
                      isSelected
                        ? (m.key === 'ALL' ? colors.primary : m.accentColor)
                        : colors.subtext
                    }
                  />
                </View>

                {m.badge ? (
                  <View
                    style={[
                      styles.metricMiniBadge,
                      {
                        backgroundColor: isSelected
                          ? (isDark ? 'rgba(255,255,255,0.09)' : '#ffffff')
                          : (isDark ? '#222227' : '#f4f4f5'),
                      },
                    ]}
                  >
                    {m.key === 'FOR DELIVERY' && onRoute > 0 && (
                      <View style={[styles.pulseDot, { backgroundColor: m.accentColor }]} />
                    )}
                    <Text
                      style={[
                        styles.metricMiniBadgeText,
                        {
                          color: isSelected
                            ? (m.key === 'ALL' ? colors.primary : m.accentColor)
                            : colors.subtext,
                        },
                      ]}
                    >
                      {m.badge}
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text
                style={[
                  styles.metricValue,
                  {
                    color: isSelected
                      ? colors.text
                      : (isDark ? '#e4e4e7' : '#18181b'),
                  },
                ]}
              >
                {m.value}
              </Text>
              <Text
                style={[
                  styles.metricLabel,
                  {
                    color: isSelected
                      ? (isDark ? '#d4d4d8' : '#3f3f46')
                      : colors.subtext,
                  },
                ]}
              >
                {m.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </Animated.View>

      {/* Search */}
      <View style={[styles.searchRow, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        <Ionicons name="search" size={16} color={colors.subtext} style={{ marginRight: 8 }} />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder="Search stops..."
          placeholderTextColor={colors.muted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={16} color={colors.subtext} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Filters */}
      <View style={styles.filterRow}>
        {FILTERS.map(f => {
          const isActive = activeFilter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              style={[
                styles.filterChip,
                { backgroundColor: colors.card, borderColor: colors.cardBorder },
                isActive && { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}
              onPress={() => setActiveFilter(f.key)}
            >
              <Text style={[styles.filterText, { color: colors.subtext }, isActive && { color: colors.textOnPrimary }]}>
                {f.label}
              </Text>
              {f.count > 0 && (
                <View style={[
                  styles.filterBadge,
                  { backgroundColor: colors.chipBackground },
                  isActive && { backgroundColor: 'rgba(255,255,255,0.2)' },
                ]}>
                  <Text style={[
                    styles.filterBadgeText,
                    { color: colors.subtext },
                    isActive && { color: colors.textOnPrimary },
                  ]}>
                    {f.count}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* List */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#3a3af4" />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={item => String(item.barcode || item.id || Math.random())}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchDeliveries(true)}
              tintColor="#3a3af4"
              colors={['#3a3af4']}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Ionicons name="cube-outline" size={28} color="#aeaeb2" />
              </View>
              <Text style={styles.emptyTitle}>No stops found</Text>
              <Text style={styles.emptySub}>
                {searchQuery ? 'Try a different search.' : 'Pull down to refresh your route.'}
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
  root: { flex: 1, backgroundColor: '#f2f2f7' },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 18 : 20,
    paddingBottom: 14,
    backgroundColor: '#ffffff',
  },
  headerGreeting: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0a0a0f',
  },
  headerSub: {
    fontSize: 12,
    color: '#6e6e73',
    fontWeight: '500',
    marginTop: 2,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  proLevelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1.5,
    gap: 5,
  },
  proLevelIcon: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proLevelText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  proStreakMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(150,150,150,0.3)',
    paddingLeft: 5,
  },
  proStreakText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ef4444',
  },
  avatarWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0a0a0f',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarLetter: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#34c759',
    borderWidth: 2,
    borderColor: '#fff',
  },

  // Metrics
  metrics: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 8,
  },
  metricCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 10,
    paddingVertical: 10,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  metricCardActive: {
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  metricActiveBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  metricCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  metricIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricMiniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
  },
  pulseDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginRight: 3,
  },
  metricMiniBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
    letterSpacing: 0.1,
  },

  // Search
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 14,
    marginBottom: 10,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 44,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0a0a0f',
    fontWeight: '500',
  },

  // Filters
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 12,
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  filterChipActive: {
    backgroundColor: '#0a0a0f',
    borderColor: '#0a0a0f',
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6e6e73',
  },
  filterTextActive: {
    color: '#ffffff',
  },
  filterBadge: {
    backgroundColor: '#f2f2f7',
    borderRadius: 999,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  filterBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#6e6e73',
  },
  filterBadgeTextActive: {
    color: '#ffffff',
  },

  // List
  list: {
    padding: 20,
    paddingTop: 4,
    gap: 12,
    paddingBottom: 40,
  },

  // Card
  card: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stopSeqBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopSeqText: {
    fontSize: 11,
    fontWeight: '800',
  },
  routePillTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  routePillText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  statusBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusPulseDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  statusBadgeLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },

  // Recipient & Barcode
  recipientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  recipientTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
    flex: 1,
  },
  barcodeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  barcodeChipText: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    letterSpacing: 0.3,
  },

  // Address Inset Box
  addressBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
    gap: 10,
  },
  addressIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  addressContent: {
    flex: 1,
  },
  addressStreet: {
    fontSize: 12.5,
    fontWeight: '600',
    marginBottom: 1,
  },
  addressLocality: {
    fontSize: 11,
    fontWeight: '500',
  },

  // Note
  noteContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 12,
  },
  noteMessage: {
    fontSize: 11.5,
    fontWeight: '500',
    flex: 1,
  },

  // Card Actions
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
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
    paddingHorizontal: 14,
  },
  primaryActionText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.1,
  },

  // States
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingVertical: 60 },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#f2f2f7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#0a0a0f', marginBottom: 4 },
  emptySub: { fontSize: 13, color: '#6e6e73', textAlign: 'center', lineHeight: 18 },
});
