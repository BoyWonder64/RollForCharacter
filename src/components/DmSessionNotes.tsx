import { useCallback, useEffect, useMemo, useState } from "react";
import { PixelBanner, PixelFrameOverlay, SectionHeading } from "./PixelFrame";
import { Alert, Pressable, View } from "react-native";
import { Text } from "./AppText";
import { useFocusEffect } from "expo-router";
import {
  addDmNote,
  addDmTimelineEvent,
  listDmNotes,
  listDmTimelineEvents,
  migrateLegacySessionNotesIfNeeded,
  removeDmNote,
  removeDmTimelineEvent,
  updateDmNote,
  updateDmTimelineEvent,
} from "../features/dm/dmNotesRepo";
import type { DmTimelineEventInput } from "../features/dm/dmNotesRepo";
import { CampaignNoteModal, type CampaignNoteDraft } from "./CampaignNoteModal";
import { DmTimelineEventModal } from "./DmTimelineEventModal";
import { useTheme } from "../theme/ThemeContext";
import { createDmStyles } from "./dmStyles";

type NoteRow = Awaited<ReturnType<typeof listDmNotes>>[number];
type TimelineRow = Awaited<ReturnType<typeof listDmTimelineEvents>>[number];

function formatDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * DM mode's Notes tab: a journal of freeform session notes (NPC names,
 * where the party left off, plot reminders -- each its own entry so older
 * ones stay readable instead of one ever-growing textbox) plus a running
 * timeline of campaign events, both for the campaign picked on the DM tab's
 * campaign screen (see DmCampaignSelect).
 */
