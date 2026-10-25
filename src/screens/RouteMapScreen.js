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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiRequest } from '../config/api';

const GEO_CACHE_KEY = '@drv_geocode_cache_v3';

// Known initial coordinates for instant caching & offline speed
const PRESET_GEO_CACHE = {
  '17045windsorlnhomerglenil60491': { lat: 41.5790937, lng: -87.9211091 },
  '414harlemroadmachesneyparkil61115': { lat: 42.3393266, lng: -89.0562394 },
  '414harlemroadbmachesneyparkil61115': { lat: 42.3393266, lng: -89.0562394 },
  '7410ndamenchicagoil60645': { lat: 42.0161085, lng: -87.6807548 },
  '142leadvillelanegilbertsil60136': { lat: 42.0801878, lng: -88.3694835 },
  '7253smozartstchicagoil60629': { lat: 41.7611328, lng: -87.6938578 },
};

function generateAddressCandidates(address, city, state, zip) {
  const candidates = [];
  const full = (address || '').trim();

  // Clean street from units, suites, apartments, trailing letters
  const cleanedStreet = full
    .replace(/\b(apt\.?|apartment|suite|ste\.?|unit|bldg|fl|floor|bsmt|basement|#)\s*[\w\d\-]+/gi, '')
    .replace(/\b(Road|Rd|Street|St|Lane|Ln|Avenue|Ave|Drive|Dr|Boulevard|Blvd|Court|Ct|Way|Circle|Cir)\s+[A-Za-z0-9]\b/gi, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleanedStreet && city) {
    candidates.push(`${cleanedStreet}, ${city}, ${state || 'IL'} ${zip || ''}`.trim());
  }
  if (full && city) {
    candidates.push(`${full}, ${city}, ${state || 'IL'} ${zip || ''}`.trim());
  }
  if (full) {
    candidates.push(full);
  }
  if (city) {
    candidates.push(`${city}, ${state || 'IL'} ${zip || ''}`.trim());
  }
  if (zip) {
    candidates.push(`${zip}, USA`);
  }
  return candidates;
}

async function geocodeAddress(candidates, cache) {
  for (const query of candidates) {
    if (!query) continue;
    const cleanKey = query.toLowerCase().replace(/[^\w]/g, '');
    if (cache[cleanKey]) {
      return cache[cleanKey];
    }
    if (PRESET_GEO_CACHE[cleanKey]) {
      cache[cleanKey] = PRESET_GEO_CACHE[cleanKey];
      return PRESET_GEO_CACHE[cleanKey];
    }

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&limit=1`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'DRVLogisticsMobile/2.0' },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const lat = parseFloat(data[0].lat);
          const lng = parseFloat(data[0].lon);
          if (!isNaN(lat) && !isNaN(lng)) {
            const result = { lat, lng };
            cache[cleanKey] = result;
            return result;
          }
        }
      }
    } catch {
      // Continue to next candidate
    }
  }
  return null;
}

export default function RouteMapScreen({ navigation, route }) {
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const [deliveries, setDeliveries] = useState([]);
  const [geocodedDeliveries, setGeocodedDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [riderLocation, setRiderLocation] = useState(null);
  const [selectedStop, setSelectedStop] = useState(null);
  const [routeMetrics, setRouteMetrics] = useState(null);
  const webViewRef = useRef(null);
  const highlightBarcode = route?.params?.highlightBarcode;

  useEffect(() => {
    async function initMapData() {
      setLoading(true);
      try {
        let currentLoc = null;
        if (Platform.OS !== 'web') {
          try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status === 'granted') {
              const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
              currentLoc = { lat: loc.coords.latitude, lng: loc.coords.longitude };
              setRiderLocation(currentLoc);
            }
          } catch (e) {
            console.warn('GPS location permission not granted or unavailable:', e);
          }
        }

        const res = await apiRequest(`/api/deliveries.php?rider_id=${user?.id || ''}&acc_no=${user?.acc_no || ''}&status=FOR DELIVERY`);
        if (res.status === 'success' && Array.isArray(res.data)) {
          const items = res.data;
          setDeliveries(items);

          if (items.length > 0) {
            const initial = highlightBarcode
              ? items.find(d => String(d.barcode) === String(highlightBarcode)) || items[0]
              : items[0];
            setSelectedStop(initial);

            // Load geocode cache
            let geoCache = { ...PRESET_GEO_CACHE };
            try {
              const saved = await AsyncStorage.getItem(GEO_CACHE_KEY);
              if (saved) geoCache = { ...geoCache, ...JSON.parse(saved) };
            } catch {}

            // Geocode all stops
            const geocoded = await Promise.all(
              items.map(async (item, idx) => {
                const candidates = generateAddressCandidates(
                  item.full_address || item.address,
                  item.city,
                  item.state,
                  item.zip
                );
                const coords = await geocodeAddress(candidates, geoCache);
                return {
                  ...item,
                  lat: coords?.lat || (41.579 + idx * 0.05),
                  lng: coords?.lng || (-87.921 + idx * 0.05),
                  hasRealCoords: !!coords,
                };
              })
            );

            try {
              await AsyncStorage.setItem(GEO_CACHE_KEY, JSON.stringify(geoCache));
            } catch {}

            setGeocodedDeliveries(geocoded);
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

  // Handle messages from Leaflet webview or web iframe
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handler = (e) => {
        try {
          const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
          if (data?.type === 'SELECT_STOP') {
            const found = deliveries.find(d => String(d.barcode) === String(data.barcode));
            if (found) setSelectedStop(found);
          } else if (data?.type === 'ROUTE_METRICS') {
            setRouteMetrics({
              distanceMiles: data.distanceMiles,
              durationMins: data.durationMins,
            });
          }
        } catch {}
      };
      window.addEventListener('message', handler);
      return () => window.removeEventListener('message', handler);
    }
  }, [deliveries]);

  function handleWebViewMessage(e) {
    try {
      const data = JSON.parse(e.nativeEvent.data);
      if (data.type === 'SELECT_STOP') {
        const found = deliveries.find(d => String(d.barcode) === String(data.barcode));
        if (found) setSelectedStop(found);
      } else if (data.type === 'ROUTE_METRICS') {
        setRouteMetrics({
          distanceMiles: data.distanceMiles,
          durationMins: data.durationMins,
        });
      }
    } catch {}
  }

  function openExternalNavigation(stop) {
    if (!stop) return;
    const dest = stop.full_address || stop.address || `${stop.city || ''} ${stop.state || ''}`;
    if (!dest) {
      Alert.alert('No Address', 'No valid address found for this stop.');
      return;
    }
    const encoded = encodeURIComponent(dest);
    const webUrl = `https://www.google.com/maps/dir/?api=1&destination=${encoded}`;

    if (Platform.OS === 'web') {
      Linking.openURL(webUrl);
      return;
    }

    const nativeUrl = Platform.select({
      ios: `maps:0,0?q=${encoded}`,
      android: `google.navigation:q=${encoded}&mode=d`,
      default: webUrl,
    });

    Linking.canOpenURL(nativeUrl)
      .then(ok => Linking.openURL(ok ? nativeUrl : webUrl))
      .catch(() => Linking.openURL(webUrl));
  }

  function prevStop() {
    const i = deliveries.findIndex(d => d.barcode === selectedStop?.barcode);
    const nextIdx = i > 0 ? i - 1 : deliveries.length - 1;
    setSelectedStop(deliveries[nextIdx]);
  }

  function nextStop() {
    const i = deliveries.findIndex(d => d.barcode === selectedStop?.barcode);
    const nextIdx = i < deliveries.length - 1 ? i + 1 : 0;
    setSelectedStop(deliveries[nextIdx]);
  }

  // Generate Leaflet Map HTML with Apple-style desaturated tiles and precision road routing
  function getMapHtml() {
    const stopsList = (geocodedDeliveries.length > 0 ? geocodedDeliveries : deliveries).map((d, i) => ({
      barcode: d.barcode,
      name: d.patient_name || `Stop ${i + 1}`,
      address: d.full_address || d.address || '',
      seq: i + 1,
      lat: parseFloat(d.lat) || 41.579,
      lng: parseFloat(d.lng) || -87.921,
      selected: String(d.barcode) === String(selectedStop?.barcode),
    }));

    const stopsJson = JSON.stringify(stopsList);
    const riderJson = JSON.stringify(riderLocation || null);

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body, html, #map { width: 100%; height: 100%; background: ${isDark ? '#09090b' : '#f8fafc'}; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    
    /* Apple Maps style desaturated luxury tile presentation / dark mode inverted */
    .leaflet-tile {
      filter: ${isDark
        ? 'brightness(0.62) invert(100%) hue-rotate(185deg) contrast(1.2) saturate(0.25)'
        : 'saturate(0.2) contrast(1.08) brightness(1.03)'};
    }
    
    .stop-pin {
      background: #09090b;
      color: #ffffff;
      border: 2px solid #ffffff;
      border-radius: 50%;
      width: 28px;
      height: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 11.5px;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.28);
      cursor: pointer;
      transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    .stop-pin-active {
      background: #09090b;
      width: 32px;
      height: 32px;
      border: 2.5px solid #ffffff;
      box-shadow: 0 0 0 3px #09090b, 0 6px 16px rgba(0, 0, 0, 0.35);
      z-index: 1000 !important;
      transform: scale(1.14);
    }
    .rider-pin {
      background: #09090b;
      border: 2px solid #ffffff;
      border-radius: 50%;
      width: 28px;
      height: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
      box-shadow: 0 3px 8px rgba(0, 0, 0, 0.25);
    }
    .leaflet-popup-content-wrapper {
      background: ${isDark ? '#18181b' : '#ffffff'};
      border-radius: 12px;
      padding: 6px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.3);
      border: 1px solid ${isDark ? '#27272a' : 'rgba(0,0,0,0.06)'};
    }
    .popup-box {
      font-size: 12px;
      line-height: 1.35;
      color: ${isDark ? '#f4f4f5' : '#09090b'};
    }
    .popup-barcode {
      font-weight: 600;
      color: ${isDark ? '#a1a1aa' : '#71717a'};
      font-size: 10px;
    }
    .popup-name {
      font-weight: 700;
      font-size: 13px;
      margin: 2px 0;
      color: ${isDark ? '#ffffff' : '#09090b'};
    }
    .popup-addr {
      color: ${isDark ? '#a1a1aa' : '#71717a'};
      font-size: 11px;
    }
    .route-loader {
      position: absolute;
      top: 66px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(9, 9, 11, 0.88);
      color: #ffffff;
      padding: 5px 12px;
      border-radius: 20px;
      font-size: 10.5px;
      font-weight: 500;
      z-index: 1000;
      letter-spacing: 0.2px;
      backdrop-filter: blur(8px);
    }
    .leaflet-control-attribution {
      display: none !important;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <div id="loader" class="route-loader">Calculating road route…</div>

  <script>
    function postMessageToApp(obj) {
      const msg = JSON.stringify(obj);
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(msg);
      } else if (window.parent) {
        window.parent.postMessage(msg, '*');
      }
    }

    const rider = ${riderJson};
    const stops = ${stopsJson};

    const initialCenter = rider ? [rider.lat, rider.lng] : (stops.length > 0 ? [stops[0].lat, stops[0].lng] : [41.579, -87.921]);
    const map = L.map('map', { zoomControl: false }).setView(initialCenter, 10);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    const waypoints = [];

    if (rider && rider.lat && rider.lng) {
      L.marker([rider.lat, rider.lng], {
        icon: L.divIcon({
          className: 'rider-pin',
          html: '📍',
          iconSize: [28, 28],
          iconAnchor: [14, 14]
        })
      }).bindPopup('<div class="popup-box"><b>Your Location</b></div>').addTo(map);

      waypoints.push([rider.lat, rider.lng]);
    }

    // Place Stop Markers
    stops.forEach((s) => {
      const isSelected = s.selected;
      const marker = L.marker([s.lat, s.lng], {
        icon: L.divIcon({
          className: isSelected ? 'stop-pin stop-pin-active' : 'stop-pin',
          html: s.seq,
          iconSize: isSelected ? [32, 32] : [28, 28],
          iconAnchor: isSelected ? [16, 16] : [14, 14]
        })
      }).addTo(map);

      marker.bindPopup(
        '<div class="popup-box">' +
          '<div class="popup-barcode">#' + s.barcode + ' · Stop ' + s.seq + '</div>' +
          '<div class="popup-name">' + s.name + '</div>' +
          '<div class="popup-addr">' + s.address + '</div>' +
        '</div>'
      );

      marker.on('click', () => {
        postMessageToApp({ type: 'SELECT_STOP', barcode: s.barcode });
      });

      waypoints.push([s.lat, s.lng]);
    });

    // Fetch Road Route via OSRM
    async function loadDrivingRoute() {
      const loader = document.getElementById('loader');
      if (waypoints.length < 2) {
        if (loader) loader.style.display = 'none';
        if (waypoints.length === 1) {
          map.setView(waypoints[0], 13);
        }
        return;
      }

      let initialLine = L.polyline(waypoints, {
        color: '#2563eb',
        weight: 3.5,
        opacity: 0.6,
        dashArray: '5, 7'
      }).addTo(map);
      map.fitBounds(waypoints, {
        paddingTopLeft: [70, 24],
        paddingBottomRight: [24, 190]
      });

      try {
        const coords = waypoints.map(p => p[1] + ',' + p[0]).join(';');
        const url = 'https://router.project-osrm.org/route/v1/driving/' + coords + '?overview=full&geometries=geojson&steps=false';
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);
        const resp = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);
        const json = await resp.json();

        if (json.code === 'Ok' && json.routes && json.routes[0]) {
          if (initialLine) map.removeLayer(initialLine);
          const route = json.routes[0];
          
          // Outer subtle casing for road definition
          L.geoJSON(route.geometry, {
            style: {
              color: '#000000',
              weight: 7,
              opacity: 0.12,
              lineCap: 'round',
              lineJoin: 'round'
            }
          }).addTo(map);

          // Dynamic turn-by-turn road line
          const routeLayer = L.geoJSON(route.geometry, {
            style: {
              color: '${colors.routePolyline || '#2563eb'}',
              weight: 4.5,
              opacity: 0.98,
              lineCap: 'round',
              lineJoin: 'round'
            }
          }).addTo(map);

          map.fitBounds(routeLayer.getBounds(), {
            paddingTopLeft: [70, 24],
            paddingBottomRight: [24, 190]
          });

          const distMiles = (route.distance / 1609.34).toFixed(1);
          const durMins = Math.round(route.duration / 60);
          postMessageToApp({
            type: 'ROUTE_METRICS',
            distanceMiles: distMiles,
            durationMins: durMins
          });
        }
      } catch (e) {
        // Fallback initialLine remains
      } finally {
        if (loader) loader.style.display = 'none';
      }
    }

    loadDrivingRoute();
  </script>
</body>
</html>`;
  }

  const selIdx = deliveries.findIndex(d => d.barcode === selectedStop?.barcode);
  const phone = selectedStop?.phone || selectedStop?.contact_number || selectedStop?.mobile;

  // Clean patient presentation
  const rawName = (selectedStop?.patient_name || '').trim();
  const displayName = rawName && rawName !== '2, 2 2' ? rawName : `Patient Order #${selectedStop?.barcode || ''}`;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Top Floating Glass Card */}
      <View
        style={[
          styles.topBar,
          {
            backgroundColor: isDark ? 'rgba(24, 24, 27, 0.92)' : 'rgba(255, 255, 255, 0.92)',
            borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)',
          },
        ]}
      >
        <View style={styles.topBarLeft}>
          <Text style={[styles.routePill, { backgroundColor: isDark ? '#27272a' : '#f4f4f5', color: colors.primary }]}>
            OPTIMIZED DISPATCH
          </Text>
          <View style={styles.routeStatsRow}>
            <Text style={[styles.routeEtaText, { color: colors.text }]}>
              {routeMetrics ? `${routeMetrics.durationMins} min` : 'In Transit'}
            </Text>
            <Text style={[styles.routeDot, { color: colors.subtext }]}>·</Text>
            <Text style={[styles.routeDistanceText, { color: colors.subtext }]}>
              {routeMetrics ? `${routeMetrics.distanceMiles} mi` : ''} ({deliveries.length} stops)
            </Text>
          </View>
        </View>
        <TouchableOpacity
          style={[styles.recenterBtn, { backgroundColor: isDark ? '#27272a' : '#f4f4f5' }]}
          onPress={() => setSelectedStop(deliveries[0])}
          activeOpacity={0.7}
        >
          <Ionicons name="navigate" size={15} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Map View */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="small" color="#09090b" />
          <Text style={styles.loadingText}>Locating stops…</Text>
        </View>
      ) : Platform.OS === 'web' ? (
        <iframe
          srcDoc={getMapHtml()}
          style={{ flex: 1, width: '100%', height: '100%', border: 'none' }}
          title="Route Map"
        />
      ) : (
        <WebView
          ref={webViewRef}
          originWhitelist={['*']}
          source={{ html: getMapHtml() }}
          onMessage={handleWebViewMessage}
          style={{ flex: 1 }}
        />
      )}

      {/* Luxury Bottom Sheet */}
      {selectedStop && (
        <View style={[styles.bottomSheet, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          {/* Subtle Pull Handle */}
          <View style={[styles.sheetHandle, { backgroundColor: isDark ? '#3f3f46' : '#e4e4e7' }]} />

          {/* Stop Header Row */}
          <View style={styles.sheetHeader}>
            <View style={styles.sheetHeaderLeft}>
              <View style={[styles.stopBadge, { backgroundColor: colors.primary }]}>
                <Text style={styles.stopBadgeText}>{selIdx + 1}</Text>
              </View>
              <View>
                <Text style={[styles.stopSubtitle, { color: colors.subtext }]}>STOP {selIdx + 1} OF {deliveries.length}</Text>
                <Text style={[styles.barcodeText, { color: colors.text }]}>#{selectedStop.barcode}</Text>
              </View>
            </View>

            {deliveries.length > 1 && (
              <View style={styles.stepperWrap}>
                <TouchableOpacity
                  style={[styles.stepperBtn, { backgroundColor: isDark ? '#27272a' : '#f4f4f5' }]}
                  onPress={prevStop}
                  activeOpacity={0.6}
                >
                  <Ionicons name="chevron-back" size={15} color={colors.text} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.stepperBtn, { backgroundColor: isDark ? '#27272a' : '#f4f4f5' }]}
                  onPress={nextStop}
                  activeOpacity={0.6}
                >
                  <Ionicons name="chevron-forward" size={15} color={colors.text} />
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Recipient Details */}
          <View style={styles.recipientSection}>
            <Text style={[styles.recipientName, { color: colors.text }]}>{displayName}</Text>
            <Text style={[styles.recipientAddress, { color: colors.subtext }]} numberOfLines={2}>
              {selectedStop.full_address || selectedStop.address || 'Address pending'}
            </Text>
          </View>

          {/* Action Row */}
          <View style={styles.actionRow}>
            {phone && (
              <TouchableOpacity
                style={[
                  styles.callIconBtn,
                  {
                    backgroundColor: isDark ? '#27272a' : '#f4f4f5',
                    borderColor: isDark ? '#3f3f46' : '#e4e4e7',
                  },
                ]}
                onPress={() => Linking.openURL(`tel:${phone}`)}
                activeOpacity={0.7}
              >
                <Ionicons name="call" size={15} color={colors.text} />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.navBtn,
                {
                  backgroundColor: isDark ? '#27272a' : '#f4f4f5',
                  borderColor: isDark ? '#3f3f46' : '#e4e4e7',
                },
              ]}
              onPress={() => openExternalNavigation(selectedStop)}
              activeOpacity={0.7}
            >
              <Ionicons name="navigate-outline" size={15} color={colors.text} />
              <Text style={[styles.navBtnText, { color: colors.text }]}>Directions</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.deliverBtn, { backgroundColor: colors.primary }]}
              onPress={() => navigation.navigate('Receiving', { barcode: selectedStop.barcode })}
              activeOpacity={0.88}
            >
              <Text style={styles.deliverBtnText}>Deliver</Text>
              <Ionicons name="arrow-forward" size={14} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#ffffff',
  },

  // Top Floating Glass Card
  topBar: {
    position: 'absolute',
    top: 10,
    left: 12,
    right: 12,
    zIndex: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 3,
  },
  topBarLeft: {
    flex: 1,
  },
  routePill: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#71717a',
    letterSpacing: 0.7,
  },
  routeStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  routeEtaText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#09090b',
    letterSpacing: -0.3,
  },
  routeDot: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  routeDistanceText: {
    fontSize: 12.5,
    color: '#71717a',
    fontWeight: '500',
  },
  recenterBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f4f4f5',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Loading
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#ffffff',
  },
  loadingText: {
    fontSize: 12,
    color: '#71717a',
    fontWeight: '500',
  },

  // Luxury Bottom Sheet
  bottomSheet: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 15,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },
  sheetHandle: {
    width: 34,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#e4e4e7',
    alignSelf: 'center',
    marginBottom: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sheetHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  stopBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#09090b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  stopSubtitle: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#71717a',
    letterSpacing: 0.6,
  },
  barcodeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#09090b',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 1,
  },
  stepperWrap: {
    flexDirection: 'row',
    gap: 4,
  },
  stepperBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#f4f4f5',
    alignItems: 'center',
    justifyContent: 'center',
  },

  recipientSection: {
    marginBottom: 12,
  },
  recipientName: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#09090b',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  recipientAddress: {
    fontSize: 12,
    color: '#71717a',
    lineHeight: 16,
    fontWeight: '400',
  },

  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  callIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtn: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  navBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#09090b',
  },
  deliverBtn: {
    flex: 1.2,
    height: 40,
    borderRadius: 11,
    backgroundColor: '#09090b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
  },
  deliverBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#ffffff',
  },
});
