import { THEME_FAMILIES, type ThemeFamilyId } from "../../../theme/colors";
import {
  FALLBACK_THEME_FAMILY,
  FREE_CAMPAIGN_LIMIT,
  canCreateCampaign,
  isCampaignLocked,
  FREE_CHARACTER_LIMIT,
  FREE_THEME_FAMILIES,
  canCreateCharacter,
  effectiveThemeFamily,
  freeSlotsLeftAfterCreate,
  isThemeLocked,
} from "../entitlements";

describe("character limit", () => {
  it("allows creating up to the free limit", () => {
    expect(FREE_CHARACTER_LIMIT).toBe(3);
    expect(canCreateCharacter(0, false)).toBe(true);
    expect(canCreateCharacter(2, false)).toBe(true);
    expect(canCreateCharacter(3, false)).toBe(false);
    expect(canCreateCharacter(7, false)).toBe(false);
  });

  it("is unlimited once unlocked", () => {
    expect(canCreateCharacter(3, true)).toBe(true);
    expect(canCreateCharacter(500, true)).toBe(true);
  });
});

describe("campaign limit", () => {
  it("allows one campaign for free users", () => {
    expect(FREE_CAMPAIGN_LIMIT).toBe(1);
    expect(canCreateCampaign(0, false)).toBe(true);
    expect(canCreateCampaign(1, false)).toBe(false);
    expect(canCreateCampaign(4, false)).toBe(false);
  });

  it("is unlimited once unlocked", () => {
    expect(canCreateCampaign(1, true)).toBe(true);
    expect(canCreateCampaign(50, true)).toBe(true);
  });
});

describe("campaign lock", () => {
  it("locks every campaign past the first for free users", () => {
    expect(isCampaignLocked(0, false)).toBe(false);
    expect(isCampaignLocked(1, false)).toBe(true);
    expect(isCampaignLocked(4, false)).toBe(true);
  });

  it("locks nothing once unlocked", () => {
    expect(isCampaignLocked(0, true)).toBe(false);
    expect(isCampaignLocked(4, true)).toBe(false);
  });
});

describe("upgrade upsell", () => {
  it("shows when starting the 2nd and 3rd characters", () => {
    expect(freeSlotsLeftAfterCreate(0, false)).toBeNull();
    expect(freeSlotsLeftAfterCreate(1, false)).toBe(1);
    expect(freeSlotsLeftAfterCreate(2, false)).toBe(0);
  });

  it("does not show at the limit (the hard block shows instead) or once unlocked", () => {
    expect(freeSlotsLeftAfterCreate(3, false)).toBeNull();
    expect(freeSlotsLeftAfterCreate(1, true)).toBeNull();
    expect(freeSlotsLeftAfterCreate(2, true)).toBeNull();
  });
});

describe("themes", () => {
  const allFamilies = Object.keys(THEME_FAMILIES) as ThemeFamilyId[];

  it("only lists real themes as free, including the fallback", () => {
    for (const id of FREE_THEME_FAMILIES) expect(allFamilies).toContain(id);
    expect(FREE_THEME_FAMILIES).toContain(FALLBACK_THEME_FAMILY);
  });

  it("keeps roughly half the themes free and the Custom builder paid", () => {
    expect(FREE_THEME_FAMILIES).toHaveLength(5);
    expect(isThemeLocked("custom", false)).toBe(true);
  });

  it("locks paid themes only while not unlocked", () => {
    expect(isThemeLocked("galaxy", false)).toBe(true);
    expect(isThemeLocked("galaxy", true)).toBe(false);
    expect(isThemeLocked("classic", false)).toBe(false);
  });

  it("shows the fallback in place of a locked saved theme", () => {
    expect(effectiveThemeFamily("steampunk", false)).toBe(FALLBACK_THEME_FAMILY);
    expect(effectiveThemeFamily("steampunk", true)).toBe("steampunk");
    expect(effectiveThemeFamily("journal", false)).toBe("journal");
  });
});
