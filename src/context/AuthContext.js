import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest, initServerUrl, setServerUrl, getServerUrl } from '../config/api';

const AuthContext = createContext(null);
const STORAGE_KEY_USER = '@drv_auth_user';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [serverUrl, setServerUrlState] = useState('');

  useEffect(() => {
    async function loadInitialState() {
      try {
        const url = await initServerUrl();
        setServerUrlState(url);

        const savedUserJson = await AsyncStorage.getItem(STORAGE_KEY_USER);
        if (savedUserJson) {
          const parsed = JSON.parse(savedUserJson);
          setUser(parsed);
        }
      } catch (e) {
        console.warn('Error loading auth state:', e);
      } finally {
        setIsLoading(false);
      }
    }
    loadInitialState();
  }, []);

  async function login(account, username, password) {
    try {
      const res = await apiRequest('/drv/api/login.php', {
        method: 'POST',
        body: { account, username, password },
      });

      if (res.status === 'success' && res.data) {
        const userData = {
          ...res.data,
          lastLogin: new Date().toISOString(),
        };
        setUser(userData);
        await AsyncStorage.setItem(STORAGE_KEY_USER, JSON.stringify(userData));
        return { success: true, user: userData };
      } else {
        return { success: false, message: res.message || 'Login failed.' };
      }
    } catch (err) {
      return { success: false, message: err.message || 'Unable to connect to server.' };
    }
  }

  async function logout() {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY_USER);
      setUser(null);
    } catch (e) {
      console.warn('Error clearing user session:', e);
    }
  }

  async function updateServerUrl(newUrl) {
    const clean = await setServerUrl(newUrl);
    setServerUrlState(clean);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        serverUrl,
        updateServerUrl,
        login,
        logout,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
