import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "./AppText";
import { useTheme } from "../theme/ThemeContext";
import type { Theme } from "../theme/colors";
import { withAlpha } from "../theme/alpha";
import {
  DEFAULT_ABILITY_SCORE_MAX,
  DEFAULT_ATTUNEMENT_LIMIT,
  DEFAULT_CRIT_RANGE_MIN,
  DEFAULT_DEATH_SAVE_LIMIT,
  DEFAULT_INSPIRATION_MAX,
} from "../features/characters/homebrewRules";

/** Every per-character house rule (the `characters` columns of the same names). */
export type HouseRulesValues = {
  homebrewEnabled: boolean;
  extraConcentrationSlots: number;
  deathSaveSuccessesNeeded: number;
  deathSaveFailuresNeeded: number;
  critRangeMin: number;
  attunementLimit: number;
  abilityScoreMax: number;
  inspirationMax: number;
};

export const STOCK_HOUSE_RULES: HouseRulesValues = {
  homebrewEnabled: false,
  extraConcentrationSlots: 0,
  deathSaveSuccessesNeeded: DEFAULT_DEATH_SAVE_LIMIT,
  deathSaveFailuresNeeded: DEFAULT_DEATH_SAVE_LIMIT,
  critRangeMin: DEFAULT_CRIT_RANGE_MIN,
  attunementLimit: DEFAULT_ATTUNEMENT_LIMIT,
  abilityScoreMax: DEFAULT_ABILITY_SCORE_MAX,
  inspirationMax: DEFAULT_INSPIRATION_MAX,
};

type NumericRule = Exclude<keyof HouseRulesValues, "homebrewEnabled">;

const NUMERIC_RULES: { key: NumericRule; label: string; hint: string; min: number; max: number }[] = [
  {
    key: "extraConcentrationSlots",
    label: "Extra concentration spells",
    hint: "By the rules you can concentrate on one spell at a time. Each extra slot lets this character concentrate on one more at once.",
    min: 0,
    max: 10,
  },
  {
    key: "deathSaveSuccessesNeeded",
    label: "Death save successes needed",
    hint: "Successes that stabilize a dying character (rules: 3).",
    min: 1,
    max: 10,
  },
  {
    key: "deathSaveFailuresNeeded",
    label: "Death save failures to die",
    hint: "Failures that kill a dying character (rules: 3).",
    min: 1,
    max: 10,
  },
  {
    key: "critRangeMin",
    label: "Critical hit range",
    hint: "Lowest natural d20 that counts as a critical hit. 20 is the rules; 19 gives a 19–20 crit range.",
    min: 2,
    max: 20,
  },
  {
    key: "attunementLimit",
    label: "Attunement limit",
    hint: "Most magic items a character can be attuned to at once (rules: 3). With homebrew off the app doesn't cap attunement.",
    min: 1,
    max: 20,
  },
  {
    key: "abilityScoreMax",
    label: "Maximum ability score",
    hint: "Level-up and feat increases stop here (rules: 20, up to 30).",
    min: 20,
    max: 30,
  },
  {
    key: "inspirationMax",
    label: "Inspiration points",
    hint: "How many inspiration points can be held at once (rules: 1). Above 1 the sheet shows a counter with − and +.",
    min: 1,
    max: 10,
  },
];

/**
 * The "Enable homebrew options" toggle plus every house-rule stepper. Shared
 * by onboarding (the Homebrew ruleset's House Rules step) and the Edit screen.
 */
export function HouseRulesEditor({
  value,
  onChange,
}: {
  value: HouseRulesValues;
  onChange: <K extends keyof HouseRulesValues>(key: K, next: HouseRulesValues[K]) => void;
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View>
      <Pressable
        style={styles.toggle}
        onPress={() => onChange("homebrewEnabled", !value.homebrewEnabled)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: value.homebrewEnabled }}
      >
        <View style={[styles.checkbox, value.homebrewEnabled && styles.checkboxOn]} />
        <Text style={styles.toggleLabel}>Enable homebrew options</Text>
      </Pressable>
      <Text style={styles.hint}>
        ⚠ These options change the standard rules. Check with your DM before using them.
      </Text>
      {value.homebrewEnabled &&
        NUMERIC_RULES.map((rule) => (
          <View key={rule.key}>
            <Text style={styles.subLabel}>{rule.label}</Text>
            <Text style={styles.hint}>{rule.hint}</Text>
            <View style={styles.stepper}>
              <Pressable
                style={styles.stepButton}
                accessibilityLabel={`Decrease ${rule.label}`}
                onPress={() => onChange(rule.key, Math.max(rule.min, value[rule.key] - 1))}
              >
                <Text style={styles.stepText}>−</Text>
              </Pressable>
              <Text style={styles.stepValue}>{value[rule.key]}</Text>
              <Pressable
                style={styles.stepButton}
                accessibilityLabel={`Increase ${rule.label}`}
                onPress={() => onChange(rule.key, Math.min(rule.max, value[rule.key] + 1))}
              >
                <Text style={styles.stepText}>+</Text>
              </Pressable>
            </View>
          </View>
        ))}
    </View>
  );
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    hint: { color: theme.colors.textMuted, fontSize: 12, marginBottom: 10 },
    subLabel: {
      color: theme.colors.textMuted,
      fontSize: 12,
      fontWeight: "700",
      marginTop: 6,
      marginBottom: 6,
      fontFamily: theme.displayFontFamily,
    },
    toggle: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
    checkbox: {
      width: 20,
      height: 20,
      borderWidth: 2,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    checkboxOn: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
    toggleLabel: { color: theme.colors.text, fontWeight: "600", fontFamily: theme.displayFontFamily },
    stepper: { flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 14 },
    stepButton: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius,
      backgroundColor: withAlpha(theme.colors.surface, theme.boxAlpha),
    },
    stepText: { color: theme.colors.text, fontSize: 22, fontWeight: "700" },
    stepValue: {
      color: theme.colors.text,
      fontSize: 20,
      fontWeight: "700",
      minWidth: 28,
      textAlign: "center",
      fontFamily: theme.displayFontFamily,
    },
  });
}
