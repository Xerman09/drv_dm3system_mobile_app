import AsyncStorage from '@react-native-async-storage/async-storage';

// Default server URL pointing to live production system
export const DEFAULT_SERVER_URL = 'https://drv.dm3system.com';

const STORAGE_KEY_BASE_URL = '@drv_server_url';
const STORAGE_KEY_USER = '@drv_user_data';

let currentBaseUrl = DEFAULT_SERVER_URL;

export async function initServerUrl() {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY_BASE_URL);
    if (saved && !saved.includes('localhost') && !saved.includes('127.0.0.1') && !saved.includes('10.0.2.2')) {
      currentBaseUrl = saved.replace(/\/+$/, '');
    } else {
      currentBaseUrl = DEFAULT_SERVER_URL;
      await AsyncStorage.setItem(STORAGE_KEY_BASE_URL, DEFAULT_SERVER_URL);
    }
  } catch (e) {
    console.warn('Failed to load server URL from storage:', e);
  }
  return currentBaseUrl;
}

export async function setServerUrl(url) {
  let clean = (url || '').trim().replace(/\/+$/, '');
  if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
    clean = 'https://' + clean;
  }
  currentBaseUrl = clean;
  await AsyncStorage.setItem(STORAGE_KEY_BASE_URL, clean);
  return clean;
}

export function getServerUrl() {
  return currentBaseUrl;
}

export async function apiRequest(endpoint, options = {}) {
  const base = getServerUrl();
  let cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  // Smart path normalization:
  // If base is production and endpoint starts with /drv/api/, convert to /api/
  if (base.includes('drv.dm3system.com')) {
    if (cleanEndpoint.startsWith('/drv/api/')) {
      cleanEndpoint = cleanEndpoint.substring(4);
    }
  } else if (base.includes('localhost')) {
    // If local XAMPP Apache has drv/drv structure
    if (!base.includes('/drv/drv') && cleanEndpoint.startsWith('/api/')) {
      cleanEndpoint = `/drv${cleanEndpoint}`;
    }
  }

  const url = `${base}${cleanEndpoint}`;

  const defaultHeaders = {
    'Accept': 'application/json',
  };

  const isFormData = options.body instanceof FormData;
  if (!isFormData) {
    defaultHeaders['Content-Type'] = 'application/json';
  }

  const config = {
    ...options,
    headers: {
      ...defaultHeaders,
      ...(options.headers || {}),
    },
  };

  if (options.body && typeof options.body === 'object' && !isFormData) {
    config.body = JSON.stringify(options.body);
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), options.timeout || 15000);
    config.signal = controller.signal;

    const response = await fetch(url, config);
    clearTimeout(timeoutId);

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`Server returned non-JSON response (${response.status}): ${text.substring(0, 120)}`);
    }

    return data;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(`Request timeout connecting to ${url}`);
    }
    throw new Error(err.message || 'Network connection failed.');
  }
}
