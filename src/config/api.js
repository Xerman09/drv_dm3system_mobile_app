import AsyncStorage from '@react-native-async-storage/async-storage';

// Default server URL. For Android Emulator: 10.0.2.2 points to host machine localhost.
// For physical phone via Wi-Fi: change to your computer's local IP (e.g. http://192.168.1.50/drv)
export const DEFAULT_SERVER_URL = 'http://10.0.2.2/drv';

const STORAGE_KEY_BASE_URL = '@drv_server_url';
const STORAGE_KEY_USER = '@drv_user_data';

let currentBaseUrl = DEFAULT_SERVER_URL;

export async function initServerUrl() {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY_BASE_URL);
    if (saved) {
      currentBaseUrl = saved.replace(/\/+$/, '');
    }
  } catch (e) {
    console.warn('Failed to load server URL from storage:', e);
  }
  return currentBaseUrl;
}

export async function setServerUrl(url) {
  let clean = (url || '').trim().replace(/\/+$/, '');
  if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
    clean = 'http://' + clean;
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
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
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
