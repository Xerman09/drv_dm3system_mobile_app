import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Modal,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiRequest } from '../config/api';

export default function ScanScreen({ navigation }) {
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [loading, setLoading] = useState(false);
  const [torch, setTorch] = useState(false);
  const [manualModal, setManualModal] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [scannedItem, setScannedItem] = useState(null);

  const [laserAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(laserAnim, {
          toValue: 1,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(laserAnim, {
          toValue: 0,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    ).start();
  }, []);

  async function handleBarcodeScanned({ data }) {
    if (scanned || loading || !data) return;
    setScanned(true);
    try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
    processBarcode(data.trim());
  }

  async function processBarcode(code) {
    setLoading(true);
    try {
      const res = await apiRequest('/api/scan_barcode.php', {
        method: 'POST',
        body: { barcode: code, rider_id: user?.id, acc_no: user?.acc_no },
      });
      if (res.status === 'success' && res.data) {
        setScannedItem(res.data);
      } else {
        Alert.alert('Not Found', res.message || `Barcode #${code} not found.`, [
          { text: 'Retry', onPress: () => setScanned(false) },
        ]);
      }
    } catch (err) {
      Alert.alert('Error', err.message, [{ text: 'OK', onPress: () => setScanned(false) }]);
    } finally {
      setLoading(false);
    }
  }

  function handleManualSubmit() {
    if (!manualCode.trim()) return;
    setManualModal(false);
    const code = manualCode.trim();
    setManualCode('');
    setScanned(true);
    processBarcode(code);
  }

  const isWeb = Platform.OS === 'web';
  const laserY = laserAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 190] });

  // Scanner overlay content (used both inside CameraView and in web container)
  const scannerContent = (
    <>
      {/* Top bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <Text style={styles.topTitle}>Scan Barcode</Text>
          <Text style={styles.topSub}>
            {isWeb ? 'Web preview — use sample codes below' : 'Align within the frame'}
          </Text>
        </View>
        {!isWeb && (
          <TouchableOpacity
            style={[styles.torchBtn, torch && styles.torchBtnOn]}
            onPress={() => setTorch(!torch)}
          >
            <Ionicons name={torch ? 'flash' : 'flash-outline'} size={18} color={torch ? '#ffa800' : '#fff'} />
          </TouchableOpacity>
        )}
      </View>

      {/* Viewfinder */}
      <View style={styles.viewfinderWrap}>
        <View style={styles.frame}>
          <View style={[styles.corner, styles.cTL]} />
          <View style={[styles.corner, styles.cTR]} />
          <View style={[styles.corner, styles.cBL]} />
          <View style={[styles.corner, styles.cBR]} />
          <Animated.View style={[styles.laser, { transform: [{ translateY: laserY }] }]} />
        </View>
        <Text style={styles.frameHint}>
          {isWeb ? 'Tap a sample code to test' : 'Point camera at the barcode'}
        </Text>

        {/* Sample pills — always shown, most helpful in web */}
        <View style={styles.samplesWrap}>
          {['24000122', '24000121', '24000102'].map(code => (
            <TouchableOpacity
              key={code}
              style={styles.samplePill}
              onPress={() => { setScanned(true); processBarcode(code); }}
            >
              <Text style={styles.samplePillText}>#{code}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Bottom */}
      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.manualBtn} onPress={() => setManualModal(true)}>
          <Ionicons name="keypad-outline" size={17} color="#fff" />
          <Text style={styles.manualBtnText}>Manual Entry</Text>
        </TouchableOpacity>

        {scanned && !scannedItem && !loading && (
          <TouchableOpacity style={styles.retryBtn} onPress={() => setScanned(false)}>
            <Ionicons name="refresh" size={16} color="#0a0a0f" />
            <Text style={styles.retryBtnText}>Scan Again</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Loading overlay */}
      {loading && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color="#3a3af4" />
            <Text style={styles.loadingText}>Looking up barcode…</Text>
          </View>
        </View>
      )}
    </>
  );

  return (
    <View style={styles.root}>
      {isWeb || !permission?.granted ? (
        <View style={styles.webContainer}>
          {!isWeb && !permission?.granted && (
            <View style={styles.permissionOverlay}>
              <View style={styles.permissionCard}>
                <View style={styles.permIcon}>
                  <Ionicons name="camera-outline" size={28} color="#0a0a0f" />
                </View>
                <Text style={styles.permTitle}>Camera Access</Text>
                <Text style={styles.permSub}>Required to scan delivery barcodes</Text>
                <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
                  <Text style={styles.permBtnText}>Grant Permission</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          {scannerContent}
        </View>
      ) : (
        <CameraView
          style={styles.camera}
          enableTorch={torch}
          barcodeScannerSettings={{
            barcodeTypes: ['code128', 'code39', 'ean13', 'ean8', 'upc_a', 'upc_e', 'qr'],
          }}
          onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
        >
          {scannerContent}
        </CameraView>
      )}

      {/* Manual Input Modal */}
      <Modal visible={manualModal} transparent animationType="slide">
        <TouchableOpacity
          style={styles.modalDrop}
          activeOpacity={1}
          onPress={() => setManualModal(false)}
        />
        <View style={[styles.modalSheet, { backgroundColor: colors.surface, borderTopColor: colors.cardBorder, borderTopWidth: 1 }]}>
          <View style={[styles.modalHandle, { backgroundColor: isDark ? '#3f3f46' : '#e5e5ea' }]} />
          <Text style={[styles.modalTitle, { color: colors.text }]}>Enter Barcode</Text>
          <TextInput
            style={[styles.modalInput, { backgroundColor: colors.inputBackground, color: colors.text, borderColor: colors.cardBorder }]}
            placeholder="e.g. 24000122"
            placeholderTextColor={colors.muted}
            value={manualCode}
            onChangeText={setManualCode}
            autoFocus
            keyboardType="number-pad"
          />
          <TouchableOpacity style={[styles.modalBtn, { backgroundColor: colors.primary }]} onPress={handleManualSubmit}>
            <Text style={[styles.modalBtnText, { color: colors.textOnPrimary }]}>Look Up</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setManualModal(false)}>
            <Text style={[styles.modalCancelText, { color: colors.subtext }]}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* Result Modal */}
      <Modal visible={!!scannedItem} transparent animationType="slide">
        <View style={styles.resultOverlay}>
          <View style={[styles.resultSheet, { backgroundColor: colors.surface, borderTopColor: colors.cardBorder, borderTopWidth: 1 }]}>
            <View style={[styles.resultHandle, { backgroundColor: isDark ? '#3f3f46' : '#e5e5ea' }]} />

            <View style={[styles.resultCheck, isDark && { backgroundColor: 'rgba(52, 199, 89, 0.15)' }]}>
              <Ionicons name="checkmark" size={24} color="#34c759" />
            </View>
            <Text style={[styles.resultVerified, { color: colors.subtext }]}>Barcode Verified</Text>
            <Text style={[styles.resultBarcode, { color: colors.text }]}>#{scannedItem?.barcode}</Text>

            <View style={[styles.resultInfo, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <Text style={[styles.resultName, { color: colors.text }]}>{scannedItem?.patient_name || 'Patient'}</Text>
              <View style={styles.resultAddrRow}>
                <Ionicons name="location-sharp" size={13} color={colors.subtext} />
                <Text style={[styles.resultAddr, { color: colors.subtext }]} numberOfLines={2}>
                  {scannedItem?.full_address || scannedItem?.address || '—'}
                </Text>
              </View>
              <View style={styles.resultMeta}>
                <Text style={[styles.resultMetaItem, { color: colors.subtext }]}>Route: {scannedItem?.route || 'Standard'}</Text>
                <Text style={[styles.resultMetaItem, { color: colors.primary }]}>{scannedItem?.status}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.resultPrimaryBtn, { backgroundColor: colors.primary }]}
              onPress={() => {
                const bc = scannedItem.barcode;
                setScannedItem(null);
                setScanned(false);
                navigation.navigate('Receiving', { barcode: bc });
              }}
            >
              <Text style={[styles.resultPrimaryText, { color: colors.textOnPrimary }]}>Deliver / POD</Text>
              <Ionicons name="arrow-forward" size={15} color={colors.textOnPrimary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.resultSecondaryBtn, { backgroundColor: colors.chipBackground }]}
              onPress={() => { setScannedItem(null); setScanned(false); }}
            >
              <Text style={[styles.resultSecondaryText, { color: colors.subtext }]}>Scan Another</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },

  camera: { flex: 1 },

  webContainer: {
    flex: 1,
    backgroundColor: '#0a0a0f',
  },

  // Top bar
  topBar: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 52 : 20,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    zIndex: 10,
  },
  topBarLeft: { flex: 1, marginRight: 12 },
  topTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  topSub: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 2,
    fontWeight: '500',
  },
  torchBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    backdropFilter: 'blur(8px)',
  },
  torchBtnOn: {
    backgroundColor: 'rgba(255,168,0,0.2)',
  },

  // Viewfinder
  viewfinderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: 240,
    height: 200,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: '#fff',
  },
  cTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 4 },
  cTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 4 },
  cBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 4 },
  cBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 4 },
  laser: {
    position: 'absolute',
    left: 4,
    right: 4,
    height: 2,
    backgroundColor: '#3a3af4',
    borderRadius: 999,
    shadowColor: '#3a3af4',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 8,
  },
  frameHint: {
    marginTop: 20,
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
    fontWeight: '500',
  },
  samplesWrap: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 20,
  },
  samplePill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  samplePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },

  // Bottom
  bottomBar: {
    position: 'absolute',
    bottom: 36,
    left: 20,
    right: 20,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
  },
  manualBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  manualBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: '#fff',
  },
  retryBtnText: {
    color: '#0a0a0f',
    fontSize: 13,
    fontWeight: '700',
  },

  // Loading
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    minWidth: 180,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0a0a0f',
  },

  // Permission overlay
  permissionOverlay: {
    position: 'absolute',
    inset: 0,
    zIndex: 20,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  permissionCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
  },
  permIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#f2f2f7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  permTitle: { fontSize: 18, fontWeight: '700', color: '#0a0a0f', marginBottom: 4 },
  permSub: { fontSize: 13, color: '#6e6e73', textAlign: 'center', marginBottom: 20 },
  permBtn: {
    backgroundColor: '#0a0a0f',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  permBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  // Manual modal
  modalDrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 28,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#e5e5ea',
    alignSelf: 'center',
    marginBottom: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0a0a0f', marginBottom: 14 },
  modalInput: {
    backgroundColor: '#f2f2f7',
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 52,
    fontSize: 20,
    fontWeight: '700',
    color: '#0a0a0f',
    letterSpacing: 2,
    marginBottom: 14,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  modalBtn: {
    height: 52,
    borderRadius: 14,
    backgroundColor: '#0a0a0f',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  modalBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  modalCancelBtn: { alignItems: 'center', paddingVertical: 10 },
  modalCancelText: { fontSize: 14, color: '#6e6e73', fontWeight: '600' },

  // Result modal
  resultOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  resultSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 28,
    paddingBottom: Platform.OS === 'ios' ? 44 : 28,
    alignItems: 'center',
  },
  resultHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#e5e5ea',
    marginBottom: 24,
  },
  resultCheck: {
    width: 52,
    height: 52,
    borderRadius: 999,
    backgroundColor: '#edfaf2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  resultVerified: {
    fontSize: 13,
    fontWeight: '600',
    color: '#34c759',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  resultBarcode: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0a0a0f',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginBottom: 20,
    letterSpacing: 1,
  },
  resultInfo: {
    width: '100%',
    backgroundColor: '#f2f2f7',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    gap: 6,
  },
  resultName: { fontSize: 15, fontWeight: '700', color: '#0a0a0f' },
  resultAddrRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
  resultAddr: { fontSize: 13, color: '#6e6e73', flex: 1, lineHeight: 18 },
  resultMeta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  resultMetaItem: { fontSize: 12, fontWeight: '600', color: '#6e6e73' },
  resultPrimaryBtn: {
    width: '100%',
    height: 52,
    backgroundColor: '#0a0a0f',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 10,
  },
  resultPrimaryText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  resultSecondaryBtn: { paddingVertical: 10 },
  resultSecondaryText: { fontSize: 14, color: '#6e6e73', fontWeight: '600' },
});
