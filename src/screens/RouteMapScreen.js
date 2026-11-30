import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Linking,
  Platform,
  Alert,
} from 'react-native';
import { WebView } from 'react-native-webview';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useGroupRoute, computeNearestNeighborOrder } from '../context/GroupRouteContext';
import { apiRequest, DEFAULT_SERVER_URL, getServerUrl } from '../config/api';
import GroupArrangementModal from '../components/GroupArrangementModal';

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
  const base = (getServerUrl() || DEFAULT_SERVER_URL).replace(/\/+$/, '');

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

    // 1. Primary: DRV Live Server Geocoder Proxy (US Census + Nominatim cached)
    try {
      const proxyPath =
        base.includes('localhost') && !base.includes('/drv/drv')
          ? `${base}/drv/modules/maps/geocode.php`
          : `${base}/modules/maps/geocode.php`;
      const proxyRes = await fetch(`${proxyPath}?q=${encodeURIComponent(query)}&cc=us&limit=1`, {
        headers: { Accept: 'application/json' },
      });
      if (proxyRes.ok) {
        const proxyData = await proxyRes.json();
        if (Array.isArray(proxyData) && proxyData.length > 0) {
          const lat = parseFloat(proxyData[0].lat);
          const lng = parseFloat(proxyData[0].lon);
          if (!isNaN(lat) && !isNaN(lng)) {
            const result = { lat, lng };
            cache[cleanKey] = result;
            return result;
          }
        }
      }
    } catch {
      // Fallback to direct US Census / Nominatim below
    }

    // 2. Fallback: Direct US Census Geocoder
    try {
      const censusUrl = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?format=json&benchmark=Public_AR_Current&address=${encodeURIComponent(query)}`;
      const cRes = await fetch(censusUrl, { headers: { Accept: 'application/json' } });
      if (cRes.ok) {
        const cJson = await cRes.json();
        const match = cJson?.result?.addressMatches?.[0];
        if (match?.coordinates?.y != null && match?.coordinates?.x != null) {
          const lat = parseFloat(match.coordinates.y);
          const lng = parseFloat(match.coordinates.x);
          if (!isNaN(lat) && !isNaN(lng)) {
            const result = { lat, lng };
            cache[cleanKey] = result;
            return result;
          }
        }
      }
    } catch {}

    // 3. Fallback: Direct OpenStreetMap Nominatim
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

/**
 * RouteMapScreen styled after Philippine Delivery Rider Super-Apps and synchronized with the
 * DRV Website's Group Delivery & Route Arrangement engine (`drv/delivery/route_map.php`):
 * - Renders active group batch stops in their exact arranged sequence (#1 -> #2 -> #3...)
 * - Supports 1-tap "Auto Nearest" GPS optimization + "Arrange" modal editor
 * - Launches either single-stop directions OR full multi-stop Google Maps route (`&waypoints=...`)
 */
export default function RouteMapScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const {
    groupName,
    hasActiveGroup,
    routeMode,
    getArrangedDeliveries,
    saveGroupArrangement,
  } = useGroupRoute();

  const [rawDeliveries, setRawDeliveries] = useState([]);
  const [geocodedMap, setGeocodedMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [riderLocation, setRiderLocation] = useState(null);
  const [selectedBarcode, setSelectedBarcode] = useState(null);
  const [routeMetrics, setRouteMetrics] = useState(null);
  const [groupModalVisible, setGroupModalVisible] = useState(false);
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
          setRawDeliveries(items);

          if (items.length > 0) {
            let geoCache = { ...PRESET_GEO_CACHE };
            try {
              const saved = await AsyncStorage.getItem(GEO_CACHE_KEY);
              if (saved) geoCache = { ...geoCache, ...JSON.parse(saved) };
            } catch {}

            const nextGeoMap = {};
            await Promise.all(
              items.map(async (item, idx) => {
                const candidates = generateAddressCandidates(
                  item.full_address || item.address,
                  item.city,
                  item.state,
                  item.zip
                );
                const coords = await geocodeAddress(candidates, geoCache);
                nextGeoMap[String(item.barcode)] = {
                  lat: coords?.lat || (41.579 + idx * 0.05),
                  lng: coords?.lng || (-87.921 + idx * 0.05),
                  hasRealCoords: !!coords,
                };
              })
            );

            try {
              await AsyncStorage.setItem(GEO_CACHE_KEY, JSON.stringify(geoCache));
            } catch {}

            setGeocodedMap(nextGeoMap);
          }
        }
      } catch (err) {
        console.warn('RouteMap init error:', err);
      } finally {
        setLoading(false);
      }
    }
    initMapData();
  }, [user]);

  // Compute ordered stops strictly following Group Delivery & Arrangement
  const orderedStops = useMemo(() => {
    const arranged = getArrangedDeliveries(rawDeliveries, { onlyGroupIfActive: true });
    return arranged.map((item, idx) => {
      const geo = geocodedMap[String(item.barcode)];
      return {
        ...item,
        lat: geo?.lat ?? (41.579 + idx * 0.05),
        lng: geo?.lng ?? (-87.921 + idx * 0.05),
        hasRealCoords: !!geo?.hasRealCoords,
      };
    });
  }, [rawDeliveries, geocodedMap, getArrangedDeliveries]);

  // Keep selectedBarcode synchronized with highlightBarcode or first stop in arranged order
  useEffect(() => {
    if (orderedStops.length === 0) {
      setSelectedBarcode(null);
      return;
    }
    if (highlightBarcode && orderedStops.some(d => String(d.barcode) === String(highlightBarcode))) {
      setSelectedBarcode(String(highlightBarcode));
      return;
    }
    setSelectedBarcode(prev => {
      if (prev && orderedStops.some(d => String(d.barcode) === String(prev))) {
        return prev;
      }
      return String(orderedStops[0].barcode);
    });
  }, [orderedStops, highlightBarcode]);

  const selectedStop = useMemo(() => {
    if (!orderedStops.length) return null;
    return orderedStops.find(d => String(d.barcode) === String(selectedBarcode)) || orderedStops[0];
  }, [orderedStops, selectedBarcode]);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handler = (e) => {
        try {
          const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
          if (data?.type === 'SELECT_STOP') {
            setSelectedBarcode(String(data.barcode));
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
  }, []);

  function handleWebViewMessage(e) {
    try {
      const data = JSON.parse(e.nativeEvent.data);
      if (data.type === 'SELECT_STOP') {
        setSelectedBarcode(String(data.barcode));
      } else if (data.type === 'ROUTE_METRICS') {
        setRouteMetrics({
          distanceMiles: data.distanceMiles,
          durationMins: data.durationMins,
        });
      }
    } catch {}
  }

  /**
   * Auto-optimizes stop arrangement by nearest GPS distance (same algorithm as website's Auto Nearest)
   */
  function handleQuickAutoOptimize() {
    if (orderedStops.length <= 1) return;
    const origin = riderLocation || { lat: 41.8781, lng: -87.6298 };
    const optimized = computeNearestNeighborOrder(origin, orderedStops);
    const orderedBarcodes = optimized.map(s => String(s.barcode));
    saveGroupArrangement({
      orderedBarcodes,
      selectedGroupBarcodes: hasActiveGroup ? orderedBarcodes : undefined,
      mode: 'auto',
    });
    if (optimized[0]) {
      setSelectedBarcode(String(optimized[0].barcode));
    }
  }

  /**
   * Opens all arranged stops in Google Maps with multi-stop `&waypoints=...`
   * Mirrors `openAllInGoogleMaps(startPos, orderedStops)` in `drv/delivery/route_map.php`!
   */
  function openFullGroupRouteInGoogleMaps() {
    if (!orderedStops.length) return;
    if (orderedStops.length === 1) {
      openExternalNavigation(orderedStops[0]);
      return;
    }

    const targets = [];
    for (const p of orderedStops) {
      const addr = p.full_address || [p.address, p.city, p.state, p.zip].filter(Boolean).join(', ');
      const val = p.hasRealCoords ? `${p.lat},${p.lng}` : (addr || `${p.lat},${p.lng}`);
      if (!val) continue;
      if (targets.length === 0 || targets[targets.length - 1] !== val) {
        targets.push(val);
      }
    }

    if (!targets.length) return;

    let origin = '';
    let destination = '';
    let waypoints = [];

    if (riderLocation) {
      origin = `${riderLocation.lat},${riderLocation.lng}`;
      destination = targets[targets.length - 1];
      waypoints = targets.slice(0, -1);
    } else if (targets.length === 1) {
      destination = targets[0];
    } else {
      origin = targets[0];
      destination = targets[targets.length - 1];
      waypoints = targets.slice(1, -1);
    }

    const MAX_WAYPOINTS = 23;
    if (waypoints.length > MAX_WAYPOINTS) {
      waypoints = waypoints.slice(0, MAX_WAYPOINTS);
    }

    const url =
      `https://www.google.com/maps/dir/?api=1` +
      (origin ? `&origin=${encodeURIComponent(origin)}` : '') +
      `&destination=${encodeURIComponent(destination)}` +
      `&travelmode=driving` +
      (waypoints.length ? `&waypoints=${encodeURIComponent(waypoints.join('|'))}` : '');

    Linking.openURL(url).catch(err => console.warn('Could not open multi-stop Google Maps:', err));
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
    if (!orderedStops.length) return;
    const i = orderedStops.findIndex(d => String(d.barcode) === String(selectedStop?.barcode));
    const nextIdx = i > 0 ? i - 1 : orderedStops.length - 1;
    setSelectedBarcode(String(orderedStops[nextIdx].barcode));
  }

  function nextStop() {
    if (!orderedStops.length) return;
    const i = orderedStops.findIndex(d => String(d.barcode) === String(selectedStop?.barcode));
    const nextIdx = i < orderedStops.length - 1 ? i + 1 : 0;
    setSelectedBarcode(String(orderedStops[nextIdx].barcode));
  }

  function getMapHtml() {
    const stopsList = orderedStops.map((d, i) => ({
      barcode: d.barcode,
      name: d.patient_name || `Stop ${i + 1}`,
      address: d.full_address || d.address || '',
      seq: i + 1,
      lat: parseFloat(d.lat) || 41.579,
      lng: parseFloat(d.lng) || -87.921,
      selected: String(d.barcode) === String(selectedStop?.barcode),
    }));

    const safeJsonForScript = (val) =>
      JSON.stringify(val).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

    const stopsJson = safeJsonForScript(stopsList);
    const riderJson = safeJsonForScript(riderLocation || null);
    const pinColor = colors.primary || '#1e40af';

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body, html, #map { width: 100%; height: 100%; background: ${isDark ? '#070d19' : '#f1f5f9'}; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    
    .leaflet-tile {
      filter: ${isDark
        ? 'brightness(0.62) invert(100%) hue-rotate(185deg) contrast(1.2) saturate(0.28)'
        : 'saturate(0.35) contrast(1.06) brightness(1.02)'};
    }
    
    .stop-pin {
      background: #0f2350;
      color: #ffffff;
      border: 2px solid #ffffff;
      border-radius: 50%;
      width: 28px;
      height: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 11.5px;
      box-shadow: 0 4px 10px rgba(15, 23, 42, 0.35);
      cursor: pointer;
      transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    .stop-pin-active {
      background: ${pinColor};
      width: 34px;
      height: 34px;
      border: 2.5px solid #ffffff;
      box-shadow: 0 0 0 3px ${pinColor}, 0 6px 16px rgba(30, 64, 175, 0.45);
      z-index: 1000 !important;
      transform: scale(1.12);
    }
    .rider-pin {
      background: #1e40af;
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
      background: ${isDark ? '#0f172a' : '#ffffff'};
      border-radius: 12px;
      padding: 6px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.3);
      border: 1px solid ${isDark ? '#1e293b' : 'rgba(0,0,0,0.06)'};
    }
    .popup-box {
      font-size: 12px;
      line-height: 1.35;
      color: ${isDark ? '#f8fafc' : '#0f172a'};
    }
    .popup-barcode {
      font-weight: 700;
      color: #3b82f6;
      font-size: 10px;
    }
    .popup-name {
      font-weight: 800;
      font-size: 13px;
      margin: 2px 0;
      color: ${isDark ? '#ffffff' : '#0f172a'};
    }
    .popup-addr {
      color: ${isDark ? '#94a3b8' : '#475569'};
      font-size: 11px;
    }
    .route-loader {
      position: absolute;
      top: 112px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(15, 35, 80, 0.9);
      color: #ffffff;
      padding: 6px 14px;
      border-radius: 20px;
      font-size: 11px;
      font-weight: 700;
      z-index: 1000;
      letter-spacing: 0.2px;
    }
    .leaflet-control-attribution {
      display: none !important;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <div id="loader" class="route-loader">Calculating arranged route…</div>

  <script>
    function escapeHtml(str) {
      return String(str == null ? '' : str).replace(/[&<>"']/g, function(ch) {
        return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
      });
    }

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
          html: '🏍️',
          iconSize: [28, 28],
          iconAnchor: [14, 14]
        })
      }).bindPopup('<div class="popup-box"><b>Rider GPS Location</b></div>').addTo(map);

      waypoints.push([rider.lat, rider.lng]);
    }

    stops.forEach((s) => {
      const isSelected = s.selected;
      const marker = L.marker([s.lat, s.lng], {
        icon: L.divIcon({
          className: isSelected ? 'stop-pin stop-pin-active' : 'stop-pin',
          html: s.seq,
          iconSize: isSelected ? [34, 34] : [28, 28],
          iconAnchor: isSelected ? [17, 17] : [14, 14]
        })
      }).addTo(map);

      marker.bindPopup(
        '<div class="popup-box">' +
          '<div class="popup-barcode">WB-' + escapeHtml(s.barcode) + ' · Stop #' + escapeHtml(s.seq) + '</div>' +
          '<div class="popup-name">' + escapeHtml(s.name) + '</div>' +
          '<div class="popup-addr">' + escapeHtml(s.address) + '</div>' +
        '</div>'
      );

      marker.on('click', () => {
        postMessageToApp({ type: 'SELECT_STOP', barcode: s.barcode });
      });

      waypoints.push([s.lat, s.lng]);
    });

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
        paddingTopLeft: [110, 24],
        paddingBottomRight: [24, 225]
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
          
          L.geoJSON(route.geometry, {
            style: {
              color: '#0f172a',
              weight: 7,
              opacity: 0.16,
              lineCap: 'round',
              lineJoin: 'round'
            }
          }).addTo(map);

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
            paddingTopLeft: [110, 24],
            paddingBottomRight: [24, 225]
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

  const selIdx = orderedStops.findIndex(d => String(d.barcode) === String(selectedStop?.barcode));
  const phone = selectedStop?.phone || selectedStop?.contact_number || selectedStop?.mobile;
  const rawName = (selectedStop?.patient_name || '').trim();
  const displayName = rawName && rawName !== '2, 2 2' ? rawName : `Consignee Order #${selectedStop?.barcode || ''}`;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Top Floating Dark Blue Super-App Telemetry & Group Arrangement Controls */}
      <View style={[styles.topFloatingStack, { top: Math.max(insets.top, 0) + 10 }]}>
        <View
          style={[
            styles.topBar,
            {
              backgroundColor: colors.primaryBanner,
              borderColor: 'rgba(147, 197, 253, 0.22)',
            },
          ]}
        >
          <View style={styles.topBarIconWrap}>
            <Ionicons name={hasActiveGroup ? 'git-branch' : 'bicycle'} size={18} color="#93c5fd" />
          </View>
          <View style={styles.topBarLeft}>
            <Text style={styles.routePill} numberOfLines={1}>
              {hasActiveGroup ? groupName.toUpperCase() : 'LIVE EXPRESS ROUTE'} ·{' '}
              {routeMode === 'auto' ? 'AUTO NEAREST' : 'ARRANGED ORDER'}
            </Text>
            <View style={styles.routeStatsRow}>
              <Text style={styles.routeEtaText}>
                {routeMetrics ? `${routeMetrics.durationMins} mins` : 'Active Route'}
              </Text>
              <Text style={styles.routeDot}>·</Text>
              <Text style={styles.routeDistanceText}>
                {routeMetrics ? `${routeMetrics.distanceMiles} mi · ` : ''}
                {orderedStops.length} stops
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.recenterBtn}
            onPress={() => orderedStops[0] && setSelectedBarcode(String(orderedStops[0].barcode))}
            activeOpacity={0.75}
          >
            <Ionicons name="locate" size={16} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* Map Arrangement Action Chips (Matches Website: Auto Nearest | Arrange Stops | Full Google Maps) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.mapToolbarRow}
        >
          <TouchableOpacity
            style={[
              styles.mapToolChip,
              {
                backgroundColor: colors.surface,
                borderColor: colors.primary,
              },
            ]}
            onPress={() => setGroupModalVisible(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="reorder-three" size={15} color={colors.primary} />
            <Text style={[styles.mapToolChipText, { color: colors.primary }]}>
              Group & Arrange ({orderedStops.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.mapToolChip,
              {
                backgroundColor: routeMode === 'auto' ? colors.primary : colors.surface,
                borderColor: routeMode === 'auto' ? colors.primary : colors.cardBorder,
              },
            ]}
            onPress={handleQuickAutoOptimize}
            activeOpacity={0.85}
          >
            <Ionicons
              name="sparkles"
              size={12}
              color={routeMode === 'auto' ? colors.textOnPrimary : colors.primary}
            />
            <Text
              style={[
                styles.mapToolChipText,
                { color: routeMode === 'auto' ? colors.textOnPrimary : colors.text },
              ]}
            >
              Auto Nearest
            </Text>
          </TouchableOpacity>

          {orderedStops.length > 1 && (
            <TouchableOpacity
              style={[
                styles.mapToolChip,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.cardBorder,
                },
              ]}
              onPress={openFullGroupRouteInGoogleMaps}
              activeOpacity={0.85}
            >
              <Ionicons name="map" size={12} color="#10b981" />
              <Text style={[styles.mapToolChipText, { color: colors.text }]}>Full G-Maps</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>

      {/* Map View */}
      {loading ? (
        <View style={[styles.center, { backgroundColor: colors.background }]}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.subtext }]}>Mapping arranged waybills…</Text>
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

      {/* Waybill Dispatch Bottom Sheet */}
      {selectedStop && (
        <View style={[styles.bottomSheet, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <View style={[styles.sheetHandle, { backgroundColor: isDark ? '#334155' : '#cbd5e1' }]} />

          {/* Stop Header Row */}
          <View style={styles.sheetHeader}>
            <View style={styles.sheetHeaderLeft}>
              <View style={[styles.stopBadge, { backgroundColor: colors.primary }]}>
                <Text style={[styles.stopBadgeText, { color: colors.textOnPrimary }]}>
                  #{selIdx + 1}
                </Text>
              </View>
              <View>
                <Text style={[styles.stopSubtitle, { color: colors.primary }]}>
                  SEQ {selIdx + 1} OF {orderedStops.length} ·{' '}
                  {hasActiveGroup ? groupName.toUpperCase() : 'ARRANGED'}
                </Text>
                <Text style={[styles.barcodeText, { color: colors.text }]}>
                  WB-{selectedStop.barcode}
                </Text>
              </View>
            </View>

            {orderedStops.length > 1 && (
              <View style={styles.stepperWrap}>
                <TouchableOpacity
                  style={[styles.stepperBtn, { backgroundColor: colors.chipBackground }]}
                  onPress={prevStop}
                  activeOpacity={0.7}
                >
                  <Ionicons name="chevron-back" size={15} color={colors.text} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.stepperBtn, { backgroundColor: colors.chipBackground }]}
                  onPress={nextStop}
                  activeOpacity={0.7}
                >
                  <Ionicons name="chevron-forward" size={15} color={colors.text} />
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Consignee Details */}
          <View style={[styles.recipientSection, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
            <View style={styles.recipientPinCol}>
              <View style={[styles.dropPinIcon, { backgroundColor: colors.primary }]}>
                <Ionicons name="location" size={12} color="#ffffff" />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.recipientName, { color: colors.text }]} numberOfLines={1}>
                {displayName}
              </Text>
              {phone ? (
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 3 }}
                  onPress={() => Linking.openURL(`tel:${phone}`).catch(() => {})}
                  activeOpacity={0.7}
                >
                  <Ionicons name="call" size={12} color="#10b981" />
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#10b981' }} numberOfLines={1}>
                    {phone}
                  </Text>
                </TouchableOpacity>
              ) : null}
              <Text style={[styles.recipientAddress, { color: colors.subtext }]} numberOfLines={2}>
                {selectedStop.full_address || selectedStop.address || 'Address pending'}
              </Text>
            </View>
          </View>

          {/* Action Row */}
          <View style={styles.actionRow}>
            {phone && (
              <TouchableOpacity
                style={[
                  styles.callIconBtn,
                  {
                    backgroundColor: colors.chipBackground,
                    borderColor: colors.cardBorder,
                  },
                ]}
                onPress={() =>
                  Linking.openURL(`tel:${phone}`).catch(err =>
                    console.warn('Could not open dialer:', err)
                  )
                }
                activeOpacity={0.75}
              >
                <Ionicons name="call" size={16} color={colors.primary} />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.navBtn,
                {
                  backgroundColor: colors.chipBackground,
                  borderColor: colors.cardBorder,
                },
              ]}
              onPress={() => openExternalNavigation(selectedStop)}
              activeOpacity={0.75}
            >
              <Ionicons name="navigate" size={15} color={colors.primary} />
              <Text style={[styles.navBtnText, { color: colors.text }]}>Stop Nav</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.deliverBtn, { backgroundColor: colors.primary }]}
              onPress={() => navigation.navigate('Receiving', { barcode: selectedStop.barcode })}
              activeOpacity={0.85}
            >
              <Text style={[styles.deliverBtnText, { color: colors.textOnPrimary }]}>
                Arrived / POD
              </Text>
              <Ionicons name="arrow-forward-circle" size={16} color={colors.textOnPrimary} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Group Delivery & Stop Arrangement Modal */}
      <GroupArrangementModal
        visible={groupModalVisible}
        onClose={() => setGroupModalVisible(false)}
        deliveries={rawDeliveries}
        geocodedLookup={geocodedMap}
        riderLocation={riderLocation}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },

  // Top Floating Stack
  topFloatingStack: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    zIndex: 10,
    gap: 8,
  },
  topBar: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 5,
  },
  topBarIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: 'rgba(59, 130, 246, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarLeft: {
    flex: 1,
  },
  routePill: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#93c5fd',
    letterSpacing: 0.6,
  },
  routeStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  routeEtaText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.3,
  },
  routeDot: {
    fontSize: 12,
    color: '#93c5fd',
  },
  routeDistanceText: {
    fontSize: 12.5,
    color: '#cbd5e1',
    fontWeight: '600',
  },
  recenterBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapToolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 8,
    paddingVertical: 2,
  },
  mapToolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  mapToolChipText: {
    fontSize: 11,
    fontWeight: '800',
  },

  // Loading
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 12.5,
    fontWeight: '600',
  },

  // Bottom Sheet
  bottomSheet: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 15,
    borderWidth: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 6,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sheetHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  stopBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  stopSubtitle: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  barcodeText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginTop: 1,
  },
  stepperWrap: {
    flexDirection: 'row',
    gap: 6,
  },
  stepperBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipientSection: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 11,
    borderRadius: 13,
    borderWidth: 1,
    marginBottom: 12,
  },
  recipientPinCol: {
    marginTop: 2,
  },
  dropPinIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipientName: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  recipientAddress: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  callIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  navBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
  },
  navBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  deliverBtn: {
    flex: 1.3,
    height: 42,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deliverBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
