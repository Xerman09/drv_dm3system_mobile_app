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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../config/api';

export default function DashboardScreen({ navigation }) {
  const { user } = useAuth();
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL'); // 'ALL' | 'FOR DELIVERY' | 'DELIVERED'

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
      console.warn('Fetch deliveries error:', err);
      if (!isRefresh) {
        Alert.alert('Connection Error', err.message || 'Unable to fetch deliveries.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    fetchDeliveries();
  }, [fetchDeliveries]);

  // Re-fetch when focusing screen
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchDeliveries(true);
    });
    return unsubscribe;
  }, [navigation, fetchDeliveries]);

  // Metrics
  const totalCount = deliveries.length;
  const forDeliveryCount = deliveries.filter(d => (d.status || '').toUpperCase() === 'FOR DELIVERY' || (d.status || '').toUpperCase() === 'ON ROUTE').length;
  const deliveredCount = deliveries.filter(d => (d.status || '').toUpperCase() === 'DELIVERED').length;

  // Filtered list
  const filteredDeliveries = deliveries.filter(item => {
    // Filter tab
    const st = (item.status || 'PENDING').toUpperCase();
    if (activeFilter === 'FOR DELIVERY' && st !== 'FOR DELIVERY' && st !== 'ON ROUTE') return false;
    if (activeFilter === 'DELIVERED' && st !== 'DELIVERED') return false;

    // Search query
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toUpperCase();
    const barcode = String(item.barcode || '').toUpperCase();
    const name = String(item.patient_name || '').toUpperCase();
    const addr = String(item.full_address || item.address || '').toUpperCase();
    const route = String(item.route || '').toUpperCase();
    return barcode.includes(q) || name.includes(q) || addr.includes(q) || route.includes(q);
  });

  function renderDeliveryItem({ item, index }) {
    const isCompleted = (item.status || '').toUpperCase() === 'DELIVERED';
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View style={styles.seqBadge}>
              <Text style={styles.seqText}>{index + 1}</Text>
            </View>
            <View style={styles.barcodeChip}>
              <Ionicons name="barcode-outline" size={15} color="#1e293b" />
              <Text style={styles.barcodeText}>{item.barcode || 'N/A'}</Text>
            </View>
          </View>

          <View
            style={[
              styles.statusPill,
              isCompleted ? styles.statusDelivered : styles.statusOnRoute,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                isCompleted ? styles.statusDeliveredText : styles.statusOnRouteText,
              ]}
            >
              {item.status || 'PENDING'}
            </Text>
          </View>
        </View>

        {/* Patient Name */}
        <Text style={styles.patientName}>{item.patient_name || 'Patient Info Pending'}</Text>

        {/* Address */}
        <View style={styles.addressRow}>
          <Ionicons name="location" size={16} color="#ef4444" style={styles.pinIcon} />
          <Text style={styles.addressText} numberOfLines={2}>
            {item.full_address || item.address || 'Address unassigned'}
          </Text>
        </View>

        {/* Route & Note */}
        <View style={styles.metaRow}>
          <View style={styles.routePill}>
            <Ionicons name="git-branch-outline" size={13} color="#1d4ed8" />
            <Text style={styles.routeText}>{item.route || 'Standard'}</Text>
          </View>

          {item.note ? (
            <Text style={styles.noteText} numberOfLines={1}>
              Note: {item.note}
            </Text>
          ) : null}
        </View>

        {/* Action Bar */}
        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.btnSecondary}
            onPress={() => navigation.navigate('RouteMap', { highlightBarcode: item.barcode })}
          >
            <Ionicons name="map-outline" size={15} color="#334155" />
            <Text style={styles.btnSecondaryText}>View Map</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnPrimary, isCompleted && styles.btnPrimaryCompleted]}
            onPress={() => navigation.navigate('Receiving', { barcode: item.barcode })}
          >
            <Ionicons
              name={isCompleted ? 'eye-outline' : 'checkbox-outline'}
              size={16}
              color="#ffffff"
            />
            <Text style={styles.btnPrimaryText}>
              {isCompleted ? 'View Proof' : 'Deliver / Receive'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Top App Header */}
      <View style={styles.topHeader}>
        <View>
          <Text style={styles.headerGreeting}>Welcome, {user?.username || 'Rider'}</Text>
          <Text style={styles.headerBusiness}>{user?.business_name || 'DM3 System'}</Text>
        </View>
        <View style={styles.liveGpsBadge}>
          <View style={styles.liveDot} />
          <Text style={styles.liveGpsText}>Online</Text>
        </View>
      </View>

      {/* Metrics Row */}
      <View style={styles.metricsContainer}>
        <View style={styles.metricCard}>
          <Text style={styles.metricLabel}>Total Assigned</Text>
          <Text style={styles.metricNumber}>{totalCount}</Text>
        </View>
        <View style={[styles.metricCard, styles.metricCardActive]}>
          <Text style={[styles.metricLabel, { color: '#1d4ed8' }]}>For Delivery</Text>
          <Text style={[styles.metricNumber, { color: '#1d4ed8' }]}>{forDeliveryCount}</Text>
        </View>
        <View style={[styles.metricCard, styles.metricCardSuccess]}>
          <Text style={[styles.metricLabel, { color: '#047857' }]}>Delivered</Text>
          <Text style={[styles.metricNumber, { color: '#047857' }]}>{deliveredCount}</Text>
        </View>
      </View>

      {/* Search Input */}
      <View style={styles.searchWrapper}>
        <Ionicons name="search-outline" size={18} color="#94a3b8" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search barcode, patient, address..."
          placeholderTextColor="#94a3b8"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color="#94a3b8" />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Filter Tabs */}
      <View style={styles.tabsRow}>
        {['ALL', 'FOR DELIVERY', 'DELIVERED'].map(filter => {
          const isActive = activeFilter === filter;
          return (
            <TouchableOpacity
              key={filter}
              style={[styles.tabBtn, isActive && styles.tabBtnActive]}
              onPress={() => setActiveFilter(filter)}
            >
              <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                {filter === 'ALL' ? 'All Stops' : filter === 'FOR DELIVERY' ? 'On Route' : 'Delivered'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Deliveries List */}
      {loading ? (
        <View style={styles.loaderCenter}>
          <ActivityIndicator size="large" color="#1f4bd8" />
          <Text style={styles.loadingText}>Fetching deliveries...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredDeliveries}
          keyExtractor={item => String(item.barcode || item.id || Math.random())}
          renderItem={renderDeliveryItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchDeliveries(true)}
              colors={['#1f4bd8']}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="cube-outline" size={48} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>No deliveries found</Text>
              <Text style={styles.emptySubtitle}>
                {searchQuery
                  ? 'Try a different search query'
                  : 'Pull down to refresh or scan a barcode to add to route.'}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  topHeader: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerGreeting: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  headerBusiness: {
    fontSize: 12.5,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 2,
  },
  liveGpsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#10b981',
  },
  liveGpsText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#065f46',
  },
  metricsContainer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
  },
  metricCardActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  metricCardSuccess: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '650',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  metricNumber: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 2,
  },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    marginTop: 6,
    marginBottom: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 12,
    height: 42,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#0f172a',
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  tabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  tabBtnActive: {
    backgroundColor: '#1f4bd8',
    borderColor: '#1f4bd8',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '650',
    color: '#475569',
  },
  tabTextActive: {
    color: '#ffffff',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 12,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  seqBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seqText: {
    fontSize: 11.5,
    fontWeight: '750',
    color: '#1f4bd8',
  },
  barcodeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  barcodeText: {
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontWeight: '700',
    color: '#0f172a',
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusOnRoute: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  statusDelivered: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '750',
    letterSpacing: 0.2,
  },
  statusOnRouteText: {
    color: '#1e40af',
  },
  statusDeliveredText: {
    color: '#065f46',
  },
  patientName: {
    fontSize: 15,
    fontWeight: '750',
    color: '#0f172a',
    marginBottom: 6,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    marginBottom: 8,
  },
  pinIcon: {
    marginTop: 1,
  },
  addressText: {
    flex: 1,
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    marginBottom: 10,
  },
  routePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  routeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  noteText: {
    fontSize: 12,
    color: '#64748b',
    flex: 1,
    textAlign: 'right',
    marginLeft: 10,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  btnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  btnSecondaryText: {
    fontSize: 12.5,
    fontWeight: '650',
    color: '#334155',
  },
  btnPrimary: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#1f4bd8',
  },
  btnPrimaryCompleted: {
    backgroundColor: '#059669',
  },
  btnPrimaryText: {
    fontSize: 12.5,
    fontWeight: '750',
    color: '#ffffff',
  },
  loaderCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 30,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '750',
    color: '#0f172a',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
});
