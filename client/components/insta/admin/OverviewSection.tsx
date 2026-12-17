"use client";

import {
  Activity,
  BadgeCheck,
  ChevronRight,
  Flag,
  Image,
  Sparkles,
  Users,
} from "lucide-react";
import { useLocale } from "next-intl";
import { OverviewData, Section } from "./types";

interface Props {
  adminName: string;
  overview: OverviewData | null;
  onRefresh: () => void;
  onNavigate: (section: Section) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
}

const KPI_ICON_STYLES: Record<string, string> = {
  violet: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
  green: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  orange: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  pink: "bg-[#cc2366]/10 text-[#cc2366] dark:text-[#ff7aa8]",
  blue: "bg-[#0095f6]/10 text-[#0095f6]",
  red: "bg-[#ff3040]/10 text-[#ff3040]",
};

export default function OverviewSection({
  adminName,
  overview,
  onRefresh,
  onNavigate,
  t,
}: Props) {
  const locale = useLocale();

  const kpiCards = [
    {
      label: "Total users",
      value: overview?.users ?? 0,
      icon: Users,
      color: "violet",
      target: "Users" as Section,
    },
    {
      label: "Active users",
      value: overview?.activeUsers ?? 0,
      icon: Activity,
      color: "green",
      target: "Users" as Section,
    },
    {
      label: "Total posts",
      value: overview?.posts ?? 0,
      icon: Image,
      color: "orange",
      target: "Posts" as Section,
    },
    {
      label: "Live stories",
      value: overview?.stories ?? 0,
      icon: Sparkles,
      color: "pink",
      target: "Stories" as Section,
    },
    {
      label: "Paid subscriptions",
      value: overview?.activeSubscriptions ?? 0,
      icon: BadgeCheck,
      color: "blue",
      target: "Subscriptions" as Section,
    },
    {
      label: "Open reports",
      value: overview?.reports ?? 0,
      icon: Flag,
      color: "red",
      target: "Reports" as Section,
    },
  ];

  return (
    <>
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-medium text-ig-muted">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>
              {t("Welcome back")}, {adminName}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ig-text mt-1.5 mb-1">
            {t("Platform overview")}
          </h1>
          <p className="text-xs text-ig-muted">
            {t("communityOverviewDescription")}
          </p>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            type="button"
            onClick={onRefresh}
            title={t("Refresh")}
            className="w-9 h-9 rounded-lg border border-ig-border bg-ig-surface hover:bg-ig-hover text-ig-muted hover:text-ig-text grid place-items-center transition-colors cursor-pointer"
          >
            <Activity size={16} />
          </button>
        </div>
      </div>

      {/* System Health Banner */}
      <div className="min-h-10 px-3 py-2 mb-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2.5 text-[11px] text-emerald-700 dark:text-emerald-400">
        <div className="w-6 h-6 rounded-md bg-emerald-500/15 grid place-items-center shrink-0">
          <Activity size={14} />
        </div>
        <span>
          <b className="font-semibold">{t("All systems operational")}</b>
          <small className="hidden sm:inline text-emerald-600/80 dark:text-emerald-400/80 text-[11px]">
            {" "}
            · {t("All services are running smoothly")}
          </small>
        </span>
      </div>

      {/* KPI Cards Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const isAlert = card.label === "Open reports" && card.value > 0;

          return (
            <div
              key={card.label}
              onClick={() => onNavigate(card.target)}
              className="bg-ig-surface border border-ig-border hover:border-[#cc2366]/40 rounded-xl p-4 flex flex-col justify-between min-h-[122px] transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs text-ig-muted font-medium">
                <span>{t(card.label)}</span>
                <span
                  className={`w-8 h-8 rounded-lg grid place-items-center ${
                    KPI_ICON_STYLES[card.color]
                  }`}
                >
                  <Icon size={16} />
                </span>
              </div>

              <div className="text-2xl font-bold tracking-tight text-ig-text mt-2">
                {card.value.toLocaleString(locale)}
              </div>

              <div className="mt-1.5 text-[10px]">
                <span
                  className={
                    isAlert
                      ? "font-semibold text-[#ff3040]"
                      : "font-semibold text-emerald-600 dark:text-emerald-400"
                  }
                >
                  {t("Live database count")}
                </span>
              </div>
            </div>
          );
        })}
      </section>

      {/* Engagement Summary Panel */}
      <section className="mt-4 bg-ig-surface border border-ig-border rounded-xl p-4 sm:p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-ig-text">
              {t("Engagement overview")}
            </h2>
            <p className="text-[11px] text-ig-muted mt-0.5">
              {t("How your community is interacting over time")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("Users")}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0095f6] hover:text-[#1877f2] transition-colors cursor-pointer shrink-0"
          >
            {t("View all")} <ChevronRight size={14} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0 pt-4 mt-4 border-t border-ig-border sm:divide-x sm:divide-ig-border">
          <div className="flex items-center gap-3 sm:pr-4">
            <span className="w-9 h-9 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 grid place-items-center shrink-0">
              <Activity size={17} />
            </span>
            <div className="grid gap-0.5">
              <b className="text-base font-bold text-ig-text">
                {overview?.engagementRate ?? 0}
              </b>
              <small className="text-[11px] text-ig-muted">
                {t("Engagement rate")}
              </small>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:px-4">
            <span className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 grid place-items-center shrink-0">
              <BadgeCheck size={17} />
            </span>
            <div className="grid gap-0.5">
              <b className="text-base font-bold text-ig-text">
                {(overview?.subscriptions ?? 0).toLocaleString(locale)}
              </b>
              <small className="text-[11px] text-ig-muted">
                {t("Total subscriptions")}
              </small>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:pl-4">
            <span className="w-9 h-9 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 grid place-items-center shrink-0">
              <Flag size={17} />
            </span>
            <div className="grid gap-0.5">
              <b className="text-base font-bold text-ig-text">
                {(
                  overview?.totalReports ??
                  overview?.reports ??
                  0
                ).toLocaleString(locale)}
              </b>
              <small className="text-[11px] text-ig-muted">
                {t("Reports")}
              </small>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
