import React from 'react';
import { View, Text, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import AppNavigator from './src/navigation/AppNavigator';

import { GamificationProvider } from './src/context/GamificationContext';
import CelebrationModal from './src/components/CelebrationModal';
import { UpdateProvider } from './src/context/UpdateContext';
import UpdateModal from './src/components/UpdateModal';
import { GroupRouteProvider } from './src/context/GroupRouteContext';

function MainAppShell() {
  const { colors, isDark } = useTheme();
  const { width, height } = useWindowDimensions();
  const useDesktopPhoneFrame = Platform.OS === 'web' && width >= 640 && height >= 660;

  React.useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const styleId = 'drv-web-scrollbar-fix';
      if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.innerHTML = `
          *::-webkit-scrollbar {
            display: none !important;
            width: 0 !important;
            height: 0 !important;
          }
          * {
            scrollbar-width: none !important;
            -ms-overflow-style: none !important;
          }
        `;
        document.head.appendChild(style);
      }
    }
  }, []);

  const content = (
    <SafeAreaProvider style={{ flex: 1, width: '100%', height: '100%' }}>
      <StatusBar style="light" backgroundColor={colors.primaryBanner} />
      <AppNavigator />
      <CelebrationModal />
      <UpdateModal />
    </SafeAreaProvider>
  );

  if (useDesktopPhoneFrame) {
    return (
      <View style={styles.webShell}>
        <View style={[styles.phoneFrame, { backgroundColor: colors.background, borderColor: isDark ? '#27272a' : '#1e293b' }]}>
          {/* Hardware Top Bezel & Status Bar (harmonized with Dark Blue header) */}
          <View style={[styles.statusBar, { backgroundColor: colors.primaryBanner }]}>
            <Text style={[styles.statusTime, { color: '#ffffff' }]}>9:41</Text>
            <View style={styles.dynamicIsland}>
              <View style={styles.cameraLens} />
            </View>
            <View style={styles.statusIcons}>
              <Ionicons name="cellular" size={13} color="#ffffff" />
              <Ionicons name="wifi" size={13} color="#ffffff" />
              <View style={[styles.batteryPill, { borderColor: '#ffffff' }]}>
                <View style={[styles.batteryFill, { backgroundColor: '#ffffff' }]} />
              </View>
            </View>
          </View>

          {/* App Body */}
          <View style={styles.screenBody}>
            {content}
          </View>

          {/* Modern Mobile Home Indicator */}
          <View style={[styles.homeIndicatorBar, { backgroundColor: colors.surface }]}>
            <View style={[styles.homeIndicatorPill, { backgroundColor: isDark ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.2)' }]} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.fullBleedShell, { backgroundColor: colors.background }]}>
      {content}
    </View>
  );
}

function RiderGroupShell() {
  const { user } = useAuth();
  const riderKey = user?.id ? `${user.acc_no || '1'}_${user.id}` : 'guest';
  return (
    <GroupRouteProvider riderKey={riderKey}>
      <MainAppShell />
    </GroupRouteProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <GamificationProvider>
          <UpdateProvider>
            <RiderGroupShell />
          </UpdateProvider>
        </GamificationProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  fullBleedShell: {
    flex: 1,
    width: '100%',
    height: Platform.OS === 'web' ? '100dvh' : '100%',
  },
  webShell: {
    flex: 1,
    backgroundColor: '#0c0d12',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    width: '100%',
    padding: 10,
    boxSizing: 'border-box',
    overflow: 'hidden',
  },
  phoneFrame: {
    width: '100%',
    maxWidth: 412,
    height: '100%',
    maxHeight: 760,
    backgroundColor: '#ffffff',
    overflow: 'hidden',
    borderRadius: 44,
    borderWidth: 3,
    borderColor: '#1e1f24',
    boxShadow: '0 0 0 1px rgba(255,255,255,0.06), 0 28px 70px -10px rgba(0,0,0,0.85)',
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
  },
  statusBar: {
    height: 38,
    width: '100%',
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 4,
    zIndex: 999,
  },
  statusTime: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#000000',
    letterSpacing: -0.2,
  },
  dynamicIsland: {
    width: 90,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraLens: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#111111',
    alignSelf: 'flex-end',
    marginRight: 10,
  },
  statusIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  batteryPill: {
    width: 20,
    height: 10,
    borderRadius: 3.5,
    borderWidth: 1.2,
    borderColor: '#000000',
    padding: 1,
    justifyContent: 'center',
  },
  batteryFill: {
    width: '80%',
    height: '100%',
    backgroundColor: '#000000',
    borderRadius: 1.5,
  },
  screenBody: {
    flex: 1,
    width: '100%',
    overflow: 'hidden',
  },
  homeIndicatorBar: {
    height: 16,
    width: '100%',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 2,
  },
  homeIndicatorPill: {
    width: 110,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#000000',
    opacity: 0.2,
  },
});
