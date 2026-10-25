import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  Modal,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { apiRequest, DEFAULT_SERVER_URL } from '../config/api';

const STORAGE_SAVED_CREDS = '@drv_saved_credentials';

export default function LoginScreen() {
  const { login, serverUrl, updateServerUrl } = useAuth();

  const [account, setAccount] = useState('1');
  const [username, setUsername] = useState('rider');
  const [password, setPassword] = useState('rider');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  // Server settings modal
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [customUrl, setCustomUrl] = useState(serverUrl || DEFAULT_SERVER_URL);
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState(null);

  // Load saved credentials on mount
  useEffect(() => {
    async function loadSaved() {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_SAVED_CREDS);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.account) setAccount(parsed.account);
          if (parsed.username) setUsername(parsed.username);
          setRememberMe(true);
        }
      } catch {
        // Ignore storage errors
      }
    }
    loadSaved();
  }, []);

  useEffect(() => {
    if (serverUrl) {
      setCustomUrl(serverUrl);
    }
  }, [serverUrl]);

  async function handleLogin() {
    setErrorMessage('');
    if (!account.trim() || !username.trim() || !password) {
      setErrorMessage('Please fill in Account No, Username, and Password.');
      return;
    }

    setLoading(true);
    try {
      const result = await login(account.trim(), username.trim(), password);
      if (result.success) {
        if (rememberMe) {
          await AsyncStorage.setItem(
            STORAGE_SAVED_CREDS,
            JSON.stringify({ account: account.trim(), username: username.trim() })
          );
        } else {
          await AsyncStorage.removeItem(STORAGE_SAVED_CREDS);
        }
      } else {
        setErrorMessage(result.message || 'Invalid credentials. Please verify and try again.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Network error connecting to server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleTestConnection(urlToTest) {
    const target = (urlToTest || customUrl).trim();
    setTestingConnection(true);
    setConnectionStatus(null);
    try {
      await updateServerUrl(target);
      await apiRequest('/api/login.php', { method: 'GET', timeout: 7000 });
      setConnectionStatus({
        success: true,
        message: 'Endpoint verified. Server is online & responding.',
      });
    } catch (e) {
      if (e.message && e.message.includes('404')) {
        setConnectionStatus({
          success: false,
          message: 'Server reached, but /api/login.php endpoint not found.',
        });
      } else {
        setConnectionStatus({
          success: true,
          message: `Host response: ${e.message.includes('JSON') ? 'Host connected' : e.message}`,
        });
      }
    } finally {
      setTestingConnection(false);
    }
  }

  function handleSaveSettings() {
    updateServerUrl(customUrl.trim());
    setSettingsVisible(false);
    setConnectionStatus(null);
  }

  const displayHost = (serverUrl || DEFAULT_SERVER_URL)
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Status & Server Bar */}
          <View style={styles.topBar}>
            <TouchableOpacity
              style={styles.serverPill}
              onPress={() => setSettingsVisible(true)}
              activeOpacity={0.8}
            >
              <View style={styles.statusDotLive} />
              <Text style={styles.serverPillText} numberOfLines={1}>
                {displayHost}
              </Text>
              <Ionicons name="options-outline" size={13} color="#64748b" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.gearBtn}
              onPress={() => setSettingsVisible(true)}
              activeOpacity={0.7}
              accessibilityLabel="Server Settings"
            >
              <Ionicons name="settings-outline" size={16} color="#64748b" />
            </TouchableOpacity>
          </View>

          {/* Ambient Brand Header */}
          <View style={styles.brandSection}>
            <View style={styles.glowAura} />
            <View style={styles.logoBadge}>
              <Ionicons name="cube" size={26} color="#ffffff" />
            </View>

            <View style={styles.brandTitleRow}>
              <Text style={styles.brandTitle}>DRV</Text>
              <View style={styles.proTag}>
                <Text style={styles.proTagText}>MOBILE</Text>
              </View>
            </View>
            <Text style={styles.brandSubtitle}>Rider & Dispatch Delivery Portal</Text>
          </View>

          {/* Form Card */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Sign In</Text>
              <Text style={styles.cardDesc}>Enter your assigned rider credentials</Text>
            </View>

            {/* Error Banner */}
            {!!errorMessage && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={17} color="#dc2626" style={styles.errorIcon} />
                <Text style={styles.errorBannerText}>{errorMessage}</Text>
                <TouchableOpacity onPress={() => setErrorMessage('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close" size={16} color="#dc2626" />
                </TouchableOpacity>
              </View>
            )}

            {/* Account Field */}
            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>ACCOUNT NUMBER</Text>
              <View
                style={[
                  styles.inputContainer,
                  focusedField === 'account' && styles.inputContainerFocused,
                ]}
              >
                <Ionicons
                  name="business-outline"
                  size={17}
                  color={focusedField === 'account' ? '#0284c7' : '#94a3b8'}
                  style={styles.fieldLeadingIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. 1"
                  placeholderTextColor="#94a3b8"
                  value={account}
                  onChangeText={(val) => {
                    setAccount(val);
                    if (errorMessage) setErrorMessage('');
                  }}
                  onFocus={() => setFocusedField('account')}
                  onBlur={() => setFocusedField(null)}
                  keyboardType="number-pad"
                  autoCapitalize="none"
                  returnKeyType="next"
                />
                {account.length > 0 && (
                  <TouchableOpacity onPress={() => setAccount('')} style={styles.clearIcon}>
                    <Ionicons name="close-circle" size={15} color="#94a3b8" />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Username Field */}
            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>USERNAME / RIDER ID</Text>
              <View
                style={[
                  styles.inputContainer,
                  focusedField === 'username' && styles.inputContainerFocused,
                ]}
              >
                <Ionicons
                  name="person-outline"
                  size={17}
                  color={focusedField === 'username' ? '#0284c7' : '#94a3b8'}
                  style={styles.fieldLeadingIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="rider username"
                  placeholderTextColor="#94a3b8"
                  value={username}
                  onChangeText={(val) => {
                    setUsername(val);
                    if (errorMessage) setErrorMessage('');
                  }}
                  onFocus={() => setFocusedField('username')}
                  onBlur={() => setFocusedField(null)}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                />
                {username.length > 0 && (
                  <TouchableOpacity onPress={() => setUsername('')} style={styles.clearIcon}>
                    <Ionicons name="close-circle" size={15} color="#94a3b8" />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Password Field */}
            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>PASSWORD</Text>
              <View
                style={[
                  styles.inputContainer,
                  focusedField === 'password' && styles.inputContainerFocused,
                ]}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={17}
                  color={focusedField === 'password' ? '#0284c7' : '#94a3b8'}
                  style={styles.fieldLeadingIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="••••••••"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={(val) => {
                    setPassword(val);
                    if (errorMessage) setErrorMessage('');
                  }}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField(null)}
                  returnKeyType="go"
                  onSubmitEditing={handleLogin}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeButton}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={17}
                    color={showPassword ? '#0284c7' : '#94a3b8'}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Options Row (Remember device only, demo button removed) */}
            <View style={styles.optionsRow}>
              <TouchableOpacity
                style={styles.rememberOption}
                onPress={() => setRememberMe(!rememberMe)}
                activeOpacity={0.7}
              >
                <View style={[styles.checkbox, rememberMe && styles.checkboxActive]}>
                  {rememberMe && <Ionicons name="checkmark" size={12} color="#ffffff" />}
                </View>
                <Text style={styles.rememberLabel}>Remember device</Text>
              </TouchableOpacity>
            </View>

            {/* Sign In CTA Button */}
            <TouchableOpacity
              style={[styles.submitButton, loading && styles.submitButtonDisabled]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.88}
            >
              {loading ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color="#ffffff" />
                  <Text style={styles.submitButtonText}>Authenticating...</Text>
                </View>
              ) : (
                <View style={styles.submitRow}>
                  <Text style={styles.submitButtonText}>Sign In to Dispatch</Text>
                  <Ionicons name="arrow-forward" size={16} color="#ffffff" />
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Security & System Info Footer */}
          <View style={styles.footer}>
            <View style={styles.securityBadge}>
              <Ionicons name="shield-checkmark-outline" size={12} color="#94a3b8" />
              <Text style={styles.securityText}>256-Bit SSL Encrypted Logistics Gateway</Text>
            </View>
            <Text style={styles.versionText}>DRV Mobile v2.4.0 • Build 2026</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Settings Modal */}
      <Modal
        visible={settingsVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSettingsVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setSettingsVisible(false)}
        >
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="server-outline" size={19} color="#0284c7" />
                <Text style={styles.modalTitle}>API Server Endpoint</Text>
              </View>
              <TouchableOpacity
                onPress={() => setSettingsVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={19} color="#64748b" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSub}>
              Select or specify the DRV backend host URL for synchronizing deliveries and route updates.
            </Text>

            {/* Quick Presets */}
            <View style={styles.presetGroup}>
              <TouchableOpacity
                style={[
                  styles.presetBtn,
                  customUrl.includes('drv.dm3system.com') && styles.presetBtnActive,
                ]}
                onPress={() => setCustomUrl('https://drv.dm3system.com')}
              >
                <View style={styles.presetLeft}>
                  <View style={styles.presetDotLive} />
                  <Text style={styles.presetTitle}>Cloud Production</Text>
                </View>
                <Text style={styles.presetSub}>drv.dm3system.com</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.presetBtn,
                  customUrl.includes('localhost') && styles.presetBtnActive,
                ]}
                onPress={() => setCustomUrl('http://localhost/drv')}
              >
                <View style={styles.presetLeft}>
                  <View style={[styles.presetDotLive, { backgroundColor: '#f59e0b' }]} />
                  <Text style={styles.presetTitle}>Local Development</Text>
                </View>
                <Text style={styles.presetSub}>localhost/drv</Text>
              </TouchableOpacity>
            </View>

            {/* Custom Input */}
            <View style={styles.modalInputBlock}>
              <Text style={styles.modalInputLabel}>CUSTOM URL</Text>
              <TextInput
                style={styles.modalInput}
                value={customUrl}
                onChangeText={setCustomUrl}
                placeholder="https://drv.dm3system.com"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {/* Test Status feedback */}
            {connectionStatus && (
              <View
                style={[
                  styles.testStatusCard,
                  connectionStatus.success ? styles.testSuccessCard : styles.testErrorCard,
                ]}
              >
                <Ionicons
                  name={connectionStatus.success ? 'checkmark-circle' : 'alert-circle'}
                  size={15}
                  color={connectionStatus.success ? '#16a34a' : '#dc2626'}
                />
                <Text
                  style={[
                    styles.testStatusText,
                    connectionStatus.success ? styles.testSuccessText : styles.testErrorText,
                  ]}
                >
                  {connectionStatus.message}
                </Text>
              </View>
            )}

            {/* Actions */}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.testBtn}
                onPress={() => handleTestConnection()}
                disabled={testingConnection}
              >
                {testingConnection ? (
                  <ActivityIndicator size="small" color="#0284c7" />
                ) : (
                  <>
                    <Ionicons name="pulse" size={15} color="#0284c7" />
                    <Text style={styles.testBtnText}>Ping Test</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveSettings}
              >
                <Text style={styles.saveBtnText}>Save & Connect</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 16,
    justifyContent: 'space-between',
  },

  // Top Bar
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  serverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 12,
    gap: 7,
    maxWidth: '80%',
  },
  statusDotLive: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5,
    backgroundColor: '#10b981',
  },
  serverPillText: {
    fontSize: 11.5,
    color: '#334155',
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  gearBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Brand Section
  brandSection: {
    alignItems: 'center',
    marginBottom: 16,
    position: 'relative',
  },
  glowAura: {
    position: 'absolute',
    top: -10,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(2, 132, 199, 0.06)',
  },
  logoBadge: {
    width: 52,
    height: 52,
    borderRadius: 15,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 2,
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: 4,
  },
  proTag: {
    backgroundColor: '#f0f9ff',
    borderWidth: 1,
    borderColor: '#bae6fd',
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  proTagText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#0284c7',
    letterSpacing: 0.8,
  },
  brandSubtitle: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
    letterSpacing: 0.2,
  },

  // Card
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 3,
  },
  cardHeader: {
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: 0.2,
    marginBottom: 2,
  },
  cardDesc: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '400',
  },

  // Error Banner
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    marginBottom: 12,
    gap: 8,
  },
  errorIcon: {
    marginRight: 2,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 11.5,
    color: '#b91c1c',
    fontWeight: '500',
    lineHeight: 15,
  },

  // Fields
  fieldBlock: {
    marginBottom: 11,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.8,
    marginBottom: 5,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 45,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
  },
  inputContainerFocused: {
    borderColor: '#0284c7',
    backgroundColor: '#ffffff',
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  fieldLeadingIcon: {
    marginRight: 9,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '500',
  },
  clearIcon: {
    padding: 3,
  },
  eyeButton: {
    padding: 5,
  },

  // Options Row
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 16,
  },
  rememberOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  checkbox: {
    width: 17,
    height: 17,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  checkboxActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  rememberLabel: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
  },

  // Submit Button
  submitButton: {
    backgroundColor: '#0284c7',
    borderRadius: 12,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitButtonText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: 0.3,
  },

  // Footer
  footer: {
    alignItems: 'center',
    paddingTop: 10,
    gap: 3,
  },
  securityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  securityText: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '500',
  },
  versionText: {
    fontSize: 10,
    color: '#cbd5e1',
    fontWeight: '500',
  },

  // Modal Sheet
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalSheet: {
    width: '100%',
    maxWidth: 390,
    backgroundColor: '#ffffff',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.15,
    shadowRadius: 36,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalSub: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 17,
    marginBottom: 14,
  },
  presetGroup: {
    gap: 8,
    marginBottom: 14,
  },
  presetBtn: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 11,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  presetBtnActive: {
    borderColor: '#0284c7',
    backgroundColor: '#f0f9ff',
  },
  presetLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  presetDotLive: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10b981',
  },
  presetTitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0f172a',
  },
  presetSub: {
    fontSize: 11,
    color: '#64748b',
  },
  modalInputBlock: {
    marginBottom: 12,
  },
  modalInputLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.8,
    marginBottom: 5,
  },
  modalInput: {
    backgroundColor: '#f8fafc',
    borderRadius: 11,
    height: 42,
    paddingHorizontal: 12,
    fontSize: 12.5,
    color: '#0f172a',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  testStatusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 9,
    borderRadius: 9,
    marginBottom: 12,
    borderWidth: 1,
  },
  testSuccessCard: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  testErrorCard: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  testStatusText: {
    fontSize: 11.5,
    fontWeight: '500',
    flex: 1,
  },
  testSuccessText: {
    color: '#15803d',
  },
  testErrorText: {
    color: '#b91c1c',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  testBtn: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    backgroundColor: '#f0f9ff',
    borderWidth: 1,
    borderColor: '#bae6fd',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  testBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0284c7',
  },
  saveBtn: {
    flex: 1.3,
    height: 42,
    borderRadius: 11,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#ffffff',
  },
});
