import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";

import "./globals.css";

import { ThemeProvider } from "@/lib/theme-context";
import { CreateModalProvider } from "@/lib/createModelContext";
import { LanguageProvider } from "@/lib/language-context";

import AuthProvider from "@/providers/AuthProvider";
import AuthGuard from "@/lib/AuthGuard";
import { Toaster } from "@/components/ui/toast";
import SocketProvider from "@/lib/SocketProvider";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "InstAI - Share moments with the world",
  description: "Share moments and create content with AI",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [messages, locale] = await Promise.all([getMessages(), getLocale()]);

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Dancing+Script:wght@700&display=swap"
          rel="stylesheet"
        />
      </head>

      <body className={inter.className}>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <AuthProvider>
            <LanguageProvider>
              <ThemeProvider>
                <CreateModalProvider>
                  <AuthGuard>
                    <SocketProvider>{children}</SocketProvider>
                  </AuthGuard>

                  <Toaster />
                </CreateModalProvider>
              </ThemeProvider>
            </LanguageProvider>
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
