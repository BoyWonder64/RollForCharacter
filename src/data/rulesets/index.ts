import { RACES_5E } from "./5e/races";
import { CLASSES_5E } from "./5e/classes";
import { CLASS_PROGRESSIONS_5E } from "./5e/classProgression";
import { SPELLS_5E } from "./5e/spells";
import { SKILLS_5E } from "./5e/skills";
import { WEAPONS_5E } from "./5e/weapons";
import { ARMOR_5E } from "./5e/armor";
import { RACES_5E_2024 } from "./5e-2024/races";
import { CLASSES_5E_2024 } from "./5e-2024/classes";
import { CLASS_PROGRESSIONS_5E_2024 } from "./5e-2024/classProgression";
import { SPELLS_5E_2024 } from "./5e-2024/spells";
import { SKILLS_5E_2024 } from "./5e-2024/skills";
import { WEAPONS_5E_2024 } from "./5e-2024/weapons";
import { RACES_35E } from "./3.5e/races";
import { CLASSES_35E } from "./3.5e/classes";
import { CLASS_PROGRESSIONS_35E } from "./3.5e/classProgression";
import { SPELLS_35E } from "./3.5e/spells";
import { SKILLS_35E } from "./3.5e/skills";
import { WEAPONS_35E } from "./3.5e/weapons";
import { ARMOR_35E } from "./3.5e/armor";
import { SRD_LANGUAGES } from "./sharedLanguages";
import { HOMEBREW_RULESET, type RulesetCatalog } from "./types";
import { withPactMagic } from "./warlockPactMagic";

// Every ruleset the app supports is registered here; onboarding's ruleset
// picker and every lookup in this file reads from this record generically,
// so a new entry is immediately selectable with no UI changes needed.
export const RULESETS: Record<string, RulesetCatalog> = {
  "5e-2024": {
    id: "5e-2024",
    label: "5th Edition (2024)",
    races: RACES_5E_2024,
    classes: CLASSES_5E_2024,
    classProgressions: withPactMagic(CLASS_PROGRESSIONS_5E_2024),
    spells: SPELLS_5E_2024,
    skills: SKILLS_5E_2024,
    // Same armor stat table as 2014 (verified against SRD 5.2's armor list:
    // identical names and AC). Weapons share the same base stats too, but
    // 2024 adds a Weapon Mastery property per weapon -- see
    // 5e-2024/weapons.ts.
    weapons: WEAPONS_5E_2024,
    armor: ARMOR_5E,
    languages: SRD_LANGUAGES,
    // 2024 SRD: "Your character knows at least three languages: Common plus
    // two languages you roll or choose from the Standard Languages table" --
    // a universal chargen grant independent of species (verified against
    // the real document's "Choose Languages" section).
    universalLanguageGrant: { granted: ["common"], chooseCount: 2 },
    backgroundAbilityBonus: { totalPoints: 3, maxPerAbility: 2 },
  },
  "5e": {
    id: "5e",
    label: "5th Edition (2014)",
    races: RACES_5E,
    classes: CLASSES_5E,
    classProgressions: withPactMagic(CLASS_PROGRESSIONS_5E),
    spells: SPELLS_5E,
    skills: SKILLS_5E,
    weapons: WEAPONS_5E,
    armor: ARMOR_5E,
    languages: SRD_LANGUAGES,
  },
  "3.5e": {
    id: "3.5e",
    label: "3.5 Edition",
    races: RACES_35E,
    classes: CLASSES_35E,
    classProgressions: CLASS_PROGRESSIONS_35E,
    spells: SPELLS_35E,
    skills: SKILLS_35E,
    weapons: WEAPONS_35E,
    armor: ARMOR_35E,
  },
  // Fully homebrew: no built-in content, everything comes from the player's
  // homebrew library or the "Custom…" builders (see `homebrewOnly`). Skills
  // are the generic six-ability list so checks and the roller still work;
  // languages are free text (no catalog), same as 3.5e.
  [HOMEBREW_RULESET]: {
    id: HOMEBREW_RULESET,
    label: "Homebrew",
    races: [],
    classes: [],
    classProgressions: [],
    spells: [],
    skills: SKILLS_5E,
    weapons: [],
    armor: [],
    homebrewOnly: true,
  },
};

export const DEFAULT_RULESET = "5e-2024";

export function isHomebrewRuleset(ruleset: string | null | undefined): boolean {
  return ruleset === HOMEBREW_RULESET;
}

/** The ruleset list's one-line description (content counts, or what Homebrew means). */
export function describeRuleset(rs: RulesetCatalog): string {
  if (rs.homebrewOnly) return "Build everything yourself: your homebrew library, custom races and classes, and house rules";
  return `${rs.classes.length} classes · ${rs.races.length} races · ${rs.spells.length} spells`;
}

export function getRulesetCatalog(ruleset: string): RulesetCatalog {
  return RULESETS[ruleset] ?? RULESETS[DEFAULT_RULESET];
}

export type {
  ArmorCategory,
  ArmorDefinition,
  ClassDefinition,
  ClassFeature,
  ClassProgression,
  ClassTrait,
  EquipmentGrant,
  EquipmentLine,
  EquipmentOption,
  LanguageDefinition,
  RaceDefinition,
  RaceLanguageGrant,
  RaceTrait,
  RulesetCatalog,
  SkillDefinition,
  SpellDefinition,
  SpellSlotRow,
  Subclass,
  WeaponCategory,
  WeaponDefinition,
  WeaponProficiencyCategory,
} from "./types";
export {
  ALIGNMENTS,
  CUSTOM_OPTION_ID,
  HOMEBREW_RULESET,
  CUSTOM_RACE_FALLBACK,
  CUSTOM_CLASS_FALLBACK,
} from "./types";
