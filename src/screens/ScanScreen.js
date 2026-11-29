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

/**
 * ScanScreen (Waybill & Parcel Barcode Scanner)
 * Styled after Philippine Courier Super-Apps (J&T Express / Flash Express / Lalamove)
 * featuring a Dark Blue top HUD, glowing blue laser viewfinder, quick test waybills, and bottom sheets.
 */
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
          duration: 1900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(laserAnim, {
          toValue: 0,
          duration: 1900,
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
        Alert.alert('Waybill Not Found', res.message || `Waybill #${code} not found.`, [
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
  const laserY = laserAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 196] });

  const scannerContent = (
    <>
      {/* Top Dark Blue HUD Header */}
      <View style={styles.topBar}>
        <View style={styles.topBarBadgeRow}>
          <View style={[styles.hudIconBox, { backgroundColor: colors.primary }]}>
            <Ionicons name="qr-code" size={16} color="#ffffff" />
          </View>
          <View style={styles.topBarLeft}>
            <Text style={styles.topEyebrow}>EXPRESS WAYBILL SCANNER</Text>
            <Text style={styles.topTitle}>Scan Parcel Barcode</Text>
          </View>
        </View>
        {!isWeb && (
          <TouchableOpacity
            style={[styles.torchBtn, torch && styles.torchBtnOn]}
            onPress={() => setTorch(!torch)}
          >
            <Ionicons name={torch ? 'flash' : 'flash-outline'} size={18} color={torch ? '#fbbf24' : '#fff'} />
          </TouchableOpacity>
        )}
      </View>

      {/* Viewfinder */}
      <View style={styles.viewfinderWrap}>
        <View style={styles.frame}>
          <View style={[styles.corner, styles.cTL, { borderColor: '#3b82f6' }]} />
          <View style={[styles.corner, styles.cTR, { borderColor: '#3b82f6' }]} />
          <View style={[styles.corner, styles.cBL, { borderColor: '#3b82f6' }]} />
          <View style={[styles.corner, styles.cBR, { borderColor: '#3b82f6' }]} />
          <Animated.View
            style={[
              styles.laser,
              {
                backgroundColor: '#3b82f6',
                shadowColor: '#60a5fa',
                transform: [{ translateY: laserY }],
              },
            ]}
          />
        </View>

        <View style={styles.hintPill}>
          <Ionicons name="scan-outline" size={14} color="#93c5fd" />
          <Text style={styles.frameHint}>
            {isWeb ? 'Tap a sample waybill below to simulate scan' : 'Align waybill barcode inside the blue frame'}
          </Text>
        </View>

        {/* Sample Waybill Pills */}
        <View style={styles.samplesWrap}>
          {['24000122', '24000121', '24000102'].map(code => (
            <TouchableOpacity
              key={code}
              style={styles.samplePill}
              onPress={() => { setScanned(true); processBarcode(code); }}
              activeOpacity={0.75}
            >
              <Ionicons name="barcode-outline" size={13} color="#93c5fd" />
              <Text style={styles.samplePillText}>WB-{code}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Bottom Action Bar */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.manualBtn, { backgroundColor: colors.primary }]}
          onPress={() => setManualModal(true)}
          activeOpacity={0.85}
        >
          <Ionicons name="keypad-outline" size={17} color="#fff" />
          <Text style={styles.manualBtnText}>Enter Waybill No.</Text>
        </TouchableOpacity>

        {scanned && !scannedItem && !loading && (
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => setScanned(false)}
            activeOpacity={0.8}
          >
            <Ionicons name="refresh" size={16} color="#0f172a" />
            <Text style={styles.retryBtnText}>Scan Again</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Loading overlay */}
      {loading && (
        <View style={styles.loadingOverlay}>
          <View style={[styles.loadingCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.text }]}>Verifying waybill…</Text>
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
              <View style={[styles.permissionCard, { backgroundColor: colors.surface }]}>
                <View style={[styles.permIcon, { backgroundColor: colors.tint }]}>
                  <Ionicons name="camera-outline" size={28} color={colors.primary} />
                </View>
                <Text style={[styles.permTitle, { color: colors.text }]}>Camera Permission Needed</Text>
                <Text style={[styles.permSub, { color: colors.subtext }]}>
                  Allow camera access to scan parcel barcodes and waybills
                </Text>
                <TouchableOpacity
                  style={[styles.permBtn, { backgroundColor: colors.primary }]}
                  onPress={requestPermission}
                >
                  <Text style={styles.permBtnText}>Enable Camera</Text>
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
          <View style={[styles.modalHandle, { backgroundColor: isDark ? '#334155' : '#cbd5e1' }]} />
          <Text style={[styles.modalTitle, { color: colors.text }]}>Manual Waybill Lookup</Text>
          <Text style={[styles.modalSub, { color: colors.subtext }]}>
            Type the 8-digit tracking number printed on the parcel label
          </Text>
          <TextInput
            style={[
              styles.modalInput,
              {
                backgroundColor: colors.inputBackground,
                color: colors.text,
                borderColor: colors.cardBorder,
              },
            ]}
            placeholder="e.g. 24000122"
            placeholderTextColor={colors.muted}
            value={manualCode}
            onChangeText={setManualCode}
            autoFocus
            keyboardType="number-pad"
          />
          <TouchableOpacity
            style={[styles.modalBtn, { backgroundColor: colors.primary }]}
            onPress={handleManualSubmit}
          >
            <Text style={[styles.modalBtnText, { color: colors.textOnPrimary }]}>Search Waybill</Text>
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
            <View style={[styles.resultHandle, { backgroundColor: isDark ? '#334155' : '#cbd5e1' }]} />

            <View style={[styles.resultCheck, isDark && { backgroundColor: 'rgba(16, 185, 129, 0.16)' }]}>
              <Ionicons name="checkmark-done" size={26} color="#10b981" />
            </View>
            <Text style={styles.resultVerified}>WAYBILL VERIFIED</Text>
            <Text style={[styles.resultBarcode, { color: colors.text }]}>WB-{scannedItem?.barcode}</Text>

            <View style={[styles.resultInfo, { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1 }]}>
              <Text style={[styles.resultName, { color: colors.text }]}>
                {scannedItem?.patient_name || 'Consignee'}
              </Text>
              <View style={styles.resultAddrRow}>
                <Ionicons name="location" size={14} color={colors.primary} style={{ marginTop: 2 }} />
                <Text style={[styles.resultAddr, { color: colors.subtext }]} numberOfLines={2}>
                  {scannedItem?.full_address || scannedItem?.address || '—'}
                </Text>
              </View>
              <View style={[styles.resultMeta, { borderTopColor: colors.border }]}>
                <Text style={[styles.resultMetaItem, { color: colors.subtext }]}>
                  Service: {scannedItem?.route || 'Express'}
                </Text>
                <Text style={[styles.resultMetaItem, { color: colors.primary, fontWeight: '800' }]}>
                  {scannedItem?.status}
                </Text>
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
              <Text style={[styles.resultPrimaryText, { color: colors.textOnPrimary }]}>
                Proceed to e-POD Capture
              </Text>
              <Ionicons name="arrow-forward" size={16} color={colors.textOnPrimary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.resultSecondaryBtn, { backgroundColor: colors.chipBackground }]}
              onPress={() => { setScannedItem(null); setScanned(false); }}
            >
              <Text style={[styles.resultSecondaryText, { color: colors.text }]}>Scan Next Parcel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#070d19',
  },
  camera: {
    flex: 1,
  },
  webContainer: {
    flex: 1,
    backgroundColor: '#071126',
  },

  // Top HUD bar
  topBar: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 48 : 18,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
    backgroundColor: 'rgba(15, 35, 80, 0.85)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.22)',
  },
  topBarBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  hudIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarLeft: {
    flex: 1,
  },
  topEyebrow: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#93c5fd',
    letterSpacing: 0.7,
  },
  topTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#fff',
    marginTop: 1,
  },
  torchBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  torchBtnOn: {
    backgroundColor: 'rgba(251, 191, 36, 0.25)',
  },

  // Viewfinder
  viewfinderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: 248,
    height: 204,
    position: 'relative',
    backgroundColor: 'rgba(30, 64, 175, 0.06)',
    borderRadius: 12,
  },
  corner: {
    position: 'absolute',
    width: 28,
    height: 28,
  },
  cTL: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 10 },
  cTR: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 10 },
  cBL: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 10 },
  cBR: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 10 },
  laser: {
    position: 'absolute',
    left: 8,
    right: 8,
    height: 2.5,
    borderRadius: 999,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
  },
  hintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.2)',
  },
  frameHint: {
    color: '#e2e8f0',
    fontSize: 12.5,
    fontWeight: '600',
  },
  samplesWrap: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 18,
  },
  samplePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(30, 58, 138, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.3)',
  },
  samplePillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#fff',
    fontVariant: ['tabular-nums'],
  },

  // Bottom
  bottomBar: {
    position: 'absolute',
    bottom: 28,
    left: 20,
    right: 20,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
  },
  manualBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 14,
    shadowColor: '#1e40af',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 5,
  },
  manualBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: '#fff',
  },
  retryBtnText: {
    color: '#0f172a',
    fontSize: 13.5,
    fontWeight: '800',
  },

  // Loading
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(7, 13, 25, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 26,
    alignItems: 'center',
    gap: 12,
    minWidth: 190,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '700',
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
    borderRadius: 22,
    padding: 26,
    alignItems: 'center',
  },
  permIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  permTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4,
  },
  permSub: {
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 18,
  },
  permBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  permBtnText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 14,
  },

  // Manual modal
  modalDrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 13, 25, 0.55)',
  },
  modalSheet: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 28,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 18,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4,
  },
  modalSub: {
    fontSize: 12.5,
    fontWeight: '500',
    marginBottom: 14,
  },
  modalInput: {
    borderRadius: 13,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    height: 52,
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 14,
    fontVariant: ['tabular-nums'],
  },
  modalBtn: {
    height: 50,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  modalBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
  modalCancelBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '700',
  },

  // Result modal
  resultOverlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 13, 25, 0.6)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  resultSheet: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 42 : 26,
    alignItems: 'center',
  },
  resultHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 20,
  },
  resultCheck: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  resultVerified: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#10b981',
    marginBottom: 4,
    letterSpacing: 1,
  },
  resultBarcode: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 18,
    letterSpacing: 0.5,
    fontVariant: ['tabular-nums'],
  },
  resultInfo: {
    width: '100%',
    borderRadius: 16,
    padding: 15,
    marginBottom: 18,
    gap: 6,
  },
  resultName: {
    fontSize: 16,
    fontWeight: '800',
  },
  resultAddrRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  resultAddr: {
    fontSize: 13,
    flex: 1,
    lineHeight: 18,
    fontWeight: '500',
  },
  resultMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  resultMetaItem: {
    fontSize: 12,
    fontWeight: '700',
  },
  resultPrimaryBtn: {
    width: '100%',
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 10,
  },
  resultPrimaryText: {
    fontSize: 15,
    fontWeight: '800',
  },
  resultSecondaryBtn: {
    width: '100%',
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultSecondaryText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
