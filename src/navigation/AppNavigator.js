import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator } from 'react-native';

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
  { name: 'Deliveries', label: 'Deliveries', icon: 'cube', iconOutline: 'cube-outline' },
  { name: 'History',    label: 'History',    icon: 'time', iconOutline: 'time-outline' },
  { name: 'Scan',       label: 'Scan',       icon: 'barcode', iconOutline: 'barcode-outline' },
  { name: 'RouteMap',   label: 'Map',        icon: 'map', iconOutline: 'map-outline' },
  { name: 'Profile',    label: 'Profile',    icon: 'person', iconOutline: 'person-outline' },
];

function MainTabs() {
  const { colors } = useTheme();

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
              backgroundColor: colors.tabBar,
              borderTopColor: colors.tabBarBorder,
            },
          ],
          tabBarLabelStyle: styles.tabLabel,
          safeAreaInsets: { bottom: 8 },
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? tab.icon : tab.iconOutline}
              size={19}
              color={focused ? colors.primary : colors.muted}
            />
          ),
        };
      }}
    >
      <Tab.Screen name="Deliveries" component={DashboardScreen} options={{ tabBarLabel: 'Deliveries' }} />
      <Tab.Screen name="History"    component={HistoryScreen}   options={{ tabBarLabel: 'History' }} />
      <Tab.Screen name="Scan"       component={ScanScreen}      options={{ tabBarLabel: 'Scan' }} />
      <Tab.Screen name="RouteMap"   component={RouteMapScreen}  options={{ tabBarLabel: 'Map' }} />
      <Tab.Screen name="Profile"    component={ProfileScreen}   options={{ tabBarLabel: 'Profile' }} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="small" color="#09090b" />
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
    height: Platform.OS === 'ios' ? 84 : 64,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#f4f4f5',
    elevation: 0,
    shadowOpacity: 0,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
    letterSpacing: 0.1,
  },
});
