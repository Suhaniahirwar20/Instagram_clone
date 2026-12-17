"use client";

import { useEffect, useState } from "react";
import {
  Search,
  ChevronRight,
  UserRound,
  Eye,
  MessageCircle,
  Monitor,
  CircleHelp,
  X,
  Languages,
  ArrowLeft,
} from "lucide-react";

import {
  supportedLanguages,
  languageNames,
  type Language,
} from "@/lib/languages";

import { useRouter, usePathname } from "next/navigation";

import axiosInstance from "@/lib/axios";
import useAuthStore from "@/store/authStore";
import { useLanguage } from "@/lib/language-context";
import { useTranslations } from "next-intl";

const MetaInfinityIcon = ({
  className = "h-6 w-6",
}: {
  className?: string;
}) => (
  <svg
    viewBox="0 0 36 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M9.5 18.5C5.5 18.5 2.5 15.6 2.5 12C2.5 8.4 5.5 5.5 9.5 5.5C13 5.5 15.6 8.3 18 12C20.4 15.7 23 18.5 26.5 18.5C30.5 18.5 33.5 15.6 33.5 12C33.5 8.4 30.5 5.5 26.5 5.5C23 5.5 20.4 8.3 18 12C15.6 15.7 13 18.5 9.5 18.5Z" />
  </svg>
);

