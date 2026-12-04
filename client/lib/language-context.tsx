"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { useRouter } from "next/navigation";
import useAuthStore from "@/store/authStore";

import {
  getTranslation,
  supportedLanguages,
  type Language,
  type TranslationKey,
} from "./translations";

interface LanguageContextType {
  language: Language;
  t: (key: TranslationKey) => string;
  applyVerifiedLanguage: (language: Language) => void;
}

const LanguageContext = createContext<LanguageContextType | undefined>(
  undefined,
);

interface LanguageProviderProps {
  children: ReactNode;
}

const isSupportedLanguage = (value: unknown): value is Language => {
  return supportedLanguages.some((language) => language === value);
};

export function LanguageProvider({ children }: LanguageProviderProps) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);

  const [language, setLanguage] = useState<Language>("en");

  // Synchronize the selected language with the next-intl cookie.
  const syncLanguageCookie = useCallback((newLanguage: Language) => {
    document.cookie = `NEXT_LOCALE=${newLanguage}; path=/; max-age=31536000; SameSite=Lax`;
    document.documentElement.lang = newLanguage;
  }, []);

  // Load the language saved in the authenticated user's account.
  useEffect(() => {
  if (isSupportedLanguage(user?.language)) {
    setLanguage(user.language);
    syncLanguageCookie(user.language);
  }
}, [user?.language, user, syncLanguageCookie]);

  // Apply language only after successful backend OTP verification.
  const applyVerifiedLanguage = useCallback(
    (newLanguage: Language) => {
      if (!isSupportedLanguage(newLanguage)) return;

      setLanguage(newLanguage);
      syncLanguageCookie(newLanguage);

      // Refresh server-rendered content using the new locale.
      router.refresh();
    },
    [syncLanguageCookie, router],
  );

  const t = useCallback(
    (key: TranslationKey) => getTranslation(language, key),
    [language],
  );

  const contextValue = useMemo(
    () => ({
      language,
      t,
      applyVerifiedLanguage,
    }),
    [language, t, applyVerifiedLanguage],
  );

  return (
    <LanguageContext.Provider value={contextValue}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error("useLanguage must be used inside a LanguageProvider");
  }

  return context;
}
