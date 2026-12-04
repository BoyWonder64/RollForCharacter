/**
 * "Unlock everything" purchase settings: one non-consumable product that lifts
 * the free-tier limits in entitlements.ts (character count and paid themes).
 *
 * SUPPORTER_ENABLED is the master switch. While it is false the app shows no
 * purchase UI, never talks to the store, and applies NO limits (everything is
 * free). Turn it on only once the product exists in the Play Console, or free
 * users would hit the limits with nothing to buy.
 *
 * Before flipping it on:
 *   1. Create a one-time (non-consumable) product in the Play Console whose
 *      product ID matches SUPPORTER_PRODUCT_ID.
 *   2. Build a development build (`eas build --profile development`) — store
 *      billing does not work in Expo Go or on web.
 *   3. Add your Google account as a license tester to buy without being charged.
 */
export const SUPPORTER_ENABLED = false;

/** Must match the product ID in the Play Console (and App Store Connect later). */
export const SUPPORTER_PRODUCT_ID = "unlock_everything";
