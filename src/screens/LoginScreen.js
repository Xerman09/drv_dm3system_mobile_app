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

/**
 * LoginScreen styled after Philippine Rider Super-Apps (GrabExpress / Lalamove / J&T Express)
 * featuring a Dark Blue hero banner and elevated partner rider sign-in sheet.
 */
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
      setErrorMessage('Enter your Hub ID, rider username, and password.');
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

  const inputBg = isDark ? '#16223b' : '#f8fafc';
  const inputBorder = isDark ? '#1e293b' : '#cbd5e1';

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.primaryBanner }]} edges={['top']}>
      <KeyboardAvoidingView
        style={[styles.keyboardView, { backgroundColor: colors.background }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Dark Blue Super-App Hero Header */}
          <View style={[styles.heroBanner, { backgroundColor: colors.primaryBanner }]}>
            <View style={styles.heroTopRow}>
              <View style={styles.brandBadge}>
                <View style={[styles.logoIconBox, { backgroundColor: '#3b82f6' }]}>
                  <Ionicons name="bicycle" size={18} color="#ffffff" />
                </View>
                <View>
                  <Text style={styles.brandTitle}>DRV EXPRESS</Text>
                  <Text style={styles.brandTagline}>PARTNER DRIVER PORTAL</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.serverChip}
                onPress={() => setSettingsVisible(true)}
                activeOpacity={0.75}
              >
                <View style={styles.statusDotLive} />
                <Text style={styles.serverChipText} numberOfLines={1}>
                  {displayHost}
                </Text>
                <Ionicons name="settings-outline" size={12} color="#93c5fd" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Elevated Login Card Sheet */}
          <View style={styles.cardWrapper}>
            <View
              style={[
                styles.loginCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.cardBorder,
                },
              ]}
            >
              <View style={styles.cardHeaderRow}>
                <View>
                  <Text style={[styles.cardTitle, { color: colors.text }]}>Rider Sign In</Text>
                  <Text style={[styles.cardSubtitle, { color: colors.subtext }]}>
                    Enter your assigned dispatch credentials
                  </Text>
                </View>
                <View style={[styles.shieldBadge, { backgroundColor: colors.tint }]}>
                  <Ionicons name="shield-checkmark" size={18} color={colors.primary} />
                </View>
              </View>

              {/* Error Banner */}
              {!!errorMessage && (
                <View
                  style={[
                    styles.errorBanner,
                    {
                      backgroundColor: isDark ? 'rgba(225, 29, 72, 0.14)' : '#fef2f2',
                      borderColor: isDark ? 'rgba(225, 29, 72, 0.35)' : '#fecaca',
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

              {/* Form Fields */}
              <View style={styles.form}>
                <View style={styles.fieldBlock}>
                  <Text style={[styles.fieldLabel, { color: colors.text }]}>Hub / Account No.</Text>
                  <View
                    style={[
                      styles.inputContainer,
                      {
                        backgroundColor: inputBg,
                        borderColor: focusedField === 'account' ? colors.primary : inputBorder,
                      },
                    ]}
                  >
                    <Ionicons
                      name="business-outline"
                      size={17}
                      color={focusedField === 'account' ? colors.primary : colors.subtext}
                    />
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
                  <Text style={[styles.fieldLabel, { color: colors.text }]}>Rider ID / Username</Text>
                  <View
                    style={[
                      styles.inputContainer,
                      {
                        backgroundColor: inputBg,
                        borderColor: focusedField === 'username' ? colors.primary : inputBorder,
                      },
                    ]}
                  >
                    <Ionicons
                      name="person-outline"
                      size={17}
                      color={focusedField === 'username' ? colors.primary : colors.subtext}
                    />
                    <TextInput
                      style={[styles.input, { color: colors.text }]}
                      placeholder="Enter rider username"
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
                    <Ionicons
                      name="lock-closed-outline"
                      size={17}
                      color={focusedField === 'password' ? colors.primary : colors.subtext}
                    />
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
                    Keep my Rider ID remembered on this device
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
                        Connecting Dispatch...
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.loadingRow}>
                      <Text style={[styles.submitButtonText, { color: colors.textOnPrimary }]}>
                        Start Rider Shift
                      </Text>
                      <Ionicons name="arrow-forward" size={17} color={colors.textOnPrimary} />
                    </View>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={[styles.versionText, { color: colors.muted }]}>
              DRV Express Partner App · v{currentVersion}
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
              <Text style={[styles.modalTitle, { color: colors.text }]}>Dispatch Server Endpoint</Text>
              <TouchableOpacity
                onPress={() => setSettingsVisible(false)}
                style={[styles.modalCloseBtn, { backgroundColor: colors.chipBackground }]}
              >
                <Ionicons name="close" size={16} color={colors.subtext} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalSub, { color: colors.subtext }]}>
              Choose the DRV logistics server host for syncing waybills and proof of delivery.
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
                  styles.modalTextInput,
                  {
                    backgroundColor: inputBg,
                    color: colors.text,
                    borderColor: inputBorder,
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
                  styles.statusBanner,
                  {
                    backgroundColor: connectionStatus.success
                      ? isDark
                        ? 'rgba(16, 185, 129, 0.14)'
                        : '#ecfdf5'
                      : isDark
                        ? 'rgba(225, 29, 72, 0.14)'
                        : '#fef2f2',
                    borderColor: connectionStatus.success
                      ? isDark
                        ? 'rgba(16, 185, 129, 0.35)'
                        : '#a7f3d0'
                      : isDark
                        ? 'rgba(225, 29, 72, 0.35)'
                        : '#fecaca',
                  },
                ]}
              >
                <Ionicons
                  name={connectionStatus.success ? 'checkmark-circle' : 'alert-circle'}
                  size={15}
                  color={connectionStatus.success ? '#10b981' : '#e11d48'}
                />
                <Text
                  style={[
                    styles.statusBannerText,
                    {
                      color: connectionStatus.success
                        ? isDark
                          ? '#6ee7b7'
                          : '#065f46'
                        : isDark
                          ? '#fda4af'
                          : '#9f1239',
                    },
                  ]}
                >
                  {connectionStatus.message}
                </Text>
              </View>
            )}

            <View style={styles.modalFooterActions}>
              <TouchableOpacity
                style={[
                  styles.testConnectionBtn,
                  {
                    backgroundColor: colors.chipBackground,
                    borderColor: colors.cardBorder,
                  },
                ]}
                onPress={() => handleTestConnection(customUrl)}
                disabled={testingConnection}
              >
                {testingConnection ? (
                  <ActivityIndicator size="small" color={colors.text} />
                ) : (
                  <Text style={[styles.testConnectionText, { color: colors.text }]}>
                    Test connection
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveSettingsBtn, { backgroundColor: colors.primary }]}
                onPress={handleSaveSettings}
              >
                <Text style={[styles.saveSettingsText, { color: colors.textOnPrimary }]}>
                  Save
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
    paddingBottom: 28,
  },
  heroBanner: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 46,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  brandTagline: {
    color: '#93c5fd',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  serverChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    maxWidth: 165,
  },
  serverChipText: {
    color: '#e2e8f0',
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  statusDotLive: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10b981',
  },
  heroTextSection: {
    marginBottom: 16,
  },
  heroHeading: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  heroSubheading: {
    color: '#cbd5e1',
    fontSize: 13.5,
    lineHeight: 19,
  },
  featurePillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  featurePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.2)',
  },
  featurePillText: {
    color: '#e2e8f0',
    fontSize: 11,
    fontWeight: '600',
  },
  cardWrapper: {
    paddingHorizontal: 16,
    marginTop: -24,
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  loginCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 5,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  cardTitle: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  cardSubtitle: {
    fontSize: 12.5,
    marginTop: 2,
    fontWeight: '500',
  },
  shieldBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  form: {
    gap: 14,
  },
  fieldBlock: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 13,
    gap: 9,
  },
  input: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
    paddingVertical: 0,
  },
  rememberOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 2,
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
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    shadowColor: '#1e40af',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footer: {
    marginTop: 22,
    alignItems: 'center',
  },
  versionText: {
    fontSize: 12,
    fontWeight: '600',
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 13, 25, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalSheet: {
    width: '100%',
    maxWidth: 400,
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
    fontWeight: '800',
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
    gap: 8,
    marginBottom: 16,
  },
  presetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 1,
  },
  presetLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  presetTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  presetSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  modalInputBlock: {
    gap: 6,
    marginBottom: 14,
  },
  modalTextInput: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontWeight: '600',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 14,
  },
  statusBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
  },
  modalFooterActions: {
    flexDirection: 'row',
    gap: 10,
  },
  testConnectionBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  testConnectionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  saveSettingsBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveSettingsText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
