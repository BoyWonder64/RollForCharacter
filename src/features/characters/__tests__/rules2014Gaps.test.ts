import {
  effectiveWeaponProficienciesForCharacter,
  isSkillProficient,
} from "../characterCalculations";
import { createCharacterFromOnboarding, longRest, shortRest, type OnboardingCharacterInput } from "../characterRepo";
import { isProficientWithWeapon } from "../gearRepo";
import {
  clearResourceLockout,
  listCharacterResources,
  lockResourceAfterSuccess,
  setResourceChoice,
  shortRestRegainFor,
  spendResourceUse,
} from "../resourceRepo";
import { getRulesetCatalog } from "../../../data/rulesets";
import { eq } from "drizzle-orm";
import { db } from "../../../db/client";
import { characterSpells, spells } from "../../../db/schema";
import { listSpellsForCharacter } from "../../spells/spellRepo";
import { grantRaceSpells } from "../raceSpells";

jest.mock("../../../db/client");

const BASE: OnboardingCharacterInput = {
  name: "Gap Check",
  ruleset: "5e",
  race: "Human",
  className: "Fighter",
  background: "",
  level: 1,
  maxHp: 10,
  armorClass: 10,
  speed: 30,
  proficiencyBonus: 2,
  strength: 10,
  dexterity: 10,
  constitution: 10,
  intelligence: 10,
  wisdom: 10,
  charisma: 10,
};

async function resource(character: Awaited<ReturnType<typeof createCharacterFromOnboarding>>, id: string) {
  return (await listCharacterResources(character)).find((r) => r.definition.id === id)!;
}

describe("2014 race grants", () => {
  it("Dwarven Combat Training makes a wizard proficient with the dwarven weapons", async () => {
    const dwarf = await createCharacterFromOnboarding({ ...BASE, race: "Dwarf", className: "Wizard" });
    const weapons = effectiveWeaponProficienciesForCharacter(dwarf);
    const catalog = getRulesetCatalog("5e").weapons ?? [];
    for (const name of ["Battleaxe", "Handaxe", "Light Hammer", "Warhammer"]) {
      const weapon = catalog.find((w) => w.name === name)!;
      expect(isProficientWithWeapon(weapon, weapons)).toBe(true);
    }
    const longsword = catalog.find((w) => w.name === "Longsword")!;
    expect(isProficientWithWeapon(longsword, weapons)).toBe(false);
  });

  it("Keen Senses and Menacing apply even when the skill isn't stored on the character", async () => {
    const elf = await createCharacterFromOnboarding({ ...BASE, race: "Elf" });
    expect(isSkillProficient(elf, "perception")).toBe(true);
    const halfOrc = await createCharacterFromOnboarding({ ...BASE, race: "Half-Orc" });
    expect(isSkillProficient(halfOrc, "intimidation")).toBe(true);
    const human = await createCharacterFromOnboarding(BASE);
    expect(isSkillProficient(human, "perception")).toBe(false);
  });

  it("Half-Elf gets two extra skill picks, 2024 Elf a limited Keen Senses pick", () => {
    expect(getRulesetCatalog("5e").races.find((r) => r.id === "half-elf")?.skillChoice).toEqual({ count: 2 });
    expect(getRulesetCatalog("5e-2024").races.find((r) => r.id === "elf")?.skillChoice).toEqual({
      count: 1,
      options: ["insight", "perception", "survival"],
    });
  });
});

describe("Sorcerous Restoration", () => {
  it("only regains sorcery points on a short rest from sorcerer level 20", async () => {
    const low = await createCharacterFromOnboarding({ ...BASE, className: "Sorcerer", level: 19 });
    expect(shortRestRegainFor(await resource(low, "sorcerer-sorcery-points"))).toBeUndefined();

    const capstone = await createCharacterFromOnboarding({ ...BASE, className: "Sorcerer", level: 20 });
    expect(shortRestRegainFor(await resource(capstone, "sorcerer-sorcery-points"))).toBe(4);

    await spendResourceUse(capstone, "sorcerer-sorcery-points", 10);
    await shortRest(capstone.id);
    expect((await resource(capstone, "sorcerer-sorcery-points")).remaining).toBe(14);
  });
});

describe("Divine Intervention lockout", () => {
  it("a failed use recharges on the next long rest", async () => {
    const cleric = await createCharacterFromOnboarding({ ...BASE, className: "Cleric", level: 10 });
    await spendResourceUse(cleric, "cleric-divine-intervention");
    await longRest(cleric.id);
    expect((await resource(cleric, "cleric-divine-intervention")).remaining).toBe(1);
  });

  it("a success stays spent for 7 long rests", async () => {
    const cleric = await createCharacterFromOnboarding({ ...BASE, className: "Cleric", level: 10 });
    await spendResourceUse(cleric, "cleric-divine-intervention");
    await lockResourceAfterSuccess(cleric, "cleric-divine-intervention");
    expect((await resource(cleric, "cleric-divine-intervention")).lockedLongRests).toBe(7);

    for (let rest = 1; rest <= 6; rest++) {
      await longRest(cleric.id);
      const after = await resource(cleric, "cleric-divine-intervention");
      expect(after.remaining).toBe(0);
      expect(after.lockedLongRests).toBe(7 - rest);
    }
    await longRest(cleric.id);
    const ready = await resource(cleric, "cleric-divine-intervention");
    expect(ready.remaining).toBe(1);
    expect(ready.lockedLongRests).toBe(0);
  });

  it("can be cleared early, and does nothing for resources without a lockout", async () => {
    const cleric = await createCharacterFromOnboarding({ ...BASE, className: "Cleric", level: 10 });
    await spendResourceUse(cleric, "cleric-divine-intervention");
    await lockResourceAfterSuccess(cleric, "cleric-divine-intervention");
    await clearResourceLockout(cleric, "cleric-divine-intervention");
    expect((await resource(cleric, "cleric-divine-intervention")).lockedLongRests).toBe(0);

    await lockResourceAfterSuccess(cleric, "cleric-channel-divinity");
    expect((await resource(cleric, "cleric-channel-divinity")).lockedLongRests).toBe(0);
  });
});

