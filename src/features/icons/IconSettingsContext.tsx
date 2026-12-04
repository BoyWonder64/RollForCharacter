import { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const ENABLED_STORAGE_KEY = "rollforcharacter.iconsEnabled";

type IconSettingsContextValue = {
  iconsEnabled: boolean;
  setIconsEnabled: (value: boolean) => void;
};

const IconSettingsContext = createContext<IconSettingsContextValue | null>(null);

export function IconSettingsProvider({ children }: { children: React.ReactNode }) {
  const [iconsEnabled, setIconsEnabledState] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(ENABLED_STORAGE_KEY).then((stored) => {
      if (stored === "false") setIconsEnabledState(false);
    });
  }, []);

  function setIconsEnabled(value: boolean) {
    setIconsEnabledState(value);
    AsyncStorage.setItem(ENABLED_STORAGE_KEY, String(value)).catch(() => {});
  }

  return (
    <IconSettingsContext.Provider value={{ iconsEnabled, setIconsEnabled }}>
      {children}
    </IconSettingsContext.Provider>
  );
}

export function useIconSettings(): IconSettingsContextValue {
  const ctx = useContext(IconSettingsContext);
  if (!ctx) throw new Error("useIconSettings must be used within an IconSettingsProvider");
  return ctx;
}
