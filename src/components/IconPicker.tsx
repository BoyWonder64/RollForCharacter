import { useMemo } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "./AppText";
import { useTheme } from "../theme/ThemeContext";
import type { Theme } from "../theme/colors";
import { useIconSettings } from "../features/icons/IconSettingsContext";
import {
  CAMPAIGN_ITEM_ICON_IDS,
  CAMPAIGN_ITEM_ICON_LABELS,
  getCampaignItemIcon,
  type CampaignItemIconId,
} from "../features/icons/iconAssets";

/**
 * A grid of the campaign-item icons plus "None", for anything a player
 * makes themselves (custom abilities, custom and homebrew spells). `value`
 * is a CampaignItemIconId or "" for none. When icons are turned off in
 * Settings each chip shows the icon's first letter instead.
 */
export function IconPicker({ value, onChange }: { value: string; onChange: (icon: string) => void }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { iconsEnabled } = useIconSettings();

  return (
    <View style={styles.grid}>
      <Pressable
        onPress={() => onChange("")}
        style={[styles.chip, value === "" && styles.chipActive]}
        accessibilityLabel="No icon"
      >
        <Text style={styles.fallback}>None</Text>
      </Pressable>
      {CAMPAIGN_ITEM_ICON_IDS.map((id: CampaignItemIconId) => {
        const source = iconsEnabled ? getCampaignItemIcon(id) : undefined;
        return (
          <Pressable
            key={id}
            onPress={() => onChange(id)}
            style={[styles.chip, value === id && styles.chipActive]}
            accessibilityLabel={CAMPAIGN_ITEM_ICON_LABELS[id]}
          >
            {source ? (
              <Image source={source} style={styles.image} resizeMode="contain" />
            ) : (
              <Text style={styles.fallback}>{CAMPAIGN_ITEM_ICON_LABELS[id][0]}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: {
      width: 44,
      height: 44,
      borderRadius: theme.radius,
      backgroundColor: theme.colors.surfaceAlt,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    chipActive: { borderColor: theme.colors.primary, borderWidth: 2 },
    image: { width: 28, height: 28 },
    fallback: { color: theme.colors.text, fontWeight: "700", fontSize: 11 },
  });
}
