import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "./AppText";
import { PixelFrameOverlay, SectionHeading } from "./PixelFrame";
import {
  completeDmOnboarding,
  createDmCampaign,
  isDmOnboarded,
  loadDmCampaigns,
  setActiveDmCampaign,
  type DmCampaigns,
} from "../features/dm/dmNotesRepo";
import { useSupporter } from "../features/supporter/SupporterContext";
import {
  CAMPAIGN_LIMIT_MESSAGE,
  FREE_CAMPAIGN_LIMIT,
  canCreateCampaign,
  isCampaignLocked,
} from "../features/supporter/entitlements";
import { useTheme } from "../theme/ThemeContext";
import { createDmStyles } from "./dmStyles";

/**
 * The DM tab's front door: the DM picks (or, on first visit, names) a campaign
 * before the encounter / party / log / notes tools open. Free users can open
 * only their first campaign; starting or opening another offers the Supporter
 * Edition instead.
 */
export function DmCampaignSelect({ onSelect }: { onSelect: (name: string) => void }) {
  const theme = useTheme();
  const styles = useMemo(() => createDmStyles(theme), [theme]);
  const supporter = useSupporter();

  // undefined = loading, null = first visit (no campaign yet).
  const [campaigns, setCampaigns] = useState<DmCampaigns | null | undefined>(undefined);
  const [creating, setCreating] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const canSubmit = nameDraft.trim().length > 0 && !saving;

  useEffect(() => {
    let live = true;
    (async () => {
      const next = (await isDmOnboarded()) ? await loadDmCampaigns() : null;
      if (live) setCampaigns(next);
    })();
    return () => {
      live = false;
    };
  }, []);

  function handleStartNew() {
    if (campaigns && !canCreateCampaign(campaigns.names.length, supporter.unlocked)) {
      supporter.promptUnlock(CAMPAIGN_LIMIT_MESSAGE);
      return;
    }
    setNameDraft("");
    setCreating(true);
  }

  async function handleCreate() {
    if (!canSubmit) return;
    if (campaigns && !canCreateCampaign(campaigns.names.length, supporter.unlocked)) {
      supporter.promptUnlock(CAMPAIGN_LIMIT_MESSAGE);
      return;
    }
    setSaving(true);
    try {
      const next = campaigns ? await createDmCampaign(nameDraft) : await completeDmOnboarding(nameDraft);
      // Typing an existing campaign's name just selects it, which may be a locked one.
      if (isCampaignLocked(next.names.indexOf(next.active), supporter.unlocked)) {
        setCampaigns(next);
        supporter.promptUnlock(CAMPAIGN_LIMIT_MESSAGE);
        return;
      }
      onSelect(next.active);
    } finally {
      setSaving(false);
    }
  }

  async function handleOpen(name: string, index: number) {
    if (isCampaignLocked(index, supporter.unlocked)) {
      supporter.promptUnlock(CAMPAIGN_LIMIT_MESSAGE);
      return;
    }
    await setActiveDmCampaign(name);
    onSelect(name);
  }

  if (campaigns === undefined) return null;

  const nameForm = (
    <>
      <TextInput
        style={styles.input}
        value={nameDraft}
        onChangeText={setNameDraft}
        placeholder="e.g. The Sunken Crown"
        placeholderTextColor={theme.colors.textMuted}
        returnKeyType="done"
        onSubmitEditing={handleCreate}
        autoFocus
      />
      <View style={[styles.row, { marginTop: 12 }]}>
        {campaigns && (
          <Pressable style={[styles.secondaryButton, { flex: 1 }]} onPress={() => setCreating(false)}>
            <Text style={styles.secondaryButtonText}>Cancel</Text>
          </Pressable>
        )}
        <Pressable
          style={[styles.primaryButton, { flex: 1 }, !canSubmit && styles.disabled]}
          onPress={handleCreate}
          disabled={!canSubmit}
        >
          <Text style={styles.primaryButtonText}>Create Campaign</Text>
        </Pressable>
      </View>
    </>
  );

  if (!campaigns) {
    return (
      <View style={styles.card}>
        <PixelFrameOverlay />
        <SectionHeading title="Welcome, Game Master" textStyle={styles.sectionTitle} />
        <Text style={[styles.hint, { marginVertical: 8 }]}>
          Start by creating a campaign. Your notes and timeline are kept per campaign.
        </Text>
        {nameForm}
      </View>
    );
  }

  return (
    <View>
      <SectionHeading title="Choose a Campaign" textStyle={[styles.sectionTitle, { marginBottom: 8 }]} />

      {campaigns.names.map((name, index) => {
        const locked = isCampaignLocked(index, supporter.unlocked);
        return (
          <Pressable
            key={name}
            style={[styles.card, locked && { opacity: 0.6 }]}
            onPress={() => handleOpen(name, index)}
            accessibilityRole="button"
            accessibilityLabel={locked ? `${name}, locked` : `Open ${name}`}
          >
            <PixelFrameOverlay />
            <View style={styles.headerRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle} numberOfLines={1}>
                  {name}
                </Text>
                <Text style={styles.hint}>
                  {locked
                    ? "Locked — Supporter Edition"
                    : name === campaigns.active
                      ? "Last opened"
                      : "Tap to open"}
                </Text>
              </View>
              <Text style={locked ? styles.hint : styles.good}>{locked ? "Locked" : "Open ▶"}</Text>
            </View>
          </Pressable>
        );
      })}

      {creating ? (
        <View style={[styles.card, { marginTop: 8 }]}>
          <PixelFrameOverlay />
          <Text style={[styles.sectionTitle, { marginBottom: 8 }]}>New Campaign</Text>
          {nameForm}
        </View>
      ) : (
        <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={handleStartNew}>
          <Text style={styles.secondaryButtonText}>+ New Campaign</Text>
        </Pressable>
      )}

      {!supporter.unlocked && (
        <View style={[styles.emptyBox, { marginTop: 12 }]}>
          <PixelFrameOverlay />
          <Text style={styles.hint}>
            The free version includes {FREE_CAMPAIGN_LIMIT} campaign. The Supporter Edition unlocks as
            many as you like.
          </Text>
        </View>
      )}
    </View>
  );
}