export function DmSessionNotes({ campaign: activeCampaign }: { campaign: string }) {
  const theme = useTheme();
  const styles = useMemo(() => createDmStyles(theme), [theme]);

  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteRow | null>(null);

  const [events, setEvents] = useState<TimelineRow[]>([]);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<TimelineRow | null>(null);

  const refreshNotes = useCallback(() => {
    if (!activeCampaign) return;
    listDmNotes(activeCampaign).then(setNotes);
  }, [activeCampaign]);

  const refreshEvents = useCallback(() => {
    if (!activeCampaign) return;
    listDmTimelineEvents(activeCampaign).then(setEvents);
  }, [activeCampaign]);

  useEffect(() => {
    migrateLegacySessionNotesIfNeeded(activeCampaign).then(refreshNotes);
  }, [activeCampaign, refreshNotes]);

  useFocusEffect(
    useCallback(() => {
      refreshNotes();
      refreshEvents();
    }, [refreshNotes, refreshEvents])
  );

  function handleOpenAddNote() {
    setEditingNote(null);
    setNoteModalOpen(true);
  }

  function handleOpenEditNote(note: NoteRow) {
    setEditingNote(note);
    setNoteModalOpen(true);
  }

  async function handleConfirmNote(draft: CampaignNoteDraft) {
    if (editingNote) {
      await updateDmNote(editingNote.id, draft);
    } else {
      await addDmNote(draft, activeCampaign);
    }
    setNoteModalOpen(false);
    setEditingNote(null);
    refreshNotes();
  }

  function handleRemoveNote(noteId: number, subject: string) {
    Alert.alert("Delete note?", `Delete "${subject}" from the session notes?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await removeDmNote(noteId);
          refreshNotes();
        },
      },
    ]);
  }

  function handleOpenAddEvent() {
    setEditingEvent(null);
    setEventModalOpen(true);
  }

  function handleOpenEditEvent(event: TimelineRow) {
    setEditingEvent(event);
    setEventModalOpen(true);
  }

  async function handleConfirmEvent(draft: DmTimelineEventInput) {
    if (editingEvent) {
      await updateDmTimelineEvent(editingEvent.id, draft);
    } else {
      await addDmTimelineEvent(draft, activeCampaign);
    }
    setEventModalOpen(false);
    setEditingEvent(null);
    refreshEvents();
  }

  function handleRemoveEvent(eventId: number, title: string) {
    Alert.alert("Delete event?", `Delete "${title}" from the timeline?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await removeDmTimelineEvent(eventId);
          refreshEvents();
        },
      },
    ]);
  }

  return (
    <View>
      <View style={styles.headerRow}>
        {theme.pixel ? (
          <PixelBanner title="Session Notes" />
        ) : (
          <SectionHeading title="Session Notes" textStyle={styles.sectionTitle} />
        )}
        <Pressable style={styles.primaryButton} onPress={handleOpenAddNote}>
          <Text style={styles.primaryButtonText}>+ Add Note</Text>
        </Pressable>
      </View>

      {notes.length === 0 ? (
<View style={styles.emptyBox}>
          <PixelFrameOverlay />
          <Text style={styles.hint}>
            No notes yet. NPC names, where the party left off, plot reminders…
          </Text>
        </View>
      ) : (
        notes.map((note) => (
          <View key={note.id} style={styles.card}>
            <PixelFrameOverlay />
            <View style={styles.headerRow}>
              <Text style={[styles.sectionTitle, { fontSize: 15, flex: 1 }]} numberOfLines={1}>
                {note.subject}
              </Text>
            </View>
            <Text style={[styles.hint, { fontSize: 11, marginTop: -4 }]}>
              {formatDate(note.updatedAt)}
              {note.updatedAt !== note.createdAt ? " (edited)" : ""}
            </Text>
            {note.body ? (
              <Text style={styles.bodyText}>
                {note.body}
              </Text>
            ) : null}
            <View style={[styles.row, { justifyContent: "flex-end", marginTop: 10 }]}>
              <Pressable style={styles.secondaryButton} onPress={() => handleOpenEditNote(note)}>
                <Text style={styles.secondaryButtonText}>Edit</Text>
              </Pressable>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => handleRemoveNote(note.id, note.subject)}
              >
                <Text style={[styles.secondaryButtonText, { color: theme.colors.danger }]}>
                  Delete
                </Text>
              </Pressable>
            </View>
          </View>
        ))
      )}

      <CampaignNoteModal
        visible={noteModalOpen}
        initial={editingNote ? { subject: editingNote.subject, body: editingNote.body } : undefined}
        onClose={() => {
          setNoteModalOpen(false);
          setEditingNote(null);
        }}
        onConfirm={handleConfirmNote}
      />

      <View style={[styles.headerRow, { marginTop: 24 }]}>
        {theme.pixel ? (
          <PixelBanner title="Timeline" />
        ) : (
          <SectionHeading title="Timeline" textStyle={styles.sectionTitle} />
        )}
        <Pressable style={styles.primaryButton} onPress={handleOpenAddEvent}>
          <Text style={styles.primaryButtonText}>+ Add Event</Text>
        </Pressable>
      </View>

      {events.length === 0 ? (
<View style={styles.emptyBox}>
          <PixelFrameOverlay />
          <Text style={styles.hint}>No events logged yet. Build a timeline as the campaign goes.</Text>
        </View>
      ) : (
        events.map((event, index) => (
          <View key={event.id} style={styles.card}>
            <PixelFrameOverlay />
            <View style={styles.headerRow}>
              <Text style={[styles.sectionTitle, { fontSize: 15, flex: 1 }]} numberOfLines={1}>
                {index + 1}. {event.title}
              </Text>
            </View>
            {event.eventDate ? (
              <Text style={[styles.hint, { fontSize: 11, marginTop: -4 }]}>{event.eventDate}</Text>
            ) : null}
            {event.body ? (
              <Text style={styles.bodyText}>
                {event.body}
              </Text>
            ) : null}
            <View style={[styles.row, { justifyContent: "flex-end", marginTop: 10 }]}>
              <Pressable style={styles.secondaryButton} onPress={() => handleOpenEditEvent(event)}>
                <Text style={styles.secondaryButtonText}>Edit</Text>
              </Pressable>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => handleRemoveEvent(event.id, event.title)}
              >
                <Text style={[styles.secondaryButtonText, { color: theme.colors.danger }]}>
                  Delete
                </Text>
              </Pressable>
            </View>
          </View>
        ))
      )}

      <DmTimelineEventModal
        visible={eventModalOpen}
        initial={
          editingEvent
            ? { title: editingEvent.title, eventDate: editingEvent.eventDate, body: editingEvent.body }
            : undefined
        }
        onClose={() => {
          setEventModalOpen(false);
          setEditingEvent(null);
        }}
        onConfirm={handleConfirmEvent}
      />
    </View>
  );
}
