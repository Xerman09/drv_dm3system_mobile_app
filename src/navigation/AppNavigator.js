import React from 'react';
import { View, StyleSheet, Platform, ActivityIndicator } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import LoginScreen from '../screens/LoginScreen';
import DashboardScreen from '../screens/DashboardScreen';
import ScanScreen from '../screens/ScanScreen';
import RouteMapScreen from '../screens/RouteMapScreen';
import ReceivingScreen from '../screens/ReceivingScreen';
import ProfileScreen from '../screens/ProfileScreen';
import HistoryScreen from '../screens/HistoryScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TABS = [
  { name: 'Deliveries', label: 'Orders',  icon: 'bicycle',   iconOutline: 'bicycle-outline' },
  { name: 'History',    label: 'Waybills', icon: 'receipt',  iconOutline: 'receipt-outline' },
  { name: 'Scan',       label: 'Scan',    icon: 'qr-code',   iconOutline: 'qr-code-outline', isCenter: true },
  { name: 'RouteMap',   label: 'Map',     icon: 'navigate',  iconOutline: 'navigate-outline' },
  { name: 'Profile',    label: 'Account', icon: 'person',    iconOutline: 'person-outline' },
];

/**
 * MainBottomTabs renders a Philippine Rider Super-App dock with an elevated Dark Blue Scan button in the center.
 */
function MainTabs() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 6);

  return (
    <Tab.Navigator
      initialRouteName="Deliveries"
      screenOptions={({ route }) => {
        const tab = TABS.find(t => t.name === route.name);
        return {
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: [
            styles.tabBar,
            {
              height: 62 + bottomInset,
              paddingBottom: bottomInset,
              backgroundColor: colors.tabBar,
              borderTopColor: colors.tabBarBorder,
            },
          ],
          tabBarLabelStyle: styles.tabLabel,
          safeAreaInsets: { bottom: 0 },
          tabBarIcon: ({ focused }) => {
            if (tab.isCenter) {
              return (
                <View
                  style={[
                    styles.centerScanButton,
                    {
                      backgroundColor: focused ? colors.primary : colors.primaryBanner,
                      borderColor: colors.tabBar,
                      shadowColor: colors.primary,
                    },
                  ]}
                >
                  <Ionicons
                    name={focused ? 'qr-code' : 'qr-code-outline'}
                    size={22}
                    color="#ffffff"
                  />
                </View>
              );
            }

            return (
              <View style={styles.tabIconWrap}>
                <View
                  style={[
                    styles.tabActiveIndicator,
                    { backgroundColor: focused ? colors.primary : 'transparent' },
                  ]}
                />
                <Ionicons
                  name={focused ? tab.icon : tab.iconOutline}
                  size={21}
                  color={focused ? colors.primary : colors.muted}
                />
              </View>
            );
          },
        };
      }}
    >
      <Tab.Screen name="Deliveries" component={DashboardScreen} options={{ tabBarLabel: 'Orders' }} />
      <Tab.Screen name="History"    component={HistoryScreen}   options={{ tabBarLabel: 'Waybills' }} />
      <Tab.Screen name="Scan"       component={ScanScreen}      options={{ tabBarLabel: 'Scan' }} />
      <Tab.Screen name="RouteMap"   component={RouteMapScreen}  options={{ tabBarLabel: 'Map' }} />
      <Tab.Screen name="Profile"    component={ProfileScreen}   options={{ tabBarLabel: 'Account' }} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { isAuthenticated, isLoading } = useAuth();
  const { colors } = useTheme();

  if (isLoading) {
    return (
      <View style={[styles.loader, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isAuthenticated ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : (
          <>
            <Stack.Screen name="Main" component={MainTabs} />
            <Stack.Screen
              name="Receiving"
              component={ReceivingScreen}
              options={{ animation: 'slide_from_bottom' }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  tabBar: {
    borderTopWidth: 1,
    overflow: 'visible',
    elevation: 10,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
  },
  tabIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    paddingTop: 4,
  },
  tabActiveIndicator: {
    position: 'absolute',
    top: -6,
    width: 22,
    height: 2.5,
    borderRadius: 1.5,
  },
  centerScanButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -16,
    borderWidth: 3.5,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 2,
    letterSpacing: 0.1,
  },
});
