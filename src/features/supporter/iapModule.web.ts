export type IapModule = typeof import("expo-iap");

/** No store billing on web — keeps expo-iap out of the web bundle entirely. */
export function loadIapModule(): IapModule | null {
  return null;
}
