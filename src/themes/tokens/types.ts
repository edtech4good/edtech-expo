// Pure type definitions for theme tokens. This module (and every module it
// imports) must stay free of react-native imports so it can be loaded by a
// plain node/tsx script (see src/themes/__tests__/themeParity.ts).

export interface ThemeCard {
  light: string;
  primary: string;
  highlight: string;
}

export interface ThemeColors {
  primary: string;
  primaryLight: string;
  primaryDark: string;
  primaryPressed: string;
  onPrimary: string;

  secondary: string;
  secondaryLight: string;
  secondaryDark: string;
  onSecondary: string;

  background: string;
  onBackground: string;

  surface: string;
  onSurface: string;

  surfaceVariant: string;
  onSurfaceVariant: string;

  outline: string;
  divider: string;
  progressTrack: string;
  placeholder: string;
  shadow: string;

  error: string;
  /** Text in the error hue on the 8% error tint (the "Not quite" title): `error` is 4.46:1 there, this is 5.05:1. */
  errorText: string;
  customAppBar: string;
  customHeaderTitle: string;

  selection: string;
  /** The border of a picked, not yet graded answer option. The kids design keeps it apart from `success`, so a choice never looks like a right answer. */
  selectionBorder: string;
  /** Text on a selected option (the label beside the selection ring). `selection` itself is 4.14:1 on white, fine for the ring (3:1) but under 4.5:1 for 14px text; this darker teal is 4.77:1. */
  selectionText: string;
  success: string;
  onSuccess: string;
  /** Text-only "Done" color for status words (lesson row status, step-dot labels) — a darker green than the `success` disc fill so 14/12px text stays readable on white. Also used as the done step dot's fill (LessonStepDots), not just the "Done" label text. */
  successText: string;
  warning: string;
  warningText: string;
  lessonChip: string;
  videoAccent: string;

  cards: ThemeCard[];
}

export type FontRole = 'display' | 'body' | 'mono';

export interface ThemeFontsForLanguage {
  display: string;
  body: string;
  mono: string;
}

export interface ThemeFonts {
  en: ThemeFontsForLanguage;
  km: ThemeFontsForLanguage;
}

// Locale- (and form-factor-) aware type scale — design v2.1 "Khmer type
// scale" (docs handoff §v2.1 additions). Kept local rather than importing
// FontWeight from @/constants: that barrel re-exports CardColor.ts, which
// imports react-native, and this module (like the rest of tokens/) must stay
// loadable by plain node/tsx (see themeParity.ts).
export type TypeScaleWeight = 'normal' | 'semi' | 'bold';

export interface TypeRoleSpec {
  fontSize: number;
  lineHeight: number;
  weight: TypeScaleWeight;
}

/** screenTitle/cardTitle/button/body/caption/eyebrow — the six roles the
 * v2.1 Khmer type scale spec calls out. */
export type TypeScaleRole =
  | 'screenTitle'
  | 'cardTitle'
  | 'button'
  | 'body'
  | 'caption'
  | 'eyebrow';

export type TypeScaleForFormFactor = Record<TypeScaleRole, TypeRoleSpec>;

export interface TypeScaleForLanguage {
  phone: TypeScaleForFormFactor;
  /** Corporate promotes only the titles on tablet (per the handoff); kids
   * promotes every role. */
  tablet: TypeScaleForFormFactor;
}

export interface ThemeTypeScale {
  en: TypeScaleForLanguage;
  km: TypeScaleForLanguage;
}

export interface ThemeRadii {
  pill: number;
  card: number;
  input: number;
  dialog: number;
  media: number;
  imageWell: number;
}

export interface ThemeShadows {
  glow: string;
  card: string;
}

/** How much the question kit's tile and caption text is enlarged, per form
 * factor. */
export interface ThemeKitScale {
  phone: number;
  tablet: number;
}

export interface ThemeButtonSizes {
  lg: number;
  md: number;
  sm: number;
}

/** The shape of AppButton. */
export interface ThemeButton {
  radius: number;
  /** Border of the outlined (secondary) variant. */
  outlineWidth: number;
  /** Whether filled buttons cast a coloured glow. */
  glow: boolean;
  height: ThemeButtonSizes;
  fontSize: ThemeButtonSizes;
}

/** A colour of the theme, by name. */
type ThemeColorName = Exclude<keyof ThemeColors, 'cards'>;

/** The look of ProgressBar's default variant. */
export interface ThemeProgressBar {
  /** Used when no height is passed. */
  height: number;
  track: ThemeColorName;
  fill: ThemeColorName;
  /** Width of the edge round the track; 0 draws none. */
  outlineWidth: number;
  outline: ThemeColorName;
}

export interface ThemeTokens {
  name: 'kids' | 'corporate';
  colors: ThemeColors;
  fonts: ThemeFonts;
  radii: ThemeRadii;
  shadows: ThemeShadows;
  typeScale: ThemeTypeScale;
  kitScale: ThemeKitScale;
  button: ThemeButton;
  progressBar: ThemeProgressBar;
}
