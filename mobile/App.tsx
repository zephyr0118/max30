import { useEffect } from 'react';
import { ActivityIndicator, Text, View, useColorScheme } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { AppProvider, useAppData } from './src/context/AppContext';
import { AppNavigator } from './src/navigation/AppNavigator';
import { syncDailyReminder } from './src/services/notifications';
import { createNavigationTheme, getPalette, ThemePaletteContext } from './src/theme';
import { getCurrentPlanDay } from './src/utils/selectors';

function NotificationCoordinator() {
  const { actions, hydrated, state } = useAppData();
  const currentDay = getCurrentPlanDay(state);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    let cancelled = false;

    syncDailyReminder({
      enabled: Boolean(state.plan && currentDay && state.settings.reminderEnabled),
      time: state.settings.reminderTime,
      dayTitle: currentDay?.title,
      dayIndex: currentDay?.dayIndex,
    })
      .then((result) => {
        if (!cancelled && result === 'permission-denied' && state.settings.reminderEnabled) {
          actions.updateSettings({ reminderEnabled: false });
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [
    actions,
    currentDay?.dayIndex,
    currentDay?.id,
    currentDay?.title,
    hydrated,
    state.plan?.id,
    state.settings.reminderEnabled,
    state.settings.reminderTime,
  ]);

  return null;
}

function RootApp() {
  const { hydrated, state } = useAppData();
  const systemTheme = useColorScheme();
  const mode =
    state.settings.theme === 'system'
      ? systemTheme === 'dark'
        ? 'dark'
        : 'light'
      : state.settings.theme;
  const palette = getPalette(mode);

  if (!hydrated) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: palette.background,
          gap: 12,
        }}
      >
        <ActivityIndicator color={palette.primary} size="large" />
        <Text style={{ color: palette.text, fontWeight: '800' }}>正在恢复 Max30 本地数据…</Text>
      </View>
    );
  }

  return (
    <ThemePaletteContext.Provider value={palette}>
      <SafeAreaProvider>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <NavigationContainer theme={createNavigationTheme(palette)}>
            <StatusBar style={palette.mode === 'dark' ? 'light' : 'dark'} />
            <NotificationCoordinator />
            <AppNavigator />
          </NavigationContainer>
        </GestureHandlerRootView>
      </SafeAreaProvider>
    </ThemePaletteContext.Provider>
  );
}

export default function App() {
  return (
    <AppProvider>
      <RootApp />
    </AppProvider>
  );
}
