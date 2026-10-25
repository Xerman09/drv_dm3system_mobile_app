import React, { useState, useEffect, useCallback } from 'react';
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiRequest } from '../config/api';

export default function DashboardScreen({ navigation }) {
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL');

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

  function renderItem({ item, index }) {
    const isDone = (item.status || '').toUpperCase() === 'DELIVERED';
    const phone  = item.phone || item.contact_number;

    const rawName = item.patient_name ? String(item.patient_name).trim() : '';
    const cleanName = (!rawName || /^[\d\s,.-]+$/.test(rawName))
      ? `Patient Order #${item.barcode || '—'}`
      : rawName;

    const rawRoute = item.route ? String(item.route).trim() : '';
    const cleanRoute = (!rawRoute || /^[*\s_.-]+$/.test(rawRoute))
      ? 'Priority Delivery'
      : rawRoute;

    return (
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        {/* Card Top */}
        <View style={styles.cardTop}>
          <View style={styles.cardTopLeft}>
            <View
              style={[
                styles.seqDot,
                isDone
                  ? { backgroundColor: isDark ? '#27272a' : '#f4f4f5' }
                  : { backgroundColor: colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.seqNum,
                  { color: isDone ? (isDark ? '#a1a1aa' : '#71717a') : colors.textOnPrimary },
                ]}
              >
                {index + 1}
              </Text>
            </View>
            <View>
              <Text style={[styles.barcodeNum, { color: colors.text }]}>#{item.barcode || '—'}</Text>
              <Text style={[styles.routeLabel, { color: colors.subtext }]}>{cleanRoute}</Text>
            </View>
          </View>

          <View
            style={[
              styles.statusPill,
              isDone
                ? {
                    backgroundColor: isDark ? '#27272a' : '#f4f4f5',
                    borderColor: isDark ? '#3f3f46' : '#e4e4e7',
                    borderWidth: 1,
                  }
                : {
                    backgroundColor: isDark ? 'rgba(37, 99, 235, 0.15)' : colors.tint,
                    borderColor: isDark ? 'rgba(37, 99, 235, 0.3)' : colors.tintBorder,
                    borderWidth: 1,
                  },
            ]}
          >
            <View
              style={[
                styles.statusDot,
                { backgroundColor: isDone ? (isDark ? '#71717a' : '#a1a1aa') : colors.primary },
              ]}
            />
            <Text
              style={[
                styles.statusText,
                { color: isDone ? (isDark ? '#a1a1aa' : '#71717a') : colors.primary },
              ]}
            >
              {isDone ? 'Delivered' : 'On Route'}
            </Text>
          </View>
        </View>

        {/* Divider */}
        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        {/* Patient & Address */}
        <Text style={[styles.patientName, { color: colors.text }]}>{cleanName}</Text>
        <View style={styles.addressRow}>
          <Ionicons name="location-sharp" size={13} color={colors.subtext} />
          <Text style={[styles.addressText, { color: colors.subtext }]} numberOfLines={2}>
            {item.full_address || item.address || 'Address not specified'}
          </Text>
        </View>

        {item.note ? (
          <View style={styles.noteRow}>
            <Ionicons name="document-text-outline" size={12} color={colors.subtext} />
            <Text style={[styles.noteText, { color: colors.subtext }]} numberOfLines={1}>{item.note}</Text>
          </View>
        ) : null}

        {/* Actions */}
        <View style={styles.actions}>
          {phone && (
            <TouchableOpacity
              style={[
                styles.actionPill,
                {
                  backgroundColor: isDark ? '#27272a' : '#ffffff',
                  borderColor: isDark ? '#3f3f46' : '#e4e4e7',
                },
              ]}
              onPress={() => Linking.openURL(`tel:${phone}`)}
            >
              <Ionicons name="call-outline" size={14} color={isDark ? '#f4f4f5' : '#09090b'} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[
              styles.actionPill,
              {
                backgroundColor: isDark ? '#27272a' : '#ffffff',
                borderColor: isDark ? '#3f3f46' : '#e4e4e7',
              },
            ]}
            onPress={() => navigation.navigate('RouteMap', { highlightBarcode: item.barcode })}
          >
            <Ionicons name="map-outline" size={14} color={isDark ? '#f4f4f5' : '#09090b'} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionMain,
              isDone
                ? {
                    backgroundColor: isDark ? '#27272a' : '#f4f4f5',
                    borderWidth: 1,
                    borderColor: isDark ? '#3f3f46' : '#e4e4e7',
                  }
                : { backgroundColor: colors.primary },
            ]}
            onPress={() => navigation.navigate('Receiving', { barcode: item.barcode })}
          >
            <Text
              style={[
                styles.actionMainText,
                { color: isDone ? (isDark ? '#e4e4e7' : '#27272a') : colors.textOnPrimary },
              ]}
            >
              {isDone ? 'View POD' : 'Deliver'}
            </Text>
            <Ionicons
              name="arrow-forward"
              size={13}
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

      {/* Metrics */}
      <View style={[styles.metrics, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        {[
          { value: total, label: 'Assigned' },
          { value: onRoute, label: 'Active' },
          { value: done, label: 'Delivered' },
        ].map((m, i) => (
          <View key={i} style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <Text style={[styles.metricValue, { color: colors.text }]}>{m.value}</Text>
            <Text style={[styles.metricLabel, { color: colors.subtext }]}>{m.label}</Text>
          </View>
        ))}
      </View>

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
  avatarWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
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
    paddingVertical: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
    gap: 10,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    paddingVertical: 10,
    alignItems: 'center',
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#09090b',
    letterSpacing: -0.3,
  },
  metricLabel: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '500',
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
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  seqDot: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#09090b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seqDotDone: {
    backgroundColor: '#f4f4f5',
  },
  seqNum: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  seqNumDone: {
    color: '#71717a',
  },
  barcodeNum: {
    fontSize: 13,
    fontWeight: '700',
    color: '#09090b',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  routeLabel: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '500',
    marginTop: 1,
  },

  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 5,
    backgroundColor: '#f4f4f5',
  },
  statusPillActive: { backgroundColor: '#f4f4f5' },
  statusPillDone: { backgroundColor: '#f4f4f5' },
  statusDot: { width: 4.5, height: 4.5, borderRadius: 2.25 },
  statusDotActive: { backgroundColor: '#09090b' },
  statusDotDone: { backgroundColor: '#a1a1aa' },
  statusText: { fontSize: 10.5, fontWeight: '600' },
  statusTextActive: { color: '#09090b' },
  statusTextDone: { color: '#71717a' },

  divider: {
    height: 1,
    backgroundColor: '#f4f4f5',
    marginBottom: 10,
  },

  patientName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#09090b',
    marginBottom: 2,
    letterSpacing: -0.2,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    marginBottom: 6,
  },
  addressText: {
    fontSize: 12,
    color: '#71717a',
    flex: 1,
    lineHeight: 16,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  noteText: {
    fontSize: 11.5,
    color: '#71717a',
    flex: 1,
  },

  // Actions
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  actionPill: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionMain: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#09090b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  actionMainDone: {
    backgroundColor: '#f4f4f5',
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  actionMainText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ffffff',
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
