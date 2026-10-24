import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Platform,
  Alert,
} from 'react-native';
import { WebView } from 'react-native-webview';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../config/api';

export default function RouteMapScreen({ navigation, route }) {
  const { user } = useAuth();
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [riderLocation, setRiderLocation] = useState(null);
  const [selectedStop, setSelectedStop] = useState(null);
  const webViewRef = useRef(null);

  const highlightBarcode = route?.params?.highlightBarcode;

  // Load live location & deliveries
  useEffect(() => {
    async function initMapData() {
      setLoading(true);
      try {
        // 1. Request location permission
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          setRiderLocation({
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
          });
        }

        // 2. Fetch deliveries
        const res = await apiRequest(`/drv/api/deliveries.php?rider_id=${user.id}&acc_no=${user.acc_no}&status=FOR DELIVERY`);
        if (res.status === 'success' && Array.isArray(res.data)) {
          setDeliveries(res.data);
          if (res.data.length > 0) {
            const initial = highlightBarcode
              ? res.data.find(d => String(d.barcode) === String(highlightBarcode)) || res.data[0]
              : res.data[0];
            setSelectedStop(initial);
          }
        }
      } catch (err) {
        console.warn('RouteMap init error:', err);
      } finally {
        setLoading(false);
      }
    }
    initMapData();
  }, [user, highlightBarcode]);

  // Open Google Maps / Apple Maps
  function openExternalNavigation(stop) {
    if (!stop) return;
    const dest = stop.full_address || stop.address || `${stop.city || ''} ${stop.state || ''}`;
    if (!dest) {
      Alert.alert('No Address', 'This delivery has no address specified.');
      return;
    }

    const encoded = encodeURIComponent(dest);
    const url = Platform.select({
      ios: `maps:0,0?q=${encoded}`,
      android: `google.navigation:q=${encoded}&mode=d`,
    });

    Linking.canOpenURL(url).then(supported => {
      if (supported) {
        Linking.openURL(url);
      } else {
        Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encoded}`);
      }
    });
  }

  // Generate Leaflet HTML
  function getMapHtml() {
    const stopsJson = JSON.stringify(
      deliveries.map((d, idx) => ({
        barcode: d.barcode,
        name: d.patient_name || `Stop ${idx + 1}`,
        address: d.full_address || d.address || '',
        seq: idx + 1,
        lat: parseFloat(d.lat) || (41.8781 + (idx * 0.015)),
        lng: parseFloat(d.lng) || (-87.6298 + (idx * 0.012)),
      }))
    );

    const riderJson = JSON.stringify(riderLocation || { lat: 41.8781, lng: -87.6298 });

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
        <style>
          body, html, #map { margin: 0; padding: 0; width: 100%; height: 100%; }
          .custom-pin {
            background: #1f4bd8;
            color: #ffffff;
            border: 2px solid #ffffff;
            border-radius: 50%;
            width: 30px;
            height: 30px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: bold;
            font-size: 13px;
            box-shadow: 0 3px 8px rgba(0,0,0,0.3);
          }
          .truck-pin {
            background: #059669;
            color: #ffffff;
            border: 2px solid #ffffff;
            border-radius: 50%;
            width: 32px;
            height: 32px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 16px;
            box-shadow: 0 4px 10px rgba(0,0,0,0.4);
          }
        </style>
      </head>
      <body>
        <div id="map"></div>
        <script>
          const rider = ${riderJson};
          const stops = ${stopsJson};

          const map = L.map('map', { zoomControl: false }).setView([rider.lat, rider.lng], 12);
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '© OpenStreetMap'
          }).addTo(map);

          // Rider Marker
          const truckIcon = L.divIcon({
            className: 'truck-pin',
            html: '🚚',
            iconSize: [32, 32],
            iconAnchor: [16, 16]
          });
          L.marker([rider.lat, rider.lng], { icon: truckIcon }).bindPopup('<b>Your Live Location</b>').addTo(map);

          const latlngs = [[rider.lat, rider.lng]];

          // Delivery Markers
          stops.forEach(st => {
            const pinIcon = L.divIcon({
              className: 'custom-pin',
              html: st.seq,
              iconSize: [30, 30],
              iconAnchor: [15, 15]
            });

            const marker = L.marker([st.lat, st.lng], { icon: pinIcon }).addTo(map);
            marker.bindPopup('<b>#' + st.barcode + '</b><br>' + st.name + '<br><small>' + st.address + '</small>');
            marker.on('click', () => {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'SELECT_STOP', barcode: st.barcode }));
            });

            latlngs.push([st.lat, st.lng]);
          });

          // Polyline connecting stops
          if (latlngs.length > 1) {
            L.polyline(latlngs, { color: '#1f4bd8', weight: 4, opacity: 0.8, dashArray: '6, 8' }).addTo(map);
            map.fitBounds(latlngs, { padding: [50, 50] });
          }
        </script>
      </body>
      </html>
    `;
  }

  function handleWebViewMessage(event) {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'SELECT_STOP') {
        const found = deliveries.find(d => String(d.barcode) === String(data.barcode));
        if (found) setSelectedStop(found);
      }
    } catch {}
  }

  return (
    <View style={styles.container}>
      {/* Top Header Floating Card */}
      <View style={styles.floatingHeader}>
        <View style={styles.headerTitleRow}>
          <View>
            <Text style={styles.mapTitle}>Route Navigation</Text>
            <Text style={styles.mapSubtitle}>
              {deliveries.length} {deliveries.length === 1 ? 'stop' : 'stops'} on route
            </Text>
          </View>
          <View style={styles.gpsPill}>
            <View style={styles.gpsDot} />
            <Text style={styles.gpsText}>GPS Active</Text>
          </View>
        </View>
      </View>

      {/* Map WebView */}
      {loading ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color="#1f4bd8" />
          <Text style={styles.loaderText}>Loading interactive map...</Text>
        </View>
      ) : (
        <WebView
          ref={webViewRef}
          originWhitelist={['*']}
          source={{ html: getMapHtml() }}
          onMessage={handleWebViewMessage}
          style={styles.webView}
        />
      )}

      {/* Bottom Stop Summary Sheet */}
      {selectedStop ? (
        <View style={styles.bottomCard}>
          <View style={styles.stopHeaderRow}>
            <View style={styles.stopBarcodeRow}>
              <View style={styles.stopPinBadge}>
                <Text style={styles.stopPinText}>
                  {deliveries.findIndex(d => d.barcode === selectedStop.barcode) + 1}
                </Text>
              </View>
              <Text style={styles.stopBarcode}>#{selectedStop.barcode}</Text>
            </View>
            <View style={styles.stopRouteBadge}>
              <Text style={styles.stopRouteText}>{selectedStop.route || 'Route 1'}</Text>
            </View>
          </View>

          <Text style={styles.stopPatientName}>{selectedStop.patient_name || 'Patient'}</Text>
          <View style={styles.stopAddressRow}>
            <Ionicons name="location" size={15} color="#ef4444" />
            <Text style={styles.stopAddressText} numberOfLines={2}>
              {selectedStop.full_address || selectedStop.address || 'Address unassigned'}
            </Text>
          </View>

          {/* Action Buttons */}
          <View style={styles.stopActionsRow}>
            <TouchableOpacity
              style={styles.btnNavigate}
              onPress={() => openExternalNavigation(selectedStop)}
            >
              <Ionicons name="navigate" size={16} color="#ffffff" />
              <Text style={styles.btnNavigateText}>Google Maps</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.btnPod}
              onPress={() => navigation.navigate('Receiving', { barcode: selectedStop.barcode })}
            >
              <Ionicons name="shield-checkmark" size={16} color="#ffffff" />
              <Text style={styles.btnPodText}>Deliver (POD)</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  floatingHeader: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 20,
    left: 16,
    right: 16,
    zIndex: 10,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mapTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  mapSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '600',
  },
  gpsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  gpsDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
  },
  gpsText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065f46',
  },
  loaderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loaderText: {
    marginTop: 10,
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  webView: {
    flex: 1,
  },
  bottomCard: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  stopHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  stopBarcodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stopPinBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#1f4bd8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopPinText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  stopBarcode: {
    fontSize: 14,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontWeight: '750',
    color: '#0f172a',
  },
  stopRouteBadge: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  stopRouteText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  stopPatientName: {
    fontSize: 16,
    fontWeight: '750',
    color: '#0f172a',
    marginBottom: 4,
  },
  stopAddressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    marginBottom: 14,
  },
  stopAddressText: {
    fontSize: 12.5,
    color: '#475569',
    flex: 1,
    lineHeight: 17,
  },
  stopActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  btnNavigate: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#0f172a',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnNavigateText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  btnPod: {
    flex: 1.2,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#1f4bd8',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnPodText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '750',
  },
});
