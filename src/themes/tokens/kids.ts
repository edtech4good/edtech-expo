import { ThemeTokens } from './types';

// Kids palette. Warm cream/peach/rose tints and the brown secondary were
// replaced on 22 Sep 2026 by the design system's cool periwinkle/lavender/
// violet family; every other value is the historical palette.
const colors: ThemeTokens['colors'] = {
  primary: '#0B5FFF',
  primaryLight: '#E7EFFF',
  primaryDark: '#0843B2',
  primaryPressed: '#0843B2',
  onPrimary: '#FFFFFF',

  secondary: '#6D5BD0',
  secondaryLight: '#8F7FE8',
  secondaryDark: '#6D5BD0',
  onSecondary: '#FFFFFF',

  background: '#F1F5F9',
  onBackground: '#1E293B',

  surface: '#FFFFFF',
  onSurface: '#1E293B',

  surfaceVariant: '#E7EFFF',
  onSurfaceVariant: '#475569',

  outline: '#1E293B',
  divider: '#CBD5E1',
  // Track under the mint progress fill: #22DB8D on this slate is 3.01:1
  // (WCAG UI-component floor is 3:1).
  progressTrack: '#5A6B80',
  // 4.76:1 on white.
  placeholder: '#64748B',
  shadow: '#00000015',
  // White text and icons on it, and it as text on white, are 4.99:1.
  error: '#C7420A',
  // Text in the error hue on the 8% error tint (the result strip's title).
  errorText: '#B93C08',
  customAppBar: '#F8FAFC',
  customHeaderTitle: '#334155',

  // A picked answer is blue, so that it never reads as the green of a right
  // one. Selection ring: 5.13:1 on white (UI floor is 3:1).
  selection: '#0B5FFF',
  // Text on a selected option: 8.45:1 on white.
  selectionText: '#0843B2',
  // Picked option border: 5.13:1 on white.
  selectionBorder: '#0B5FFF',
  success: '#22DB8D',
  // Same value and same rationale as corporate: #064E32 on #22DB8D is 5.40:1.
  onSuccess: '#064E32',
  // "Done" status words and the "Correct" title: the same dark green as
  // corporate.
  successText: '#0F7A4F',
  warning: '#FFC228',
  // 7:1 and better on white and on the 18% warning tint.
  warningText: '#6B4B00',
  // White on it is 5.37:1.
  lessonChip: '#16729A',
  videoAccent: '#00A2E3',

  // Card Color. Exposed as DashboardCardColors (constants/CardColor.ts) and
  // cycled by index (index % length) by the kids card screens — no index
  // has a fixed grade meaning: 0 periwinkle, 1 lavender (orange accent),
  // 2 blue, 3 violet, 4 teal, 5 slate. Tints come from the EdTech for Good
  // design system (docs/design/design-system/tokens/colors.css in the
  // workspace): cream/peach/rose were retired in favour of these cool tints.
  cards: [
    {
      light: '#F5F6FF',
      primary: '#E8ECFF',
      highlight: '#0B5FFF',
    },
    {
      light: '#F3EEFF',
      primary: '#E6DDFF',
      highlight: '#FF640D',
    },
    {
      light: '#EAF2FF',
      primary: '#D6E6FF',
      highlight: '#3B82F6',
    },
    {
      light: '#E4E1F7',
      primary: '#B9B4E8',
      highlight: '#6D5BD0',
    },
    {
      light: '#E4F6F8',
      primary: '#CDEFF2',
      highlight: '#078A95',
    },
    {
      light: '#F8FAFC',
      primary: '#E2E8F0',
      highlight: '#475569',
    },
  ],
};

const fonts: ThemeTokens['fonts'] = {
  en: { display: 'Poppins', body: 'Poppins', mono: 'Poppins' },
  km: {
    display: 'NotoSansKhmer',
    body: 'NotoSansKhmer',
    mono: 'NotoSansKhmer',
  },
};

const radii: ThemeTokens['radii'] = {
  pill: 999,
  card: 8,
  input: 8,
  dialog: 12,
  media: 8,
  imageWell: 8,
};

const shadows: ThemeTokens['shadows'] = {
  glow: 'rgba(11,95,255,0.25)',
  card: '#00000015',
};

// Child-sized type: no role is smaller than corporate's and most are larger
// (screenTitle, the English cardTitle and the Khmer phone eyebrow are the same
// size), and every role, not only the titles, steps up on a tablet. Khmer line heights keep the
// 1.5x-1.9x leading the theme test checks.
const typeScale: ThemeTokens['typeScale'] = {
  en: {
    phone: {
      screenTitle: { fontSize: 28, lineHeight: 36, weight: 'bold' },
      cardTitle: { fontSize: 20, lineHeight: 28, weight: 'bold' },
      button: { fontSize: 16, lineHeight: 24, weight: 'semi' },
      body: { fontSize: 16, lineHeight: 24, weight: 'normal' },
      caption: { fontSize: 14, lineHeight: 20, weight: 'normal' },
      eyebrow: { fontSize: 13, lineHeight: 18, weight: 'normal' },
    },
    tablet: {
      screenTitle: { fontSize: 34, lineHeight: 42, weight: 'bold' },
      cardTitle: { fontSize: 24, lineHeight: 32, weight: 'bold' },
      button: { fontSize: 18, lineHeight: 26, weight: 'semi' },
      body: { fontSize: 18, lineHeight: 28, weight: 'normal' },
      caption: { fontSize: 16, lineHeight: 22, weight: 'normal' },
      eyebrow: { fontSize: 14, lineHeight: 20, weight: 'normal' },
    },
  },
  km: {
    phone: {
      screenTitle: { fontSize: 26, lineHeight: 44, weight: 'bold' },
      cardTitle: { fontSize: 20, lineHeight: 34, weight: 'bold' },
      button: { fontSize: 16, lineHeight: 28, weight: 'semi' },
      body: { fontSize: 16, lineHeight: 28, weight: 'normal' },
      caption: { fontSize: 14, lineHeight: 24, weight: 'normal' },
      eyebrow: { fontSize: 13, lineHeight: 22, weight: 'semi' },
    },
    tablet: {
      screenTitle: { fontSize: 32, lineHeight: 54, weight: 'bold' },
      cardTitle: { fontSize: 24, lineHeight: 40, weight: 'bold' },
      button: { fontSize: 18, lineHeight: 30, weight: 'semi' },
      body: { fontSize: 18, lineHeight: 32, weight: 'normal' },
      caption: { fontSize: 16, lineHeight: 28, weight: 'normal' },
      eyebrow: { fontSize: 14, lineHeight: 24, weight: 'semi' },
    },
  },
};

// The question kit's tile and caption text, as a multiple of its corporate
// sizes.
const kitScale: ThemeTokens['kitScale'] = { phone: 1.2, tablet: 1.35 };

const button: ThemeTokens['button'] = {
  radius: 8,
  outlineWidth: 3,
  glow: false,
  height: { lg: 56, md: 48, sm: 44 },
  fontSize: { lg: 18, md: 16, sm: 14 },
};

// A white track with a dark edge: on a dark track an empty bar looks full.
const progressBar: ThemeTokens['progressBar'] = {
  height: 8,
  track: 'surface',
  fill: 'primary',
  outlineWidth: 1,
  outline: 'outline',
};

const kidsTokens: ThemeTokens = {
  name: 'kids',
  colors,
  fonts,
  radii,
  shadows,
  typeScale,
  kitScale,
  button,
  progressBar,
};

export default kidsTokens;
