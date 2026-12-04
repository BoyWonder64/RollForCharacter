import { MONSTERS_5E } from "../../../data/monsters";
import { MONSTER_PROFICIENCIES } from "../../../data/monsterProficiencies";
import { monsterSaveBonus, monsterSkills, parseSpellcasting, spellUseKey } from "../monsterRolls";
import { loadInitiativeState, parseInitiativeState, saveInitiativeState, clearInitiativeState } from "../initiativeState";

const aboleth = MONSTERS_5E.find((m) => m.slug === "srd_aboleth")!;
const scores = {
  strength: aboleth.strength,
  dexterity: aboleth.dexterity,
  constitution: aboleth.constitution,
  intelligence: aboleth.intelligence,
  wisdom: aboleth.wisdom,
  charisma: aboleth.charisma,
};

describe("monster proficiencies", () => {
  it("every proficiency entry belongs to a catalog monster", () => {
    const slugs = new Set(MONSTERS_5E.map((m) => m.slug));
    expect(Object.keys(MONSTER_PROFICIENCIES).filter((k) => !slugs.has(k))).toEqual([]);
  });

  it("uses the listed save when proficient, the ability modifier otherwise", () => {
    expect(monsterSaveBonus("srd_aboleth", scores, "constitution")).toEqual({ bonus: 6, proficient: true });
    expect(monsterSaveBonus("srd_aboleth", scores, "strength")).toEqual({ bonus: 5, proficient: false });
    expect(monsterSaveBonus(null, scores, "constitution")).toEqual({ bonus: 2, proficient: false });
  });

  it("maps open5e skill keys onto the app's skills", () => {
    expect(monsterSkills("srd_aboleth")).toEqual([
      { id: "history", name: "History", ability: "intelligence", bonus: 12 },
      { id: "perception", name: "Perception", ability: "wisdom", bonus: 10 },
    ]);
    expect(monsterSkills(null)).toEqual([]);
    // Every skill key in the data resolves to a known skill.
    for (const [slug, entry] of Object.entries(MONSTER_PROFICIENCIES)) {
      expect(monsterSkills(slug)).toHaveLength(Object.keys(entry.skills).length);
    }
  });
});

describe("parseSpellcasting", () => {
  it("reads a 2014 slot caster", () => {
    const archmage = MONSTERS_5E.find((m) => m.slug === "srd_archmage")!;
    const entry = archmage.traits.find((t) => t.name === "Spellcasting")!;
    const parsed = parseSpellcasting(entry.name, entry.description)!;
    expect(parsed.ability).toBe("intelligence");
    expect(parsed.saveDc).toBe(17);
    expect(parsed.attackBonus).toBe(9);
    expect(parsed.groups[0]).toMatchObject({ label: "Cantrips", kind: "atWill" });
    expect(parsed.groups[1]).toEqual({
      key: "1st level",
      label: "1st level",
      kind: "slots",
      uses: 4,
      spells: ["detect magic", "identify", "mage armor", "magic missile"],
    });
    expect(parsed.groups).toHaveLength(10);
  });

  it("reads 2014 innate and 2024 per-day lists", () => {
    const innate = parseSpellcasting(
      "Innate Spellcasting",
      "The couatl's spellcasting ability is Charisma (spell save DC 14).\n\nAt will: detect magic\n3/day each: bless, shield\n1/day each: dream"
    )!;
    expect(innate.saveDc).toBe(14);
    expect(innate.attackBonus).toBeNull();
    expect(innate.groups.map((g) => [g.kind, g.uses, g.spells.length])).toEqual([
      ["atWill", 0, 1],
      ["each", 3, 2],
      ["each", 1, 1],
    ]);

    const lich = parseSpellcasting(
      "Spellcasting",
      "The lich casts one of the following spells, using Intelligence as the spellcasting ability (spell save DC 20):\n\n- **At Will:** Detect Magic, Fireball\n- **2/Day Each:** Animate Dead, Plane Shift"
    )!;
    expect(lich.groups[1]).toMatchObject({ kind: "each", uses: 2, spells: ["Animate Dead", "Plane Shift"] });
  });

  it("ignores non-spellcasting entries and prose-only spellcasting", () => {
    expect(parseSpellcasting("Bite", "At will: nothing")).toBeNull();
    expect(parseSpellcasting("Innate Spellcasting (1/Day)", "The mephit can innately cast blur.")).toBeNull();
  });

  it("builds distinct use keys per group and spell", () => {
    const group = { key: "3/day each", label: "3/day each", kind: "each" as const, uses: 3, spells: ["bless"] };
    expect(spellUseKey("Innate Spellcasting", group, "bless")).toBe("Innate Spellcasting#3/day each#bless");
    expect(spellUseKey("Innate Spellcasting", group)).toBe("Innate Spellcasting#3/day each");
  });
});

describe("initiative state", () => {
  it("parses defensively", () => {
    expect(parseInitiativeState(null)).toEqual({ round: 1, turnKey: null });
    expect(parseInitiativeState("not json")).toEqual({ round: 1, turnKey: null });
    expect(parseInitiativeState('{"round":0,"turnKey":5}')).toEqual({ round: 1, turnKey: null });
    expect(parseInitiativeState('{"round":4,"turnKey":"c12"}')).toEqual({ round: 4, turnKey: "c12" });
  });

  it("round-trips through storage and clears", async () => {
    await saveInitiativeState({ round: 3, turnKey: "p2" });
    expect(await loadInitiativeState()).toEqual({ round: 3, turnKey: "p2" });
    await clearInitiativeState();
    expect(await loadInitiativeState()).toEqual({ round: 1, turnKey: null });
  });
});
