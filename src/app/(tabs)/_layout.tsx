import { useState } from "react";
import { Image, View } from "react-native";
import { Text } from "../../components/AppText";
import { Tabs, router } from "expo-router";
import { useTheme } from "../../theme/ThemeContext";
import { useFontScale } from "../../features/settings/FontScaleContext";
import { useIconSettings } from "../../features/icons/IconSettingsContext";
import { getTabIcon } from "../../features/icons/iconAssets";
import { useDmMode } from "../../features/settings/DmModeContext";
import { useDeveloperMode } from "../../features/settings/DeveloperModeContext";
import { RolePickerModal, type AppRole } from "../../components/RolePickerModal";

// Module-level so the DM/player prompt shows once per app launch, not every
// time this layout re-mounts.
let roleAskedThisLaunch = false;

function TabIcon({ tabName, focused }: { tabName: string; focused: boolean }) {
  const { iconsEnabled } = useIconSettings();
  if (!iconsEnabled) return null;
  const icon = getTabIcon(tabName);
  if (!icon) return null;
  return (
    <Image
      source={icon}
      style={{ width: 24, height: 24, opacity: focused ? 1 : 0.5 }}
      resizeMode="contain"
    />
  );
}

export default function TabLayout() {
  const theme = useTheme();
  const { fontScale } = useFontScale();
  const { iconsEnabled } = useIconSettings();
  const { dmMode, setDmMode } = useDmMode();
  const { developerMode } = useDeveloperMode();
  const [askRole, setAskRole] = useState(!roleAskedThisLaunch);

  function handlePickRole(role: AppRole) {
    roleAskedThisLaunch = true;
    setAskRole(false);
    if (role === "dm") {
      if (!dmMode) setDmMode(true);
      router.navigate("/(tabs)/encounter");
    }
  }

  return (
    <>
    <RolePickerModal visible={askRole} onPick={handlePickRole} />
    <Tabs
      screenOptions={{
        sceneStyle: { backgroundColor: "transparent" },
        // Mount every tab up front so the first visit never stalls on a cold
        // render, and switch with no animation. (No freezeOnBlur: thawing a
        // big screen re-renders all of it inside the tap.)
        lazy: false,
        animation: "none",
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
        },
        // Without icons, the default label layout still reserves the icon's
        // vertical space above the text, so it reads as off-center. Centering
        // the label and dropping the icon-reserved margin fixes that.
        ...(iconsEnabled
          ? null
          : {
              tabBarLabelPosition: "below-icon" as const,
              tabBarItemStyle: { justifyContent: "center" as const },
              tabBarIconStyle: { width: 0, height: 0, margin: 0 },
              tabBarLabelStyle: { marginTop: 0, fontSize: 11 * fontScale },
            }),
        tabBarLabelStyle: { fontSize: 11 * fontScale },
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.text,
        headerTitleStyle: {
          fontSize: 20 * fontScale,
          ...(theme.displayFontFamily ? { fontFamily: theme.displayFontFamily } : null),
        },
        headerShadowVisible: false,
        // A reminder on every tab that forced dice / delete shortcuts are live.
        headerRight: developerMode
          ? () => (
              <View
                style={{
                  backgroundColor: theme.colors.danger,
                  borderRadius: theme.radius,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  marginRight: 12,
                }}
              >
                <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>DEV</Text>
              </View>
            )
          : undefined,
      }}
    >
      <Tabs.Screen
        name="characters"
        options={{
          title: "Characters",
          headerShown: false,
          tabBarIcon: ({ focused }) => <TabIcon tabName="characters" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="dice-roller"
        options={{
          title: "Dice Roller",
          tabBarIcon: ({ focused }) => <TabIcon tabName="dice-roller" focused={focused} />,
        }}
      />
      {/* DM mode's encounter screen: `href: null` hides the tab while DM mode is off. */}
      <Tabs.Screen
        name="encounter"
        options={{
          title: "DM",
          href: dmMode ? undefined : null,
          tabBarIcon: ({ focused }) => <TabIcon tabName="encounter" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ focused }) => <TabIcon tabName="settings" focused={focused} />,
        }}
      />
    </Tabs>
    </>
  );
}
