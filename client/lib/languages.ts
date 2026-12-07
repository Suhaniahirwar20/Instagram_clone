export const supportedLanguages = ["en", "es", "hi", "pt", "zh", "fr"] as const;

export type Language = (typeof supportedLanguages)[number];

export const languageNames: Record<Language, string> = {
  en: "English",
  es: "Spanish",
  hi: "Hindi",
  pt: "Portuguese",
  zh: "Chinese",
  fr: "French",
};
