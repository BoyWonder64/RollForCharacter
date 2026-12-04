import { useCallback, useMemo, useState } from "react";
import { ThemeBackdropArt } from "../../components/ThemeBackdropArt";
import { PixelFrameOverlay, SectionHeading } from "../../components/PixelFrame";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "../../components/AppText";
import { useFocusEffect } from "expo-router";
import { Button } from "../../components/Button";
import { DmCreatureCard } from "../../components/DmCreatureCard";
import { DmCreaturePickerModal } from "../../components/DmCreaturePickerModal";
import { DmEncountersModal } from "../../components/DmEncountersModal";
import { DmInitiativeTracker } from "../../components/DmInitiativeTracker";
import { DmPartyRoller } from "../../components/DmPartyRoller";
import { DmSessionNotes } from "../../components/DmSessionNotes";
import { DmCampaignSelect } from "../../components/DmCampaignSelect";
import { DmCampaignManageModal } from "../../components/DmCampaignManageModal";
import { deleteDmCampaign, loadDmCampaigns, renameDmCampaign } from "../../features/dm/dmNotesRepo";
import { createDmStyles } from "../../components/dmStyles";
import { listCharacters } from "../../features/characters/characterRepo";
import {
  clearDmCreatures,
  getMonsterCatalog,
  listDmCreatures,
  listPartyInitiative,
  type DmCreatureRow,
  type MonsterCatalogRow,
} from "../../features/dm/dmCreatureRepo";
import { clearInitiativeState } from "../../features/dm/initiativeState";
import { DIFFICULTY_LABELS, rateEncounterDifficulty } from "../../features/dm/encounterDifficulty";
import { appendRoll, type DmRollEntry, type RollSink } from "../../features/dm/rollLog";
import { useDmMode } from "../../features/settings/DmModeContext";
import { useTheme } from "../../theme/ThemeContext";
import type { Character } from "../../types/models";

type TabKey = "encounter" | "party" | "log" | "notes";

function naturalBadge(entry: DmRollEntry, styles: ReturnType<typeof createDmStyles>) {
  if (entry.natural === 20) return <Text style={styles.good}>{"  Nat 20!"}</Text>;
  if (entry.natural === 1) return <Text style={styles.bad}>{"  Nat 1"}</Text>;
  return null;
}

/**
 * DM mode's screen: build an encounter of SRD monsters and track one
 * combined initiative order (Encounter), roll for the party in bulk
 * (Party), see every roll made here (Log), and jot session-wide reminders
 * (Notes) -- tabbed the same way a character's own sheet is, so each stays
 * scrollable on its own instead of one very long page.
 */
