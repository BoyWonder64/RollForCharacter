import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * The initiative tracker's round counter and whose turn it is. Initiative
 * values themselves live in SQLite (dm_creatures / dm_party_initiative); this
 * is just the UI position, kept per device so an app restart mid-fight
 * doesn't drop the DM back to round 1.
 */
export type InitiativeState = { round: number; turnKey: string | null };

const KEY = "rollforcharacter.dm.initiativeState";
export const DEFAULT_INITIATIVE_STATE: InitiativeState = { round: 1, turnKey: null };

export function parseInitiativeState(raw: string | null): InitiativeState {
  if (!raw) return DEFAULT_INITIATIVE_STATE;
  try {
    const parsed = JSON.parse(raw) as Partial<InitiativeState>;
    const round = typeof parsed.round === "number" && parsed.round >= 1 ? Math.floor(parsed.round) : 1;
    const turnKey = typeof parsed.turnKey === "string" ? parsed.turnKey : null;
    return { round, turnKey };
  } catch {
    return DEFAULT_INITIATIVE_STATE;
  }
}

export async function loadInitiativeState(): Promise<InitiativeState> {
  try {
    return parseInitiativeState(await AsyncStorage.getItem(KEY));
  } catch {
    return DEFAULT_INITIATIVE_STATE;
  }
}

export async function saveInitiativeState(state: InitiativeState): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Losing the round counter is harmless; never block the tracker on it.
  }
}

export async function clearInitiativeState(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // See saveInitiativeState.
  }
}
