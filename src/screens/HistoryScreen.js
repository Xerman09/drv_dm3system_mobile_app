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
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiRequest } from '../config/api';
import PodViewerModal from '../components/PodViewerModal';

const TIMEFRAME_OPTIONS = [
  { id: 'all',        label: 'All Time' },
  { id: 'today',      label: 'Today' },
  { id: 'yesterday',  label: 'Yesterday' },
  { id: 'this_week',  label: 'This Week' },
  { id: 'this_month', label: 'This Month' },
];

const STATUS_FILTERS = [
  { id: 'ALL',          label: 'All Waybills' },
  { id: 'DELIVERED',    label: 'Delivered' },
  { id: 'FOR DELIVERY', label: 'In Transit' },
  { id: 'RETURNED',     label: 'Returned' },
];

/**
 * HistoryScreen (Waybill & e-POD Audit Logs) styled after Philippine Delivery Rider Super-Apps
 * featuring a Dark Blue summary banner, floating 4-metric KPI strip, timeframe chips, and waybill cards.
 */
export default function HistoryScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isTablet = width >= 720;
  const kpiMinWidth = isTablet ? '22%' : '46%';
  const { user } = useAuth();
  const { colors, isDark } = useTheme();

  const [deliveries, setDeliveries] = useState([]);
  const [kpis, setKpis] = useState({
    total_count: 0,
    delivered_count: 0,
    active_count: 0,
    completion_rate: 0,
    total_with_photo: 0,
    total_with_signature: 0,
    total_with_proof: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timeframe, setTimeframe] = useState('all');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Proof of delivery modal state
  const [selectedDelivery, setSelectedDelivery] = useState(null);
  const [podModalVisible, setPodModalVisible] = useState(false);

  const fetchHistory = useCallback(async (isRefresh = false) => {
    if (!user) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      let endpoint = `/api/history.php?rider_id=${user.id || ''}&acc_no=${user.acc_no || ''}&timeframe=${timeframe}`;
      if (statusFilter !== 'ALL') {
        endpoint += `&status=${encodeURIComponent(statusFilter)}`;
      }
      if (searchQuery.trim()) {
        endpoint += `&search=${encodeURIComponent(searchQuery.trim())}`;
      }

      const res = await apiRequest(endpoint);
      if (res.status === 'success' && Array.isArray(res.data)) {
        setDeliveries(res.data);
        if (res.summary) {
          const computedProof = res.data.filter(
            (d) => d.has_photo || d.has_signature || d.photo_url || d.signature_url
          ).length;
          setKpis({
            total_count: res.summary.total_count ?? res.data.length,
            delivered_count: res.summary.delivered_count ?? 0,
            active_count: res.summary.active_count ?? 0,
            completion_rate: res.summary.completion_rate ?? 0,
            total_with_photo: res.summary.total_with_photo ?? 0,
            total_with_signature: res.summary.total_with_signature ?? 0,
            total_with_proof: res.summary.total_with_proof ?? computedProof,
          });
        }
      } else {
        setDeliveries([]);
      }
    } catch (err) {
      if (!isRefresh) {
        Alert.alert('History Error', err.message || 'Unable to retrieve delivery history.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, timeframe, statusFilter, searchQuery]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  function handleOpenPod(delivery) {
    setSelectedDelivery(delivery);
    setPodModalVisible(true);
  }

  function formatDisplayDate(dateStr) {
    if (!dateStr || dateStr === '0000-00-00 00:00:00') return 'N/A';
    try {
      const d = new Date(dateStr.replace(' ', 'T'));
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  }

  function getStatusTheme(status) {
    const s = (status || '').toUpperCase();
    if (s === 'DELIVERED') {
      return {
        bg: isDark ? 'rgba(34, 197, 94, 0.16)' : '#dcfce7',
        border: isDark ? 'rgba(34, 197, 94, 0.35)' : '#86efac',
        text: isDark ? '#4ade80' : '#15803d',
        icon: 'checkmark-circle',
        label: 'DELIVERED',
      };
    }
    if (s === 'FOR DELIVERY' || s === 'ON ROUTE') {
      return {
        bg: isDark ? 'rgba(59, 130, 246, 0.16)' : '#dbeafe',
        border: isDark ? 'rgba(59, 130, 246, 0.35)' : '#93c5fd',
        text: isDark ? '#60a5fa' : '#1d4ed8',
        icon: 'bicycle',
        label: 'IN TRANSIT',
      };
    }
    if (s === 'RETURNED' || s === 'CANCELLED') {
      return {
        bg: isDark ? 'rgba(239, 68, 68, 0.16)' : '#fee2e2',
        border: isDark ? 'rgba(239, 68, 68, 0.35)' : '#fca5a5',
        text: isDark ? '#f87171' : '#b91c1c',
        icon: 'close-circle',
        label: s,
      };
    }
    return {
      bg: isDark ? 'rgba(245, 158, 11, 0.16)' : '#fef3c7',
      border: isDark ? 'rgba(245, 158, 11, 0.35)' : '#fcd34d',
      text: isDark ? '#fbbf24' : '#b45309',
      icon: 'time',
      label: s || 'PENDING',
    };
  }

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      {/* Dark Blue Super-App Top Banner */}
      <View
        style={[
          styles.topBanner,
          {
            backgroundColor: colors.primaryBanner,
            paddingTop: Math.max(insets.top, 0) + 16,
          },
        ]}
      >
        <View style={styles.titleRow}>
          <View style={styles.titleInfo}>
            <Text style={styles.bannerEyebrow}>RIDER DISPATCH RECORDS</Text>
            <Text style={styles.mainTitle}>Waybill & e-POD Logs</Text>
          </View>
          <TouchableOpacity
            style={styles.refreshIconButton}
            onPress={() => fetchHistory(true)}
            disabled={refreshing || loading}
            activeOpacity={0.75}
          >
            <Ionicons
              name="refresh"
              size={18}
              color="#ffffff"
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Floating 2x2 / 4x1 Responsive KPI Summary Grid */}
      <View style={[styles.kpiSectionOuter, styles.tabletContainer]}>
        <View style={styles.kpiGrid}>
          {/* Total Deliveries */}
          <View style={[styles.kpiCard, { minWidth: kpiMinWidth, backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
            <View style={[styles.kpiIconWrap, { backgroundColor: colors.tint }]}>
              <Ionicons name="receipt-outline" size={16} color={colors.primary} />
            </View>
            <Text style={[styles.kpiValue, { color: colors.text }]}>{kpis.total_count}</Text>
            <Text style={[styles.kpiLabel, { color: colors.subtext }]}>Total Waybills</Text>
          </View>

          {/* Delivered & Completion */}
          <View style={[styles.kpiCard, { minWidth: kpiMinWidth, backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(34,197,94,0.16)' : '#dcfce7' }]}>
              <Ionicons name="checkmark-done" size={16} color="#22c55e" />
            </View>
            <View style={styles.kpiValueRow}>
              <Text style={[styles.kpiValue, { color: colors.text }]}>{kpis.delivered_count}</Text>
              <View style={[styles.rateBadge, { backgroundColor: isDark ? 'rgba(34,197,94,0.2)' : '#dcfce7' }]}>
                <Text style={styles.rateBadgeText}>{kpis.completion_rate}%</Text>
              </View>
            </View>
            <Text style={[styles.kpiLabel, { color: colors.subtext }]}>Completed</Text>
          </View>

          {/* Active / In Transit */}
          <View style={[styles.kpiCard, { minWidth: kpiMinWidth, backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(59,130,246,0.16)' : '#dbeafe' }]}>
              <Ionicons name="bicycle-outline" size={16} color="#3b82f6" />
            </View>
            <Text style={[styles.kpiValue, { color: colors.text }]}>{kpis.active_count}</Text>
            <Text style={[styles.kpiLabel, { color: colors.subtext }]}>In Transit</Text>
          </View>

          {/* POD Secured */}
          <View style={[styles.kpiCard, { minWidth: kpiMinWidth, backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : '#fef3c7' }]}>
              <Ionicons name="shield-checkmark-outline" size={16} color="#d97706" />
            </View>
            <Text style={[styles.kpiValue, { color: colors.text }]}>{kpis.total_with_proof}</Text>
            <Text style={[styles.kpiLabel, { color: colors.subtext }]}>Proof Captured</Text>
          </View>
        </View>
      </View>

      <View style={[styles.controlsWrap, styles.tabletContainer]}>
        {/* Timeframe Filter Pills */}
        <View style={styles.filterSection}>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={TIMEFRAME_OPTIONS}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.pillsScroll}
            renderItem={({ item }) => {
              const active = timeframe === item.id;
              return (
                <TouchableOpacity
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.cardBorder,
                    },
                  ]}
                  onPress={() => setTimeframe(item.id)}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      {
                        color: active ? colors.textOnPrimary : colors.subtext,
                        fontWeight: active ? '800' : '600',
                      },
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>

        {/* Status Segment Selector */}
        <View style={[styles.statusFilterRow, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          {STATUS_FILTERS.map((s) => {
            const active = statusFilter === s.id;
            return (
              <TouchableOpacity
                key={s.id}
                style={[
                  styles.statusPill,
                  {
                    backgroundColor: active ? colors.tint : 'transparent',
                  },
                ]}
                onPress={() => setStatusFilter(s.id)}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.statusPillText,
                    {
                      color: active ? colors.primary : colors.subtext,
                      fontWeight: active ? '800' : '600',
                    },
                  ]}
                >
                  {s.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Search Bar */}
        <View style={[styles.searchBar, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <Ionicons name="search" size={17} color={colors.subtext} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search waybill #, recipient, or address..."
            placeholderTextColor={colors.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={() => fetchHistory(false)}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              style={{ padding: 4 }}
            >
              <Ionicons name="close-circle" size={16} color={colors.subtext} />
            </TouchableOpacity>
          )}
        </View>

        {/* Results Header */}
        <View style={styles.resultsInfoRow}>
          <Text style={[styles.resultsCountText, { color: colors.subtext }]}>
            Showing {deliveries.length} {deliveries.length === 1 ? 'waybill' : 'waybills'}
          </Text>
          {(timeframe !== 'all' || statusFilter !== 'ALL' || searchQuery.trim()) && (
            <TouchableOpacity
              onPress={() => {
                setTimeframe('all');
                setStatusFilter('ALL');
                setSearchQuery('');
              }}
              activeOpacity={0.7}
            >
              <Text style={[styles.resetText, { color: colors.primary }]}>Reset Filters</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );

  // Delivery History Card Item
  const renderItem = ({ item }) => {
    const statusTheme = getStatusTheme(item.status);
    const hasPhoto = Boolean(item.has_photo || item.photo_url);
    const hasSig = Boolean(item.has_signature || item.signature_url);

    return (
      <View
        style={[
          styles.historyCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.cardBorder,
          },
        ]}
      >
        {/* Top Waybill Row */}
        <View style={[styles.cardHeader, { borderBottomColor: colors.border }]}>
          <View style={[styles.barcodeBox, { backgroundColor: colors.chipBackground }]}>
            <Ionicons name="barcode-outline" size={14} color={colors.primary} />
            <Text style={[styles.barcodeText, { color: colors.text }]}>
              WB-{item.barcode || 'NO TRACKING'}
            </Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor: statusTheme.bg,
                borderColor: statusTheme.border,
              },
            ]}
          >
            <Ionicons name={statusTheme.icon} size={12} color={statusTheme.text} style={{ marginRight: 4 }} />
            <Text style={[styles.statusBadgeText, { color: statusTheme.text }]}>{statusTheme.label}</Text>
          </View>
        </View>

        {/* Recipient & Address */}
        <View style={styles.cardBody}>
          <Text style={[styles.recipientName, { color: colors.text }]} numberOfLines={1}>
            {item.patient_name || `Recipient (#${item.barcode || '—'})`}
          </Text>

          <View style={styles.addressRow}>
            <Ionicons name="location" size={14} color={colors.primary} style={styles.cardIcon} />
            <Text style={[styles.addressText, { color: colors.subtext }]} numberOfLines={2}>
              {item.full_address || item.address || 'Address on file'}
            </Text>
          </View>

          {/* Timestamps */}
          <View style={styles.timestampRow}>
            <Ionicons name="time-outline" size={13} color={colors.muted} style={styles.cardIcon} />
            <Text style={[styles.timestampText, { color: colors.muted }]}>
              {item.deliver_date && item.deliver_date !== '0000-00-00 00:00:00'
                ? `Delivered: ${formatDisplayDate(item.deliver_date)}`
                : `Dispatched: ${formatDisplayDate(item.created_date)}`}
            </Text>
          </View>
        </View>

        {/* Bottom Proof Badges & Action */}
        <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
          <View style={styles.proofBadgesRow}>
            {hasPhoto && (
              <TouchableOpacity
                style={[
                  styles.proofPill,
                  {
                    backgroundColor: isDark ? 'rgba(59,130,246,0.16)' : '#eff6ff',
                    borderColor: isDark ? '#1d4ed8' : '#bfdbfe',
                  },
                ]}
                onPress={() => handleOpenPod(item)}
                activeOpacity={0.75}
              >
                <Ionicons name="camera" size={12} color="#3b82f6" />
                <Text style={[styles.proofPillText, { color: '#3b82f6' }]}>Photo</Text>
              </TouchableOpacity>
            )}

            {hasSig && (
              <TouchableOpacity
                style={[
                  styles.proofPill,
                  {
                    backgroundColor: isDark ? 'rgba(16,185,129,0.16)' : '#ecfdf5',
                    borderColor: isDark ? '#047857' : '#a7f3d0',
                  },
                ]}
                onPress={() => handleOpenPod(item)}
                activeOpacity={0.75}
              >
                <Ionicons name="create" size={12} color="#10b981" />
                <Text style={[styles.proofPillText, { color: '#10b981' }]}>Signed</Text>
              </TouchableOpacity>
            )}

            {!hasPhoto && !hasSig && (
              <View style={[styles.proofPill, { backgroundColor: colors.chipBackground, borderColor: colors.border }]}>
                <Ionicons name="document-text-outline" size={12} color={colors.subtext} />
                <Text style={[styles.proofPillText, { color: colors.subtext }]}>Digital Log</Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            style={[styles.viewPodBtn, { backgroundColor: colors.tint }]}
            onPress={() => handleOpenPod(item)}
            activeOpacity={0.75}
          >
            <Text style={[styles.viewPodBtnText, { color: colors.primary }]}>Inspect e-POD</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.subtext }]}>Loading waybill records...</Text>
        </View>
      ) : (
        <FlatList
          data={deliveries}
          keyExtractor={(item, index) => String(item.id || item.barcode || index)}
          ListHeaderComponent={renderHeader}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchHistory(true)}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={[styles.emptyIconCircle, { backgroundColor: colors.tint }]}>
                <Ionicons name="receipt-outline" size={34} color={colors.primary} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No Waybills Found</Text>
              <Text style={[styles.emptySub, { color: colors.subtext }]}>
                No delivery history matches your selected timeframe or search filter.
              </Text>
              <TouchableOpacity
                style={[styles.emptyResetBtn, { backgroundColor: colors.primary }]}
                onPress={() => {
                  setTimeframe('all');
                  setStatusFilter('ALL');
                  setSearchQuery('');
                  fetchHistory();
                }}
                activeOpacity={0.8}
              >
                <Text style={[styles.emptyResetBtnText, { color: colors.textOnPrimary }]}>Show All Records</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}

      {/* POD Viewer Modal */}
      <PodViewerModal
        visible={podModalVisible}
        delivery={selectedDelivery}
        onClose={() => setPodModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 95,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  headerContainer: {
    marginBottom: 8,
  },
  topBanner: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 34,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleInfo: {
    flex: 1,
  },
  bannerEyebrow: {
    color: '#93c5fd',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  mainTitle: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  refreshIconButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  kpiSectionOuter: {
    paddingHorizontal: 16,
    marginTop: -20,
    marginBottom: 14,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    minWidth: '46%',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  kpiIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  kpiValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kpiValue: {
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  rateBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  rateBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#16a34a',
  },
  kpiLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  controlsWrap: {
    paddingHorizontal: 16,
  },
  filterSection: {
    marginBottom: 10,
  },
  pillsScroll: {
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 12,
  },
  statusFilterRow: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    gap: 4,
    marginBottom: 12,
  },
  statusPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPillText: {
    fontSize: 11.5,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
  },
  resultsInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
    paddingHorizontal: 2,
  },
  resultsCountText: {
    fontSize: 12,
    fontWeight: '600',
  },
  resetText: {
    fontSize: 12,
    fontWeight: '800',
  },

  // History Card
  tabletContainer: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  historyCard: {
    width: '100%',
    maxWidth: 728,
    alignSelf: 'center',
    marginHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 11,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 10,
    marginBottom: 10,
    borderBottomWidth: 1,
  },
  barcodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },
  barcodeText: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  cardBody: {
    gap: 5,
    marginBottom: 11,
  },
  recipientName: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  cardIcon: {
    marginTop: 2,
  },
  addressText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
  timestampRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  timestampText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  proofBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  proofPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  proofPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  viewPodBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
  },
  viewPodBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 50,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 18,
  },
  emptyResetBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 11,
  },
  emptyResetBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
