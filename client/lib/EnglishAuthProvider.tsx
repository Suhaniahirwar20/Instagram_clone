"use client";

import { NextIntlClientProvider } from "next-intl";
import englishMessages from "@/messages/en.json";

export default function EnglishAuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <NextIntlClientProvider locale="en" messages={englishMessages}>
      {children}
    </NextIntlClientProvider>
  );
}