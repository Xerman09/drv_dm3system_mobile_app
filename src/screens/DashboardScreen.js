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

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchDeliveries(true);
    });
    return unsubscribe;
  }, [navigation, fetchDeliveries]);

  // Metrics
  const totalCount = deliveries.length;
  const forDeliveryCount = deliveries.filter(d => {
    const st = (d.status || '').toUpperCase();
    return st === 'FOR DELIVERY' || st === 'ON ROUTE';
  }).length;
  const deliveredCount = deliveries.filter(d => (d.status || '').toUpperCase() === 'DELIVERED').length;

  // Filtered list
  const filteredDeliveries = deliveries.filter(item => {
    const st = (item.status || 'PENDING').toUpperCase();
    if (activeFilter === 'FOR DELIVERY' && st !== 'FOR DELIVERY' && st !== 'ON ROUTE') return false;
    if (activeFilter === 'DELIVERED' && st !== 'DELIVERED') return false;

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
            <View style={[styles.seqBadge, isCompleted && styles.seqBadgeCompleted]}>
              <Text style={[styles.seqText, isCompleted && styles.seqTextCompleted]}>
                #{index + 1}
              </Text>
            </View>
            <View style={styles.barcodeChip}>
              <Ionicons name="barcode-outline" size={14} color="#334155" />
              <Text style={styles.barcodeText}>{item.barcode || 'N/A'}</Text>
            </View>
          </View>

          <View
            style={[
              styles.statusPill,
              isCompleted ? styles.statusDelivered : styles.statusOnRoute,
            ]}
          >
            <View style={[styles.statusDot, isCompleted ? styles.statusDotDelivered : styles.statusDotOnRoute]} />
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
          <Ionicons name="location" size={15} color="#ef4444" style={styles.pinIcon} />
          <Text style={styles.addressText} numberOfLines={2}>
            {item.full_address || item.address || 'Address unassigned'}
          </Text>
        </View>

        {/* Route & Note */}
        <View style={styles.metaRow}>
          <View style={styles.routePill}>
            <Ionicons name="git-branch-outline" size={12} color="#1d4ed8" />
            <Text style={styles.routeText}>{item.route || 'Standard'}</Text>
          </View>

          {item.note ? (
            <Text style={styles.noteText} numberOfLines={1}>
              Note: {item.note}
            </Text>
          ) : (
            <Text style={styles.noteTextEmpty}>No special notes</Text>
          )}
        </View>

        {/* Action Buttons */}
        <View style={styles.cardActions}>
          {item.phone || item.contact_number ? (
            <TouchableOpacity
              style={styles.btnCall}
              onPress={() => Linking.openURL(`tel:${item.phone || item.contact_number}`)}
            >
              <Ionicons name="call" size={13} color="#1d4ed8" />
              <Text style={styles.btnCallText}>Call</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={styles.btnSecondary}
            onPress={() => navigation.navigate('RouteMap', { highlightBarcode: item.barcode })}
          >
            <Ionicons name="map-outline" size={14} color="#334155" />
            <Text style={styles.btnSecondaryText}>View Map</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnPrimary, isCompleted && styles.btnPrimaryCompleted]}
            onPress={() => navigation.navigate('Receiving', { barcode: item.barcode })}
          >
            <Ionicons
              name={isCompleted ? 'eye-outline' : 'checkbox-outline'}
              size={15}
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
        <View style={styles.headerLeft}>
          <View style={styles.riderAvatar}>
            <Text style={styles.riderAvatarText}>
              {(user?.username || 'R').charAt(0).toUpperCase()}
            </Text>
            <View style={styles.onlineStatusDot} />
          </View>
          <View>
            <Text style={styles.headerGreeting}>Hi, {user?.username || 'Rider'}</Text>
            <View style={styles.businessTag}>
              <Text style={styles.businessTagText}>{user?.business_name || 'DM3 System'}</Text>
            </View>
          </View>
        </View>

        <View style={styles.liveGpsBadge}>
          <View style={styles.livePulseDot} />
          <Text style={styles.liveGpsText}>GPS Active</Text>
        </View>
      </View>

      {/* Metrics Row (3 cards) */}
      <View style={styles.metricsContainer}>
        <View style={styles.metricCard}>
          <View style={styles.metricIconWrapTotal}>
            <Ionicons name="cube-outline" size={16} color="#475569" />
          </View>
          <Text style={styles.metricNumber}>{totalCount}</Text>
          <Text style={styles.metricLabel}>Total Assigned</Text>
        </View>

        <View style={[styles.metricCard, styles.metricCardActive]}>
          <View style={styles.metricIconWrapRoute}>
            <Ionicons name="bicycle-outline" size={16} color="#1d4ed8" />
          </View>
          <Text style={[styles.metricNumber, { color: '#1d4ed8' }]}>{forDeliveryCount}</Text>
          <Text style={[styles.metricLabel, { color: '#1d4ed8' }]}>On Route</Text>
        </View>

        <View style={[styles.metricCard, styles.metricCardSuccess]}>
          <View style={styles.metricIconWrapDone}>
            <Ionicons name="checkmark-done-outline" size={16} color="#059669" />
          </View>
          <Text style={[styles.metricNumber, { color: '#059669' }]}>{deliveredCount}</Text>
          <Text style={[styles.metricLabel, { color: '#059669' }]}>Delivered</Text>
        </View>
      </View>

      {/* Search Input */}
      <View style={styles.searchWrapper}>
        <Ionicons name="search-outline" size={17} color="#94a3b8" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search barcode, patient, address..."
          placeholderTextColor="#94a3b8"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={17} color="#94a3b8" />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Filter Tabs */}
      <View style={styles.tabsRow}>
        {[
          { key: 'ALL', label: 'All Stops', count: totalCount },
          { key: 'FOR DELIVERY', label: 'On Route', count: forDeliveryCount },
          { key: 'DELIVERED', label: 'Delivered', count: deliveredCount },
        ].map(tab => {
          const isActive = activeFilter === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabBtn, isActive && styles.tabBtnActive]}
              onPress={() => setActiveFilter(tab.key)}
            >
              <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                {tab.label} ({tab.count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Deliveries List */}
      {loading ? (
        <View style={styles.loaderCenter}>
          <ActivityIndicator size="large" color="#1f4bd8" />
          <Text style={styles.loadingText}>Fetching delivery stops...</Text>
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
              <View style={styles.emptyIconCircle}>
                <Ionicons name="cube-outline" size={36} color="#94a3b8" />
              </View>
              <Text style={styles.emptyTitle}>No Deliveries Found</Text>
              <Text style={styles.emptySubtitle}>
                {searchQuery
                  ? 'No results match your search query.'
                  : 'Pull down to refresh or scan a delivery barcode to assign stops.'}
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
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  riderAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1f4bd8',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  riderAvatarText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  onlineStatusDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#10b981',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  headerGreeting: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  businessTag: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  businessTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  liveGpsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
  },
  liveGpsText: {
    fontSize: 11,
    fontWeight: '750',
    color: '#065f46',
  },
  metricsContainer: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  metricCardActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  metricCardSuccess: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  metricIconWrapTotal: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  metricIconWrapRoute: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  metricIconWrapDone: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#d1fae5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  metricNumber: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  metricLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748b',
    marginTop: 1,
  },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    height: 40,
  },
  searchIcon: {
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    fontWeight: '600',
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  tabBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  tabBtnActive: {
    backgroundColor: '#1f4bd8',
    borderColor: '#1f4bd8',
  },
  tabText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748b',
  },
  tabTextActive: {
    color: '#ffffff',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 10,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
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
    marginBottom: 8,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  seqBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  seqBadgeCompleted: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  seqText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1f4bd8',
  },
  seqTextCompleted: {
    color: '#059669',
  },
  barcodeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  barcodeText: {
    fontSize: 11.5,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontWeight: '750',
    color: '#0f172a',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  statusDotOnRoute: {
    backgroundColor: '#2563eb',
  },
  statusDotDelivered: {
    backgroundColor: '#10b981',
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
    fontSize: 10.5,
    fontWeight: '800',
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
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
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
    fontSize: 12.5,
    color: '#475569',
    lineHeight: 17,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f8fafc',
    marginBottom: 10,
  },
  routePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  routeText: {
    fontSize: 11,
    fontWeight: '750',
    color: '#1d4ed8',
  },
  noteText: {
    fontSize: 11.5,
    color: '#64748b',
    flex: 1,
    textAlign: 'right',
    marginLeft: 8,
  },
  noteTextEmpty: {
    fontSize: 11,
    color: '#94a3b8',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
  },
  btnCall: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 36,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  btnCallText: {
    fontSize: 12,
    fontWeight: '750',
    color: '#1d4ed8',
  },
  btnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  btnSecondaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  btnPrimary: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#1f4bd8',
  },
  btnPrimaryCompleted: {
    backgroundColor: '#059669',
  },
  btnPrimaryText: {
    fontSize: 12,
    fontWeight: '800',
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
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  emptySubtitle: {
    fontSize: 12.5,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 17,
  },
});
