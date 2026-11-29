import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AppState, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import appConfig from '../../app.json';
import { getServerUrl, DEFAULT_SERVER_URL } from '../config/api';

const GITHUB_OWNER = 'Xerman09';
const GITHUB_REPO = 'drv_dm3system_mobile_app';
const GITHUB_RELEASES_API = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
const GITHUB_RAW_APP_JSON = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/main/app.json`;
const GITHUB_RELEASES_PAGE = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases`;

const STORAGE_KEY_SKIPPED_VERSION = '@drv_skipped_update_version';
const STORAGE_KEY_LAST_CHECKED = '@drv_last_update_check';

// Minimum interval between automatic background checks (30 minutes)
const AUTO_CHECK_COOLDOWN_MS = 30 * 60 * 1000;

const CURRENT_VERSION = appConfig?.expo?.version || '1.0.0';
const CURRENT_VERSION_CODE = Number(appConfig?.expo?.android?.versionCode || 1);

const UpdateContext = createContext(null);

/**
 * Normalizes a version tag such as "v1.2.3-beta" into [1, 2, 3].
 * @param {string} version
 * @returns {number[]}
 */
function parseSemver(version) {
  const cleaned = String(version || '0.0.0')
    .trim()
    .replace(/^v/i, '')
    .split('-')[0];
  return cleaned.split('.').map((part) => {
    const n = parseInt(part, 10);
    return Number.isNaN(n) ? 0 : n;
  });
}

/**
 * Compares two semantic version strings.
 * @param {string} remoteVersion
 * @param {string} localVersion
 * @returns {number} 1 if remote > local, -1 if remote < local, 0 if equal
 */
export function compareSemver(remoteVersion, localVersion) {
  const r = parseSemver(remoteVersion);
  const l = parseSemver(localVersion);
  const len = Math.max(r.length, l.length, 3);
  for (let i = 0; i < len; i += 1) {
    const rv = r[i] || 0;
    const lv = l[i] || 0;
    if (rv > lv) return 1;
    if (rv < lv) return -1;
  }
  return 0;
}

/**
 * Fetches latest version metadata from GitHub Releases, falling back to
 * main branch app.json if no GitHub Release has been published yet.
 * @returns {Promise<{
 *   version: string,
 *   versionCode: number | null,
 *   title: string,
 *   notes: string,
 *   downloadUrl: string,
 *   releaseUrl: string,
 *   publishedAt: string | null,
 *   isDirectApk: boolean,
 *   source: 'github-release' | 'github-main'
 * }>}
 */
