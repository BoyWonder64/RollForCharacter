import { and, eq } from "drizzle-orm";
import { db } from "../../db/client";
import { characterSpells, spells } from "../../db/schema";
import type { RaceDefinition, RaceSpellGrant } from "../../data/rulesets/types";
import { getRaceDefinitionForCharacter } from "./characterCalculations";
import { getCharacter } from "./characterRepo";
import { touchCharacterUpdatedAt } from "./syncClock";

/**
 * Spells a race trait gives the character: the race's own `spells`
 * (Tiefling Thaumaturgy) plus the chosen lineage's (2024 Elven Lineage,
 * Gnomish Lineage, Fiendish Legacy). Every grant, whatever its level gate.
 */
export function raceSpellGrants(race: Pick<RaceDefinition, "spells" | "lineageChoice">, lineageId: string): RaceSpellGrant[] {
  const lineage = race.lineageChoice?.options.find((o) => o.id === lineageId);
  return [...(race.spells ?? []), ...(lineage?.spells ?? [])];
}

async function catalogSpellId(grant: RaceSpellGrant, ruleset: string): Promise<number> {
  const bySlug = await db.select().from(spells).where(eq(spells.slug, grant.slug));
  const match = bySlug.find((s) => s.ruleset === ruleset) ?? bySlug[0];
  if (match) return match.id;
  // Not in the seeded catalog (e.g. 2024-only Ray of Sickness): reuse or add a row by name.
  const byName = await db.select().from(spells).where(eq(spells.name, grant.name));
  if (byName[0]) return byName[0].id;
  const [created] = await db
    .insert(spells)
    .values({ name: grant.name, level: grant.level, ruleset })
    .returning();
  return created.id;
}

/**
 * Adds every race spell unlocked after `afterLevel` up to the character's
 * current level, skipping spells already on their list. Call with 0 when a
 * character is created and with the old level after a level-up, so a spell
 * the player removed isn't forced back on later. Racial spells are always
 * prepared. Returns the names added.
 */
export async function grantRaceSpells(characterId: number, afterLevel = 0): Promise<string[]> {
  const character = await getCharacter(characterId);
  if (!character) return [];
  const grants = raceSpellGrants(getRaceDefinitionForCharacter(character), character.raceLineage).filter(
    (g) => g.atCharacterLevel > afterLevel && g.atCharacterLevel <= character.level
  );
  const added: string[] = [];
  for (const grant of grants) {
    const spellId = await catalogSpellId(grant, character.ruleset);
    const existing = await db
      .select()
      .from(characterSpells)
      .where(and(eq(characterSpells.characterId, characterId), eq(characterSpells.spellId, spellId)));
    if (existing.length > 0) continue;
    await db.insert(characterSpells).values({ characterId, spellId, prepared: true });
    added.push(grant.name);
  }
  if (added.length > 0) await touchCharacterUpdatedAt(characterId);
  return added;
}
