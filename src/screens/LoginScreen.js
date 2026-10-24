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
      const res = await apiRequest('/drv/api/login.php', { method: 'GET' });
      Alert.alert('Connected Successfully', 'Server connection verified! Ready to sign in.');
    } catch (e) {
      Alert.alert('Connection Result', `Server reached but returned: ${e.message}`);
    } finally {
      setTestingConnection(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Brand Banner */}
        <View style={styles.brandHeader}>
          <View style={styles.logoBadge}>
            <Ionicons name="cube" size={32} color="#ffffff" />
          </View>
          <Text style={styles.brandTitle}>DM3 System</Text>
          <View style={styles.drvBadge}>
            <Text style={styles.drvBadgeText}>DRV Mobile Delivery</Text>
          </View>
          <Text style={styles.brandSubtitle}>Rider Portal & Dispatch Navigation</Text>
        </View>

        {/* Login Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sign In to Account</Text>

          {/* Account No */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Account Number</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="business-outline" size={19} color="#64748b" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="e.g. 1"
                placeholderTextColor="#94a3b8"
                value={account}
                onChangeText={setAccount}
                autoCapitalize="none"
              />
            </View>
          </View>

          {/* Username */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Username</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="person-outline" size={19} color="#64748b" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Enter your rider username"
                placeholderTextColor="#94a3b8"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
              />
            </View>
          </View>

          {/* Password */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="lock-closed-outline" size={19} color="#64748b" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Enter password"
                placeholderTextColor="#94a3b8"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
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

          {/* Server Settings Accordion */}
          <TouchableOpacity
            style={styles.serverToggle}
            onPress={() => setShowSettings(!showSettings)}
          >
            <Ionicons name="server-outline" size={16} color="#64748b" />
            <Text style={styles.serverToggleText}>
              Server: {serverUrl}
            </Text>
            <Ionicons
              name={showSettings ? 'chevron-up' : 'chevron-down'}
              size={16}
              color="#64748b"
            />
          </TouchableOpacity>

          {showSettings && (
            <View style={styles.settingsBox}>
              <Text style={styles.settingsLabel}>Configure Backend API URL:</Text>
              <TextInput
                style={styles.settingsInput}
                value={customUrl}
                onChangeText={setCustomUrl}
                placeholder="http://192.168.1.50/drv"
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
                    <Text style={styles.testBtnText}>Test & Save</Text>
                  )}
                </TouchableOpacity>
              </View>
              <Text style={styles.settingsHint}>
                • Emulator: http://10.0.2.2/drv{'\n'}
                • Phone (Wi-Fi): http://YOUR_PC_IP/drv{'\n'}
                • Production: https://drv.dm3system.com
              </Text>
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
    padding: 24,
    justifyContent: 'center',
    minHeight: '100%',
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: '#1f4bd8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#1f4bd8',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.5,
  },
  drvBadge: {
    backgroundColor: 'rgba(31, 75, 216, 0.25)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#3b82f6',
    marginTop: 6,
    marginBottom: 4,
  },
  drvBadgeText: {
    color: '#60a5fa',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  brandSubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 2,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '750',
    color: '#0f172a',
    marginBottom: 18,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '650',
    color: '#475569',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 14.5,
    color: '#0f172a',
  },
  eyeBtn: {
    padding: 6,
  },
  loginBtn: {
    backgroundColor: '#1f4bd8',
    height: 50,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowColor: '#1f4bd8',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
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
    fontSize: 14.5,
    fontWeight: '750',
    letterSpacing: 0.5,
  },
  serverToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  serverToggleText: {
    fontSize: 11.5,
    color: '#64748b',
    flex: 1,
    marginHorizontal: 6,
  },
  settingsBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 4,
  },
  settingsLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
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
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  testBtnText: {
    color: '#1f4bd8',
    fontSize: 12,
    fontWeight: '700',
  },
  settingsHint: {
    fontSize: 10.5,
    color: '#94a3b8',
    marginTop: 8,
    lineHeight: 15,
  },
});
