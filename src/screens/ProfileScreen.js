import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../config/api';

export default function ProfileScreen() {
  const { user, logout, serverUrl, updateServerUrl } = useAuth();
  const [editingUrl, setEditingUrl] = useState(false);
  const [newUrl, setNewUrl] = useState(serverUrl);
  const [testing, setTesting] = useState(false);

  async function handleSaveUrl() {
    if (!newUrl.trim()) return;
    setTesting(true);
    try {
      await updateServerUrl(newUrl.trim());
      await apiRequest('/api/login.php', { method: 'GET' });
      Alert.alert('Success', 'Server URL updated and verified!');
      setEditingUrl(false);
    } catch (e) {
      Alert.alert('Notice', `Server URL saved. Response: ${e.message}`);
      setEditingUrl(false);
    } finally {
      setTesting(false);
    }
  }

  function handleLogout() {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of DRV Delivery?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: logout },
    ]);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Profile Header Card */}
      <View style={styles.profileCard}>
        <View style={styles.avatarWrap}>
          <Text style={styles.avatarLetter}>
            {(user?.username || 'R').charAt(0).toUpperCase()}
          </Text>
          <View style={styles.activeDotBadge} />
        </View>

        <Text style={styles.profileName}>{user?.username || 'Delivery Rider'}</Text>
        <Text style={styles.profileRole}>Rider ID: #{user?.id || '—'}</Text>

        <View style={styles.dutyPill}>
          <View style={styles.dutyDot} />
          <Text style={styles.dutyText}>Active On Route · Online</Text>
        </View>

        <View style={styles.businessBadge}>
          <Ionicons name="business" size={13} color="#1f4bd8" />
          <Text style={styles.businessBadgeText}>
            {user?.business_name || 'DM3 System'} (Acc #{user?.acc_no || user?.account})
          </Text>
        </View>
      </View>

      {/* Account Details Group */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Account Details</Text>

        <View style={styles.detailRow}>
          <View style={styles.detailLeft}>
            <Ionicons name="person-outline" size={17} color="#64748b" />
            <Text style={styles.detailLabel}>Username</Text>
          </View>
          <Text style={styles.detailValue}>{user?.username || '—'}</Text>
        </View>

        <View style={styles.detailRow}>
          <View style={styles.detailLeft}>
            <Ionicons name="card-outline" size={17} color="#64748b" />
            <Text style={styles.detailLabel}>Account Number</Text>
          </View>
          <Text style={styles.detailValue}>{user?.acc_no || user?.account || '1'}</Text>
        </View>

        <View style={styles.detailRow}>
          <View style={styles.detailLeft}>
            <Ionicons name="shield-checkmark-outline" size={17} color="#64748b" />
            <Text style={styles.detailLabel}>Assigned Role</Text>
          </View>
          <Text style={styles.detailValue}>{user?.role || 'Delivery Rider'}</Text>
        </View>
      </View>

      {/* Server & API Settings */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Backend Connection</Text>
          {!editingUrl ? (
            <TouchableOpacity onPress={() => setEditingUrl(true)}>
              <Text style={styles.editBtnText}>Edit URL</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {!editingUrl ? (
          <View style={styles.urlDisplayRow}>
            <Ionicons name="cloud-done-outline" size={18} color="#059669" />
            <Text style={styles.urlDisplayText} numberOfLines={1}>
              {serverUrl}
            </Text>
          </View>
        ) : (
          <View style={styles.editUrlBox}>
            <TextInput
              style={styles.urlInput}
              value={newUrl}
              onChangeText={setNewUrl}
              placeholder="https://drv.dm3system.com"
              placeholderTextColor="#94a3b8"
              autoCapitalize="none"
            />
            <View style={styles.urlActionsRow}>
              <TouchableOpacity
                style={styles.btnCancelEdit}
                onPress={() => {
                  setNewUrl(serverUrl);
                  setEditingUrl(false);
                }}
              >
                <Text style={styles.btnCancelEditText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.btnSaveUrl}
                onPress={handleSaveUrl}
                disabled={testing}
              >
                {testing ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.btnSaveUrlText}>Save & Test</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {/* APK & App Info */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Mobile App Info</Text>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Application</Text>
          <Text style={styles.detailValue}>DRV Delivery Mobile</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Version</Text>
          <Text style={styles.detailValue}>1.0.0 (Release APK)</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Engine</Text>
          <Text style={styles.detailValue}>React Native / Expo SDK 58</Text>
        </View>
      </View>

      {/* Logout Action */}
      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={18} color="#dc2626" />
        <Text style={styles.logoutBtnText}>Sign Out of Rider Account</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  content: {
    padding: 18,
    gap: 16,
    paddingBottom: 40,
  },
  profileCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 4,
  },
  avatarWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#1f4bd8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    shadowColor: '#1f4bd8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
    position: 'relative',
  },
  activeDotBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#10b981',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  avatarLetter: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ffffff',
  },
  profileName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  profileRole: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '650',
    marginTop: 2,
    marginBottom: 6,
  },
  dutyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
  },
  dutyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
  },
  dutyText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#047857',
  },
  businessBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  businessBadgeText: {
    color: '#1f4bd8',
    fontSize: 12,
    fontWeight: '700',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 10,
  },
  editBtnText: {
    fontSize: 12.5,
    fontWeight: '750',
    color: '#1f4bd8',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  detailLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailLabel: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  urlDisplayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  urlDisplayText: {
    fontSize: 13,
    fontWeight: '650',
    color: '#334155',
    flex: 1,
  },
  editUrlBox: {
    gap: 10,
  },
  urlInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13.5,
    color: '#0f172a',
  },
  urlActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  btnCancelEdit: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  btnCancelEditText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748b',
  },
  btnSaveUrl: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1f4bd8',
  },
  btnSaveUrlText: {
    fontSize: 12.5,
    fontWeight: '750',
    color: '#ffffff',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    height: 48,
    marginTop: 6,
  },
  logoutBtnText: {
    color: '#dc2626',
    fontSize: 14,
    fontWeight: '750',
  },
});
