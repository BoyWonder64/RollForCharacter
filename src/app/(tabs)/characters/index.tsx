import { useCallback, useMemo, useState } from "react";
import { PixelFrameOverlay } from "../../../components/PixelFrame";
import { Alert, FlatList, Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "../../../components/AppText";
import { router, useFocusEffect } from "expo-router";
import { deleteCharacter, listCharacters } from "../../../features/characters/characterRepo";
import { listCharacterClasses } from "../../../features/characters/characterClassRepo";
import { formatMulticlassLabel } from "../../../features/characters/multiclass";
import { deletePortrait } from "../../../features/characters/portraitStorage";
import { getRulesetCatalog } from "../../../data/rulesets";
import type { Character, CharacterClass } from "../../../types/models";
import { duplicateCharacter } from "../../../features/dev/devTools";
import { useDeveloperMode } from "../../../features/settings/DeveloperModeContext";
import { useSupporter } from "../../../features/supporter/SupporterContext";
import {
  CHARACTER_LIMIT_MESSAGE,
  FREE_CHARACTER_LIMIT,
  canCreateCharacter,
  freeSlotsLeftAfterCreate,
} from "../../../features/supporter/entitlements";
import { useTheme } from "../../../theme/ThemeContext";
import type { Theme } from "../../../theme/colors";
import { withAlpha } from "../../../theme/alpha";

export default function CharacterListScreen() {
  const theme = useTheme();
  const { developerMode } = useDeveloperMode();
  const supporter = useSupporter();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [classRowsById, setClassRowsById] = useState<Record<number, CharacterClass[]>>({});

  const refresh = useCallback(() => {
    listCharacters().then(async (list) => {
      setCharacters(list);
      // One small query per character -- the multiclass table is empty for
      // the common never-multiclassed case, so this is cheap, and a list
      // screen's character count is small (a handful, not hundreds).
      const entries = await Promise.all(
        list.map(async (c) => [c.id, await listCharacterClasses(c.id)] as const)
      );
      setClassRowsById(Object.fromEntries(entries));
    });
  }, []);

  // Re-fetching on focus covers both "opening" (first mount) and
  // "closing" (returning from a character's sheet) at this single
  // screen boundary.
  useFocusEffect(
    useCallback(() => {
      // Defer past the tab-switch paint so the tap feels instant.
      const t = setTimeout(refresh, 0);
      return () => clearTimeout(t);
    }, [refresh])
  );

  /** True when allowed; otherwise explains the free limit and offers the unlock. */
  function checkCanCreate(): boolean {
    if (canCreateCharacter(characters.length, supporter.unlocked)) return true;
    supporter.promptUnlock(CHARACTER_LIMIT_MESSAGE);
    return false;
  }

  // Developer mode only: long-press offers Duplicate (to test risky changes
  // on a copy) or Delete.
  function handleDeveloperMenu(character: Character) {
    Alert.alert(character.name, "Developer actions", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Duplicate",
        onPress: async () => {
          if (!checkCanCreate()) return;
          await duplicateCharacter(character.id);
          refresh();
        },
      },
      { text: "Delete…", style: "destructive", onPress: () => handleDelete(character) },
    ]);
  }

  function handleDelete(character: Character) {
    Alert.alert(
      "Delete character?",
      `This permanently deletes ${character.name} and all their spells, equipment, and roll history. This can't be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            deletePortrait(character.portraitUri);
            await deleteCharacter(character.id);
            refresh();
          },
        },
      ]
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Your Characters</Text>
          <Pressable
            style={styles.createButton}
            onPress={() => {
              if (!checkCanCreate()) return;
              const openWizard = () => router.push("/(tabs)/characters/new");
              const slotsLeft = freeSlotsLeftAfterCreate(characters.length, supporter.unlocked);
              if (slotsLeft !== null) {
                const remaining =
                  slotsLeft === 0
                    ? "This will be your last free character."
                    : `After this one you'll have ${slotsLeft} free character slot left.`;
                supporter.offerUpgrade(
                  `${remaining} The free version holds ${FREE_CHARACTER_LIMIT} characters. Want unlimited? Get the Supporter Edition.`,
                  openWizard,
                );
              } else {
                openWizard();
              }
            }}
          >
            <Text style={styles.createButtonText}>+ New</Text>
          </Pressable>
        </View>

        {characters.length > 0 && developerMode && (
          <Text style={styles.hint}>Developer mode: long-press a character to duplicate or delete it.</Text>
        )}

        <FlatList
          data={characters}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.empty}>No characters yet. Add one above.</Text>
          }
          renderItem={({ item }) => (
            <Pressable
              style={styles.row}
              onPress={() =>
                router.push({
                  pathname: "/(tabs)/characters/[characterId]",
                  params: { characterId: String(item.id) },
                })
              }
              onLongPress={developerMode ? () => handleDeveloperMenu(item) : undefined}
            >
              <PixelFrameOverlay scale={0.75} />
              {item.portraitUri ? (
                <Image source={{ uri: item.portraitUri }} style={styles.rowPortrait} />
              ) : (
                <View style={styles.rowPortraitPlaceholder} />
              )}
              <View style={styles.rowInfo}>
                <View style={styles.rowNameRow}>
                  <Text style={styles.rowName}>{item.name}</Text>
                  <View style={styles.rulesetBadge}>
                    <Text style={styles.rulesetBadgeText}>
                      {getRulesetCatalog(item.ruleset).label}
                    </Text>
                  </View>
                </View>
                <Text style={styles.rowSub}>
                  {item.race || "Unknown race"} ·{" "}
                  {formatMulticlassLabel(classRowsById[item.id] ?? [], item.className || "No class")} ·
                  Lvl {item.level}
                </Text>
              </View>
            </Pressable>
          )}
        />
      </View>
    </View>
  );
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.screenBackground },
    content: { flex: 1, padding: 16 },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 16,
    },
    title: {
      color: theme.colors.text,
      fontSize: 24,
      fontWeight: "700",
      fontFamily: theme.displayFontFamily,
    },
    createButton: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radius,
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    createButtonText: {
      color: theme.colors.primaryText,
      fontWeight: "600",
      fontFamily: theme.displayFontFamily,
    },
    hint: { color: theme.colors.textMuted, fontSize: 12, marginBottom: 10 },
    listContent: { gap: 8 },
    empty: { color: theme.colors.textMuted, textAlign: "center", marginTop: 32 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: withAlpha(theme.colors.surface, theme.boxAlpha),
      borderWidth: theme.pixel ? 0 : 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius,
      padding: 14,
    },
    rowPortrait: { width: 44, height: 44, borderRadius: theme.radius, marginRight: 12 },
    rowPortraitPlaceholder: {
      width: 44,
      height: 44,
      borderRadius: theme.radius,
      backgroundColor: theme.colors.surfaceAlt,
      marginRight: 12,
    },
    rowInfo: { flex: 1 },
    rowNameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    rowName: {
      color: theme.colors.text,
      fontSize: 17,
      fontWeight: "600",
      fontFamily: theme.displayFontFamily,
    },
    rulesetBadge: {
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: theme.radius,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    rulesetBadgeText: {
      color: theme.colors.textMuted,
      fontSize: 10,
      fontWeight: "700",
      fontFamily: theme.displayFontFamily,
    },
    rowSub: { color: theme.colors.textMuted, marginTop: 2 },
  });
}
