// Design tokens for Campus Psychology Consultation Platform
// Colors: Slate-blue text #1B2F3A, teal primary #13807D, soft teal background #EEF5F4,
// seafoam accent #7CC6B8, amber #E9A23B (warnings only), white page background
// Fonts: Playfair Display (headings), Inter (body)

export const themeTokens = {
  colors: {
    // Semantic colors
    slateBlue: "#1B2F3A",
    tealPrimary: "#13807D",
    softTealBg: "#EEF5F4",
    seafoamAccent: "#7CC6B8",
    amber: "#E9A23B",
    white: "#FFFFFF",
    
    // Derived
    textPrimary: "#1B2F3A",
    textSecondary: "#4A6572",
    bgPrimary: "#FFFFFF",
    bgSecondary: "#EEF5F4",
    borderColor: "#D4E4E1",
  },
  fonts: {
    heading: '"Playfair Display", serif',
    body: '"Inter", sans-serif',
  },
  spacing: {
    block: "24px", // minimum 24px between content blocks
  },
  radius: {
    card: "12px",
    button: "8px",
    chip: "20px",
  },
} as const;

export type ThemeTokens = typeof themeTokens;