const SettingsSidebar = () => {
  const t = useTranslations("Common");
  const [search, setSearch] = useState("");
  const [showLanguageDialog, setShowLanguageDialog] = useState(false);
  const [showOtpScreen, setShowOtpScreen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  const [selectedLanguage, setSelectedLanguage] = useState<Language>("en");

  const [otp, setOtp] = useState("");
  const [otpId, setOtpId] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState<"email" | "sms">(
    "email",
  );

  const [loading, setLoading] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const setUser = useAuthStore((state: any) => state.setUser);
  const { language, applyVerifiedLanguage } = useLanguage();

  useEffect(() => {
    setSelectedLanguage(language);
  }, [language]);

  useEffect(() => {
    if (resendSeconds <= 0) return;

    const timer = setTimeout(() => {
      setResendSeconds((previous) => previous - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [resendSeconds]);

  const sections = [
    {
      title: "settingsHowYouUseInstagram",
      icon: UserRound,
      items: ["editProfile", "settingsNotifications"],
    },
    {
      title: "settingsWhoCanSeeContent",
      icon: Eye,
      items: [
        "settingsAccountPrivacy",
        "settingsCloseFriends",
        "settingsBlocked",
      ],
    },
    {
      title: "settingsHowOthersInteract",
      icon: MessageCircle,
      items: [
        "settingsMessagesStoryReplies",
        "settingsTagsMentions",
        "settingsComments",
      ],
    },
    {
      title: "settingsWhatYouSee",
      icon: Eye,
      items: ["settingsMutedAccounts", "settingsContentPreferences"],
    },
    {
      title: "settingsAppAndMedia",
      icon: Monitor,
      items: ["settingsAccessibility", "settingsLanguage"],
    },
    {
      title: "settingsMoreInfoSupport",
      icon: CircleHelp,
      items: ["settingsHelp", "settingsPrivacyCenter"],
    },
  ];

  const handleLanguageContinue = async () => {
    setError("");
    setMessage("");

    if (selectedLanguage === language) {
      setError(t("settingsLanguageAlreadySelected"));
      return;
    }

    try {
      setLoading(true);

      const response = await axiosInstance.post("/language/request-otp", {
        language: selectedLanguage,
      });

      setOtpId(response.data.otpId);
      setDeliveryMethod(response.data.deliveryMethod);
      setOtp("");
      setResendSeconds(60);

      setShowLanguageDialog(false);
      setShowOtpScreen(true);
    } catch (err: any) {
      setError(err.response?.data?.message || t("settingsOtpSendFailed"));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError(t("settingsInvalidOtp"));
      return;
    }

    try {
      setLoading(true);

      const response = await axiosInstance.post("/language/verify-otp", {
        otpId,
        otp,
      });

      applyVerifiedLanguage(response.data.language);

      if (response.data.user) {
        setUser(response.data.user);
      }

      setMessage(t("settingsLanguageUpdated"));

      setTimeout(() => {
        setShowOtpScreen(false);
        setOtp("");
        setOtpId("");
        setMessage("");
      }, 1200);
    } catch (err: any) {
      setError(
        err.response?.data?.message || t("settingsOtpVerificationFailed"),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setError("");
    setMessage("");

    try {
      setLoading(true);

      const response = await axiosInstance.post("/language/resend-otp", {
        otpId,
      });

      setDeliveryMethod(response.data.deliveryMethod);

      setOtp("");
      setResendSeconds(60);
      setMessage(t("settingsOtpResent"));
    } catch (err: any) {
      const data = err.response?.data;

      if (data?.remainingSeconds) {
        setResendSeconds(data.remainingSeconds);
      }

      setError(data?.message || t("settingsOtpResendFailed"));
    } finally {
      setLoading(false);
    }
  };

  const closeOtpScreen = () => {
    setShowOtpScreen(false);
    setOtp("");
    setOtpId("");
    setError("");
    setMessage("");
  };

  return (
    <>
      <aside className="hidden md:flex fixed left-[72px] xl:left-[244px] top-0 h-screen w-[290px] flex-col border-r border-ig-border bg-ig-surface text-ig-text overflow-y-auto scrollbar-hide z-40">
        <div className="px-5 pt-8 pb-5">
          <h1 className="text-xl font-bold">{t("settingsTitle")}</h1>

          <div className="mt-5 flex items-center gap-2 rounded-lg bg-ig-input px-3 py-2.5">
            <Search size={17} className="text-ig-muted shrink-0" />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("settingsSearchPlaceholder")}
              className="w-full bg-transparent text-sm text-ig-text placeholder:text-ig-muted outline-none"
            />
          </div>
        </div>

        {/* Your Account */}
        <div className="px-2 pb-3">
          <p className="px-3.5 py-2 text-xs font-semibold text-ig-muted">
            {t("yourAccount")}
          </p>

          <button
            type="button"
            onClick={() => router.push("/account-center")}
            className="flex w-full items-start gap-4 rounded-xl px-3.5 py-4 text-left transition-colors hover:bg-ig-hover"
          >
            <MetaInfinityIcon className="mt-0.5 h-5 w-5 shrink-0 text-ig-text" />
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-snug text-ig-text">
                {t("metaAccounts")}
              </p>

              <p className="mt-1 text-xs leading-relaxed text-ig-muted">
                {t("metaAccountsDesc")}
              </p>
            </div>
          </button>
        </div>

        <div className="py-3">
          {sections.map((section) => {
            const Icon = section.icon;
            const translatedTitle = t(section.title);

            const matchesTitle = translatedTitle
              .toLowerCase()
              .includes(search.toLowerCase());

            if (
              search &&
              !matchesTitle &&
              !section.items.some((item) =>
                t(item).toLowerCase().includes(search.toLowerCase()),
              )
            ) {
              return null;
            }

            return (
              <div key={section.title} className="mb-2">
                <div className="flex items-center gap-3 px-5 py-3">
                  <Icon size={20} className="shrink-0" />
                  <h3 className="text-sm font-semibold">{translatedTitle}</h3>
                </div>

                {section.items
                  .filter((item) =>
                    search
                      ? t(item).toLowerCase().includes(search.toLowerCase()) ||
                        matchesTitle
                      : true,
                  )
                  .map((item) => {
                    const isEditProfile = item === "editProfile";
                    const isCloseFriends = item === "settingsCloseFriends";
                    const isLanguage = item === "settingsLanguage";

                    const isActive =
                      (isEditProfile && pathname?.includes("/profile/edit")) ||
                      (isCloseFriends &&
                        pathname?.includes("/settings/close-friends"));

                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          if (isEditProfile) {
                            router.push("/profile/edit");
                          } else if (isCloseFriends) {
                            router.push("/profile/close-friends");
                          } else if (isLanguage) {
                            setError("");
                            setShowLanguageDialog(true);
                          }
                        }}
                        className={`w-full flex items-center justify-between pl-12 pr-5 py-3 text-left text-sm transition-colors ${
                          isActive
                            ? "bg-ig-hover font-semibold"
                            : "hover:bg-ig-hover"
                        }`}
                      >
                        <span>{t(item)}</span>

                        {(isEditProfile || isCloseFriends || isLanguage) && (
                          <ChevronRight size={17} className="text-ig-muted" />
                        )}
                      </button>
                    );
                  })}
              </div>
            );
          })}
        </div>
      </aside>

      {/* Language selection dialog */}
      {showLanguageDialog && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setShowLanguageDialog(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-gray-200 bg-white text-gray-900 shadow-2xl dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-neutral-700">
              <div className="flex items-center gap-2">
                <Languages size={21} />
                <h2 className="text-lg font-semibold">
                  {t("settingsLanguage")}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowLanguageDialog(false)}
                className="rounded-full p-2 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-neutral-800"
                aria-label={t("settingsCloseLanguage")}
              >
                <X size={19} />
              </button>
            </div>

            <div className="p-5">
              <p className="mb-5 text-sm text-gray-600 dark:text-neutral-400">
                {t("settingsLanguageDescription")}
              </p>

              <div className="max-h-[350px] space-y-2 overflow-y-auto">
                {supportedLanguages.map((item) => (
                  <label
                    key={item}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border p-3.5 transition-colors ${
                      selectedLanguage === item
                        ? "border-blue-500 bg-blue-50 dark:bg-blue-500/15"
                        : "border-gray-200 hover:bg-gray-50 dark:border-neutral-700 dark:hover:bg-neutral-800"
                    }`}
                  >
                    <span className="text-sm font-medium">
                      {languageNames[item]}
                    </span>

                    <input
                      type="radio"
                      name="language"
                      value={item}
                      checked={selectedLanguage === item}
                      onChange={() => setSelectedLanguage(item)}
                      className="h-4 w-4 accent-blue-600"
                    />
                  </label>
                ))}
              </div>

              {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowLanguageDialog(false)}
                  className="rounded-lg px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-neutral-800"
                >
                  {t("cancel")}
                </button>

                <button
                  type="button"
                  onClick={handleLanguageContinue}
                  disabled={loading}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? t("settingsSending") : t("continue")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OTP verification screen */}
      {showOtpScreen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-gray-200 bg-white text-gray-900 shadow-2xl dark:border-neutral-700 dark:bg-neutral-900 dark:text-white">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-neutral-700">
              <button
                type="button"
                onClick={closeOtpScreen}
                className="rounded-full p-2 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-neutral-800"
                aria-label={t("settingsGoBack")}
              >
                <ArrowLeft size={19} />
              </button>

              <h2 className="text-lg font-semibold">
                {deliveryMethod === "email"
                  ? t("settingsVerifyEmail")
                  : t("settingsVerifyMobile")}
              </h2>

              <button
                type="button"
                onClick={closeOtpScreen}
                className="rounded-full p-2 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-neutral-800"
                aria-label={t("settingsCloseVerification")}
              >
                <X size={19} />
              </button>
            </div>

            <div className="p-6 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                <Languages size={26} />
              </div>

              <h3 className="text-xl font-semibold">
                {deliveryMethod === "email"
                  ? t("settingsEmailVerification")
                  : t("settingsMobileVerification")}
              </h3>

              <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-neutral-400">
                {deliveryMethod === "email"
                  ? t("settingsOtpDescription")
                  : t("settingsSmsOtpDescription")}{" "}
                <strong>{languageNames[selectedLanguage]}</strong>.
              </p>

              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder={t("settingsEnterOtp")}
                className="mt-6 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-center text-xl tracking-[8px] text-gray-900 outline-none focus:border-blue-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
              />

              {error && <p className="mt-3 text-sm text-red-500">{error}</p>}

              {message && (
                <p className="mt-3 text-sm text-green-600">{message}</p>
              )}

              <button
                type="button"
                onClick={handleVerifyOtp}
                disabled={loading || otp.length !== 6}
                className="mt-5 w-full rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? t("settingsVerifying") : t("settingsVerifyOtp")}
              </button>

              <div className="mt-5 text-sm text-gray-600 dark:text-neutral-400">
                {t("settingsDidNotReceiveCode")}{" "}
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={loading || resendSeconds > 0}
                  className="font-semibold text-blue-600 disabled:cursor-not-allowed disabled:opacity-50 dark:text-blue-400"
                >
                  {resendSeconds > 0
                    ? t("settingsResendIn", { seconds: resendSeconds })
                    : t("settingsResendOtp")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default SettingsSidebar;