async function fetchLatestReleaseInfo() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    // 0. Primary DRV Server Endpoint (supports private GitHub repos & hosted APKs cleanly)
    try {
      const base = (getServerUrl() || DEFAULT_SERVER_URL).replace(/\/+$/, '');
      const apkEndpoint =
        base.includes('localhost') && !base.includes('/drv/drv')
          ? `${base}/drv/download_apk.php`
          : `${base}/download_apk.php`;

      const drvRes = await fetch(`${apkEndpoint}?info=1`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      if (drvRes.ok) {
        const info = await drvRes.json();
        if (info && info.status === 'success' && info.version) {
          return {
            version: String(info.version).replace(/^v/i, '').trim() || CURRENT_VERSION,
            versionCode: info.versionCode ? Number(info.versionCode) : null,
            title: info.title || `DRV Delivery v${info.version}`,
            notes: (info.notes || '').trim(),
            downloadUrl: info.downloadUrl || apkEndpoint,
            releaseUrl: info.downloadUrl || apkEndpoint,
            publishedAt: info.publishedAt || null,
            isDirectApk: Boolean(info.available),
            source: 'drv-server',
          };
        }
      }
    } catch {
      // Fall through to GitHub Releases check if server has not deployed download_apk.php yet
    }

    // 1. Secondary source: GitHub Releases API
    const releaseRes = await fetch(GITHUB_RELEASES_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });

    if (releaseRes.ok) {
      const release = await releaseRes.json();
      const tagVersion = String(release.tag_name || '').replace(/^v/i, '').trim();
      const assets = Array.isArray(release.assets) ? release.assets : [];
      const apkAsset = assets.find((a) =>
        typeof a?.name === 'string' && a.name.toLowerCase().endsWith('.apk')
      );

      return {
        version: tagVersion || CURRENT_VERSION,
        versionCode: null,
        title: release.name || `DRV Delivery v${tagVersion}`,
        notes: (release.body || '').trim(),
        downloadUrl: apkAsset?.browser_download_url || release.html_url || GITHUB_RELEASES_PAGE,
        releaseUrl: release.html_url || GITHUB_RELEASES_PAGE,
        publishedAt: release.published_at || null,
        isDirectApk: Boolean(apkAsset?.browser_download_url),
        source: 'github-release',
      };
    }

    // 2. Fallback source: app.json on GitHub main branch (when no Release exists yet)
    if (releaseRes.status === 404) {
      const rawRes = await fetch(`${GITHUB_RAW_APP_JSON}?t=${Date.now()}`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      if (!rawRes.ok) {
        throw new Error(`Unable to check updates (HTTP ${rawRes.status}).`);
      }

      const remoteConfig = await rawRes.json();
      const remoteVersion = remoteConfig?.expo?.version || CURRENT_VERSION;
      const remoteVersionCode = Number(remoteConfig?.expo?.android?.versionCode || 0) || null;

      return {
        version: remoteVersion,
        versionCode: remoteVersionCode,
        title: `DRV Delivery v${remoteVersion}`,
        notes: 'A newer version of DRV Delivery is available on GitHub.',
        downloadUrl: GITHUB_RELEASES_PAGE,
        releaseUrl: GITHUB_RELEASES_PAGE,
        publishedAt: null,
        isDirectApk: false,
        source: 'github-main',
      };
    }

    throw new Error(`Update server responded with HTTP ${releaseRes.status}.`);
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Update check timed out. Please check your internet connection.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Provides app update checking state, automatic launch/foreground checks,
 * manual check trigger for Settings, and update popup visibility control.
 */
export function UpdateProvider({ children }) {
  const [checking, setChecking] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateInfo, setUpdateInfo] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState(null);
  const [checkError, setCheckError] = useState(null);

  const lastAutoCheckRef = useRef(0);
  const checkingRef = useRef(false);

  // Hydrate last check timestamp on mount
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY_LAST_CHECKED)
      .then((ts) => {
        if (ts) setLastCheckedAt(ts);
      })
      .catch(() => {});
  }, []);

  /**
   * Checks GitHub for a newer version of DRV Delivery.
   * @param {{ manual?: boolean }} [options]
   * @returns {Promise<{ status: 'update-available' | 'up-to-date' | 'error' | 'busy', updateInfo?: object, error?: string }>}
   */
  const checkForUpdates = useCallback(async ({ manual = false } = {}) => {
    if (checkingRef.current) {
      return { status: 'busy' };
    }

    checkingRef.current = true;
    setChecking(true);
    setCheckError(null);

    try {
      const latest = await fetchLatestReleaseInfo();
      const nowIso = new Date().toISOString();
      setLastCheckedAt(nowIso);
      AsyncStorage.setItem(STORAGE_KEY_LAST_CHECKED, nowIso).catch(() => {});

      const semverDiff = compareSemver(latest.version, CURRENT_VERSION);
      const codeDiff =
        latest.versionCode != null && latest.versionCode > CURRENT_VERSION_CODE;
      const hasNewerVersion = semverDiff > 0 || (semverDiff === 0 && codeDiff);

      if (hasNewerVersion) {
        setUpdateAvailable(true);
        setUpdateInfo(latest);

        if (manual) {
          setModalVisible(true);
        } else {
          const skippedVersion = await AsyncStorage.getItem(STORAGE_KEY_SKIPPED_VERSION).catch(
            () => null
          );
          if (skippedVersion !== latest.version) {
            setModalVisible(true);
          }
        }

        return { status: 'update-available', updateInfo: latest };
      }

      setUpdateAvailable(false);
      setUpdateInfo(null);
      return { status: 'up-to-date' };
    } catch (err) {
      const message = err?.message || 'Failed to check for updates.';
      setCheckError(message);
      return { status: 'error', error: message };
    } finally {
      checkingRef.current = false;
      setChecking(false);
    }
  }, []);

  // Automatic update check on app launch & when returning to foreground (throttled)
  useEffect(() => {
    const runAutoCheck = () => {
      const now = Date.now();
      if (now - lastAutoCheckRef.current < AUTO_CHECK_COOLDOWN_MS) return;
      lastAutoCheckRef.current = now;
      checkForUpdates({ manual: false });
    };

    const timer = setTimeout(runAutoCheck, 2000);

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        runAutoCheck();
      }
    });

    return () => {
      clearTimeout(timer);
      sub?.remove?.();
    };
  }, [checkForUpdates]);

  const openUpdateModal = useCallback(() => {
    if (updateInfo) {
      setModalVisible(true);
    }
  }, [updateInfo]);

  const dismissModal = useCallback(() => {
    setModalVisible(false);
  }, []);

  const skipVersion = useCallback(async (version) => {
    if (version) {
      await AsyncStorage.setItem(STORAGE_KEY_SKIPPED_VERSION, String(version)).catch(() => {});
    }
    setModalVisible(false);
  }, []);

  const downloadUpdate = useCallback(async () => {
    const targetUrl = updateInfo?.downloadUrl || GITHUB_RELEASES_PAGE;
    setModalVisible(false);
    try {
      await Linking.openURL(targetUrl);
    } catch (err) {
      console.warn('Failed to open update URL:', err);
    }
  }, [updateInfo]);

  return (
    <UpdateContext.Provider
      value={{
        currentVersion: CURRENT_VERSION,
        currentVersionCode: CURRENT_VERSION_CODE,
        checking,
        updateAvailable,
        updateInfo,
        modalVisible,
        lastCheckedAt,
        checkError,
        checkForUpdates,
        openUpdateModal,
        dismissModal,
        skipVersion,
        downloadUpdate,
      }}
    >
      {children}
    </UpdateContext.Provider>
  );
}

/**
 * Hook to access app update state and actions from any screen or component.
 */
export function useUpdate() {
  const ctx = useContext(UpdateContext);
  if (!ctx) {
    throw new Error('useUpdate must be used within an UpdateProvider');
  }
  return ctx;
}
