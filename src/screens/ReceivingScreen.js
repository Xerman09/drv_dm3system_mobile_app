import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { WebView } from 'react-native-webview';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../config/api';

export default function ReceivingScreen({ navigation, route }) {
  const { user } = useAuth();
  const barcode = route?.params?.barcode;

  const [delivery, setDelivery] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  // Proof state
  const [photoUri, setPhotoUri] = useState(null);
  const [photoBase64, setPhotoBase64] = useState(null);
  const [signatureDataUrl, setSignatureDataUrl] = useState(null);
  const [sigIsEmpty, setSigIsEmpty] = useState(true);

  const sigWebViewRef = useRef(null);

  // Fetch delivery details
  useEffect(() => {
    async function fetchDetail() {
      if (!barcode) return;
      setLoading(true);
      try {
        const res = await apiRequest(`/api/delivery_detail.php?barcode=${barcode}`);
        if (res.status === 'success' && res.data) {
          setDelivery(res.data);
        } else {
          Alert.alert('Error', res.message || 'Delivery details not found.');
        }
      } catch (err) {
        Alert.alert('Connection Error', err.message || 'Failed to fetch details.');
      } finally {
        setLoading(false);
      }
    }
    fetchDetail();
  }, [barcode]);

  // Web message listener for signature
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleSigWebMsg = (e) => {
        try {
          const msg = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
          if (msg && msg.type === 'SIG_CHANGE') {
            setSigIsEmpty(msg.empty);
            setSignatureDataUrl(msg.data);
          }
        } catch {}
      };
      window.addEventListener('message', handleSigWebMsg);
      return () => window.removeEventListener('message', handleSigWebMsg);
    }
  }, []);

  // 1. Photo Capture with Camera
  async function handleTakeCamera() {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        if (Platform.OS === 'web') {
          return handlePickGallery();
        }
        Alert.alert('Camera Permission', 'Please allow camera permission to take delivery photos.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        setPhotoUri(result.assets[0].uri);
        setPhotoBase64(result.assets[0].base64);
      }
    } catch (err) {
      if (Platform.OS === 'web') {
        handlePickGallery();
      } else {
        Alert.alert('Camera Error', err.message || 'Could not open camera.');
      }
    }
  }

  // 2. Photo Pick from Gallery
  async function handlePickGallery() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        setPhotoUri(result.assets[0].uri);
        setPhotoBase64(result.assets[0].base64);
      }
    } catch (err) {
      Alert.alert('Gallery Error', err.message || 'Could not pick image.');
    }
  }

  // Clear Signature Canvas
  function clearSignature() {
    if (sigWebViewRef.current) {
      try {
        sigWebViewRef.current.injectJavaScript(`
          if (window.sigPad) { window.sigPad.clear(); }
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'SIG_CHANGE', empty: true, data: null }));
          }
          true;
        `);
      } catch {}
    }
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      try {
        const frame = document.getElementById('signatureFrame');
        if (frame && frame.contentWindow && frame.contentWindow.sigPad) {
          frame.contentWindow.sigPad.clear();
        }
      } catch {}
    }
    setSignatureDataUrl(null);
    setSigIsEmpty(true);
  }

  // Signature HTML5 Canvas in WebView
  const signatureHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
      <script src="https://cdn.jsdelivr.net/npm/signature_pad@4.1.7/dist/signature_pad.umd.min.js"></script>
      <style>
        body, html { margin:0; padding:0; width:100%; height:100%; overflow:hidden; background:#ffffff; }
        #canvas { width:100%; height:100%; touch-action:none; display:block; cursor: crosshair; }
      </style>
    </head>
    <body>
      <canvas id="canvas"></canvas>
      <script>
        const canvas = document.getElementById('canvas');
        function resize() {
          const ratio = Math.max(window.devicePixelRatio || 1, 1);
          canvas.width = canvas.offsetWidth * ratio;
          canvas.height = canvas.offsetHeight * ratio;
          canvas.getContext('2d').scale(ratio, ratio);
        }
        window.addEventListener('resize', resize);
        resize();

        window.sigPad = new SignaturePad(canvas, {
          backgroundColor: 'rgb(255, 255, 255)',
          penColor: '#0f172a'
        });

        window.sigPad.addEventListener('endStroke', () => {
          const isEmpty = window.sigPad.isEmpty();
          const dataUrl = isEmpty ? null : window.sigPad.toDataURL('image/png');
          const payload = JSON.stringify({
            type: 'SIG_CHANGE',
            empty: isEmpty,
            data: dataUrl
          });
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(payload);
          } else if (window.parent) {
            window.parent.postMessage(payload, '*');
          }
        });
      </script>
    </body>
    </html>
  `;

  function handleSigWebViewMessage(event) {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'SIG_CHANGE') {
        setSigIsEmpty(msg.empty);
        setSignatureDataUrl(msg.data);
      }
    } catch {}
  }

  // Submit Receive (POD)
  async function handleConfirmReceive() {
    if (!photoBase64 && (!signatureDataUrl || sigIsEmpty)) {
      Alert.alert('Proof Required', 'Please capture a delivery photo and/or obtain the recipient signature.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest('/api/receive.php', {
        method: 'POST',
        body: {
          barcode,
          rider_id: user?.id,
          acc_no: user?.acc_no,
          photo_base64: photoBase64 ? `data:image/jpeg;base64,${photoBase64}` : null,
          signature_data_url: signatureDataUrl,
        },
      });

      if (res.status === 'success') {
        Alert.alert(
          'Delivery Completed ✅',
          `Barcode #${barcode} has been marked as DELIVERED successfully.`,
          [{ text: 'Return to Deliveries', onPress: () => navigation.navigate('Deliveries') }]
        );
      } else {
        Alert.alert('Submission Error', res.message || 'Failed to complete delivery.');
      }
    } catch (err) {
      Alert.alert('Submission Error', err.message || 'Network error.');
    } finally {
      setSubmitting(false);
    }
  }

  // Cancel Delivery
  function handleCancelDelivery() {
    Alert.alert(
      'Cancel Delivery?',
      'This will revert this item status back to PENDING and unassign it from your route.',
      [
        { text: 'Keep Delivery', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            setCancelling(true);
            try {
              const res = await apiRequest('/api/cancel.php', {
                method: 'POST',
                body: { barcode },
              });
              if (res.status === 'success') {
                Alert.alert('Cancelled', 'Delivery reverted to PENDING.', [
                  { text: 'OK', onPress: () => navigation.navigate('Deliveries') },
                ]);
              } else {
                Alert.alert('Error', res.message || 'Could not cancel.');
              }
            } catch (err) {
              Alert.alert('Error', err.message || 'Network error.');
            } finally {
              setCancelling(false);
            }
          },
        },
      ]
    );
  }

  if (loading) {
    return (
      <View style={styles.centerWrap}>
        <ActivityIndicator size="large" color="#1f4bd8" />
        <Text style={styles.loadingText}>Loading delivery details...</Text>
      </View>
    );
  }

  const isDelivered = (delivery?.status || '').toUpperCase() === 'DELIVERED';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      {/* Top Bar Navigation */}
      <View style={styles.navRow}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="#0f172a" />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.barcodeHeaderPill}>
          <Ionicons name="barcode-outline" size={16} color="#0f172a" />
          <Text style={styles.barcodeHeaderText}>#{barcode}</Text>
        </View>

        {!isDelivered && (
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={handleCancelDelivery}
            disabled={cancelling}
          >
            {cancelling ? (
              <ActivityIndicator size="small" color="#dc2626" />
            ) : (
              <Text style={styles.cancelBtnText}>Cancel</Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Delivery Information Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Delivery Information</Text>
          <View
            style={[
              styles.statusPill,
              isDelivered ? styles.statusDelivered : styles.statusOnRoute,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                isDelivered ? styles.statusDeliveredText : styles.statusOnRouteText,
              ]}
            >
              {delivery?.status || 'FOR DELIVERY'}
            </Text>
          </View>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Patient Name</Text>
          <Text style={styles.infoPatient}>{delivery?.patient_name || 'Patient Info Pending'}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Delivery Address</Text>
          <View style={styles.addressWithPin}>
            <Ionicons name="location" size={16} color="#ef4444" style={{ marginTop: 2 }} />
            <Text style={styles.infoAddress}>
              {delivery?.full_address || delivery?.address || 'Address unassigned'}
            </Text>
          </View>
        </View>

        <View style={styles.metaGrid}>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>Route</Text>
            <Text style={styles.metaVal}>{delivery?.route || 'Standard'}</Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>Delivered By</Text>
            <Text style={styles.metaVal}>{delivery?.delivered_by || user?.username || '—'}</Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>Deliver Date</Text>
            <Text style={styles.metaVal}>{delivery?.deliver_date || 'Today'}</Text>
          </View>
        </View>

        {delivery?.note ? (
          <View style={styles.noteBox}>
            <Text style={styles.noteTitle}>Note:</Text>
            <Text style={styles.noteContent}>{delivery.note}</Text>
          </View>
        ) : null}
      </View>

      {/* Proof of Delivery Section */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Proof of Delivery (POD)</Text>
        <Text style={styles.cardSub}>Capture photo and recipient signature</Text>

        {/* Step 1: Photo Capture */}
        <View style={styles.podSection}>
          <View style={styles.stepHeader}>
            <View style={styles.stepNum}>
              <Text style={styles.stepNumText}>1</Text>
            </View>
            <Text style={styles.stepTitle}>Delivery Photo</Text>
          </View>

          <View style={styles.photoContainer}>
            {photoUri ? (
              <View style={styles.previewWrap}>
                <Image source={{ uri: photoUri }} style={styles.previewImg} />
                <TouchableOpacity
                  style={styles.clearPhotoBtn}
                  onPress={() => {
                    setPhotoUri(null);
                    setPhotoBase64(null);
                  }}
                >
                  <Ionicons name="trash" size={16} color="#ffffff" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.photoEmptyWrap}>
                <Ionicons name="camera-outline" size={40} color="#cbd5e1" />
                <Text style={styles.photoEmptyText}>No photo captured</Text>
              </View>
            )}

            <View style={styles.photoActions}>
              <TouchableOpacity style={styles.photoBtn} onPress={handleTakeCamera}>
                <Ionicons name="camera" size={16} color="#1f4bd8" />
                <Text style={styles.photoBtnText}>Take Photo</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.photoBtn} onPress={handlePickGallery}>
                <Ionicons name="images" size={16} color="#1f4bd8" />
                <Text style={styles.photoBtnText}>Gallery</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Step 2: Signature Pad */}
        <View style={styles.podSection}>
          <View style={styles.stepHeader}>
            <View style={styles.stepNum}>
              <Text style={styles.stepNumText}>2</Text>
            </View>
            <Text style={styles.stepTitle}>Recipient E-Signature</Text>
            <TouchableOpacity style={styles.clearSigBtn} onPress={clearSignature}>
              <Ionicons name="eraser-outline" size={14} color="#64748b" />
              <Text style={styles.clearSigText}>Clear Pad</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.sigWrap}>
            {Platform.OS === 'web' ? (
              <iframe
                id="signatureFrame"
                srcDoc={signatureHtml}
                style={{ width: '100%', height: '100%', border: 'none' }}
                title="Signature Pad"
              />
            ) : (
              <WebView
                ref={sigWebViewRef}
                originWhitelist={['*']}
                source={{ html: signatureHtml }}
                onMessage={handleSigWebViewMessage}
                style={styles.sigWebView}
                scrollEnabled={false}
              />
            )}
            <View style={styles.sigBaseline}>
              <Text style={styles.sigBaselineText}>
                {signatureDataUrl ? 'Signature Recorded ✓' : 'Sign on screen above'}
              </Text>
              <Ionicons
                name={signatureDataUrl ? 'checkmark-circle' : 'pencil'}
                size={13}
                color={signatureDataUrl ? '#059669' : '#94a3b8'}
              />
            </View>
          </View>
        </View>

        {/* Submit Receive Button */}
        {!isDelivered ? (
          <TouchableOpacity
            style={[styles.btnReceive, submitting && styles.btnDisabled]}
            onPress={handleConfirmReceive}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Ionicons name="checkmark-done-circle" size={20} color="#ffffff" />
                <Text style={styles.btnReceiveText}>CONFIRM & RECEIVE PRODUCT</Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <View style={styles.deliveredBanner}>
            <Ionicons name="checkmark-circle" size={20} color="#059669" />
            <Text style={styles.deliveredBannerText}>This delivery is already marked as DELIVERED.</Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  centerWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 10,
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600',
  },
  navRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Platform.OS === 'ios' ? 36 : 10,
    marginBottom: 4,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 36,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  barcodeHeaderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 36,
  },
  barcodeHeaderText: {
    fontSize: 13,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontWeight: '800',
    color: '#0f172a',
  },
  cancelBtn: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#dc2626',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 18,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  cardSub: {
    fontSize: 12.5,
    color: '#64748b',
    marginTop: -8,
    marginBottom: 14,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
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
  },
  statusOnRouteText: {
    color: '#1e40af',
  },
  statusDeliveredText: {
    color: '#065f46',
  },
  infoRow: {
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  infoPatient: {
    fontSize: 15,
    fontWeight: '750',
    color: '#0f172a',
  },
  addressWithPin: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
  },
  infoAddress: {
    fontSize: 13,
    color: '#334155',
    flex: 1,
    lineHeight: 18,
  },
  metaGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 10,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  metaItem: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 10.5,
    color: '#94a3b8',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  metaVal: {
    fontSize: 12.5,
    color: '#0f172a',
    fontWeight: '700',
    marginTop: 2,
  },
  noteBox: {
    backgroundColor: '#fffbeb',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fde68a',
    padding: 10,
    marginTop: 12,
  },
  noteTitle: {
    fontSize: 11.5,
    fontWeight: '750',
    color: '#b45309',
  },
  noteContent: {
    fontSize: 12.5,
    color: '#78350f',
    marginTop: 2,
  },
  podSection: {
    marginBottom: 18,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  stepNum: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#1f4bd8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  stepTitle: {
    fontSize: 13.5,
    fontWeight: '750',
    color: '#0f172a',
    flex: 1,
  },
  clearSigBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  clearSigText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  photoContainer: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#f8fafc',
  },
  previewWrap: {
    position: 'relative',
    height: 180,
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 10,
  },
  previewImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  clearPhotoBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#dc2626',
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoEmptyWrap: {
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  photoEmptyText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#94a3b8',
  },
  photoActions: {
    flexDirection: 'row',
    gap: 10,
  },
  photoBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  photoBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1f4bd8',
  },
  sigWrap: {
    height: 180,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#ffffff',
  },
  sigWebView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  sigBaseline: {
    position: 'absolute',
    bottom: 8,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 4,
    pointerEvents: 'none',
  },
  sigBaselineText: {
    fontSize: 10.5,
    color: '#cbd5e1',
  },
  btnReceive: {
    backgroundColor: '#1f4bd8',
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#1f4bd8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  btnDisabled: {
    backgroundColor: '#94a3b8',
    shadowOpacity: 0,
    elevation: 0,
  },
  btnReceiveText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  deliveredBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ecfdf5',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  deliveredBannerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#065f46',
    flex: 1,
  },
});
