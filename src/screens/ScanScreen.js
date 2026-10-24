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
import { apiRequest } from '../config/api';

export default function ScanScreen({ navigation }) {
  const { user } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [loading, setLoading] = useState(false);
  const [torch, setTorch] = useState(false);

  // Manual modal
  const [manualModal, setManualModal] = useState(false);
  const [manualCode, setManualCode] = useState('');

  // Scanned item popup card
  const [scannedItem, setScannedItem] = useState(null);

  // Animated laser line
  const [laserAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(laserAnim, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(laserAnim, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [laserAnim]);

  async function handleBarcodeScanned({ data }) {
    if (scanned || loading || !data) return;
    setScanned(true);

    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}

    processBarcode(data.trim());
  }

  async function processBarcode(code) {
    setLoading(true);
    try {
      const res = await apiRequest('/api/scan_barcode.php', {
        method: 'POST',
        body: {
          barcode: code,
          rider_id: user?.id,
          acc_no: user?.acc_no,
        },
      });

      if (res.status === 'success' && res.data) {
        setScannedItem(res.data);
      } else {
        Alert.alert('Scan Result', res.message || `Barcode ${code} not found.`, [
          { text: 'OK', onPress: () => setScanned(false) },
        ]);
      }
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to lookup barcode.', [
        { text: 'OK', onPress: () => setScanned(false) },
      ]);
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

  const laserTranslate = laserAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 200],
  });

  // Render scanner viewport content
  const renderScannerOverlay = () => (
    <>
      {/* Top Controls Overlay */}
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.screenHeading}>Scan Delivery Barcode</Text>
          <Text style={styles.screenSub}>
            {isWeb ? 'Web preview mode: test camera or select sample' : 'Align barcode within target box'}
          </Text>
        </View>
        {!isWeb && (
          <TouchableOpacity
            style={[styles.torchBtn, torch && styles.torchBtnActive]}
            onPress={() => setTorch(!torch)}
          >
            <Ionicons
              name={torch ? 'flash' : 'flash-outline'}
              size={20}
              color={torch ? '#1f4bd8' : '#ffffff'}
            />
          </TouchableOpacity>
        )}
      </View>

      {/* Viewfinder Target */}
      <View style={styles.viewfinderCenter}>
        <View style={styles.targetBox}>
          {/* Viewfinder Corners */}
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />

          {/* Animated Laser Line */}
          <Animated.View
            style={[
              styles.laserLine,
              { transform: [{ translateY: laserTranslate }] },
            ]}
          />
        </View>
        <Text style={styles.scanHint}>
          {isWeb ? 'Web Simulator: Tap a sample or enter barcode' : 'Point camera at the barcode'}
        </Text>

        {/* Quick Sample Barcodes (especially handy for Web preview testing) */}
        <View style={styles.quickSamplesWrap}>
          <Text style={styles.quickSamplesTitle}>Quick Test Barcodes:</Text>
          <View style={styles.quickSamplesRow}>
            {['24000122', '24000121', '24000102'].map(code => (
              <TouchableOpacity
                key={code}
                style={styles.samplePill}
                onPress={() => {
                  setScanned(true);
                  processBarcode(code);
                }}
              >
                <Ionicons name="flash" size={12} color="#1f4bd8" />
                <Text style={styles.samplePillText}>#{code}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      {/* Bottom Bar Actions */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.manualBtn}
          onPress={() => setManualModal(true)}
        >
          <Ionicons name="keypad-outline" size={18} color="#ffffff" />
          <Text style={styles.manualBtnText}>Manual Entry</Text>
        </TouchableOpacity>

        {scanned && !scannedItem && (
          <TouchableOpacity
            style={styles.rescanBtn}
            onPress={() => setScanned(false)}
          >
            <Ionicons name="refresh-outline" size={18} color="#1f4bd8" />
            <Text style={styles.rescanBtnText}>Tap to Scan Again</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Loading Indicator */}
      {loading && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color="#1f4bd8" />
            <Text style={styles.loadingCardText}>Looking up barcode...</Text>
          </View>
        </View>
      )}
    </>
  );

  return (
    <View style={styles.container}>
      {isWeb || !permission?.granted ? (
        <View style={styles.webScannerContainer}>
          {renderScannerOverlay()}
        </View>
      ) : (
        <CameraView
          style={StyleSheet.absoluteFillObject}
          enableTorch={torch}
          barcodeScannerSettings={{
            barcodeTypes: [
              'code128',
              'code39',
              'ean13',
              'ean8',
              'upc_a',
              'upc_e',
              'qr',
            ],
          }}
          onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
        >
          {renderScannerOverlay()}
        </CameraView>
      )}

      {/* Manual Input Modal */}
      <Modal visible={manualModal} transparent animationType="slide">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Enter Barcode Manually</Text>
              <TouchableOpacity onPress={() => setManualModal(false)}>
                <Ionicons name="close" size={22} color="#64748b" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. 24000122"
              placeholderTextColor="#94a3b8"
              value={manualCode}
              onChangeText={setManualCode}
              autoFocus
              keyboardType="number-pad"
            />
            <TouchableOpacity
              style={styles.modalSubmitBtn}
              onPress={handleManualSubmit}
            >
              <Text style={styles.modalSubmitText}>LOOKUP BARCODE</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Scanned Result Modal Sheet */}
      <Modal visible={!!scannedItem} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.scannedResultCard}>
            <View style={styles.resultBadgeRow}>
              <View style={styles.successBadge}>
                <Ionicons name="checkmark-circle" size={18} color="#059669" />
                <Text style={styles.successBadgeText}>Barcode Verified</Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setScannedItem(null);
                  setScanned(false);
                }}
              >
                <Ionicons name="close-circle" size={24} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <Text style={styles.resultBarcode}>
              #{scannedItem?.barcode}
            </Text>

            <View style={styles.resultInfoBlock}>
              <Text style={styles.resultPatientName}>
                {scannedItem?.patient_name || 'Patient Name Pending'}
              </Text>
              <View style={styles.resultAddressRow}>
                <Ionicons name="location" size={15} color="#ef4444" />
                <Text style={styles.resultAddressText} numberOfLines={2}>
                  {scannedItem?.full_address || scannedItem?.address || 'Address not set'}
                </Text>
              </View>
              <View style={styles.resultMetaRow}>
                <Text style={styles.resultRoute}>
                  Route: {scannedItem?.route || 'Standard'}
                </Text>
                <Text style={styles.resultStatus}>
                  Status: {scannedItem?.status || 'FOR DELIVERY'}
                </Text>
              </View>
            </View>

            <View style={styles.resultActions}>
              <TouchableOpacity
                style={styles.btnProceed}
                onPress={() => {
                  const bCode = scannedItem.barcode;
                  setScannedItem(null);
                  setScanned(false);
                  navigation.navigate('Receiving', { barcode: bCode });
                }}
              >
                <Ionicons name="shield-checkmark-outline" size={18} color="#ffffff" />
                <Text style={styles.btnProceedText}>Proceed to Delivery / POD</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.btnContinueScan}
                onPress={() => {
                  setScannedItem(null);
                  setScanned(false);
                }}
              >
                <Text style={styles.btnContinueText}>Scan Another</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 30,
    backgroundColor: '#f8fafc',
  },
  infoText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },
  permissionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 14,
    marginBottom: 6,
  },
  permissionSub: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  grantBtn: {
    backgroundColor: '#1f4bd8',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  grantBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  topBar: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 20,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    padding: 14,
    borderRadius: 14,
  },
  screenHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
  },
  screenSub: {
    fontSize: 11.5,
    color: '#cbd5e1',
    marginTop: 2,
  },
  torchBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  torchBtnActive: {
    backgroundColor: '#ffffff',
  },
  viewfinderCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetBox: {
    width: 250,
    height: 220,
    position: 'relative',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
  },
  corner: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: '#3b82f6',
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 16,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 16,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 16,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 16,
  },
  laserLine: {
    height: 3,
    backgroundColor: '#38bdf8',
    width: '100%',
    shadowColor: '#38bdf8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
  },
  scanHint: {
    marginTop: 18,
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '650',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 999,
  },
  webScannerContainer: {
    flex: 1,
    backgroundColor: '#090d16',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickSamplesWrap: {
    marginTop: 18,
    alignItems: 'center',
    gap: 8,
  },
  quickSamplesTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  quickSamplesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  samplePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  samplePillText: {
    fontSize: 12,
    fontWeight: '750',
    color: '#f8fafc',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  manualBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  manualBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  rescanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
  },
  rescanBtnText: {
    color: '#1f4bd8',
    fontSize: 13,
    fontWeight: '700',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  loadingCardText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 22,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '750',
    color: '#0f172a',
  },
  modalInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: 1,
    marginBottom: 14,
  },
  modalSubmitBtn: {
    backgroundColor: '#1f4bd8',
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubmitText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '750',
  },
  scannedResultCard: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 15,
    elevation: 8,
  },
  resultBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  successBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  successBadgeText: {
    fontSize: 12,
    fontWeight: '750',
    color: '#059669',
  },
  resultBarcode: {
    fontSize: 22,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 12,
  },
  resultInfoBlock: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 16,
  },
  resultPatientName: {
    fontSize: 15,
    fontWeight: '750',
    color: '#0f172a',
    marginBottom: 6,
  },
  resultAddressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    marginBottom: 8,
  },
  resultAddressText: {
    fontSize: 12.5,
    color: '#475569',
    flex: 1,
  },
  resultMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  resultRoute: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  resultStatus: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748b',
  },
  resultActions: {
    gap: 10,
  },
  btnProceed: {
    backgroundColor: '#1f4bd8',
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnProceedText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '750',
  },
  btnContinueScan: {
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
  },
  btnContinueText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '650',
  },
});
