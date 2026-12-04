import { createContext, useContext } from "react";
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from "react-native";
import { useFontScale } from "../features/settings/FontScaleContext";

const DEFAULT_FONT_SIZE = 14;

// Optional default fontFamily for every Text/TextInput below the provider.
// An explicit fontFamily in a component's style still wins.
const DefaultFontFamilyContext = createContext<string | undefined>(undefined);
export const DefaultFontFamilyProvider = DefaultFontFamilyContext.Provider;

// Most sizes in the app are hardcoded in StyleSheets, so the user's font-size
// setting is applied here: every Text/TextInput multiplies its fontSize (and
// lineHeight) by the scale. Import Text/TextInput from this file, not from
// react-native.
function scaleStyle<T>(style: T, scale: number, defaultFontFamily: string | undefined): T {
  if (scale === 1 && !defaultFontFamily) return style;
  const flat = (StyleSheet.flatten(style as never) ?? {}) as TextStyle;
  return {
    ...(defaultFontFamily ? { fontFamily: defaultFontFamily } : null),
    ...flat,
    fontSize: (flat.fontSize ?? DEFAULT_FONT_SIZE) * scale,
    ...(flat.lineHeight != null ? { lineHeight: flat.lineHeight * scale } : null),
  } as T;
}

export function Text({ style, ...rest }: TextProps) {
  const { fontScale } = useFontScale();
  const defaultFontFamily = useContext(DefaultFontFamilyContext);
  return <RNText {...rest} style={scaleStyle(style, fontScale, defaultFontFamily)} />;
}

export function TextInput({ style, ...rest }: TextInputProps) {
  const { fontScale } = useFontScale();
  const defaultFontFamily = useContext(DefaultFontFamilyContext);
  return <RNTextInput {...rest} style={scaleStyle(style, fontScale, defaultFontFamily)} />;
}
