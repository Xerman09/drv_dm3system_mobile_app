import React, { useState } from 'react';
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../config/api';

export default function LoginScreen() {
  const { login, serverUrl, updateServerUrl } = useAuth();

  const [account, setAccount] = useState('1');
  const [username, setUsername] = useState('rider');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Focus states
  const [focusedField, setFocusedField] = useState(null);

  // Server settings toggle
  const [showSettings, setShowSettings] = useState(false);
  const [customUrl, setCustomUrl] = useState(serverUrl);
  const [testingConnection, setTestingConnection] = useState(false);

  async function handleLogin() {
    if (!account.trim() || !username.trim() || !password) {
      Alert.alert('Required Fields', 'Please enter your Account Number, Username, and Password.');
      return;
    }

    setLoading(true);
    const result = await login(account.trim(), username.trim(), password);
    setLoading(false);

    if (!result.success) {
      Alert.alert('Sign In Failed', result.message || 'Please check your credentials.');
    }
  }

  async function handleTestConnection() {
    setTestingConnection(true);
    try {
      await updateServerUrl(customUrl);
      const res = await apiRequest('/api/login.php', { method: 'GET' });
      Alert.alert('Connection Verified ✅', 'Server reached successfully! Ready to sign in.');
    } catch (e) {
      Alert.alert('Connection Result', `Server response: ${e.message}`);
    } finally {
      setTestingConnection(false);
    }
  }

  function fillDemo() {
    setAccount('1');
    setUsername('rider');
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Brand Hero Header */}
        <View style={styles.brandHeader}>
          <View style={styles.logoHalo}>
            <View style={styles.logoBadge}>
              <Ionicons name="cube" size={34} color="#ffffff" />
            </View>
          </View>

          <Text style={styles.brandTitle}>DM3 System</Text>
          <View style={styles.drvBadge}>
            <View style={styles.dotPulse} />
            <Text style={styles.drvBadgeText}>DRV Mobile Portal</Text>
          </View>
          <Text style={styles.brandSubtitle}>Rider Dispatch & Route Navigation</Text>
        </View>

        {/* Elevated Login Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Sign In</Text>
            <TouchableOpacity style={styles.demoFillBtn} onPress={fillDemo}>
              <Ionicons name="flash-outline" size={13} color="#1f4bd8" />
              <Text style={styles.demoFillText}>Fill Rider</Text>
            </TouchableOpacity>
          </View>

          {/* Account Number */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Account Number</Text>
            <View
              style={[
                styles.inputWrapper,
                focusedField === 'account' && styles.inputWrapperFocused,
              ]}
            >
              <Ionicons
                name="business-outline"
                size={18}
                color={focusedField === 'account' ? '#1f4bd8' : '#64748b'}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="e.g. 1"
                placeholderTextColor="#94a3b8"
                value={account}
                onChangeText={setAccount}
                onFocus={() => setFocusedField('account')}
                onBlur={() => setFocusedField(null)}
                autoCapitalize="none"
              />
            </View>
          </View>

          {/* Username */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Username</Text>
            <View
              style={[
                styles.inputWrapper,
                focusedField === 'username' && styles.inputWrapperFocused,
              ]}
            >
              <Ionicons
                name="person-outline"
                size={18}
                color={focusedField === 'username' ? '#1f4bd8' : '#64748b'}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Enter rider username"
                placeholderTextColor="#94a3b8"
                value={username}
                onChangeText={setUsername}
                onFocus={() => setFocusedField('username')}
                onBlur={() => setFocusedField(null)}
                autoCapitalize="none"
              />
            </View>
          </View>

          {/* Password */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password</Text>
            <View
              style={[
                styles.inputWrapper,
                focusedField === 'password' && styles.inputWrapperFocused,
              ]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={18}
                color={focusedField === 'password' ? '#1f4bd8' : '#64748b'}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Enter password"
                placeholderTextColor="#94a3b8"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={19}
                  color="#64748b"
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[styles.loginBtn, loading && styles.loginBtnDisabled]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Text style={styles.loginBtnText}>SIGN IN AS RIDER</Text>
                <Ionicons name="arrow-forward" size={18} color="#ffffff" />
              </>
            )}
          </TouchableOpacity>

          {/* Active Server Pill */}
          <TouchableOpacity
            style={styles.serverPillBar}
            onPress={() => setShowSettings(!showSettings)}
          >
            <View style={styles.serverPillLeft}>
              <View style={styles.greenPulseDot} />
              <Ionicons name="globe-outline" size={14} color="#64748b" />
              <Text style={styles.serverPillText} numberOfLines={1}>
                {serverUrl || 'https://drv.dm3system.com'}
              </Text>
            </View>
            <Ionicons
              name={showSettings ? 'chevron-up' : 'settings-outline'}
              size={15}
              color="#64748b"
            />
          </TouchableOpacity>

          {/* Server Config Accordion */}
          {showSettings && (
            <View style={styles.settingsBox}>
              <Text style={styles.settingsLabel}>Backend API Endpoint</Text>
              <TextInput
                style={styles.settingsInput}
                value={customUrl}
                onChangeText={setCustomUrl}
                placeholder="https://drv.dm3system.com"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
              />
              <View style={styles.settingsActions}>
                <TouchableOpacity
                  style={styles.testBtn}
                  onPress={handleTestConnection}
                  disabled={testingConnection}
                >
                  {testingConnection ? (
                    <ActivityIndicator size="small" color="#1f4bd8" />
                  ) : (
                    <Text style={styles.testBtnText}>Test & Save Endpoint</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  scrollContent: {
    padding: 22,
    justifyContent: 'center',
    minHeight: '100%',
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoHalo: {
    padding: 6,
    borderRadius: 28,
    backgroundColor: 'rgba(31, 75, 216, 0.2)',
    marginBottom: 10,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: '#1f4bd8',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1f4bd8',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 8,
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: '850',
    color: '#ffffff',
    letterSpacing: -0.5,
  },
  drvBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(31, 75, 216, 0.25)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#3b82f6',
    marginTop: 6,
    marginBottom: 4,
  },
  dotPulse: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#38bdf8',
  },
  drvBadgeText: {
    color: '#93c5fd',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  brandSubtitle: {
    fontSize: 12.5,
    color: '#94a3b8',
    marginTop: 2,
    fontWeight: '500',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 22,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  demoFillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  demoFillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#1f4bd8',
  },
  inputGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    transition: 'border-color 0.15s ease',
  },
  inputWrapperFocused: {
    borderColor: '#1f4bd8',
    backgroundColor: '#ffffff',
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '600',
  },
  eyeBtn: {
    padding: 6,
  },
  loginBtn: {
    backgroundColor: '#1f4bd8',
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    shadowColor: '#1f4bd8',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
    gap: 8,
  },
  loginBtnDisabled: {
    backgroundColor: '#94a3b8',
    shadowOpacity: 0,
    elevation: 0,
  },
  loginBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  serverPillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 16,
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  serverPillLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  greenPulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
  },
  serverPillText: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '600',
    flex: 1,
  },
  settingsBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 10,
  },
  settingsLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  settingsInput: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 12.5,
    color: '#0f172a',
  },
  settingsActions: {
    marginTop: 8,
    alignItems: 'flex-end',
  },
  testBtn: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  testBtnText: {
    color: '#1f4bd8',
    fontSize: 12,
    fontWeight: '700',
  },
});
