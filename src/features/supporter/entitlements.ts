import type { ThemeFamilyId } from "../../theme/colors";

/**
 * What the free version includes. The one-time "Unlock everything" purchase
 * lifts every limit here. Keep this file free of React/native imports so the rules
 * stay unit-testable.
 */

/** Characters a free user can have at once. Existing characters over the limit are never deleted. */
export const FREE_CHARACTER_LIMIT = 3;

/** Themes available without the purchase. Everything else (including Custom) is unlocked by it. */
export const FREE_THEME_FAMILIES: readonly ThemeFamilyId[] = ["classic", "crimson", "grimdark", "journal", "water"];

/** Shown in place of a locked theme (e.g. after a refund). Must be in FREE_THEME_FAMILIES. */
export const FALLBACK_THEME_FAMILY: ThemeFamilyId = "classic";

/**
 * DM campaigns a free user can have at once. Campaigns over the limit (e.g. after a
 * refund) are never deleted, only locked until the purchase is restored.
 */
export const FREE_CAMPAIGN_LIMIT = 1;

export function canCreateCampaign(existingCount: number, unlocked: boolean): boolean {
  return unlocked || existingCount < FREE_CAMPAIGN_LIMIT;
}

/** Free users can open only their first FREE_CAMPAIGN_LIMIT campaigns (by creation order). */
export function isCampaignLocked(index: number, unlocked: boolean): boolean {
  return !unlocked && index >= FREE_CAMPAIGN_LIMIT;
}

/** Shown when a free user tries to make or open a campaign past the free limit. */
export const CAMPAIGN_LIMIT_MESSAGE = `The free version includes ${FREE_CAMPAIGN_LIMIT} campaign. Get the Supporter Edition to run as many campaigns as you like.`;

export function canCreateCharacter(existingCount: number, unlocked: boolean): boolean {
  return unlocked || existingCount < FREE_CHARACTER_LIMIT;
}

/**
 * When a free user starts their 2nd and 3rd characters, the app mentions the
 * upgrade (without blocking). Returns how many free slots will be left after
 * the character being created, or null when no upsell should show.
 */
export function freeSlotsLeftAfterCreate(existingCount: number, unlocked: boolean): number | null {
  if (unlocked || existingCount < 1 || existingCount >= FREE_CHARACTER_LIMIT) return null;
  return FREE_CHARACTER_LIMIT - existingCount - 1;
}

/** Shown when a free user is at the limit and tries to make another character. */
export const CHARACTER_LIMIT_MESSAGE = `You've reached the free limit of ${FREE_CHARACTER_LIMIT} characters. Get the Supporter Edition for unlimited characters, or delete one to make room.`;

export function isThemeLocked(family: ThemeFamilyId, unlocked: boolean): boolean {
  return !unlocked && !FREE_THEME_FAMILIES.includes(family);
}

/**
 * The theme actually shown. A saved paid theme is displayed as the fallback
 * while locked, but the saved choice is left alone so it comes back as soon as
 * the purchase is restored.
 */
export function effectiveThemeFamily(family: ThemeFamilyId, unlocked: boolean): ThemeFamilyId {
  return isThemeLocked(family, unlocked) ? FALLBACK_THEME_FAMILY : family;
}