describe("race and lineage spells", () => {
  async function spellNames(characterId: number) {
    return (await listSpellsForCharacter(characterId)).map((s) => s.name).sort();
  }

  it("grants the chosen 2024 lineage's spells up to the character's level", async () => {
    const elf1 = await createCharacterFromOnboarding({ ...BASE, ruleset: "5e-2024", race: "Elf", raceLineage: "drow" });
    expect(await grantRaceSpells(elf1.id)).toEqual(["Dancing Lights"]);

    const elf5 = await createCharacterFromOnboarding({
      ...BASE,
      ruleset: "5e-2024",
      race: "Elf",
      raceLineage: "wood-elf",
      level: 5,
    });
    await grantRaceSpells(elf5.id);
    expect(await spellNames(elf5.id)).toEqual(["Druidcraft", "Longstrider", "Pass without Trace"]);
    // Running it again adds nothing.
    expect(await grantRaceSpells(elf5.id)).toEqual([]);
  });

  it("uses the seeded catalog row when the slug exists, and marks racial spells prepared", async () => {
    const [row] = await db
      .insert(spells)
      .values({ slug: "thaumaturgy", ruleset: "5e", name: "Thaumaturgy", level: 0, description: "seeded" })
      .returning();
    const tiefling = await createCharacterFromOnboarding({ ...BASE, race: "Tiefling" });
    await grantRaceSpells(tiefling.id);
    const list = await listSpellsForCharacter(tiefling.id);
    expect(list.map((s) => s.name)).toEqual(["Thaumaturgy"]);
    const links = await db.select().from(characterSpells).where(eq(characterSpells.characterId, tiefling.id));
    expect(links).toEqual([expect.objectContaining({ spellId: row.id, prepared: true })]);
  });

  it("only adds the newly unlocked spells after a level-up", async () => {
    const tiefling = await createCharacterFromOnboarding({
      ...BASE,
      ruleset: "5e-2024",
      race: "Tiefling",
      raceLineage: "abyssal",
      level: 5,
    });
    expect(await grantRaceSpells(tiefling.id, 4)).toEqual(["Hold Person"]);
    // Abyssal's level 3 spell (Ray of Sickness) isn't in the app's catalog, so it's deliberately not granted.
    expect(await grantRaceSpells(tiefling.id, 2)).toEqual([]);
  });

  it("grants nothing without a lineage beyond the race's own spells", async () => {
    const elf = await createCharacterFromOnboarding({ ...BASE, ruleset: "5e-2024", race: "Elf", level: 5 });
    expect(await grantRaceSpells(elf.id)).toEqual([]);
  });

  it("every lineage spell slug is in a spell catalog", () => {
    const known = new Set([
      ...(getRulesetCatalog("5e").spells ?? []).map((s) => s.id),
      ...(getRulesetCatalog("5e-2024").spells ?? []).map((s) => s.id),
    ]);
    for (const ruleset of ["5e", "5e-2024"]) {
      for (const race of getRulesetCatalog(ruleset).races) {
        for (const option of race.lineageChoice?.options ?? [{ spells: [] }]) {
          for (const grant of [...(race.spells ?? []), ...option.spells]) expect(known).toContain(grant.slug);
        }
      }
    }
  });
});

describe("Fiendish Resilience", () => {
  it("stores the chosen damage type and keeps it through rests", async () => {
    const warlock = await createCharacterFromOnboarding({
      ...BASE,
      className: "Warlock",
      subclass: "the-fiend",
      level: 10,
    });
    const before = await resource(warlock, "warlock-fiendish-resilience");
    expect(before.choice).toBe("");
    await setResourceChoice(warlock, "warlock-fiendish-resilience", "Fire");
    await longRest(warlock.id);
    await shortRest(warlock.id);
    expect((await resource(warlock, "warlock-fiendish-resilience")).choice).toBe("Fire");

    await setResourceChoice(warlock, "warlock-fiendish-resilience", "Banana");
    expect((await resource(warlock, "warlock-fiendish-resilience")).choice).toBe("Fire");
  });

  it("isn't there before warlock level 10", async () => {
    const warlock = await createCharacterFromOnboarding({ ...BASE, className: "Warlock", subclass: "the-fiend", level: 9 });
    expect((await listCharacterResources(warlock)).some((r) => r.definition.id === "warlock-fiendish-resilience")).toBe(
      false
    );
  });
});

it("2014 Dwarf offers the three SRD tool picks", () => {
  expect(getRulesetCatalog("5e").races.find((r) => r.id === "dwarf")?.toolChoice?.options).toEqual([
    "Smith's tools",
    "Brewer's supplies",
    "Mason's tools",
  ]);
});
