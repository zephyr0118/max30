import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Text } from 'react-native';

import { HomeScreen } from '../screens/HomeScreen';
import { MetricsScreen } from '../screens/MetricsScreen';
import { PlanScreen } from '../screens/PlanScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { StatsScreen } from '../screens/StatsScreen';
import { WorkoutScreen } from '../screens/WorkoutScreen';
import { useAppPalette } from '../theme';

export type RootStackParamList = {
  Tabs: undefined;
  训练: { dayIndex?: number } | undefined;
};

export type MainTabParamList = {
  首页: undefined;
  计划: undefined;
  统计: undefined;
  记录: undefined;
  设置: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<MainTabParamList>();

function TabNavigator() {
  const palette = useAppPalette();

  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.subtext,
        tabBarStyle: {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          height: 72,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '800',
          paddingBottom: 8,
        },
        tabBarIcon: ({ color, focused }) => {
          const icons: Record<keyof MainTabParamList, keyof typeof Ionicons.glyphMap> = {
            首页: focused ? 'flame' : 'flame-outline',
            计划: focused ? 'calendar' : 'calendar-outline',
            统计: focused ? 'stats-chart' : 'stats-chart-outline',
            记录: focused ? 'body' : 'body-outline',
            设置: focused ? 'settings' : 'settings-outline',
          };

          return <Ionicons color={color} name={icons[route.name]} size={22} />;
        },
      })}
    >
      <Tabs.Screen component={HomeScreen} name="首页" />
      <Tabs.Screen component={PlanScreen} name="计划" />
      <Tabs.Screen component={StatsScreen} name="统计" />
      <Tabs.Screen component={MetricsScreen} name="记录" />
      <Tabs.Screen component={SettingsScreen} name="设置" />
    </Tabs.Navigator>
  );
}

export function AppNavigator() {
  const palette = useAppPalette();

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: palette.surface,
        },
        headerShadowVisible: false,
        headerTintColor: palette.text,
        headerTitleStyle: {
          fontWeight: '900',
        },
        contentStyle: {
          backgroundColor: palette.background,
        },
      }}
    >
      <Stack.Screen component={TabNavigator} name="Tabs" options={{ headerShown: false }} />
      <Stack.Screen
        component={WorkoutScreen}
        name="训练"
        options={{
          title: '训练页',
          headerRight: () => <Text style={{ color: palette.primary, fontWeight: '800' }}>Max30</Text>,
        }}
      />
    </Stack.Navigator>
  );
}
