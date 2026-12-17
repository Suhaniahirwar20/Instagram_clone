"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import useAuthStore from "@/store/authStore";
import {
  Home,
  Shield,
  Users,
  FileLock2,
  Megaphone,
  CreditCard,
  RefreshCw,
  UserCircle,
  ChevronRight,
  X,
  BadgeCheck,
  Glasses,
  Sparkles,
  ShieldAlert,
  ArrowLeft,
} from "lucide-react";
import LoginAndSecuritySection from "./LoginAndSecuritySection";
import MetaSubscriptionsSection from "./MetaSubscriptionsSection";

const MetaInfinityIcon = ({
  className = "h-5 w-5",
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

const InstagramBadgeIcon = () => (
  <svg viewBox="0 0 24 24" className="h-2.5 w-2.5 fill-current">
    <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3Z" />
  </svg>
);

const WhatsAppBadgeIcon = () => (
  <svg viewBox="0 0 24 24" className="h-2.5 w-2.5 fill-current">
    <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23-1.48 0-2.93-.39-4.19-1.15l-.3-.17-3.12.82.83-3.04-.19-.31a8.18 8.18 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24" />
  </svg>
);

type MetaNavKey =
  | "home"
  | "security"
  | "crossProfile"
  | "permissions"
  | "ads"
  | "pay"
  | "subscriptions"
  | "manage";

interface MetaAccountPageProps {
  onBack?: () => void;
}

const MetaAccountPage = ({ onBack }: MetaAccountPageProps) => {
  const t = useTranslations("Common");
  const user = useAuthStore((state: any) => state.user);
  const [activeTab, setActiveTab] = useState<MetaNavKey>("home");
  const [showAnnouncement, setShowAnnouncement] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab") as MetaNavKey | null;
    if (
      tabParam &&
      [
        "home",
        "security",
        "crossProfile",
        "permissions",
        "ads",
        "pay",
        "subscriptions",
        "manage",
      ].includes(tabParam)
    ) {
      setActiveTab(tabParam);
    }
  }, []);

  const navItems: { key: MetaNavKey; label: string; icon: any }[] = [
    { key: "home", label: t("home"), icon: Home },
    { key: "security", label: t("loginAndSecurity"), icon: Shield },
    {
      key: "crossProfile",
      label: t("crossProfileExperiences"),
      icon: Users,
    },
    {
      key: "permissions",
      label: t("yourInformationAndPermissions"),
      icon: FileLock2,
    },
    { key: "ads", label: t("adPreferences"), icon: Megaphone },
    { key: "pay", label: t("metaPay"), icon: CreditCard },
    { key: "subscriptions", label: t("subscriptions"), icon: RefreshCw },
    { key: "manage", label: t("manageAccount"), icon: UserCircle },
  ];

  const moreFromMeta = [
    {
      id: "metaVerified",
      title: t("metaVerified"),
      icon: BadgeCheck,
      iconColor: "text-[#1D9BF0]",
      bgGlow: "bg-[#1D9BF0]/15",
    },
    {
      id: "familyCenter",
      title: t("familyCenter"),
      icon: Users,
      iconColor: "text-[#3B82F6]",
      bgGlow: "bg-[#3B82F6]/15",
    },
    {
      id: "aiGlasses",
      title: t("aiGlasses"),
      icon: Glasses,
      iconColor: "text-[#2563EB] dark:text-[#60A5FA]",
      bgGlow: "bg-[#3B82F6]/15",
    },
  ];

  return (
    <div className="min-h-screen w-full bg-ig-bg text-ig-text transition-colors">
      <div className="mx-auto flex min-h-screen max-w-[1220px] flex-col md:flex-row">
        {/* Left Navigation Column */}
        <aside className="w-full shrink-0 border-b border-ig-border bg-ig-surface px-5 py-7 md:w-[320px] md:border-b-0 md:border-r md:px-6 md:py-9">
          {/* Optional Back to Instagram button */}
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-ig-muted transition-colors hover:text-ig-text"
            >
              <ArrowLeft size={15} />
              <span>{t("backToInstagram")}</span>
            </button>
          )}

          {/* Meta Brand Header */}
          <div className="flex items-center gap-2 text-ig-text">
            <MetaInfinityIcon className="h-4 w-6" />
            <span className="text-[15px] font-semibold tracking-tight">
              Meta
            </span>
          </div>

          <h1 className="mt-2.5 text-[24px] font-bold tracking-tight text-ig-text">
            {t("metaAccount")}
          </h1>

          <p className="mt-2 text-[13px] leading-relaxed text-ig-muted">
            {t("metaAccountDesc")}{" "}
            <a
              href="#learn-more"
              onClick={(e) => e.preventDefault()}
              className="font-medium text-[#0064E0] hover:underline dark:text-[#4599FF]"
            >
              {t("learnMore")}
            </a>
          </p>

          {/* Navigation Menu */}
          <nav className="mt-6 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-left text-[14px] font-medium transition-colors ${
                    isActive
                      ? "bg-[#1C2B33] text-white font-semibold shadow-sm dark:bg-[#E4E6EB] dark:text-[#18191A]"
                      : "text-ig-text hover:bg-ig-hover"
                  }`}
                >
                  <Icon
                    size={20}
                    strokeWidth={isActive ? 2.2 : 1.8}
                    className="shrink-0"
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Right Main Content Column */}
        <main className="flex-1 bg-ig-bg px-5 py-7 sm:px-8 md:px-12 md:py-9">
          <div className="mx-auto max-w-[680px]">
            {activeTab === "security" ? (
              <LoginAndSecuritySection />
            ) : activeTab === "subscriptions" ? (
              <MetaSubscriptionsSection />
            ) : (
              <>
                {/* Top Announcement Banner */}
                {showAnnouncement && (
                  <div className="mb-7 flex items-center justify-between gap-4 rounded-2xl border-2 border-[#0064E0] bg-blue-50/70 px-4 py-3.5 shadow-[0_0_0_2px_rgba(0,100,224,0.12)] dark:border-[#388BFF] dark:bg-[#1E232A] dark:shadow-[0_0_0_2px_rgba(56,139,255,0.2)]">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0064E0]/15 to-[#8B5CF6]/15 text-[#0064E0] dark:from-[#388BFF]/25 dark:to-[#8B5CF6]/25 dark:text-[#60A5FA]">
                        <Sparkles size={20} />
                      </div>

                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-ig-text">
                          {t("aboutYourMetaAccount")}
                        </p>
                        <p className="mt-0.5 text-[13px] text-ig-muted">
                          {t("aboutYourMetaAccountDesc")}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAnnouncement(false)}
                      aria-label={t("dismissAnnouncement")}
                      className="shrink-0 rounded-full p-1.5 text-ig-muted transition-colors hover:bg-ig-hover hover:text-ig-text"
                    >
                      <X size={18} />
                    </button>
                  </div>
                )}

                {/* Page Heading */}
                <div>
                  <h2 className="text-[22px] font-bold text-ig-text">
                    {t("home")}
                  </h2>
                  <p className="mt-1 text-[14px] text-ig-muted">
                    {t("metaHomeDesc")}
                  </p>
                </div>

                {/* Stacked Account & Security Cards */}
                <div className="mt-6 space-y-3">
                  {/* Profiles Card */}
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-4 rounded-2xl border border-ig-border bg-ig-surface px-4 py-4 text-left transition-colors hover:bg-ig-hover"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <MetaInfinityIcon className="h-5 w-6 shrink-0 text-ig-text" />

                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-ig-text">
                          {user?.email || "suhaniahirwar96@gmail.com"}
                        </p>
                        <p className="mt-0.5 text-[13px] text-ig-muted">
                          {t("twoProfiles")}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      {/* Overlapping Avatars with Platform Badges */}
                      <div className="flex items-center -space-x-2">
                        {/* Profile 1 (Instagram) */}
                        <div className="relative h-9 w-9 rounded-full border-2 border-ig-surface bg-ig-input">
                          {user?.profilePicture ? (
                            <img
                              src={user.profilePicture}
                              alt={t("instagramProfileAlt")}
                              className="h-full w-full rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 text-xs font-bold text-white">
                              {(user?.username?.[0] || "S").toUpperCase()}
                            </div>
                          )}
                          <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-ig-border bg-ig-surface text-ig-text">
                            <InstagramBadgeIcon />
                          </span>
                        </div>

                        {/* Profile 2 (WhatsApp) */}
                        <div className="relative h-9 w-9 rounded-full border-2 border-ig-surface bg-ig-input">
                          {user?.profilePicture ? (
                            <img
                              src={user.profilePicture}
                              alt={t("whatsappProfileAlt")}
                              className="h-full w-full rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                              {(user?.username?.[0] || "S").toUpperCase()}
                            </div>
                          )}
                          <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-ig-border bg-ig-surface text-ig-text">
                            <WhatsAppBadgeIcon />
                          </span>
                        </div>
                      </div>

                      <ChevronRight size={18} className="text-ig-muted" />
                    </div>
                  </button>

                  {/* Meta Security Checkup Card */}
                  <button
                    type="button"
                    onClick={() => setActiveTab("security")}
                    className="flex w-full items-center justify-between gap-4 rounded-2xl border border-ig-border bg-ig-surface px-4 py-4 text-left transition-colors hover:bg-ig-hover"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center text-[#0064E0] dark:text-[#388BFF]">
                        <ShieldAlert size={22} />
                      </div>

                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-ig-text">
                          {t("metaSecurityCheckup")}
                        </p>
                        <p className="mt-0.5 text-[13px] font-medium text-[#0064E0] dark:text-[#4599FF]">
                          {t("recommendedActionsCount", { count: 2 })}
                        </p>
                      </div>
                    </div>

                    <ChevronRight
                      size={18}
                      className="shrink-0 text-ig-muted"
                    />
                  </button>
                </div>

                {/* More from Meta Section */}
                <div className="mt-8">
                  <h3 className="text-[16px] font-semibold text-ig-text">
                    {t("moreFromMeta")}
                  </h3>

                  <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {moreFromMeta.map((card) => {
                      const CardIcon = card.icon;
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => {
                            if (card.id === "metaVerified") {
                              setActiveTab("subscriptions");
                            }
                          }}
                          className="flex flex-col items-start justify-between rounded-2xl border border-ig-border bg-ig-surface p-4 text-left transition-colors hover:bg-ig-hover"
                        >
                          <div
                            className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.bgGlow} ${card.iconColor}`}
                          >
                            <CardIcon size={20} />
                          </div>

                          <span className="mt-6 text-[14px] font-semibold text-ig-text">
                            {card.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default MetaAccountPage;
