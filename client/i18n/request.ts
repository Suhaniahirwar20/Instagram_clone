import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";

const supportedLanguages = ["en", "es", "hi", "pt", "zh", "fr"] as const;

type Language = (typeof supportedLanguages)[number];

function isSupportedLanguage(value: string | undefined): value is Language {
  return supportedLanguages.some((language) => language === value);
}

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const savedLanguage = cookieStore.get("NEXT_LOCALE")?.value;

  const locale: Language = isSupportedLanguage(savedLanguage)
    ? savedLanguage
    : "en";

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
