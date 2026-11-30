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
  Linking,
} from 'react-native';
import { WebView } from 'react-native-webview';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useGamification } from '../context/GamificationContext';
import { apiRequest } from '../config/api';

/**
 * ReceivingScreen (Electronic Proof of Delivery / e-POD Capture)
 * Styled after Philippine Delivery Rider Super-Apps (J&T / Lalamove / GrabExpress)
 * with a Dark Blue header, waybill summary card, and theme-aware Photo + Signature verification steps.
 */
export default function ReceivingScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const { recordDelivery } = useGamification();
  const barcode = route?.params?.barcode;

  const [delivery, setDelivery]         = useState(null);
  const [loading, setLoading]           = useState(true);
  const [submitting, setSubmitting]     = useState(false);
  const [cancelling, setCancelling]     = useState(false);

  const [photoUri, setPhotoUri]         = useState(null);
  const [photoBase64, setPhotoBase64]   = useState(null);
  const [signatureData, setSignature]   = useState(null);
  const [sigEmpty, setSigEmpty]         = useState(true);

  const sigRef = useRef(null);

  useEffect(() => {
    async function load() {
      if (!barcode) return;
      setLoading(true);
      try {
        const res = await apiRequest(`/api/delivery_detail.php?barcode=${barcode}`);
        if (res.status === 'success' && res.data) setDelivery(res.data);
        else Alert.alert('Error', res.message || 'Could not load delivery.');
      } catch (err) {
        Alert.alert('Error', err.message || 'Network error.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [barcode]);

  // Web message listener (signature)
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handler = (e) => {
        try {
          const msg = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
          if (msg?.type === 'SIG_CHANGE') { setSigEmpty(msg.empty); setSignature(msg.data); }
        } catch {}
      };
      window.addEventListener('message', handler);
      return () => window.removeEventListener('message', handler);
    }
  }, []);

  async function takeCamera() {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        if (Platform.OS === 'web') return pickGallery();
        Alert.alert('Permission', 'Camera access required.'); return;
      }
      const r = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.7, base64: true });
      if (!r.canceled && r.assets?.[0]) { setPhotoUri(r.assets[0].uri); setPhotoBase64(r.assets[0].base64); }
    } catch { if (Platform.OS === 'web') pickGallery(); }
  }

  async function pickGallery() {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.7, base64: true });
      if (!r.canceled && r.assets?.[0]) { setPhotoUri(r.assets[0].uri); setPhotoBase64(r.assets[0].base64); }
    } catch (err) { Alert.alert('Error', err.message); }
  }

  function clearSignature() {
    if (sigRef.current) {
      try {
        sigRef.current.injectJavaScript(`
          if(window.sigPad){window.sigPad.clear();}
          const p=JSON.stringify({type:'SIG_CHANGE',empty:true,data:null});
          if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(p);
          true;
        `);
      } catch {}
    }
    setSignature(null);
    setSigEmpty(true);
  }

  const signatureHtml = `<!DOCTYPE html><html><head>
    <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
    <script src="https://cdn.jsdelivr.net/npm/signature_pad@4.1.7/dist/signature_pad.umd.min.js"></script>
    <style>
      *{margin:0;padding:0;box-sizing:border-box;}
      body,html{width:100%;height:100%;background:#f8fafc;overflow:hidden;}
      canvas{width:100%;height:100%;touch-action:none;display:block;cursor:crosshair;}
    </style>
  </head><body>
    <canvas id="c"></canvas>
    <script>
      const c=document.getElementById('c');
      function resize(){const r=Math.max(window.devicePixelRatio||1,1);c.width=c.offsetWidth*r;c.height=c.offsetHeight*r;c.getContext('2d').scale(r,r);}
      window.addEventListener('resize',resize);resize();
      window.sigPad=new SignaturePad(c,{backgroundColor:'rgba(0,0,0,0)',penColor:'#0f172a',minWidth:1.5,maxWidth:3});
      window.sigPad.addEventListener('endStroke',()=>{
        const e=window.sigPad.isEmpty();
        const d=e?null:window.sigPad.toDataURL('image/png');
        const p=JSON.stringify({type:'SIG_CHANGE',empty:e,data:d});
        if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(p);
        else window.parent.postMessage(p,'*');
      });
    </script>
  </body></html>`;

  function handleSigMessage(e) {
    try {
      const m = JSON.parse(e.nativeEvent.data);
      if (m.type === 'SIG_CHANGE') { setSigEmpty(m.empty); setSignature(m.data); }
    } catch {}
  }

  async function submit() {
    if (!photoBase64 && (!signatureData || sigEmpty)) {
      Alert.alert('Proof Required', 'Please capture a drop-off photo or recipient signature before confirming.');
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
          signature_data_url: signatureData,
        },
      });
      if (res.status === 'success') {
        const isPriority = (delivery?.route || delivery?.route_type || '')
          .toLowerCase()
          .includes('priority');
        recordDelivery({
          barcode,
          isPriority,
          hasSignature: !!signatureData && !sigEmpty,
          hasPhoto: !!photoBase64,
        });
        navigation.navigate('Deliveries');
      } else {
        Alert.alert('Error', res.message || 'Submission failed.');
      }
    } catch (err) {
      Alert.alert('Error', err.message || 'Network error.');
    } finally {
      setSubmitting(false);
    }
  }

  function cancelDelivery() {
    Alert.alert('Revert Waybill', 'This will revert the waybill back to PENDING status.', [
      { text: 'Keep Active', style: 'cancel' },
      {
        text: 'Yes, Revert',
        style: 'destructive',
        onPress: async () => {
          setCancelling(true);
          try {
            const res = await apiRequest('/api/cancel.php', { method: 'POST', body: { barcode } });
            if (res.status === 'success') {
              Alert.alert('Reverted', 'Delivery reverted to PENDING.', [
                { text: 'OK', onPress: () => navigation.navigate('Deliveries') },
              ]);
            } else {
              Alert.alert('Error', res.message || 'Could not cancel.');
            }
          } catch (err) {
            Alert.alert('Error', err.message);
          } finally {
            setCancelling(false);
          }
        },
      },
    ]);
  }

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.subtext }]}>Loading waybill details...</Text>
      </View>
    );
  }

  const isDone = (delivery?.status || '').toUpperCase() === 'DELIVERED';

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Dark Blue Super-App Top Header */}
      <View
        style={[
          styles.topBanner,
          {
            backgroundColor: colors.primaryBanner,
            paddingTop: Math.max(insets.top, 0) + 14,
          },
        ]}
      >
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.75}
        >
          <Ionicons name="arrow-back" size={20} color="#ffffff" />
        </TouchableOpacity>

        <View style={styles.bannerTitleCol}>
          <Text style={styles.bannerEyebrow}>ELECTRONIC PROOF OF DELIVERY</Text>
          <Text style={styles.navTitle}>WB-{barcode}</Text>
        </View>

        {!isDone ? (
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={cancelDelivery}
            disabled={cancelling}
            activeOpacity={0.75}
          >
            {cancelling ? (
              <ActivityIndicator size="small" color="#fda4af" />
            ) : (
              <Text style={styles.cancelBtnText}>Revert</Text>
            )}
          </TouchableOpacity>
        ) : (
          <View style={{ width: 52 }} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Waybill & Consignee Summary Card */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <View style={styles.cardLabelRow}>
            <View style={styles.waybillTagRow}>
              <Ionicons name="receipt-outline" size={14} color={colors.primary} />
              <Text style={[styles.cardLabel, { color: colors.subtext }]}>Consignee Details</Text>
            </View>
            <View
              style={[
                styles.statusPill,
                {
                  backgroundColor: isDone
                    ? isDark ? 'rgba(16, 185, 129, 0.16)' : '#dcfce7'
                    : colors.tint,
                  borderColor: isDone
                    ? isDark ? 'rgba(16, 185, 129, 0.35)' : '#86efac'
                    : colors.tintBorder,
                },
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isDone ? '#10b981' : colors.primary },
                ]}
              />
              <Text
                style={[
                  styles.statusText,
                  { color: isDone ? (isDark ? '#6ee7b7' : '#15803d') : colors.primary },
                ]}
              >
                {isDone ? 'DELIVERED' : 'IN TRANSIT'}
              </Text>
            </View>
          </View>

          <Text style={[styles.infoName, { color: colors.text }]}>
            {delivery?.patient_name || `Consignee #${barcode}`}
          </Text>

          {(delivery?.patient_phone || delivery?.phone || delivery?.patient_details?.phone) ? (
            <TouchableOpacity
              style={[styles.infoRow, { marginBottom: 6 }]}
              onPress={() => {
                const ph = delivery?.patient_phone || delivery?.phone || delivery?.patient_details?.phone;
                if (ph) Linking.openURL(`tel:${ph}`).catch(() => {});
              }}
              activeOpacity={0.7}
            >
              <Ionicons name="call" size={15} color="#10b981" style={{ marginTop: 1 }} />
              <Text style={[styles.infoVal, { color: '#10b981', fontWeight: '700' }]}>
                {delivery?.patient_phone || delivery?.phone || delivery?.patient_details?.phone}
              </Text>
            </TouchableOpacity>
          ) : null}

          <View style={styles.infoRow}>
            <Ionicons name="location" size={15} color={colors.primary} style={{ marginTop: 1 }} />
            <Text style={[styles.infoVal, { color: colors.subtext }]}>
              {delivery?.full_address || delivery?.address || 'No address specified'}
            </Text>
          </View>

          <View style={styles.infoGrid}>
            {[
              { label: 'Service', val: delivery?.route || 'Express' },
              { label: 'Rider', val: delivery?.delivered_by || user?.username || '—' },
              { label: 'Schedule', val: delivery?.deliver_date || 'Today' },
            ].map((item, i) => (
              <View
                key={i}
                style={[
                  styles.infoGridItem,
                  { backgroundColor: colors.chipBackground, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.infoGridLabel, { color: colors.muted }]}>{item.label}</Text>
                <Text style={[styles.infoGridVal, { color: colors.text }]} numberOfLines={1}>
                  {item.val}
                </Text>
              </View>
            ))}
          </View>

          {delivery?.note ? (
            <View
              style={[
                styles.noteBox,
                {
                  backgroundColor: isDark ? 'rgba(245, 158, 11, 0.08)' : '#fffbeb',
                  borderLeftColor: '#f59e0b',
                },
              ]}
            >
              <Ionicons name="information-circle" size={15} color="#d97706" />
              <Text style={[styles.noteText, { color: isDark ? '#fcd34d' : '#92400e' }]}>
                {delivery.note}
              </Text>
            </View>
          ) : null}
        </View>

        {/* e-POD Verification Section */}
        {!isDone && (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
            <View style={styles.podHeaderBlock}>
              <Text style={[styles.cardLabel, { color: colors.primary }]}>PROOF OF DELIVERY (e-POD)</Text>
              <Text style={[styles.cardDesc, { color: colors.subtext }]}>
                Capture drop-off photo and recipient signature to complete waybill
              </Text>
            </View>

            {/* Step 1: Drop-off Photo */}
            <View style={styles.stepSection}>
              <View style={styles.stepHeader}>
                <View style={[styles.stepBadge, { backgroundColor: colors.primary }]}>
                  <Text style={[styles.stepNum, { color: colors.textOnPrimary }]}>1</Text>
                </View>
                <Text style={[styles.stepTitle, { color: colors.text }]}>Parcel Drop-off Photo</Text>
                {photoUri && (
                  <View style={styles.capturedTag}>
                    <Ionicons name="checkmark-circle" size={13} color="#10b981" />
                    <Text style={styles.capturedTagText}>Attached</Text>
                  </View>
                )}
              </View>

              {photoUri ? (
                <View style={styles.photoPreviewWrap}>
                  <Image source={{ uri: photoUri }} style={styles.photoPreview} />
                  <TouchableOpacity
                    style={styles.photoRemoveBtn}
                    onPress={() => { setPhotoUri(null); setPhotoBase64(null); }}
                  >
                    <Ionicons name="close" size={15} color="#fff" />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.photoEmpty,
                    {
                      backgroundColor: colors.inputBackground,
                      borderColor: colors.cardBorder,
                    },
                  ]}
                  activeOpacity={0.8}
                  onPress={takeCamera}
                >
                  <View style={[styles.photoEmptyIconCircle, { backgroundColor: colors.tint }]}>
                    <Ionicons name="camera" size={24} color={colors.primary} />
                  </View>
                  <Text style={[styles.photoEmptyTitle, { color: colors.text }]}>
                    Tap to capture parcel photo
                  </Text>
                  <Text style={[styles.photoEmptyText, { color: colors.muted }]}>
                    Show waybill label or recipient handoff clearly
                  </Text>
                </TouchableOpacity>
              )}

              <View style={styles.photoBtns}>
                <TouchableOpacity
                  style={[
                    styles.photoBtn,
                    { backgroundColor: colors.chipBackground, borderColor: colors.cardBorder },
                  ]}
                  onPress={takeCamera}
                  activeOpacity={0.75}
                >
                  <Ionicons name="camera-outline" size={16} color={colors.primary} />
                  <Text style={[styles.photoBtnText, { color: colors.text }]}>Take Photo</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.photoBtn,
                    { backgroundColor: colors.chipBackground, borderColor: colors.cardBorder },
                  ]}
                  onPress={pickGallery}
                  activeOpacity={0.75}
                >
                  <Ionicons name="images-outline" size={16} color={colors.primary} />
                  <Text style={[styles.photoBtnText, { color: colors.text }]}>Upload Gallery</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Divider */}
            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            {/* Step 2: Signature */}
            <View style={styles.stepSection}>
              <View style={styles.stepHeader}>
                <View style={[styles.stepBadge, { backgroundColor: colors.primary }]}>
                  <Text style={[styles.stepNum, { color: colors.textOnPrimary }]}>2</Text>
                </View>
                <Text style={[styles.stepTitle, { color: colors.text }]}>Consignee E-Signature</Text>
                <TouchableOpacity
                  style={[styles.clearSigBtn, { backgroundColor: colors.chipBackground }]}
                  onPress={clearSignature}
                >
                  <Ionicons name="refresh-outline" size={12} color={colors.subtext} />
                  <Text style={[styles.clearSigText, { color: colors.subtext }]}>Clear Pad</Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.sigCanvas, { borderColor: !sigEmpty ? '#10b981' : colors.cardBorder }]}>
                {Platform.OS === 'web' ? (
                  <iframe
                    id="sigFrame"
                    srcDoc={signatureHtml}
                    style={{ width: '100%', height: '100%', border: 'none' }}
                    title="Signature"
                  />
                ) : (
                  <WebView
                    ref={sigRef}
                    originWhitelist={['*']}
                    source={{ html: signatureHtml }}
                    onMessage={handleSigMessage}
                    style={{ flex: 1 }}
                    scrollEnabled={false}
                  />
                )}
              </View>

              <Text style={[styles.sigHint, { color: !sigEmpty ? '#10b981' : colors.muted }]}>
                {sigEmpty ? 'Ask recipient to sign inside the white box above' : '✓ E-Signature captured'}
              </Text>
            </View>

            {/* Submit CTA */}
            <TouchableOpacity
              style={[
                styles.submitBtn,
                { backgroundColor: colors.primary },
                submitting && styles.submitBtnLoading,
              ]}
              onPress={submit}
              disabled={submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color={colors.textOnPrimary} />
              ) : (
                <>
                  <Ionicons name="checkmark-done-circle" size={20} color={colors.textOnPrimary} />
                  <Text style={[styles.submitBtnText, { color: colors.textOnPrimary }]}>
                    Complete Delivery & Upload POD
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {isDone && (
          <View
            style={[
              styles.deliveredBanner,
              {
                backgroundColor: isDark ? 'rgba(16, 185, 129, 0.14)' : '#ecfdf5',
                borderColor: isDark ? 'rgba(16, 185, 129, 0.35)' : '#a7f3d0',
              },
            ]}
          >
            <Ionicons name="checkmark-circle" size={22} color="#10b981" />
            <Text style={[styles.deliveredText, { color: isDark ? '#6ee7b7' : '#065f46' }]}>
              This waybill has been verified and marked as DELIVERED.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
  },
  topBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 14 : 16,
    paddingBottom: 16,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitleCol: {
    alignItems: 'center',
  },
  bannerEyebrow: {
    color: '#93c5fd',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  navTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.3,
    marginTop: 1,
  },
  cancelBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: 'rgba(244, 63, 94, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.35)',
  },
  cancelBtnText: {
    fontSize: 12,
    color: '#fda4af',
    fontWeight: '700',
  },
  scroll: {
    padding: 16,
    paddingBottom: 48,
    gap: 14,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },

  // Card
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  waybillTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  podHeaderBlock: {
    marginBottom: 14,
  },
  cardDesc: {
    fontSize: 12.5,
    marginTop: 3,
    fontWeight: '500',
  },

  // Status
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  // Delivery info
  infoName: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginBottom: 14,
  },
  infoVal: {
    fontSize: 13.5,
    flex: 1,
    lineHeight: 19,
    fontWeight: '500',
  },
  infoGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  infoGridItem: {
    flex: 1,
    borderRadius: 11,
    padding: 10,
    borderWidth: 1,
  },
  infoGridLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  infoGridVal: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    borderRadius: 8,
    borderLeftWidth: 3,
    padding: 10,
    marginTop: 12,
  },
  noteText: {
    fontSize: 12.5,
    flex: 1,
    lineHeight: 18,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    marginVertical: 16,
  },

  // Steps
  stepSection: {
    gap: 10,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    fontSize: 11,
    fontWeight: '800',
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: '800',
    flex: 1,
  },
  capturedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  capturedTagText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#10b981',
  },
  clearSigBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  clearSigText: {
    fontSize: 11.5,
    fontWeight: '700',
  },

  // Photo
  photoPreviewWrap: {
    height: 170,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  photoPreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  photoRemoveBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoEmpty: {
    height: 135,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    paddingHorizontal: 16,
  },
  photoEmptyIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  photoEmptyTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  photoEmptyText: {
    fontSize: 11.5,
    fontWeight: '500',
    textAlign: 'center',
  },
  photoBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  photoBtn: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  photoBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },

  // Signature
  sigCanvas: {
    height: 160,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
  },
  sigHint: {
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '600',
  },

  // Submit
  submitBtn: {
    height: 52,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
    shadowColor: '#1e40af',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  submitBtnLoading: {
    opacity: 0.7,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },

  // Delivered
  deliveredBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  deliveredText: {
    fontSize: 13.5,
    fontWeight: '700',
    flex: 1,
  },
});
