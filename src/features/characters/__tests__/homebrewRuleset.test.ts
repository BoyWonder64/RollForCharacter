import {
  CUSTOM_OPTION_ID,
  HOMEBREW_RULESET,
  RULESETS,
  describeRuleset,
  getRulesetCatalog,
  isHomebrewRuleset,
} from "../../../data/rulesets";
import { createCharacterFromOnboarding, type OnboardingCharacterInput } from "../characterRepo";
import { getClassDefinitionForCharacter, getRaceDefinitionForCharacter } from "../characterCalculations";
import {
  createHomebrewArmor,
  createHomebrewWeapon,
  listHomebrewArmorDefinitions,
  listHomebrewWeaponDefinitions,
  parseHomebrewGearId,
} from "../gearRepo";
import { createHomebrewClass, createHomebrewRace } from "../homebrewRepo";

jest.mock("../../../db/client");

function makeInput(overrides: Partial<OnboardingCharacterInput> = {}): OnboardingCharacterInput {
  return {
    name: "Homebrew Hero",
    ruleset: HOMEBREW_RULESET,
    race: "Emberkin",
    className: "Runeblade",
    background: "",
    level: 1,
    maxHp: 10,
    armorClass: 12,
    speed: 35,
    proficiencyBonus: 2,
    strength: 10,
    dexterity: 14,
    constitution: 12,
    intelligence: 10,
    wisdom: 10,
    charisma: 10,
    ...overrides,
  };
}

describe("Homebrew ruleset catalog", () => {
  it("is registered alongside the built-in editions, which are all still there", () => {
    expect(Object.keys(RULESETS)).toEqual(expect.arrayContaining(["5e", "5e-2024", "3.5e", HOMEBREW_RULESET]));
    expect(getRulesetCatalog(HOMEBREW_RULESET).id).toBe(HOMEBREW_RULESET);
  });

  it("has no built-in content but keeps a skill list for checks", () => {
    const catalog = getRulesetCatalog(HOMEBREW_RULESET);
    expect(catalog.homebrewOnly).toBe(true);
    expect(catalog.races).toHaveLength(0);
    expect(catalog.classes).toHaveLength(0);
    expect(catalog.spells).toHaveLength(0);
    expect(catalog.weapons).toHaveLength(0);
    expect(catalog.armor).toHaveLength(0);
    expect(catalog.skills.length).toBeGreaterThan(0);
  });

  it("describes itself instead of showing zero counts", () => {
    expect(describeRuleset(getRulesetCatalog(HOMEBREW_RULESET))).not.toMatch(/0 classes/);
    expect(describeRuleset(getRulesetCatalog("5e"))).toMatch(/classes · .* races · .* spells/);
  });

  it("isHomebrewRuleset only matches the Homebrew id", () => {
    expect(isHomebrewRuleset(HOMEBREW_RULESET)).toBe(true);
    expect(isHomebrewRuleset("5e")).toBe(false);
    expect(isHomebrewRuleset(undefined)).toBe(false);
  });

  it("resolves any race/class name to the custom builders' data", () => {
    const character = {
      ruleset: HOMEBREW_RULESET,
      race: "Emberkin",
      className: "Runeblade",
      customClassHitDie: 10,
      customClassSavingThrows: "strength,wisdom",
      customRaceSpeed: 35,
    };
    expect(getRaceDefinitionForCharacter(character).id).toBe(CUSTOM_OPTION_ID);
    const klass = getClassDefinitionForCharacter(character);
    expect(klass.id).toBe(CUSTOM_OPTION_ID);
    expect(klass.hitDie).toBe(10);
    expect(klass.savingThrows).toEqual(["strength", "wisdom"]);
  });
});

describe("createCharacterFromOnboarding with house rules and library picks", () => {
  it("saves the house rules chosen during onboarding", async () => {
    const created = await createCharacterFromOnboarding(
      makeInput({
        houseRules: {
          homebrewEnabled: true,
          extraConcentrationSlots: 1,
          deathSaveSuccessesNeeded: 2,
          deathSaveFailuresNeeded: 4,
          critRangeMin: 19,
          attunementLimit: 5,
          abilityScoreMax: 24,
          inspirationMax: 3,
        },
      }),
    );
    expect(created).toMatchObject({
      ruleset: HOMEBREW_RULESET,
      homebrewEnabled: true,
      extraConcentrationSlots: 1,
      deathSaveSuccessesNeeded: 2,
      deathSaveFailuresNeeded: 4,
      critRangeMin: 19,
      attunementLimit: 5,
      abilityScoreMax: 24,
      inspirationMax: 3,
    });
  });

  it("keeps stock rules when no house rules are passed", async () => {
    const created = await createCharacterFromOnboarding(makeInput({ ruleset: "5e" }));
    expect(created.homebrewEnabled).toBe(false);
    expect(created.critRangeMin).toBe(20);
  });

  it("records library backpointers for a race/class picked from the homebrew library", async () => {
    const raceId = await createHomebrewRace("5e", { name: "Emberkin", speed: 35 });
    const classId = await createHomebrewClass(HOMEBREW_RULESET, { name: "Runeblade", hitDie: 10 });
    const created = await createCharacterFromOnboarding(
      makeInput({ homebrewRaceId: raceId, homebrewClassId: classId }),
    );
    expect(created.homebrewRaceId).toBe(raceId);
    expect(created.homebrewClassId).toBe(classId);
    expect(created.homebrewSubclassId).toBeNull();
  });
});

describe("homebrew gear as picker catalog", () => {
  it("lists library weapons and armor from every ruleset with routable ids", async () => {
    await createHomebrewWeapon("3.5e", { name: "Picker Glaive", damageDice: "1d10", properties: ["Reach", "Heavy"] });
    await createHomebrewArmor("5e-2024", { name: "Picker Shell", baseArmorClass: 13, dexModifier: "max2" });

    const weapon = (await listHomebrewWeaponDefinitions()).find((w) => w.name === "Picker Glaive");
    expect(weapon).toBeDefined();
    expect(weapon?.properties).toEqual(["Reach", "Heavy"]);
    expect(parseHomebrewGearId(weapon!.id)).toEqual(expect.any(Number));

    const armor = (await listHomebrewArmorDefinitions()).find((a) => a.name === "Picker Shell");
    expect(armor?.baseArmorClass).toBe(13);
    expect(armor?.dexModifier).toBe("max2");
  });

  it("parseHomebrewGearId ignores real catalog ids", () => {
    expect(parseHomebrewGearId("longsword")).toBeNull();
    expect(parseHomebrewGearId("homebrew-12")).toBe(12);
    expect(parseHomebrewGearId("homebrew-abc")).toBeNull();
  });
});
