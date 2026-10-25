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
import { useTheme } from '../context/ThemeContext';
import { useGamification } from '../context/GamificationContext';
import { apiRequest } from '../config/api';

export default function ReceivingScreen({ navigation, route }) {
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
      body,html{width:100%;height:100%;background:#fafafa;overflow:hidden;}
      canvas{width:100%;height:100%;touch-action:none;display:block;cursor:crosshair;}
    </style>
  </head><body>
    <canvas id="c"></canvas>
    <script>
      const c=document.getElementById('c');
      function resize(){const r=Math.max(window.devicePixelRatio||1,1);c.width=c.offsetWidth*r;c.height=c.offsetHeight*r;c.getContext('2d').scale(r,r);}
      window.addEventListener('resize',resize);resize();
      window.sigPad=new SignaturePad(c,{backgroundColor:'rgba(0,0,0,0)',penColor:'#0a0a0f',minWidth:1.5,maxWidth:3});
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
      Alert.alert('Proof Required', 'Please add a photo or signature before confirming.');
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
    Alert.alert('Cancel Delivery', 'This will revert the item to PENDING status.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: async () => {
          setCancelling(true);
          try {
            const res = await apiRequest('/api/cancel.php', { method: 'POST', body: { barcode } });
            if (res.status === 'success') {
              Alert.alert('Cancelled', 'Delivery reverted to PENDING.', [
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
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#3a3af4" />
      </View>
    );
  }

  const isDone = (delivery?.status || '').toUpperCase() === 'DELIVERED';

  return (
    <ScrollView style={[styles.root, { backgroundColor: colors.background }]} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

      {/* Nav bar */}
      <View style={[styles.navBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.chipBackground }]} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.navTitle, { color: colors.text }]}>#{barcode}</Text>
        {!isDone && (
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={cancelDelivery}
            disabled={cancelling}
          >
            {cancelling ? (
              <ActivityIndicator size="small" color="#ff3b30" />
            ) : (
              <Text style={styles.cancelBtnText}>Cancel</Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Delivery Info */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        <View style={styles.cardLabelRow}>
          <Text style={[styles.cardLabel, { color: colors.subtext }]}>Delivery Info</Text>
          <View style={[styles.statusPill, isDone ? [styles.statusPillDone, isDark && { backgroundColor: '#27272a', borderColor: '#3f3f46' }] : [styles.statusPillActive, { backgroundColor: colors.tint, borderColor: colors.tintBorder }]]}>
            <View style={[styles.statusDot, isDone ? styles.statusDotDone : [styles.statusDotActive, { backgroundColor: colors.primary }]]} />
            <Text style={[styles.statusText, isDone ? [styles.statusTextDone, isDark && { color: '#a1a1aa' }] : [styles.statusTextActive, { color: colors.primary }]]}>
              {isDone ? 'Delivered' : 'Active'}
            </Text>
          </View>
        </View>

        <Text style={[styles.infoName, { color: colors.text }]}>{delivery?.patient_name || '—'}</Text>

        <View style={styles.infoRow}>
          <Ionicons name="location-sharp" size={13} color={colors.subtext} />
          <Text style={[styles.infoVal, { color: colors.subtext }]}>
            {delivery?.full_address || delivery?.address || 'No address'}
          </Text>
        </View>

        <View style={styles.infoGrid}>
          {[
            { label: 'Route', val: delivery?.route || 'Standard' },
            { label: 'Driver', val: delivery?.delivered_by || user?.username || '—' },
            { label: 'Date', val: delivery?.deliver_date || 'Today' },
          ].map((item, i) => (
            <View key={i} style={[styles.infoGridItem, { backgroundColor: colors.chipBackground }]}>
              <Text style={[styles.infoGridLabel, { color: colors.subtext }]}>{item.label}</Text>
              <Text style={[styles.infoGridVal, { color: colors.text }]}>{item.val}</Text>
            </View>
          ))}
        </View>

        {delivery?.note ? (
          <View style={[styles.noteBox, { backgroundColor: colors.chipBackground }]}>
            <Ionicons name="document-text-outline" size={13} color={colors.subtext} />
            <Text style={[styles.noteText, { color: colors.subtext }]}>{delivery.note}</Text>
          </View>
        ) : null}
      </View>

      {/* POD Section */}
      {!isDone && (
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Proof of Delivery</Text>
          <Text style={styles.cardDesc}>Photo + signature required to confirm</Text>

          {/* Step 1: Photo */}
          <View style={styles.stepSection}>
            <View style={styles.stepHeader}>
              <View style={styles.stepBadge}><Text style={styles.stepNum}>1</Text></View>
              <Text style={styles.stepTitle}>Delivery Photo</Text>
            </View>

            {photoUri ? (
              <View style={styles.photoPreviewWrap}>
                <Image source={{ uri: photoUri }} style={styles.photoPreview} />
                <TouchableOpacity
                  style={styles.photoRemoveBtn}
                  onPress={() => { setPhotoUri(null); setPhotoBase64(null); }}
                >
                  <Ionicons name="close" size={14} color="#fff" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.photoEmpty}>
                <Ionicons name="image-outline" size={32} color="#aeaeb2" />
                <Text style={styles.photoEmptyText}>No photo yet</Text>
              </View>
            )}

            <View style={styles.photoBtns}>
              <TouchableOpacity style={styles.photoBtn} onPress={takeCamera}>
                <Ionicons name="camera-outline" size={16} color="#0a0a0f" />
                <Text style={styles.photoBtnText}>Camera</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.photoBtn} onPress={pickGallery}>
                <Ionicons name="images-outline" size={16} color="#0a0a0f" />
                <Text style={styles.photoBtnText}>Gallery</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Divider */}
          <View style={styles.divider} />

          {/* Step 2: Signature */}
          <View style={styles.stepSection}>
            <View style={styles.stepHeader}>
              <View style={styles.stepBadge}><Text style={styles.stepNum}>2</Text></View>
              <Text style={styles.stepTitle}>Recipient Signature</Text>
              <TouchableOpacity style={styles.clearSigBtn} onPress={clearSignature}>
                <Text style={styles.clearSigText}>Clear</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.sigCanvas}>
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

            <Text style={styles.sigHint}>
              {sigEmpty ? 'Sign on the pad above' : '✓ Signature captured'}
            </Text>
          </View>

          {/* Submit */}
          <TouchableOpacity
            style={[styles.submitBtn, submitting && styles.submitBtnLoading]}
            onPress={submit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={18} color="#fff" />
                <Text style={styles.submitBtnText}>Confirm Delivery</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}

      {isDone && (
        <View style={styles.deliveredBanner}>
          <Ionicons name="checkmark-circle" size={22} color="#34c759" />
          <Text style={styles.deliveredText}>This delivery is already marked as delivered.</Text>
        </View>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f2f2f7' },
  scroll: { padding: 16, paddingBottom: 48, gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f2f2f7' },

  // Nav
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 8 : 10,
    marginBottom: 8,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  navTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: '#0a0a0f',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  cancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  cancelBtnText: {
    fontSize: 14,
    color: '#ff3b30',
    fontWeight: '600',
  },

  // Card
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  cardLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6e6e73',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  cardDesc: {
    fontSize: 13,
    color: '#6e6e73',
    marginTop: -8,
    marginBottom: 16,
  },

  // Status
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPillActive: { backgroundColor: '#ededfd' },
  statusPillDone: { backgroundColor: '#edfaf2' },
  statusDot: { width: 5, height: 5, borderRadius: 999 },
  statusDotActive: { backgroundColor: '#3a3af4' },
  statusDotDone: { backgroundColor: '#34c759' },
  statusText: { fontSize: 11, fontWeight: '700' },
  statusTextActive: { color: '#3a3af4' },
  statusTextDone: { color: '#1a7a3a' },

  // Delivery info
  infoName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0a0a0f',
    marginBottom: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    marginBottom: 14,
  },
  infoVal: {
    fontSize: 13,
    color: '#6e6e73',
    flex: 1,
    lineHeight: 18,
  },
  infoGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  infoGridItem: {
    flex: 1,
    backgroundColor: '#f2f2f7',
    borderRadius: 12,
    padding: 10,
  },
  infoGridLabel: {
    fontSize: 10,
    color: '#aeaeb2',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  infoGridVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0a0a0f',
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#f8f8fa',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
  },
  noteText: {
    fontSize: 13,
    color: '#6e6e73',
    flex: 1,
    lineHeight: 18,
    fontStyle: 'italic',
  },

  divider: { height: 1, backgroundColor: '#f2f2f7', marginVertical: 16 },

  // Steps
  stepSection: { gap: 10 },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 999,
    backgroundColor: '#0a0a0f',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: { fontSize: 11, fontWeight: '800', color: '#fff' },
  stepTitle: { fontSize: 14, fontWeight: '700', color: '#0a0a0f', flex: 1 },
  clearSigBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#f2f2f7',
  },
  clearSigText: { fontSize: 12, fontWeight: '600', color: '#6e6e73' },

  // Photo
  photoPreviewWrap: {
    height: 160,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  photoPreview: { width: '100%', height: '100%', resizeMode: 'cover' },
  photoRemoveBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoEmpty: {
    height: 120,
    borderRadius: 14,
    backgroundColor: '#f2f2f7',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 2,
    borderColor: '#e5e5ea',
    borderStyle: 'dashed',
  },
  photoEmptyText: { fontSize: 13, color: '#aeaeb2', fontWeight: '500' },
  photoBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  photoBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#f2f2f7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  photoBtnText: { fontSize: 13, fontWeight: '700', color: '#0a0a0f' },

  // Signature
  sigCanvas: {
    height: 160,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#fafafa',
    borderWidth: 1.5,
    borderColor: '#e5e5ea',
  },
  sigHint: {
    fontSize: 12,
    color: '#aeaeb2',
    textAlign: 'center',
    fontWeight: '500',
  },

  // Submit
  submitBtn: {
    height: 52,
    borderRadius: 14,
    backgroundColor: '#0a0a0f',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  submitBtnLoading: { opacity: 0.7 },
  submitBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },

  // Delivered
  deliveredBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#edfaf2',
    borderRadius: 16,
    padding: 16,
  },
  deliveredText: { fontSize: 14, color: '#1a7a3a', fontWeight: '600', flex: 1 },
});
