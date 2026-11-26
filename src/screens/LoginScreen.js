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
  Modal,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useUpdate } from '../context/UpdateContext';
import { apiRequest, DEFAULT_SERVER_URL } from '../config/api';

const STORAGE_SAVED_CREDS = '@drv_saved_credentials';

export default function LoginScreen() {
  const { login, serverUrl, updateServerUrl } = useAuth();
  const { colors, isDark } = useTheme();
  const { currentVersion } = useUpdate();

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
      setErrorMessage('Enter your account number, username, and password.');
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
        setErrorMessage(result.message || 'Invalid credentials. Please check and try again.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Could not connect to the server.');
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
        message: 'Server is reachable and responding.',
      });
    } catch (e) {
      if (e.message && e.message.includes('404')) {
        setConnectionStatus({
          success: false,
          message: 'Host reached, but /api/login.php was not found.',
        });
      } else {
        setConnectionStatus({
          success: true,
          message: e.message.includes('JSON') ? 'Host connected.' : `Host response: ${e.message}`,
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

  const inputBg = isDark ? '#141417' : '#ffffff';
  const inputBorder = isDark ? '#27272a' : '#e4e4e7';

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.mainColumn}>
            {/* Editorial Brand Header */}
            <View style={styles.brandSection}>
              <View style={[styles.logoMark, { backgroundColor: colors.primary }]}>
                <Ionicons name="cube" size={20} color={colors.textOnPrimary} />
              </View>
              <Text style={[styles.heading, { color: colors.text }]}>Sign in to DRV</Text>
              <Text style={[styles.subheading, { color: colors.subtext }]}>
                Use your rider account to view assigned stops and record deliveries.
              </Text>
            </View>

            {/* Error Banner */}
            {!!errorMessage && (
              <View
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: isDark ? 'rgba(225, 29, 72, 0.12)' : '#fef2f2',
                    borderColor: isDark ? 'rgba(225, 29, 72, 0.3)' : '#fecaca',
                  },
                ]}
              >
                <Ionicons name="alert-circle" size={16} color="#dc2626" style={{ marginTop: 1 }} />
                <Text style={[styles.errorBannerText, { color: isDark ? '#fda4af' : '#b91c1c' }]}>
                  {errorMessage}
                </Text>
                <TouchableOpacity
                  onPress={() => setErrorMessage('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close" size={15} color={isDark ? '#fda4af' : '#dc2626'} />
                </TouchableOpacity>
              </View>
            )}

            {/* Form */}
            <View style={styles.form}>
              <View style={styles.fieldBlock}>
                <Text style={[styles.fieldLabel, { color: colors.text }]}>Account number</Text>
                <View
                  style={[
                    styles.inputContainer,
                    {
                      backgroundColor: inputBg,
                      borderColor: focusedField === 'account' ? colors.primary : inputBorder,
                    },
                  ]}
                >
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    placeholder="e.g. 1"
                    placeholderTextColor={colors.muted}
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
                    <TouchableOpacity onPress={() => setAccount('')} hitSlop={8}>
                      <Ionicons name="close-circle" size={16} color={colors.muted} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              <View style={styles.fieldBlock}>
                <Text style={[styles.fieldLabel, { color: colors.text }]}>Username</Text>
                <View
                  style={[
                    styles.inputContainer,
                    {
                      backgroundColor: inputBg,
                      borderColor: focusedField === 'username' ? colors.primary : inputBorder,
                    },
                  ]}
                >
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    placeholder="Rider username"
                    placeholderTextColor={colors.muted}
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
                    <TouchableOpacity onPress={() => setUsername('')} hitSlop={8}>
                      <Ionicons name="close-circle" size={16} color={colors.muted} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              <View style={styles.fieldBlock}>
                <Text style={[styles.fieldLabel, { color: colors.text }]}>Password</Text>
                <View
                  style={[
                    styles.inputContainer,
                    {
                      backgroundColor: inputBg,
                      borderColor: focusedField === 'password' ? colors.primary : inputBorder,
                    },
                  ]}
                >
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    placeholder="Enter password"
                    placeholderTextColor={colors.muted}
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
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={showPassword ? colors.primary : colors.subtext}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Remember Device */}
              <TouchableOpacity
                style={styles.rememberOption}
                onPress={() => setRememberMe(!rememberMe)}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.checkbox,
                    {
                      borderColor: rememberMe ? colors.primary : inputBorder,
                      backgroundColor: rememberMe ? colors.primary : 'transparent',
                    },
                  ]}
                >
                  {rememberMe && (
                    <Ionicons name="checkmark" size={12} color={colors.textOnPrimary} />
                  )}
                </View>
                <Text style={[styles.rememberLabel, { color: colors.subtext }]}>
                  Remember account on this device
                </Text>
              </TouchableOpacity>

              {/* Sign In CTA */}
              <TouchableOpacity
                style={[
                  styles.submitButton,
                  { backgroundColor: colors.primary },
                  loading && { opacity: 0.72 },
                ]}
                onPress={handleLogin}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color={colors.textOnPrimary} />
                    <Text style={[styles.submitButtonText, { color: colors.textOnPrimary }]}>
                      Signing in...
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.submitButtonText, { color: colors.textOnPrimary }]}>
                    Sign in
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Subtle Server & Version Footer */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={[
                styles.serverButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.cardBorder,
                },
              ]}
              onPress={() => setSettingsVisible(true)}
              activeOpacity={0.7}
            >
              <View style={styles.statusDotLive} />
              <Text style={[styles.serverButtonText, { color: colors.subtext }]} numberOfLines={1}>
                {displayHost}
              </Text>
              <Ionicons name="chevron-forward" size={13} color={colors.muted} />
            </TouchableOpacity>

            <Text style={[styles.versionText, { color: colors.muted }]}>
              DRV Delivery · v{currentVersion}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Server Settings Modal */}
      <Modal
        visible={settingsVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSettingsVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setSettingsVisible(false)}
        >
          <Pressable
            style={[
              styles.modalSheet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.cardBorder,
              },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Server endpoint</Text>
              <TouchableOpacity
                onPress={() => setSettingsVisible(false)}
                style={[styles.modalCloseBtn, { backgroundColor: colors.chipBackground }]}
              >
                <Ionicons name="close" size={16} color={colors.subtext} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalSub, { color: colors.subtext }]}>
              Choose the DRV backend host for syncing stops and proof of delivery.
            </Text>

            <View style={styles.presetGroup}>
              <TouchableOpacity
                style={[
                  styles.presetBtn,
                  {
                    backgroundColor: colors.background,
                    borderColor: customUrl.includes('drv.dm3system.com')
                      ? colors.primary
                      : colors.cardBorder,
                  },
                ]}
                onPress={() => setCustomUrl('https://drv.dm3system.com')}
              >
                <View style={styles.presetLeft}>
                  <View style={styles.statusDotLive} />
                  <Text style={[styles.presetTitle, { color: colors.text }]}>Production</Text>
                </View>
                <Text style={[styles.presetSub, { color: colors.subtext }]}>drv.dm3system.com</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.presetBtn,
                  {
                    backgroundColor: colors.background,
                    borderColor: customUrl.includes('localhost')
                      ? colors.primary
                      : colors.cardBorder,
                  },
                ]}
                onPress={() => setCustomUrl('http://localhost/drv')}
              >
                <View style={styles.presetLeft}>
                  <View style={[styles.statusDotLive, { backgroundColor: '#f59e0b' }]} />
                  <Text style={[styles.presetTitle, { color: colors.text }]}>Local</Text>
                </View>
                <Text style={[styles.presetSub, { color: colors.subtext }]}>localhost/drv</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalInputBlock}>
              <Text style={[styles.fieldLabel, { color: colors.text }]}>Custom URL</Text>
              <TextInput
                style={[
                  styles.modalInput,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.cardBorder,
                    color: colors.text,
                  },
                ]}
                value={customUrl}
                onChangeText={setCustomUrl}
                placeholder="https://drv.dm3system.com"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {connectionStatus && (
              <View
                style={[
                  styles.testStatusCard,
                  {
                    backgroundColor: connectionStatus.success
                      ? isDark
                        ? 'rgba(16, 185, 129, 0.12)'
                        : '#ecfdf5'
                      : isDark
                        ? 'rgba(225, 29, 72, 0.12)'
                        : '#fef2f2',
                    borderColor: connectionStatus.success
                      ? isDark
                        ? 'rgba(16, 185, 129, 0.3)'
                        : '#a7f3d0'
                      : isDark
                        ? 'rgba(225, 29, 72, 0.3)'
                        : '#fecaca',
                  },
                ]}
              >
                <Ionicons
                  name={connectionStatus.success ? 'checkmark-circle' : 'alert-circle'}
                  size={15}
                  color={connectionStatus.success ? '#10b981' : '#dc2626'}
                />
                <Text
                  style={[
                    styles.testStatusText,
                    {
                      color: connectionStatus.success
                        ? isDark
                          ? '#6ee7b7'
                          : '#047857'
                        : isDark
                          ? '#fda4af'
                          : '#b91c1c',
                    },
                  ]}
                >
                  {connectionStatus.message}
                </Text>
              </View>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[
                  styles.testBtn,
                  { backgroundColor: colors.chipBackground },
                ]}
                onPress={() => handleTestConnection()}
                disabled={testingConnection}
              >
                {testingConnection ? (
                  <ActivityIndicator size="small" color={colors.text} />
                ) : (
                  <Text style={[styles.testBtnText, { color: colors.text }]}>Test</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: colors.primary }]}
                onPress={handleSaveSettings}
              >
                <Text style={[styles.saveBtnText, { color: colors.textOnPrimary }]}>
                  Save endpoint
                </Text>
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
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 20,
    justifyContent: 'space-between',
  },
  mainColumn: {
    width: '100%',
  },
  brandSection: {
    marginBottom: 28,
  },
  logoMark: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  heading: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.6,
    marginBottom: 6,
  },
  subheading: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 18,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  form: {
    gap: 16,
  },
  fieldBlock: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    paddingVertical: 0,
  },
  rememberOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
    marginBottom: 4,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rememberLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  submitButton: {
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  footer: {
    alignItems: 'center',
    gap: 10,
    marginTop: 28,
  },
  serverButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: '90%',
  },
  statusDotLive: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
  },
  serverButtonText: {
    fontSize: 12,
    fontWeight: '500',
  },
  versionText: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.52)',
    justifyContent: 'center',
    padding: 20,
  },
  modalSheet: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  modalCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSub: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
  },
  presetGroup: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  presetBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    gap: 4,
  },
  presetLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  presetTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  presetSub: {
    fontSize: 11,
  },
  modalInputBlock: {
    gap: 6,
    marginBottom: 14,
  },
  modalInput: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontWeight: '500',
  },
  testStatusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 14,
  },
  testStatusText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  testBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  testBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
});
