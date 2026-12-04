import Constants, { ExecutionEnvironment } from "expo-constants";

export type IapModule = typeof import("expo-iap");

let cached: IapModule | null | undefined;

/**
 * Loads expo-iap lazily so screens never crash where the native billing module
 * is missing (Expo Go). Returns null when store billing isn't available.
 * The web build uses iapModule.web.ts instead, which always returns null.
 */
export function loadIapModule(): IapModule | null {
  if (cached !== undefined) return cached;
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    cached = null;
    return cached;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require("expo-iap") as IapModule;
  } catch {
    cached = null;
  }
  return cached;
}
