"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, BadgeCheck, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import useSubscriptionStore from "@/store/subscriptionStore";
import SubscriptionManager from "./SubscriptionManager";

export default function MetaSubscriptionsSection() {
  const t = useTranslations("Common");
  const [showManagePlans, setShowManagePlans] = useState(false);
  const subscription = useSubscriptionStore((s) => s.subscription);
  const fetchSubscription = useSubscriptionStore((s) => s.fetchSubscription);

  useEffect(() => {
    void fetchSubscription();
  }, [fetchSubscription]);

  if (showManagePlans) {
    return (
      <div>
        <button
          type="button"
          onClick={() => setShowManagePlans(false)}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ig-muted hover:text-ig-text transition-colors"
        >
          <ArrowLeft size={16} />
          <span>{t("backToSubscriptions")}</span>
        </button>

        <div className="mb-5">
          <h2 className="text-[22px] font-bold text-ig-text">
            {t("metaVerifiedAndMembershipPlans")}
          </h2>
          <p className="mt-1 text-[14px] text-ig-muted">
            {t("metaVerifiedAndMembershipPlansDesc")}
          </p>
        </div>

        <SubscriptionManager compact hideTitle />
      </div>
    );
  }

  return (
    <div>
      <div>
        <h2 className="text-[24px] font-bold tracking-tight text-ig-text">
          {t("subscriptions")}
        </h2>
        <p className="mt-1 text-[14px] text-ig-muted">
          {t("subscriptionsPageDesc")}
        </p>
      </div>

      <div className="mt-6 space-y-3">
        <button
          type="button"
          onClick={() => setShowManagePlans(true)}
          className="flex w-full items-center justify-between gap-4 rounded-2xl border border-ig-border bg-ig-surface px-5 py-4 text-left transition-colors hover:bg-ig-hover"
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1D9BF0]/10 text-[#1D9BF0]">
              <BadgeCheck size={24} className="fill-[#1D9BF0] text-white" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-[15px] font-semibold text-ig-text">
                  {t("metaVerified")}
                </p>
                {subscription && (
                  <span className="rounded-full bg-[#0095f6]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#0095f6]">
                    {subscription.planName} ·{" "}
                    {subscription.isUnlimited
                      ? t("unlimitedPosts")
                      : t("postsQuotaRatio", {
                          used: subscription.postsUsed,
                          limit: subscription.postLimit ?? 0,
                        })}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[13px] text-ig-muted">
                {t("buildTrustWithYourAudience")}
              </p>
            </div>
          </div>

          <ChevronRight size={18} className="shrink-0 text-ig-muted" />
        </button>
      </div>
    </div>
  );
}
