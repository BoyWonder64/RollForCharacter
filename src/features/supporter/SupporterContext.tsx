import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Alert, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ExpoPurchaseError, Purchase } from "expo-iap";
import { loadIapModule } from "./iapModule";
import { SUPPORTER_ENABLED, SUPPORTER_PRODUCT_ID } from "./supporterConfig";
import { useDeveloperMode } from "../settings/DeveloperModeContext";

const STORAGE_KEY = "rollforcharacter.supporter";
const TEST_SWITCH_STORAGE_KEY = "rollforcharacter.testSupporter";

/**
 * TESTING ONLY -- REMOVE BEFORE RELEASE (see PLAY_STORE_CHECKLIST.md).
 * Adds a "Supporter Edition" switch to Settings -> Advanced. While Developer
 * mode is on, that switch decides free vs Supporter and the store is ignored;
 * with Developer mode off, the real purchase state applies. Works in every
 * build, including Play internal-test builds. To remove: set this to false
 * (or delete the switch and the testOverride code below).
 */
export const SUPPORTER_TEST_SWITCH = true;
/** Stand-in price shown while the test switch is in control. */
const TEST_PRICE = "$0.00 (test)";

type SupporterContextValue = {
  /** True when the flag is on and the store is reachable on this device. */
  available: boolean;
  /** Owns the unlock purchase (cached locally so it works offline). */
  isSupporter: boolean;
  /**
   * True when the free-tier limits don't apply: the purchase is owned, the
   * purchase feature is switched off (SUPPORTER_ENABLED), or this is the web
   * build, which has no store to buy from.
   */
  unlocked: boolean;
  /** Localized price from the store, e.g. "$1.99"; null until loaded. */
  price: string | null;
  busy: boolean;
  purchase: () => Promise<void>;
  restore: () => Promise<void>;
  /** Explains a locked feature and offers the purchase (or says the store is unavailable). */
  promptUnlock: (reason: string) => void;
  /**
   * Non-blocking upsell: mentions the purchase, then runs onContinue unless
   * the user chooses to buy. Skipped (onContinue runs right away) when the
   * store isn't reachable, so there's never a pitch for something they can't buy.
   */
  offerUpgrade: (message: string, onContinue: () => void) => void;
  /** Testing only: the Developer-mode "Supporter Edition" switch's value. */
  testSupporter: boolean;
  setTestSupporter: (value: boolean) => void;
};

const SupporterContext = createContext<SupporterContextValue | null>(null);

function ownsSupporter(purchases: Purchase[]): Purchase | undefined {
  return purchases.find(
    (p) => p.productId === SUPPORTER_PRODUCT_ID && p.purchaseState === "purchased",
  );
}