export default function EncounterScreen() {
  const theme = useTheme();
  const styles = useMemo(() => createDmStyles(theme), [theme]);
  const { dmMode } = useDmMode();

  const [activeTab, setActiveTab] = useState<TabKey>("encounter");
  const [characters, setCharacters] = useState<Character[]>([]);
  const [creatures, setCreatures] = useState<DmCreatureRow[]>([]);
  const [partyInitiative, setPartyInitiativeState] = useState<Record<number, number>>({});
  const [catalog, setCatalog] = useState<MonsterCatalogRow[]>([]);
  const [log, setLog] = useState<DmRollEntry[]>([]);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [encountersVisible, setEncountersVisible] = useState(false);
  // Bumped to remount the initiative tracker when the fight is replaced, so
  // its saved round/turn start over with the new creatures.
  const [trackerKey, setTrackerKey] = useState(0);
  // The DM picks a campaign each time the app opens; null shows the picker.
  const [campaign, setCampaign] = useState<string | null>(null);
  const [campaignCount, setCampaignCount] = useState(0);
  const [manageOpen, setManageOpen] = useState(false);

  const catalogById = useMemo(() => new Map(catalog.map((m) => [m.id, m])), [catalog]);

  const difficulty = useMemo(() => {
    const monsterXpValues = creatures.map((c) => (c.monsterId !== null ? catalogById.get(c.monsterId)?.xp ?? 0 : 0));
    return rateEncounterDifficulty(monsterXpValues, characters.map((c) => c.level));
  }, [creatures, catalogById, characters]);

  const refresh = useCallback(() => {
    listCharacters().then(setCharacters);
    listDmCreatures().then(setCreatures);
    listPartyInitiative().then(setPartyInitiativeState);
  }, []);

  useFocusEffect(
    useCallback(() => {
      // Defer past the tab-switch paint so the tap feels instant.
      const t = setTimeout(() => {
        refresh();
        getMonsterCatalog().then(setCatalog);
      }, 0);
      return () => clearTimeout(t);
    }, [refresh])
  );

  const resetCombat = useCallback(async () => {
    await clearInitiativeState();
    setTrackerKey((k) => k + 1);
    refresh();
  }, [refresh]);

  const handleRoll: RollSink = useCallback((result, natural = null, dc) => {
    setLog((prev) => appendRoll(prev, result, natural, dc));
  }, []);

  function handleClearAll() {
    if (creatures.length === 0) return;
    Alert.alert("Clear the encounter?", "Removes every creature. Save it first to keep it.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: async () => {
          await clearDmCreatures();
          await resetCombat();
        },
      },
    ]);
  }

  if (!dmMode) {
    return (
      <View style={[localStyles.center, { backgroundColor: theme.screenBackground }]}>
        <Text style={styles.hint}>Turn on DM mode in Settings to use the Encounter tab.</Text>
      </View>
    );
  }

  if (!campaign) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: theme.screenBackground }}
        contentContainerStyle={{ padding: 16, flexGrow: 1, justifyContent: "center" }}
        keyboardShouldPersistTaps="handled"
      >
        <ThemeBackdropArt />
        <DmCampaignSelect
          onSelect={(name) => {
            setCampaign(name);
            loadDmCampaigns().then((c) => setCampaignCount(c.names.length));
          }}
        />
      </ScrollView>
    );
  }

  const latest = log[0];
  const tabs: { key: TabKey; label: string }[] = [
    { key: "encounter", label: "Encounter" },
    { key: "party", label: "Party" },
    { key: "log", label: "Log" },
    { key: "notes", label: "Notes" },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: theme.screenBackground }}>
      <View
        style={[
          styles.row,
          {
            backgroundColor: theme.colors.surface,
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.border,
            paddingHorizontal: 16,
            paddingVertical: 8,
          },
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.resultLabel}>Campaign</Text>
          <Text style={styles.sectionTitle} numberOfLines={1}>
            {campaign}
          </Text>
        </View>
        <Pressable style={styles.secondaryButton} onPress={() => setManageOpen(true)}>
          <Text style={styles.secondaryButtonText}>Manage</Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={() => setCampaign(null)}>
          <Text style={styles.secondaryButtonText}>Switch</Text>
        </Pressable>
      </View>
      <View
        style={{
          backgroundColor: theme.colors.surface,
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border,
          paddingHorizontal: 16,
          paddingVertical: 10,
        }}
      >
        {latest ? (
          <View style={styles.row}>
            <Text style={[styles.resultTotal, { fontSize: 30, minWidth: 56, textAlign: "center" }]}>
              {latest.total}
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle} numberOfLines={1}>
                {latest.label}
                {naturalBadge(latest, styles)}
              </Text>
              <Text style={styles.resultBreakdown} numberOfLines={2}>
                {latest.breakdown}
              </Text>
            </View>
          </View>
        ) : (
          <Text style={styles.hint}>Nothing rolled yet — rolls appear here.</Text>
        )}
      </View>

      <View style={styles.tabBar}>
        {tabs.map((tab) => (
          <Pressable
            key={tab.key}
            style={[styles.tabButton, activeTab === tab.key && styles.tabButtonActive]}
            onPress={() => setActiveTab(tab.key)}
          >
            <Text
              numberOfLines={1}
              style={[styles.tabLabel, activeTab === tab.key && styles.tabLabelActive]}
            >
              {tab.label}
              {tab.key === "log" && log.length > 0 ? ` (${log.length})` : ""}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView style={styles.tabContent} contentContainerStyle={{ padding: 16, paddingBottom: 48, flexGrow: 1 }}>
        <View style={{ flexGrow: 1 }}>
        <ThemeBackdropArt />
        {activeTab === "encounter" && (
          <>
            <DmInitiativeTracker
              key={trackerKey}
              characters={characters}
              creatures={creatures}
              partyInitiative={partyInitiative}
              catalogById={catalogById}
              onRoll={handleRoll}
              onChanged={refresh}
            />

            <View style={styles.section}>
              <View style={styles.headerRow}>
                <SectionHeading
                  title={`Creatures${creatures.length > 0 ? ` (${creatures.length})` : ""}`}
                  textStyle={styles.sectionTitle}
                />
                <View style={styles.row}>
                  <Button
                    variant="secondary"
                    size="sm"
                    title="Saved"
                    textStyle={styles.secondaryButtonText}
                    onPress={() => setEncountersVisible(true)}
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    title="Clear"
                    textStyle={styles.secondaryButtonText}
                    disabled={creatures.length === 0}
                    onPress={handleClearAll}
                  />
                </View>
              </View>

              <Button
                variant="primary"
                title="+ Add creatures"
                textStyle={styles.primaryButtonText}
                fullWidth
                style={{ marginBottom: 10 }}
                onPress={() => setPickerVisible(true)}
              />

              {creatures.length > 0 && characters.length > 0 && (
                <Text style={[styles.hint, { marginBottom: 10 }]}>
                  {difficulty.band ? DIFFICULTY_LABELS[difficulty.band] : "Below Low"} for the party ·{" "}
                  {difficulty.totalXp} XP vs {difficulty.budgets.moderate} Moderate /{" "}
                  {difficulty.budgets.high} High budget
                </Text>
              )}

              {creatures.length === 0 ? (
<View style={styles.emptyBox}>
                  <PixelFrameOverlay />
                  <Text style={styles.hint}>
                    No creatures yet. Add some from the SRD bestiary, or make your own.
                  </Text>
                </View>
              ) : (
                creatures.map((creature) => (
                  <DmCreatureCard
                    key={creature.id}
                    creature={creature}
                    monster={creature.monsterId !== null ? catalogById.get(creature.monsterId) : undefined}
                    onRoll={handleRoll}
                    onChanged={refresh}
                  />
                ))
              )}
            </View>
          </>
        )}

        {activeTab === "party" && (
          <DmPartyRoller characters={characters} onRoll={handleRoll} onChanged={refresh} />
        )}

        {activeTab === "log" && (
          <View>
            {log.length === 0 ? (
<View style={styles.emptyBox}>
                <PixelFrameOverlay />
                <Text style={styles.hint}>Nothing rolled yet — rolls made anywhere in DM mode appear here.</Text>
              </View>
            ) : (
              <>
                <View style={styles.headerRow}>
                  <SectionHeading title="Roll log" textStyle={styles.sectionTitle} />
                  <Pressable onPress={() => setLog([])}>
                    <Text style={styles.bad}>Clear</Text>
                  </Pressable>
                </View>
                {log.map((entry) => (
                  <View key={entry.id} style={[styles.card, styles.row, { paddingVertical: 8 }]}>
                    <PixelFrameOverlay scale={0.75} />
                    <Text style={[styles.resultTotal, { width: 44, textAlign: "center", fontSize: 18 }]}>
                      {entry.total}
                    </Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sectionTitle} numberOfLines={1}>
                        {entry.label}
                        {naturalBadge(entry, styles)}
                      </Text>
                      <Text style={styles.resultBreakdown} numberOfLines={2}>
                        {entry.breakdown}
                      </Text>
                    </View>
                    {entry.dc !== undefined && (
                      <Text style={entry.total >= entry.dc ? styles.good : styles.bad}>
                        {entry.total >= entry.dc ? "Pass" : "Fail"}
                      </Text>
                    )}
                  </View>
                ))}
              </>
            )}
          </View>
        )}

        {activeTab === "notes" && <DmSessionNotes key={campaign} campaign={campaign} />}
        </View>
      </ScrollView>

      <DmCreaturePickerModal
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        onChanged={refresh}
      />
      <DmCampaignManageModal
        visible={manageOpen}
        campaignName={campaign}
        canDelete={campaignCount > 1}
        onClose={() => setManageOpen(false)}
        onRename={async (newName) => {
          setCampaign((await renameDmCampaign(campaign, newName)).active);
          setManageOpen(false);
        }}
        onDelete={async () => {
          const next = await deleteDmCampaign(campaign);
          setCampaignCount(next.names.length);
          setManageOpen(false);
          setCampaign(null); // back to the picker
        }}
      />
      <DmEncountersModal
        visible={encountersVisible}
        hasCreatures={creatures.length > 0}
        onClose={() => setEncountersVisible(false)}
        onChanged={refresh}
        onLoaded={resetCombat}
      />
    </View>
  );
}

const localStyles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
});
