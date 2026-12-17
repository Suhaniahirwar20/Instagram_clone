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

import { supportedLanguages, type Language } from "./languages";

interface LanguageContextType {
  language: Language;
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
  const isInitialized = useAuthStore((state) => state.isInitialized);

  const [language, setLanguage] = useState<Language>("en");

  // Synchronize the selected language with the next-intl cookie.
  const syncLanguageCookie = useCallback((newLanguage: Language) => {
    document.cookie = `NEXT_LOCALE=${newLanguage}; path=/; max-age=31536000; SameSite=Lax`;
    document.documentElement.lang = newLanguage;
  }, []);

  useEffect(() => {
    if (!isInitialized) return;

    const nextLanguage =
      user && isSupportedLanguage(user.language) ? user.language : "en";

    const currentCookie = document.cookie
      .split("; ")
      .find((row) => row.startsWith("NEXT_LOCALE="))
      ?.split("=")[1];

    setLanguage(nextLanguage);
    syncLanguageCookie(nextLanguage);

    if (currentCookie !== nextLanguage) {
      router.refresh();
    }
  }, [user?.language, isInitialized, syncLanguageCookie, router]);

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

  const contextValue = useMemo(
    () => ({
      language,
      applyVerifiedLanguage,
    }),
    [language, applyVerifiedLanguage],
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