export function SupporterProvider({ children }: { children: React.ReactNode }) {
  const [isSupporter, setIsSupporterState] = useState(false);
  const [connected, setConnected] = useState(false);
  const [price, setPrice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Only thank the user for purchases they started in this session; iOS
  // replays old transactions on launch and those shouldn't pop an alert.
  const userStartedPurchase = useRef(false);
  const { developerMode } = useDeveloperMode();
  const [testSupporter, setTestSupporterState] = useState(false);
  // The test switch is in control only while Developer mode is on.
  const previewActive = SUPPORTER_TEST_SWITCH && developerMode;

  const setTestSupporter = useCallback((value: boolean) => {
    setTestSupporterState(value);
    AsyncStorage.setItem(TEST_SWITCH_STORAGE_KEY, String(value)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!SUPPORTER_TEST_SWITCH) return;
    AsyncStorage.getItem(TEST_SWITCH_STORAGE_KEY).then((stored) => {
      if (stored === "true") setTestSupporterState(true);
    });
  }, []);

  const setIsSupporter = useCallback((value: boolean) => {
    setIsSupporterState(value);
    AsyncStorage.setItem(STORAGE_KEY, String(value)).catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      if (stored === "true") setIsSupporterState(true);
    });
  }, []);

  /** Ask the store what this Google/Apple account owns. Revokes on refund. */
  const syncOwnership = useCallback(async (): Promise<boolean> => {
    const iap = loadIapModule();
    if (!iap) return false;
    const purchases = await iap.getAvailablePurchases();
    const owned = ownsSupporter(purchases);
    if (owned) {
      // Covers a purchase that completed but wasn't acknowledged (app killed
      // mid-flow). Google auto-refunds unacknowledged purchases after 3 days.
      if (owned.store !== "apple" && !("isAcknowledgedAndroid" in owned && owned.isAcknowledgedAndroid)) {
        await iap.finishTransaction({ purchase: owned, isConsumable: false }).catch(() => {});
      }
    }
    setIsSupporter(Boolean(owned));
    return Boolean(owned);
  }, [setIsSupporter]);

  useEffect(() => {
    if (!SUPPORTER_ENABLED) return;
    const iap = loadIapModule();
    if (!iap) return;

    let cancelled = false;

    const updated = iap.purchaseUpdatedListener(async (purchase: Purchase) => {
      if (purchase.productId !== SUPPORTER_PRODUCT_ID) return;
      if (purchase.purchaseState === "pending") {
        if (userStartedPurchase.current) {
          Alert.alert(
            "Payment pending",
            "Your payment is processing. Everything unlocks once it goes through.",
          );
        }
        setBusy(false);
        return;
      }
      if (purchase.purchaseState !== "purchased") return;
      try {
        await iap.finishTransaction({ purchase, isConsumable: false });
      } catch {
        // Retried by syncOwnership on next launch.
      }
      setIsSupporter(true);
      setBusy(false);
      if (userStartedPurchase.current) {
        userStartedPurchase.current = false;
        Alert.alert("Thank you!", "Unlimited characters, unlimited campaigns and every theme are now unlocked.");
      }
    });

    const failed = iap.purchaseErrorListener((error: ExpoPurchaseError) => {
      setBusy(false);
      userStartedPurchase.current = false;
      if (
        error.code === iap.ErrorCode.UserCancelled ||
        error.code === iap.ErrorCode.PurchaseInProgress
      ) {
        return;
      }
      if (error.code === iap.ErrorCode.AlreadyOwned) {
        syncOwnership().catch(() => {});
        return;
      }
      Alert.alert("Purchase failed", iap.getUserFriendlyErrorMessage(error));
    });

    (async () => {
      try {
        await iap.initConnection();
        if (cancelled) return;
        setConnected(true);
        const products = await iap.fetchProducts({ skus: [SUPPORTER_PRODUCT_ID], type: "in-app" });
        const product = products?.find((p) => p.id === SUPPORTER_PRODUCT_ID);
        if (!cancelled && product) setPrice(product.displayPrice);
        if (!cancelled) await syncOwnership();
      } catch {
        // Offline or store unavailable: keep the cached supporter state.
      }
    })();

    return () => {
      cancelled = true;
      updated.remove();
      failed.remove();
      iap.endConnection().catch(() => {});
    };
  }, [setIsSupporter, syncOwnership]);

  const purchase = useCallback(async () => {
    if (previewActive) {
      setTestSupporter(true);
      Alert.alert("Test purchase", "Simulated: the Supporter Edition switch is now on. Nothing was charged.");
      return;
    }
    const iap = loadIapModule();
    if (!iap || busy) return;
    setBusy(true);
    userStartedPurchase.current = true;
    try {
      // Outcome arrives through the listeners above, not this return value.
      await iap.requestPurchase({
        request: {
          apple: { sku: SUPPORTER_PRODUCT_ID },
          google: { skus: [SUPPORTER_PRODUCT_ID] },
        },
        type: "in-app",
      });
    } catch {
      setBusy(false);
      userStartedPurchase.current = false;
    }
  }, [busy, previewActive, setTestSupporter]);

  const restore = useCallback(async () => {
    if (previewActive) {
      Alert.alert("Test mode", "Restore isn't simulated. Use the Supporter Edition switch in Settings → Advanced, or turn Developer mode off to use the real store.");
      return;
    }
    const iap = loadIapModule();
    if (!iap || busy) return;
    setBusy(true);
    try {
      await iap.restorePurchases();
      const owned = await syncOwnership();
      Alert.alert(
        owned ? "Purchase restored" : "Nothing to restore",
        owned
          ? "Everything is unlocked on this device. Thank you!"
          : "No unlock purchase was found for this store account.",
      );
    } catch {
      Alert.alert("Couldn't reach the store", "Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }, [busy, previewActive, syncOwnership]);

  const realAvailable = SUPPORTER_ENABLED && connected && price !== null;
  const realUnlocked = !SUPPORTER_ENABLED || Platform.OS === "web" || isSupporter;
  // While the test switch is in control, the store counts as reachable (so
  // prompts and upsells show) and ownership comes from the switch.
  const available = previewActive ? true : realAvailable;
  const shownPrice = previewActive ? TEST_PRICE : price;
  const unlocked = previewActive ? testSupporter : realUnlocked;
  const shownIsSupporter = previewActive ? testSupporter : isSupporter;

  const promptUnlock = useCallback(
    (reason: string) => {
      if (!available) {
        Alert.alert(
          "Unlock everything",
          `${reason}

The store isn't reachable right now. Check your connection and try again from Settings.`,
        );
        return;
      }
      Alert.alert("Unlock everything", `${reason}

A one-time purchase of ${shownPrice} unlocks unlimited characters, unlimited campaigns and every theme.`, [
        { text: "Not now", style: "cancel" },
        { text: "Restore", onPress: () => restore() },
        { text: `Unlock (${shownPrice})`, onPress: () => purchase() },
      ]);
    },
    [available, shownPrice, purchase, restore],
  );

  const offerUpgrade = useCallback(
    (message: string, onContinue: () => void) => {
      if (!available) {
        onContinue();
        return;
      }
      Alert.alert(
        "Supporter Edition",
        `${message}

A one-time purchase of ${shownPrice} unlocks unlimited characters, unlimited campaigns and every theme.`,
        [
          { text: `Buy (${shownPrice})`, onPress: () => purchase() },
          { text: "Continue", style: "cancel", onPress: onContinue },
        ],
        { cancelable: true, onDismiss: onContinue },
      );
    },
    [available, shownPrice, purchase],
  );

  return (
    <SupporterContext.Provider
      value={{
        available,
        isSupporter: shownIsSupporter,
        unlocked,
        price: shownPrice,
        busy,
        purchase,
        restore,
        promptUnlock,
        offerUpgrade,
        testSupporter,
        setTestSupporter,
      }}
    >
      {children}
    </SupporterContext.Provider>
  );
}

export function useSupporter(): SupporterContextValue {
  const ctx = useContext(SupporterContext);
  if (!ctx) throw new Error("useSupporter must be used within a SupporterProvider");
  return ctx;
}
