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
  Platform,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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
  { id: 'ALL',          label: 'All Status' },
  { id: 'DELIVERED',    label: 'Delivered' },
  { id: 'FOR DELIVERY', label: 'In Progress' },
  { id: 'RETURNED',     label: 'Returned' },
];

export default function HistoryScreen({ navigation }) {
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
        label: 'IN PROGRESS',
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

  // Header Component including KPIs and Filters
  const renderHeader = () => (
    <View style={styles.headerContainer}>
      {/* Title Bar */}
      <View style={styles.titleRow}>
        <View style={styles.titleInfo}>
          <Text style={[styles.mainTitle, { color: colors.text }]}>Delivery History</Text>
          <Text style={[styles.mainSubtitle, { color: colors.subtext }]}>
            Detailed audit logs, metrics & proof of delivery
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.refreshIconButton, { backgroundColor: colors.chipBackground, borderColor: colors.border }]}
          onPress={() => fetchHistory(true)}
          disabled={refreshing || loading}
          activeOpacity={0.7}
        >
          <Ionicons
            name="refresh"
            size={18}
            color={refreshing ? colors.primary : colors.text}
          />
        </TouchableOpacity>
      </View>

      {/* KPI Cards Grid */}
      <View style={styles.kpiGrid}>
        {/* Total Deliveries */}
        <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <View style={styles.kpiIconWrap}>
            <Ionicons name="cube-outline" size={18} color={colors.primary} />
          </View>
          <Text style={[styles.kpiValue, { color: colors.text }]}>{kpis.total_count}</Text>
          <Text style={[styles.kpiLabel, { color: colors.subtext }]}>Total Records</Text>
        </View>

        {/* Delivered & Completion */}
        <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(34,197,94,0.15)' : '#dcfce7' }]}>
            <Ionicons name="checkmark-done" size={18} color="#22c55e" />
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
        <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(59,130,246,0.15)' : '#dbeafe' }]}>
            <Ionicons name="bicycle-outline" size={18} color="#3b82f6" />
          </View>
          <Text style={[styles.kpiValue, { color: colors.text }]}>{kpis.active_count}</Text>
          <Text style={[styles.kpiLabel, { color: colors.subtext }]}>In Progress</Text>
        </View>

        {/* POD Secured */}
        <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(168,85,247,0.15)' : '#f3e8ff' }]}>
            <Ionicons name="shield-checkmark-outline" size={18} color="#a855f7" />
          </View>
          <Text style={[styles.kpiValue, { color: colors.text }]}>{kpis.total_with_proof}</Text>
          <Text style={[styles.kpiLabel, { color: colors.subtext }]}>Proof Captured</Text>
        </View>
      </View>

      {/* Timeframe Filter Pills */}
      <View style={styles.filterSection}>
        <Text style={[styles.filterSectionTitle, { color: colors.subtext }]}>TIMEFRAME</Text>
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
                    backgroundColor: active ? colors.primary : colors.chipBackground,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setTimeframe(item.id)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    {
                      color: active ? colors.textOnPrimary : colors.subtext,
                      fontWeight: active ? '700' : '500',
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

      {/* Status Filter Pills */}
      <View style={styles.statusFilterRow}>
        {STATUS_FILTERS.map((s) => {
          const active = statusFilter === s.id;
          return (
            <TouchableOpacity
              key={s.id}
              style={[
                styles.statusPill,
                {
                  backgroundColor: active
                    ? isDark ? 'rgba(255,255,255,0.12)' : '#f4f4f5'
                    : 'transparent',
                  borderColor: active ? colors.primary : 'transparent',
                },
              ]}
              onPress={() => setStatusFilter(s.id)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.statusPillText,
                  {
                    color: active ? colors.primary : colors.subtext,
                    fontWeight: active ? '700' : '500',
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
          placeholder="Search by recipient, tracking # or address..."
          placeholderTextColor={colors.subtext}
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={() => fetchHistory(false)}
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            onPress={() => {
              setSearchQuery('');
            }}
            style={{ padding: 4 }}
          >
            <Ionicons name="close-circle" size={16} color={colors.subtext} />
          </TouchableOpacity>
        )}
      </View>

      {/* Results Header */}
      <View style={styles.resultsInfoRow}>
        <Text style={[styles.resultsCountText, { color: colors.subtext }]}>
          Showing {deliveries.length} {deliveries.length === 1 ? 'record' : 'records'}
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
  );

  // Delivery History Card Item
  const renderItem = ({ item }) => {
    const statusTheme = getStatusTheme(item.status);
    const hasPhoto = Boolean(item.has_photo);
    const hasSig = Boolean(item.has_signature);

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
        {/* Top Info Row */}
        <View style={styles.cardHeader}>
          <View style={styles.barcodeBox}>
            <Ionicons name="barcode-outline" size={15} color={colors.subtext} style={{ marginRight: 5 }} />
            <Text style={[styles.barcodeText, { color: colors.text }]}>{item.barcode || 'NO TRACKING'}</Text>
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
            <Ionicons name="location-outline" size={14} color={colors.subtext} style={styles.cardIcon} />
            <Text style={[styles.addressText, { color: colors.subtext }]} numberOfLines={2}>
              {item.full_address || item.address || 'Address on file'}
            </Text>
          </View>

          {/* Timestamps */}
          <View style={styles.timestampRow}>
            <Ionicons name="time-outline" size={13} color={colors.subtext} style={styles.cardIcon} />
            <Text style={[styles.timestampText, { color: colors.subtext }]}>
              {item.deliver_date && item.deliver_date !== '0000-00-00 00:00:00'
                ? `Delivered: ${formatDisplayDate(item.deliver_date)}`
                : `Created: ${formatDisplayDate(item.created_date)}`}
            </Text>
          </View>
        </View>

        {/* Bottom Proof Badges & Action */}
        <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
          <View style={styles.proofBadgesRow}>
            {hasPhoto && (
              <TouchableOpacity
                style={[styles.proofPill, { backgroundColor: isDark ? 'rgba(59,130,246,0.15)' : '#eff6ff', borderColor: isDark ? '#1d4ed8' : '#bfdbfe' }]}
                onPress={() => handleOpenPod(item)}
                activeOpacity={0.7}
              >
                <Ionicons name="camera" size={12} color="#3b82f6" />
                <Text style={[styles.proofPillText, { color: '#3b82f6' }]}>Photo</Text>
              </TouchableOpacity>
            )}

            {hasSig && (
              <TouchableOpacity
                style={[styles.proofPill, { backgroundColor: isDark ? 'rgba(168,85,247,0.15)' : '#faf5ff', borderColor: isDark ? '#7e22ce' : '#e9d5ff' }]}
                onPress={() => handleOpenPod(item)}
                activeOpacity={0.7}
              >
                <Ionicons name="create" size={12} color="#a855f7" />
                <Text style={[styles.proofPillText, { color: '#a855f7' }]}>Signature</Text>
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
            style={[styles.viewPodBtn, { backgroundColor: colors.chipBackground }]}
            onPress={() => handleOpenPod(item)}
            activeOpacity={0.7}
          >
            <Text style={[styles.viewPodBtnText, { color: colors.primary }]}>View POD</Text>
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
          <Text style={[styles.loadingText, { color: colors.subtext }]}>Loading delivery history...</Text>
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
              <View style={[styles.emptyIconCircle, { backgroundColor: colors.chipBackground }]}>
                <Ionicons name="file-tray-outline" size={38} color={colors.subtext} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No Deliveries Found</Text>
              <Text style={[styles.emptySub, { color: colors.subtext }]}>
                No delivery history matches your selected timeframe or search criteria.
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
                <Text style={[styles.emptyResetBtnText, { color: colors.textOnPrimary }]}>Clear All Filters</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}

      {/* Proof of Delivery Detail Modal */}
      <PodViewerModal
        visible={podModalVisible}
        delivery={selectedDelivery}
        onClose={() => {
          setPodModalVisible(false);
          setSelectedDelivery(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '500',
  },
  headerContainer: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'web' ? 16 : 24,
    paddingBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  titleInfo: {
    flex: 1,
    paddingRight: 12,
  },
  mainTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  mainSubtitle: {
    fontSize: 12,
    marginTop: 3,
    lineHeight: 16,
  },
  refreshIconButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  kpiCard: {
    width: '48%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
  },
  kpiIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  kpiValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  rateBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rateBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#22c55e',
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  filterSection: {
    marginBottom: 12,
  },
  filterSectionTitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 2,
  },
  pillsScroll: {
    paddingRight: 10,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  filterPillText: {
    fontSize: 12,
  },
  statusFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  statusPill: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
  resultsInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: 6,
  },
  resultsCountText: {
    fontSize: 12,
    fontWeight: '600',
  },
  resetText: {
    fontSize: 12,
    fontWeight: '700',
  },
  historyCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  barcodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  barcodeText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  cardBody: {
    marginBottom: 12,
  },
  recipientName: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 5,
  },
  cardIcon: {
    marginTop: 2,
    marginRight: 6,
  },
  addressText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  timestampRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timestampText: {
    fontSize: 11,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  proofBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  proofPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    marginRight: 6,
  },
  proofPillText: {
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 4,
  },
  viewPodBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  viewPodBtnText: {
    fontSize: 12,
    fontWeight: '700',
    marginRight: 2,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingVertical: 60,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  emptyResetBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyResetBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
