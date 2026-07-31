import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useAppTheme } from '@/theme/useAppTheme';

type TabIconName = keyof typeof Ionicons.glyphMap;

function tabIcon(name: TabIconName) {
  function TabIcon({ color, size }: { color: string; size: number }) {
    return <Ionicons name={name} size={size} color={color} />;
  }

  return TabIcon;
}

export default function TabsLayout() {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.navigationActive,
        tabBarInactiveTintColor: theme.colors.navigationInactive,
        tabBarLabelStyle: {
          fontSize: theme.typography.caption,
          fontWeight: '600',
        },
        tabBarStyle: {
          backgroundColor: theme.colors.navigationBackground,
          borderTopColor: theme.decorativeStyle.tabBarBorder,
          height: 68,
          paddingBottom: theme.spacing.sm,
          paddingTop: theme.spacing.xs,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.home'),
          tabBarIcon: tabIcon('home-outline'),
        }}
      />
      <Tabs.Screen
        name="topics"
        options={{
          title: t('tabs.topics'),
          tabBarIcon: tabIcon('albums-outline'),
        }}
      />
      <Tabs.Screen
        name="insights"
        options={{
          title: t('tabs.insights'),
          tabBarIcon: tabIcon('analytics-outline'),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('tabs.settings'),
          tabBarIcon: tabIcon('settings-outline'),
        }}
      />
    </Tabs>
  );
}
