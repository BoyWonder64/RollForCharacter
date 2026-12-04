import { useMemo } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Text } from "./AppText";
import { useTheme } from "../theme/ThemeContext";
import type { Theme } from "../theme/colors";

export type AppRole = "dm" | "player";

type RolePickerModalProps = {
  visible: boolean;
  onPick: (role: AppRole) => void;
};

/** Launch prompt: is this person running the game or playing a character? */
export function RolePickerModal({ visible, onPick }: RolePickerModalProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      // Android back button: treat as the default (player) path.
      onRequestClose={() => onPick("player")}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{"Who's at the table?"}</Text>
          <Text style={styles.subtitle}>Are you running the game or playing a character?</Text>
          <Pressable
            style={styles.primaryButton}
            onPress={() => onPick("dm")}
            accessibilityRole="button"
          >
            <Text style={styles.primaryButtonText}>{"I'm the DM"}</Text>
          </Pressable>
          <Pressable
            style={styles.primaryButton}
            onPress={() => onPick("player")}
            accessibilityRole="button"
          >
            <Text style={styles.primaryButtonText}>{"I'm playing a character"}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
    },
    card: {
      width: "100%",
      maxWidth: 340,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius,
      padding: 20,
      gap: 12,
    },
    title: {
      color: theme.colors.text,
      fontSize: 20,
      fontWeight: "700",
      fontFamily: theme.displayFontFamily,
      textAlign: "center",
    },
    subtitle: {
      color: theme.colors.textMuted,
      textAlign: "center",
      marginBottom: 4,
    },
    primaryButton: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radius,
      paddingVertical: 14,
      alignItems: "center",
    },
    primaryButtonText: {
      color: theme.colors.primaryText,
      fontWeight: "700",
      fontSize: 16,
      fontFamily: theme.displayFontFamily,
    },
  });
}
