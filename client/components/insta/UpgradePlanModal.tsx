"use client";

import { Crown, Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

interface UpgradePlanModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate?: () => void;
  planName?: string;
  postsUsed?: number;
  postLimit?: number | null;
  message?: string;
}

export default function UpgradePlanModal({
  open,
  onClose,
  onNavigate,
  planName,
  postsUsed = 1,
  postLimit = 1,
  message,
}: UpgradePlanModalProps) {
  const t = useTranslations("Common");
  const router = useRouter();

  if (!open) return null;

  const resolvedPlanName =
    planName && planName !== "Free Plan" ? planName : t("plan_free_name");

  const handleUpgradeClick = () => {
    onClose();
    if (onNavigate) onNavigate();
    router.push("/subscription");
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-ig-border bg-ig-surface text-ig-text shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-ig-border">
          <div className="flex items-center gap-2">
            <Crown size={20} className="text-[#0095F6]" />
            <h3 className="text-base font-semibold">{t("postLimitReached")}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("closeModal")}
            className="p-1.5 rounded-full hover:bg-ig-hover transition-colors text-ig-muted"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 text-center">
          <div className="mx-auto mb-4 w-14 h-14 rounded-full bg-[#E7F3FF] text-[#0064E0] dark:bg-[#0064E0]/20 dark:text-[#60A5FA] flex items-center justify-center">
            <Sparkles size={26} />
          </div>

          <p className="text-sm font-semibold text-ig-text">
            {t("planQuotaSummary", {
              planName: resolvedPlanName,
              used: postsUsed,
              limit: postLimit ?? "∞",
            })}
          </p>

          <p className="mt-2 text-sm text-ig-muted leading-relaxed">
            {message ||
              t("postLimitReachedDefaultDesc", {
                limit: postLimit ?? 1,
                planName: resolvedPlanName,
              })}
          </p>

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-xl border border-ig-border text-sm font-semibold text-ig-text hover:bg-ig-hover transition-colors"
            >
              {t("notNow")}
            </button>
            <button
              type="button"
              onClick={handleUpgradeClick}
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#0095f6] hover:bg-[#1877f2] text-white text-sm font-semibold transition-colors"
            >
              {t("upgradePlan")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
